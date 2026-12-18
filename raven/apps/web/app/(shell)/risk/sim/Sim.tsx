'use client'

import { useCallback, useMemo, useState } from 'react'
import { Panel } from '@/components/Panel'
import { type Good, MISSING, signed, tintClass, toneClass } from '@/lib/format'
import {
  type CaseId,
  type AnchorTenor,
  ANCHOR_TENORS,
  DEFAULT_SCENARIO,
  newEvent,
  preRunErrors,
  pruneWaypoints,
  type Scenario,
  type ScenarioCase,
  shownWaypointBp,
  SIM_CASES,
  WAYPOINT_STEP_BP,
  waypointGrid,
} from '@/lib/simscenario'
import { buildSimulateBody, type EngineLeg } from '@/lib/simbody'
import { caseTotals, collapsedIds, type SimResult } from '@/lib/scenariopnl'
import { EOK, type ScenarioRow, SIM_KINDS, runnableForSim } from '@/lib/scenariobook'
import { BookPanel, type Instrument } from '../_book/BookPanel'

/* Scenario › 시뮬레이션 — **「이 북을 이 금리 경로에 두면 얼마를 벌거나 잃나」**.
 *
 * [OWNER 2026-11-09] 「시뮬레이션 포지션은 화면에서 손으로 입력」 · **저장 없음**.
 *
 * ── 2판이 1판과 다른 것 ─────────────────────────────────────────────────────
 * 1판은 **한 시나리오**를 돌리고 손잡이 넷을 「아직 안 받는 것」으로 적어 뒀다. 2판은
 * v2 가 가진 손잡이를 전부 받고 **케이스 넷을 한 실행에 나란히** 돌린다 — 그래서 그
 * 글자(`SIM_NOT_YET`)가 사라졌다. 받을 수 있는데 못 받는다고 적는 것은 거짓이다.
 *
 * ── 부르는 셋 ────────────────────────────────────────────────────────────────
 *   GET  /api/v2/instruments          상품 카탈로그(서버에서 한 번)
 *   POST /api/v2/instruments/expand   상품 → 엔진이 값 매길 **다리들**(DV01 중립)
 *   POST /api/v2/simulate             영업일별 풀재평가 — **켠 케이스마다 한 번**
 *
 * ── 규율 ──────────────────────────────────────────────────────────────────────
 * · **화면은 셈하지 않는다** — 손익·성분·줄별 분해는 전부 엔진이 낸다(P1-A1).
 * · **요청 몸통의 산술도 우리 것이 아니다** — `lib/simbody` + `lib/simscenario` 가
 *   v2 를 글자 그대로 옮긴 것이고, 고칠 일이 생기면 **저쪽을 먼저** 고친다.
 * · 못 닿으면 **0 이 아니라 모름**.
 */

function Chg({ v, good = 'up', digits = 0 }: { v: number | null | undefined; good?: Good; digits?: number }) {
  if (v == null || !Number.isFinite(v)) {
    return <span className="text-[var(--color-fg-muted)]">{MISSING}</span>
  }
  return <span className={`sr-tnum ${toneClass(v, good)}`}>{signed(v, digits)}</span>
}

const manwon = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v) ? null : v / 10_000

