import {redirect} from 'next/navigation'

/* FICC › 실효환율 · 지도 — **`fx/fx` 로 합쳤다** [OWNER 2026-11-18] 「줄였으면 줄인 거에 맞게 구성해야지」.
 * 문 하나에 화면 하나이고, 이 자리는 그 화면의 **보기 하나**(`?v=reer`)다.
 * 주소는 지우지 않고 넘긴다 — 404 는 「없어졌다」와 「옮겼다」를 못 가른다.

 * ⛔ **`?v=` 꼬리를 걷었다 [OWNER 2026-12-10].** 그 화면에 `const VIEWS` 가 **없어** Next 가 그 쿼리를 조용히 무시했고, 주소는 지금까지 기본 보기를 보이면서 다른 보기로 간다고 **말만** 하고 있었다. 주소는 그대로 산다(404 금지).
 */
export const dynamic = 'force-dynamic'

export default function Page() {
  redirect('/fx/fx')
}
