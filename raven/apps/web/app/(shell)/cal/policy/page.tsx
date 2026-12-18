import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { PctBar } from '@/components/PctBar'
import { dLabel, policyView } from '../_data'
import { MISSING, level, todayStamp } from '@/lib/format'

/* 캘린더 › 정책 — **정책금리가 어디고 앞으로 어디로 보나.**
 *
 * ── 어디서 왔나 ───────────────────────────────────────────────────────────────
 * 2026-11-06 에 `cal/events` 로 합쳐지며 **307 되보내기 스텁**이 됐고, 2026-11-09 에
 * [OWNER] 「**창에서 스크롤하는거 싫은데** … 상단탭이나 좌측탭에 **양을 늘리면 그만임**」
 * 으로 **제 화면으로 돌아왔다**. 옛 주소가 되살아난 것이라 되보내기가 필요 없다.
 *
 * ── 왜 이 넷인가 ──────────────────────────────────────────────────────────────
 * 넷 다 **앞**을 본다: 지금 수준 · 선물이 보는 확률 · 남은 회의 D-n · FOMC 세부 시각.
 * **지난** 결정(금통위 이력 · 결정문 요지 · 가이던스 문구)은 묻는 것이 달라서
 * `cal/decisions` 로 갔다.
 *
 * ⚠ 선물 확률은 **CME FedWatch 만** 쓴다 [OWNER 2026-10-22]. 우리가 선물에서 다시 셈하면
 *   같은 수가 두 자리에서 갈린다.
 */

export const dynamic = 'force-dynamic'

export default async function CalPolicyPage() {
  const { iso } = todayStamp()
  const vp = policyView(iso)

  return (
    <PanelGrid rows={2}>
      <Panel
        span={1}
        title="정책금리 — 한국은행 · 연준"
        source={`policy.json · asof ${vp.asof ?? MISSING}`}
        status={vp.bok && vp.fed ? 'live' : 'empty'}
      >
        <p className="sr-eyebrow mb-1">한국은행 기준금리</p>
        {vp.bok == null ? (
          <EmptyState kind="source-down" what="기준금리" source="01_research/policy-season/out/policy.json" />
        ) : (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline gap-2">
              <span className="text-stat-lg sr-tnum">{vp.bok.rate == null ? MISSING : level(vp.bok.rate, 2)}</span>
              <span className="text-label text-[var(--color-fg-muted)]">%</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-label text-[var(--color-fg-muted)]">마지막 변경</span>
              <span className="text-strong sr-tnum">{vp.bok.lastMove || MISSING}</span>
              <DeltaCell delta={vp.bok.deltaBp} good="down" digits={0} />
              <span className="text-label text-[var(--color-fg-muted)]">bp · 표결 {vp.bok.vote || MISSING}</span>
            </div>
          </div>
        )}
        <p className="sr-eyebrow mt-3 mb-1">연준 정책금리</p>
        {vp.fed == null ? (
          <EmptyState kind="source-down" what="연준 정책금리" source="01_research/policy-season/out/policy.json" />
        ) : (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline gap-2">
              <span className="text-stat-lg sr-tnum">
                {vp.fed.lower == null || vp.fed.upper == null
                  ? MISSING
                  : `${level(vp.fed.lower, 2)} ~ ${level(vp.fed.upper, 2)}`}
              </span>
              <span className="text-label text-[var(--color-fg-muted)]">%</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-label text-[var(--color-fg-muted)]">마지막 변경</span>
              <span className="text-strong sr-tnum">{vp.fed.lastMove || MISSING}</span>
              <DeltaCell delta={vp.fed.deltaBp} good="down" digits={0} />
              <span className="text-label text-[var(--color-fg-muted)]">bp · 표결 {vp.fed.vote || MISSING}</span>
            </div>
          </div>
        )}
      </Panel>

      <Panel
        span={2}
        title="선물이 보는 확률 — CME FedWatch"
        source={vp.fedwatch ? `${vp.fedwatch.source} · ${vp.fedwatch.asof}` : 'policy.json fedwatch'}
        status={vp.fedwatch ? 'partial' : 'empty'}
      >
        {vp.fedwatch == null ? (
          <EmptyState
            kind="source-down"
            what="연준 금리 확률"
            source="01_research/policy-season/out/policy.json (fedwatch)"
          />
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-label text-[var(--color-fg-secondary)]">{vp.fedwatch.takeaway}</p>
            <table className="sr-table">
              <thead>
                <tr>
                  <th className="sr-num">D-n</th>
                  <th>회의일</th>
                  <th className="sr-num">인하</th>
                  <th className="sr-num">유지</th>
                  <th className="sr-num">인상</th>
                </tr>
              </thead>
              <tbody>
                {vp.fedwatch.rows.map((r) => (
                  <tr key={r.date}>
                    <td className="sr-num">{dLabel(r.dn)}</td>
                    <td className="sr-tnum">{r.date}</td>
                    <td className="sr-num">
                      <PctBar pct={r.ease} />
                    </td>
                    <td className="sr-num">
                      <PctBar pct={r.hold} />
                    </td>
                    <td className="sr-num">
                      <PctBar pct={r.hike} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel
        span={2}
        title="남은 회의 — 금통위 · FOMC D-n"
        source={`policy.json · ${vp.season.year ?? MISSING}년 ${vp.season.total ?? MISSING}회차`}
        status={vp.upcoming.length === 0 ? 'empty' : 'live'}
      >
        {vp.upcoming.length === 0 ? (
          <EmptyState
            kind="no-data"
            what="오늘 이후의 금통위 · FOMC"
            source="01_research/policy-season/out/policy.json"
          />
        ) : (
          <table className="sr-table">
            <thead>
              <tr>
                <th className="sr-num">D-n</th>
                <th className="sr-num">회차</th>
                <th>기관</th>
                <th>현지 날짜</th>
                <th>KST</th>
                <th>상태</th>
                <th>적어 둔 것</th>
              </tr>
            </thead>
            <tbody>
              {vp.upcoming.map((m) => (
                <tr key={`${m.org}-${m.date}`}>
                  <td className="sr-num">{dLabel(m.dn)}</td>
                  <td className="sr-num">{m.n ?? MISSING}</td>
                  <td>{m.org}</td>
                  <td className="sr-tnum">{m.date}</td>
                  <td className="sr-tnum">{m.kst || MISSING}</td>
                  <td>{m.status || MISSING}</td>
                  <td>{m.note || MISSING}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>

      <Panel
        span={1}
        title="FOMC 세부 일정"
        source="fed_calendar.parquet · 시각 ET"
        status={vp.fomc.length === 0 ? 'empty' : 'live'}
      >
        {vp.fomc.length === 0 ? (
          <EmptyState
            kind="no-data"
            what="오늘 이후의 FOMC 일정"
            source="public/data/calendar_tab.json (scripts/dump_calendar_tab.py)"
          />
        ) : (
          <table className="sr-table">
            <thead>
              <tr>
                <th>날짜</th>
                <th className="sr-num">시각</th>
                <th>시간대</th>
                <th>항목</th>
              </tr>
            </thead>
            <tbody>
              {vp.fomc.map((f) => (
                <tr key={`${f.date}-${f.title}`}>
                  <td className="sr-tnum">{f.date}</td>
                  <td className="sr-num">{f.time || MISSING}</td>
                  <td>{f.tz}</td>
                  <td>{f.title}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </PanelGrid>
  )
}
