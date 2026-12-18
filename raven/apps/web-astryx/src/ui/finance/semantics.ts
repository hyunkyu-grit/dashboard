/* ★ **`apps/web/src/ui` 에서 가져온 사본 (2026-11-16).** 새 앱이 제 키트를 가진다 —
 *   옛 앱은 `:3177` 로 돌고 있어서 거기서 고치면 쓰는 사람 화면이 같이 바뀐다.
 *   가져온 뒤의 수정은 **여기서만** 한다(옛 사본은 그날로 얼어붙는다). */

/* 좋/나쁨 — **뜻은 그대로, 자리만 Astryx 로.** 이 파일이 그 한 곳이다.
 *
 * [브리프 2026-11-16] 「Direction/evaluation coloring: keep main's current semantics
 * (axis A meaning), but implement it through Astryx tokens in ONE module
 * (`src/ui/finance/semantics.ts`), so it can be changed later in one place.」
 *
 * ★★★ **뜻은 축 A 라 한 글자도 안 바뀐다.** [OWNER 2026-11-02] 「우리한테 좋은 건 초록색,
 *   나쁜 건 빨간색」 · 금리·스프레드는 오르면 나쁨 · PnL·캐리는 양수가 좋음 ·
 *   z·저평가·DV01 은 좋/나쁨이 **없으므로 색을 안 입힌다**(`good: 'none'`).
 *   그래서 판정 함수(`toneOf`)를 **다시 짜지 않고 `lib/format.ts` 에서 가져온다** —
 *   두 번째 판본을 만들면 같은 수가 두 화면에서 다른 색으로 선다.
 *
 * ★★ **바뀌는 것은 「어느 색이냐」 하나다.** 옛 층은 `theme/direction.css` 의
 *   `--sr-good`/`--sr-bad` 를 썼다. 새 층은 Astryx 의 의미 토큰을 쓴다:
 *
 *       좋음  --color-text-success / --color-success-muted
 *       나쁨  --color-text-error   / --color-error-muted
 *       평평  --color-text-secondary / 틴트 없음
 *
 *   ⇒ 뒤에 오너의 색 규칙(보류 중 · `docs/rebuild/ON_HOLD_STYLE.md`)을 되살릴 때
 *     **테마 토큰 한 곳**만 바꾸면 되고, 이 파일은 안 바뀐다.
 *
 * ⚠ **옛 클래스(`sr-good`·`sr-bad`)를 여기서 쓰지 않는다.** 두 층이 한 칸에 겹치면
 *   어느 쪽이 이겼는지 사람이 못 가른다. 옛 화면은 옛 층 그대로 두고, 옮긴 화면만
 *   이 파일을 쓴다 — 3단계에 `theme/direction.css` 를 지울 때 이 파일이 그 자리다.
 */

import { type Good, type Tone, toneOf } from '@/lib/format'

export { type Good, type Tone, toneOf }

/** 글자색 토큰 — 변화분에만. 수준(레벨)에는 안 입힌다(캐논). */
export const TONE_TEXT: Record<Tone, string> = {
  good: 'var(--color-text-success)',
  bad: 'var(--color-text-error)',
  flat: 'var(--color-text-secondary)',
}

/** 바탕 틴트 — **행렬에서만.** 목록형 표는 민무늬다(`guards/plain-delta` 의 원장). */
export const TONE_TINT: Record<Tone, string> = {
  good: 'var(--color-success-muted)',
  bad: 'var(--color-error-muted)',
  flat: 'transparent',
}

/** 변화분 한 칸의 글자색. `good:'none'` 이거나 못 잰 값이면 `undefined` — **색을 안 입힌다.** */
export function toneColor(delta: number | null | undefined, good: Good = 'down'): string | undefined {
  const t = toneOf(delta, good)
  return t ? TONE_TEXT[t] : undefined
}

/** 행렬 한 칸의 바탕. 같은 규칙 + **「켜는 자리는 행렬뿐」**은 부르는 쪽이 지킨다. */
export function toneTint(delta: number | null | undefined, good: Good = 'down'): string | undefined {
  const t = toneOf(delta, good)
  return t && t !== 'flat' ? TONE_TINT[t] : undefined
}

