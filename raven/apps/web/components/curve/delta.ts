/* 커브 Δ — **순수 함수**로 뺀다.
 *
 * 왜 부품 안에 두지 않나: 명세의 Verify 에 「Δ row equals 오늘 minus the compare curve」가
 * 있는데, JSX 안에 있으면 그걸 **화면을 띄워야만** 잴 수 있다. 수를 내는 자리를 밖으로
 * 빼면 시험이 수로 잡는다.
 */

/** 그 막대의 **판정** — `'up'` 이 초록이다(`FitChart` 의 `FitBar.good`). */
export type BarGood = 'up' | 'down' | 'none'

export type DeltaBar = { label: string; value: number | null; good: BarGood }

/**
 * `Δ = 오늘 − 비교`, **bp**. 수준이 %라 100을 곱한다.
 *
 * ⚠ 한쪽이라도 없으면 **없다** — 0 이 아니다. 0 으로 채우면 「안 움직였다」가 되고 그건 거짓이다.
 * ⚠ 색은 **좋/나쁨**이다([OWNER 2026-11-02]). 금리가 내리면 우리에게 좋으므로 **음수가 초록**.
 *   0 은 판정이 없다 — 「안 움직인 것이 좋다」고 말하지 않는다.
 */
export function curveDelta(
  labels: readonly string[],
  today: readonly (number | null)[],
  other: readonly (number | null)[],
): DeltaBar[] {
  return labels.map((label, i) => {
    const a = today[i]
    const b = other[i]
    const v =
      a == null || b == null || !Number.isFinite(a) || !Number.isFinite(b)
        ? null
        : (a - b) * 100
    const good: BarGood = v == null || v === 0 ? 'none' : v < 0 ? 'up' : 'down'
    return { label, value: v, good }
  })
}
