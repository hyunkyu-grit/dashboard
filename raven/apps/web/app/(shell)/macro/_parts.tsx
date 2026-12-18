'use client'

import { Flag } from '@/components/Flag'
import { useState } from 'react'
import { CurveChart } from '@/components/charts/CurveChart'
import { DeltaCell } from '@/components/DeltaCell'
import { Panel } from '@/components/Panel'
import { PctBar } from '@/components/PctBar'
import { SplitFrame } from '@/components/SplitFrame'
import { level, MISSING } from '@/lib/format'
import type { ScreenStatus } from '@/lib/ia'
import type { CountryCurve, CurveLine, IndRow, MatrixCell, PolicyRow } from '@/lib/macro'

/* 매크로 › 글로벌의 고르는 틀 — **왼쪽 나라 · 오른쪽 위 그 나라 커브 · 오른쪽 아래 그 나라의 단면.**
 *
 * `components/SplitFrame.tsx` 가 틀이고 여기는 축이다(프런트 규약 원시형 ① 「열 고르는 표」의
 * 나라 판 — `macro/global/page.tsx` 머리가 「그 부품이 아직 없다」고 적어 둔 바로 그 자리).
 * 왼쪽 첫 줄 「N개국 겹쳐」가 기본이라 열자마자 보이는 것은 전과 같은 겹친 커브이고,
 * 나라를 고르면 그 나라 하나의 커브(점마다 값이 붙는다)와 테너 단면 · 정책금리 · 경제지표가 선다.
 *
 * ⚠ `lib/macro.ts` 는 `node:fs` 를 들고 있어 **타입만** 가져온다. 계열 이름 `${label} (${unit})`
 *   은 `curveSeries` 와 같은 꼴이다 — `CurveChart` 가 그 괄호에서 단위를 읽어 한 축에 한 단위를
 *   지킨다. `matrix.length` 개 겹친 계열은 서버가 `curveSeries` 로 만들어 넘긴다(단위 검사가 거기서 돈다).
 *
 * ── 나라 → 정책금리 · 지표 지역 ───────────────────────────────────────────────
 * 덤프가 나라와 정책금리·지표를 **같은 열쇠로 묶지 않는다**(커브는 `kr`, 정책금리는 `KORP7DR
 * Index`, 지표는 `kr`/`em`). 그래서 여기 손으로 잇는다 — 유로 셋(독일·프랑스·이탈리아)은 ECB
 * 와 유로존 지표를 받고, 호주는 둘 다 없어 비운다(0 이 아니라 못 잰다).
 * ⚠ 덤프가 `area` 를 주기 시작하면 이 표부터 지운다. 티커가 바뀌면 조용히 빈다.
 *
 * ── 색 ───────────────────────────────────────────────────────────────────────
 * 수익률·정책금리의 변화는 금리라 `'down'`(`lib/macro.ts::GOOD.rate`). 경제지표의 변화는
 * `'none'`(`GOOD.unknown`) — CPI·PMI 가 오르는 게 우리에게 좋은지는 포지션이 말한다.
 */

const REGION: Record<string, { policy: string | null; ind: string | null }> = {
  us: { policy: 'FDTR Index', ind: 'us' },
  kr: { policy: 'KORP7DR Index', ind: 'kr' },
  jp: { policy: 'BOJDTR Index', ind: 'jp' },
  de: { policy: 'EUORDEPO Index', ind: 'em' },
  fr: { policy: 'EUORDEPO Index', ind: 'em' },
  it: { policy: 'EUORDEPO Index', ind: 'em' },
  gb: { policy: 'UKBRBASE Index', ind: 'gb' },
  au: { policy: null, ind: null },
}

const ALL = 'all'

type PolicyLine = PolicyRow & { id: string; note: string }

function cellAt(cells: MatrixCell[], tenor: string): MatrixCell | null {
  return cells.find((c) => c.tenor === tenor) ?? null
}

const dot = <span className="sr-tnum text-[var(--color-fg-muted)]">{MISSING}</span>

/* 나라 한 칸 — **국기 + 이름.** [OWNER 2026-11-04] 「국가 표시 시에는 국기로 표시해 주기,
 * **유로존은 유럽연합기로**」.
 *
 * ★ 덤프가 유로존을 `de`/「독일」로 부른다(커브가 분트이기 때문). 오너가 부른 이름은
 *   「유로존」이고(2026-11-04 에 괄호를 뗐다 — ECB 한 원천으로 세우기로 해서) **기는 유럽연합기**다 — 그 자리가 유로존 몫이기 때문이다.
 *   `macro/dash` 의 ECON 표도 같은 이름·같은 기를 쓴다. 두 화면이 같은 나라를 다르게
 *   부르면 쓰는 사람이 둘을 다른 나라로 읽는다. */
