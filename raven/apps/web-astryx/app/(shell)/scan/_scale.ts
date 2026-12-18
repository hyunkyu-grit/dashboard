/* SCAN 의 **농도 단계** — 칸 색을 정하는 순수 함수 둘. 화면은 여기서만 단계를 받는다.
 *
 * ★ 칠하는 일은 `components/curve/heat.ts::stepTint(step, token)` 이 한다(이미 있다).
 *   그 함수는 **단계 번호와 토큰 이름**을 받으므로, 여기서 할 일은 **단계를 고르는 것**
 *   하나다 ⇒ 공유 모듈을 안 건드린다.
 * ⚠ `quartileStep`(커브가 쓰는 것)과 **다른 자**다. 분위는 그날 값들의 분포에 따라
 *   문턱이 움직여서 **어제와 오늘의 같은 색이 다른 z** 를 뜻한다. RV 행렬은 날마다
 *   같은 눈으로 읽어야 하므로 **못 박은 문턱**을 쓴다.
 */

/** z 행렬의 문턱 [OWNER 2026-11-23] — 0.5 · 1 · 1.5 · 2. */
export const Z_CUTS = [0.5, 1, 1.5, 2] as const

/** |z| 의 농도 단계 0~4. 0 은 **안 칠한다**(0.5 안쪽은 중립 회색이다).
 *
 * 못 잰 값은 `0` 이 아니라 `null` 이다 — 0 으로 접으면 「밴드 한가운데」와 구별이 없어진다.
 * ⚠ `stepTint` 에 넘길 때는 **`step − 1`** 이다 — 저쪽 `TINT_PCT` 가 네 단이고 여기 0 은
 *   「안 칠함」이라 단이 아니다.
 */
export function zStep(z: number | null | undefined): number | null {
  if (z == null || !Number.isFinite(z)) return null
  const a = Math.abs(z)
  let step = 0
  for (const c of Z_CUTS) if (a >= c) step += 1
  return step
}

/** 한 **열 안에서의 순위**를 농도 단계 0~3 으로 [OWNER D2].
 *
 * ★★★ 왜 열 안인가. 3개월 캐리+롤(가격 bp)은 듀레이션이 길수록 커서 **테너에 거의
 *   단조**다(실측 2026-11-23 h=3: 캐피탈채 3Y 33.4 ↔ 9M 28.2 ↔ 3M 제외). 전역 눈금으로
 *   칠하면 행렬이 **오른쪽으로 갈수록 진해지는 그림** 하나가 되어 아무 말도 안 한다.
 *   「이 테너에서 **어느 섹터**가 제일 버나」가 물음이므로 **열마다** 순위를 매긴다.
 * ⚠ 못 잰 칸(`null`)은 순위에서 **빠진다** — 세어 넣으면 남은 칸의 단계가 밀린다.
 */
export function rankStepInColumn(
  value: number | null | undefined,
  column: readonly (number | null | undefined)[],
): number | null {
  if (value == null || !Number.isFinite(value)) return null
  const live = column.filter((x): x is number => x != null && Number.isFinite(x))
  if (live.length < 2) return null
  const sorted = [...live].sort((a, b) => a - b)
  //   동률은 **같은 단계**를 받아야 한다 — 첫 자리를 쓴다.
  const rank = sorted.indexOf(value)
  const pct = rank / (sorted.length - 1)
  /*  0~3 — `stepTint` 가 읽는 `TINT_PCT` 가 **네 단**이다(`components/curve/heat.ts:88`).
      다섯 단을 주면 마지막이 `?? TINT_PCT[0]` 으로 떨어져 **가장 진한 칸이 가장 옅어진다.** */
  return Math.min(3, Math.max(0, Math.round(pct * 3)))
}
