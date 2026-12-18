import {VStack} from '@astryxdesign/core/Layout'
import {InnerTabs} from '@/src/ui/shell/InnerTabs'
import {pickView} from '@/src/ui/shell/views'
import {AuctionSection} from './_Auction'
import {AbsorbSection} from './_Absorb'
import {CollectSection} from './_Collect'
import {FeedsSection} from './_Feeds'
import {OpsSection} from './_Ops'
import {TaAuditSection} from './_TaAudit'
import {LendSection} from './_Lend'

/* FIX › 자료 상태 — **「우리 수와 원천의 수가 같나」**.
 *
 * ★★★ [OWNER 2026-11-20] 삭제 제안서 **2단계** — 「운영/QA 를 트레이더 화면에서 빼고 FIX 의
 *   **대사** 탭으로 옮긴다」. 그래서 이 화면이 안쪽 보기 둘로 갈렸다:
 *     · **대차** — 원래 있던 것(단위 대사 · 잔량 항등식)
 *     · **대사** — 다른 화면에서 옮겨 온 것. 첫 묶음이 옛 `NEWS › 원천`(화면째)이다.
 *   **수는 하나도 안 지웠다 — 자리만 바뀐다.**
 * ★ 안쪽 보기의 어법은 `cal/moef`·`fx/fx` 와 같다(`InnerTabs` + `pickView` · 주소가 상태를 든다).
 */
export const dynamic = 'force-dynamic'

const VIEWS = [
  {id: 'lend', label: '대차'},
  {id: 'recon', label: '대사'},
] as const

export default async function DataStatusPage({
  searchParams,
}: {
  searchParams: Promise<{v?: string | string[]}>
}) {
  const v = pickView(VIEWS, (await searchParams).v)

  return (
    <VStack gap={2} height="100%">
      <InnerTabs base="/admin/data-status" views={VIEWS} current={v} />
      {v === 'recon' ? (
        <>
          <AuctionSection />
          <OpsSection />
          <CollectSection />
          <AbsorbSection />
          <TaAuditSection />
          <FeedsSection />
        </>
      ) : (
        <LendSection />
      )}
    </VStack>
  )
}
