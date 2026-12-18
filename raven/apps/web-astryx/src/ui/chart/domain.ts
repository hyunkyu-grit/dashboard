/* 막대 그림의 **값축 범위** — 순수 함수라 시험이 잴 수 있다.
 *
 * ★ `SeriesChart` 의 `zeroBase` 가 쓰던 셈을 **그대로** 꺼낸 것이다(2026-11-20). 꺼낸 까닭:
 *   「자동으로 맞춘 범위가 그린 점을 **다 품나**」는 눈으로 못 보고, 캔버스라 DOM 으로도
 *   못 센다 ⇒ 셈을 함수로 두고 `guards/flow-lending.test.ts` 가 그 불변식을 잰다.
 * ★★★ 0 을 **반드시** 품는다 — 값이 전부 같은 부호면(−3.0 · −2.6) 자동 눈금이
 *   [−3.1, −2.5] 를 잡아 **0 선이 화면 밖**으로 나가고, 막대가 상자 밑에서 자라는 것처럼
 *   보여 **음수가 큰 양수로 읽힌다**(실측 2026-11-18 · 아카이브 타일).
 */

/** 숨구멍 — 위아래로 범위의 이만큼씩 더 벌린다. 끝 막대가 테두리에 붙지 않게. */
const PAD_SHARE = 0.12

/**
 * 0 을 품은 값축 범위. 값이 하나도 없으면 `null`(부르는 쪽이 LWC 기본에 맡긴다).
 *
 * ⚠ 위아래가 같으면(전부 0) LWC 가 빈 범위를 싫어한다 — **한 칸 벌린다.**
 */
export function zeroDomain(
  values: readonly (number | null | undefined)[],
): {minValue: number; maxValue: number} | null {
  const vs = values.filter((v): v is number => v != null && Number.isFinite(v))
  if (vs.length === 0) return null
  const lo = Math.min(0, ...vs)
  const hi = Math.max(0, ...vs)
  const pad = lo === hi ? 1 : (hi - lo) * PAD_SHARE
  return {minValue: lo - pad, maxValue: hi + pad}
}