export function Sim({
  instruments,
  baseDate,
  catalogError,
}: {
  instruments: Instrument[]
  baseDate: string
  catalogError: string | null
}) {
  const [rows, setRows] = useState<ScenarioRow[]>(() => {
    const first = instruments.find((i) => i.kind && SIM_KINDS.has(i.kind))
    return first
      ? [
          {
            key: 1,
            id: first.id,
            direction: 1,
            eok: 100,
            entry: '',
            exit: '',
            hedge: false,
            rateOverrides: {},
          },
        ]
      : []
  })
  const [scenario, setScenario] = useState<Scenario>(DEFAULT_SCENARIO)
  const [active, setActive] = useState<Set<CaseId>>(
    () => new Set(SIM_CASES.map((c) => c.id)),
  )
  const [editing, setEditing] = useState<CaseId>('base')
  const [selected, setSelected] = useState<CaseId>('base')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [runs, setRuns] = useState<Partial<Record<CaseId, SimResult>>>({})

  const kindOf = useCallback(
    (id: string) => instruments.find((i) => i.id === id)?.kind ?? 'outright',
    [instruments],
  )
  const ready = useMemo(() => runnableForSim(rows, kindOf), [rows, kindOf])
  const cur = scenario.cases[editing]
  const activeIds = useMemo(
    () => SIM_CASES.filter((c) => active.has(c.id)).map((c) => c.id),
    [active],
  )

  const patchCase = (next: Partial<ScenarioCase>) =>
    setScenario({
      ...scenario,
      cases: { ...scenario.cases, [editing]: { ...cur, ...next } },
    })

  /** 기간을 바꾸면 경유지 격자가 바뀐다 — 새 격자에 없는 편집은 **버린다**(v2).
   *  네 케이스 전부를 정리한다: 셋은 전환기 뒤에 숨어 있어서 안 하면 낡은 경유지가
   *  갈아 끼우는 순간 살아난다. */
  const setDays = (days: number) =>
    setScenario({
      ...scenario,
      days,
      cases: Object.fromEntries(
        SIM_CASES.map((c) => [
          c.id,
          { ...scenario.cases[c.id], waypoints: pruneWaypoints(scenario.cases[c.id].waypoints, days) },
        ]),
      ) as Scenario['cases'],
    })

  const run = useCallback(async () => {
    setBusy(true)
    setErr(null)
    setRuns({})
    try {
      const pre = preRunErrors(ready.length, scenario, baseDate, activeIds)
      if (pre) throw new Error(pre)

      /* ① 상품 → 다리. 줄마다 한 요청이다 — 하나가 실패해도 **그 줄만** 실패하게
         두는 것이 v2 의 규칙이고, 여기서는 **전체를 세운다**(한 줄이라도 빠지면
         행렬의 열이 조용히 사라지므로). */
      const legs: EngineLeg[] = []
      const hedgeIds = new Set<string>()
      for (const r of ready) {
        const ex = await fetch('/api/v2/instruments/expand', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            seriesId: r.id,
            direction: r.direction,
            notional: r.eok * EOK,
            baseDate,
          }),
        })
        const body = (await ex.json()) as { detail?: string; legs?: EngineLeg[] }
        if (!ex.ok) throw new Error(body?.detail ?? `${r.id} 를 못 풀었어요 (${ex.status})`)
        const got = body.legs ?? []
        if (got.length === 0) throw new Error(`${r.id} 를 다리로 못 풀었어요.`)
        /* 다리별 금리 덮어쓰기 — **한 곳에서만** 얹는다(v2 `applyRateOverrides`). */
        legs.push(
          ...got.map((l) => {
            const over = r.rateOverrides[String(l.id)]
            return typeof over === 'number' && Number.isFinite(over)
              ? { ...l, couponRate: over }
              : l
          }),
        )
        if (r.hedge) hedgeIds.add(r.id)
      }

      /* ② 켠 케이스를 **나란히** 돌린다. 하나라도 실패하면 전체가 실패다 —
         셋만 있는 행렬은 「비교」라는 이 화면의 목적을 반쪽으로 만든다(v2). */
      const out = await Promise.all(
        activeIds.map(async (id) => {
          const payload = buildSimulateBody({
            legs,
            baseDate,
            simDays: scenario.days,
            shape: scenario.shape,
            scenario,
            caseId: id,
          })
          if (!payload) throw new Error('몸통을 못 지었어요.')
          const r = await fetch('/api/v2/simulate', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(payload),
          })
          const body = (await r.json()) as SimResult & { detail?: string }
          if (!r.ok) throw new Error(body?.detail ?? `엔진이 거절했어요 (${r.status})`)
          return [id, body] as const
        }),
      )
      setRuns(Object.fromEntries(out))
      const first = activeIds[0]
      if (first) setSelected(first)
    } catch (e) {
      setErr(e instanceof Error ? e.message : '원천에 닿지 못했어요.')
    } finally {
      setBusy(false)
    }
  }, [ready, scenario, baseDate, activeIds])

  const hedgeIds = useMemo(
    () => new Set(rows.filter((r) => r.hedge).map((r) => r.id)),
    [rows],
  )
  /** 행렬의 열 — 북의 줄 id 들(중복은 한 열이다; 엔진이 그렇게 묶는다). */
  const cols = useMemo(() => [...new Set(ready.map((r) => r.id))], [ready])
  const collapsed = useMemo(() => collapsedIds(ready), [ready])
  const detail = runs[selected]

  const inputCls =
    'h-(--row-control) rounded-control border border-[var(--color-hairline)] bg-card px-2 text-body sr-tnum'

  return (
    <>
      <BookPanel
        mode="sim"
        instruments={instruments}
        rows={rows}
        setRows={setRows}
        asof={baseDate}
        defaultEntry={{ bond: baseDate, other: baseDate }}
        catalogError={catalogError}
        runnableCount={ready.length}
        note="시뮬은 기준일에 새로 치는 북이라 진입일이 없다 · 헤지 후보로 고른 줄은 결과 행렬이 따로 센다 · 저장 없음"
      />

      {/* ── 왼쪽 위: 시나리오 고르개 ──────────────────────────────────────────── */}
      <Panel
        span={1}
        title="시나리오"
        source={`${activeIds.length} / ${SIM_CASES.length} 켜짐 · 한 실행에 나란히`}
        action={
          <button
            type="button"
            onClick={run}
            disabled={busy || ready.length === 0}
            className="h-(--row-control) rounded-control bg-[var(--color-surface-2)] px-3 text-body text-[var(--color-fg)] disabled:text-[var(--color-fg-muted)]"
          >
            {busy ? '엔진이 도는 중…' : '돌린다'}
          </button>
        }
      >
        <div className="flex flex-col gap-1">
          <table className="sr-table">
            <thead>
              <tr>
                <th>켬</th>
                <th>케이스</th>
                <th className="sr-num">목표 (bp)</th>
                <th className="sr-num">1Y</th>
                <th className="sr-num">10Y</th>
                <th className="sr-num">이벤트</th>
                <th>편집</th>
              </tr>
            </thead>
            <tbody>
              {SIM_CASES.map((c) => {
                const sc = scenario.cases[c.id]
                return (
                  <tr key={c.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={active.has(c.id)}
                        onChange={(e) =>
                          setActive((s) => {
                            const n = new Set(s)
                            if (e.target.checked) n.add(c.id)
                            else n.delete(c.id)
                            return n
                          })
                        }
                      />
                    </td>
                    <td className={editing === c.id ? 'text-strong' : ''}>{c.label}</td>
                    {/* 목표·스프레드는 **수준**이라 색을 안 입힌다. */}
                    <td className="sr-num">{signed(sc.shockBp, 0)}</td>
                    <td className="sr-num text-[var(--color-fg-muted)]">{signed(sc.spread1y, 0)}</td>
                    <td className="sr-num text-[var(--color-fg-muted)]">{signed(sc.spread10y, 0)}</td>
                    <td className="sr-num text-[var(--color-fg-muted)]">{sc.events.length}</td>
                    <td>
                      <button
                        type="button"
                        onClick={() => setEditing(c.id)}
                        className="text-label text-[var(--color-fg-secondary)]"
                      >
                        {editing === c.id ? '편집 중' : '편집'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="text-label pt-1 text-[var(--color-fg-muted)]">
            불은 금리 하락 · 베어는 상승 (채권시장 관행) · 기간·앵커·경로는 넷이 공유한다
          </p>
        </div>
      </Panel>

      {/* ── 왼쪽 아래: 편집 ──────────────────────────────────────────────────── */}
      <Panel
        span={1}
        title={`편집 — ${SIM_CASES.find((c) => c.id === editing)?.label}`}
        source="손잡이는 엔진이 받는 것 전부 · 기간·앵커·경로는 네 케이스 공유"
      >
        <div className="flex flex-col gap-2">
          <label className="text-label flex items-center justify-between gap-2">
            기간 (일)
            <input
              type="number"
              min={1}
              max={3650}
              value={scenario.days}
              onChange={(e) => setDays(Math.max(1, Number(e.target.value) || 1))}
              className={`${inputCls} w-24 text-right`}
            />
          </label>

          <label className="text-label flex items-center justify-between gap-2">
            앵커 테너
            <select
              value={scenario.anchorTenor}
              onChange={(e) =>
                setScenario({ ...scenario, anchorTenor: e.target.value as AnchorTenor })
              }
              className={inputCls}
            >
              {ANCHOR_TENORS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>

          <label className="text-label flex items-center justify-between gap-2">
            목표 변동 (bp · {scenario.anchorTenor})
            <input
              type="number"
              step={WAYPOINT_STEP_BP}
              value={cur.shockBp}
              onChange={(e) => patchCase({ shockBp: Number(e.target.value) || 0 })}
              className={`${inputCls} w-24 text-right`}
            />
          </label>

          <div className="text-label flex items-center justify-between gap-2">
            경로
            <div className="flex gap-1">
              {(['ramp', 'step'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setScenario({ ...scenario, shape: s })}
                  aria-pressed={scenario.shape === s}
                  className={`h-(--row-control) rounded-control px-2 text-label ${
                    scenario.shape === s
                      ? 'bg-[var(--color-surface-2)] text-[var(--color-fg)]'
                      : 'text-[var(--color-fg-secondary)]'
                  }`}
                >
                  {s === 'ramp' ? '서서히' : '첫날 한 번에'}
                </button>
              ))}
            </div>
          </div>

          <label className="text-label flex items-center justify-between gap-2">
            커브 스프레드 1Y (bp · 3Y 대비)
            <input
              type="number"
              step={WAYPOINT_STEP_BP}
              value={cur.spread1y}
              onChange={(e) => patchCase({ spread1y: Number(e.target.value) || 0 })}
              className={`${inputCls} w-24 text-right`}
            />
          </label>
          <label className="text-label flex items-center justify-between gap-2">
            커브 스프레드 10Y (bp · 3Y 대비)
            <input
              type="number"
              step={WAYPOINT_STEP_BP}
              value={cur.spread10y}
              onChange={(e) => patchCase({ spread10y: Number(e.target.value) || 0 })}
              className={`${inputCls} w-24 text-right`}
            />
          </label>

          {/* 기준금리 이벤트 — 날짜별 계단. CD 추가는 **이벤트 안**에 있어야 3M 마디에
              닿는다(`lib/simscenario` 의 그 주석). */}
          <details open={cur.events.length > 0}>
            <summary className="text-label text-[var(--color-fg-secondary)]">
              기준금리 이벤트 {cur.events.length}
            </summary>
            <div className="flex flex-col gap-1 pt-1">
              {cur.events.map((ev) => (
                <div key={ev.key} className="flex items-center gap-1">
                  <input
                    type="date"
                    value={ev.date}
                    onChange={(e) =>
                      patchCase({
                        events: cur.events.map((x) =>
                          x.key === ev.key ? { ...x, date: e.target.value } : x,
                        ),
                      })
                    }
                    className={inputCls}
                  />
                  <input
                    type="number"
                    step={5}
                    value={ev.shiftBp}
                    onChange={(e) =>
                      patchCase({
                        events: cur.events.map((x) =>
                          x.key === ev.key ? { ...x, shiftBp: Number(e.target.value) || 0 } : x,
                        ),
                      })
                    }
                    className={`${inputCls} w-20 text-right`}
                    aria-label="기준금리 변동 bp"
                  />
                  <input
                    type="number"
                    step={5}
                    value={ev.cdSpreadBp}
                    onChange={(e) =>
                      patchCase({
                        events: cur.events.map((x) =>
                          x.key === ev.key ? { ...x, cdSpreadBp: Number(e.target.value) || 0 } : x,
                        ),
                      })
                    }
                    className={`${inputCls} w-20 text-right`}
                    aria-label="CD 추가 bp"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      patchCase({ events: cur.events.filter((x) => x.key !== ev.key) })
                    }
                    className="text-label text-[var(--color-fg-secondary)]"
                  >
                    빼기
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => patchCase({ events: [...cur.events, newEvent()] })}
                className="text-label self-start text-[var(--color-fg-secondary)]"
              >
                + 이벤트 (날짜 · 기준금리 bp · CD 추가 bp)
              </button>
            </div>
          </details>

          {/* 경유지 격자 — 30일 간격의 **중간점만**. 안 손댄 칸은 직선 위 기본값을
              보여주되 **페이로드에는 안 싣는다**(`buildWaypoints` 의 그 까닭). */}
          <details>
            <summary className="text-label text-[var(--color-fg-secondary)]">
              경유지 격자 {waypointGrid(scenario.days).length}
            </summary>
            <div className="flex flex-wrap gap-2 pt-1">
              {waypointGrid(scenario.days).length === 0 ? (
                <p className="text-label text-[var(--color-fg-muted)]">
                  기간이 60일보다 짧아 중간점이 없다 — 경로는 직선이다
                </p>
              ) : (
                waypointGrid(scenario.days).map((day) => (
                  <label key={day} className="text-label flex items-center gap-1">
                    D+{day}
                    <input
                      type="number"
                      step={WAYPOINT_STEP_BP}
                      value={shownWaypointBp(cur, day, scenario.days)}
                      onChange={(e) =>
                        patchCase({
                          waypoints: {
                            ...cur.waypoints,
                            [day]: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className={`${inputCls} w-20 text-right`}
                    />
                  </label>
                ))
              )}
            </div>
          </details>
        </div>
      </Panel>

      {/* ── 오른쪽 위: 결과 행렬 ────────────────────────────────────────────── */}
      <Panel
        span={1}
        title="결과 (만원)"
        source={
          Object.keys(runs).length > 0
            ? `${Object.keys(runs).length} 케이스 × ${cols.length} 줄 · 엔진의 줄별 분해`
            : '안 돌림'
        }
        status={err ? 'empty' : undefined}
      >
        {err ? (
          <p className="text-label text-[var(--color-fg-secondary)]">{err}</p>
        ) : Object.keys(runs).length === 0 ? (
          <p className="text-label text-[var(--color-fg-muted)]">
            북을 적고 시나리오를 골라 「돌린다」를 누르면 엔진이 영업일마다 다시 값을 매긴다.
          </p>
        ) : (
          <>
            <table className="sr-table">
              <thead>
                <tr>
                  <th>시나리오</th>
                  {cols.map((id) => (
                    <th className="sr-num" key={id}>
                      {id}
                    </th>
                  ))}
                  <th className="sr-num">합계</th>
                  <th className="sr-num">헤지</th>
                  <th className="sr-num">헤지 후</th>
                </tr>
              </thead>
              <tbody>
                {activeIds.map((id) => {
                  const r = runs[id]
                  if (!r) return null
                  const t = caseTotals(r, hedgeIds)
                  return (
                    <tr
                      key={id}
                      onClick={() => setSelected(id)}
                      className={selected === id ? 'text-strong' : ''}
                    >
                      <td>{SIM_CASES.find((c) => c.id === id)?.label}</td>
                      {cols.map((cid) => (
                        <td className="sr-num" key={cid}>
                          <Chg v={manwon(t.byId.get(cid) ?? null)} />
                        </td>
                      ))}
                      <td className="sr-num">
                        <Chg v={manwon(t.total)} />
                      </td>
                      <td className="sr-num">
                        <Chg v={manwon(hedgeIds.size === 0 ? null : t.hedge)} />
                      </td>
                      <td className="sr-num">
                        <Chg v={manwon(hedgeIds.size === 0 ? null : t.exHedge)} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
              줄을 누르면 아래 상세가 그 케이스로 바뀐다 · 헤지 칸은 헤지 후보를 고른
              북에서만 선다
              {collapsed.length > 0
                ? ` · ⚠ 같은 상품이 두 줄 이상인 것(${collapsed.join(', ')})은 엔진이 한 줄로 묶는다`
                : ''}
            </p>
          </>
        )}
      </Panel>

      {/* ── 오른쪽 아래: 상세 ───────────────────────────────────────────────── */}
      <Panel
        span={1}
        title={`상세 — ${SIM_CASES.find((c) => c.id === selected)?.label ?? ''} (만원)`}
        source={
          detail
            ? `만기 ${signed(scenario.days)}일 · 손익분기 ${
                detail.summary.breakEvenDay < 0 ? '없음' : `D+${detail.summary.breakEvenDay}`
              }`
            : ''
        }
      >
        {!detail ? (
          <p className="text-label text-[var(--color-fg-muted)]">아직 없음</p>
        ) : (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline gap-x-4">
              <span className="text-stat sr-tnum">
                <Chg v={manwon(detail.summary.finalTotal)} />
              </span>
              <span className="text-label text-[var(--color-fg-muted)]">만기 손익 합계</span>
            </div>
            {/* 줄별 기여 — 코이핀 rankings 꼴: 이름 가운데, 이익은 오른쪽 초록,
                손실은 왼쪽 빨강. 폭은 **그 케이스 안에서** 가장 큰 절댓값 기준이다. */}
            <Rankings
              items={detail.lines.map((l) => ({ name: l.id, v: l.total }))}
            />
            {detail.exclusions && detail.exclusions.length > 0 ? (
              <ul className="text-label flex flex-col gap-1 text-[var(--color-fg-secondary)]">
                {/* 자산군은 한 런에 **한 번만** 제외되므로 그것이 열쇠다(지금은
                    `swap` 하나뿐 — `swap_inputs.SWAP_EXCLUSION_REASON_NO_QUOTES`). */}
                {detail.exclusions.map((x) => (
                  <li key={x.assetClass ?? x.reason}>
                    {x.assetClass} 제외 — {x.reason} ({x.asOf})
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        )}
      </Panel>
    </>
  )
}

/** 가운데 라벨 · 좌우로 갈리는 막대 — 코이핀 rankings 의 그 모양.
 *
 * 색은 **좋/나쁨**이다(이익 초록 · 손실 빨강) — 분류색이 아니다
 * [OWNER 2026-11-02 「우리한테 좋은 건 초록」]. */
function Rankings({ items }: { items: { name: string; v: number }[] }) {
  const max = Math.max(1, ...items.map((i) => Math.abs(i.v)))
  return (
    <div className="flex flex-col gap-1">
      {items.map((it) => {
        const pct = (Math.abs(it.v) / max) * 50
        const gain = it.v >= 0
        return (
          <div key={it.name} className="flex items-center gap-2">
            <div className="relative h-(--row-body) min-w-0 flex-1">
              {/* 가운데 선 */}
              <div className="absolute inset-y-0 left-1/2 w-px bg-[var(--color-hairline)]" />
              {/* ★ 칠 클래스를 **리터럴로 박지 않는다** — 이름을 짓는 곳은
                  `lib/format.ts` 하나다(가드가 그 자리를 센다). 여기 넘기는 것은
                  「그 줄의 손익」이고 `good='up'` 이 그 판단이다. */}
              <div
                className={`absolute inset-y-1 ${tintClass(it.v, 'up')}`}
                style={
                  gain
                    ? { left: '50%', width: `${pct}%` }
                    : { right: '50%', width: `${pct}%` }
                }
              />
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-label">{it.name}</span>
              </div>
            </div>
            <span className="sr-tnum w-24 text-right">
              <Chg v={it.v / 10_000} />
            </span>
          </div>
        )
      })}
    </div>
  )
}
