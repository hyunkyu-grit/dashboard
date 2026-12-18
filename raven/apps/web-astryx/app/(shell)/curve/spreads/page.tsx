/* ★ **옮긴 화면 (2026-11-16 · `apps/web` → `apps/web-astryx`).** 읽기·셈·프롭은 그대로고
 *   바뀜 것은 셋뿐이다: 틀 클래스 → `VStack` · 옛 Tailwind 패널/빈상태 부품 → Astryx. */
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/Layout'
import { Panel } from '@/src/ui/shell/Panel'
import { carry3M, carryRoll, combineCR, readRisk, roll3M, tenorToYears } from '@/app/(shell)/curve/_data'
import { CURVE_HIST_SOURCE, readCurveHist } from '@/app/(shell)/curve/curve/_data'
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
      <Panel title="Spreads" status="empty">
        <Text type="supporting" color="secondary">{`${'스프레드 이력'} · ${CURVE_HIST_SOURCE}`}</Text>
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
  /*  ⛔ **`%` 열이 사라져 `pctChange` 와 그 가드도 같이 지웠다** [OWNER 2026-11-30].
      수준이 bp 스프레드라 % 변화는 퍼센트의 퍼센트이고, 분모가 0 을 지나면 부호가
      뒤집힌다 — `PCT_FLOOR_BP 5` 가 그 흉터였다. `ChgCell` 이 `ofRate` 로 안 세운다.

  /*  ⛔ **PCA z 를 여기서 안 센다** [OWNER 2026-11-26 B6] — `IRS z` 열이 빠졌고 그 셈의
      소비자가 이 화면에서 **0** 이 됐다. `pcaResidualZ` 자체는 `curve/factor`(PCA 탭)의
      것이고 그대로 산다 — 지운 것은 **이 화면의 호출**뿐이다.
      ⚠ `risk.json::swap` 은 **그대로 읽는다** — 아래 테너×테너 행렬(`lastOf`)의 다리다
        ⇒ 덤프 열이 마지막 독자를 잃지 않는다(`tools/check_dump_consumers.py`). */
  const swap = riskD?.swap ?? null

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
      cr: crOfPair(p.family, p.tenors ?? []),
      history: c?.values ?? null,
    })
  }

  /*  행렬 — 커브 일곱 × 레인 여덟.
      ⛔ **열 이름·칸을 짓던 두 줄을 지웠다**(2026-11-26) — 쓰는 곳이 **0** 이었다(biome
        `noUnusedVariables` 가 둘을 집었고 `_` 만 붙이면 매 그림마다 도는 죽은 셈이 남는다).
        아래 `matrix` 가 제 열과 칸을 따로 짓는다. 되살릴 일이 생기면 그쪽에 짓는다. */
  const curvePairs = m.pairs.filter((p) => p.family === 'curve')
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
    <VStack gap={2} height="100%">
      <SpreadsTab
        rows={rows}
        dates={m.dates}
        /* 목업 05: Spread Matrix = IRS 테너 × 테너, 칸 = 열 − 행 (bp). 1D 는 그 차의 하루 변화. */
        matrix={ttMatrix}
        /*  ★ `asof` 는 **행렬 판 하나**의 머리다(`SpreadsTab.tsx:293`) ⇒ 그 판의 칸이 온
            자리인 `risk.json::swap` 의 기준일을 적는다. 앞 판은 `base0`(=`curve_hist.matrix`)
            의 날짜를 적었는데 **칸은 거기서 오지 않는다**(`lastOf` 가 `swap.levels` 를 읽는다)
            — 위 :102-103 이 「`risk.json::swap` 은 그대로 읽는다」라 적어 둔 그 다리다.
            §6 「패널마다 제 기준일 · 기준일 다른 패널끼리 빼지 않는다」.
            ⚠ **값은 안 바꿨다** [OWNER 2026-12-08 「display-only · 값 변경 금지」]. 실측
              2026-12-07 에는 둘이 **같은 날**이라 글자도 안 바뀐다 — 갈리는 날에만 드러난다.
            ★ 아래 `source` 는 **다른 판**(쌍 표 · `:264`)이고 그것은 `curve_hist` 가 맞다. */
        asof={swap?.asof ?? base0?.asof ?? d.today}
        /*  ⚠ **`IRS z` 를 설명하던 두 문장을 지웠다** [OWNER 2026-11-26 B6 「remove legend
             and header text that only served removed columns」]. 열이 없는데 설명이 남으면
             다음 사람이 그 열을 찾는다. */
        source={`기준 ${base0?.asof ?? d.today} · bp`}
        info={`${m.table} · ${m.dates.length}영업일`}
      />
    </VStack>
  )
}
