'use client'

import {useCallback, useMemo, useState} from 'react'
import {Button} from '@astryxdesign/core/Button'
import {ToggleButton} from '@astryxdesign/core/ToggleButton'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Panel} from '@/src/ui/shell/Panel'
import {MISSING, signed} from '@/lib/format'
import {
  type BacktestResult,
  type MarketData,
  avgGrossDv01Won,
  backtestWaterfallParts,
  collapseLegs,
  componentPaths,
  curveRows,
  drawdownWindowPath,
  engineDv01ById,
  pnlParts,
  rateTotal,
  reconBlock,
  reconCoverage,
  reconDates,
  reconDayRows,
  reconWindowSummary,
  thetaTotal,
  totalPath,
  waterfallBars,
} from '@/lib/scenariopnl'
import {FUNDING_DEFAULT} from '@/lib/booktest'
import {
  type EntryDefaults,
  type ScenarioRow,
  decodeBook,
  encodeBook,
  entryFor,
  newRow,
  runnableForBacktest,
} from '@/lib/scenariobook'
import {SeriesChart} from '@/src/ui/chart/SeriesChart'
import {Wizard, type WizardStep} from '@/src/ui/shell/Wizard'
import {BookPanel, type Instrument, type SizeBasis} from '../_book/BookPanel'
import {PnlTable} from '../_book/PnlTable'
import {CurveTable, ReconTable} from '../_book/ReconTable'
import {PanelTabs} from '../_book/Tabs'
import {Waterfall} from '../_book/Waterfall'
import {DdTable, type DdRow, KeyTable, type KeyRow} from './_Tables'

/* Scenario › 백테스트 — **「이 북을 그때 들었으면 얼마였나」**.
 *
 * 시뮬과 **반대 방향**이다: 시뮬은 앞으로(가정한 경로), 백테스트는 뒤로(실측 경로).
 * 북 어휘가 같아 **북 부품을 공유한다**(`../_book/BookPanel`).
 *
 * ── 부르는 것 ──────────────────────────────────────────────────────────────
 *   GET /api/v2/backtest?positions=id,방향,명목원,진입일[,청산일];…
 *   GET /api/v2/market-data/{진입일}  · {청산일}   커브 두 장 (손 검산의 첫 입력)
 *   GET /api/v2/series/{상품id}                   종목 추이
 *
 * ── 규율 ──────────────────────────────────────────────────────────────────
 * · **화면은 셈하지 않는다** — 돈은 전부 엔진이 낸다. 여기서 더하는 것은 워터폴의
 *   누적 경계와 테너별 합뿐이고, 둘 다 `lib/scenariopnl` 한 자리에 가둬 뒀다.
 * · **돈은 `positions[]` 에서 읽는다** — `lines[]` 는 조달을 캐리에 접고 `null` 을
 *   0 으로 바꾼다(그 블록에서 가져오는 것은 평행·기울기·낙폭 기여 셋뿐이다).
 * · 못 닿으면 **0 이 아니라 모름**.
 *
 * ── 걸음 넷 ────────────────────────────────────────────────────────────────
 * [OWNER 2026-11-17] 「좌측에 **넘버링해서 내려오는** 스타일」. 2026-11-23 감사가
 * 「분해」 한 걸음에 열을 더 세우라 했고, 1440 에서 그 표가 이미 잘리고 있었다 ⇒
 * **대사·커브를 네 번째 걸음으로 뗀다**(걸음을 쪼개는 것이 가로로 미는 것보다 낫다).
 */
const manwon = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v) ? null : v / 10_000

/** 오른쪽 곁칸의 폭 — 결과·낙폭이 서는 자리. */
const SIDE_W = 420

const STEPS: readonly WizardStep[] = [
  {label: '북', description: '줄·방향·명목과 진입·청산일을 친다.', asks: '무엇을 그때 들고 있었나'},
  {label: '결과', description: '누적 손익과 낙폭을 그림으로 본다.', asks: '그래서 얼마였나'},
  {label: '분해', description: '줄·다리별로 어디서 났는지 뜯어본다.', asks: '그 수가 어디서 왔나'},
  {label: '대사', description: '테너별 KRD·Δ금리로 손익을 손으로 구해 본다.', asks: '손으로 맞춰지나'},
]

