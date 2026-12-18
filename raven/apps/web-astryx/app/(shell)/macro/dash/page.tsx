import {redirect} from 'next/navigation'

/* GLOBAL > old `macro/dash` — **merged into `macro/policy`** [OWNER 2026-11-23]
 * GLOBAL is two sub tabs now: Rates and Policy & Macro.
 *
 * 세계 거시 대시보드(나라 × 지표 열셋)와 지표 × 지역 — 「거시가 어디쯤인가」는
 * `Policy & Macro` 의 **Macro Snapshot** 다섯 줄 × 다섯 지역으로 줄었다. 뺀 칸과
 * 그 까닭은 `docs/RULE_CHANGES.md` 2026-11-23 항목에 적혀 있다.
 *
 * ★ 주소를 **지우지 않고 넘긴다** — 즐겨찾기나 옛 링크가 404 로 떨어지면 「없어졌다」와
 *   「옮겼다」를 쓰는 사람이 구별 못 한다. 내비에서는 `MERGED_INTO` 가 가린다.
 * ⚠ 합치는 일은 **내비·화면·주소 셋**이고, 둘만 하면 아무 검사도 안 울린 채 404 가 남는다.
 */
export const dynamic = 'force-dynamic'

export default function MacroDashMoved() {
  redirect('/macro/policy')
}