/* ── 계열색 — 그림과 목록이 **같은 지도**를 본다 ──────────────────────────────
 *
 * Astryx 의 범주색 열(`--color-data-categorical-*`)을 쓴다. 옛 층
 * (`components/charts/series.ts`)은 제 hex 열한 칸을 들고 있었다.
 *
 * ★ **여덟에서 멈추는 규율은 그대로다**(`MAX_SERIES`) — 아홉째부터는 선끼리 구별이 안 된다.
 *   열 칸을 다 쓰지 않는 까닭이 그것이고, 수를 줄인 것이 아니라 **옛 상한을 그대로 옮겼다**.
 * ⚠ 캔버스는 CSS 변수를 못 읽는다 ⇒ 그림 쪽은 `useTheme().token(SERIES_TOKENS[i])` 로
 *   값을 풀어 넣고 `mode` 가 바뀌면 다시 넣는다(브리프 §Charts).
 */
export const SERIES_TOKENS = [
  '--color-data-categorical-blue',
  '--color-data-categorical-orange',
  '--color-data-categorical-teal',
  '--color-data-categorical-purple',
  '--color-data-categorical-green',
  '--color-data-categorical-red',
  '--color-data-categorical-pink',
  //   ★ indigo 였다 — `Icon color` 팔레트에 indigo 가 없어서 말풍선 점을 못 찍는다.
  //     선과 점이 **같은 색 이름**을 쓰게 cyan 으로 맞춘다(토큰도 색 이름도 있다).
  '--color-data-categorical-cyan',
] as const

export const MAX_SERIES = SERIES_TOKENS.length

/** 같은 차례의 **Astryx 색 이름** — 말풍선·범례의 점이 쓴다(`Icon color`).
 *  ⚠ 위 토큰 목록과 **한 자리에서** 같이 고친다. 두 자리에 적으면 선과 점이 갈린다. */
export const SERIES_COLOR_NAMES = [
  'blue',
  'orange',
  'teal',
  'purple',
  'green',
  'red',
  'pink',
  'cyan',
] as const

export function seriesColorName(index: number): (typeof SERIES_COLOR_NAMES)[number] {
  return SERIES_COLOR_NAMES[index % SERIES_COLOR_NAMES.length] as (typeof SERIES_COLOR_NAMES)[number]
}


/** 고른 순서가 색을 정한다 — 줄의 `id` 가 아니라 **자리**다(끄고 켜도 남은 선의 색이 안 바뀐다). */
export function seriesToken(index: number): string {
  return SERIES_TOKENS[index % SERIES_TOKENS.length] as string
}

/** CSS 쪽(알약·왼쪽 띠)에서 쓸 `var(...)`. 캔버스는 위의 `token()` 쪽을 쓴다. */
export function seriesVar(index: number): string {
  return `var(${seriesToken(index)})`
}

/** 그림의 **좋/나쁨 잉크** 한 자리 — 점·막대·면의 색.
 *
 * ★★★ **왜 여기로 왔나** [R-4 · 2026-11-30]. 이 함수는 `app/(shell)/flow/_viz.tsx` 에
 *   살고 있었다 — **탭 파일**이다. 공유 그림 키트(`src/ui/chart/DotPlot.tsx`)가 같은
 *   판단을 해야 하는데 탭에서 가져오면 **키트가 탭에 의존**한다(그 탭을 지우면 키트가
 *   깨진다). 색 규칙은 **하나**여야 하므로 그 하나가 이 파일에 선다.
 * ⚠ `toneOf` 는 **`null` 을 줄 수 있다**(못 잰 값 · `good:'none'`) — 그때는 중립색이다.
 *   부르는 쪽마다 분기하면 한 자리는 반드시 갈린다.
 * ⚠ `flow/_viz.tsx` 는 이제 **이것을 다시 내보낸다**(제 이름을 쓰는 자리 여섯을 한꺼번에
 *   고치지 않는다 — 그 여섯은 FLOW 재건이 손댈 파일이고, 두 레인이 같은 줄을 만지면
 *   머지가 충돌한다).
 */
export function toneInk(v: number | null | undefined, good: Good = 'up'): string {
  const t = toneOf(v, good)
  return t == null ? 'var(--color-text-secondary)' : TONE_TEXT[t]
}
