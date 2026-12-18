import {redirect} from 'next/navigation'

/* GLOBAL > old `macro/korea` — **merged into `macro/policy`** [OWNER 2026-11-23]
 * GLOBAL is two sub tabs now: Rates and Policy & Macro.
 *
 * 한국 거시 OECD 빈티지 · 국제수지 · 원화 시장금리 · 금융여건 — 한국 한 나라만 보는
 * 판이라 다섯 나라를 나란히 보는 새 틀에 자리가 없다. 대사·엠바고 두 표는 이미
 * `admin/data-status` 로 옮겨져 있다(2026-11-20 2단계).
 *
 * ★ 주소를 **지우지 않고 넘긴다** — 즐겨찾기나 옛 링크가 404 로 떨어지면 「없어졌다」와
 *   「옮겼다」를 쓰는 사람이 구별 못 한다. 내비에서는 `MERGED_INTO` 가 가린다.
 * ⚠ 합치는 일은 **내비·화면·주소 셋**이고, 둘만 하면 아무 검사도 안 울린 채 404 가 남는다.
 */
export const dynamic = 'force-dynamic'

export default function MacroKoreaMoved() {
  redirect('/macro/policy')
}
