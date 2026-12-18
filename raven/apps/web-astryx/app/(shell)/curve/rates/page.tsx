import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/Layout'
import { Panel } from '@/src/ui/shell/Panel'
import { type Universe, v2 } from '@/app/(shell)/curve/_data'
import { SIGMA_LONG_DAYS, readRisk } from '@/app/(shell)/curve/_data'
import { carry3M, carryRoll, crOverSigma, roll3M, tenorToYears } from '@/app/(shell)/curve/_data'
import { readCurveHist } from '@/app/(shell)/curve/curve/_data'
import { MISSING } from '@/lib/format'
import { type CurveSrc, govtExtra, irsExtra, oisRows, readCurveSrc } from '../_src'
import { type FuturesRow, type RateRow, RatesTab } from './RatesTab'

/* 커브 › 금리 — 국고 · IRS · 국채선물 · OIS.
 *
 * ★★★ **정본은 `/curve/spreads` 다** [OWNER 2026-12-01 15:15]. 승인 목업 `CURVE_Rates.dc.html`
 *   은 **대체됐다** ⇒ 이 화면은 스프레드와 같은 틀·폭·부품·알약을 쓴다.
 *
 * 자료 셋을 **코드로** 엮는다:
 *   · 국고 수준·변화·1년 자리 → 레거시 `:8200 /api/universe`(오늘)
 *   · 국고 일별 이력          → `curve_hist.govt`(750영업일 · 1Y~50Y 여덟)
 *   · IRS 수준·이력           → `risk.json::swap.levels`(테너 여덟 · 날짜축 공유)
 *   · 나머지 테너             → `curve_src.json`(국고 넷·IRS 열하나·OIS 열여덟 — **수준과 Δ1D 만**)
 *
 * ⛔ **2026-12-01 15:15 로 걷힌 읽기 둘.** `risk_factor.json`(요인 분해)과 `_pca.ts::pcaBoard`
 *   (적정가 괴리)를 **이 화면이 더 안 읽는다** — 분해 보기와 적정가 점 플롯이 같이 걷혔고,
 *   적정가는 `커브` 하위 탭으로 갔다(pca-1). `lossRows`·`hedgeRows`(100억 위험)도 같다.
 *   ⚠ **덤프가 독자를 잃지 않는다** — `risk_factor.json` 은 `curve/curve/page.tsx` 와
 *     `apps/web` 의 `scan/rv` 가 그대로 읽고, `pcaBoard` 도 `curve/curve` 가 든다
 *     (`tools/check_dump_consumers.py`). 지우기 전에 셌다.
 */

export const dynamic = 'force-dynamic'

const TENORS = ['6M', '9M', '1Y', '1.5Y', '2Y', '3Y', '5Y', '7Y', '10Y'] as const

/*  ── `curve_src.json` 에서 서는 줄 ─────────────────────────────────────────────
 *  ★★★ 전부 **수준과 전일 대비뿐**이다. 그 덤프에 일별 이력이 없어서 「1Y 자리」와
 *    3M C+R 이 `-` 다. 다만 **국고는 `curve_hist.govt` 에 20Y·30Y·50Y 이력이 있어서**
 *    그 셋은 수준을 `curve_src` 에서 받고 **이력은 이력 덤프에서** 받는다 ⇒ 고를 수 있다.
 *  ★ [OWNER 2026-12-01 15:15] 「Items 「국고 3M」 … 「국고 50Y」, 「IRS 6M」 … 「IRS 30Y」」
 *    ⇒ **20Y·30Y 를 더했다**(국고) — 앞 판은 3M·4Y·15Y·50Y 넷이라 그 둘이 빠져 있었고
 *      `curve_hist.govt` 는 둘의 750일 이력을 **이미 싣고 있었다**(읽는 자가 없었다).
 *    ⇒ IRS 에 **7Y 를 더했다** — `risk.json::swap` 에 7Y 가 없어 그 줄이 통째로 `-` 였고,
 *      `curve_src.irs` 는 7Y 를 싣는다.
 *  ⚠ **기존 줄의 수를 한 자도 안 건드린다** — C+R 의 롤은 `TENORS` 아홉으로만 센다.
 *    새 테너를 그 커브에 끼우면 보간이 바뀌어 **옛 줄의 C+R 이 달라진다**(스냅샷 패리티). */
