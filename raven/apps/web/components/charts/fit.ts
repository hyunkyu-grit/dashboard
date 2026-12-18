/* 산점도의 **적합선** — 코이핀 `mov`·`ms` 가 구석에 `y = ax + b · R² = …` 를 글자로 적는다.
 *
 * ★ **회귀는 우리가 계산한다.** 그림 라이브러리가 그려 주는 추세선을 쓰면 식이 화면에 안 적히고,
 *   그러면 「a 가 0.3 이다」를 눈으로 어림하게 된다. 수를 글자로 적으려면 수를 가져야 한다.
 *
 * ⚠ 그림 부품(`Scatter.tsx`)이 `'use client'` 라 거기 두면 시험이 못 부른다 — 이 리포에서
 *   같은 자리로 세 번 옮겼다(`Treemap.tsx` 끝 · `tiles.ts` 머리 · `pills.ts` 머리).
 *
 * ⚠⚠ **R² 는 「좋다」가 아니다.** 0.9 여도 점이 열 개면 아무 말도 못 하고, 0.1 이어도 점이
 *   500개면 기울기는 뜻이 있다. 그래서 `n` 을 **같이** 돌려주고 화면이 같이 적는다.
 *   점이 셋 미만이면 **식을 안 낸다**(`null`) — 두 점을 잇는 직선의 R² 는 늘 1 이고,
 *   그건 적합이 아니라 자명이다. 그걸 「R² = 1.00」으로 적으면 가장 좋은 적합처럼 읽힌다.
 */

export type FitPoint = { x: number | null; y: number | null }

export type Fit = {
  /** 기울기. */
  a: number
  /** 절편. */
  b: number
  /** 결정계수. y 가 전부 같으면 **정의되지 않는다**(`null`) — 0 이 아니다. */
  r2: number | null
  /** 식을 낸 점 수. R² 혼자서는 아무 말도 못 하므로 **같이** 적는다. */
  n: number
  /** x 의 아래·위 — 선을 그릴 두 끝. 자료 밖으로 늘이지 않는다. */
  x0: number
  x1: number
}

/** 최소제곱 직선. 점이 셋 미만이거나 x 가 전부 같으면 **식이 없다**(`null`). */
export function linearFit(points: readonly FitPoint[]): Fit | null {
  const live = points.filter(
    (p): p is { x: number; y: number } =>
      p.x != null && p.y != null && Number.isFinite(p.x) && Number.isFinite(p.y),
  )
  const n = live.length
  if (n < 3) return null
  let sx = 0
  let sy = 0
  for (const p of live) {
    sx += p.x
    sy += p.y
  }
  const mx = sx / n
  const my = sy / n
  let sxx = 0
  let sxy = 0
  let syy = 0
  for (const p of live) {
    sxx += (p.x - mx) ** 2
    sxy += (p.x - mx) * (p.y - my)
    syy += (p.y - my) ** 2
  }
  /* x 가 전부 같으면 기울기가 **무한**이다. 0 으로 두면 「영향 없음」이 되는데 그건 다른 말이다. */
  if (sxx === 0) return null
  const a = sxy / sxx
  const b = my - a * mx
  /* y 가 전부 같으면 R² 의 분모가 0 — **정의되지 않는다.** 1 로 두면 완벽한 적합이 되고
     0 으로 두면 최악의 적합이 되는데, 사실은 **잴 수 없는 것**이다. */
  const r2 = syy === 0 ? null : Math.max(0, Math.min(1, (sxy * sxy) / (sxx * syy)))
  const xs = live.map((p) => p.x)
  return { a, b, r2, n, x0: Math.min(...xs), x1: Math.max(...xs) }
}

/** `y = ax + b · R² = … · n = …` 를 **글자로**. 저쪽이 구석에 적는 그 줄이다. */
export function fitText(fit: Fit | null, digits = 2): string {
  if (!fit) return '점이 셋 미만이라 식을 안 냈어요 — 두 점을 잇는 직선의 R² 는 늘 1 이에요'
  const sign = fit.b < 0 ? '−' : '+'
  const r2 = fit.r2 == null ? 'y 가 전부 같아 못 잼' : fit.r2.toFixed(3)
  return `y = ${fit.a.toFixed(digits)}x ${sign} ${Math.abs(fit.b).toFixed(digits)} · R² = ${r2} · n = ${fit.n}`
}
