import {Panel} from '@/src/ui/shell/Panel'
import {Absent} from '@/src/ui/shell/Absent'
import {MISSING, todayStamp} from '@/lib/format'
import {NA, liquidityGood} from '@/lib/calfmt'
import {readIssuance} from '@/lib/data'
import {
  type AuctionRow,
  auctionView,
  
  readCurveHist,
  readRedemption,
  type UnsettledItem,
  mofExtras,
} from '@/app/(shell)/cal/_data'
import {MoefPanels, type HistRow, type MtdRow, type YtdRow} from './_Panels'
import type {CalItem} from '../_WeekCal'
import {IMPORTANT_MARK, isImportantMof} from '../_important'
import {type DatedItem, joText, mondayOf, weekGrid} from '../_weeks'
import {ktbDaily, netIssuance} from '../_supply'

/* 캘린더 › **기재부** — 판 넷, 안쪽 보기 없음, **카드 없음** [OWNER 2026-11-23].
 *
 * ★★★ 목업 재건(2026-11-23 둘째 판): 「다음 입찰」이 카드 셋에서 **한 표**가 됐다.
 *   카드는 원리상 **옆 카드의 최댓값을 모른다** ⇒ 막대가 제 값을 자로 써서 23,000 ·
 *   7,000 · 18,000 이 같은 길이로 섰다(실측). 줄로 세우면 자가 표 하나다.
 *
 * ★ 옛 판은 `?v=issue|stats|ops` 셋이었고 패널이 여덟이었다. 그 여덟 중 「교환·매입」과
 *   「재정증권」·「최근 경쟁입찰」은 **합친 이력표의 구분 거르개** 뒤로 들어왔다 —
 *   같은 물음(「이 회차가 또래보다 셌나」)에 답하는 표를 셋으로 갈라 둘 까닭이 없다.
 * ⚠ 「발행 통계」 보기의 **인포맥스 사본 표**는 되살리지 않는다 — [OWNER 2026-11-20]
 *   「공식 원천 표 하나만 남기고 나머지는 대사로」. 자리는 `admin/data-status?v=recon`.
 *
 * ── 테일 ────────────────────────────────────────────────────────────────────
 * 낙찰금리 빼기 **입찰 전일 민평**(`curve_hist.govt`). 민평 열이 원천에 없어 커브 이력으로
 * 대신한다 — 장중 민평이 없으므로 밤새 움직임이 섞인다. 입찰 **안**에서 잰 꼬리
 * (`spreadBp` = 최고 − 가중평균)는 다른 수이고 이 표에 같이 세우지 않는다.
 */
export const dynamic = 'force-dynamic'


/** 테일 bp — 낙찰금리 − 입찰 전일 국고 민평(`curve_hist.govt`). */
function tailOf(r: AuctionRow, ch: ReturnType<typeof readCurveHist>): number | null {
  const m = /^(\d+)년물$/.exec(r.tenor)
  const t = m ? ch?.govt.tenors.find((x) => x.id === `${m[1]}Y`) : null
  if (!t?.values || r.avgYieldPct == null || !ch) return null
  const i = ch.govt.dates.findIndex((d) => d >= r.date)
  const prev = i > 0 ? t.values[i - 1] : null
  return prev == null ? null : Math.round((r.avgYieldPct - prev) * 1000) / 10
}

/**
 * 미결제의 **큰 둘**을 덤프에서 읽어 한 문장으로. 수를 손으로 적지 않기 위한 자리다.
 *
 * ★★★ 2026-11-24 에 여기 `+23,000` 을 **글자로** 박았고 **다음 입찰 회차에 바로
 *   낡았다**. 화면의 수는 늘 자료에서 온다 — 그래야 자료가 바뀔 때 같이 바뀐다.
 * ⚠ 내역이 비면 **문장을 안 쓴다** — 「가장 큰 항목 n/a」는 아무것도 안 알려 준다.
 */
