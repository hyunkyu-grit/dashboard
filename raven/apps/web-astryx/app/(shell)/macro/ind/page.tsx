import {redirect} from 'next/navigation'

/* GLOBAL › 옛 `macro/ind` — **`macro/dash` 로 합쳤다** [OWNER 2026-11-18]
 * 「줄였으면 줄인 거에 맞게 구성해야지」.
 *
 * 지역 전용 경제지표 — 공통 표에 드는 지표와 안 드는 지표는 한 질문의 두 토막이다.
 *
 * ★ 주소를 **지우지 않고 넘긴다** — 즐겨찾기나 옛 링크가 404 로 떨어지면 「없어졌다」와
 *   「옮겼다」를 쓰는 사람이 구별 못 한다. 내비에서는 `MERGED_INTO` 가 가린다.
 * ⚠ 이 조각이 **FICC 에는 있었고 GLOBAL 에는 없었다**(실측 2026-11-18) — 합치는 일은
 *   내비·화면·**주소** 셋이고, 둘만 하면 아무 검사도 안 울린 채 404 가 남는다.
 */
/* ★ 2026-11-23 — **한 번만 되보낸다.** 이 주소는 `macro/dash` 로 보내고 있었는데 그
 *   주소도 이제 되보내는 자리라 **두 번 튕겼다**. 사슬이 길면 느리고, 중간 자리를
 *   지우는 날 조용히 404 가 된다 ⇒ **끝 자리를 바로 가리킨다**.
 */
export const dynamic = 'force-dynamic'

export default function MacroIndMoved() {
  redirect('/macro/policy')
}
