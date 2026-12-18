import {VStack} from '@astryxdesign/core/Layout'
import {Absent} from '@/src/ui/shell/Absent'
import {Panel} from '@/src/ui/shell/Panel'
import {readBrief} from '../_brief'
import {BriefView} from '../_BriefView'

/* TODAY › 오늘 — **장전 한 장**. 틀은 `course-detail` 템플릿이고 칸 짝은 `_Brief.tsx` 머리에
 * 표로 적어 뒀다 [OWNER 2026-11-18 「템플릿이 배치다 · 원시형으로 다시 짓지 말 것」].
 *
 * ★ `?d=YYYY-MM-DD` 로 **그날 글**을 같은 틀에 세운다 — 아카이브의 타일이 여기로 온다.
 *   옛 HTML 만 있는 날은 **쪼개지 않고** 그대로 싣는다(오너 지시).
 */
export const dynamic = 'force-dynamic'

export default async function TodayHomePage({
  searchParams,
}: {
  searchParams: Promise<{d?: string | string[]}>
}) {
  const sp = await searchParams
  const want = Array.isArray(sp.d) ? sp.d[0] : sp.d
  const brief = await readBrief(want)

  if (!brief) {
    return (
      <Panel id="today.brief" title="장전" status="empty">
        <Absent
          kind="no-data"
          what={want ? `${want} 브리프` : '장전 브리프'}
          source="imx-brief/data/<YYYYMMDD>/view.json · ficc_*.html"
        />
      </Panel>
    )
  }

  return (
    <VStack gap={2} height="100%">
      <BriefView brief={brief} />
    </VStack>
  )
}
