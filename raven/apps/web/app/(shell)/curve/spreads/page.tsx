import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { sectorLabel } from '../_data'
import { carry3M, carryRoll, combineCR, pcaResidualZ, pctChange, readRisk, roll3M, tenorToYears } from '../_data'
import { CURVE_HIST_SOURCE, readCurveHist } from '../curve/_data'
import { type SpreadRow, SpreadsTab } from './SpreadsTab'

/* 커브 › 스프레드 — `curve_hist.matrix` 하나가 네 종류를 다 든다.
 *
 * 줄(`pairs`) 열아홉 × 레인(`lanes`) 여덟 = 칸 152. 목록은 **국고 레인**의 줄을 세우고,
 * 아래 행렬이 커브 일곱을 레인 여덟에 펼친다.
 *
 * ⚠ 계열 열쇠(`sp-`·`fly-`·`bss-`·`fsw-`)는 `components/charts/series.ts` 의 지도와
 *   **글자까지 같아야** 한다. 틀리면 색 지도가 던진다 — 조용히 틀리지 않는다.
 */

export const dynamic = 'force-dynamic'

const SERIES_PREFIX: Record<string, string> = {
  curve: 'sp',
  fly: 'fly',
  bondswap: 'bss',
  futureswap: 'fsw',
}

/** 줄 id → 계열 열쇠. `bsw-1Y` → `bss-1y` · `3s10s` → `sp-3s10s`. */
function seriesIdOf(family: string, pairId: string, name: string): string {
  const p = SERIES_PREFIX[family] ?? family
  if (family === 'bondswap' || family === 'futureswap') return `${p}-${name.toLowerCase()}`
  return `${p}-${pairId}`
}

