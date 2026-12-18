import {redirect} from 'next/navigation'

/* 들어오는 자리는 홈이다 — 옛 앱과 같은 주소(`/home/now`). */
export default function Page() {
  redirect('/home/now')
}
