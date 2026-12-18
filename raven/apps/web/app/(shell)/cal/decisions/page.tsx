import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { policyView } from '../_data'
import { MISSING, level, todayStamp } from '@/lib/format'
import { Facts } from '../_parts'

/* 캘린더 › 결정 이력 — **지난 결정은 어땠나.**
 *
 * 2026-11-09 에 `cal/events` 에서 나왔다([OWNER] 「창에서 스크롤하는거 싫은데 … 상단탭에
 * 양을 늘리면 그만임」). `cal/policy` 와 가르는 선은 **시간**이다 — 거기는 지금 수준과
 * 남은 회의(앞), 여기는 결정·요지·문구(뒤).
 *
 * ⚠ 변동폭 bp 의 좋/나쁨은 `good='down'` 이다 — 금리가 내리면 강세라 좋다
 *   (`rules/frontend.md` 「좋/나쁨 색」).
 * ⚠ 톤 점수·의사록 전수는 여기 없다 — `macro/mpc`(금통위 299회)가 그 화면이고 같은 표를
 *   두 자리에 세우면 둘이 갈린다.
 */

export const dynamic = 'force-dynamic'

export default async function CalDecisionsPage() {
  const { iso } = todayStamp()
  const vp = policyView(iso)

  return (
    <PanelGrid rows={2}>
      <Panel
        span={1}
        title="금통위 결정 이력"
        source={`mpc.csv · ${vp.mpcCounts.rows ?? MISSING}회`}
        status={vp.mpc.length === 0 ? 'empty' : 'live'}
      >
        <div className="flex flex-col gap-2">
          <Facts
            items={[
              { k: '회의', v: vp.mpcCounts.rows },
              { k: '인상', v: vp.mpcCounts.hike },
              { k: '동결', v: vp.mpcCounts.hold },
              { k: '인하', v: vp.mpcCounts.cut },
            ]}
          />
          {vp.mpc.length === 0 ? (
            <EmptyState kind="source-down" what="금통위 결정" source="02_apps/rawdata/data/mpc.csv" />
          ) : (
            <table className="sr-table">
              <thead>
                <tr>
                  <th>일자</th>
                  <th>결정</th>
                  <th className="sr-num">이전 %</th>
                  <th className="sr-num">이후 %</th>
                  <th className="sr-num">변동폭 bp</th>
                </tr>
              </thead>
              <tbody>
                {vp.mpc.map((m) => (
                  <tr key={m.date}>
                    <td className="sr-tnum">{m.date}</td>
                    <td>{m.decision || MISSING}</td>
                    <td className="sr-num">{m.before == null ? MISSING : level(m.before, 2)}</td>
                    <td className="sr-num">{m.after == null ? MISSING : level(m.after, 2)}</td>
                    <td className="sr-num">
                      <DeltaCell delta={m.deltaBp} good="down" digits={0} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Panel>

      <Panel
        span={2}
        title="결정문 요지"
        source={`mpc.csv · 최근 ${vp.summaries.length}회`}
        status={vp.summaries.length === 0 ? 'empty' : 'live'}
      >
        {vp.summaries.length === 0 ? (
          <EmptyState kind="no-data" what="결정문 요지" source="02_apps/rawdata/data/mpc.csv" />
        ) : (
          <div className="flex flex-col gap-3">
            {vp.summaries.map((m) => (
              <div key={m.date} className="flex flex-col gap-0.5">
                <div className="flex items-baseline gap-2">
                  <span className="text-strong sr-tnum">{m.date}</span>
                  <span className="text-label text-[var(--color-fg-muted)]">{m.decision || MISSING}</span>
                </div>
                <p className="text-body text-[var(--color-fg-secondary)]">{m.summary}</p>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel
        title="포워드 가이던스"
        source={`policy.json guidance · ${vp.guidance.length}건`}
        status={vp.guidance.length === 0 ? 'empty' : 'partial'}
      >
        {vp.guidance.length === 0 ? (
          <EmptyState
            kind="no-data"
            what="가이던스 문구"
            source="01_research/policy-season/out/policy.json (guidance)"
          />
        ) : (
          <div className="flex flex-col gap-3">
            {vp.guidance.map((g) => (
              <div key={`${g.date}-${g.org}`} className="flex flex-col gap-0.5">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-strong sr-tnum">{g.date}</span>
                  <span className="text-label text-[var(--color-fg-muted)]">{g.org}</span>
                  <span className="text-label text-[var(--color-fg-muted)]">
                    표결 {g.vote || MISSING} · {g.move || MISSING}
                  </span>
                </div>
                <p className="text-body">{g.text || MISSING}</p>
                <p className="text-label text-[var(--color-fg-secondary)]">{g.change || MISSING}</p>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </PanelGrid>
  )
}
