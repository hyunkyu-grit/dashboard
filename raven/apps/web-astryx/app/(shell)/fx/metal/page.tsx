import {redirect} from 'next/navigation'

/* FICC › 금속 — **`fx/commodity` 로 합쳤다** [OWNER 2026-11-23 D7].
 *
 * FICC 가 하위 탭 **둘**(FX · Commodity)로 줄었다. 귀금속·LME·운임은 저쪽 표의
 * 묶음 셋이 됐고, 1440 에서 안 들어가는 둘은 제목 줄의 「외 2」가 적는다.
 * 주소는 **지우지 않고 넘긴다** — 404 는 「없어졌다」와 「옮겼다」를 못 가른다.
 *   ⇒ 내비에서는 `app/(shell)/layout.tsx` 의 `MERGED_INTO` 가 이 주소를 가린다.
 */
export const dynamic = 'force-dynamic'

export default function FxMetalPage() {
  redirect('/fx/commodity')
}
