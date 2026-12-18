import { CMDTY_SOURCE, CmdtyGroupPanel, readCmdty } from '../_CmdtyGroup'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'

/* FX · 원자재 › 산업금속 · 운임 — **「실물 경기가 어디로 가나」 한 질문.**
 *
 * ★ 2026-11-09 — `fx/commodity` 에서 갈라 나왔다([OWNER] 「창에서 스크롤하는거 싫은데 …
 *   상단탭에 양을 늘리면 그만임」). **지운 패널 0** — 묶음 둘이 자리만 옮겼다.
 *   금속 중 **귀금속은 `fx/gold`** 다: 산업금속은 수요(실물)를 묻고 귀금속은 통화·실질금리를
 *   묻는다 — 한 표에 두면 「무엇을 보고 있나」가 섞인다.
 */

export const dynamic = 'force-dynamic'

export default function FxMetalPage() {
  const view = readCmdty()

  if (view === null) {
    return (
      <Panel title="FX · 원자재 › 산업금속 · 운임" status="empty">
        <EmptyState
          kind="source-down"
          what="산업금속 · 지수 · 운임"
          source={CMDTY_SOURCE}
          detail="python scripts/dump_fx_bbg.py --write"
        />
      </Panel>
    )
  }

  return (
    <PanelGrid rows={2}>
      <CmdtyGroupPanel view={view} id="base" />
      <CmdtyGroupPanel view={view} id="index" />
    </PanelGrid>
  )
}
