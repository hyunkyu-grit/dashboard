'use client'

import { useMemo, useState } from 'react'
import { useChartTheme } from '@/components/charts/useChartTheme'
import type { Zone } from '@/components/charts/zones'
import { Panel } from '@/components/Panel'
import { TimeSeries } from '@/components/charts/TimeSeries'
import type { RuleCond, RuleIndicator, RuleResult } from '@/lib/data'
import { MISSING, signed, toneClass } from '@/lib/format'

/* 목업 16 — 규칙 테스트, **고정 양식**(대상 · 방향 · 조건 ≤3 · 청산 N일 · 비용). 셈은 서버
 * (`/api/scan?part=rule` → `lib/ruletest.ts`)가 하고 여기는 폼과 결과만 그린다.
 * 자료가 일봉 250일이라 기간은 「최근 1년」 하나다(목업의 3년은 덤프가 길어지면 선다). */

export type RuleInst = { id: string; label: string }
export type RuleIndOpt = { id: RuleIndicator; label: string }

const EMPTY: RuleCond = { ind: 'rsi14', op: '>=', value: 70 }
//   기본 규칙은 거래가 서는 것으로(실측 2026-11-13: RSI≤35 매수 9건). RSI≥70 은 이 1년 하락장에 0건이었다.
const DEFAULT: RuleCond[] = [{ ind: 'rsi14', op: '<=', value: 35 }]

