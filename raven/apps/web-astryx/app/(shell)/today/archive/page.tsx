import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Absent} from '@/src/ui/shell/Absent'
import {Panel} from '@/src/ui/shell/Panel'
import {listBriefDays} from '../_brief'
import {Library, LibraryHead} from './_Library'

/* TODAY › 아카이브 — 지난 브리프 **표 하나**. 칸 짝은 `_Library.tsx` 머리에 적어 뒀다.
 *
 * ★ 줄을 누르면 **장전 틀**(`today/home?d=…`)로 연다 — 자세히 보기 면이 따로 없고,
 *   오너가 「그날 브리프를 장전 틀로 연다」고 정했다.
 * ★ [OWNER 2026-11-23] 창은 안 구른다 — **표 몸통만** 제 패널 안에서 구른다.
 */
export const dynamic = 'force-dynamic'

export default async function TodayArchivePage() {
  const days = await listBriefDays(60)
  if (days.length === 0) {
    return (
      <Panel id="today.archive" title="브리프 아카이브" status="empty">
        <Absent
          kind="no-data"
          what="지난 브리프"
          source="imx-brief data/<YYYYMMDD>/ficc_{pre,post}.html · view.json"
          detail="imx-ficc-pre 07:40 · imx-ficc-post 19:00"
        />
      </Panel>
    )
  }
  return (
    <VStack gap={2} height="100%">
      <HStack gap={2} vAlign="center">
        <LibraryHead n={days.length} />
      </HStack>
      <StackItem size="fill">
        <Library days={days} />
      </StackItem>
    </VStack>
  )
}
