import {Panel} from '@/src/ui/shell/Panel'
import {Absent} from '@/src/ui/shell/Absent'
import {MISSING, todayStamp} from '@/lib/format'
import {NA, liquidityGood} from '@/lib/calfmt'
import {
  auctionView,
  bokBalances,
  bokExtras,
  bokSeriesLatest,
  ECOS_TRIO,
  OMO_SUPPLY,
  weeklyAbsorb,
  weeklyNetAbsorb,
} from '@/app/(shell)/cal/_data'
import {BokPanels, type KpiTile} from './_Panels'
import type {CalItem} from '../_WeekCal'
import {IMPORTANT_MARK, isImportantBok} from '../_important'
import {type DatedItem, joText, mondayOf, weekGrid} from '../_weeks'
import type {WfRow} from '../_Waterfall'

/* 캘린더 › **한국은행** — 판 **셋**, 안쪽 보기 없음 [OWNER 2026-11-23 목업 `#artboard-Bok`].
 *
 * ── 왜 기재부와 갈랐나 ───────────────────────────────────────────────────────
 * 기재부는 **찍는다**(공급이 는다), 한은은 **조절한다**(잔액이 오르내린다). 묻는 물음이
 * 달라서 한 화면에 두면 열 스물여섯짜리 표 둘이 된다.
 *
 * ── ★ 흡수 잔액은 **재구성한 수**다 ─────────────────────────────────────────
 * 한은은 일별 공개시장운영 잔액을 안 낸다(ECOS 에 월말 잔액만). 회차마다 「`일자` 부터
 * `일자 + N일`」로 깔아 더한 것이고 **결제 T+0 가정**이다. 판 머리가 그렇게 적는다.
 *
 * ── ⛔ 단순매매가 **없다** ───────────────────────────────────────────────────
 * 수집기의 분기가 다섯뿐이라 그 밖의 공고는 조용히 버려진다 ⇒ 「국고채 단순매매」 칸을
 * **세우지 않는다** — 빈 칸을 세우면 「요즘 안 했다」로 읽힌다.
 *
 * ★ 셈은 전부 `lib/calendar.ts` 다 — `bokBalances`(잔액·1주·4주) · `weeklyNetAbsorb`
 *   (낙찰 − 만기 − 중도환매) · `bokSeriesLatest`(최근 회차 + 최근 여덟 회). 이 쪽은
 *   **주말 날짜 하나**만 짓는다.
 */
export const dynamic = 'force-dynamic'

/** 주간 막대에 싣는 주 수 [OWNER 2026-11-23 「8 weekly bars」]. */
const WEEKS = 8
/** 스파크라인에 싣는 회차 수 [OWNER 2026-11-23 「최근 8회」]. */
const HIST_N = 8

