import { redirect } from 'next/navigation'

/* 수급의 입구. 명세는 화면 주소를 `/flow` 로 적었는데, 이 리포의 IA 는 화면을 **늘**
 * `/<top>/<sub>` 로 세운다(`lib/ia.ts::ROUTES` · `Shell` 의 탭 링크 · `gap-owners` 가드가
 * 전부 그 꼴을 전제한다). 섹션 뿌리에 화면을 두면 그 셋이 같이 깨진다 ⇒ 화면은
 * `/flow/recap` 이고 `/flow` 는 거기로 보낸다. 옛 주소 여섯도 같은 곳으로 간다. */
export default function FlowIndex() {
  redirect('/flow/recap')
}
