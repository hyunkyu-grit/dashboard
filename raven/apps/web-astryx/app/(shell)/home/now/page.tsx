import {homeBoard} from '@/lib/home'
import {HomeBoard} from './HomeBoard'
/*  이 화면 한 장의 규칙(머리줄 고정). 라우트 묶음으로 실리므로 다른 탭엔 안 닿는다. */
import './home.css'

/* 홈 — 읽기는 **전부 서버에서** 한다. 화면은 받은 것을 그리기만 한다.
 * 자료·셈은 `apps/web/lib/home.ts` 를 **그대로** 부른다(옛 화면과 같은 함수·같은 수). */
export const dynamic = 'force-dynamic'

export default function HomeNowPage() {
  return <HomeBoard data={homeBoard()} />
}
