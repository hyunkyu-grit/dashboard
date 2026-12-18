import {Card} from '@astryxdesign/core/Card'
import {EmptyState} from '@astryxdesign/core/EmptyState'
import {Text} from '@astryxdesign/core/Text'
import {VStack} from '@astryxdesign/core/VStack'
import {findScreen} from '@/lib/ia'
import {notFound} from 'next/navigation'

/* 아직 안 옮긴 화면 — **그걸 그대로 말한다**(템플릿의 빈 상태).
 *
 * 빈 화면에 그럴듯한 수를 채워 두면 다음 사람이 그게 자료인 줄 안다. 그래서 **어디서 올
 * 자료인지**만 적고 수는 비운다. 옛 앱의 같은 자리(`apps/web/app/(shell)/[top]/[sub]`)와
 * 같은 규율이다.
 *
 * ★ 원천 줄을 `description` 에 줄바꿈으로 붙이지 않는다 — 한 문단이 되어 긴 한국어 줄이
 *   **낱말 가운데서 접혔다**(실측: 「스프레드 행 / 렬 자료:」). 두 토막으로 나눠 세운다.
 *
 * ★★★ **`generateStaticParams` 를 두지 않는다.** 2026-11-03 실측(옛 앱): 여기서 IA 전체를
 *   돌려주자 구체 `page.tsx` 가 있는 36경로까지 이 받아치기가 **정적으로 선점**했고 그
 *   페이지들이 `force-dynamic` 이라 빌드가 터져 **39화면 중 37이 500** 이었다. dev 는
 *   요청마다 그려서 내내 조용했다 — 「빌드까지 해 봐야 아는 것」.
 */
export default async function ScreenPage({
  params,
}: {
  params: Promise<{top: string; sub: string}>
}) {
  const {top, sub} = await params
  const found = findScreen(top, sub)
  if (!found) notFound()
  const {tab, screen} = found

  return (
    <Card padding={6}>
      <VStack gap={2} hAlign="center">
        <EmptyState title={`${tab.label} › ${screen.label}`} description={screen.what} />
        <Text type="supporting">{`자료 · ${screen.source}`}</Text>
      </VStack>
    </Card>
  )
}