const GOVT_SRC_TENORS = ['3M', '4Y', '15Y', '20Y', '30Y', '50Y'] as const
const IRS_SRC_TENORS = [
  '4Y', '6Y', '7Y', '8Y', '9Y', '11Y', '12Y', '15Y', '20Y', '25Y', '30Y',
] as const

function tenorOfLabel(label: string): string {
  return label.replace(/^[^ ]+ /, '')
}

/** 이력에서 **N영업일 전 대비** bp. 자료가 모자라면 `null` — 0 이 아니다. */
function chgOver(values: (number | null)[] | null, days: number): number | null {
  if (!values) return null
  const live = values.filter((v): v is number => v != null)
  if (live.length < days + 1) return null
  const a = live.at(-1) as number
  const b = live.at(-1 - days) as number
  return (a - b) * 100
}

export default async function RatesPage() {
  let u: Universe
  try {
    u = await v2<Universe>('universe')
  } catch (_e) {
    return (
      <Panel title="Rates" status="empty">
        <Text type="supporting" color="secondary">{`${'국고 · IRS · 국채선물'} · ${':8200 /api/universe'}`}</Text>
      </Panel>
    )
  }

  const hist = readCurveHist()
  const risk = readRisk()

  /* 국고 이력 — `curve_hist.govt` 는 1Y~50Y 여덟뿐이라 6M·9M·1.5Y·7Y 는 **없다**. */
  const govtHist = new Map<string, (number | null)[]>()
  for (const t of hist?.govt.tenors ?? []) {
    if (t.values) govtHist.set(t.id, t.values)
  }
  const dates = hist?.govt.dates ?? []
  /*  ★ **한 줄이 두 원천이다.** 수준·1년 자리는 레거시 `:8200 /api/universe`(`u.asof`)이고
      변화 1W·1M·1Y 는 `curve_hist.govt`(`chgOver`)에서 센다 ⇒ **기준일이 둘**이다.
      앞 판은 판 머리에 `u.asof` **하나만** 적었고, 그러면 그 둘이 갈리는 날 변화 열이
      거짓 날짜 밑에 선다(`OWNER_RULES` §6). 실측 2026-12-08: `curve_src` 안에서도 블록마다
      다르다(irs 12-08 · govt 이력 12-07 · spreads 12-04).
      ⚠ **값은 안 바꿨다** [OWNER 2026-12-08 「display-only · 값 변경 금지」] — 머리 글자만. */
  const histAsof = hist?.govt.tenors[0]?.asof ?? null

  /* ── C+R 의 재료 — 조달은 CD 91D(익일 RP 가 덤프에 없다 · `lib/carry.ts` 머리말) ──
     ★ 롤은 **오늘 커브**에서 읽는다. 커브의 마디 = 이 표의 테너와 그 수준(레거시 universe). */
  const cdLive = (risk?.cd91?.values ?? []).filter((v): v is number => v != null)
  const cd = cdLive.length ? (cdLive.at(-1) as number) : null
  const yearsOf = TENORS.map((t) => tenorToYears(t) ?? Number.NaN)
  const govtToday = TENORS.map(
    (t) => u.rows.find((r) => r.kind === 'govt' && tenorOfLabel(r.label) === t)?.now ?? null,
  )
  const crOf = (level: number | null, levelsToday: readonly (number | null)[], t: string) =>
    carryRoll(carry3M(level, cd), roll3M(yearsOf, levelsToday, tenorToYears(t) ?? Number.NaN))

  const govt: RateRow[] = TENORS.map((t) => {
    const row = u.rows.find((r) => r.kind === 'govt' && tenorOfLabel(r.label) === t)
    const h = govtHist.get(t) ?? null
    return {
      id: `ktb-${t.toLowerCase()}`,
      tenor: t,
      level: row?.now ?? null,
      /*  레거시는 d1·mtd·ytd 셋만 준다. 1W·1M·1Y 는 **이력에서** 센다 — 없으면 `-`.
          ⚠ 「0」과 「아직 못 잰다」를 섞지 않는다(CLAUDE.md). */
      chgs: {
        d1: row?.deltas.d1 ?? null,
        d5: chgOver(h, 5),
        m1: chgOver(h, 21),
        ytd: row?.deltas.ytd ?? null,
        y1: chgOver(h, 252),
      },
      pct: row?.range1y?.pct ?? null,
      cr: crOf(row?.now ?? null, govtToday, t),
      //   국고 이력은 % 라 σ 를 bp 로 — 안 맞추면 비율이 100배(실측 +106).
      crSigma: crOverSigma(crOf(row?.now ?? null, govtToday, t), h ?? [], 100),
      history: h,
    }
  })

  /* IRS — 수준은 `swap.levels[테너]` 의 마지막, 변화는 그 앞날 대비. **지어 쓰지 않는다.** */
  const swap = risk?.swap
  /* IRS 오늘 커브 — 테너마다 `swap.levels` 의 마지막 값. C+R 의 롤이 이걸 읽는다. */
  const irsToday = TENORS.map((t) => {
    const ti = swap?.tenors?.indexOf(t) ?? -1
    const vals = ti >= 0 ? (swap?.levels?.[ti] ?? null) : null
    const live = (vals ?? []).filter((v): v is number => v != null)
    return live.length ? (live.at(-1) as number) : null
  })
  const irs: RateRow[] = TENORS.flatMap((t) => {
    /*  ⚠ `swap.levels` 는 **테너 이름이 아니라 자리**로 색인된다(`lib/risk.ts:373`).
        이름으로 집으면 조용히 `undefined` 가 되고 줄 전체가 `-` 로 선다. */
    const ti = swap?.tenors?.indexOf(t) ?? -1
    /*  ★★★ **스왑이 안 싣는 테너는 여기서 줄을 안 만든다** — `curve_src.irs` 가 그 줄을
        낸다(아래 `irsSrc`). 실측 2026-12-01: `risk.json::swap.tenors` 에 **7Y 가 없어서**
        이 자리가 수 없는 줄을 세우고 `curve_src` 가 또 세워 **「IRS 7Y」가 두 줄**이었다
        (목록에 두 번 · 행렬의 7Y 칸은 빈 쪽을 집어 `-`). 어느 자가 집지도 않았다 —
        id 가 `irs-7y` ↔ `irssrc-7y` 로 달라 「id 가 겹치지 않는다」 가드를 통과한다. */
    if (ti < 0) return []
    const vals: (number | null)[] | null = swap?.levels?.[ti] ?? null
    const live: number[] = (vals ?? []).filter((v): v is number => v != null)
    const last = live.length ? (live.at(-1) as number) : null
    let chg: number | null = null
    if (live.length >= 2) {
      chg = ((live.at(-1) as number) - (live.at(-2) as number)) * 100
    }
    const win = live.slice(-SIGMA_LONG_DAYS)
    const pct =
      win.length > 1 && last != null
        ? ((win.filter((v) => v <= last).length - 1) / (win.length - 1)) * 100
        : null
    return [
      {
        id: `irs-${t.toLowerCase()}`,
        tenor: t,
        level: last,
        chgs: {
          d1: chg,
          d5: chgOver(vals, 5),
          m1: chgOver(vals, 21),
          ytd: null,
          y1: chgOver(vals, 252),
        },
        pct,
        //   IRS 캐리는 (고정 − CD 91D) × 3/12 — 국고와 **같은 식**이고 조달이 같다(명세).
        cr: crOf(last, irsToday, t),
        crSigma: crOverSigma(crOf(last, irsToday, t), vals ?? [], 100),
        history: vals,
      },
    ]
  })

  const futures: FuturesRow[] = (['3년', '10년'] as const).map((k) => {
    const g = (what: string) =>
      u.rows.find((r) => r.kind === 'futures' && r.label === `${k} 국채선물 ${what}`)?.now ?? null
    return {
      id: `fut-${k === '3년' ? '3y' : '10y'}`,
      label: `${k} 국채선물`,
      price: g('가격'),
      implied: g('내재금리'),
      cheap: g('저평가'),
    }
  })

  /*  ── `curve_src.json` 에서 오는 줄 ──────────────────────────────────────────── */
  const src: CurveSrc | null = readCurveSrc()
  const srcRow = (
    kind: 'ktb' | 'irs' | 'ois',
    r: { tenor: string; level: number | null; d1: number | null },
    asof: string,
  ): RateRow => {
    //   ★ 국고만 **이력 덤프에 같은 테너가 있을 수 있다**(20Y·30Y·50Y) ⇒ 그때는 고를 수 있다.
    const h = kind === 'ktb' ? (govtHist.get(r.tenor) ?? null) : null
    return {
      id: `${kind}src-${r.tenor.toLowerCase()}`,
      tenor: r.tenor,
      level: r.level,
      chgs: {
        d1: r.d1,
        d5: chgOver(h, 5),
        m1: chgOver(h, 21),
        ytd: null,
        y1: chgOver(h, 252),
      },
      //   ★ 「1Y 자리」가 `-` 인 것은 **자료가 얕아서**다 — `curve_src.irs.shallow` 가
      //     그 사실을 글자로 들고 있고 ⓘ 가 그대로 적는다. 지어내지 않는다.
      pct: null,
      cr: null,
      crSigma: null,
      history: h,
      srcAsof: asof,
    }
  }
  const govtSrc = src
    ? govtExtra(src, GOVT_SRC_TENORS).map((r) => srcRow('ktb', r, src.credit.asof))
    : []
  const irsSrc = src ? irsExtra(src, IRS_SRC_TENORS).map((r) => srcRow('irs', r, src.irs.asof)) : []
  const ois = src ? oisRows(src).map((r) => srcRow('ois', r, src.ois.asof)) : []
  /*  ★ 새 줄을 **테너 차례에 끼운다** — 뒤에 붙이면 `국고 3M` 이 `국고 10Y` **아래**
      선다(실측 2026-11-30 스샷). 커브 표에서 테너 순서는 장식이 아니라 **읽는 차례**다. */
  const byTenor = <T extends { tenor: string }>(a: T, b: T) =>
    (tenorToYears(a.tenor) ?? Number.POSITIVE_INFINITY) -
    (tenorToYears(b.tenor) ?? Number.POSITIVE_INFINITY)
  const govtAll = [...govt, ...govtSrc].sort(byTenor)
  const irsAll = [...irs, ...irsSrc].sort(byTenor)

  /*  ── 행렬 — **줄이 묶음 · 열이 그 묶음들이 «다» 가진 테너** [OWNER 2026-12-01 15:15]
      「Matrix: rows = groups (국고, IRS, …), columns = tenors common to them; cell =
       **수준 %** with the colour toggle; **Δ in bp**」.
      ★ 국채선물은 **줄이 아니다** — 테너 축이 없고(3년·10년 월물) 수준이 % 가 아니라 가격이다.
      ⚠ OIS 를 줄로 넣으면 **교집합이 줄어든다**(국고∩IRS 열셋 → 셋을 다 넣으면 **열**:
        15Y·20Y·30Y 가 빠진다 — OIS 가 10Y 에서 끝난다). 그래도 넣는다 — 결정이 「묶음들이
        공통으로 가진 테너」이고, OIS 는 이 화면에 선 묶음이다. 잃은 열 셋을 여기 적어 둔다. */
  const MATRIX_ROWS = [
    { id: 'govt', label: '국고', rows: govtAll },
    { id: 'irs', label: 'IRS', rows: irsAll },
    ...(ois.length ? [{ id: 'ois', label: 'OIS', rows: ois }] : []),
  ]
  const matrixCols = MATRIX_ROWS.reduce<string[]>(
    (keep, g) => keep.filter((t) => g.rows.some((r) => r.tenor === t && r.level != null)),
    //   씨앗은 **첫 묶음의 테너 차례**다 — 열 순서가 커브의 읽는 차례와 같아야 한다.
    (MATRIX_ROWS[0]?.rows ?? []).filter((r) => r.level != null).map((r) => r.tenor),
  )
  const matrix = {
    rows: MATRIX_ROWS.map((g) => ({ id: g.id, label: g.label })),
    cols: matrixCols,
    cells: MATRIX_ROWS.map((g) =>
      matrixCols.map((t) => {
        const r = g.rows.find((x) => x.tenor === t) ?? null
        return {
          value: r?.level ?? null,
          d1: r?.chgs.d1 ?? null,
          pct: r?.pct ?? null,
          //   이력이 없는 줄은 **안 눌린다** — 눌리는 척하지 않는다.
          ...(r?.history ? { seriesId: r.id } : {}),
        }
      }),
    ),
  }

  const info = [
    `국고 수준·1년 자리는 레거시 :8200 /api/universe 기준 ${u.asof}`,
    hist
      ? `국고 일별 이력 ${dates.length}영업일 · ${hist.govt.table} 기준 ${histAsof ?? MISSING} · 변화 1W·1M·1Y 가 이 이력에서 나온다`
      : '국고 일별 이력 미수신',
    risk?.swap ? `IRS 수준·이력 ${risk.swap.table} 기준 ${risk.swap.asof}` : 'IRS 이력 미수신',
    src ? `3M·4Y·15Y·20Y·30Y·50Y 와 IRS 4Y~30Y · OIS 는 curve_src` : null,
    /*  ⚠ **덤프가 제 글에 마크다운을 적어 보낸다** — 실측 2026-12-01:
        `curve_src.irs.shallow` = 「… 1년·3년 백분위는 `**원리상**` 못 만든다」.
        [OWNER 2026-12-01 15:15] 「**No markdown characters (`**` etc.)** … anywhere on
        screen」 ⇒ 글자는 덤프의 것을 그대로 쓰고 **별표만 걷는다**(글을 고쳐 쓰면 덤프와
        화면이 갈린다). 덤프 쪽을 고치는 것이 뿌리지만 **덤프와 코드를 한 커밋에 섞지
        않는다**(CLAUDE.md) ⇒ `docs/SHARED_QUEUE.md` 에 올렸다. */
    src?.irs.shallow?.replaceAll('**', '') ?? null,
    '3M C+R 은 캐리(수준 − CD 91D)와 롤(오늘 커브)을 합친 것 · 줄 툴팁이 C+R/σ 를 든다',
  ]
    .filter((x): x is string => x != null)
    .join(' · ')

  return (
    <VStack gap={2} height="100%">
      <RatesTab
        govt={govtAll}
        govtSrcAsof={govtSrc.length ? (src?.credit.asof ?? null) : null}
        irs={irsAll}
        irsSrcAsof={irsSrc.length ? (src?.irs.asof ?? null) : null}
        ois={ois}
        oisNote={src ? `OIS ${src.ois.asof} · KOFR 포함 · 테너 축이 1W 부터라 위 둘과 다르다` : null}
        futures={futures}
        dates={dates}
        matrix={matrix}
        matrixAsof={u.asof}
        asof={u.asof}
        source={`수준 기준 ${u.asof} · %${histAsof && histAsof !== u.asof ? ` · 변화 1W·1M·1Y 기준 ${histAsof}` : ''}`}
        info={info}
      />
    </VStack>
  )
}
