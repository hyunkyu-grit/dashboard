import { redirect } from 'next/navigation'

/* 「변화」 탭은 **없앴다**([OWNER 2026-11-04 명세] 「금리 replaces 커브 › 변화」).
 * 그 내용(기간 고르개 + 순위)은 각 탭의 `PeriodToggle` 과 순위 타일이 됐다.
 *
 * ⚠ 라우트를 **지우지 않고 되보낸다.** 지우면 즐겨찾기와 옆 세션의 링크가 404 가 되고,
 *   404 는 「없앴다」가 아니라 「고장났다」로 읽힌다. */
export default function ChangeRedirect() {
  redirect('/curve/rates')
}
