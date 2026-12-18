/** 두 원천의 **거래일 달력이 다르다** — 한 날짜축 위에 올리려면 날짜로 맞춘다.
 *
 * 실측 2026-11-30: 선물(1,695일)의 뒤 250일과 현물(250일)이 **28일 어긋난다**. 자리로
 * 맞추면(`values[i]`) 그 28일만큼 선이 통째로 밀린다.
 * ⚠ 축에 있는데 원천에 없는 날은 **`null`** 이다 — **0 이 아니다**(「0」과 「못 잰다」를
 *   섞지 않는다 · `CLAUDE.md`).
 *
 * ★ 조각(`recap/FlowBoard.tsx`)이 아니라 **제 파일**에 산다 — 조각은 StyleX 를 끌고 와서
 *   시험이 못 들여온다(`guards/flow-axis.test.ts` 가 이 함수를 직접 건다).
 */
export function alignTo(
  axis: readonly string[],
  dates: readonly string[],
  values: readonly (number | null)[],
): (number | null)[] {
  const at = new Map(dates.map((d, i) => [d, values[i] ?? null]))
  return axis.map((d) => at.get(d) ?? null)
}