const EUROZONE: Record<string, { cc: string; label: string }> = {
  de: { cc: 'EU', label: '유로존' },
  deu: { cc: 'EU', label: '유로존' },
  ez: { cc: 'EU', label: '유로존' },
}

function Country({ id, label }: { id: string; label: string }) {
  const eu = EUROZONE[id.toLowerCase()]
  return (
    <span className="flex items-center gap-1">
      <Flag cc={eu?.cc ?? id} />
      {eu?.label ?? label}
    </span>
  )
}

export function GlobalPick({
  axis,
  matrix,
  levels,
  allSeries,
  policy,
  regions,
  indicators,
  source,
  status,
}: {
  axis: string[]
  matrix: CountryCurve[]
  levels: CurveLine[]
  /** `matrix.length` 개 겹친 계열 — 서버가 `curveSeries` 로 만든 것. 수는 **안 적는다**(드리프트 규칙). */
  allSeries: { name: string; points: (number | null)[] }[]
  policy: PolicyLine[]
  regions: { id: string; label: string }[]
  indicators: IndRow[]
  source: string
  status: ScreenStatus
}) {
  const [picked, setPicked] = useState<string>(ALL)
  const country = matrix.find((m) => m.id === picked) ?? null
  const line = levels.find((l) => l.id === picked) ?? null
  const reg = country ? REGION[country.id] : undefined
  const pol = reg?.policy ? (policy.find((p) => p.id === reg.policy) ?? null) : null
  const regionLabel = reg?.ind ? (regions.find((r) => r.id === reg.ind)?.label ?? null) : null

  const rowIds = [ALL, ...matrix.map((m) => m.id)]
  const move = (id: string, dir: 1 | -1) => {
    const next = rowIds[rowIds.indexOf(id) + dir]
    if (next != null) {
      setPicked(next)
      document.getElementById(`global-pick-${next}`)?.focus()
    }
  }
  const rowKeys = (id: string) => ({
    id: `global-pick-${id}`,
    tabIndex: 0,
    'aria-current': picked === id ? ('true' as const) : undefined,
    onClick: () => setPicked(id),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        setPicked(id)
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        move(id, 1)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        move(id, -1)
      }
    },
  })

  const series = country && line ? [{ name: `${line.label} (${line.unit})`, points: line.points }] : allSeries

  return (
    <SplitFrame
      left={
        <Panel title="나라 — 2Y · 10Y · 기울기" source={`${matrix.length}개국 · 행을 고른다`}>
          <table className="sr-table sr-table-pick">
            <thead>
              <tr>
                <th>나라</th>
                <th>기준일</th>
                <th className="sr-num">2Y (%)</th>
                <th className="sr-num">10Y (%)</th>
                <th className="sr-num">Δ10Y (bp)</th>
                <th className="sr-num">10Y−2Y (bp)</th>
              </tr>
            </thead>
            <tbody>
              <tr {...rowKeys(ALL)}>
                <td className={picked === ALL ? 'text-strong' : undefined}>{matrix.length}개국 겹쳐</td>
                <td className="text-label text-[var(--color-fg-muted)]">겹친 커브</td>
                <td className="sr-num">{dot}</td>
                <td className="sr-num">{dot}</td>
                <td className="sr-num">{dot}</td>
                <td className="sr-num">{dot}</td>
              </tr>
              {matrix.map((m) => {
                const y2 = cellAt(m.cells, '2Y')
                const y10 = cellAt(m.cells, '10Y')
                /* 기울기는 두 칸의 차 — 자리계산이라 화면에서 해도 된다(집계가 아니다). */
                const slope =
                  y10?.level == null || y2?.level == null ? null : (y10.level - y2.level) * 100
                return (
                  <tr key={m.id} {...rowKeys(m.id)}>
                    <td className={picked === m.id ? 'text-strong' : undefined}>
                      <Country id={m.id} label={m.label} />
                    </td>
                    <td className="sr-tnum text-label text-[var(--color-fg-muted)]">{m.asof}</td>
                    <td className="sr-num">{y2?.level == null ? dot : level(y2.level, 3)}</td>
                    <td className="sr-num">{y10?.level == null ? dot : level(y10.level, 3)}</td>
                    {/* 금리라 내리면 채권 강세 */}
                    <td className="sr-num">
                      <DeltaCell delta={y10?.d1} good="down" />
                    </td>
                    <td className="sr-num">{slope == null ? dot : level(slope, 1)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Panel>
      }
      right={
        <>
          <Panel
            title={country ? `${country.label} 수익률곡선 (%)` : `수익률곡선 — ${matrix.length}개국 (%)`}
            source={source}
            status={status}
          >
            {/* 한 나라에 없는 테너는 `null` 이고 `connectNulls: false` 라 선이 끊긴다. 이으면 호주에
                5Y 값이 있는 것처럼 보인다. 한 나라만 그릴 때는 점마다 값이 붙는다. */}
            <CurveChart tenors={axis} series={series} />
          </Panel>

          {country ? (
            <Panel
              title={`${country.label} — 테너 단면 · 정책금리 · 지표`}
              source={`${country.asof} 기준`}
            >
              <table className="sr-table">
                <thead>
                  <tr>
                    <th>테너</th>
                    <th className="sr-num">수준 (%)</th>
                    <th className="sr-num">전일 (bp)</th>
                    <th className="sr-num">1개월 (bp)</th>
                    <th className="sr-num">1년 레인지 자리</th>
                  </tr>
                </thead>
                <tbody>
                  {axis.map((t) => {
                    const c = cellAt(country.cells, t)
                    /* 축은 matrix 의 나라 합집합이다. 한 나라에 없는 테너는 「못 잰 것」이 아니라 「그 나라에
                       없는 만기」라 줄을 세우지 않는다(50Y 는 한국만 있다). */
                    if (!c || c.level == null) return null
                    return (
                      <tr key={t}>
                        <td className="sr-tnum">{t}</td>
                        <td className="sr-num">{c.level == null ? dot : level(c.level, 3)}</td>
                        <td className="sr-num">
                          <DeltaCell delta={c.d1} good="down" />
                        </td>
                        <td className="sr-num">
                          <DeltaCell delta={c.d1m} good="down" />
                        </td>
                        <td className="sr-num">
                          <PctBar pct={c.pct} />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              {/* 정책금리 — 한 줄. 없는 나라(호주)는 「없다」가 아니라 「이 덤프에 없다」. */}
              <dl className="mt-3 flex flex-wrap items-baseline gap-3">
                <div className="flex items-baseline gap-1">
                  <dt className="text-label text-[var(--color-fg-muted)]">정책금리</dt>
                  <dd className="text-strong sr-tnum">{pol ? `${pol.label} ${level(pol.now, 3)}%` : dot}</dd>
                </div>
                <div className="flex items-baseline gap-1">
                  <dt className="text-label text-[var(--color-fg-muted)]">마지막 변경</dt>
                  <dd className="text-strong sr-tnum">
                    {pol ? (pol.changedAt ?? '표본 안에서 안 바뀜') : dot}
                  </dd>
                </div>
                <div className="flex items-baseline gap-1">
                  <dt className="text-label text-[var(--color-fg-muted)]">그때 폭 (bp)</dt>
                  <dd className="text-strong sr-tnum">
                    {pol ? <DeltaCell delta={pol.lastMove} good="down" digits={0} /> : dot}
                  </dd>
                </div>
                {!pol && (
                  <div className="text-label text-[var(--color-fg-secondary)]">정책금리 미수집</div>
                )}
              </dl>

              {reg?.ind ? (
                <table className="sr-table mt-3">
                  <thead>
                    <tr>
                      <th>지표 — {regionLabel}</th>
                      <th>단위</th>
                      <th className="sr-num">최신</th>
                      <th className="sr-num">직전 발표 대비</th>
                      <th>기준일</th>
                    </tr>
                  </thead>
                  <tbody>
                    {indicators.map((row) => {
                      const c = row.cells.find((x) => x.region === reg.ind) ?? null
                      return (
                        <tr key={row.id}>
                          <td>
                            <Country id={row.id} label={row.label} />
                          </td>
                          <td className="text-label text-[var(--color-fg-muted)]">{row.unit}</td>
                          <td className="sr-num">{c?.now == null ? dot : level(c.now, 1)}</td>
                          {/* CPI·PMI 가 오르는 게 좋은가 — 포지션이 말한다 ⇒ 색 없음 */}
                          <td className="sr-num">
                            <DeltaCell delta={c?.chg} good="none" digits={1} />
                          </td>
                          <td className="sr-tnum text-label text-[var(--color-fg-muted)]">
                            {c?.asof ?? MISSING}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              ) : (
                <p className="text-label mt-3 text-[var(--color-fg-secondary)]">경제지표 미수집</p>
              )}
            </Panel>
          ) : (
            <Panel title="나라 × 테너 — 수준 (%)" source={source}>
              <table className="sr-table">
                <thead>
                  <tr>
                    <th>나라</th>
                    {axis.map((t) => (
                      <th key={t} className="sr-num">
                        {t}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {matrix.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <Country id={m.id} label={m.label} />
                      </td>
                      {axis.map((t) => {
                        const c = cellAt(m.cells, t)
                        return (
                          <td key={t} className="sr-num">
                            {c?.level == null ? dot : level(c.level, 3)}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>

            </Panel>
          )}
        </>
      }
    />
  )
}
