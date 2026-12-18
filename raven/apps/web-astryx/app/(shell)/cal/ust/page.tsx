import {redirect} from 'next/navigation'

/* 캘린더 › 미 입찰 — **`/macro/decomp` 로 넘긴다** [OWNER 2026-11-17] 「원화입찰·발행통계·미 입찰 이런거
 * 다 기재부랑 한국은행에 넣기로 했었잖아 … 이번주/기재부/한국은행 으로 정리」.
 *
 * ★ 2026-11-20 까지는 내비에서만 가려지고(`MERGED_INTO`) **받아치기(`[top]/[sub]`)가 빈 카드를
 *   그렸다** — 거기엔 원천 파일 이름(`ktb_auction.csv(1,137행)`)이 글자로 서 있었다. 다른 합친
 *   주소(`fx/gold`·`news/registry` …)와 같은 꼴로 닫는다. 자료는 **전부 `/macro/decomp` 에 있다.**
 */
export const dynamic = 'force-dynamic'

export default function CalUstPage() {
  redirect('/macro/decomp')
}