export function RuleTest({ insts, indicators }: { insts: readonly RuleInst[]; indicators: readonly RuleIndOpt[] }) {
  const [inst, setInst] = useState<string>(insts[0]?.id ?? '')
  const [dir, setDir] = useState<'매수' | '매도'>('매수')
  const [conds, setConds] = useState<(RuleCond | null)[]>([DEFAULT[0] ?? EMPTY, DEFAULT[1] ?? null, null])
  const [exitDays, setExitDays] = useState(10)
  const [cost, setCost] = useState(0.5)
  const [res, setRes] = useState<(RuleResult & { px?: { t: string; v: number | null }[] }) | null>(null)
  const t = useChartTheme()
  /* 목업 16 「일봉 · 진입과 청산」 — 들고 있던 구간을 음영으로(진입일~청산일). */
  const holds: Zone[] = useMemo(() => (!res || !t ? [] : res.trades.map((tr) => ({ from: tr.entry, to: tr.exit, color: tr.pnlTicks >= 0 ? t.good : t.bad, label: `${tr.pnlTicks >= 0 ? '+' : ''}${tr.pnlTicks.toFixed(1)}틱` }))), [res, t])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const run = async () => {
    setBusy(true)
    setErr(null)
    const q = new URLSearchParams({ part: 'rule', inst, dir, exit: String(exitDays), cost: String(cost) })
    conds.forEach((c, i) => {
      if (c) q.set(`c${i + 1}`, `${c.ind}|${c.op}|${c.value}`)
    })
    try {
      const r = await fetch(`/api/scan?${q.toString()}`, { cache: 'no-store' })
      if (!r.ok) throw new Error(`${r.status}`)
      setRes((await r.json()) as RuleResult & { px?: { t: string; v: number | null }[] })
    } catch (e) {
      setErr(String(e))
    } finally {
      setBusy(false)
    }
  }
  const setCond = (i: number, c: RuleCond | null) => setConds((xs) => xs.map((x, k) => (k === i ? c : x)))
  const sel = 'rounded-control border border-[var(--color-hairline)] bg-[var(--color-card)] px-1'
  const kpi = (label: string, v: string) => (
    <div key={label} className="flex flex-col gap-0.5 px-3">
      <span className="text-label text-[var(--color-fg-secondary)]">{label}</span>
      <span className="text-stat sr-tnum">{v}</span>
    </div>
  )
  return (
    <div className="grid h-full min-h-0 grid-cols-1 gap-3 lg:grid-cols-[1fr_3fr]">
      <div className="flex min-h-0 flex-col gap-3">
        <Panel title="규칙" source="고정 양식 · 조건 최대 3개" fill>
          <div className="flex flex-col gap-2 text-body">
            <label className="flex items-center justify-between gap-2">
              <span className="text-label text-[var(--color-fg-secondary)]">대상</span>
              <select className={sel} value={inst} onChange={(e) => setInst(e.target.value)}>
                {insts.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center justify-between gap-2">
              <span className="text-label text-[var(--color-fg-secondary)]">방향</span>
              <select className={sel} value={dir} onChange={(e) => setDir(e.target.value as '매수' | '매도')}>
                <option value="매수">매수</option>
                <option value="매도">매도</option>
              </select>
            </label>
            <div className="text-label text-[var(--color-fg-secondary)]">진입 조건 (모두 충족)</div>
            {conds.map((c, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: 2026-11-26 — 조건 줄은 **자리로 센다**(「조건 1·2·3」이 그 자리의 이름이고 글자가 비어 있을 수 있다). 자리가 신원이다.
              <div key={`c${i + 1}`} className="flex items-center gap-1">
                <span className="text-label text-[var(--color-fg-secondary)]" style={{ width: '5ch' }}>{`조건 ${i + 1}`}</span>
                <select
                  className={sel}
                  value={c?.ind ?? ''}
                  onChange={(e) => setCond(i, e.target.value ? { ...(c ?? EMPTY), ind: e.target.value as RuleIndicator } : null)}
                >
                  <option value="">선택 안 함</option>
                  {indicators.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.label}
                    </option>
                  ))}
                </select>
                <select className={sel} value={c?.op ?? '>='} disabled={!c} onChange={(e) => c && setCond(i, { ...c, op: e.target.value as '>=' | '<=' })}>
                  <option value=">=">≥</option>
                  <option value="<=">≤</option>
                </select>
                <input
                  className={`${sel} sr-tnum text-right`} style={{ width: '8ch' }}
                  type="number"
                  step="any"
                  value={c?.value ?? ''}
                  disabled={!c}
                  onChange={(e) => c && setCond(i, { ...c, value: Number(e.target.value) })}
                />
              </div>
            ))}
            <label className="flex items-center justify-between gap-2">
              <span className="text-label text-[var(--color-fg-secondary)]">청산 · N일 후</span>
              <input className={`${sel} sr-tnum text-right`} style={{ width: '8ch' }} type="number" min={1} value={exitDays} onChange={(e) => setExitDays(Math.max(1, Number(e.target.value)))} />
            </label>
            <label className="flex items-center justify-between gap-2">
              <span className="text-label text-[var(--color-fg-secondary)]">기간</span>
              <span className="sr-tnum">최근 1년 (덤프 250거래일)</span>
            </label>
            <label className="flex items-center justify-between gap-2">
              <span className="text-label text-[var(--color-fg-secondary)]">비용 · 틱 / 왕복</span>
              <input className={`${sel} sr-tnum text-right`} style={{ width: '8ch' }} type="number" step={0.1} value={cost} onChange={(e) => setCost(Number(e.target.value))} />
            </label>
            <button type="button" onClick={run} disabled={busy} className="rounded-control mt-2 bg-[var(--color-fg)] px-3 py-1 text-[var(--color-card)]">
              {busy ? '도는 중' : '테스트 실행'}
            </button>
            {err && <span className="text-label text-[var(--sr-bad)]">{`실패 ${err}`}</span>}
          </div>
        </Panel>
        <Panel title="최근 거래" source={res ? `${res.trades.length}건 중 ${Math.min(5, res.trades.length)}건` : MISSING} fill>
          {res && res.trades.length > 0 ? (
            <table className="sr-table">
              <thead>
                <tr>
                  <th>진입</th>
                  <th>청산</th>
                  <th className="sr-num">손익 틱</th>
                </tr>
              </thead>
              <tbody>
                {[...res.trades].reverse().slice(0, 5).map((t) => (
                  <tr key={t.entry}>
                    <td className="sr-tnum">{t.entry}</td>
                    <td className="sr-tnum">{t.exit}</td>
                    <td className={`sr-num ${toneClass(t.pnlTicks, 'up')}`}>{signed(t.pnlTicks, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <span className="text-label text-[var(--color-fg-muted)]">{res ? '거래 없음' : '규칙을 적고 「테스트 실행」'}</span>
          )}
        </Panel>
      </div>
      <div className="flex min-h-0 flex-col gap-3">
        <Panel title={res ? `결과 · ${insts.find((x) => x.id === inst)?.label ?? inst} ${dir} · 최근 1년` : '결과'} source={`비용 ${cost}틱 반영`} fill>
          {res ? (
            <div className="flex h-full min-h-0 flex-col gap-2">
              <div className="grid shrink-0 grid-cols-6 divide-x divide-[var(--color-hairline)] border-b border-[var(--color-hairline)] pb-2">
                {kpi('거래 수', String(res.trades.length))}
                {kpi('적중률', res.hitRate == null ? MISSING : `${res.hitRate.toFixed(0)}%`)}
                {kpi('균형 정확도', res.balancedAcc == null ? MISSING : `${res.balancedAcc.toFixed(0)}%`)}
                {kpi('평균 손익', res.avgTicks == null ? MISSING : `${signed(res.avgTicks, 1)}틱`)}
                {kpi('최대 낙폭', res.maxDdTicks == null ? MISSING : `${signed(res.maxDdTicks, 0)}틱`)}
                {kpi('샤프 (연)', res.sharpe == null ? MISSING : res.sharpe.toFixed(2))}
              </div>
              <div className="min-h-0 flex-1">
                <TimeSeries
                  series={[
                    { id: 'rule', label: `규칙 (${dir}) 누적 틱`, points: res.equity, focus: true },
                    { id: 'hold', label: `${dir} 후 보유 누적 틱`, points: res.holdEquity },
                  ]}
                  unit="틱"
                  digits={1}
                  height={240}
                  ranges={['3M', '6M', '1Y']}
                  initial="1Y"
                />
              </div>
            </div>
          ) : (
            <span className="text-label text-[var(--color-fg-muted)]">아직 안 돌렸다</span>
          )}
        </Panel>
        <Panel title="일봉 · 진입과 청산" source="음영 = 들고 있던 구간 · 초록 이익 · 빨강 손실" fill>
          {res?.px ? (
            <TimeSeries
              series={[{ id: 'px', label: '종가', points: res.px, focus: true }]}
              unit=""
              digits={2}
              height={240}
              ranges={['3M', '6M', '1Y']}
              initial="1Y"
              zones={holds}
            />
          ) : (
            <span className="text-label text-[var(--color-fg-muted)]">{MISSING}</span>
          )}
        </Panel>
        <Panel title="연도별 균형 정확도" source="50% = 동전 던지기" fill>
          {res && res.byYear.length > 0 ? (
            <table className="sr-table">
              <thead>
                <tr>
                  <th>연도</th>
                  <th className="sr-num">거래</th>
                  <th className="sr-num">적중률</th>
                </tr>
              </thead>
              <tbody>
                {res.byYear.map((y) => (
                  <tr key={y.year}>
                    <th scope="row">{y.year}</th>
                    <td className="sr-num">{y.n}</td>
                    <td className="sr-num">{y.acc == null ? MISSING : `${y.acc.toFixed(0)}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <span className="text-label text-[var(--color-fg-muted)]">{MISSING}</span>
          )}
        </Panel>
      </div>
    </div>
  )
}
