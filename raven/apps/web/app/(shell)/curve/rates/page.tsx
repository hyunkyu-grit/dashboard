import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { UpstreamDown, type Universe, v2 } from '../_data'
import {
  SIGMA_LONG_DAYS,
  hedgeRows,
  lossRows,
  readRisk,
} from '../_data'
import { SECTOR_CODES, sectorLabel } from '../_data'
import { carry3M, carryRoll, crOverSigma, pctChange, roll3M, tenorToYears } from '../_data'
import { readCurveHist } from '../curve/_data'
import { type FuturesRow, type RateRow, RatesTab } from './RatesTab'

/* 커브 › 금리 — **「변화」 탭을 대체한다**(명세).
 *
 * 자료 셋을 **코드로** 엮는다:
 *   · 국고 수준·변화·1년 자리 → 레거시 `:8200 /api/universe`(오늘)
 *   · 국고 일별 이력          → `curve_hist.govt`(750영업일 · 1Y~50Y 여덟)
 *   · IRS 수준·이력           → `risk.json::swap.levels`(테너 여덟 · 날짜축 공유)
 *   · 100억 위험              → `lib/risk.ts` 의 `lossRows`·`hedgeRows`(위험 › 손실·헤지와 **같은 셈**)
 *
 * ⚠ **같은 수를 두 번 셈하지 않는다.** 위험 탭이 쓰던 함수를 그대로 부른다 — 여기서 다시
 *   짜면 같은 포지션의 CVaR 이 두 화면에서 갈린다.
 */

export const dynamic = 'force-dynamic'

