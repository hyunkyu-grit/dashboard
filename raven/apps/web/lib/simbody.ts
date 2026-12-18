/* 시뮬레이션 요청 몸통을 **짓는** 한 자리 — 순수 함수다(DB·네트워크를 모른다).
 *
 * [OWNER 2026-11-10] 「모멘텀부터 시뮬레이션까지 쭉 가자」 · 「계산 성능이 많이 필요하거나
 * 한 것들을 백엔드에 몰아줘야지」.
 *
 * ── 여기가 «셈»인가 ──────────────────────────────────────────────────────────
 * 「화면은 셈하지 않는다」는 **결과를 셈하지 말라**는 규율이다. 여기서 짓는 것은
 * **입력의 모양**이고, 엔진이 그 노드들을 보간해 커브를 세운다 — 노드를 하나 빼면
 * **엔진의 보간이 달라진다.** 그래서 v2 의 산술을 **글자 그대로** 옮겼고, 바꾸지 않는다.
 *   정본: `sauron-v2/src/sim/scenario.ts::generateShockCurves` · `buildSimulateBody`
 *   ⛔ **두 번째 판본 금지** — 여기서 한 줄이라도 고치면 같은 시나리오가 두 자리에서
 *      다른 커브를 그린다. 고칠 일이 있으면 **저쪽을 먼저** 고친다.
 *
 * ── 이 판이 좁히는 것 (1판 · 2026-11-10) ──────────────────────────────────────
 * v2 는 앵커 테너(1Y/3Y/5Y/10Y) · 커브 스프레드(1Y·10Y) · 기준금리 이벤트 · 경유지 격자를
 * 다 받는다. 1판은 **앵커 3Y 고정 · 스프레드 0 · 이벤트 없음**으로 좁힌다:
 *   · 앵커 3Y 는 환산이 **항등**이라(`toWireBp`) 막힐 자리가 없다. 다른 앵커는 목표가
 *     0 에 가까우면 환산이 무너져 v2 가 **막는다**(`ANCHOR_FLOOR_BP`) — 그 문을 1판에
 *     열어 두면 「설계한 시나리오」와 「돌아간 시나리오」가 조용히 갈린다.
 *   · 스프레드·이벤트를 0 으로 두면 `generateShockCurves` 가 **평행 쇼크**를 낸다.
 * ⬜ 그 셋은 다음 판이다. **지금 못 하는 것을 화면이 글자로 적는다.**
 */

import {
  buildWaypoints,
  type CaseId,
  cdSpreadBpFrom,
  type Scenario,
  shortEndBpFrom,
  toWireBp,
} from '@/lib/simscenario'

/** 쇼크 커브의 마디 하나 — `t` 는 연 단위 만기, `val` 은 bp. */
export type ShockNode = { t: number; val: number }

/** 엔진이 받는 다리 한 줄 — `/api/instruments/expand` 가 돌려준 모양 그대로 싣는다. */
export type EngineLeg = Record<string, unknown>

export type SimShape = 'ramp' | 'step'

export type SimulateBody = {
  positions: EngineLeg[]
  shockCurves: { bondCurves: Record<string, ShockNode[]>; swapCurve: ShockNode[] }
  dailyShockCurves: { bondCurves: Record<string, ShockNode[]>; swapCurve: ShockNode[] }
  fundingEvents: { date: string; shiftBp: number }[]
  simDays: number
  shockType: SimShape
  shockMode: 'matrix'
  baseShockBp: number
  baseDate: string
  irsCurves: unknown[]
  customPath: { day: number; bp: number }[]
  sigma_bp: number
  fundingStepping: boolean
  includeDistribution: boolean
}

/**
 * 터미널 쇼크 커브 — **마디 열하나**. v2 `generateShockCurves` 를 그대로 옮겼다.
 *
 * ⛔ **마디를 빼거나 더하지 마라.** 엔진이 이 사이를 보간하므로 노드 수가 바뀌면 커브가
 *   바뀐다(v2 주석: 「노드를 빼면 엔진의 보간이 달라진다」).
 * ⚠ 채권의 짧은 끝은 스왑과 다르다 — 3M 이 CD 가 아니라 **기준금리**를 따른다.
 *   그래서 `bondCurves` 의 0.25·0.5 마디만 다르게 센다.
 */
