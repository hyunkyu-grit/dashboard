import {redirect} from 'next/navigation'

/* 캘린더 › Event Driven — **`/cal/events` 로 넘긴다** [OWNER 2026-11-23] 「Event Driven is
 * absorbed into 이번 주 as the detail panel that opens when an indicator row is clicked」.
 *
 * ★ 판 자체는 안 지웠다 — `_React.tsx`(상자그림 + 요약)는 그대로 살아서 「이번 주」의
 *   아래 칸에 선다. 지운 것은 **작업대**(`_Driven.tsx` 의 세 걸음 위저드)와 탭 하나다.
 * ⚠ 대상 고르개(`?t=`)가 같이 사라졌다 — 반응은 이제 **국고 3Y 하나**로 선다. 다른 대상을
 *   고르는 자리는 `docs/GAPS.md` 감이다(스프레드 132개를 한 패널에서 고르게 하려면 한
 *   걸음이 더 필요하고, 그 걸음은 한 뷰포트 규칙과 부딪친다).
 */
export const dynamic = 'force-dynamic'

export default function CalEventPage() {
  redirect('/cal/events')
}
