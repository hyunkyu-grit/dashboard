import {redirect} from 'next/navigation'

/* FICC › 베이시스 이력 — **`fx/basis` 로 합쳤다** [OWNER 2026-11-18] 「줄였으면 줄인 거에
 * 맞게 구성해야지」. 오늘 커브와 그 이력은 같이 보는 것이라 접히는 칸 하나면 된다.
 * 주소는 **지우지 않고 넘긴다**(404 는 「없어졌다」와 「옮겼다」를 못 가른다).
 */
export const dynamic = 'force-dynamic'

export default function FxBasisHistPage() {
  redirect('/fx/basis')
}
