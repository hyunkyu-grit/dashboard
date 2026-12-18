/* ⚠ `'use client'` 를 **여기 안 적는다** — 경계는 부모 탭(`backtest/Book.tsx` ·
 *   `sim/Sim.tsx`)이 진다. 여기 적으면 Next 가 이 파일을 진입점으로 보고 함수
 *   prop(`setRows`·`onRun`)을 「직렬화 가능해야 한다」며 경고한다. 훅을 쓰는 모듈은
 *   클라이언트 모듈을 import 하는 것만으로 클라이언트 그래프에 들어간다. */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Panel } from '@/components/Panel'
import { BOOKABLE_KINDS } from '@/lib/booktest'
import { MISSING, signed } from '@/lib/format'
import {
  EOK,
  type ExpandLeg,
  expandGrossDv01Won,
  type EntryDefaults,
  entryFor,
  MAX_LINES,
  newRow,
  SIM_KINDS,
  type ScenarioRow,
} from '@/lib/scenariobook'
import { canChooseDirection, directionLabel } from '@/lib/simbody'

/* **북 — 한 부품, 두 탭.**
 *
 * [OWNER] 「백테스트와 시뮬레이션이 북 입력을 공유」. 줄의 모양은
 * `lib/scenariobook.ts` 가 들고, 이 파일은 그것을 **그리는** 일만 한다.
 *
 * ── 탭마다 다른 칸 ──────────────────────────────────────────────────────────
 *   `mode="backtest"`  진입일 · 청산일이 선다
 *   `mode="sim"`       헤지 후보가 선다(+ 바닥에 「헤지 후 합계」)
 * 안 그리는 칸의 **값은 지우지 않는다** — 탭을 옮겨도 북은 하나다.
 *
 * ── 규율 ──────────────────────────────────────────────────────────────────
 * · **화면은 셈하지 않는다** — DV01 칸은 **비어 있다**(아래 ⛔).
 * · **서버가 거부하는 것을 제안하지 않는다** — 고르개에 담을 수 있는 갈래만 띄우고,
 *   채권은 방향 칸을 안 그린다(매수만).
 * · **0 과 모름을 섞지 않는다** — 못 받은 값은 `-` 다.
 *
 * ⛔⛔ **기준일 커브 추정을 뺐다 — 2026-11-23.** `/api/dv01/{id}` 는 날짜를 못 받고
 *   (`main.py:592` — 질의 인자가 없다) 백테스트는 **진입일** 커브로 친다. 둘의 차가
 *   2Y-10Y 100억에서 **59.77 만원/bp** 였고, 그래서 한 이름에 두 수가 서 있었다.
 *   새 앱(`web-astryx/.../risk/_book/BookPanel.tsx`)은 실행 뒤 엔진이 낸 수로 갈아
 *   끼우는 배선을 들였는데 **이 앱에는 그 배선이 없다** ⇒ 칸을 비운다. 틀린 수보다
 *   없는 수가 낫다.
 * · 저장 없음. 새로고침하면 사라진다(Argus 는 브라우저 저장소를 안 쓴다).
 */

export type Instrument = { id: string; label?: string; name?: string; kind?: string; key?: boolean }

/** `expand` 가 다리(와 DV01)를 주는 갈래. 채권·선물은 안 준다 — 칸이 `-` 다. */
const DV01_KINDS = new Set(['outright', 'spread', 'fly'])

/** `expand` 를 부를 때 쓰는 기준 명목 — DV01 은 명목에 선형이라 비율로 늘린다. */
const PROBE_WON = 100 * EOK