export function generateShockCurves(
  baseShockBp: number,
  spread1y = 0,
  spread10y = 0,
  shortEndBp = 0,
  cdSpreadBp = 0,
  irsSpread = 0,
): SimulateBody['shockCurves'] {
  const shortSpread = shortEndBp - baseShockBp
  const cdSpread = shortSpread + cdSpreadBp
  const sixMSpread = cdSpread + ((spread1y - cdSpread) * (0.5 - 0.25)) / (1.0 - 0.25)
  //   30Y 손잡이가 없다 — 10Y 를 끌고 간다(v2 와 같은 자리).
  const spread30y = spread10y
  const nodes: [number, number][] = [
    [1 / 365, shortSpread],
    [0.25, cdSpread],
    [0.5, sixMSpread],
    [1, spread1y],
    [2, (spread1y * (3 - 2)) / (3 - 1)],
    [3, 0],
    [5, (spread10y * (5 - 3)) / (10 - 3)],
    [7, (spread10y * (7 - 3)) / (10 - 3)],
    [10, spread10y],
    [20, spread10y + (spread30y - spread10y) * 0.5],
    [30, spread30y],
  ]
  const sixMBond = shortSpread + ((spread1y - shortSpread) * (0.5 - 0.25)) / (1.0 - 0.25)
  const bondNodes: [number, number][] = nodes.map(([t, s]) =>
    t === 0.25 ? [t, shortSpread] : t === 0.5 ? [t, sixMBond] : [t, s],
  )
  return {
    bondCurves: { 국채: bondNodes.map(([t, s]) => ({ t, val: baseShockBp + s })) },
    swapCurve: nodes.map(([t, s]) => ({ t, val: baseShockBp + s + irsSpread })),
  }
}

/**
 * 요청 몸통 — 다리들과 **한 케이스**로. 손잡이는 `lib/simscenario.ts` 가 들고 있다.
 *
 * ── 2판에서 열린 것 ─────────────────────────────────────────────────────────
 * 1판은 앵커 3Y 고정 · 스프레드 0 · 이벤트 없음 · 직선 경로로 좁혀 두고 그 넷을
 * 「아직 안 받는 것」으로 화면에 적었다. 2판은 v2 가 받는 것을 **다 받는다** —
 * 그래서 그 목록(`SIM_NOT_YET`)이 사라졌다. 정본은 여전히 v2 이고
 * (`sauron-v2/src/sim/scenario.ts::buildSimulateBody`), 이 함수는 그 이식이다.
 *
 * ⚠ `irsCurves` 를 **비워** 보낸다 — 백엔드가 기준일 IRS 스냅샷에서 읽는다(v2 와 같다).
 * ⚠ `shape: 'step'` 은 경로를 **비운다**. 직선 경로와 계단 인자를 같이 보내면 엔진이
 *   경로를 따르고 계단을 무시한다 — 둘을 같이 보내면 「무엇이 돌았는지」를 못 말한다.
 * ⚠ 경로는 **앵커 기둥**에서 설계한 bp 이므로 전선에 실을 때 같은 비율로 환산한다
 *   (`wireBp / shockBp`). 앵커 3Y 면 비율이 1 이라 항등식이다. 목표가 0 이면(앵커 3Y
 *   에서만 가능) 나눌 수 없으므로 비율을 1 로 둔다 — 그때 경로도 전부 0 이다.
 */
