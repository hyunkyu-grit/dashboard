import { redirect } from 'next/navigation'

/* 상단 「크레딧」 섹션이 **커브 › 크레딧** 한 탭으로 들어갔다([OWNER 2026-11-04 명세]).
 * 발행사는 자료가 없어(OpenDART 미수집) 숨겼고, 호가 두께는 **호가 › 종목**으로 옮겼다.
 * 옛 주소는 지우지 않고 되보낸다 — 404 는 「없앴다」가 아니라 「고장났다」로 읽힌다. */
export default function CreditRedirect() {
  redirect('/curve/credit')
}