const TENORS = ['6M', '9M', '1Y', '1.5Y', '2Y', '3Y', '5Y', '7Y', '10Y'] as const
const MATRIX_TENORS = ['1Y', '3Y', '5Y', '10Y'] as const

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
  } catch (e) {
    return (
      <Panel title="커브 › 금리" status="empty">
        <EmptyState
          kind="source-down"
          what="국고 · IRS · 국채선물"
          source=":8200 /api/universe"
          detail={e instanceof UpstreamDown ? '백엔드 무응답' : undefined}
        />
      </Panel>
    )
  }

  const hist = readCurveHist()
  const risk = readRisk()
  const loss = risk ? lossRows(risk) : []
  const hedge = risk ? hedgeRows(risk) : []

  /* 국고 이력 — `curve_hist.govt` 는 1Y~50Y 여덟뿐이라 6M·9M·1.5Y·7Y 는 **없다**. */
  const govtHist = new Map<string, (number | null)[]>()
  for (const t of hist?.govt.tenors ?? []) {
    if (t.values) govtHist.set(t.id, t.values)
  }
  const dates = hist?.govt.dates ?? []

  const noHistory: string[] = []

  /* ── C+R 의 재료 — 조달은 CD 91D(익일 RP 가 덤프에 없다 · `lib/carry.ts` 머리말) ──
     ★ 롤은 **오늘 커브**에서 읽는다. 커브의 마디 = 이 표의 테너와 그 수준(레거시 universe).
     ⚠ % 의 가드는 명세대로 **5bp** — 수준이 %단위라 0.05 다. 변화는 bp 라 100 으로 나눠 맞춘다. */
  const cdLive = (risk?.cd91?.values ?? []).filter((v): v is number => v != null)
  const cd = cdLive.length ? (cdLive.at(-1) as number) : null
  const PCT_FLOOR_RATE = 0.05
  const yearsOf = TENORS.map((t) => tenorToYears(t) ?? Number.NaN)
  const govtToday = TENORS.map(
    (t) => u.rows.find((r) => r.kind === 'govt' && tenorOfLabel(r.label) === t)?.now ?? null,
  )
  const pctOf = (level: number | null, chgs: Record<string, number | null>) =>
    Object.fromEntries(
      Object.entries(chgs).map(([k, c]) => [
        k,
        pctChange(level, c == null ? null : c / 100, PCT_FLOOR_RATE),
      ]),
    )
  const crOf = (level: number | null, levelsToday: readonly (number | null)[], t: string) =>
    carryRoll(carry3M(level, cd), roll3M(yearsOf, levelsToday, tenorToYears(t) ?? Number.NaN))

  const govt: RateRow[] = TENORS.map((t) => {
    const row = u.rows.find((r) => r.kind === 'govt' && tenorOfLabel(r.label) === t)
    const h = govtHist.get(t) ?? null
    if (!h) noHistory.push(`국고 ${t}`)
    const l = loss.find((x) => x.tenor === t)
    const hd = hedge.find((x) => x.tenor === t)
    return {
      id: `ktb-${t.toLowerCase()}`,
      tenor: t,
      level: row?.now ?? null,
      /*  레거시는 d1·mtd·ytd 셋만 준다. 1M·1Y 는 **이력에서** 센다 — 없으면 `-`.
          ⚠ 「0」과 「아직 못 잰다」를 섞지 않는다(CLAUDE.md). */
      chgs: {
        d1: row?.deltas.d1 ?? null,
        mtd: row?.deltas.mtd ?? null,
        ytd: row?.deltas.ytd ?? null,
        m1: chgOver(h, 21),
        y1: chgOver(h, 252),
      },
      pct: row?.range1y?.pct ?? null,
      pctChg: pctOf(row?.now ?? null, {
        d1: row?.deltas.d1 ?? null,
        mtd: row?.deltas.mtd ?? null,
        ytd: row?.deltas.ytd ?? null,
        m1: chgOver(h, 21),
        y1: chgOver(h, 252),
      }),
      cr: crOf(row?.now ?? null, govtToday, t),
      //   국고 이력은 % 라 σ 를 bp 로 — 안 맞추면 비율이 100배(실측 +106).
      crSigma: crOverSigma(crOf(row?.now ?? null, govtToday, t), h ?? [], 100),
      risk: l
        ? {
            weeklySigma: l.weeklySigma,
            cvar95: l.cvar95,
            tail: l.cvarRatio,
            hedged:
              hd?.hedgedWeekly != null && hd.rawWeekly != null && hd.rawWeekly !== 0
                ? (hd.hedgedWeekly / hd.rawWeekly) * 100
                : null,
          }
        : null,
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
  const irs: RateRow[] = TENORS.map((t) => {
    /*  ⚠ `swap.levels` 는 **테너 이름이 아니라 자리**로 색인된다(`lib/risk.ts:373`).
        이름으로 집으면 조용히 `undefined` 가 되고 줄 전체가 `-` 로 선다. */
    const ti = swap?.tenors?.indexOf(t) ?? -1
    const vals: (number | null)[] | null = ti >= 0 ? (swap?.levels?.[ti] ?? null) : null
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
    if (!vals) noHistory.push(`IRS ${t}`)
    return {
      id: `irs-${t.toLowerCase()}`,
      tenor: t,
      level: last,
      chgs: {
        d1: chg,
        mtd: null,
        ytd: null,
        m1: chgOver(vals, 21),
        y1: chgOver(vals, 252),
      },
      pct,
      pctChg: pctOf(last, { d1: chg, mtd: null, ytd: null, m1: chgOver(vals, 21), y1: chgOver(vals, 252) }),
      //   IRS 캐리는 (고정 − CD 91D) × 3/12 — 국고와 **같은 식**이고 조달이 같다(명세).
      cr: crOf(last, irsToday, t),
      crSigma: crOverSigma(crOf(last, irsToday, t), vals ?? [], 100),
      risk: null,
      history: vals,
    }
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

  /* 금리 행렬 — 크레딧은 **국고 + 섹터 스프레드**. 섹터는 **코드로** 잇는다. */
  const cols = ['국고', 'IRS', ...SECTOR_CODES.filter((c) => c !== 'MSB').map(sectorLabel)]
  const codeOf = SECTOR_CODES.filter((c) => c !== 'MSB')
  /*  칸마다 수준 · 1D 변화 · 1Y 자리(행렬의 색 토글이 읽는다). 크레딧 1D = 국고 1D + 스프레드 1D(둘 다 bp).
      크레딧 **수준**의 1Y 자리는 덤프에 이력이 없어 `null` — 지어내지 않는다. */
  const cell = (value: number | null, d1: number | null, pct: number | null) => ({ value, d1, pct })
  const cells = MATRIX_TENORS.map((t) => {
    const gr = govt.find((r) => r.tenor === t)
    const ir = irs.find((r) => r.tenor === t)
    const g = gr?.level ?? null
    const rest = codeOf.map((code) => {
      const sp = u.rows.find((r) => r.kind === 'credit' && r.id === `CRD-${code}-${t}`)
      const gd = gr?.chgs.d1 ?? null
      const sd = sp?.deltas.d1 ?? null
      return cell(
        g == null || sp?.now == null ? null : g + sp.now / 100,
        gd == null || sd == null ? null : gd + sd,
        null,
      )
    })
    return [cell(g, gr?.chgs.d1 ?? null, gr?.pct ?? null), cell(ir?.level ?? null, ir?.chgs.d1 ?? null, ir?.pct ?? null), ...rest]
  })

  return (
    <div className="cv-root">
      <RatesTab
        govt={govt}
        irs={irs}
        futures={futures}
        dates={dates}
        /* 목업 04: 행 = 상품(국고·IRS·크레딧) · 열 = 테너. 셈은 테너 줄로 했으니 여기서 뒤집는다. */
        matrix={{ rows: cols, cols: [...MATRIX_TENORS], cells: cols.map((_, ci) => cells.map((row) => row[ci] ?? { value: null, d1: null, pct: null })) }}
        asof={u.asof}
        source={`기준 ${u.asof} · %`}
        noHistory={noHistory}
      />
    </div>
  )
}
