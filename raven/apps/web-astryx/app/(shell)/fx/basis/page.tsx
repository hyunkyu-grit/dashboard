import {redirect} from 'next/navigation'

/* FICC › CRS · 베이시스 — **`fx/fx` 로 합쳤다** [OWNER 2026-11-23 D7].
 *
 * CRS 1Y·3Y 와 Basis 1Y·3Y 는 저쪽 표의 `Funding` 묶음 넷이다. 원천이 아직 수동이라
 * (`docs/RUNBOOK_crs.md`) 그 넷은 **값을 안 그리고 기준일만** 세운다 — 판정은 덤프의
 * `stale` 이 하고 화면은 읽기만 한다(오너 규칙 3-6).
 * 주소는 **지우지 않고 넘긴다** — 404 는 「없어졌다」와 「옮겼다」를 못 가른다.
 *   ⇒ 내비에서는 `app/(shell)/layout.tsx` 의 `MERGED_INTO` 가 이 주소를 가린다.
 */
export const dynamic = 'force-dynamic'

export default function FxBasisPage() {
  redirect('/fx/fx')
}
