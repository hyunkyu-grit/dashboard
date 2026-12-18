/* 시뮬레이션 **시나리오**의 손잡이 전부 — v2 `src/sim/scenario.ts` 를 그대로 옮겼다.
 *
 * [OWNER 2026-11-09] 「시뮬레이션 포지션은 화면에서 손으로 입력」 · 저장 없음.
 *
 * ── 왜 이 파일이 생겼나 ──────────────────────────────────────────────────────
 * 1판은 **앵커 3Y 고정 · 스프레드 0 · 이벤트 없음 · 직선 경로**로 좁혀 두고, 못 하는
 * 넷을 화면에 글자로 적었다(`SIM_NOT_YET`). 2판은 그 넷을 **실제로 받는다** — 그래서
 * 그 글자가 사라졌다. 없는 것을 적는 것은 정직이지만, 받을 수 있는데 적어 두는 것은
 * 거짓이다.
 *
 * ⛔ **두 번째 판본 금지.** 산술은 v2 가 정본이고 여기는 글자 그대로의 이식이다 —
 *   고칠 일이 생기면 **저쪽을 먼저** 고치고 그 다음에 여기를 맞춘다. 정본:
 *   `sauron-v2/src/sim/scenario.ts`.
 *
 * 이 파일은 **순수하다** — fetch 도 DOM 도 없다. 그래서 규칙을 DOM 없이 검증할 수 있다.
 */

/* ── 케이스 넷 ──────────────────────────────────────────────────────────────
 *
 * [v2 OWNER 2026-08-10] 「실행결과 나란히 보여주는 거 ㄱㄱ」. 실행 하나가 **넷을
 * 전부** 돌린다 — 셋만 있는 결과 화면은 「비교」라는 이 화면의 목적을 반쪽으로 만든다.
 *
 * 방향은 **채권시장 관행**이다 — 불은 금리 하락, 베어는 상승(주식의 불/베어와 반대).
 */
export type CaseId = 'base' | 'bull' | 'bear' | 'crisis'

export const SIM_CASES: readonly { id: CaseId; label: string }[] = [
  { id: 'base', label: 'Base' },
  { id: 'bull', label: 'Bull' },
  { id: 'bear', label: 'Bear' },
  { id: 'crisis', label: 'Crisis' },
]

/** 기준금리 이벤트 한 건 [v2 OWNER 2026-08-10 — 제목은 「기준금리 이벤트」].
 *
 * `cdSpreadBp` 는 CD 가 기준금리 **대비** 더(덜) 움직이는 폭이다. 이 손잡이가 커브
 * 스프레드 쪽이 아니라 이벤트 안에 있는 까닭은 엔진이다: `_cum_shock_r` 은 τ ≤ 0.25
 * 에서 이 계단의 누적 bp 를 그대로 쓰고 터미널 쇼크 노드를 쳐다보지 않는다. 즉 CD 가
 * 기준금리와 다르게 움직인다는 주장은 **여기 실려야만** 3M 마디에 닿는다. */
export type RateEvent = {
  key: number
  /** ISO 날짜. 비면 아직 안 고른 것이라 페이로드에서 빠진다. */
  date: string
  /** 기준금리 변동, bp. 인하가 흔하므로 씨앗은 −25 다. */
  shiftBp: number
  /** CD 추가, bp. 0 = 「CD 는 기준금리만큼 움직인다」. */
  cdSpreadBp: number
}

let evSeq = 0
export function newEvent(date = ''): RateEvent {
  evSeq += 1
  return { key: evSeq, date, shiftBp: -25, cdSpreadBp: 0 }
}

/** 앵커 — 목표 변동을 **어느 국고 기둥에서** 말하는가.
 *
 * 트레이더는 「IRS 3Y 커브 노드를 30bp 민다」라고 말하지 않고 「국고 10Y 가 30bp
 * 오르면」이라고 말한다. 설계는 국고 기둥에서 하고 전선에는 3Y 기준으로 환산해 싣는다. */
export type AnchorTenor = '1Y' | '3Y' | '5Y' | '10Y'
export const ANCHOR_TENORS: readonly AnchorTenor[] = ['1Y', '3Y', '5Y', '10Y']