export default async function CalBokPage() {
  const {iso} = todayStamp()
  const v = auctionView(iso)

  if (v.omoAll.filter((o) => o.stage === '결과').length === 0) {
    return (
      <Panel title="한국은행" status="empty" fill>
        {/*  csv 경로를 뺐다 [OWNER 2026-12-01 15:30]. */}
        <Absent kind="no-data" what="공개시장운영" />
      </Panel>
    )
  }

  /*  이번 주의 끝 — 「이번 주 만기」를 그 날까지로 센다. 금요일이다. */
  const dow = new Date(`${iso}T00:00:00Z`).getUTCDay()
  const weekEnd = new Date(Date.parse(`${iso}T00:00:00Z`) + (5 - (dow === 0 ? 7 : dow)) * 86400000)
    .toISOString()
    .slice(0, 10)

  /*  ★★★ **삼총사는 맨 아래다.** [OWNER 2026-11-30] 이 탭의 첫 물음이 「시장에 돈이
      얼마나 있나」이고 미국 Reserves / TGA / ON RRP 가 그 물음의 꼴인데, 원화판의 앞
      둘(준비금·정부예금)은 **ECOS 월간 계열**이다 — 준비금은 어느 덤프에도 없고,
      정부예금은 `cal_mof.json` 에 월말잔으로만 있어 이 판의 T+0 일별과 박자가 다르다
      ⇒ 둘 다 수가 `null` 인 **이름 있는 줄**로 세운다.
      ★★★ **자리를 2026-11-30 에 위 → 아래로 되돌렸다.** 첫 판은 「판이 짧아져 줄이
        잘릴 때 잘려야 할 것은 삼총사가 아니다」라고 맨 위에 뒀는데 **거꾸로 생각한
        것**이다 — 영영 비는 줄 셋은 이 판에서 **잘려도 잃는 것이 없는 유일한 줄**이고,
        위에 두면 트레이더의 눈이 처음 닿는 세 줄을 매일 빈칸이 먹는다. 아래에 두면
        `useFitRows` 가 **그 셋을 먼저 떨군다** — 「없다」는 사실은 판 ⓘ 와 「N more」가
        들고 있다.
      ⛔ 흡수 잔액으로 그 둘을 재구성해서 같은 이름을 붙이지 않는다 — 없는 수를 지어내는
         것이고, 이름 있는 빈 줄이 정직하다. */
  const balances = [...bokBalances(v.omoAll, iso, weekEnd), ...ECOS_TRIO]
  /*  ★ `cal_bok.json` 의 네 블록(RP 기간·기관 · CD · MMF · blocked) — **화면이 처음
      읽는다**(D4). 없으면 `null` 이고 두 판이 「못 받았다」로 선다. */
  const extras = bokExtras()
  const weeks = weeklyNetAbsorb(v.omoAll, iso, WEEKS)
  const latest = bokSeriesLatest(v.omoAll, HIST_N)

  /*  ══ 운영 카드 달력 — 승인 목업 「BOK Operations」 ════════════════════════════
   *
   * [OWNER 2026-12-01 11:10 · `OWNER_RULES` §7.1] 기재부와 **같은 부품**이다(목업 둘의
   *   markup 이 글자까지 같다 — `_CardCal.tsx`).
   *
   * ★ 공고(`stage === '공고'`)와 결과(`'결과'`)를 **한 날짜축**에 꽂는다. 같은 회차가
   *   둘 다 있으면 **결과 쪽**만 선다(`seen` — 기재부와 같은 규율).
   * ★★★ **빈 칸이 흔하고 그것이 사실이다** — 한은 공고는 **입찰 당일 아침**에 나므로 주
   *   중반 이후 칸은 거의 늘 비어 있다(`AbsorbBridge` 머리말의 그 사실). 0 으로 채우면
   *   「그날 운영이 없을 것」이라는 **없는 예보**가 된다.
   * ⚠ 방향은 **구분이 정한다**: `OMO_SUPPLY`(RP매입 · 통안 중도환매)가 공급이고 나머지
   *   (통안증권 · RP매각 · 통안계정)가 흡수다. 한 지도에서 온다. */
  const mon = mondayOf(iso)
  const winTo = new Date(Date.parse(`${mon}T00:00:00Z`) + 11 * 86400000)
    .toISOString()
    .slice(0, 10)
  const isSupply = (kind: string) => (OMO_SUPPLY as readonly string[]).includes(kind)
  const opItems: DatedItem[] = []
  const seenOmo = new Set<string>()
  /*  ★★★ **표식 칸이 「중요」로 바뀌었다** [OWNER 2026-12-02 7.8] — 규칙은
      `../_important.ts` 한 자리에 있고 기재부 탭과 **같은 자**를 쓴다(두 탭이 갈리면
      「기재부에서는 중요한데 한국은행에서는 아닌」 줄이 생긴다).
      ⚠⚠ **유동성 방향 낱말이 값 쪽으로 옮겨 갔다** — 그냥 지우면 흡수/공급을 **색만**이
        지게 되고 그것은 §1 「색칩 하나로 뜻을 지지 않는다」 위반이다(금액이 부호 없는 수다).
      ★ 색은 여전히 `ToneNum` 이 `liquidityGood` 으로 정한다 — 극성을 손으로 못박지 않는다
        (2026-12-01 에 공급이 빨갛게 섰던 사고). */
  const op = (
    x: {id: string; name: string; eok: number | null; supply: boolean; done: boolean;
        tip: string; important?: boolean},
  ): CalItem => ({
    id: x.id,
    time: '',
    mark: x.important ? IMPORTANT_MARK : '',
    name: x.name,
    value: `${x.supply ? '공급' : '흡수'} ${joText(x.eok) ?? NA}`,
    delta: x.eok,
    good: liquidityGood(x.supply),
    //   넘칠 때 **큰 회차가 먼저** 남는다 — 원천의 금액이고 지어낸 순위가 아니다.
    rank: x.eok == null ? 0 : Math.abs(x.eok),
    sub: null,
    seriesKey: null,
    isMuted: x.eok == null,
    done: x.done,
    tip: x.tip,
  })
  for (const o of v.omoAll) {
    if (!o.date || o.date < mon || o.date > winTo) continue
    //   결과를 먼저 보려고 결과 → 공고 순으로 두 바퀴 돈다(아래 둘째 바퀴).
    if (o.stage !== '결과') continue
    const sup = isSupply(o.kind)
    seenOmo.add(`${o.date}|${o.series}`)
    opItems.push({
      date: o.date,
      item: op({
        id: `omo-${o.id}`,
        name: o.series,
        eok: o.awardEok,
        supply: sup,
        done: true,
        //   ★ 「통안 2년물 입찰」만 중요하다 — 만기는 `series` 가 품는다(`_important` 머리말).
        important: isImportantBok(o.kind, o.series),
        tip:
          `${o.series} ${o.date} - 표식 ${sup ? '공급' : '흡수'} - 낙찰 ` +
          `${joText(o.awardEok) ?? MISSING} - 치러진 회차` +
          (o.ratePct == null ? '' : ` - 금리 ${o.ratePct.toFixed(2)}%`),
      }),
    })
  }
  for (const o of v.omoAll) {
    if (!o.date || o.date < mon || o.date > winTo) continue
    if (o.stage !== '공고') continue
    if (seenOmo.has(`${o.date}|${o.series}`)) continue
    seenOmo.add(`${o.date}|${o.series}`)
    const sup = isSupply(o.kind)
    opItems.push({
      date: o.date,
      item: op({
        id: `pre-${o.id}`,
        name: o.series,
        //   ★ 공고 줄도 같은 자로 — 치러지기 전에도 중요는 중요다.
        important: isImportantBok(o.kind, o.series),
        eok: o.planEok,
        supply: sup,
        done: false,
        tip:
          `${o.series} ${o.date} 공고 - 표식 ${sup ? '공급' : '흡수'} - 예정 ` +
          `${joText(o.planEok) ?? MISSING}` +
          (o.maturity ? ` - 만기 ${o.maturity}` : ''),
      }),
    })
  }
  const cards = weekGrid(iso, opItems)

  /*  ══ 이번 주 유동성 변화 — 워터폴 ══════════════════════════════════════════
   *
   * [OWNER 2026-12-01 11:10 · `OWNER_RULES` §7.1] 「**워터폴**, 단 **risk B7 의 다듬은
   *   꼴**로」. 누적이라 `from`·`to` 를 **여기서** 센다 — 화면은 두 끝만 그린다
   *   (`_Waterfall.tsx` 의 ⛔⛔: recharts 의 `stackId` 로 쌓으면 부호가 섞인 데서
   *    막대가 합계에 안 닿는다).
   *
   * ★★★ **부호를 뒤집는다 — 흡수는 유동성을 «뺀다».** `weeklyAbsorb` 의 `byKind` 는
   *   흡수를 **양수**로 담는다(그 자의 물음이 「얼마를 흡수했나」다). 이 판의 물음은
   *   **「유동성이 얼마나 바뀌었나」**라 부호가 반대다 ⇒ `-eok` 다.
   *   ⚠ 중도환매는 그 자가 이미 음수로 담으므로 뒤집으면 **양수**가 된다 — 환매는
   *     돈을 돌려주니 공급이고, 부호가 맞다.
   * ⚠ **목업의 다섯 항 가운데 둘이 못 선다** — `한은 자산`은 어느 덤프에도 없고
   *   `정부예금`은 월말잔뿐이라 T+0 일별과 못 섞는다(순유동성 판과 같은 까닭).
   *   막대를 지어내지 않고 **빠진 채** 그린다.
   */
  const thisWeek = weeklyAbsorb(v.omoAll, iso, 1).at(-1) ?? null
  const wf: WfRow[] = []
  if (thisWeek != null) {
    let acc = 0
    for (const k of thisWeek.byKind) {
      //   억원 → 조원. 흡수(+)를 유동성 변화(−)로 뒤집는다(위 ★★★).
      const u = -k.eok / 10_000
      const from = acc
      acc += u
      wf.push({id: k.kind, label: k.kind, u, from, to: acc})
    }
    if (wf.length > 0) {
      wf.push({
        id: 'net',
        label: '순변화',
        u: acc,
        from: 0,
        to: acc,
        total: true,
        note: '한은 자산은 덤프에 없고 정부예금은 월말잔뿐이라 이 합에 안 들어간다',
      })
    }
  }

  /*  ══ 순유동성 KPI 다섯 — 목업의 이름표 그대로 ═══════════════════════════════
   *
   * ★★★ **이름 다섯은 늘 서고 수는 있을 때만 선다.** 「그 항이 없다」와 「그 항이
   *   순유동성의 일부인데 아직 못 잰다」는 다른 말이고, 칸을 빼면 앞쪽으로 읽힌다.
   * ⛔ **가진 둘(RP매각·통안계정)만 더해서 「순유동성」이라 적지 않는다** — 다섯 항 중
   *   둘이 없으므로 그 머리 수는 **셈할 수가 없다**(`null`).
   */
  const balBy = new Map(balances.map((b) => [b.id, b] as const))
  const toJo = (eok: number | null | undefined) => (eok == null ? null : eok / 10_000)
  /*  ★★★ `isSupply` 가 **칸마다** 색의 방향을 정한다 — `liquidityGood` 한 지도에서 온다.
      순유동성은 공급 쪽(오르면 좋다)이고, 흡수 항 넷은 오르면 나쁘다. 한 값으로 묶었다가
      통안계정의 「흡수가 줄었다」를 빨강으로 칠한 것이 2026-12-01 검토의 둘째 결함이다. */
  const tile = (
    id: string,
    label: string,
    from: string | null,
    supply: boolean,
    absent?: string,
  ): KpiTile => {
    const b = from == null ? null : balBy.get(from)
    return {
      id,
      label,
      jo: toJo(b?.balanceEok),
      w1Jo: toJo(b?.w1Eok),
      good: liquidityGood(supply),
      absent: b?.absent ?? absent,
    }
  }
  const tiles: KpiTile[] = [
    tile(
      'net',
      '순유동성',
      null,
      true,
      /*  ⚠ 앞 글은 「한은 자산과 정부예금이 … 덤프에 없어」였는데 **정부예금은 있다**
          (`cal_mof.json.govDeposit` · 월말잔 · 기준 2026-09). 못 세는 까닭이 셋이고
          서로 다르다 — 판의 `info`·`Absent`·공유 lib 의 `absent` 와 같은 말로 맞췄다. */
      '한은 자산이 덤프에 없고 통안증권은 재구성이 안 되며 정부예금은 월말잔뿐이라 셈할 수가 없다',
    ),
    tile('gov', '정부예금', 'ecos-103Y002', false),
    tile(
      'msb',
      '통안증권',
      null,
      false,
      '통안증권 잔액은 회차에서 재구성이 안 된다(만기 분포를 원천이 안 준다)',
    ),
    tile('msa', '통안계정', '통안계정', false),
    tile('rp', 'RP 매각', 'RP매각', false),
  ]

  return (
    <BokPanels
      cards={cards}
      tiles={tiles}
      wf={wf}
      balances={balances}
      weeks={weeks}
      latest={latest}
      extras={extras}
      sources={{
        /*  목업의 머리글 그대로 — 무엇이 실리고 단위가 무엇이며 색이 무슨 뜻인가. */
        ops: `통안 입찰, 만기, RP 매각, 통안계정 - 조원 - ${iso} 기준`,
        /*  ⚠ **「월말 (ECOS)」는 거짓이었다.** 이 판 밑에 서는 수는 통안계정·RP매각
            **둘뿐**이고 그 둘은 ECOS 월말잔이 아니라 **입찰 결과에서 T+0 결제를 가정해
            되지은 잔액**이다(`apps/web/lib/calendar.ts` 의 `ABSORB_STOCK` · `layerOne`).
            ECOS 월간인 항(한은 자산·정부예금)은 **수가 아예 안 선다** ⇒ 출처 줄이
            「월말 (ECOS)」라 적으면 선 수의 박자와 원천을 둘 다 틀리게 말한다
            (`OWNER_RULES` §6 · 「패널마다 제 기준일」). 적는 것을 **선 수에 맞춘다**. */
        netliq: `조원 - 통안계정·RP매각은 입찰 결과에서 T+0 가정으로 다시 만든 잔액 ${iso} - 한은 자산·통안증권 미수신 · 정부예금은 월말잔뿐`,
        change:
          wf.length === 0
            ? '이번 주 결과 0건'
            : `조원, 이번 주 운영 기준 - 항 ${wf.length - 1} - 결제 T+0 가정`,
        //   ★ 결제 가정을 **출처 줄**에 적는다 [OWNER 2026-11-24] — 만기일이 그 위에 선다.
        weeks: `최근 ${WEEKS}주 - 억원 - 결제 T+0 가정`,
        /*  ★★★ **통안채 입찰이 멈춘 사실을 여기서 적는다.** `cal_bok.blocked['msb.auction']`
            (2026-04-27 · 217일). 사건 표라 「조용한 것」과 「멈춘 것」이 겉으로 같고, 넉 달이면
            멈춤 쪽이다 — 그런데 **상단 내비는 「통안채 입찰 · RP · 유동성」이라 광고한다.**
            이 판이 운영 **결과** 표이므로 「그 운영이 217일째 아무것도 안 냈다」가 여기 산다.
            ⚠ 수는 **안 그린다** — 묵은 낙찰금리를 오늘 수로 세우지 않는다.
            ★ 6회 평균 설명은 ⓘ 가 이미 들고 있어 줄에서 뺐다(머리가 두 줄이 되면 표가
              한 줄 깎인다 — 실측 `cal/moef` 2026-11-24). */
        price:
          `계열 ${latest.length} - 최근 ${HIST_N}회` +
          (extras?.blocked['msb.auction'] == null
            ? ''
            : ` - 통안채 입찰 ${extras.blocked['msb.auction'].asof} ${
                extras.blocked['msb.auction'].ageDays
              }일 멈춤`),
        /*  ★★★ **기준일과 나이가 같이 선다 — 그것이 이 판의 절반이다.** CD·MMF 는 둘 다
            2026-11-13 에서 멈췄고(`blocked`), 묵은 수를 오늘 수로 세우면 안 된다. */
        rp:
          extras == null
            ? '못 받았다'
            : `${extras.rp.asof} - ${extras.rp.ageDays}일 전 - 억원`,
        short:
          extras == null
            ? '못 받았다'
            : `CD ${extras.cd.asof} ${extras.cd.ageDays}일${
                extras.blocked.cd ? ' 멈춤' : ''
              } - MMF ${extras.mmf.asof} ${extras.mmf.ageDays}일${
                extras.blocked.mmf ? ' 멈춤' : ''
              }`,
      }}
    />
  )
}
