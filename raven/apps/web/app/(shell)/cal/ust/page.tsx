import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { auctionView } from '../_data'
import { MISSING, level, signed, todayStamp } from '@/lib/format'
import { Facts } from '../_parts'

/* 캘린더 › 미 입찰 — **미 재무부 입찰이 어떻게 됐나.**
 *
 * 2026-11-09 에 `cal/events` 에서 나왔다([OWNER] 「창에서 스크롤하는거 싫은데 … 상단탭에
 * 양을 늘리면 그만임」). 원화 입찰(`cal/auction`)과 **한 화면에 두지 않는 까닭**은 자료가
 * 아니라 폭이다 — 열 열두 개짜리 표 둘을 한 줄에 세우면 둘 다 가로로 구르고, 가로 스크롤
 * 뒤의 열은 없는 열이다(`components/Panel.tsx` 의 `span` 규칙).
 *
 * ⚠ z 는 **안 잰다.** 만기마다 관측이 모자라고(`z 최소 관측 8`), 모자란 z 를 적으면 수가
 *   있는 것처럼 보인다 — 「0」과 「아직 못 잰다」를 섞지 않는다.
 */

export const dynamic = 'force-dynamic'

export default async function CalUstPage() {
  const { iso } = todayStamp()
  const va = auctionView(iso)

  return (
    <PanelGrid rows={1}>
      <Panel
        title="미국 — 재무부 입찰"
        source={`treasury_announced.parquet · ${va.ustFacts.range ?? MISSING} · z 미측정`}
        status="partial"
      >
        <div className="flex flex-col gap-2">
          <Facts
            items={[
              { k: '행', v: va.ustFacts.rows },
              { k: '열', v: va.ustFacts.cols },
              { k: 'auctionDate 찬 행', v: va.ustFacts.auctionDateFilled },
              { k: '만기당 최대', v: va.ustFacts.maxPerTerm },
              { k: 'z 최소 관측', v: 8 },
            ]}
          />
          {va.ust.length === 0 ? (
            <EmptyState
              kind="source-down"
              what="미 재무부 입찰"
              source="public/data/calendar_tab.json (scripts/dump_calendar_tab.py)"
            />
          ) : (
            <table className="sr-table">
              <thead>
                <tr>
                  <th>발행일</th>
                  <th>공고일</th>
                  <th>종류</th>
                  <th>기간</th>
                  <th>CUSIP</th>
                  <th className="sr-num">발행 십억달러</th>
                  <th className="sr-num">응찰배수</th>
                  <th className="sr-num">PD 비중 %</th>
                  <th className="sr-num">할인율 %</th>
                  <th className="sr-num">수익률 %</th>
                  <th>재발행</th>
                  <th>만기일</th>
                </tr>
              </thead>
              <tbody>
                {va.ust.map((u) => (
                  <tr key={`${u.date}-${u.cusip}`}>
                    <td className="sr-tnum">{u.date}</td>
                    <td className="sr-tnum">{u.announced || MISSING}</td>
                    <td>{u.kind}</td>
                    <td>{u.term}</td>
                    <td className="sr-mono">{u.cusip}</td>
                    <td className="sr-num">{u.offerUsd == null ? MISSING : signed(u.offerUsd / 1e9)}</td>
                    <td className="sr-num">{u.btc == null ? MISSING : level(u.btc, 2)}</td>
                    <td className="sr-num">{u.pdPct == null ? MISSING : level(u.pdPct, 1)}</td>
                    <td className="sr-num">{u.highRate == null ? MISSING : level(u.highRate)}</td>
                    <td className="sr-num">{u.highYield == null ? MISSING : level(u.highYield)}</td>
                    <td>{u.reopening || MISSING}</td>
                    <td className="sr-tnum">{u.maturity || MISSING}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Panel>
    </PanelGrid>
  )
}
