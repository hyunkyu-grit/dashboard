'use client'

import { useCallback, useMemo, useState } from 'react'
import { ChartKey } from '@/components/charts/ChartKey'
import { ChartAttribution, TimeSeries } from '@/components/charts/TimeSeries'
import { seriesColor } from '@/components/charts/theme'
import { useChartTheme } from '@/components/charts/useChartTheme'
import { Panel } from '@/components/Panel'
import { type Good, MISSING, signed, toneClass } from '@/lib/format'
import {
  avgGrossDv01Won,
  type BacktestResult,
  type BtLine,
  type BtLineLeg,
  componentPaths,
  drawdownPath,
  hasDdContribution,
  hasRateSplit,
  rateTotal,
  thetaTotal,
  totalPath,
} from '@/lib/scenariopnl'
import { FUNDING_DEFAULT } from '@/lib/booktest'
import {
  type EntryDefaults,
  encodeBook,
  entryFor,
  type ScenarioRow,
  runnableForBacktest,
} from '@/lib/scenariobook'
import { BookPanel, type Instrument } from '../_book/BookPanel'

/* Scenario › 백테스트 — **「이 북을 그때 들었으면 얼마였나」**.
 *
 * 시뮬과 **반대 방향**이다: 시뮬은 앞으로(가정한 경로), 백테스트는 뒤로(실측 경로).
 * 북 어휘가 같아 **북 부품을 공유한다**(`../_book/BookPanel`).
 *
 * ── 부르는 것 하나 ──────────────────────────────────────────────────────────
 *   GET /api/v2/backtest?positions=id,방향,명목원,진입일[,청산일];…
 *
 * ── 2판에서 **살려 낸** 것 ──────────────────────────────────────────────────
 * 1판은 엔진이 주는 것 중 손익 선과 줄별 `pnl` 만 그렸고, **줄별 네 칸 분해와 일별
 * 대사표를 받아서 버렸다**(`SCENARIO_SPEC.md` A-Backtest 결함 5·6). 2판은 그 둘을
 * 쓴다 — 그리고 엔진이 새로 내는 낙폭(P1-A4)과 줄별 낙폭 기여(A5)를 같이 세운다.
 *
 * ── 규율 ──────────────────────────────────────────────────────────────────────
 * · **화면은 셈하지 않는다** — 손익·성분·낙폭·성분 경로까지 전부 엔진이 낸다.
 *   성분 경로의 누적도 엔진이 한다(`backtest._book_recon` 의 `componentDaily`) —
 *   첫 판은 그 덧셈을 화면에서 했고 `guards/calc-import` 가 그 자리를 잡았다.
 * · 못 닿으면 **0 이 아니라 모름** — 저쪽이 준 말을 그대로 적는다.
 */

/** 변화 한 칸 — **부호 + 칠**(글리프 없음 · [OWNER 2026-11-05 C3]). */
function Chg({ v, good = 'up', digits = 0 }: { v: number | null | undefined; good?: Good; digits?: number }) {
  if (v == null || !Number.isFinite(v)) {
    return <span className="text-[var(--color-fg-muted)]">{MISSING}</span>
  }
  return <span className={`sr-tnum ${toneClass(v, good)}`}>{signed(v, digits)}</span>
}

const manwon = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v) ? null : v / 10_000

