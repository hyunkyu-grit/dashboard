'use client'

import { useMemo, useState } from 'react'
import { Panel } from '@/components/Panel'
import { PctBar } from '@/components/PctBar'
import { TimeSeries } from '@/components/charts/TimeSeries'
import { useChartTheme } from '@/components/charts/useChartTheme'
import { type Zone, zonesFromSides } from '@/components/charts/zones'
import { PeriodToggle } from '@/components/curve/controls'
import { MISSING, signed } from '@/lib/format'
import type { HoldKpi, HoldRow, HoldWindow, HoldingsView } from '@/lib/data'
import { FlowDelta } from '../_parts'

/* 보유 · 대차 — 명세 FIX_SPEC §3.4.
 *   · KPI 넷(외국인·보험기금·은행 잔고 · 대차잔량) — 1D Chg + % · 넷째 칸은 3Y 자리.
 *   · 표 `주체 | 잔고 | Chg | % | 연속 | 1Y | 3Y | 비중` · 토글 1D·20D·60D 는 Chg·% 둘에만.
 *   · 대차 그림 = 잔량 선 + 신규/상환 막대 · 3M·1Y · 증가/감소 우위 음영(수급 Panel B 와 같은 규칙).
 * 셈은 전부 `lib/flowholdings.ts` — 여기는 모양만. 덤프 상수는 서버 페이지가 프롭으로 넘긴다
 * (클라이언트가 `_data.ts` 를 들이면 node:fs 가 번들에 든다). */

type Win = { id: HoldWindow; label: string }

export function HoldingsBoard({
  view,
  unit,
  asof,
  windows,
}: {
  view: HoldingsView
  unit: string
  asof: string
  windows: readonly Win[]
}) {
  const [win, setWin] = useState<HoldWindow>('d1')
  const t = useChartTheme()
  const lend = view.lending
  const zones: Zone[] = useMemo(() => {
    if (!lend || t == null) return []
    const good = t.good
    const bad = t.bad
    return zonesFromSides(
      lend.dates,
      lend.sides,
      (s) => (s === 'buy' ? good : bad),
      (s) => (s === 'buy' ? '증가' : '감소'),
    )
  }, [lend, t])
  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <KpiStrip items={view.kpi} />
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[2fr_1fr]">
        <Panel
          title={`보유 — 주체별 · ${asof}`}
          source={unit}
          info="잔고 = 상장 이후 누적 순매수(원천 이름 「잔고수량」). 연속 = 하루 변화의 같은 부호가 이어진 날 수. 1Y·3Y = 잔고가 트레일링 250·750거래일 안에서 몇 % 자리. 비중 = 주체 잔고 ÷ 아홉 주체 합."
          action={<PeriodToggle label="창" options={windows} value={win} onChange={setWin} />}
          fill
        >
          <table className="sr-table">
            <colgroup>
              <col />
              <col style={{ width: '14%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '9%' }} />
              <col style={{ width: '8%' }} />
              <col style={{ width: '13%' }} />
              <col style={{ width: '13%' }} />
              <col style={{ width: '9%' }} />
            </colgroup>
            <thead>
              <tr>
                <th>주체</th>
                <th className="sr-num">{`잔고 (${unit})`}</th>
                <th className="sr-num">{`${windows.find((w) => w.id === win)?.label ?? ''} Chg`}</th>
                <th className="sr-num">%</th>
                <th className="sr-num">연속</th>
                <th className="sr-num">1Y</th>
                <th className="sr-num">3Y</th>
                <th className="sr-num">비중</th>
              </tr>
            </thead>
            <tbody>
              {view.rows.map((r) => (
                <HoldTr key={r.subject} r={r} win={win} />
              ))}
              <HoldTr r={view.total} win={win} total />
            </tbody>
          </table>
        </Panel>
        <Panel
          title="대차잔량 — 잔량 · 신규 · 상환"
          source={lend ? `${lend.dates[lend.dates.length - 1] ?? ''} · 억원` : MISSING}
          info="선 = 대차잔량 · 막대 = 당일 대차거래(신규, 위) 와 상환(아래). 음영 = 잔량 변화의 우위(수급 화면과 같은 규칙)."
          fill
        >
          {lend ? (
            <TimeSeries
              series={[
                {
                  id: 'bal',
                  label: '대차잔량 (억원)',
                  points: lend.dates.map((d, i) => ({ t: d, v: lend.balance[i] ?? null })),
                  focus: true,
                },
                {
                  id: 'trade',
                  label: '신규 (거래 억원)',
                  unit: '거래 억원',
                  points: lend.dates.map((d, i) => ({ t: d, v: lend.trade[i] ?? null })),
                  kind: 'bars',
                },
                {
                  id: 'repay',
                  label: '상환 (거래 억원)',
                  unit: '거래 억원',
                  points: lend.dates.map((d, i) => ({ t: d, v: lend.repay[i] == null ? null : -(lend.repay[i] as number) })),
                  kind: 'bars',
                },
              ]}
              axes={[
                { unit: '억원', name: '잔량', digits: 0 },
                { unit: '거래 억원', name: '신규·상환', digits: 0 },
              ]}
              unit="억원"
              height="fill"
              ranges={['3M', '1Y']}
              initial="3M"
              zones={zones}
            />
          ) : null}
        </Panel>
      </div>
    </div>
  )
}

function HoldTr({ r, win, total = false }: { r: HoldRow; win: HoldWindow; total?: boolean }) {
  return (
    <tr className={total ? 'font-medium' : ''}>
      <th scope="row" className="text-left">
        {r.subject}
      </th>
      {/* 잔고는 수준 — 색 없음. */}
      <td className="sr-num">{r.level == null ? MISSING : signed(r.level)}</td>
      <td className="sr-num">
        <FlowDelta value={r.chg[win]} />
      </td>
      <td className="sr-num">
        <FlowDelta value={r.pct[win]} digits={1} />
      </td>
      <td className="sr-num text-[var(--color-fg-muted)]">{r.streak === 0 ? MISSING : signed(r.streak)}</td>
      <td className="sr-num">
        <PctBar pct={r.p1y} />
      </td>
      <td className="sr-num">
        <PctBar pct={r.p3y} />
      </td>
      <td className="sr-num">{total || r.share == null ? MISSING : `${signed(r.share, 1)}%`}</td>
    </tr>
  )
}

/** KPI 넷 — 큰 수 + 1D Chg·% · 넷째(대차)는 3Y 자리도. `HeadlineStrip` 은 % 칸이 없어 여기서 짓는다. */
function KpiStrip({ items }: { items: HoldKpi[] }) {
  return (
    <div className="grid shrink-0 grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map((k) => (
        <div key={k.key} className="rounded-panel flex flex-col gap-1 border border-[var(--color-hairline)] bg-[var(--color-card)] px-4 py-3">
          <span className="text-label text-[var(--color-fg-secondary)]">{k.eyebrow}</span>
          <span className="sr-tnum flex items-baseline gap-1">
            <span className="text-stat-lg">{k.level == null ? MISSING : signed(k.level)}</span>
            <span className="text-label text-[var(--color-fg-muted)]">{k.unit}</span>
          </span>
          <span className="text-label flex items-center gap-2">
            <FlowDelta value={k.chg} />
            <FlowDelta value={k.pct} digits={1} />
            {k.p3y != null ? (
              <span className="text-[var(--color-fg-muted)]">{`3Y 자리 ${signed(k.p3y, 0)}%`}</span>
            ) : null}
          </span>
        </div>
      ))}
    </div>
  )
}