export default function SpreadsPage() {
  const d = readCurveHist()
  if (!d) {
    return (
      <Panel title="커브 › 스프레드" status="empty">
        <EmptyState kind="source-down" what="스프레드 이력" source={CURVE_HIST_SOURCE} />
      </Panel>
    )
  }

  const m = d.matrix
  const base = m.lanes.find((l) => l.isBase)?.code ?? 'KTB'
  const cellOf = (pair: string, lane: string) =>
    m.cells.find((c) => c.pair === pair && c.lane === lane) ?? null

  /* ── C+R — 다리마다 캐리(수준 − CD 91D)+롤(오늘 국고 커브)을 세고 **수준과 같은
     가중치**로 합친다(명세). 커브 = 뒤 − 앞 · 플라이 = 2·가운데 − 양 날개.
     ⚠ BSS 는 IRS − 국고 — IRS 커브는 국고 커브 + 그 테너의 BSS 로 세운다(덤프에 IRS 수준
       열이 따로 없다 · `bsw-3Y = −2.3bp` 와 `KTB 3Y` 로 실측). FSW 는 다리가 선물이라 **안
       센다**(`-`). */
  const riskD = readRisk()
  const cdLive = (riskD?.cd91?.values ?? []).filter((v): v is number => v != null)
  const cd = cdLive.length ? (cdLive.at(-1) as number) : null
  const govtYears = d.govt.tenors.map((t) => tenorToYears(t.id) ?? Number.NaN)
  const govtToday = d.govt.tenors.map((t) => t.now ?? null)
  const bswNow = (tn: string) => cellOf(`bsw-${tn}`, base)?.now ?? null
  const irsToday = d.govt.tenors.map((t, i) => {
    const b = bswNow(t.id)
    const k = govtToday[i] ?? null
    return b == null || k == null ? null : k + b / 100
  })
  const legCR = (tn: string, curve: readonly (number | null)[]) => {
    const yrs = tenorToYears(tn)
    if (yrs == null) return null
    const i = d.govt.tenors.findIndex((t) => t.id === tn)
    const level = i >= 0 ? (curve[i] ?? null) : null
    return carryRoll(carry3M(level, cd), roll3M(govtYears, curve, yrs))
  }
  const crOfPair = (family: string, tenors: readonly string[]): number | null => {
    if (family === 'curve' && tenors.length === 2) {
      return combineCR([
        { weight: -1, cr: legCR(tenors[0] as string, govtToday) },
        { weight: 1, cr: legCR(tenors[1] as string, govtToday) },
      ])
    }
    if (family === 'fly' && tenors.length === 3) {
      return combineCR([
        { weight: -1, cr: legCR(tenors[0] as string, govtToday) },
        { weight: 2, cr: legCR(tenors[1] as string, govtToday) },
        { weight: -1, cr: legCR(tenors[2] as string, govtToday) },
      ])
    }
    if (family === 'bondswap' && tenors.length === 1) {
      return combineCR([
        { weight: 1, cr: legCR(tenors[0] as string, irsToday) },
        { weight: -1, cr: legCR(tenors[0] as string, govtToday) },
      ])
    }
    return null
  }
  const PCT_FLOOR_BP = 5

  /* ── PCA z (FIX_SPEC §4.3) — IRS 수준 여덟의 3인자 잔차. BSS·FSW 의 **IRS 다리**가 그 테너의 값을
     받는다(스프레드의 잔차 = IRS 잔차 — 국고·선물 다리는 재구성하지 않으므로 그대로 상쇄된다).
     국고 커브·플라이 줄은 `null` — 국고 레벨 PCA 는 따로 안 돈다(돌리려면 오너 결정). */
  const swap = riskD?.swap ?? null
  const pz = swap ? pcaResidualZ(swap.levels) : null
  const irsZ = (tn: string): number | null => {
    const i = swap?.tenors.indexOf(tn) ?? -1
    return i >= 0 ? (pz?.z[i] ?? null) : null
  }

  const rows: Record<string, SpreadRow[]> = {}
  for (const p of m.pairs) {
    const c = cellOf(p.id, base)
    /*  묶음 통을 **먼저 세우고** 담는다 — 앞 판은 `;(rows[f] ??= []).push(…)` 였고
        린트가 「식 안의 대입」으로 집었다(2026-11-11). 식은 곁두리가 없어 보이는데 여기선
        통을 만들어 넣는 일을 같이 한다 — 줄을 갈라 적으면 둘 다 보인다. */
    const bucket = rows[p.family] ?? []
    rows[p.family] = bucket
    bucket.push({
      id: seriesIdOf(p.family, p.id, p.name),
      name: p.name,
      note: p.label,
      level: c?.now ?? null,
      chgs: c?.changes ?? {},
      pct: c?.range1y?.pct ?? null,
      pctChg: Object.fromEntries(
        Object.entries(c?.changes ?? {}).map(([k, v]) => [k, pctChange(c?.now ?? null, v, PCT_FLOOR_BP)]),
      ),
      cr: crOfPair(p.family, p.tenors ?? []),
      pcaZ:
        (p.family === 'bondswap' || p.family === 'futureswap') && p.tenors?.length === 1
          ? irsZ(p.tenors[0] as string)
          : null,
      history: c?.values ?? null,
    })
  }

  /* 행렬 — 커브 일곱 × 레인 여덟. **열 이름은 우리 지도에서** 온다(덤프 이름을 안 쓴다). */
  const curvePairs = m.pairs.filter((p) => p.family === 'curve')
  const cols = m.lanes.map((l) => sectorLabel(l.code))
  const cells = curvePairs.map((p) =>
    m.lanes.map((l) => {
      const c = cellOf(p.id, l.code)
      return { value: c?.now ?? null, d1: c?.changes?.d1 ?? null, pct: c?.range1y?.pct ?? null }
    }),
  )
  const base0 = cellOf(curvePairs[0]?.id ?? '', base)
  const TT = ['1Y', '2Y', '3Y', '5Y', '10Y']
  const lastOf = (tn: string, back = 0): number | null => {
    const i = swap?.tenors.indexOf(tn) ?? -1
    const lv = i >= 0 ? (swap?.levels[i] ?? []) : []
    const v = lv[lv.length - 1 - back]
    return v == null || !Number.isFinite(v) ? null : v
  }
  const ttMatrix = {
    rows: TT.map((t) => ({ id: '', label: t })),
    cols: TT,
    cells: TT.map((rt) =>
      TT.map((ct) => {
        if (rt === ct) return { value: null, d1: null, pct: null }
        const a = lastOf(ct)
        const b = lastOf(rt)
        const a1 = lastOf(ct, 1)
        const b1 = lastOf(rt, 1)
        const now = a == null || b == null ? null : (a - b) * 100
        const prev = a1 == null || b1 == null ? null : (a1 - b1) * 100
        return { value: now, d1: now == null || prev == null ? null : now - prev, pct: null }
      }),
    ),
  }

  return (
    <div className="cv-root">
      <SpreadsTab
        rows={rows}
        dates={m.dates}
        /* 목업 05: Spread Matrix = IRS 테너 × 테너, 칸 = 열 − 행 (bp). 1D 는 그 차의 하루 변화. */
        matrix={ttMatrix}
        asof={base0?.asof ?? d.today}
        source={`기준 ${base0?.asof ?? d.today} · bp`}
        info={[
          `${m.table} · ${m.dates.length}영업일`,
          pz
            ? `PCA z — IRS ${swap?.tenors.length ?? 0}테너 · 분해 ${pz.obs}일 · 3인자 설명력 ${pz.explained == null ? '-' : pz.explained.toFixed(1)}%`
            : 'PCA z — IRS 수준 덤프를 못 읽었다',
        ].join(' · ')}
      />
    </div>
  )
}
