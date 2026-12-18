import {redirect} from 'next/navigation'

/* 캘린더 › 결정 이력 — **`macro/policy` 로 넘긴다** [OWNER 2026-11-17] 「정책이랑 결정이력 칸도
 * 없애고 … 캘린더는 일정만」 · [OWNER 2026-11-20] 「ㅇㅇ」(되보내기로 닫는다).
 *
 * ★ 2026-11-20 까지는 내비에서만 가려지고(`MERGED_INTO`) **페이지가 제 화면을 그렸다** —
 *   그 안에 「정책금리 — 한국은행 · 연준」 패널이 남아 있어 옛 북마크로 들어오면 **뺀 수**가
 *   다시 보였다. 다른 합친 주소(`fx/gold`·`news/registry` …)와 같은 꼴로 닫는다.
 * ★ 여기에만 있던 칸 둘(「남은 회의 D-n」·「선물이 보는 확률」)은 **같이 사라진다** — 확률은
 *   `macro/policy` 의 「다음 FOMC — 결과별 확률」(정본 CME FedWatch)이 같은 일을 한다.
 *   되살리려면 `git show 23d6cf6^:apps/web-astryx/app/(shell)/cal/decisions/page.tsx`.
 */
export const dynamic = 'force-dynamic'

export default function CalDecisionsPage() {
  redirect('/macro/policy')
}
