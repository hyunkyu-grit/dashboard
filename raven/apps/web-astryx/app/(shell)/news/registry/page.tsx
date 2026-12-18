import {redirect} from 'next/navigation'

/*  2026-11-20: 원천 묶음이 **FIX › 대사**로 가면서 곧장 그리로 보낸다(두 번 튕기지 않게).
   NEWS › 옛 `news/registry` — **`news/feeds` 로 합쳤다** [OWNER 2026-11-18] 「나머지도 진행」.
 *
 * 레지스트리·탐사 — 「어디를 켜 뒀나」는 「어디서 받아오나」의 한 토막.
 *
 * ★ 주소를 **지우지 않고 넘긴다** — 404 로 떨어뜨리면 「없어졌다」와 「옮겼다」를
 *   쓰는 사람이 구별 못 한다(GLOBAL 을 합칠 때 이 조각을 빼먹어 일곱이 404 였다).
 */
export const dynamic = 'force-dynamic'

export default function NewsRegistryMoved() {
  redirect('/admin/data-status?v=recon')
}
