import { notFound } from 'next/navigation'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { findScreen } from '@/lib/ia'

/* 21화면이 아직 전부 빈칸이다. **그걸 그대로 말한다.**
 *
 * 빈 화면에 그럴듯한 수를 채워 두면 다음 사람이 그게 자료인 줄 안다. 목업에서 한 번 겪었다 —
 * 사인파 막대와 손으로 찍은 곡선이 「진짜 아님」을 눈이 먼저 알아챘다.
 * 그래서 여기서는 **어디서 올 자료인지**만 적고 수는 비운다.
 */

/* ★ `generateStaticParams` 를 **두지 않는다.**
 *
 * 2026-11-03 프로덕션 빌드 실측: 여기서 IA 의 화면 목록 전부를 돌려주자 구체 `page.tsx` 가 있는
 * 36경로까지 이 받아치기가 정적으로 선점했고(`prerender-manifest`: `/today/home` 의
 * srcRoute 가 `/[top]/[sub]`), 그 구체 페이지는 `force-dynamic` 이라 빌드가
 * 「정적으로 못 그린다」로 터져 **:3178 에서 39화면 중 37이 500** 이었다.
 * dev 는 요청마다 그리므로 이 결함이 내내 조용했다 — 「빌드까지 해 봐야 아는 것」.
 *
 * 여기 드는 화면은 빈칸 한 장이라 미리 구울 값이 없다. 요청 때 그린다. */

export default async function ScreenPage({
  params,
}: {
  params: Promise<{ top: string; sub: string }>
}) {
  const { top, sub } = await params
  const found = findScreen(top, sub)
  if (!found) notFound()
  const { tab, screen } = found

  return (
    <div className="flex flex-col gap-3">
      <Panel title={`${tab.label} › ${screen.label}`} source={screen.source} status={screen.status}>
        <EmptyState
          kind={screen.status === 'soon' ? 'soon' : 'not-built'}
          what={screen.what}
          source={screen.source}
          detail={screen.drill ? `따라 들어가기: ${screen.drill}` : undefined}
        />
      </Panel>
    </div>
  )
}
