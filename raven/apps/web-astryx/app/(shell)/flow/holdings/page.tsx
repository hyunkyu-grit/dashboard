import {Panel} from '@/src/ui/shell/Panel'
import {Absent} from '@/src/ui/shell/Absent'
import {RowSnap} from '@/src/ui/shell/RowSnap'
import {
  HOLD_WINDOWS,
  type SrcIssueRow,
  flowFrgnMixView,
  flowFrgnView,
  flowLendView,
  flowSrcView,
  holdingsView,
  readFlowHoldings,
  readFlowSrc,
  srcIssueRows,
} from '@/app/(shell)/flow/_data'
import {HoldingsBoard} from './_Holdings'

/* 보유 · 대차 — **재고가 어디 있나**(롱은 주체축, 숏은 종목축).
 *
 * ★ 읽기는 전부 서버에서. 셈은 `lib/flowmonitor*.ts` 와 `lib/flowholdings.ts`.
 * ★★★ 「잔고수량」을 **보유라 부르지 않는다** — 상장 이후 누적 순매수다(은행 음수 행 50.9%).
 *   진짜 보유는 외국인 한 줄뿐이고 그건 `ktb_lending_balance.frgn_balance` 쪽이다.
 * ★ 종목 축(`flow_src.json` · 276종목)은 **여기서 주체마다 미리 센다** — 조각이 셈하면
 *   같은 수가 두 자리에서 갈린다. 276 × 17 이라 통째로 넘겨도 작다.
 */
export const dynamic = 'force-dynamic'

export default function FlowHoldingsPage() {
  const d = readFlowHoldings()
  const lend = flowLendView()
  const frgn = flowFrgnView()
  //   A.5 — 외국인 **만기 구성**. 덤프에 블록이 없으면 `null` 이고 화면이 그렇게 말한다.
  const frgnMix = flowFrgnMixView()
  const srcDump = readFlowSrc()
  const src = srcDump ? flowSrcView({src: srcDump}) : null
  const issues: Record<string, {hold: SrcIssueRow[]; net: SrcIssueRow[]}> = {}
  if (src) {
    for (const s of new Set([...src.hold, ...src.net])) {
      issues[s] = {
        hold: src.hold.includes(s) ? srcIssueRows(src, s, 'hold', srcDump) : [],
        net: src.net.includes(s) ? srcIssueRows(src, s, 'net', srcDump) : [],
      }
    }
  }

  if (!d) {
    return (
      <Panel title="수급 › 보유 · 대차" status="empty">
        {/*  덤프 경로와 뜨는 법을 뺐다 [OWNER 2026-12-01 15:30]. */}
        <Absent
          kind="no-data"
          what="종목별 대차 모니터 · 외국인 보유 비중 · 주체별 누적 순매수"
        />
      </Panel>
    )
  }

  const view = holdingsView({
    subjects: d.subjects,
    history: d.history,
    unit: d.unit,
    lending: d.lending,
  })

  return (
    <>
      <HoldingsBoard
        lend={lend}
        frgn={frgn}
        frgnMix={frgnMix}
        view={view}
        src={src}
        issues={issues}
        unit={d.unit}
        asof={d.asof}
        windows={HOLD_WINDOWS}
      />
      <RowSnap />
    </>
  )
}
