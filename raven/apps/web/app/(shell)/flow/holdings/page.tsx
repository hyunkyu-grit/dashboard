import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { FLOW_HOLDINGS_FILE, FLOW_HOLDINGS_HOWTO, HOLD_WINDOWS, holdingsView, readFlowHoldings } from '../_data'
import { HoldingsBoard } from './_Holdings'
import { LendingPanels } from './LendingPanels'

/* 수급 › 보유 · 대차 — 재고가 어디 있나(롱은 주체축, 숏은 종목축).
 *
 * 2026-11-13 재건(감사 C7 · FIX_SPEC §3.4): KPI 넷 · 주체 표 여덟 열 + 창 토글 · 대차 그림.
 * 앞 판의 「은행 표의 음수 행」 칸·메타 줄·「시작」 열은 뺐다 — 그 수는 원천이 «누적 순매수»
 * 라는 반증이었고(은행 51%), 그 사실은 이제 패널 ⓘ 와 `admin/data-status` 가 든다.
 * 셈은 `lib/flowholdings.ts`, 덤프는 `scripts/dump_flow_holdings.py`(750일 이력·대차 셋). */

export const dynamic = 'force-dynamic'

export default function FlowStockPage() {
  const d = readFlowHoldings()
  if (!d) {
    return (
      <PanelGrid rows={1}>
        <Panel title="수급 › 보유 · 대차" status="empty">
          <EmptyState
            kind="not-built"
            what="주체 9종의 잔고 · 창별 증감 · 1Y·3Y 자리 · 종목별 대차잔량"
            source="infomax.국고통_*_잔고수량 9종 → public/data/flow_holdings.json"
            detail={`덤프 없음 (${FLOW_HOLDINGS_FILE}) · 뜨는 법 ${FLOW_HOLDINGS_HOWTO}`}
          />
        </Panel>
      </PanelGrid>
    )
  }
  const view = holdingsView({ subjects: d.subjects, history: d.history, unit: d.unit, lending: d.lending })
  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="min-h-0 flex-1">
        <HoldingsBoard view={view} unit={d.unit} asof={d.asof} windows={HOLD_WINDOWS} />
      </div>
      <div className="min-h-0 flex-1">
        <PanelGrid rows={1}>
          {/* 숏 — 축이 종목. 상위 12 표는 패널 안에서 구르는 유일한 표(명세). */}
          <LendingPanels />
        </PanelGrid>
      </div>
    </div>
  )
}