export type ScenarioCase = {
  /** 지평 끝의 목표 변동(bp), **앵커 기둥 기준**. 음수면 하락. */
  shockBp: number
  /** 1Y 가 3Y 대비 더(덜) 움직이는 폭, bp. 0 = 나란히. */
  spread1y: number
  /** 10Y 가 3Y 대비 더(덜) 움직이는 폭, bp. */
  spread10y: number
  events: RateEvent[]
  /** **손댄** 경유지만: 날 → bp. 손댔는지를 **값으로 추론하지 않는 것**이 핵심이다
   *  [v2 SIM2-2] — 우연히 직선에 놓인 편집이 목표를 바꾸는 순간 지워진다. */
  waypoints: Record<number, number>
}

export type Scenario = {
  cases: Record<CaseId, ScenarioCase>
  anchorTenor: AnchorTenor
  /** 달력 일수. 엔진이 영업일로 환산한다. */
  days: number
  /** `ramp` 는 기간에 걸쳐 선형으로, `step` 은 첫날 한 번에. */
  shape: 'ramp' | 'step'
}

const seedCase = (bp: number): ScenarioCase => ({
  shockBp: bp,
  spread1y: 0,
  spread10y: 0,
  events: [],
  waypoints: {},
})

/** v2 `DEFAULT_CASES` 와 같은 씨앗. */
export const DEFAULT_CASES: Record<CaseId, ScenarioCase> = {
  base: seedCase(30),
  bull: seedCase(-50),
  bear: seedCase(100),
  crisis: seedCase(250),
}

/** v2 `DEFAULT_SCENARIO` 와 같은 씨앗 — 180일 · 앵커 3Y · ramp. */
export const DEFAULT_SCENARIO: Scenario = {
  cases: DEFAULT_CASES,
  anchorTenor: '3Y',
  days: 180,
  shape: 'ramp',
}

/* ── 앵커 환산 ─────────────────────────────────────────────────────────────── */

/** 스프레드는 3Y 대비로 정의되므로(s(3Y) ≡ 0) 앵커 τ 의 최종 이동은
 *  `base_wire + s_rel(τ)` 이다. 사용자가 말한 목표 X 가 그 자리에 오려면
 *  `base_wire = X − s_rel(τ)` 여야 한다. 앵커가 3Y 면 항등식이다. */
export function tenorSpreadAt(tenor: AnchorTenor, spread1y: number, spread10y: number): number {
  switch (tenor) {
    case '1Y':
      return spread1y
    case '3Y':
      return 0
    case '5Y':
      return (spread10y * (5 - 3)) / (10 - 3)
    case '10Y':
      return spread10y
  }
}

export function toWireBp(c: ScenarioCase, anchor: AnchorTenor): number {
  return anchor === '3Y' ? c.shockBp : c.shockBp - tenorSpreadAt(anchor, c.spread1y, c.spread10y)
}

/** 환산이 무너지는 하한 [v2 N1, 오너 지시]. 이 아래로는 **막는다** — 조용히 0 으로
 *  떨어뜨리면 「설계한 시나리오」와 「돌아간 시나리오」가 갈린다. */
export const ANCHOR_FLOOR_BP = 0.5

/** 이 케이스를 이 앵커로 돌릴 수 없는 정직한 이유, 없으면 null.
 *  앵커 3Y 는 **절대 막지 않는다**(항등 경로). */
export function anchorError(c: ScenarioCase, anchor: AnchorTenor): string | null {
  if (anchor === '3Y') return null
  if (c.shockBp === 0) {
    return `목표 변동 0bp에서는 ${anchor} 앵커 환산이 정의되지 않아요 — 앵커를 3Y로 두거나 목표를 지정해 주세요.`
  }
  const wire = toWireBp(c, anchor)
  if (Math.abs(wire) < ANCHOR_FLOOR_BP) {
    return (
      `앵커 ${anchor} 목표(${c.shockBp}bp)가 그 테너 스프레드와 상쇄돼 3Y 환산이 ` +
      `${wire.toFixed(2)}bp (< ${ANCHOR_FLOOR_BP}bp)예요 — 목표나 스프레드를 조정해 주세요.`
    )
  }
  return null
}