function unsettledPair(r: {
  unsettledItems: UnsettledItem[]
  unsettledEok: number
  unattributedEok: number
}): string {
  const xs = r.unsettledItems ?? []
  const n = (v: number) => v.toLocaleString('ko-KR')
  const sum = xs.reduce((a, x) => a + x.diffEok, 0)

  /*  ★★★ **산수를 먼저 적는다.** 큰 둘을 앞에 두면 그 둘이 총액을 설명하는 것처럼
      읽힌다 — 실제로는 항목 합이 총액의 일부일 뿐이다. 읽는 사람이 「이 목록으로
      어디까지 설명되나」를 **수를 보고** 알게 한다. 세 수가 다 덤프에서 온다.
      ⚠ 항목 합과 총액이 **같아질 수도** 있다(못 매긴 낙찰이 0 인 해). 그때는 한계
        문장이 거짓이 되므로 **안 쓴다** — 아래 분기가 그것이다. */
  const closes = Math.abs(sum - r.unsettledEok) < 1
  const gap = closes
    ? ''
    : `종목까지 매긴 것은 ${n(sum)}억원뿐이라 총 ${n(r.unsettledEok)}억원의 일부만 ` +
      `설명한다 - 나머지는 종목코드 없이 실린 낙찰 ${n(r.unattributedEok)}억원이 ` +
      `가린다. `

  const up = xs.filter((x) => x.diffEok > 0).sort((a, b) => b.diffEok - a.diffEok)[0]
  const dn = xs.filter((x) => x.diffEok < 0).sort((a, b) => a.diffEok - b.diffEok)[0]
  const one = (x: UnsettledItem) =>
    `${n(x.diffEok)}억원(${x.code} - 첫 입찰 ${x.firstAuction})`
  const parts = [up, dn].filter((x): x is UnsettledItem => x != null).map(one)
  const big = parts.length === 0 ? '' : `매긴 것 가운데 큰 것은 ${parts.join(' 과 ')} 이다.`
  return `${gap}${big}`
}
export default async function CalMoefPage() {
  const {iso} = todayStamp()
  const v = auctionView(iso)
  const ch = readCurveHist()
  const d = readIssuance()
  /*  ★ `cal_mof.json` 의 세 블록 — **화면이 처음 읽는다**(D4). 없으면 `null` 이고 화면은
      지금까지와 똑같이 선다(확정 물량이 안 서고 창의 제원이 `n/a` 다) — 「아직 안 돌렸다」와
      「0 이다」를 가른다. */
  const mof = mofExtras()
  /*  날짜 + 테너로 맞춘다. `cal_mof.forward.tenor` 는 `2`, `NextAuction.tenor` 는 `2년물`
      이라 **수만 떼어** 맞댄다 — 글자꼴이 달라서 그대로는 안 붙는다. */
  const fwdBy = new Map(
    (mof?.forward ?? []).map((f) => [`${f.date}|${f.tenor}`, f.amtEok] as const),
  )

  /*  ══ 운영 카드 달력 — 승인 목업 「MOEF Operations」 ═══════════════════════════
   *
   * [OWNER 2026-12-01 11:10 · `OWNER_RULES` §7.1] 「`CAL_Mof` 「MOEF Operations」 →
   *   **주간 카드 달력**」. 있던 「다음 입찰」 표의 자료가 **이 카드들로 들어왔다** —
   *   회차마다 날짜·테너·물량·구분(결과/확정/직전)이 그 표의 열이었고 카드의 두 줄이다.
   *
   * ★ 네 원천을 **한 날짜축**에 꽂는다: 달력(예정) · 입찰 결과 · 교환·바이백 · 재정증권 ·
   *   그리고 국고 **만기 상환**(`cal_supply.realized`).
   * ★★★ **같은 회차를 두 번 안 세운다** — 예정과 결과가 같은 날·같은 테너면 **결과 쪽**
   *   하나만 선다(`seen`). 둘 다 세우면 그 날 입찰이 두 번 있었던 것처럼 읽힌다.
   * ⚠ 유동성 방향은 **카드 종류가 정한다**(부호가 아니다): 입찰·재정증권은 국고채를
   *   찍어 현금을 걷으므로 **흡수**, 만기 상환·바이백은 현금을 내주므로 **공급**,
   *   교환은 찍는 만큼 갚아 **중립**이다. */
  const mon = mondayOf(iso)
  const winFrom = mon
  //   두 주의 금요일까지 — 월요일 + 11일.
  const winTo = new Date(Date.parse(`${mon}T00:00:00Z`) + 11 * 86400000)
    .toISOString()
    .slice(0, 10)
  const opItems: DatedItem[] = []
  const seen = new Set<string>()
  /*  ★★★ **표식 칸이 「중요」로 바뀌었다** [OWNER 2026-12-02 7.8] 「single important marker …
      no 상/중/하. Important = 국고 3·10·30년물 입찰, 통안 2년물 입찰, 국고 바이백.
      Everything else unmarked.」 규칙은 `../_important.ts` **한 자리**에 있다.
      ⚠⚠ **그래서 유동성 방향 낱말이 값 쪽으로 옮겨 갔다.** 그 낱말을 그냥 지우면
        흡수/공급을 **색만**이 지게 되고 그것은 `OWNER_RULES` §1 「색칩 하나로 뜻을 지지
        않는다」 위반이다 — 금액이 부호 없는 수라 색 말고는 방향을 말하는 것이 없다.
        ⇒ 값 글자를 `흡수 2.4조` 꼴로 짓는다(한 줄 그대로 · 둘째 줄을 새로 만들지 않는다).
      ★ 색은 여전히 `ToneNum` 이 `liquidityGood` 으로 정한다 — 극성을 손으로 못박지 않는다
        (2026-12-01 에 공급이 빨갛게 섰던 사고). */
  const op = (
    x: {id: string; name: string; eok: number | null; supply: boolean | null; done: boolean;
        tip: string; important?: boolean},
  ): CalItem => ({
    id: x.id,
    time: '',
    mark: x.important ? IMPORTANT_MARK : '',
    name: x.name,
    value: (() => {
      const amount = joText(x.eok) ?? NA
      const dir = x.supply == null ? '' : x.supply ? '공급' : '흡수'
      return dir ? `${dir} ${amount}` : amount
    })(),
    delta: x.supply == null ? null : x.eok,
    good: x.supply == null ? undefined : liquidityGood(x.supply),
    //   넘칠 때 **큰 회차가 먼저** 남는다 — 원천의 금액이고 지어낸 순위가 아니다.
    rank: x.eok == null ? 0 : Math.abs(x.eok),
    sub: null,
    seriesKey: null,
    //   금액이 원천에 없는 회차(공고 전)는 흐리고 **색을 안 입는다**.
    isMuted: x.eok == null,
    done: x.done,
    tip: x.tip,
  })
  const push = (date: string, item: CalItem) => {
    if (date < winFrom || date > winTo) return
    opItems.push({date, item})
  }
  /*  ① 입찰 — 결과가 있으면 그것, 없으면 달력의 예정 줄. */
  for (const a of v.auctions) {
    const key = `${a.date}|${a.tenor}`
    seen.add(key)
    push(
      a.date,
      op({
        id: `auc-${a.id}`,
        name: `국고 ${a.tenor} 입찰`,
        eok: a.awardEok,
        supply: false,
        done: true,
        /*  ★ `v.auctions` 는 **이미 입찰만** 담긴 줄들이다(이 고리의 이름이 「① 입찰」이고
            줄 이름도 `… 입찰` 로 선다) ⇒ 구분을 `경쟁` 으로 주고 **만기로만** 가른다.
            원천의 `kind` 를 그대로 넘기지 않는 까닭은 그 열이 이 묶음에 없기 때문이다. */
        important: isImportantMof('경쟁', a.tenor),
        tip: `국고 ${a.tenor} 입찰 ${a.date} - 표식 흡수(국고채를 찍어 현금을 걷는다) - 낙찰 ${
          joText(a.awardEok) ?? MISSING
        } - 응찰배수 ${a.bidToCover == null ? MISSING : a.bidToCover.toFixed(2)}배 - 치러진 회차`,
      }),
    )
  }
  for (const n of v.next) {
    const tenorNum = /^(\d+)/.exec(n.tenor)?.[1] ?? n.tenor
    const key = `${n.date}|${n.tenor}`
    if (seen.has(key)) continue
    seen.add(key)
    //   ⚠ 확정 물량만 적는다 — 직전 회차의 금액은 **예고가 아니다**(`NextAuction` 머리말).
    const fwd = fwdBy.get(`${n.date}|${tenorNum}`) ?? null
    push(
      n.date,
      op({
        id: `next-${n.date}-${n.tenor}`,
        name: `국고 ${n.tenor} 입찰`,
        eok: fwd,
        supply: false,
        done: false,
        //   ★ 예정 줄도 입찰이다 — 위와 같은 자로 가른다(치러지기 전에도 중요는 중요다).
        important: isImportantMof('경쟁', tenorNum),
        tip:
          fwd == null
            ? `국고 ${n.tenor} 입찰 ${n.date} - 표식 흡수 - 물량은 공고 전이라 원천에 없다(0 이 아니다)`
            : `국고 ${n.tenor} 입찰 ${n.date} - 표식 흡수 - 확정 ${joText(fwd)}`,
      }),
    )
  }
  /*  ② 교환·바이백 — 교환은 중립(찍는 만큼 갚는다), 바이백은 공급. */
  for (const sw of v.swaps) {
    const isBuy = sw.kind !== '교환'
    push(
      sw.date,
      op({
        id: `sw-${sw.id}`,
        name: `국고 ${sw.kind}`,
        eok: sw.awardEok ?? sw.planEok,
        supply: isBuy ? true : null,
        done: sw.awardEok != null,
        /*  ★ **「국고 바이백」 = `조기환매`** 다(오너 목록). `교환` 은 **아니다** — 찍는 만큼
            갚아 순유동성이 0 이고 오너가 바이백과 따로 적지 않았다. 자가 그 둘을 가른다. */
        important: isImportantMof(sw.kind, null),
        tip: `국고 ${sw.kind} ${sw.date} - ${sw.legs}종목 - ${
          isBuy ? '표식 공급 - 매입이라 현금을 내준다' : '표식 중립 - 교환은 찍는 만큼 갚아 순유동성이 0 이다'
        }`,
      }),
    )
  }
  /*  ③ 재정증권 — 할인채라 테너를 국고 커브에 못 매지만 **현금은 걷는다**(흡수). */
  for (const t of v.tbills) {
    push(
      t.date,
      op({
        id: `tb-${t.id}`,
        name: `재정증권 ${t.tenor}`,
        eok: t.awardEok,
        supply: false,
        done: true,
        tip: `재정증권 ${t.tenor} ${t.date} - 표식 흡수 - 낙찰 ${joText(t.awardEok) ?? MISSING}`,
      }),
    )
  }
  /*  ④ 만기 상환 — `cal_supply.realized` 의 국고 `mat`. **지난 날만** 온다(머리말). */
  for (const k of ktbDaily(winFrom, winTo)) {
    if (k.matEok == null || k.matEok <= 0) continue
    push(
      k.date,
      op({
        id: `mat-${k.date}`,
        name: '국고 만기 상환',
        eok: k.matEok,
        supply: true,
        done: true,
        tip: `국고 만기 상환 ${k.date} - 표식 공급 - ${joText(k.matEok)} - 현금이 시장으로 돌아온다`,
      }),
    )
  }
  const cards = weekGrid(iso, opItems)

  /*  월간 순발행 — 온전한 달만. 덤프가 없으면 `null` 이고 판이 「못 받았다」로 선다. */
  const ni = netIssuance()

  const mtdPlain: MtdRow[] = v.buckets.map((b) => ({
    id: b.id,
    label: b.label,
    thisEok: b.thisMonthEok,
    deltaEok: b.deltaEok,
  }))
  /*  합계 줄 — 옆 표(연중 공급)엔 있고 여기만 없어서 사람이 머리로 더했다.
      ⚠ `n/a` 는 **0 이 아니다**(물가연동·재정증권은 테너를 못 맨 줄이다) ⇒ 수가
        있는 줄만 더하고, 하나도 없으면 합도 `null` 이다. */
  const mtdSum = (pick: (r: MtdRow) => number | null): number | null => {
    const xs = mtdPlain.map(pick).filter((x): x is number => x != null)
    return xs.length === 0 ? null : xs.reduce((a, b) => a + b, 0)
  }
  const mtd: MtdRow[] = [
    ...mtdPlain,
    {
      id: '합계',
      label: '합계',
      thisEok: mtdSum((r) => r.thisEok),
      deltaEok: mtdSum((r) => r.deltaEok),
      isTotal: true,
    },
  ]

  /*  연중 공급 — **상환 덤프 하나**가 네 수를 다 들고 온다(입찰발행 · 교환발행 · 상환 ·
      매입). 앞 판은 금액을 `issuance.json` 에서, 상환을 상환 덤프에서 가져와 **한 줄에서
      두 자를 뺐다** — 이제 한 자로 끝난다.
      ★ `issuance.json` 은 **비중(%)**에만 쓴다 — 그 파일이 테너별 금액 비중의 주인이다. */
  const red = readRedemption()
  const shareBase = (d?.byTenor ?? []).reduce((n, t) => n + (t.amount ?? 0), 0)
  const shareBy = new Map((d?.byTenor ?? []).map((t) => [t.tenor, t.amount]))
  const timesBy = new Map((d?.byTenor ?? []).map((t) => [t.tenor, t.times]))
  const ytdRows: YtdRow[] = (red?.byTenor ?? []).map((g) => {
    const amt = shareBy.get(g.tenor) ?? null
    return {
      id: g.tenor,
      //   ★ 테너가 수가 아닌 줄(`물가`)에 「년」을 붙이면 **「물가년」** 이 된다(실측).
      tenor: /^[0-9]+$/.test(g.tenor) ? `${g.tenor}년` : g.tenor,
      amount: g.issuanceEok,
      sharePct: amt == null || shareBase <= 0 ? null : (amt / shareBase) * 100,
      times: timesBy.get(g.tenor) ?? 0,
      redeemEok: g.redeemEok,
      buybackEok: g.buybackEok,
      netEok: g.netEok,
    }
  })
  /*  ★★★ **합계는 테너 줄의 합이다** [OWNER 2026-11-24 후속]. 덤프가 그 항등식을
      검산하고(순 합 ≡ 총잔액 변화 + 미결제) 안 닫히면 **파일을 안 쓴다** ⇒ 화면은
      더하기만 한다(캐논 「화면은 셈하지 않는다」). */
  const ytd: YtdRow[] =
    red == null
      ? ytdRows
      : [
          ...ytdRows,
          {
            id: 'total',
            tenor: '합계',
            amount: red.total.issuanceEok,
            sharePct: 100,
            times: 0,
            redeemEok: red.total.redeemEok,
            buybackEok: red.total.buybackEok,
            netEok: red.total.netEok,
            isTotal: true,
          },
        ]
  const eok = (n: number) => n.toLocaleString('ko-KR')
  /*  ⓘ — 총잔액 변화와의 **유일한 차이**가 미결제라는 것을 수로 적는다. */
  const ytdInfo =
    red == null
      ? '올해 누적이다. 상환과 매입은 덤프가 없어 n/a 다.'
      : `올해 누적이다. 발행은 입찰 ${eok(red.total.auctionEok)} + 교환발행 ` +
        `${eok(red.total.exchangeEok)}억원이고, 줄마다 발행 − 상환 − 매입이라 ` +
        `테너 줄을 다 더하면 합계 줄이 된다. 매입은 테너에 ${red.total.buybackAttributedPct}%, ` +
        `교환발행은 ${red.total.exchangeAttributedPct}% 매겨진다. ` +
        `합계 ${eok(red.total.netEok)}억원과 올해 총잔액의 변화 ${eok(red.tieOutEok)}억원의 ` +
        `차이는 미결제 ${eok(red.recon.unsettledEok)}억원 하나다. 이것은 순액이고 ` +
        `한 회차가 아니다 - 낙찰은 됐는데 아직 상장잔액에 안 잡힌 양(+)과, 상장은 ` +
        `됐는데 입찰표에 안 실린 양(-)이 섞여 있다. ${unsettledPair(red.recon)} ` +
        `상환은 그 해에 상장잔액에서 줄이 사라진 종목의 마지막 ` +
        `잔액이고, 만기해가 다른데 올해 빠진 줄이 ${red.lateDropCount}개 ` +
        `${eok(red.lateDropEok)}억원 들어 있다 - 표가 늦게 지운 것이다. ` +
        `비중은 public/data/issuance.json 의 테너별 금액에서 낸다. ` +
        `10년 환산(DV01)은 종목별 듀레이션이 없어 안 센다. 원천 ${red.source.table}.`

  /*  합친 이력 — 경쟁입찰 · 재정증권 · 교환 · 매입이 **한 표**다. 구분은 원천의 글자를 쓴다. */
  const hist: HistRow[] = [
    ...v.auctions.map((r) => ({
      id: r.id,
      date: r.date,
      kind: '경쟁입찰',
      tenor: r.tenor,
      offerEok: r.offerEok,
      awardEok: r.awardEok,
      coverX: r.bidToCover,
      coverDelta: r.prevCover.delta,
      tailBp: tailOf(r, ch),
      stopYield: r.avgYieldPct,
      code: r.code,
      partialPct: r.partialPct,
    })),
    ...v.tbills.map((r) => ({
      id: `tb-${r.id}`,
      date: r.date,
      kind: '재정증권',
      tenor: r.tenor,
      offerEok: r.offerEok,
      awardEok: r.awardEok,
      coverX: r.bidToCover,
      coverDelta: r.prevCover.delta,
      /*  ★ 재정증권은 **할인채 63일물**이라 국고 커브에 그 자리가 없다 ⇒ 테일을 안 센다.
          0 으로 두면 「민평과 같았다」가 되어 거짓이다.                              */
      tailBp: null,
      stopYield: r.avgYieldPct,
      code: r.code,
      partialPct: r.partialPct,
    })),
    ...v.swaps.map((s) => ({
      id: `sw-${s.id}`,
      date: s.date,
      kind: s.kind,
      /*  ★ 이름 규칙 **하나** [OWNER 2026-11-23] — 경쟁입찰은 테너 꼴(`5년물`), 교환·
          바이백은 테너가 없으니 **종목 수**다. 날 종목코드(`국고04500-5609-3010`)는
          칸에서 빼 **줄 상세**로 보낸다 — 그 글자가 칸을 두 줄로 접던 자리다. */
      tenor: `${s.legs}종목`,
      offerEok: s.planEok,
      awardEok: s.awardEok,
      /*  교환·매입의 `응찰률` 은 % 꼴(232.7)이라 배수로 맞춘다 — 경쟁입찰 열과 같은 자다. */
      coverX: s.coverPct == null ? null : s.coverPct / 100,
      coverDelta: s.prevCover.delta == null ? null : s.prevCover.delta / 100,
      tailBp: null,
      stopYield: s.issueRatePct,
      code: s.issueCode,
      partialPct: null,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date))

  const kinds = [...new Set(hist.map((r) => r.kind))]

  if (v.auctions.length === 0 && hist.length === 0) {
    return (
      <Panel title="기재부" status="empty" fill>
        {/*  csv 경로를 뺐다 [OWNER 2026-12-01 15:30]. */}
        <Absent kind="no-data" what="국고채 입찰" />
      </Panel>
    )
  }

  return (
    <MoefPanels
      govDeposit={mof?.govDeposit ?? null}
      cards={cards}
      net={ni?.months ?? []}
      netSource={
        ni == null
          ? '덤프 없음'
          : `조원, 월간 - 온전한 달 ${ni.months.length} - ${ni.asof ?? MISSING} 기준`
      }
      mtd={mtd}
      ytd={ytd}
      hist={hist}
      kinds={kinds}
      unit={d?.unit ?? '억원'}
      ytdInfo={ytdInfo}
      issue={mof?.issue ?? {}}
      outstandingEok={mof?.outstandingEok ?? {}}
      outstandingAsof={mof?.outstandingAsof ?? null}
      sources={{
        /*  목업의 머리글 그대로 — 무엇이 실리고 단위가 무엇이며 색이 무슨 뜻인가. */
        ops:
          `입찰, 바이백, 교환, 재정증권, 만기 상환 - 조원 - ` +
          `${v.next.length}회 예정 - 확정 ${fwdBy.size}`,
        //   ★ 좁은 판(340·280)이라 출처 줄이 길면 머리가 **두 줄**이 되고 표에서 줄이
        //      하나 깎인다(실측 2026-11-24: 몸통 267 → 239). 단위만 남기고 나머지는 ⓘ 로.
        mtd: '억원',
        //   ★ 매입이 테너 줄에서 빠져 있다는 **한 문장**을 출처 줄에 둔다 [OWNER].
        ytd: d
          ? `${d.unit} - 발행은 입찰 + 교환발행`
          : '덤프 없음',
        hist: `억원 - ${hist.length}줄 - ${v.range.min ?? MISSING} ~ ${
          v.range.max ?? MISSING
        }`,
      }}
    />
  )
}
