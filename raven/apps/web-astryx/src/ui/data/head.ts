/* 열 머리 **폭** — 글자 수로 센다.
 *
 * ★★★ 까닭: Astryx `Table` 의 **머리 칸은 늘 말줄임한다**(`astryx component Table` 의
 *   `textOverflow` 설명 — 「Header cells always truncate」). 이 리포는 [규약] **말줄임
 *   금지**이고 `tools/check_screens.py` 가 그것을 센다 ⇒ 머리가 안 잘릴 만큼 **폭을 준다.**
 *   실측 2026-11-18: 「GDP 전기 (연율)」이 116px 에서, 「환율로 환산한 원화 (%)」가 156px
 *   에서 잘렸다.
 *
 * ★ 수는 **한 자리**에만 둔다 — 표마다 손으로 재면 다음에 머리말이 길어질 때 한 표만 고친다.
 * ⚠ 한글 한 글자는 본문 13px 에서 ≈13px, 라틴·공백은 그 절반쯤이다. 가장 넓은 쪽(한글)으로
 *   세어 **넉넉히** 준다 — 넘치는 폭은 가로 스크롤이 받고, 잘린 글자는 아무도 못 받는다.
 */
export function headWidth(header: string, min: number): number {
  const ko = (header.match(/[ㄱ-힝]/g) ?? []).length
  const rest = header.length - ko
  return Math.max(min, Math.round(ko * 13 + rest * 7) + 28)
}