/* ── 기준금리 이벤트 ───────────────────────────────────────────────────────── */

/** 지평 안에 드는 이벤트만. 날짜가 없는 줄(아직 안 고른 것)은 빠진다. */
function inWindow(events: readonly RateEvent[], baseDate: string, simDays: number): RateEvent[] {
  if (!baseDate) return []
  const base = Date.parse(baseDate)
  return events.filter((e) => {
    if (!e.date) return false
    const day = Math.round((Date.parse(e.date) - base) / 86_400_000)
    return day >= 0 && day <= simDays
  })
}

/** 지평 끝의 기준금리 누적 변동(bp) — 창 안의 이벤트만 센다. */
export function shortEndBpFrom(
  events: readonly RateEvent[],
  baseDate: string,
  simDays: number,
): number {
  return inWindow(events, baseDate, simDays).reduce((s, e) => s + e.shiftBp, 0)
}

/** 지평 끝의 CD 추가 스프레드 — **같은 창**의 이벤트 합.
 *  같은 창을 쓰는 것이 중요하다 [v2]: 마감일 뒤의 이벤트가 터미널 노드에만 들어가면
 *  커브의 끝점과 거기까지 가는 계단이 어긋나고, 그게 미리보기와 실행이 갈리는 자리다. */
export function cdSpreadBpFrom(
  events: readonly RateEvent[],
  baseDate: string,
  simDays: number,
): number {
  return inWindow(events, baseDate, simDays).reduce((s, e) => s + e.cdSpreadBp, 0)
}

/* ── 경유지(waypoint) 격자 ─────────────────────────────────────────────────── */

/** 스테퍼 한 걸음, 그리고 목표 칸의 걸음이기도 하다 [v2 `WAYPOINT_STEP_BP`]. */
export const WAYPOINT_STEP_BP = 5

/** 경유지의 대칭 클램프: ±max(|목표| + 50, 100). */
export function waypointClampMax(shockBp: number): number {
  return Math.max(Math.abs(shockBp) + 50, 100)
}

/** 손대지 않은 경유지의 **직선 위 기본값** — 목표 × day/기간, 0.1bp 로 반올림해서
 *  격자 기본값이 읽히게 둔다. */
export function lerpDefaultBp(targetBp: number, day: number, simDays: number): number {
  if (simDays <= 0) return 0
  return Math.round(((targetBp * day) / simDays) * 10) / 10
}

/** 손댈 수 있는 날들 — 30일 간격의 **중간점만**이다. D+0 과 마감일은 고정 핀이라
 *  여기 없다. 기간이 60일보다 짧으면 중간점이 없고 경로는 직선이다. */
export function waypointGrid(simDays: number): number[] {
  const out: number[] = []
  for (let i = 1; i < Math.floor(simDays / 30); i++) out.push(i * 30)
  return out
}

/** 화면이 그 날 칸에 보여줄 값 — 손댔으면 그 값, 아니면 직선 위 기본값. */
export function shownWaypointBp(c: ScenarioCase, day: number, simDays: number): number {
  const touched = c.waypoints[day]
  return typeof touched === 'number' && Number.isFinite(touched)
    ? touched
    : lerpDefaultBp(c.shockBp, day, simDays)
}

/** 기간이 바뀌면 격자가 바뀐다 — 새 격자에 없는 날의 편집은 **버린다** [v2].
 *  안 버리면 마감일이 지난 경유지를 그대로 물고 들어가 경로가 거짓이 된다. */
export function pruneWaypoints(
  touched: Record<number, number>,
  simDays: number,
): Record<number, number> {
  const grid = new Set(waypointGrid(simDays))
  const out: Record<number, number> = {}
  for (const [k, v] of Object.entries(touched)) if (grid.has(Number(k))) out[Number(k)] = v
  return out
}

export type Waypoint = { day: number; bp: number }