type SeriesPoint = {t: string; v: number | null}

export function Book({
  instruments,
  asof,
  defaultEntry,
  catalogError,
  meta,
}: {
  instruments: Instrument[]
  asof: string
  defaultEntry: EntryDefaults
  catalogError: string | null
  meta?: React.ReactNode
}) {
  const [rows, setRows] = useState<ScenarioRow[]>(() => {
    /*  ★ **주소로 북을 연다** — `?book=<전선 글자>`. v2 가 북을 질의 문자열로 둔
        까닭(「붙여넣어 보낼 수 있다」)을 화면에서도 쓴다. 재현·스크린샷·동료에게
        보내기가 이 한 줄로 해결된다. 못 읽으면 아래 기본 북이 선다. */
    if (typeof window !== 'undefined') {
      const wire = new URLSearchParams(window.location.search).get('book')
      if (wire) {
        const got = decodeBook(wire)
        if (got.length > 0) return got
      }
    }
    const first = instruments.find((i) => i.kind && i.kind !== 'forward')
    /*  ★★★ **열쇠는 `newRow` 만 짓는다 — 손으로 `key: 1` 을 적지 않는다** [B1 · 2026-12-01].
     *  ⛔ 여기 적혀 있던 `key: 1` 이 **「줄이 서로 안 독립이다」의 뿌리**였다:
     *    `newRow` 의 `seq` 는 0 에서 시작하므로 **첫 「+ 줄 더하기」가 돌려주는 열쇠도 1**
     *    이다. 그러면 두 줄이 **같은 열쇠**를 갖고, `BookPanel::patch` 가
     *    `rows.map(r => r.key === key ? …)` 로 고치므로 **한 줄을 고치면 둘 다 바뀌고**
     *    「삭제」는 **둘을 함께 지운다**. 오너가 본 「상품이 복제된다 · 따로 못 고른다」가
     *    정확히 이것이다. 자는 `apps/web/guards/risk-book-rows.test.ts` 다. */
    return first ? [newRow(first.id, entryFor(first.kind ?? 'outright', defaultEntry))] : []
  })
  /*  크기 기준(명목 ↔ DV01)은 **줄의 값이 아니라 화면의 상태**다 [B3] — 그래서 줄
      모양이 아니라 여기 산다. 걸음을 옮겨도 안 잃는다(북 패널은 걸음 0 에서만 선다). */
  const [basis, setBasis] = useState<Record<number, SizeBasis>>({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [res, setRes] = useState<BacktestResult | null>(null)
  const [step, setStep] = useState(0)
  const [resultView, setResultView] = useState<'pnl' | 'level'>('pnl')
  const [reconView, setReconView] = useState<'recon' | 'curve'>('recon')
  /** 다리를 펴나 — 기본은 **접힘**이다(열두 줄 북이 23줄이 되어 안 든다). */
  const [showLegs, setShowLegs] = useState(false)
  const [reconRange, setReconRange] = useState<{from: string | null; to: string | null}>(
    {from: null, to: null},
  )
  const [off, setOff] = useState<Set<string>>(() => new Set())
  const [curves, setCurves] = useState<{entry: MarketData | null; exit: MarketData | null} | null>(null)
  const [levels, setLevels] = useState<Record<string, SeriesPoint[]>>({})

  const kindOf = useCallback(
    (id: string) => instruments.find((i) => i.id === id)?.kind ?? 'outright',
    [instruments],
  )
  const ready = useMemo(() => runnableForBacktest(rows, kindOf), [rows, kindOf])

  const run = useCallback(async () => {
    setBusy(true)
    setErr(null)
    setRes(null)
    setCurves(null)
    setLevels({})
    setReconRange({from: null, to: null})
    try {
      if (ready.length === 0) throw new Error('돌릴 줄이 없어요 - 상품·진입일·명목을 채워 주세요.')
      const q = new URLSearchParams({
        positions: encodeBook(ready),
        basis: FUNDING_DEFAULT.basis,
        spreadBp: String(FUNDING_DEFAULT.spreadBp),
      })
      const r = await fetch(`/api/v2/backtest?${q}`, {cache: 'no-store'})
      const out = (await r.json()) as BacktestResult & {detail?: string}
      if (r.status === 404) throw new Error('백테스트 길이 없어요 - 엔진이 떠 있나요?')
      if (!r.ok) throw new Error(out?.detail ?? `엔진이 거절했어요 (${r.status})`)
      setRes(out)
      setStep(1)
      /*  ★ 커브 두 장은 **손 검산의 첫 입력**이다 — 없으면 연금계수도 DV01 도 못 짚는다.
          실패해도 백테스트는 이미 섰으므로 조용히 `null` 로 둔다(그 패널만 비운다). */
      void Promise.all(
        [out.from, out.to].map((d) =>
          fetch(`/api/v2/market-data/${d}`, {cache: 'no-store'})
            .then((x) => (x.ok ? (x.json() as Promise<MarketData>) : null))
            .catch(() => null),
        ),
      ).then(([entry, exit]) => setCurves({entry: entry ?? null, exit: exit ?? null}))
      /*  종목 추이 — 상품마다 한 번. v2 `LinkedCharts` 위 칸의 그 그림이다. */
      const ids = [...new Set(out.positions.map((p) => p.id))]
      void Promise.all(
        ids.map((id) =>
          fetch(`/api/v2/series/${encodeURIComponent(id)}`, {cache: 'no-store'})
            .then((x) => (x.ok ? (x.json() as Promise<{points?: SeriesPoint[]}>) : null))
            .then((j) => [id, j?.points ?? []] as const)
            .catch(() => [id, [] as SeriesPoint[]] as const),
        ),
      ).then((pairs) => setLevels(Object.fromEntries(pairs)))
    } catch (e) {
      /*  ★ 오류는 **누른 자리에 선다** — 걸음을 옮겨 적어 두고 사람이 찾아가게 하지
          않는다(2026-11-23 감사). 걸음 표시줄의 빨강도 «지금 걸음»에 붙는다. */
      setErr(e instanceof Error ? e.message : '원천에 닿지 못했어요.')
    } finally {
      setBusy(false)
    }
  }, [ready])

  const comps = useMemo(() => (res ? componentPaths(res) : null), [res])
  const booked = useMemo(() => engineDv01ById(res), [res])
  const parts = useMemo(() => (res ? pnlParts(res) : []), [res])
  const cover = useMemo(() => reconCoverage(res), [res])
  const block = useMemo(() => reconBlock(res), [res])
  /*  대사표는 **하루가 세 줄**이다(v2 꼴) — 줄은 서버 값 그대로이고 창 합계는
      **더해지는 수만** 싣는다(`lib/scenariopnl::reconDayRows` 머리). */
  const rDays = useMemo(() => reconDayRows(block, reconRange), [block, reconRange])
  const rSum = useMemo(() => reconWindowSummary(block, reconRange), [block, reconRange])
  const cRows = useMemo(
    () => (curves ? curveRows(curves.entry, curves.exit) : []),
    [curves],
  )
  const wf = useMemo(() => (res ? waterfallBars(backtestWaterfallParts(res)) : null), [res])

  /** 누적 손익 그림의 계열 — 범례 칩이 켜고 끈다(계열을 **거르는** 것이 전부다). */
  const pnl = useMemo(() => {
    if (!res) return null
    const t = totalPath(res)
    const win = drawdownWindowPath(res)
    const man = (xs: {v: number | null}[]) => xs.map((p) => (p.v == null ? null : p.v / 10_000))
    const all = [
      {id: 'total', label: '합계', values: man(t)},
      ...(comps
        ? [
            {id: 'rate', label: '금리 이동', values: man(comps.rate)},
            {id: 'theta', label: '캐리+롤다운', values: man(comps.theta)},
          ]
        : []),
      ...(win ? [{id: 'ddwin', label: '최대 낙폭 구간', values: man(win)}] : []),
    ]
    return {dates: t.map((p) => p.t), all, series: all.filter((s) => !off.has(s.id))}
  }, [res, comps, off])

  /** 종목 추이 — 북 구간으로 자른다. 여러 줄이면 계열이 여럿이다. */
  const level = useMemo(() => {
    if (!res) return null
    const ids = [...new Set(res.positions.map((p) => p.id))]
    const inWin = (p: SeriesPoint) => p.t >= res.from && p.t <= res.to
    const dates = [
      ...new Set(ids.flatMap((id) => (levels[id] ?? []).filter(inWin).map((p) => p.t))),
    ].sort()
    if (dates.length === 0) return null
    return {
      dates,
      series: ids.map((id) => {
        const at = new Map((levels[id] ?? []).filter(inWin).map((p) => [p.t, p.v]))
        return {id, label: id, values: dates.map((d) => at.get(d) ?? null)}
      }),
    }
  }, [res, levels])

  const ddRows: DdRow[] = useMemo(
    () =>
      res?.drawdown_periods.map((p) => ({
        id: `${p.peak_date}-${p.trough_date}`,
        peak: p.peak_date ?? '',
        trough: p.trough_date ?? '',
        recovery: p.recovery_date ?? null,
        depth: manwon(p.depth),
        days: p.length_days,
      })) ?? [],
    [res],
  )

  /*  ── 성과를 **수로** [B5] ──────────────────────────────────────────────────
   *
   *  ★★★ **모든 수가 엔진에서 온다.** 여기서 하는 것은 엔진이 준 **두 수의 비**와
   *    날짜 빼기뿐이고, 그 둘은 엔진이 안 주는 칸이다(응답에 수익률 칸이 **없다** —
   *    실측 2026-12-01). 기준은 말풍선에 글자로 선다.
   *
   *  ⚠ **총 명목은 `positions[].notional` 의 «절댓값» 합이다.** 부호를 살리면 커브
   *    줄에서 다리가 서로 지워져 분모가 0 에 가까워지고 수익률이 폭발한다.
   *  ⚠ 단위 대사(두 갈래 · §3): 화면이 보내는 것은 `억 × 1e8` 원이고, 엔진이 돌려주는
   *    `notional` 이 **100억 → 1.0e10** 이다(실측 `CB:KTB:3Y` 100억). 둘이 같다 ⇒ 원이다. */
  const perf = useMemo(() => {
    if (!res) return null
    const grossWon = res.positions.reduce((s, p) => s + Math.abs(p.notional || 0), 0)
    const days =
      (Date.parse(`${res.to}T00:00:00Z`) - Date.parse(`${res.from}T00:00:00Z`)) / 86_400_000
    const pctOf = (won: number | null | undefined) =>
      won == null || !Number.isFinite(won) || !(grossWon > 0) ? null : (won / grossWon) * 100
    const ret = pctOf(res.pnl)
    return {
      grossWon,
      days: Number.isFinite(days) && days > 0 ? Math.round(days) : null,
      ret,
      /*  **단리 연율** — 기간수익률 × 365/일수. 복리로 불리면 없는 재투자를 가정한다. */
      annual: ret == null || !days || days <= 0 ? null : ret * (365 / days),
      ddPct: pctOf(res.max_drawdown),
      thetaPct: pctOf(thetaTotal(res)),
      ratePct: pctOf(rateTotal(res)),
    }
  }, [res])

  /** 수익률의 기준 — **말풍선에 그대로 선다**(B5 「기준을 말풍선에」). */
  const base = perf
    ? `기준: 손익 ÷ 총 명목 ${signed(perf.grossWon / 1e8, 0)}억원 (엔진 positions[].notional 절댓값 합) · 엔진에 수익률 칸이 없어 이 비를 쓴다`
    : ''

  const keyRows: KeyRow[] = useMemo(() => {
    if (!res || !perf) return []
    const money = (
      id: string,
      name: string,
      won: number | null,
      pct: number | null,
      tip: string,
    ): KeyRow => ({
      id,
      name,
      v: manwon(won),
      text: manwon(won) == null ? MISSING : signed(manwon(won), 0),
      pct,
      good: 'up',
      tip,
    })
    return [
      {
        id: 'window',
        name: '기간',
        v: null,
        text: `${res.from} ~ ${res.to}`,
        good: 'none',
        tip: `엔진이 실제로 걸은 구간 · ${perf.days ?? MISSING}일${res.complete ? '' : ' · 불완전(엔진이 끝까지 못 걸었다)'}`,
      },
      money('pnl', '총 손익', res.pnl, perf.ret, `엔진 pnl · %는 기간 수익률 · ${base}`),
      {
        id: 'annual',
        name: '수익률 (연율)',
        v: perf.annual,
        text: perf.annual == null ? MISSING : `${signed(perf.annual, 2)}%`,
        good: 'up',
        /*  이 줄의 **수준 자체가 %** 라 둘째 줄(%의 %)을 안 세운다 ⇒ 색은 절대가 받는다. */
        tip: `기간 수익률 ${perf.ret == null ? MISSING : `${signed(perf.ret, 2)}%`} × 365/${perf.days ?? MISSING}일 · 단리 (복리로 불리면 없는 재투자를 가정한다) · ${base}`,
      },
      money(
        'dd',
        '최대 낙폭',
        res.max_drawdown,
        perf.ddPct,
        `엔진 max_drawdown · ${res.max_drawdown_from ?? MISSING} ~ ${res.max_drawdown_to ?? MISSING} · 고점 대비 · ${base}`,
      ),
      money(
        'theta',
        '캐리+롤다운+조달',
        thetaTotal(res),
        perf.thetaPct,
        `엔진 positions[] 의 carry + rolldown + pullToPar + funding + startup · ${base}`,
      ),
      money('rate', '금리 이동', rateTotal(res), perf.ratePct, `엔진 positions[].valuation · ${base}`),
      {
        id: 'dv01',
        name: '평균 DV01 (만원/bp)',
        v: manwon(avgGrossDv01Won(res)),
        text:
          manwon(avgGrossDv01Won(res)) == null
            ? MISSING
            : signed(manwon(avgGrossDv01Won(res)), 0),
        /*  수준이고 좋/나쁨이 없다 ⇒ **색 없음**(`OWNER_RULES` §2.1 의 `good:'none'`). */
        good: 'none',
        tip: '엔진이 체결한 다리 DV01 의 줄별 평균 · 북 표의 \'DV01\'과 같은 원천이다 · 수준이라 색이 없다',
      },
    ]
  }, [res, perf, base])

  /** 모든 대사 패널이 머리에 이고 다니는 한 줄 — 대사 구간이 북의 몇 %인가(1e). */
  const coverLine = cover
    ? `대사 구간 ${cover.covered}/${cover.total}일 · ${cover.from} ~ ${cover.to}` +
      (cover.full
        ? ''
        : ` · 구간 밖 ${signed(manwon(cover.outsideValuation), 0)}만원의 평가가 이 표에 없다`) +
      (reconRange.from || reconRange.to
        ? ` · 고른 구간 ${reconRange.from ?? cover.from} ~ ${reconRange.to ?? cover.to}`
        : '')
    : null

  const runButton = (
    <Button
      label={busy ? '엔진 실행 중…' : '실행'}
      /*  ★ **크기로도 이긴다.** 「다음」의 variant 는 공용 마법사(`src/ui/shell/Wizard.tsx`)
          가 쥐고 있고 옆 레인(`cal/event`)도 그 부품을 쓰므로 이 레인이 못 고친다 —
          그 틀은 제 머리에 「「다음」이 아니라 「돌린다」가 본 동작이다」라고 이미 적어 뒀다.
          여기서 할 수 있는 것은 본 동작을 **더 크게** 세우는 것이다. */
      size="lg"
      /*  ★ **주된 일이 주된 단추다** — 옛 판은 「돌린다」가 secondary 이고 걸음을 넘기는
          「다음」이 primary 였다(2026-11-23 감사). 위계를 뒤집어 둔다. */
      variant="primary"
      isDisabled={busy || ready.length === 0}
      onClick={run}
    />
  )

  return (
    <Wizard
      label="백테스트 진행"
      steps={STEPS.map((s, i) => ({...s, error: i === step ? err : null}))}
      step={step}
      onStep={setStep}
      meta={meta}
      actions={runButton}
    >
      {step === 0 ? (
        <BookPanel
          mode="backtest"
          instruments={instruments}
          rows={rows}
          setRows={setRows}
          basis={basis}
          setBasis={setBasis}
          asof={asof}
          defaultEntry={defaultEntry}
          catalogError={catalogError}
          runnableCount={ready.length}
          runError={err}
          booked={booked}
          note="청산일을 비우면 끝까지 들고 간다 · 포워드는 엔진이 안 받아 고르개에 없다 · 채권은 매수만 · 저장 없음 · 총 DV01 은 실행 전에는 기준일 커브 추정이고 실행 뒤 엔진이 체결한 수로 바뀐다"
        />
      ) : step === 1 ? (
        <HStack gap={3} height="100%" vAlign="stretch">
          <StackItem size="fill">
            <Panel
              title={resultView === 'pnl' ? 'Cumulative P&L (만원)' : 'Position path'}
              source={
                res
                  ? resultView === 'pnl'
                    ? comps
                      ? `${res.points.length}점 · 성분은 엔진이 누적한 일별 대사`
                      : `${res.points.length}점 · 성분 경로는 대사 창이 짧아 안 그린다`
                    : `${res.from} ~ ${res.to} · 호가값`
                  : ''
              }
              info="선 위에 커서를 올리면 그날의 값이 색 점과 함께 한 상자에 표시된다 · '최대 낙폭 구간' 계열은 엔진이 짚은 고점~저점 구간만 덧그린 것이다"
              actions={
                <PanelTabs
                  views={[
                    {id: 'pnl' as const, label: '손익'},
                    {id: 'level' as const, label: '종목 추이'},
                  ]}
                  current={resultView}
                  onPick={setResultView}
                />
              }
              fill
            >
              {err ? (
                <Text type="supporting" color="secondary">
                  {err}
                </Text>
              ) : resultView === 'pnl' && pnl && pnl.dates.length > 0 ? (
                <VStack gap={2} height="100%">
                  <HStack gap={1} wrap="wrap">
                    {pnl.all.map((s) => (
                      <ToggleButton
                        key={s.id}
                        label={s.label}
                        size="sm"

                        isPressed={!off.has(s.id)}
                        onClick={() =>
                          setOff((m) => {
                            const n = new Set(m)
                            if (n.has(s.id)) n.delete(s.id)
                            else n.add(s.id)
                            return n
                          })
                        }
                      />
                    ))}
                  </HStack>
                  <StackItem size="fill">
                    <SeriesChart
                      dates={pnl.dates}
                      series={pnl.series}
                      digits={0}
                      height="fill"
                      label={`시계열 ${pnl.series.length}계열 · ${pnl.dates[0] ?? '-'} ~ ${
                        pnl.dates.at(-1) ?? '-'
                      } · 누적 손익 만원`}
                    />
                  </StackItem>
                </VStack>
              ) : resultView === 'level' && level ? (
                <SeriesChart
                  dates={level.dates}
                  series={level.series}
                  digits={3}
                  height="fill"
                  label={`시계열 ${level.series.length}계열 · ${level.dates[0] ?? '-'} ~ ${
                    level.dates.at(-1) ?? '-'
                  } · 호가값`}
                />
              ) : (
                <Text type="supporting" color="secondary">
                  {res ? '아직 없음' : '북을 적고 \'실행\'을 누르면 엔진이 그 구간을 다시 걸어 본다.'}
                </Text>
              )}
            </Panel>
          </StackItem>

          <StackItem>
            <VStack gap={3} width={SIDE_W} height="100%">
              <StackItem>
                {/*  ★★★ **「결과」는 두 열 표다** [B6] — 큰 머리 수를 세우지 않는다
                    (`OWNER_RULES` §1 「뜻 없는 큰 머리 수 금지」). 단위는 줄 이름과
                    말풍선이 든다. */}
                <Panel
                  title="성과"
                  source={res ? `만원 · ${res.complete ? '완전' : '불완전'}` : '안 돌림 · 만원'}
                  info="수는 전부 엔진이 낸다. 화면이 하는 것은 엔진 두 수의 비(수익률·낙폭%)와 날짜 빼기뿐이고, 그 기준은 줄마다 툴팁에 적혀 있다."
                  status={err ? 'empty' : undefined}
                >
                  {err ? (
                    <Text type="supporting" color="secondary">
                      {err}
                    </Text>
                  ) : !res ? (
                    <Text type="supporting" color="secondary">
                      아직 없음
                    </Text>
                  ) : (
                    <KeyTable rows={keyRows} />
                  )}
                </Panel>
              </StackItem>

              {/*  ⛔ **낙폭 «그림» 패널을 지웠다** [OWNER 2026-12-01 10:28 B5 「낙폭 그림
                  패널을 지운다 → 수로 적는다」]. 최대 낙폭의 **금액과 %**, 그 구간의
                  날짜는 위 「성과」 표가 수로 적는다.
                  ★ **구간 표는 남긴다** — 그것은 같은 자료가 아니다: 위 표는 «가장 깊은
                    한 번»이고, 이 표는 **낙폭이 난 모든 구간**과 회복 여부다(MECE). */}
              {/*  ★ **줄이 있을 때만 남는 높이를 가져간다** [실측 2026-12-01 · 맞춤 자].
                  엔진이 문턱보다 깊은 구간을 **하나도 안 줄 때**(기본 북이 그렇다) `fill`
                  이면 패널이 몸통 207px 를 쥐고 **146px 을 비워 둔다** — 오너 규칙
                  「빈 자리를 낭비하지 않는다」(`OWNER_RULES` §1)에 걸린다. 옛 판은 이
                  자리가 **낙폭 그림**이라 늘 찼는데, B5 로 그림을 걷으면서 빈 상태가 생겼다.
                  ⇒ 줄이 있으면 fill(그때는 표가 그 높이를 쓴다) · 없으면 내용만큼. */}
              <StackItem size={ddRows.length > 0 ? 'fill' : undefined}>
                <Panel
                  title="낙폭 구간"
                  source={
                    res
                      ? `깊이 ${signed((res.min_depth_krw ?? 0) / 10_000, 0)}만원 이하만 · ${ddRows.length}구간 · 만원`
                      : ''
                  }
                  info="엔진이 짚은 고점~저점~회복 구간. 회복 안 한 구간은 '미회복'이고 오늘 날짜를 적어 회복했다고 말하지 않는다. 깊이의 %는 총 명목 대비다."
                  fill={ddRows.length > 0}
                >
                  {!res ? (
                    <Text type="supporting" color="secondary">
                      아직 없음
                    </Text>
                  ) : ddRows.length === 0 ? (
                    <Text type="supporting" color="secondary">
                      문턱보다 깊은 구간 없음
                    </Text>
                  ) : (
                    <DdTable rows={ddRows} grossManwon={perf ? perf.grossWon / 10_000 : null} />
                  )}
                </Panel>
              </StackItem>
            </VStack>
          </StackItem>
        </HStack>
      ) : step === 2 ? (
        <VStack gap={3} height="100%">
          <StackItem>
            <Panel
              title="P&L by row (만원)"
              source={
                res
                  ? `${res.positions.length}줄 · ${
                      showLegs ? '다리까지' : '다리 접힘'
                    } · positions[] 원본`
                  : ''
              }
              info="캐리 + 조달 + 롤다운 + 풀투파 + 금리 이동 + 개시 = 합계 · 평행+기울기 = 금리 이동 · 개시는 거래일에서 발효일까지 한 밤 · n/a 는 그 성분이 없다는 뜻이다(선물엔 캐리가 없다)"
              /*  ⛔ **탭으로 가르지 않는다 — 2026-11-24 에 갈랐다가 되돌렸다.** 가르니
                  「표」 탭이 한 줄 북에서 **446px** 비었다(워터폴이 그 자리를 채우고
                  있었다). 쌓아 두면 표는 내용만큼, 워터폴이 남는 높이를 먹는다 —
                  열두 줄 북에서도 다리를 접으면 1920×911 에 든다(아래 「다리」 단추). */
              actions={
                <ToggleButton
                  label="다리"
                  size="sm"
                  isPressed={showLegs}
                  onClick={() => setShowLegs((v) => !v)}
                />
              }
            >
              {res ? (
                <PnlTable
                  rows={showLegs ? parts : collapseLegs(parts)}
                  withDd={parts.some((r) => r.dd != null)}
                />
              ) : (
                <Text type="supporting" color="secondary">
                  아직 없음
                </Text>
              )}
            </Panel>
          </StackItem>
          {wf && wf.bars.length > 1 ? (
            <StackItem size="fill">
              <Panel
                title="Component waterfall (만원)"
                source={`막대가 왼쪽부터 쌓여 토탈 ${signed(manwon(wf.total), 0)} 에서 끝난다`}
                info="부호가 섞여도 막대는 누적 위에서 뜬다 - 쌓기(stack)가 아니라 누적 경계를 직접 센다."
                fill
              >
                <Waterfall bars={wf.bars} />
              </Panel>
            </StackItem>
          ) : null}
        </VStack>

      ) : (
        <Panel
          /*  ★ 자가 집는 손잡이 — 「세로 스크롤은 **대사표에서만**」[OWNER 2026-11-24]
              이라는 규칙을 이름이 아니라 id 로 센다(`tools/check_scenario_fit.py`). */
          id="scenario.recon"
          /*  ★★★ **단위를 제목과 출처 줄에서 걷었다** [S3 · 2026-11-30]. 「만원」은
              `ReconTable` 의 돈 열 셋이 제 머리에 들고, 「par %」는 커브 표의 진입·
              청산 열이 이미 `(%)` 를 머리에 들고 있다(`ReconTable.tsx:320·331`) —
              즉 **출처 줄의 그 글자는 두 번째 사본**이었고, 두 자리에 적힌 수는
              한 자리가 반드시 낡는다. 출처 줄은 **기준일만** 든다. */
          title={reconView === 'recon' ? 'Reconciliation by tenor' : 'Curve, entry and exit'}
          source={reconView === 'recon' ? (coverLine ?? '안 돌림') : `${res?.from ?? '-'} ~ ${res?.to ?? '-'}`}
          info={
            reconView === 'recon'
              ? '한 테너의 손익 = -KRD x Δ금리. 엔진이 셋을 다 주므로 트레이더가 줄마다 손으로 맞춰 볼 수 있다. Σ추정과 엔진 평가의 차가 잔차(볼록성·선형화 오차)다.'
              : '연금계수와 DV01 을 손으로 짚으려면 이 두 커브가 있어야 한다. Δ 는 청산 빼기 진입이고 금리가 오르면 빨강이다.'
          }
          actions={
            <PanelTabs
              views={[
                {id: 'recon' as const, label: '대사'},
                {id: 'curve' as const, label: '커브'},
              ]}
              current={reconView}
              onPick={setReconView}
            />
          }
          fill
        >
          {!res ? (
            <Text type="supporting" color="secondary">
              아직 없음
            </Text>
          ) : reconView === 'recon' ? (
            rDays.length === 0 ? (
              <Text type="supporting" color="secondary">
                대사표가 비어 있어요 - 이 북에는 스왑 줄이 없습니다.
              </Text>
            ) : (
              <ReconTable
                rows={rDays}
                tenors={block?.tenors ?? []}
                summary={rSum}
                dates={reconDates(block)}
                range={reconRange}
                onRange={setReconRange}
              />
            )
          ) : cRows.length === 0 ? (
            <Text type="supporting" color="secondary">
              커브를 못 받았어요 - 엔진이 떠 있나요?
            </Text>
          ) : (
            <CurveTable rows={cRows} entryDate={res.from} exitDate={res.to} />
          )}
        </Panel>
      )}
    </Wizard>
  )
}

/*  ⛔ **`Kpi` 를 지웠다** [B6 · 2026-12-01] — 「결과」가 두 열 표가 되면서 쓰는 자리가
    없어졌다. 그 부품이 `Heading level={3}` 안에 두 줄짜리 `ChgCell` 을 넣어 이름이
    수 밑으로 내려가고 빈 % 줄이 하이픈으로 서던 바로 그 자리다(`_Tables.tsx::KeyTable`
    머리에 어긋남의 해부가 있다). 「뜻 없는 큰 머리 수 금지」(`OWNER_RULES` §1)도 같은 쪽이다. */
