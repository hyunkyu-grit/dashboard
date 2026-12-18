import {redirect} from 'next/navigation'

/* FICC › 농산물 — **`fx/commodity` 로 합쳤다** [OWNER 2026-11-23 D7].
 *
 * 곡물·소프트 여섯은 저쪽 표의 `Agriculture` 묶음이다.
 * 주소는 **지우지 않고 넘긴다** — 404 는 「없어졌다」와 「옮겼다」를 못 가른다.
 *   ⇒ 내비에서는 `app/(shell)/layout.tsx` 의 `MERGED_INTO` 가 이 주소를 가린다.
 */
export const dynamic = 'force-dynamic'

export default function FxAgsPage() {
  redirect('/fx/commodity')
}
