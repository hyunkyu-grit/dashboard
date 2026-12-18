import { redirect } from 'next/navigation'

/* 뿌리는 **홈**으로 보낸다(2026-11-04). 코이핀도 `Home` 이 첫 자리다.
   앞 판은 `/today/home`(아침 브리프 내러티브)이었는데, 장중에 여는 첫 화면은
   「지금 시장이 어디 서 있나」이지 「아침에 무슨 일이 있었나」가 아니다. */
export default function Root() {
  redirect('/home/now')
}
