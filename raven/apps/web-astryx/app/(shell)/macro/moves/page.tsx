import {redirect} from 'next/navigation'

/* GLOBAL › 옛 `macro/moves` — **`macro/global` 로 합쳤다** [OWNER 2026-11-18]
 * 「줄였으면 줄인 거에 맞게 구성해야지」.
 *
 * 전일 변화 — 「커브가 어떤 모양인가」와 「어제와 뭐가 달라졌나」는 한 물음이다.
 *
 * ★ 주소를 **지우지 않고 넘긴다** — 즐겨찾기나 옛 링크가 404 로 떨어지면 「없어졌다」와
 *   「옮겼다」를 쓰는 사람이 구별 못 한다. 내비에서는 `MERGED_INTO` 가 가린다.
 * ⚠ 이 조각이 **FICC 에는 있었고 GLOBAL 에는 없었다**(실측 2026-11-18) — 합치는 일은
 *   내비·화면·**주소** 셋이고, 둘만 하면 아무 검사도 안 울린 채 404 가 남는다.
 */
export const dynamic = 'force-dynamic'

export default function MacroMovesMoved() {
  redirect('/macro/global')
}
