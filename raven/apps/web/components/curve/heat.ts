/* 칸 농도 — **부호 있는 수**와 **부호 없는 수**를 다르게 칠한다.
 *
 * [OWNER 2026-11-04 명세]
 *  · Signed: 「yields and spreads rising = bad, falling = good; PnL, carry positive = good.
 *    Cell background alpha 0.12 to 0.45 scaled by |value| / panel max; text stays primary.」
 *  · Unsigned: 「one neutral hue, intensity only, never red or green.」
 *
 * ★★★ **글리프는 수를, 색은 좋/나쁨을 따른다**([OWNER 2026-11-02] · `theme/direction.css`).
 *   금리가 −3bp 면 **수는 내렸고 우리에게는 좋다** ⇒ 초록이다. 어긋나 보이는 것이 설계다.
 *   그래서 `good` 을 **호출부가 말해야** 한다 — 수만 보고 색을 고르면 캐리와 금리가 같은
 *   색이 되고, 그 둘은 반대다.
 *
 * ★★ **글자색은 안 건드린다.** 명세의 「text stays primary color」. 바탕만 칠하는 까닭은
 *   옅은 초록 바탕에 초록 글자를 얹으면 대비가 무너지기 때문이다(실측 105→0 을 되돌리는 짓).
 *
 * ⚠ 「없는 판단을 농도로 지어내지 않는다」 — `good: 'none'` 은 바탕이 없다. z·저평가·
 *   DV01 처럼 좋/나쁨이 없는 양이 그렇다(CLAUDE.md).
 */

/** 우리에게 좋은 방향. `'down'` = 내리면 좋다(금리·스프레드), `'up'` = 오르면 좋다(캐리·PnL). */
export type Good = 'up' | 'down' | 'none'

/** 명세의 알파 양끝. 0 에서 바로 0.12 로 뛰지 않고 **0 은 바탕이 없다**. */
export const ALPHA_MIN = 0.12
export const ALPHA_MAX = 0.45

/**
 * |값| / 그 패널의 최대값 으로 알파를 잡는다.
 *
 * ⚠ **패널마다 제 최대값을 쓴다.** 전역 최대를 쓰면 조용한 패널이 통째로 하얘져서
 *   「오늘 아무 일 없었다」로 읽힌다 — 그 패널 안에서는 분명히 큰 움직임인데도.
 */
export function heatAlpha(value: number | null | undefined, max: number): number {
  if (value == null || !Number.isFinite(value)) return 0
  if (!Number.isFinite(max) || max <= 0) return 0
  const r = Math.min(1, Math.abs(value) / max)
  if (r === 0) return 0
  return ALPHA_MIN + (ALPHA_MAX - ALPHA_MIN) * r
}

/** 부호 있는 칸의 바탕. `good` 이 `'none'` 이거나 값이 0·결측이면 **빈 문자열**(바탕 없음). */
export function signedHeat(
  value: number | null | undefined,
  max: number,
  good: Good,
): string | undefined {
  if (good === 'none') return undefined
  const a = heatAlpha(value, max)
  if (a === 0) return undefined
  const v = value as number
  //   오르면 좋은 축이면 양수가 좋고, 내리면 좋은 축이면 음수가 좋다.
  const isGood = good === 'up' ? v > 0 : v < 0
  const token = isGood ? '--sr-good' : '--sr-bad'
  return `color-mix(in srgb, var(${token}) ${Math.round(a * 100)}%, transparent)`
}

/** 부호 없는 칸의 바탕 — **한 가지 색의 농도만.** 빨강·초록을 쓰지 않는다. */
export function unsignedHeat(
  value: number | null | undefined,
  min: number,
  max: number,
): string | undefined {
  if (value == null || !Number.isFinite(value)) return undefined
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return undefined
  const r = Math.min(1, Math.max(0, (value - min) / (max - min)))
  if (r === 0) return undefined
  const a = ALPHA_MIN + (ALPHA_MAX - ALPHA_MIN) * r
  //   중립색 — 방향색이 아니다. `--color-fg` 를 섞어 농도만 낸다.
  return `color-mix(in srgb, var(--color-fg) ${Math.round(a * 100)}%, transparent)`
}

/** 그 패널의 최대 |값|. 전부 결측이면 0 — 그러면 아무 칸도 안 칠해진다. */
export function panelMax(values: readonly (number | null | undefined)[]): number {
  let m = 0
  for (const v of values) {
    if (v == null || !Number.isFinite(v)) continue
    const a = Math.abs(v)
    if (a > m) m = a
  }
  return m
}

/* ── 4단 틴트(감사 2026-11-12 D5·D6 · FIX_SPEC §4.2·§4.4) ─────────────────────────
 * 단계는 **분위**로 고른다 — 패널 안 |값| 들의 25·50·75 분위가 칸 셋을 가른다. 선형 5등분은
 * 큰 값 하나가 나머지를 전부 1단에 몰아넣는다(`Matrix.tsx` 머리의 86/116 실측).
 * 퍼센트는 `theme/direction.css` 의 `--tint-1..4` 와 **같은 수**를 리터럴로 적는다 —
 * `color-mix` 는 `var()` 퍼센트를 못 받는다(그 파일 머리 ★★★ · 전 화면 500 의 실측). */
export const TINT_PCT = [8, 18, 28, 40] as const

/** |값| 의 25·50·75 분위. 값이 없으면 `null` — 그러면 아무 칸도 안 칠해진다. */
export function quartileCuts(values: readonly (number | null | undefined)[]): number[] | null {
  const xs = values
    .filter((v): v is number => v != null && Number.isFinite(v) && v !== 0)
    .map((v) => Math.abs(v))
    .sort((a, b) => a - b)
  if (xs.length === 0) return null
  const q = (p: number) => xs[Math.min(xs.length - 1, Math.floor(p * xs.length))] as number
  return [q(0.25), q(0.5), q(0.75)]
}

/** 값이 어느 단(0‥3)인가. 0·결측은 `null`(= 안 칠함) — 가장 옅은 칸과 「0」을 안 섞는다. */
export function quartileStep(v: number | null | undefined, cuts: readonly number[] | null): number | null {
  if (!cuts || v == null || !Number.isFinite(v) || v === 0) return null
  const a = Math.abs(v)
  let k = 0
  for (const c of cuts) if (a > c) k++
  return Math.min(TINT_PCT.length - 1, k)
}

/** 단 → 바탕. `token` 은 `--sr-good`·`--sr-bad`·`--color-accent` 같은 **토큰 이름**이다. */
export function stepTint(step: number | null, token: string): string | undefined {
  if (step == null) return undefined
  return `color-mix(in srgb, var(${token}) ${TINT_PCT[step] ?? TINT_PCT[0]}%, transparent)`
}

/** 변화분의 바탕 — 단은 분위, 색은 좋/나쁨. `good='none'` 이면 바탕이 없다. */
export function signedStepTint(
  v: number | null | undefined,
  cuts: readonly number[] | null,
  good: Good,
): string | undefined {
  if (good === 'none' || v == null || !Number.isFinite(v) || v === 0) return undefined
  const isGood = good === 'up' ? v > 0 : v < 0
  return stepTint(quartileStep(v, cuts), isGood ? '--sr-good' : '--sr-bad')
}

/** 1년 범위 자리(0~100%) → 단색 파랑 4단. 자리가 없으면 바탕이 없다. */
export function positionTint(pct: number | null | undefined): string | undefined {
  if (pct == null || !Number.isFinite(pct)) return undefined
  return stepTint(Math.min(TINT_PCT.length - 1, Math.max(0, Math.floor(pct / 25))), '--color-accent')
}