export function Book({
  instruments,
  asof,
  defaultEntry,
  catalogError,
}: {
  instruments: Instrument[]
  asof: string
  defaultEntry: EntryDefaults
  catalogError: string | null
}) {
  const [rows, setRows] = useState<ScenarioRow[]>(() => {
    const first = instruments.find((i) => i.kind && i.kind !== 'forward')
    return first
      ? [
          {
            key: 1,
            id: first.id,
            direction: 1,
            eok: 100,
            entry: entryFor(first.kind ?? 'outright', defaultEntry),
            exit: '',
            hedge: false,
            rateOverrides: {},
          },
        ]
      : []
  })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [res, setRes] = useState<BacktestResult | null>(null)
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set())
  const theme = useChartTheme()

  const kindOf = useCallback(
    (id: string) => instruments.find((i) => i.id === id)?.kind ?? 'outright',
    [instruments],
  )
  const ready = useMemo(() => runnableForBacktest(rows, kindOf), [rows, kindOf])

  const run = useCallback(async () => {
    setBusy(true)
    setErr(null)
    setRes(null)
    try {
      if (ready.length === 0) throw new Error('돌릴 줄이 없어요 — 상품·진입일·명목을 채워 주세요.')
      const spec = encodeBook(ready)
      /*  조달을 **늘 싣는다** — 서버 기본값에 매달리면 저쪽이 바뀌는 날 우리 수가
          조용히 움직인다(v2 `backtestUrl` 의 그 까닭). */
      const q = new URLSearchParams({
        positions: spec,
        basis: FUNDING_DEFAULT.basis,
        spreadBp: String(FUNDING_DEFAULT.spreadBp),
      })
      const r = await fetch(`/api/v2/backtest?${q}`, { cache: 'no-store' })
      const out = (await r.json()) as BacktestResult & { detail?: string }
      if (r.status === 404) throw new Error('백테스트 길이 없어요 — 엔진이 떠 있나요?')
      if (!r.ok) throw new Error(out?.detail ?? `엔진이 거절했어요 (${r.status})`)
      setRes(out)
    } catch (e) {
      setErr(e instanceof Error ? e.message : '원천에 닿지 못했어요.')
    } finally {
      setBusy(false)
    }
  }, [ready])

  const comps = useMemo(() => (res ? componentPaths(res) : null), [res])
  const split = res ? hasRateSplit(res.lines) : false
  const withDd = res ? hasDdContribution(res.lines) : false

  /* 계열색은 **토큰에서** 온다(소스에 hex 를 안 적는다 — 가드가 잡는다).
     첫 프레임에는 토큰을 아직 못 읽어 `theme` 가 null 이다 — 그때는 칩을 안 그린다. */
  const SERIES = useMemo(
    () =>
      theme
        ? [
            { id: 'total', label: '합계', color: seriesColor(theme, 0) },
            { id: 'rate', label: '금리 이동', color: seriesColor(theme, 3) },
            { id: 'theta', label: '캐리+롤다운', color: seriesColor(theme, 6) },
          ]
        : [],
    [theme],
  )

  const pnlSeries = useMemo(() => {
    if (!res) return []
    const out = [
      { id: 'total', label: '합계', points: totalPath(res), focus: true },
      ...(comps
        ? [
            { id: 'rate', label: '금리 이동', points: comps.rate },
            { id: 'theta', label: '캐리+롤다운', points: comps.theta },
          ]
        : []),
    ]
    return out.filter((s) => !hidden.has(s.id))
  }, [res, comps, hidden])

  /** 최대 낙폭 구간 음영 — 엔진이 준 두 날짜 그대로. */
  const zones = useMemo(
    () =>
      res?.max_drawdown_from && res?.max_drawdown_to
        ? [
            {
              from: res.max_drawdown_from,
              to: res.max_drawdown_to,
              color: theme?.bad ?? 'transparent',
              label: '최대 낙폭',
            },
          ]
        : [],
    [res, theme],
  )

  const toggle = (k: string) =>
    setHidden((h) => {
      const n = new Set(h)
      if (n.has(k)) n.delete(k)
      else n.add(k)
      return n
    })

  return (
    <>
      {/* ── 세 줄에 여섯 패널 — **한 뷰포트**가 제약이다 ──────────────────────
          `--panel-row-min` 이 316px 이라 1440×1000 에서는 **세 줄이 상한**이고
          (3×316 = 948), 네 줄을 쓰면 창이 구른다 — [OWNER 2026-11-09] 「창에서
          스크롤하는거 싫은데」가 금지한 그것이다. ⇒ 줄마다 `span 2 + span 1` 로
          짝지어 여섯을 세 줄에 눕힌다. 첫 판은 북·결과를 각각 전폭으로 둬서
          1440 에서 **아래 세 패널이 잘렸다**(실측 `clipped=3`). */}
      <BookPanel
        mode="backtest"
        instruments={instruments}
        rows={rows}
        setRows={setRows}
        asof={asof}
        defaultEntry={defaultEntry}
        catalogError={catalogError}
        runnableCount={ready.length}
        note="청산일을 비우면 끝까지 들고 간다 · 포워드는 엔진이 안 받아 고르개에 없다 · 채권은 매수만 · 저장 없음"
      />

      {/* ── 결과 띠 ─────────────────────────────────────────────────────────── */}
      <Panel
        span={1}
        title="결과"
        source={res ? `${res.from} ~ ${res.to}${res.complete ? '' : ' · 불완전'} · 만원` : '안 돌림 · 만원'}
        status={err ? 'empty' : undefined}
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
        {err ? (
          <p className="text-label text-[var(--color-fg-secondary)]">{err}</p>
        ) : !res ? (
          <p className="text-label text-[var(--color-fg-muted)]">
            북을 적고 「돌린다」를 누르면 엔진이 그 구간을 다시 걸어 본다.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            <Kpi label="총 손익" v={manwon(res.pnl)} good="up" />
            <Kpi label="캐리+롤다운" v={manwon(thetaTotal(res))} good="up" />
            <Kpi label="금리 이동" v={manwon(rateTotal(res))} good="up" />
            {/* 낙폭은 **항상 ≤ 0** 이고 작을수록 나쁘다 — `good='up'` 이 그 뜻이다. */}
            <Kpi label="최대 낙폭" v={manwon(res.max_drawdown)} good="up" />
            {/* 평균은 **줄 하나당 총 DV01** 이다 — 커브 거래는 순 DV01 이 구성상
                0 이라 그것을 적으면 위험이 없는 북으로 보인다(`scenariopnl`). */}
            <Kpi label="평균 DV01 (만원/bp)" v={manwon(avgGrossDv01Won(res))} good="none" />
          </div>
        )}
      </Panel>

      {/* ── 왼쪽: 그림 둘 ───────────────────────────────────────────────────── */}
      <Panel
        span={2}
        fill
        title="누적 손익 (만원)"
        source={
          res
            ? comps
              ? `${res.points.length}점 · 성분은 일별 대사 누적`
              : `${res.points.length}점 · 성분 경로는 대사 창이 짧아 안 그린다`
            : ''
        }
      >
        <div className="flex h-full min-h-0 flex-col gap-1">
          {res && res.points.length > 0 ? (
            <>
              <div className="min-h-0 flex-1">
                <TimeSeries
                  series={pnlSeries.map((s) => ({
                    ...s,
                    points: s.points.map((p) => ({ t: p.t, v: p.v == null ? null : p.v / 10_000 })),
                  }))}
                  height="fill"
                  unit="만원"
                  digits={0}
                  legend={
                    <ChartKey
                      items={SERIES.filter(
                        (s) => s.id === 'total' || comps !== null,
                      ).map((s) => ({ name: s.label, color: s.color, id: s.id }))}
                      hidden={hidden}
                      onToggle={toggle}
                    />
                  }
                />
              </div>
              <ChartAttribution />
            </>
          ) : (
            <p className="text-label text-[var(--color-fg-muted)]">아직 없음</p>
          )}
        </div>
      </Panel>

      <Panel
        span={1}
        fill
        title="낙폭 (만원)"
        source={res ? `고점 대비 · 최대 ${signed(manwon(res.max_drawdown), 0)}` : ''}
      >
        <div className="flex h-full min-h-0 flex-col gap-1">
          {res && res.drawdown.length > 0 ? (
            <>
              <div className="min-h-0 flex-1">
                <TimeSeries
                  series={[
                    {
                      id: 'dd',
                      label: '낙폭',
                      focus: true,
                      points: drawdownPath(res).map((p) => ({
                        t: p.t,
                        v: p.v == null ? null : p.v / 10_000,
                      })),
                    },
                  ]}
                  height="fill"
                  unit="만원"
                  digits={0}
                  zones={zones}
                />
              </div>
              <ChartAttribution />
            </>
          ) : (
            <p className="text-label text-[var(--color-fg-muted)]">아직 없음</p>
          )}
        </div>
      </Panel>

      {/* ── 오른쪽: 표 둘 ───────────────────────────────────────────────────── */}
      <Panel
        span={2}
        title="줄별 손익 분해 (만원)"
        source={res ? `${res.lines.length}줄 · 다리까지` : ''}
      >
        {res ? (
          <table className="sr-table">
            <thead>
              <tr>
                <th>줄 · 다리</th>
                <th className="sr-num">캐리</th>
                <th className="sr-num">롤다운</th>
                {split ? (
                  <>
                    <th className="sr-num">평행</th>
                    <th className="sr-num">기울기</th>
                  </>
                ) : (
                  <th className="sr-num">금리 이동</th>
                )}
                <th className="sr-num">잔차</th>
                <th className="sr-num">합계</th>
                {withDd ? <th className="sr-num">낙폭 기여</th> : null}
              </tr>
            </thead>
            <tbody>
              {res.lines.map((ln) => (
                <LineRows key={ln.id} ln={ln} split={split} withDd={withDd} />
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td className="text-[var(--color-fg-secondary)]">북 합계</td>
                <td className="sr-num">
                  <Chg v={manwon(res.lines.reduce((s, l) => s + l.carry, 0))} />
                </td>
                <td className="sr-num">
                  <Chg v={manwon(res.lines.reduce((s, l) => s + l.rolldown, 0))} />
                </td>
                {split ? (
                  <>
                    <td className="sr-num">
                      <Chg v={manwon(res.lines.reduce((s, l) => s + (l.rate_parallel ?? 0), 0))} />
                    </td>
                    <td className="sr-num">
                      <Chg v={manwon(res.lines.reduce((s, l) => s + (l.rate_slope ?? 0), 0))} />
                    </td>
                  </>
                ) : (
                  <td className="sr-num">
                    <Chg v={manwon(rateTotal(res))} />
                  </td>
                )}
                <td className="sr-num">
                  <Chg v={manwon(res.lines.reduce((s, l) => s + l.residual, 0))} />
                </td>
                <td className="sr-num">
                  <Chg v={manwon(res.lines.reduce((s, l) => s + l.total, 0))} />
                </td>
                {withDd ? (
                  <td className="sr-num">
                    <Chg v={manwon(res.lines.reduce((s, l) => s + (l.dd_contribution ?? 0), 0))} />
                  </td>
                ) : null}
              </tr>
            </tfoot>
          </table>
        ) : (
          <p className="text-label text-[var(--color-fg-muted)]">아직 없음</p>
        )}
        {res ? (
          <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
            캐리 + 롤다운 + {split ? '평행 + 기울기' : '금리 이동'} + 잔차 = 합계 · 잔차는
            개시(거래일→발효일 한 밤) · 기울기는 잔차 정의라 곡률·선형화 오차를 안는다
          </p>
        ) : null}
      </Panel>

      <Panel
        span={1}
        title="낙폭 구간"
        source={
          res
            ? `깊이 ${signed((res.min_depth_krw ?? 0) / 10_000, 0)}만원 이하만 · 만원`
            : ''
        }
      >
        {res ? (
          res.drawdown_periods.length === 0 ? (
            <p className="text-label text-[var(--color-fg-muted)]">
              문턱보다 깊은 구간 없음
            </p>
          ) : (
            <table className="sr-table">
              <thead>
                <tr>
                  <th>고점</th>
                  <th>저점</th>
                  <th>회복</th>
                  <th className="sr-num">깊이</th>
                  <th className="sr-num">기간 (일)</th>
                </tr>
              </thead>
              <tbody>
                {res.drawdown_periods.map((p) => (
                  <tr key={`${p.peak_date}-${p.trough_date}`}>
                    <td className="text-[var(--color-fg-muted)]">{p.peak_date ?? MISSING}</td>
                    <td className="text-[var(--color-fg-muted)]">{p.trough_date ?? MISSING}</td>
                    {/* 회복 안 한 구간은 **빈칸**이다 — 오늘 날짜를 적어 회복했다고
                        말하지 않는다. */}
                    <td className="text-[var(--color-fg-muted)]">
                      {p.recovery_date ?? <span className="text-[var(--color-fg)]">미회복</span>}
                    </td>
                    <td className="sr-num">
                      <Chg v={manwon(p.depth)} />
                    </td>
                    <td className="sr-num text-[var(--color-fg-muted)]">{signed(p.length_days)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : (
          <p className="text-label text-[var(--color-fg-muted)]">아직 없음</p>
        )}
      </Panel>
    </>
  )
}

function Kpi({ label, v, good }: { label: string; v: number | null; good: Good }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className="text-stat sr-tnum">
        <Chg v={v} good={good} />
      </span>
      <span className="text-label text-[var(--color-fg-muted)]">{label}</span>
    </span>
  )
}

/** 줄 한 줄 + 그 다리들. 다리가 하나면 **안 펼친다** — 합계와 같은 수를 한 번 더
 *  적는 꼴이라(엔진의 `legParts` 가 쓰던 그 규칙). */
function LineRows({ ln, split, withDd }: { ln: BtLine; split: boolean; withDd: boolean }) {
  const legs = ln.legs.length > 1 ? ln.legs : []
  return (
    <>
      <Row r={ln} split={split} withDd={withDd} name={ln.id} />
      {legs.map((lg) => (
        <Row key={lg.id} r={lg} split={split} withDd={withDd} name={`  ${lg.name}`} muted />
      ))}
    </>
  )
}

function Row({
  r,
  split,
  withDd,
  name,
  muted = false,
}: {
  r: BtLineLeg & { dd_contribution?: number | null }
  split: boolean
  withDd: boolean
  name: string
  muted?: boolean
}) {
  const cls = muted ? 'text-[var(--color-fg-muted)]' : ''
  return (
    <tr>
      <td className={cls}>{name}</td>
      <td className="sr-num">
        <Chg v={manwon(r.carry)} />
      </td>
      <td className="sr-num">
        <Chg v={manwon(r.rolldown)} />
      </td>
      {split ? (
        <>
          <td className="sr-num">
            <Chg v={manwon(r.rate_parallel)} />
          </td>
          <td className="sr-num">
            <Chg v={manwon(r.rate_slope)} />
          </td>
        </>
      ) : (
        <td className="sr-num">
          <Chg v={manwon(r.rate)} />
        </td>
      )}
      <td className="sr-num">
        <Chg v={manwon(r.residual)} />
      </td>
      <td className="sr-num">
        <Chg v={manwon(r.total)} />
      </td>
      {withDd ? (
        <td className="sr-num">
          <Chg v={manwon(r.dd_contribution ?? null)} />
        </td>
      ) : null}
    </tr>
  )
}