export function BookPanel({
  mode,
  instruments,
  rows,
  setRows,
  asof,
  defaultEntry,
  catalogError,
  runnableCount,
  note,
}: {
  mode: 'backtest' | 'sim'
  instruments: Instrument[]
  rows: ScenarioRow[]
  setRows: (next: ScenarioRow[]) => void
  asof: string
  defaultEntry: EntryDefaults
  catalogError: string | null
  runnableCount: number
  note?: string
}) {
  /*  포워드는 **백테스트 엔진만** 거부한다(422 `unknown instrument`) — 시뮬은 돌린다.
      한 부품이 두 탭을 섬기므로 거르개도 탭마다 다르다. */
  const kinds = mode === 'sim' ? SIM_KINDS : BOOKABLE_KINDS
  const bookable = useMemo(
    () => instruments.filter((i) => i.kind && kinds.has(i.kind)),
    [instruments, kinds],
  )
  const kindOf = useCallback(
    (id: string) => bookable.find((i) => i.id === id)?.kind ?? 'outright',
    [bookable],
  )

  /*  ★★★ **되살렸다 — 2026-11-24, 이번엔 진입일 커브다.**
   *  v2 가 `expand` 의 `pvbp` 를 채우면서(`instruments.py::_leg_row`) 백테스트가
   *  체결하는 그 DV01 을 실행 **전에** 받을 수 있게 됐다(실측 북 a~e 열넷, 최대 차
   *  0.0002 만원/bp). 기준일 커브 추정으로 메우던 옛 칸과는 다른 수다.
   *  ⚠ 이 앱에는 실행 뒤 체결값으로 **갈아 끼우는 배선이 없다** — 새 앱
   *    (`web-astryx/.../risk/_book/BookPanel.tsx`)이 그 일을 한다. 여기 수는 진입일
   *    커브의 것이고, 그 둘은 같은 수다. */
  const [legs, setLegs] = useState<Record<string, ExpandLeg[] | null>>({})
  const wanted = useMemo(
    () =>
      [
        ...new Set(
          rows
            .filter((r) => r.id && DV01_KINDS.has(kindOf(r.id)))
            .map((r) => `${r.id}|${mode === 'sim' ? asof : r.entry || asof}`),
        ),
      ],
    [rows, kindOf, mode, asof],
  )
  useEffect(() => {
    let alive = true
    for (const key of wanted) {
      if (key in legs) continue
      const [id, at] = key.split('|')
      fetch('/api/v2/instruments/expand', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ seriesId: id, direction: 1, notional: PROBE_WON, baseDate: at }),
      })
        .then((r) => (r.ok ? (r.json() as Promise<{ legs?: ExpandLeg[] }>) : null))
        .then((j) => alive && setLegs((m) => ({ ...m, [key]: j?.legs ?? null })))
        .catch(() => alive && setLegs((m) => ({ ...m, [key]: null })))
    }
    return () => {
      alive = false
    }
  }, [wanted, legs, mode])

  const dv01Of = (r: ScenarioRow): number | null =>
    expandGrossDv01Won(
      legs[`${r.id}|${mode === 'sim' ? asof : r.entry || asof}`] ?? null,
      PROBE_WON,
      r.eok * EOK,
    )

  const total = rows.reduce<number | null>((a, r) => {
    const v = dv01Of(r)
    return v === null ? a : (a ?? 0) + v
  }, null)
  const totalExHedge = rows.reduce<number | null>((a, r) => {
    if (r.hedge) return a
    const v = dv01Of(r)
    return v === null ? a : (a ?? 0) + v
  }, null)

  const patch = (key: number, next: Partial<ScenarioRow>) =>
    setRows(rows.map((r) => (r.key === key ? { ...r, ...next } : r)))

  const inputCls =
    'h-(--row-control) rounded-control border border-[var(--color-hairline)] bg-card px-2 text-body sr-tnum'

  const manwon = (v: number | null) => (v === null ? MISSING : signed(v / 10_000, 0))

  return (
    <Panel
      span={2}
      title="북 — 손으로 입력"
      source={`${signed(runnableCount)} / ${signed(rows.length)}줄 돌릴 수 있음 · 상품 ${signed(bookable.length)} · 명목 억원 · 총 DV01 만원/bp`}
    >
      <div className="flex flex-col gap-1">
        {catalogError ? (
          <p className="text-label text-[var(--color-fg-secondary)]">{catalogError}</p>
        ) : null}
        {/* ⚠ MySQL 이 끊기면 채권·선물 상품이 **목록에서 사라진다**(엔진이 빈 목록을
            낸다). 그 사실을 숨기지 않는다 — 한 줄로 적고 가짜 자료를 만들지 않는다. */}
        {bookable.some((i) => i.kind === 'cashbond') ? null : (
          <p className="text-label text-[var(--color-fg-muted)]">채권·선물 데이터 대기</p>
        )}
        <table className="sr-table">
          <thead>
            <tr>
              <th className="sr-num">#</th>
              <th>상품</th>
              <th>방향</th>
              <th className="sr-num">명목</th>
              <th className="sr-num">총 DV01</th>
              {mode === 'backtest' ? (
                <>
                  <th>진입일</th>
                  <th>청산일</th>
                </>
              ) : (
                <th>헤지 후보</th>
              )}
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, n) => (
              <tr key={r.key}>
                <td className="sr-num text-[var(--color-fg-muted)]">{n + 1}</td>
                <td>
                  <select
                    value={r.id}
                    onChange={(e) => patch(r.key, { id: e.target.value, rateOverrides: {} })}
                    className={`${inputCls} w-full`}
                  >
                    {bookable.map((i) => (
                      <option key={i.id} value={i.id}>
                        {`${i.label ?? i.name ?? i.id} · ${i.kind}`}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  {canChooseDirection(kindOf(r.id)) ? (
                    <select
                      value={r.direction}
                      onChange={(e) =>
                        patch(r.key, { direction: Number(e.target.value) === -1 ? -1 : 1 })
                      }
                      className={inputCls}
                    >
                      <option value={1}>{directionLabel(r.id, kindOf(r.id), 1)}</option>
                      <option value={-1}>{directionLabel(r.id, kindOf(r.id), -1)}</option>
                    </select>
                  ) : (
                    <span className="text-[var(--color-fg-secondary)]">매수</span>
                  )}
                </td>
                <td className="sr-num">
                  <input
                    type="number"
                    value={r.eok}
                    onChange={(e) => patch(r.key, { eok: Number(e.target.value) || 0 })}
                    className={`${inputCls} w-24 text-right`}
                  />
                </td>
                {/* 수준이다 — 색을 입히지 않는다(캐논: 색은 변화분에만). */}
                <td className="sr-num text-[var(--color-fg-muted)]">{manwon(dv01Of(r))}</td>
                {mode === 'backtest' ? (
                  <>
                    <td>
                      <input
                        type="date"
                        value={r.entry}
                        max={asof}
                        onChange={(e) => patch(r.key, { entry: e.target.value })}
                        className={inputCls}
                      />
                    </td>
                    <td>
                      <input
                        type="date"
                        value={r.exit}
                        max={asof}
                        onChange={(e) => patch(r.key, { exit: e.target.value })}
                        className={inputCls}
                      />
                    </td>
                  </>
                ) : (
                  <td>
                    <label className="flex items-center gap-1 text-label">
                      <input
                        type="checkbox"
                        checked={r.hedge}
                        onChange={(e) => patch(r.key, { hedge: e.target.checked })}
                      />
                      <span className="text-[var(--color-fg-secondary)]">헤지</span>
                    </label>
                  </td>
                )}
                <td>
                  <button
                    type="button"
                    onClick={() => setRows(rows.filter((x) => x.key !== r.key))}
                    className="text-label text-[var(--color-fg-secondary)]"
                  >
                    빼기
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4} className="text-[var(--color-fg-secondary)]">
                북 합계
              </td>
              <td className="sr-num">{manwon(total)}</td>
              <td colSpan={mode === 'backtest' ? 3 : 2} className="text-label text-[var(--color-fg-muted)]">
                {mode === 'sim' && rows.some((r) => r.hedge)
                  ? `헤지 후보 제외 ${manwon(totalExHedge)}`
                  : ''}
              </td>
            </tr>
          </tfoot>
        </table>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={rows.length >= MAX_LINES}
            onClick={() =>
              setRows([
                ...rows,
                newRow(
                  bookable[0]?.id ?? '',
                  entryFor(bookable[0]?.kind ?? 'outright', defaultEntry),
                ),
              ])
            }
            className="text-label text-[var(--color-fg-secondary)] disabled:text-[var(--color-fg-muted)]"
          >
            + 줄 더하기 (최대 {MAX_LINES})
          </button>
        </div>
        <p className="text-label pt-1 text-[var(--color-fg-muted)]">
          {note ??
            '포워드는 엔진이 안 받아 고르개에 없다 · 채권은 매수만 · 커브·플라이의 다리 가중은 기준일 커브에서 DV01 중립으로 엔진이 푼다 · 저장 없음'}
        </p>
      </div>
    </Panel>
  )
}

/** 명목 억원 → 원. 부르는 쪽이 전선에 실을 때 쓴다. */
export const toWon = (eok: number) => eok * EOK
