import {redirect} from 'next/navigation'

/* 옛 `credit/issuer` — **`/curve/credit` 로 간다.**
 *
 * ★ 옛 앱이 이 주소를 지우지 않고 넘겨 뒀고(즐겨찾기·옛 링크), 새 앱도 **같이 넘긴다.**
 *   안 두면 받아치기가 「아직 안 옮긴 화면」이라 말하는데 그건 거짓이다 — 이 주소는
 *   **합쳐진** 주소이지 안 옮긴 화면이 아니다.
 * ⚠ 가는 곳은 **옛 앱의 그 줄에서 읽어 온 것**이다. 손으로 다시 정하지 않는다.
 */
export const dynamic = 'force-dynamic'

export default function MovedCreditIssuer() {
  redirect('/curve/credit')
}