export function buildSimulateBody(args: {
  legs: EngineLeg[]
  baseDate: string
  simDays: number
  shape: SimShape
  scenario: Scenario
  caseId: CaseId
}): SimulateBody | null {
  const { legs, baseDate, simDays, shape, scenario, caseId } = args
  if (legs.length === 0 || !baseDate) return null
  const c = scenario.cases[caseId]
  const shortEndBp = shortEndBpFrom(c.events, baseDate, simDays)
  const cdBp = cdSpreadBpFrom(c.events, baseDate, simDays)
  const wireBp = toWireBp(c, scenario.anchorTenor)
  return {
    positions: legs,
    shockCurves: generateShockCurves(wireBp, c.spread1y, c.spread10y, shortEndBp, cdBp),
    dailyShockCurves: { bondCurves: {}, swapCurve: [] },
    /* 이 배열이 **커브의 짧은 끝**을 정한다 — 엔진의 `_cum_shock_r` 은 τ ≤ 0.25 에서
       이 계단의 누적 bp 를 그대로 쓰고 터미널 노드를 안 본다. 그래서 여기 나가는 값은
       **CD 의 그날 이동**이다: 기준금리 변동 + CD 추가. 창 밖의 이벤트도 그대로 보낸다 —
       자르는 것은 위 두 스칼라(터미널 값)뿐이고, 엔진은 자기 지평 안에서만 계단을
       밟으므로 결과는 같고 사용자가 적어 둔 것을 조용히 버리지 않는다. */
    fundingEvents: c.events
      .filter((e) => e.date)
      .map((e) => ({ date: e.date, shiftBp: e.shiftBp + e.cdSpreadBp })),
    simDays,
    shockType: shape,
    //   언제나 matrix — `parallel` 은 `swapCurve` 를 통째로 버린다(v2 주석 ③).
    shockMode: 'matrix',
    baseShockBp: wireBp,
    baseDate,
    irsCurves: [],
    customPath:
      shape === 'ramp'
        ? buildWaypoints(c, simDays).map((w) => ({
            day: w.day,
            bp: c.shockBp === 0 ? w.bp : (w.bp * wireBp) / c.shockBp,
          }))
        : [],
    //   분위수 팬을 끄므로 닿지 않지만 백엔드 계약이 (0, 25] 라 기본값을 명시한다.
    sigma_bp: 2.0,
    //   스왑 전용 범위에서는 구조적으로 false 다.
    fundingStepping: false,
    includeDistribution: false,
  }
}

/* ── 방향 이름 ────────────────────────────────────────────────────────────────
 *
 * ⛔⛔ **내가 거꾸로 적었다 — 2026-11-10.** 1판에서 `direction: +1` 을 「리시브」라 적었다.
 *   v2 `src/backtest/book.ts::directionLabel` 은 **`direction > 0` 이 「페이」**다. 손으로
 *   한 번 돌려 보니 3Y +1 에 **금리가 오르는데 이익**이 났고(+55,032,730원) 그래서 드러났다.
 *   ⇒ v2 가 그 자리에 적어 둔 말이 정확하다 — **「라벨이 거래와 조용히 어긋나면 라벨이
 *     없는 것보다 나쁘다」.** 그래서 이 규칙도 **옮겨 온다**(지어내지 않는다).
 *
 * ★ v2 는 `bookKindOf(id)` 로 갈래를 풀지만 우리는 카탈로그가 **갈래를 함께 준다**
 *   (`{outright, spread, fly, forward, cashbond, assetswap, futures, futuresswap}`)
 *   ⇒ 그것을 그대로 쓴다. 같은 규칙, 다른 입구다.
 */

/** 채권 갈래 — **살 수만 있다** [OWNER 2026-08-14 「국고채는 매도는 없는거고」]. */
export const BOND_KINDS = new Set(['cashbond', 'assetswap'])

/**
 * 방향 한 줄의 이름. **단어를 지어내지 않고 다리를 적는다**(v2 의 플라이 규칙).
 *
 * ⚠ 퓨처스왑의 `+1` 은 2026-09-22 에 **뜻이 뒤집혔다** [OWNER 「스왑 − 채권현물 또는
 *   국채선물」] — 엔진의 `futures.py` 와 한 문장이어야 한다.
 */
export function directionLabel(id: string, kind: string, direction: number): string {
  if (BOND_KINDS.has(kind)) return '매수'
  //   선물: +1 = 가격 롱 = 매수(금리가 내리면 이득).
  if (kind === 'futures') return direction > 0 ? '매수' : '매도'
  if (kind === 'futuresswap')
    return direction > 0 ? 'IRS 페이 · 선물 매수' : 'IRS 리시브 · 선물 매도'
  const legs = id.split('-')
  const pay = direction > 0 ? '페이' : '리시브'
  const rec = direction > 0 ? '리시브' : '페이'
  if (legs.length === 3) return `${legs[1]} ${pay} · ${legs[0]}/${legs[2]} ${rec}`
  if (legs.length === 2) {
    const word = direction > 0 ? '스티프너' : '플래트너'
    return `${word} (${legs[1]} ${pay} · ${legs[0]} ${rec})`
  }
  return pay // 아웃라이트 — 스왑 하나다
}

/** 그 갈래가 **방향을 고를 수 있나.** 채권은 못 고른다(매수만). */
export function canChooseDirection(kind: string): boolean {
  return !BOND_KINDS.has(kind)
}
