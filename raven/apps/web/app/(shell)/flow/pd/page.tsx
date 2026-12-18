import { redirect } from 'next/navigation'

/* 수급 **여덟 탭 → 둘** ([OWNER Flow 명세] Target: `/flow` 수급 · `/flow/holdings` 보유·대차).
 *
 * PD 보정 — 끄고 켜는 **토글**이 됐다(`/flow` 머리). 보정 계열은 그대로 쓴다.
 *
 * ⚠ **404 로 두지 않는다** — 404 는 「없앴다」가 아니라 **「고장났다」**로 읽힌다. 북마크와
 *   옆 화면의 링크가 살아 있으므로 되보낸다(`credit/curve` 가 먼저 쓴 그 모양).
 * ⚠ 로직은 안 지웠다 — 지운 것은 **주소와 칸**이다. 되살리려면 `git log` 에 그대로 있다.
 */
export default function FlowRedirect() {
  redirect('/flow/recap')
}