/**
 * 그 케이스의 경로 — D+0 · **손댄** 중간점들 · 마감일(목표) 순.
 *
 * ⚠ **안 손댄 날은 안 싣는다.** 화면은 그 자리에 직선 위 기본값을 보여주지만
 * (`lerpDefaultBp`, 0.1bp 반올림 — 읽히라고), 그 값을 페이로드에 넣으면 안 된다.
 * 엔진이 점들 사이를 선형 보간하므로 직선 위의 점을 빼는 것은 **정확히 등가**이고,
 * 넣는 것은 등가가 아니다.
 *
 * v2 실측 2026-08-14 (3Y 페이 100억 · 180일):
 *
 *     목표      두 점 직선        정확 격자        0.1bp 반올림 격자
 *     −50    −178,024,749    −178,024,749      −175,347,974   (+1.50%)
 *     +100    178,258,080     178,258,080       173,070,725   (−2.91%)
 *     +250    521,291,310     521,291,310       508,814,693   (−2.39%)
 *
 * 정확 격자는 두 점과 **원 단위까지 같다** — 격자 자체는 무해하다. 0.1bp 반올림만이
 * 답을 바꾸고, 그 크기가 경로 편차(0.03bp)의 90배다. 엔진에 「이 경로가 직선인가」를
 * 1e-9 로 재는 판정이 있어서, 반올림된 점 하나가 시나리오를 통째로 다른 갈래로 보낸다.
 */
export function buildWaypoints(c: ScenarioCase, simDays: number): Waypoint[] {
  const clamp = waypointClampMax(c.shockBp)
  const out: Waypoint[] = [{ day: 0, bp: 0 }]
  for (const day of waypointGrid(simDays)) {
    const touched = c.waypoints[day]
    if (typeof touched !== 'number' || !Number.isFinite(touched)) continue
    out.push({ day, bp: Math.max(-clamp, Math.min(clamp, touched)) })
  }
  out.push({ day: simDays, bp: c.shockBp })
  return out
}

/* ── 실행 전 검증 ──────────────────────────────────────────────────────────── */

/**
 * 요청이 나가기 **전에**, 사람 말로, 자리를 명명해서 — v2 `preRunErrors` 의 그 일.
 *
 * 존재 이유는 「조용히 빠지는 것들」이다 [v2 전체 앱 크리틱 #5]: 반쯤 채운 줄은 다리
 * 전개에서 조용히 건너뛰어졌고, 구간 밖 이벤트는 조용히 걸러졌다. 셋 다 화면은 멀쩡히
 * 돌아서 사용자는 자기가 넣은 조건이 반영된 줄 안다.
 *
 * 케이스 이름을 붙이는 까닭은 `anchorError` 와 같다 — 케이스 전환기 뒤에 숨어 있어서
 * 이름이 없으면 못 찾는다.
 */
export function preRunErrors(
  rowCount: number,
  scenario: Scenario,
  baseDate: string,
  activeCases: readonly CaseId[],
): string | null {
  if (!Number.isInteger(scenario.days) || scenario.days < 1) {
    return '기간(일)은 1 이상의 정수여야 해요.'
  }
  if (rowCount === 0) return '돌릴 줄이 없어요 — 상품·명목을 채워 주세요.'
  if (activeCases.length === 0) return '고른 시나리오가 없어요 — 하나는 켜 주세요.'
  for (const id of activeCases) {
    const label = SIM_CASES.find((c) => c.id === id)?.label ?? id
    const c = scenario.cases[id]
    const bad = anchorError(c, scenario.anchorTenor)
    if (bad) return `${label} 케이스: ${bad}`
    for (const e of c.events) {
      if (!e.date) {
        return `${label} 케이스: 날짜를 아직 안 고른 기준금리 이벤트가 있어요 — 날짜를 고르거나 지워 주세요.`
      }
      if (inWindow([e], baseDate, scenario.days).length === 0) {
        return `${label} 케이스: 기준금리 이벤트(${e.date})가 시뮬 구간 밖이라 반영되지 않아요 — 날짜를 옮기거나 지워 주세요.`
      }
    }
  }
  return null
}
