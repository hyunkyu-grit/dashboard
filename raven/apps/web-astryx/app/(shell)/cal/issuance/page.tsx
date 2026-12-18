import {redirect} from 'next/navigation'

/* 캘린더 › 발행 통계 — **`/cal/moef` 로 넘긴다** [OWNER 2026-11-17] 「원화입찰·발행통계·미 입찰 이런거
 * 다 기재부랑 한국은행에 넣기로 했었잖아 … 이번주/기재부/한국은행 으로 정리」.
 *
 * ★ 2026-11-20 까지는 내비에서만 가려지고(`MERGED_INTO`) **받아치기(`[top]/[sub]`)가 빈 카드를
 *   그렸다** — 거기엔 원천 파일 이름(`ktb_auction.csv(1,137행)`)이 글자로 서 있었다. 다른 합친
 *   주소(`fx/gold`·`news/registry` …)와 같은 꼴로 닫는다.
 *
 * ⛔⛔ **`?v=stats` 를 걷었다 [OWNER 2026-12-10].** 그 꼬리는 **아무 데도 안 간다** —
 *   `cal/moef/page.tsx` 머리말이 「판 넷, **안쪽 보기 없음**」이라 적고 `const VIEWS` 가
 *   그 파일에 **없다**(URL 보기를 가진 화면은 이 앱에서 `admin/data-status` 하나다).
 *   Next 는 모르는 쿼리를 **조용히 무시**하므로 이 주소는 지금까지 기본 보기를 보이면서
 *   「통계 보기로 간다」고 **말만** 하고 있었다. 글자를 거짓으로 두면 다음 사람이 그
 *   보기를 되살리려다 없는 것을 찾는다.
 * ⚠ **주소는 그대로 산다** — 404 는 「없어졌다」와 「옮겼다」를 못 가른다.
 * ⬜ 그런데 [OWNER 2026-11-10] 은 「**국고채 발행 통계도 캘린더로 가야하고**」라 정했고
 *   그 보기는 **아직 안 지어졌다**. 그 빚은 항목 `cal-issuance-stats-view-missing-1` 이
 *   든다 — 이 되보냄을 고친다고 갚아지지 않는다.
 */
export const dynamic = 'force-dynamic'

export default function CalIssuancePage() {
  redirect('/cal/moef')
}
