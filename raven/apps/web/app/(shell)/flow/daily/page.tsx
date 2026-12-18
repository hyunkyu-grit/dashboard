import { redirect } from 'next/navigation'

/* 수급 **여덟 탭 → 둘** ([OWNER Flow 명세] Target: `/flow` 수급 · `/flow/holdings` 보유·대차).
 *
 * 테너 × 주체 — `/flow` Panel A 의 국고 현물 묶음과 Panel B 의 「테너」 토글로 들어갔다.
 *
 * ⚠ **404 로 두지 않는다** — 404 는 「없앴다」가 아니라 **「고장났다」**로 읽힌다. 북마크와
 *   옆 화면의 링크가 살아 있으므로 되보낸다(`credit/curve` 가 먼저 쓴 그 모양).
 * ⚠ 로직은 안 지웠다 — 지운 것은 **주소와 칸**이다. 되살리려면 `git log` 에 그대로 있다.
 */
export default function FlowRedirect() {
  redirect('/flow/recap')
}
