import {redirect} from 'next/navigation'

/* FICC › 금 — **`fx/metal` 로 합쳤다** [OWNER 2026-11-18] 「그냥 금이랑 산업 금속이랑 합치기」.
 *
 * 주소를 **지우지 않고 넘긴다** — 즐겨찾기나 옛 링크가 404 로 떨어지면 「없어졌다」와
 * 「옮겼다」를 쓰는 사람이 구별 못 한다. 내비에서는 `MERGED_INTO` 가 가린다.
 */
export const dynamic = 'force-dynamic'

export default function FxGoldPage() {
  redirect('/fx/metal')
}
