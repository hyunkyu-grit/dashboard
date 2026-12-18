'use client'

import { Fragment, useMemo, useState } from 'react'
import { Panel } from '@/components/Panel'
import { TimeSeries } from '@/components/charts/TimeSeries'
import { useChartTheme } from '@/components/charts/useChartTheme'
import { type Zone, zonesFromSides } from '@/components/charts/zones'
import { PeriodToggle } from '@/components/curve/controls'
import type { MomView } from '@/lib/data'
import { MISSING, signed, tintClass } from '@/lib/format'

/* 목업 15 — KPI 띠 · 추세 신호와 전환 가격 · 시나리오별 신호 변화 · 종가+SMA20/200 그림(국면 음영).
 * 셈은 `lib/trendsig.ts`(서버가 돌려 프롭으로 준다). 캔들 대신 선이다 — 음영·SMA 겹치기가
 * `TimeSeries` 에 있고 `Candles` 에는 없다(적어 둔다). */

export type MomInst = { id: string; label: string; dates: string[]; closes: (number | null)[]; view: MomView }

const SIG = (s: '매수' | '매도' | null) =>
  s == null ? (
    <span className="text-[var(--color-fg-muted)]">{MISSING}</span>
  ) : (
    <span className={`rounded-control px-1 ${tintClass(s === '매수' ? 1 : -1, 'up')}`}>{s}</span>
  )

export function Momentum({ insts }: { insts: readonly MomInst[] }) {
  const [id, setId] = useState<string>(insts[0]?.id ?? '')
  const cur = insts.find((x) => x.id === id) ?? insts[0]
  const t = useChartTheme()
  const zones: Zone[] = useMemo(() => {
    if (!cur || !t) return []
    const good = t.good
    const bad = t.bad
    return zonesFromSides(cur.dates, cur.view.regime, (s) => (s === 'buy' ? good : bad), (s) => (s === 'buy' ? '매수 우위' : '매도 우위'))
  }, [cur, t])
  if (!cur) return null
  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* KPI 띠 — 상품마다 가격 · 1D · 신호 강도 · 1Y 퍼센타일(자료가 1년이라 3Y 가 아니다). */}
      <div className="grid shrink-0 grid-cols-1 gap-3 lg:grid-cols-2">
        {insts.map((x) => (
          <div key={x.id} className="rounded-panel grid grid-cols-4 gap-3 border border-[var(--color-hairline)] bg-[var(--color-card)] px-4 py-3">
            <div>
              <div className="text-label text-[var(--color-fg-secondary)]">{x.label}</div>
              <div className="text-stat-lg sr-tnum">{x.view.close == null ? MISSING : x.view.close.toFixed(2)}</div>
            </div>
            <div>
              <div className="text-label text-[var(--color-fg-secondary)]">1D</div>
              <div className="sr-tnum text-body">{x.view.d1 == null ? MISSING : signed(x.view.d1, 2)}</div>
            </div>
            <div>
              <div className="text-label text-[var(--color-fg-secondary)]">신호 강도 (−1~+1)</div>
              <div className="sr-tnum text-body">{x.view.strength == null ? MISSING : signed(x.view.strength, 2)}</div>
            </div>
            <div>
              <div className="text-label text-[var(--color-fg-secondary)]">1Y 퍼센타일</div>
              <div className="sr-tnum text-body">
                {x.view.pct1y == null ? MISSING : `${x.view.pct1y.toFixed(0)}% · ${x.view.pct1y >= 60 ? '매수 우위' : x.view.pct1y <= 40 ? '매도 우위' : '중립'}`}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[2fr_3fr]">
        <div className="flex min-h-0 flex-col gap-3">
          <Panel title="추세 신호와 전환 가격" source="GS CTA corner 방식 · 일봉 종가" info="신호 = 종가 vs SMA(n) · 전환 가격 = 내일 종가가 이 값이면 신호가 뒤집힌다 · σ 거리 = (종가 − 전환 가격) / σ20(종가 하루 변화)" fill>
            <table className="sr-table">
              <colgroup>
                <col />
                <col style={{ width: '16%' }} />
                <col style={{ width: '20%' }} />
                <col style={{ width: '20%' }} />
                <col style={{ width: '16%' }} />
              </colgroup>
              <thead>
                <tr>
                  <th>기간</th>
                  <th>신호</th>
                  <th className="sr-num">전환 가격</th>
                  <th className="sr-num">현재가 대비</th>
                  <th className="sr-num">σ 거리</th>
                </tr>
              </thead>
              <tbody>
                {insts.map((x) => (
                  <Fragment key={x.id}>
                    <tr className="bg-[var(--color-surface-2)]">
                      <th colSpan={5} className="text-label text-left font-medium">
                        {x.label}
                      </th>
                    </tr>
                    {x.view.signals.map((s) => (
                      <tr key={`${x.id}-${s.id}`}>
                        <th scope="row">{s.label}</th>
                        <td>{SIG(s.signal)}</td>
                        <td className="sr-num">{s.flipPx == null ? MISSING : s.flipPx.toFixed(2)}</td>
                        <td className="sr-num">{s.vsFlip == null ? MISSING : signed(s.vsFlip, 2)}</td>
                        <td className="sr-num">{s.sigmaDist == null ? MISSING : `${signed(s.sigmaDist, 1)}σ`}</td>
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </Panel>
          <Panel title="시나리오별 신호 변화" source="보합 / ±1σ" info="종가가 1주(σ√5)·1개월(σ√21) 뒤 ±1σ 움직였을 때의 신호. SMA 는 오늘 것 그대로 둔다(단순화)." fill>
            <table className="sr-table">
              <thead>
                <tr>
                  <th>시나리오</th>
                  {insts.map((x) => (
                    <th key={x.id} colSpan={6} className="text-center">
                      {x.label} — 1주 (20·60·200) · 1개월 (20·60·200)
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(cur.view.scenarios ?? []).map((sc, si) => (
                  <tr key={sc.label}>
                    <th scope="row">{sc.label}</th>
                    {/* biome-ignore lint/suspicious/noArrayIndexKey: 2026-11-26 — 자리가 신원이다. 시나리오 안의 신호는 **이름이 없고**(원천이 순서만 준다) 같은 글자가 여러 칸에 서므로 글자를 열쇠로 쓰면 겹친다. */}
                    {insts.flatMap((x) => (x.view.scenarios[si]?.signals ?? []).map((s, k) => <td key={`${x.id}-${k}`}>{SIG(s)}</td>))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </div>
        <Panel
          title={`${cur.label} · 종가 · SMA20 · SMA200`}
          source="일봉 종가 · 250거래일"
          info="음영 = SMA20 이 SMA200 위면 매수 우위, 아래면 매도 우위."
          action={<PeriodToggle label="상품" options={insts.map((x) => ({ id: x.id, label: x.label }))} value={cur.id} onChange={setId} />}
          fill
        >
          <TimeSeries
            series={[
              { id: 'px', label: `${cur.label} 종가`, points: cur.dates.map((d, i) => ({ t: d, v: cur.closes[i] ?? null })), focus: true },
              { id: 's20', label: 'SMA20', points: cur.dates.map((d, i) => ({ t: d, v: cur.view.sma20[i] ?? null })) },
              { id: 's200', label: 'SMA200', points: cur.dates.map((d, i) => ({ t: d, v: cur.view.sma200[i] ?? null })) },
            ]}
            unit=""
            digits={2}
            height="fill"
            ranges={['3M', '6M', '1Y']}
            initial="1Y"
            zones={zones}
          />
        </Panel>
      </div>
    </div>
  )
}
