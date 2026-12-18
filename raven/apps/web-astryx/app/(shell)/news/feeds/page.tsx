import {redirect} from 'next/navigation'

/* NEWS › 원천 — **FIX › 대사로 옮겼다** [OWNER 2026-11-20] 「운영/QA 는 FIX 로」.
 *
 * 피드 생사 · 날짜별 수집물 · 레지스트리 · 탐사 · 리서치 감시 · 원천 health —
 * 여섯 묶음 전부 `admin/data-status?v=recon` 에 **그대로** 있다(수는 안 지웠다).
 * 주소는 살려 둔다 — 즐겨찾기가 404 로 떨어지면 「없어졌다」와 「옮겼다」를 못 가린다.
 */
export const dynamic = 'force-dynamic'

export default function NewsFeedsPage() {
  redirect('/admin/data-status?v=recon')
}
