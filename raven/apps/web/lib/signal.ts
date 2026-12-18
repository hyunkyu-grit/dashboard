/* 신호 규칙 — **그림의 음영 창만** 움직인다. (2026-11-12)
 *
 * [OWNER · Flow 명세] 「No text signal cards and no row tint in tables. Signals are shown
 * only as shaded date windows behind charts, labelled 매수 우위 / 매도 우위.」
 *
 * ★★★ **표는 신호를 하나도 안 적는다** — 줄 틴트도, 배지도, 글자도 없다. 이 파일을 표
 *   부품에서 부르는 순간 명세를 깬 것이다. 부르는 자리는 **그림**뿐이다.
 *
 * ★ 문턱을 **한 곳에** 둔 까닭: 명세가 「Keep the thresholds as named constants in one
 *   config file」이라 못박았다. 화면마다 3 과 90 을 손으로 적으면 어느 날 한쪽만 바뀐다.
 */

import { WIN_1Y, rank1d, streak, windowPercentile } from './stats'

/** 연속 며칠이면 우위인가 — **순위와 같이** 걸려야 한다(2026-11-13). */
export const STREAK_ON = 3
/** 하루 순위 몇 % 위면 우위인가. */
export const RANK_ON = 95
/** 포지션 백분위 — 위쪽 문턱과 아래쪽 문턱(대칭). */
export const POS_HI = 95
export const POS_LO = 5

/** 그림 머리의 ⓘ 가 적는 규칙 한 줄 — 수를 화면이 베끼지 않게 여기서 짓는다. */
export const RULE_TEXT = `(연속 ≥${STREAK_ON} 이고 하루순위 ≥${RANK_ON}%) 또는 1년 포지션 ≥${POS_HI}% / ≤${POS_LO}%`

/** 크레딧 그림의 창 — 스프레드 20일 변화를 보는 창. */
export const CREDIT_LOOKBACK = 20

export type Side = 'buy' | 'sell' | null

/** 화면 글자 — 색은 안 입힌다(명세: 10px, muted, no colored text). */
export const SIDE_LABEL: Record<'buy' | 'sell', string> = {
  buy: '매수 우위',
  sell: '매도 우위',
}
/** 좁은 창(≥24px)에 들어가는 짧은 글자 — 음영 창 안의 라벨(FIX_SPEC §3.2). */
export const SIDE_SHORT: Record<'buy' | 'sell', string> = { buy: '매수', sell: '매도' }

/**
 * 하루의 우위 — **(연속 ≥3 이고 하루 순위 ≥95%) 또는 1년 포지션 백분위 ≥95% (매도: ≤5%)**.
 *
 * ★ 2026-11-13 (감사 C6 · FIX_SPEC §3.1): 앞 판은 셋을 **or** 로 묶었고(연속≥3 or 순위≥90
 *   or 포지션≥90) 선물 12계열의 1Y 창이 중위 **62%** 칠해졌다 — 「늘 켜진 깜빡이」.
 *   연속 혼자서는 너무 자주 켜진다(일별 수급은 부호가 잘 안 바뀐다) ⇒ 연속은 순위와
 *   **같이** 걸려야 한다. 실측 격자에서 이 조합이 31%·창 11개. 재는 자는
 *   `tools/check_shade_density.py`(중위 40% 넘으면 빨강).
 *
 * ★ **둘 다 걸리면 그날 «흐름의 부호»가 정한다**(명세). 그런 날은 실제로 난다 —
 *   포지션이 1년 꼭대기(매수 우위)인데 그날 크게 판(매도 우위) 날이다. 그때 화면이
 *   말해야 하는 것은 **오늘 무엇을 했나**이므로 흐름이 이긴다.
 * ⚠ 흐름이 0 이거나 못 잰 날은 **아무 쪽도 아니다** — `streak` 이 0 에서 끊기는 것과 같은 규율.
 */
export function sideOf(args: {
  /** 그날까지의 흐름(오래된 것부터). 마지막 칸이 그날이다. */
  flows: readonly (number | null | undefined)[]
  /** 그날까지의 누적 포지션. 없으면 포지션 규칙을 건너뛴다. */
  positions?: readonly (number | null | undefined)[]
}): Side {
  const { flows, positions } = args
  const f = flows[flows.length - 1]
  if (f == null || !Number.isFinite(f) || f === 0) return null

  const st = streak(flows)
  const rk = rank1d(flows, WIN_1Y)
  const pp = positions ? windowPercentile(positions, WIN_1Y) : null

  const big = rk != null && rk >= RANK_ON
  const buy = (st >= STREAK_ON && big && f > 0) || (pp != null && pp >= POS_HI)
  const sell = (st <= -STREAK_ON && big && f < 0) || (pp != null && pp <= POS_LO)

  if (buy && sell) return f > 0 ? 'buy' : 'sell'
  if (buy) return 'buy'
  if (sell) return 'sell'
  return null
}

/**
 * 계열 전체의 하루별 우위. 각 날은 **그날까지의 자료만** 보고 정한다
 * (뒤를 보면 그림이 미래를 아는 것처럼 음영이 깔린다 — 그건 거짓이다).
 */
export function sideSeries(
  flows: readonly (number | null | undefined)[],
  positions?: readonly (number | null | undefined)[],
): Side[] {
  return flows.map((_, i) =>
    sideOf({
      flows: flows.slice(0, i + 1),
      ...(positions ? { positions: positions.slice(0, i + 1) } : {}),
    }),
  )
}

/**
 * 크레딧 그림의 규칙 — 명세: 「a day is shaded when the selected sector's 3Y spread
 * 20-day change is greater than 0 **and** the selected investor's streak that day is ≥ +3」.
 * ⇒ 스프레드가 **벌어지는데** 그 주체가 **사고 있는** 날. 한쪽만으로는 음영이 안 깔린다.
 */
export function creditSideSeries(
  spread: readonly (number | null | undefined)[],
  flows: readonly (number | null | undefined)[],
  lookback: number = CREDIT_LOOKBACK,
): Side[] {
  return flows.map((_, i) => {
    const s = spread[i]
    const past = spread[i - lookback]
    if (s == null || past == null || !Number.isFinite(s) || !Number.isFinite(past)) return null
    if (s - past <= 0) return null
    return streak(flows.slice(0, i + 1)) >= STREAK_ON ? 'buy' : null
  })
}

export type Window = { from: number; to: number; side: 'buy' | 'sell' }

/**
 * 같은 쪽이 **이어진 날**을 창 하나로 묶는다 — 그림이 칠할 단위다.
 * 인덱스는 **닫힌 구간**(`from`·`to` 둘 다 포함)이다.
 */
export function windowsOf(sides: readonly Side[]): Window[] {
  const out: Window[] = []
  let cur: Window | null = null
  sides.forEach((s, i) => {
    if (s === null) {
      cur = null
      return
    }
    if (cur && cur.side === s && cur.to === i - 1) {
      cur.to = i
      return
    }
    cur = { from: i, to: i, side: s }
    out.push(cur)
  })
  return out
}
