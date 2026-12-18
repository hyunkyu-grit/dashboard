'use client'

import {useCallback, useMemo, useState} from 'react'
import {Button} from '@astryxdesign/core/Button'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {NumberInput} from '@astryxdesign/core/NumberInput'
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl'
import {Selector} from '@astryxdesign/core/Selector'
import {Text} from '@astryxdesign/core/Text'
import {Panel} from '@/src/ui/shell/Panel'
import {signed} from '@/lib/format'
import {
  ANCHOR_TENORS,
  type AnchorTenor,
  type CaseId,
  DEFAULT_SCENARIO,
  SIM_CASES,
  type Scenario,
  type ScenarioCase,
  WAYPOINT_STEP_BP,
  newEvent,
  preRunErrors,
  pruneWaypoints,
  shownWaypointBp,
  waypointGrid,
} from '@/lib/simscenario'
import {type EngineLeg, buildSimulateBody} from '@/lib/simbody'
import {
  type SimResult,
  caseTotals,
  casePartRows,
  casePaths,
  collapsedIds,
  shockCurvePreview,
  shockPathPreview,
  shortEndFrozen,
  simComponentPaths,
  simLegRows,
  reconDayRows,
  reconWindowSummary,
  simReconBlock,
  simWaterfallParts,
  waterfallBars,
} from '@/lib/scenariopnl'
import {EOK, SIM_KINDS, type ScenarioRow, newRow, runnableForSim} from '@/lib/scenariobook'
import {Wizard, type WizardStep} from '@/src/ui/shell/Wizard'
import {BookPanel, type Instrument, type SizeBasis} from '../_book/BookPanel'
import {SeriesChart} from '@/src/ui/chart/SeriesChart'
import {PnlTable} from '../_book/PnlTable'
import {ReconTable} from '../_book/ReconTable'
import {PanelTabs} from '../_book/Tabs'
import {Waterfall} from '../_book/Waterfall'
import {FootballField, type FieldRow} from '../_book/FootballField'
import {ByCaseTable, type ByCaseRow} from './_ByCase'
import {CaseTable, type CaseRow} from './_Tables'

/* Scenario › 시뮬레이션 — **「이 북을 이 금리 경로에 두면 얼마를 벌거나 잃나」**.
 *
 * [OWNER 2026-11-09] 「시뮬레이션 포지션은 화면에서 손으로 입력」 · **저장 없음**.
 *
 * ── 부르는 셋 ────────────────────────────────────────────────────────────────
 *   GET  /api/v2/instruments          상품 카탈로그(서버에서 한 번)
 *   POST /api/v2/instruments/expand   상품 → 엔진이 값 매길 **다리들**(DV01 중립)
 *   POST /api/v2/simulate             영업일별 풀재평가 — **켠 케이스마다 한 번**
 *
 * ── 규율 ──────────────────────────────────────────────────────────────────────
 * · **화면은 셈하지 않는다** — 손익·성분·줄별 분해는 전부 엔진이 낸다.
 * · **요청 몸통의 산술도 우리 것이 아니다** — `lib/simbody` + `lib/simscenario` 가
 *   v2 를 글자 그대로 옮긴 것이고, 고칠 일이 생기면 **저쪽을 먼저** 고친다.
 * · 못 닿으면 **0 이 아니라 모름**.
 *
 * ── 걸음 넷 — `form-wizard-vertical` ───────────────────────────────────────
 * [OWNER 2026-11-17] 「좌측에 **넘버링해서 내려오는** 스타일」. 걸음을 가르니 편집
 * 손잡이 여덟이 다 보인다 — 앞 판은 둘만 보이고 나머지가 상자 스크롤 뒤였다.
 * ★ 「돌린다」는 바닥에 늘 있고, 되면 **결과 걸음으로 저절로** 옮겨 간다.
 */
const manwon = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v) ? null : v / 10_000

/** 시나리오 고르개가 서는 곁칸의 폭 — 편집 손잡이가 두 줄씩 흐를 만큼. */
const SIDE_W = 468

/** 걸음 넷 — 치고 · 고르고 · 보고 · 뜯어본다. */
const STEPS: readonly WizardStep[] = [
  {
    label: '북',
    description: '줄·방향·명목과 헤지 후보를 친다.',
    asks: '무엇을 들고 갈 것인가',
  },
  {
    label: '시나리오',
    description: '케이스 넷을 켜고 기간·앵커·경로를 맞춘다.',
    asks: '금리가 어디로 간다고 볼 것인가',
  },
  {
    label: '결과',
    description: '켠 케이스를 나란히 놓고 읽는다.',
    asks: '케이스마다 얼마인가',
  },
  {
    label: '상세',
    description: '고른 케이스의 줄별 기여를 뜯어본다.',
    asks: '그 수가 어느 줄에서 왔나',
  },
]

export function Sim({
  instruments,
  baseDate,
  catalogError,
  meta,
}: {
  instruments: Instrument[]
  baseDate: string
  catalogError: string | null
  /** 머리줄(기준일·엔진·단위) — **마법사 머리**가 든다. 화면이 지어서 넘긴다. */
  meta?: React.ReactNode
}) {
  const [rows, setRows] = useState<ScenarioRow[]>(() => {
    const first = instruments.find((i) => i.kind && SIM_KINDS.has(i.kind))
    /*  ★★★ **열쇠는 `newRow` 만 짓는다** [B1 · 2026-12-01] — 백테스트 탭 머리에 까닭이
     *  적혀 있다(손으로 적은 `key: 1` 이 첫 「+ 줄 더하기」와 부딪쳐 두 줄이 한 열쇠를
     *  쓰고 있었다). 시뮬은 진입일을 안 보므로 `newRow` 의 날짜 자리는 빈 글자다. */
    return first ? [{...newRow(first.id, ''), entry: ''}] : []
  })
  const [scenario, setScenario] = useState<Scenario>(DEFAULT_SCENARIO)
  const [active, setActive] = useState<Set<CaseId>>(() => new Set(SIM_CASES.map((c) => c.id)))
  const [editing, setEditing] = useState<CaseId>('base')
  const [selected, setSelected] = useState<CaseId>('base')
  const [resultView, setResultView] = useState<'parts' | 'lines'>('parts')
  const [detailView, setDetailView] = useState<'wf' | 'path' | 'legs' | 'recon'>('wf')
  const [reconDay, setReconDay] = useState<{from: string | null; to: string | null}>(
    {from: null, to: null},
  )
  /*  크기 기준(명목 ↔ DV01) — 줄의 값이 아니라 **화면의 상태**다 [B3].
      백테스트 탭과 같은 자리·같은 까닭(`backtest/_Book.tsx`). */
  const [basis, setBasis] = useState<Record<number, SizeBasis>>({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [runs, setRuns] = useState<Partial<Record<CaseId, SimResult>>>({})
  const [step, setStep] = useState(0)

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
    setScenario({...scenario, cases: {...scenario.cases, [editing]: {...cur, ...next}}})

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
          {
            ...scenario.cases[c.id],
            waypoints: pruneWaypoints(scenario.cases[c.id].waypoints, days),
          },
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

      /* ① 상품 → 다리. 하나라도 빠지면 행렬의 열이 조용히 사라지므로 **전체를 세운다**. */
      const legs: EngineLeg[] = []
      for (const r of ready) {
        const ex = await fetch('/api/v2/instruments/expand', {
          method: 'POST',
          headers: {'content-type': 'application/json'},
          body: JSON.stringify({
            seriesId: r.id,
            direction: r.direction,
            notional: r.eok * EOK,
            baseDate,
          }),
        })
        const body = (await ex.json()) as {detail?: string; legs?: EngineLeg[]}
        if (!ex.ok) throw new Error(body?.detail ?? `${r.id} 를 못 풀었어요 (${ex.status})`)
        const got = body.legs ?? []
        if (got.length === 0) throw new Error(`${r.id} 를 다리로 못 풀었어요.`)
        /* 다리별 금리 덮어쓰기 — **한 곳에서만** 얹는다(v2 `applyRateOverrides`). */
        legs.push(
          ...got.map((l) => {
            const over = r.rateOverrides[String(l.id)]
            return typeof over === 'number' && Number.isFinite(over)
              ? {...l, couponRate: over}
              : l
          }),
        )
      }

      /* ② 켠 케이스를 **나란히** 돌린다. 하나라도 실패하면 전체가 실패다 — 셋만 있는
         행렬은 「비교」라는 이 화면의 목적을 반쪽으로 만든다(v2). */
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
          if (!payload) throw new Error('보낼 내용을 만들지 못했다.')
          const r = await fetch('/api/v2/simulate', {
            method: 'POST',
            headers: {'content-type': 'application/json'},
            body: JSON.stringify(payload),
          })
          const body = (await r.json()) as SimResult & {detail?: string}
          if (!r.ok) throw new Error(body?.detail ?? `엔진이 거절했어요 (${r.status})`)
          return [id, body] as const
        }),
      )
      setRuns(Object.fromEntries(out))
      const first = activeIds[0]
      if (first) setSelected(first)
      /* 돌렸으면 **답이 있는 걸음**으로 옮긴다 — 돌려 놓고 찾아가게 하지 않는다. */
      setStep(2)
    } catch (e) {
      setErr(e instanceof Error ? e.message : '원천에 닿지 못했어요.')
    } finally {
      setBusy(false)
    }
  }, [ready, scenario, baseDate, activeIds])

  const hedgeIds = useMemo(() => new Set(rows.filter((r) => r.hedge).map((r) => r.id)), [rows])
  const cols = useMemo(() => [...new Set(ready.map((r) => r.id))], [ready])
  const collapsed = useMemo(() => collapsedIds(ready), [ready])
  const detail = runs[selected]

  const caseRows: CaseRow[] = SIM_CASES.map((c) => {
    const sc = scenario.cases[c.id]
    return {
      id: c.id,
      label: c.label,
      on: active.has(c.id),
      editing: editing === c.id,
      shockBp: sc.shockBp,
      spread1y: sc.spread1y,
      spread10y: sc.spread10y,
      events: sc.events.length,
    }
  })

  /*  ★ 열은 **케이스**다(넷으로 묶여 있다). 줄은 열둘까지 늘 수 있어 행으로 둔다 —
      그러면 표가 패널보다 넓어지는 일이 원리상 없다(`./_ByCase` 머리). */
  const caseCols = activeIds.map((id) => ({
    id,
    label: SIM_CASES.find((c) => c.id === id)?.label ?? id,
  }))
  const activeRuns = activeIds.map((id) => runs[id] ?? null)

  /** 성분 × 케이스 — v2 `ResultsWindow.tsx:473` 의 그 표. */
  const partRows: ByCaseRow[] = casePartRows(activeRuns).map((r) => ({
    id: r.id,
    name: r.part,
    cells: r.cells.map((v) => manwon(v)),
  }))

  /** 줄 × 케이스 + 합계·헤지·헤지 후. */
  const lineRows: ByCaseRow[] = [
    ...cols.map((cid) => ({
      id: cid,
      name: cid,
      muted: hedgeIds.has(cid),
      cells: activeRuns.map((r) => (r ? manwon(caseTotals(r, hedgeIds).byId.get(cid) ?? null) : null)),
    })),
    {
      id: '__total',
      name: '합계',
      cells: activeRuns.map((r) => (r ? manwon(caseTotals(r, hedgeIds).total) : null)),
    },
    ...(hedgeIds.size > 0
      ? [
          {
            id: '__hedge',
            name: '헤지 후보',
            muted: true,
            cells: activeRuns.map((r) => (r ? manwon(caseTotals(r, hedgeIds).hedge) : null)),
          },
          {
            id: '__exhedge',
            name: '헤지 후',
            cells: activeRuns.map((r) => (r ? manwon(caseTotals(r, hedgeIds).exHedge) : null)),
          },
        ]
      : []),
  ]

  /*  상세 — 워터폴·성분 경로·다리·대사. 네 가지를 한 패널의 **안쪽 탭**으로 둔다:
      1440 본문은 479px 이라 넷을 쌓으면 어느 하나도 안 읽힌다. */
  const wf = useMemo(
    () => (detail ? waterfallBars(simWaterfallParts(detail.totalReturnDecomposition)) : null),
    [detail],
  )
  const paths = useMemo(() => simComponentPaths(detail ?? null), [detail])
  /*  ★ 시나리오 걸음의 채움 그림 **둘** — v2 `sim/CurvePreview.tsx` 의 그 둘이다.
      그리는 값은 **전선에 실릴 몸통 그대로**라, 설계한 것과 돌아간 것이 안 갈린다. */
  const preview = useMemo(() => {
    const body = buildSimulateBody({
      legs: [],
      baseDate,
      simDays: scenario.days,
      shape: scenario.shape,
      scenario,
      caseId: editing,
    })
    /*  ⚠ `buildSimulateBody` 는 다리가 없으면 `null` 을 준다(실행을 막는 그 규칙) —
        미리보기는 북과 무관하므로 **가짜 다리 하나**로 몸통만 짓는다. */
    const b =
      body ??
      buildSimulateBody({
        legs: [{} as EngineLeg],
        baseDate,
        simDays: scenario.days,
        shape: scenario.shape,
        scenario,
        caseId: editing,
      })
    return {curve: shockCurvePreview(b), path: shockPathPreview(b)}
  }, [scenario, baseDate, editing])

  /** 결과 걸음의 채움 그림 — 켠 케이스 넷의 손익 경로. */
  const paths4 = useMemo(
    () => casePaths(activeRuns, caseCols.map((c) => c.label)),
    [activeRuns, caseCols],
  )
  /*  ── 풋볼필드의 재료 [B8] ────────────────────────────────────────────────
   *  ★ **수는 전부 엔진이 낸다**: 최악·최선은 `chartData[].totalPnL` 의 min/max,
   *    만기는 `summary.finalTotal`, 성분은 `totalReturnDecomposition` 이다.
   *    여기서 하는 것은 **고르기와 만원 나누기**뿐이다(화면은 셈하지 않는다).
   *  ★ 금리 경로 요약은 **설계값 그대로** — 전선에 실린 그 수다(`scenario.cases`). */
  const field: FieldRow[] = useMemo(() => {
    const out: FieldRow[] = []
    for (const c of SIM_CASES) {
      const r = runs[c.id]
      if (!r) continue
      const pts = (r.chartData ?? [])
        .map((p) => p.totalPnL)
        .filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
      if (pts.length === 0) continue
      const d = r.totalReturnDecomposition ?? {}
      const sc = scenario.cases[c.id]
      const mtm = (d.swapMtm ?? 0) + (d.bondMtm ?? 0) + (d.futMtm ?? 0)
      const carry = (d.swapCarry ?? 0) + (d.bondCarry ?? 0) + (d.fundingCost ?? 0)
      const roll = (d.swapRolldown ?? 0) + (d.bondRolldown ?? 0)
      out.push({
        id: c.id,
        label: c.label,
        worst: Math.min(...pts) / 10_000,
        best: Math.max(...pts) / 10_000,
        maturity: (r.summary?.finalTotal ?? 0) / 10_000,
        parts: [
          {name: '평가', v: mtm / 10_000},
          {name: '캐리', v: carry / 10_000},
          {name: '롤다운', v: roll / 10_000},
        ],
        path: [
          `${signed(sc.shockBp)}bp`,
          `1Y ${signed(sc.spread1y)}`,
          `10Y ${signed(sc.spread10y)}`,
          `${scenario.days}일 ${scenario.shape === 'step' ? '첫날 한 번에' : '선형'}`,
          sc.events.length > 0 ? `이벤트 ${sc.events.length}` : null,
        ]
          .filter(Boolean)
          .join(' · '),
      })
    }
    return out
  }, [runs, scenario])

  const legRows = useMemo(() => simLegRows(detail ?? null), [detail])
  /*  ★ 시뮬도 **백테스트와 같은 표**다 — 엔진이 하루 단위로 KRD·Δ·추정·잔차·평가를
   *    다 주므로(`simReconBlock`) 묶음 꼴이 그대로 선다.
   *  ⛔ 앞 판은 「그날의 스냅샷」이라 적고 **누적** Δbp 를 그날 손익에 곱했다 —
   *    엔진에 `dailyDbp`(그날 변화)와 `pnl`(그날 테너별 추정)이 따로 있는데 안 썼다.
   *    그래서 「시작」 고르개가 아무 일도 안 해 **떼어 뒀던 것**이고, 이제 구간이
   *    뜻을 가지므로 **되돌린다**(v2 도 두 표가 같은 부품이다). */
  const simBlock = useMemo(() => simReconBlock(detail ?? null), [detail])
  const reconRows = useMemo(() => reconDayRows(simBlock, reconDay), [simBlock, reconDay])
  const reconSum = useMemo(() => reconWindowSummary(simBlock, reconDay), [simBlock, reconDay])
  const reconDayList = useMemo(
    () => (simBlock?.rows ?? []).filter((r) => !r.carryover).map((r) => r.t),
    [simBlock],
  )

  /*  ★ **단기 다리는 이 케이스에서 안 움직인다**(1f) — 엔진의 `_cum_shock_r` 이 τ ≤ 0.25 를
      `fundingEvents` 계단에서만 읽는다. 실측 2026-11-23: 6M 페이 100억이 +30/−50/+100bp
      세 케이스에서 **같은 수**였다. 적어 두지 않으면 「손잡이가 고장났다」로 읽힌다. */
  const shortNote = useMemo(() => {
    const tenors = ready.flatMap((r) => r.id.split('-'))
    const ev = scenario.cases[selected]?.events.length ?? 0
    return shortEndFrozen(tenors, ev)
  }, [ready, scenario, selected])

  const grid = waypointGrid(scenario.days)

  const runButton = (
    <Button
      label={busy ? '엔진 실행 중…' : '실행'}
      /*  ★ **크기로도 이긴다.** 「다음」의 variant 는 공용 마법사(`src/ui/shell/Wizard.tsx`)
          가 쥐고 있고 옆 레인(`cal/event`)도 그 부품을 쓰므로 이 레인이 못 고친다 —
          그 틀은 제 머리에 「「다음」이 아니라 「돌린다」가 본 동작이다」라고 이미 적어 뒀다.
          여기서 할 수 있는 것은 본 동작을 **더 크게** 세우는 것이다. */
      size="lg"
      /*  ★ **주된 일이 주된 단추다** — 옛 판은 걸음을 넘기는 「다음」이 primary 였다. */
      variant="primary"
      isDisabled={busy || ready.length === 0}
      onClick={run}
    />
  )

  return (
    <Wizard
      label="시뮬레이션 진행"
      steps={STEPS.map((s, i) => ({...s, error: i === step ? err : null}))}
      step={step}
      onStep={setStep}
      meta={meta}
      actions={runButton}
    >
      {step === 0 ? (
        <BookPanel
          mode="sim"
          instruments={instruments}
          rows={rows}
          setRows={setRows}
          basis={basis}
          setBasis={setBasis}
          asof={baseDate}
          defaultEntry={{bond: baseDate, other: baseDate}}
          catalogError={catalogError}
          runnableCount={ready.length}
          runError={err}
          note="시뮬은 기준일에 새로 치는 북이라 진입일이 없다 · 헤지 후보로 고른 줄은 결과 행렬이 따로 센다 · 저장 없음"
        />
      ) : step === 1 ? (
        <HStack gap={3} height="100%" vAlign="stretch">
          <StackItem>
            <VStack width={SIDE_W} height="100%" gap={3}>
              <Panel
                title="Scenarios"
                source={`${activeIds.length} / ${SIM_CASES.length} 켜짐 · 한 실행에 나란히`}
                info="불은 금리 하락 · 베어는 상승 (채권시장 관행) · 기간·앵커·경로는 넷이 공유한다"
              >
                <CaseTable
                  rows={caseRows}
                  onToggle={(id, on) =>
                    setActive((s) => {
                      const n = new Set(s)
                      if (on) n.add(id as CaseId)
                      else n.delete(id as CaseId)
                      return n
                    })
                  }
                  onEdit={(id) => setEditing(id as CaseId)}
                />
              </Panel>

              {/*  ★ **쇼크 커브** — v2 `sim/CurvePreview.tsx` 의 위 그림. 그리는 값은
                  전선에 실릴 몸통 그대로라, 설계한 것과 돌아간 것이 안 갈린다.
                  가로축이 **만기**라 시간축 그림이 아니다(`times` + `xLabels`). */}
              <StackItem size="fill">
                <Panel
                  title={`Shock curve, ${SIM_CASES.find((c) => c.id === editing)?.label ?? ''}`}
                  source={`마디 ${preview.curve?.years.length ?? 0} · 앵커 ${scenario.anchorTenor} · bp`}
                  info="엔진에 실제로 실리는 터미널 쇼크 커브다. 짧은 끝(1D·3M)은 기준금리 이벤트가 정한다 - 이벤트가 없으면 안 움직인다."
                  fill
                >
                  {preview.curve ? (
                    <SeriesChart
                      times={preview.curve.years}
                      xLabels={preview.curve.labels}
                      dates={preview.curve.labels}
                      series={[{id: 'shock', label: '이동 (bp)', values: preview.curve.bp}]}
                      digits={1}
                      height="fill"
                      label={`테너 단면 1계열 · ${preview.curve.labels[0]} ~ ${
                        preview.curve.labels.at(-1)
                      } · 이동 bp`}
                    />
                  ) : (
                    <Text type="supporting" color="secondary">
                      미리보기 없음
                    </Text>
                  )}
                </Panel>
              </StackItem>
            </VStack>
          </StackItem>

          <StackItem size="fill">
            <VStack height="100%" gap={3}>
            <Panel
              title={`Edit, ${SIM_CASES.find((c) => c.id === editing)?.label}`}
              source="설정은 엔진이 받는 것 전부 · 기간·앵커·경로는 네 케이스 공유"
              info="목표는 앵커 테너의 만기 변동(bp) · 1Y·10Y 스프레드는 3Y 대비다 · 경유지는 30일 간격 중간점이고 안 손댄 칸은 직선 위 기본값을 보여주되 페이로드에는 안 싣는다"
            >
              {/*  ⛔ **이 패널은 `fill` 이 아니다 — 2026-11-24.** 손잡이는 내용이 짧아
                  (1920×911 에서 269px) `fill` 로 두면 **307px 이 빈다**. 남는 높이는
                  아래 「경로」가 먹고, 1440 에서는 손잡이가 길어져 경로가 줄어든다 —
                  어느 창에서도 구멍도 넘침도 없다. */}
              <VStack gap={3}>
                <HStack gap={2} wrap="wrap" vAlign="end">
                  <NumberInput
                    label="기간 (일)"
                    size="sm"
                    value={scenario.days}
                    onChange={(v) => setDays(Math.max(1, Number(v) || 1))}
                  />
                  <Selector
                    label="앵커"
                    size="sm"
                    value={scenario.anchorTenor}
                    onChange={(v) => setScenario({...scenario, anchorTenor: v as AnchorTenor})}
                    options={ANCHOR_TENORS.map((t) => ({value: t, label: t}))}
                  />
                  <NumberInput
                    label={`목표 (bp · ${scenario.anchorTenor})`}
                    size="sm"
                    value={cur.shockBp}
                    onChange={(v) => patchCase({shockBp: Number(v) || 0})}
                  />
                  <NumberInput
                    label="1Y 스프레드 (bp)"
                    size="sm"
                    value={cur.spread1y}
                    onChange={(v) => patchCase({spread1y: Number(v) || 0})}
                  />
                  <NumberInput
                    label="10Y 스프레드 (bp)"
                    size="sm"
                    value={cur.spread10y}
                    onChange={(v) => patchCase({spread10y: Number(v) || 0})}
                  />
                </HStack>

                <SegmentedControl
                  label="경로"
                  size="sm"
                  value={scenario.shape}
                  onChange={(v) => setScenario({...scenario, shape: v as Scenario['shape']})}
                >
                  <SegmentedControlItem value="ramp" label="서서히" />
                  <SegmentedControlItem value="step" label="첫날 한 번에" />
                </SegmentedControl>

                {/* 기준금리 이벤트 — 날짜별 계단. CD 추가는 **이벤트 안**에 있어야 3M
                    마디에 닿는다(`lib/simscenario`). */}
                <Text type="supporting" color="secondary">
                  {`기준금리 이벤트 ${cur.events.length}`}
                </Text>
                {cur.events.map((ev) => (
                  <HStack key={ev.key} gap={2} vAlign="end" wrap="wrap">
                    <Text type="supporting" color="secondary">
                      {ev.date}
                    </Text>
                    <NumberInput
                      label="기준금리 변동 bp"
                      size="sm"
                      value={ev.shiftBp}
                      onChange={(v) =>
                        patchCase({
                          events: cur.events.map((x) =>
                            x.key === ev.key ? {...x, shiftBp: Number(v) || 0} : x,
                          ),
                        })
                      }
                    />
                    <NumberInput
                      label="CD 추가 bp"
                      size="sm"
                      value={ev.cdSpreadBp}
                      onChange={(v) =>
                        patchCase({
                          events: cur.events.map((x) =>
                            x.key === ev.key ? {...x, cdSpreadBp: Number(v) || 0} : x,
                          ),
                        })
                      }
                    />
                    {/*  ★ 「빼기」가 아니라 **「삭제」**다 [B4 · 2026-12-01] — 까닭은
                        `_book/BookPanel.tsx` 의 삭제 칸 머리에 재서 적어 뒀다
                        (「빼」 한 글자가 14px 에서 뭉갠다 · 폭은 둘이 **같다**). */}
                    <Button
                      label="삭제"
                      variant="ghost"
                      size="sm"
                      onClick={() => patchCase({events: cur.events.filter((x) => x.key !== ev.key)})}
                    />
                  </HStack>
                ))}
                <Button
                  label="+ 이벤트 (기준금리 bp · CD 추가 bp)"
                  variant="ghost"
                  size="sm"
                  onClick={() => patchCase({events: [...cur.events, newEvent()]})}
                />

                {/* 경유지 격자 — 30일 간격의 **중간점만**. */}
                <Text type="supporting" color="secondary">
                  {`경유지 격자 ${grid.length} · 한 칸은 ${WAYPOINT_STEP_BP}bp 씩 움직인다`}
                </Text>
                {grid.length === 0 ? (
                  <Text type="supporting" color="secondary">
                    기간이 60일보다 짧아 중간점이 없다. 경로는 직선이다
                  </Text>
                ) : (
                  <HStack gap={2} wrap="wrap">
                    {grid.map((day) => (
                      <NumberInput
                        key={day}
                        label={`D+${day}`}
                        size="sm"
                        value={shownWaypointBp(cur, day, scenario.days)}
                        onChange={(v) =>
                          patchCase({waypoints: {...cur.waypoints, [day]: Number(v) || 0}})
                        }
                      />
                    ))}
                  </HStack>
                )}

                {/*  ⛔ **경로 그림을 이 패널 안에 두지 마라 — 2026-11-24.** 손잡이와
                    경유지 격자에 더해 두니 1440×810 에서 편집 패널이 **119px 굴렀다**
                    (맞춤 자). 오너 규칙은 「세로 스크롤은 대사표에서만」이다 ⇒ 아래
                    **제 패널**로 뗐고, 그 그림의 키는 **잰다**(위 `pathH`).
                    ⚠ 앞 판은 이 자리에 「왼쪽 탭으로 옮겼다」고 적었는데 **코드는 안
                      옮겨져 있었다** — 글이 코드를 앞질러 적히면 다음 사람이 「이미
                      됐다」고 읽는다. */}
              </VStack>
            </Panel>

            {/*  ★ **경로** — v2 `sim/CurvePreview.tsx` 의 아래 그림. 바로 위 경유지
                칸이 고치는 그 선이라 손잡이 옆이 제자리다. 남는 높이를 이것이 먹는다. */}
            <StackItem size="fill">
              <Panel
                title="Path (bp)"
                source={`D+0 ~ D+${scenario.days} · ${preview.path?.step ? '계단' : '경유지'}`}
                info="모양이 '첫날 한 번에'면 경로가 비고 계단 둘로 표시된다 - 엔진이 그때 계단 인자를 쓴다."
                fill
              >
                {preview.path ? (
                  /*  ⬜ **1440x810 에서 이 그림이 48px 구른다 — 키트 몫이다(2026-11-24).**
                   *    `SeriesChart` 의 `height="fill"` 은 **최소 160px** 를 깔고
                   *    (`src/ui/chart/SeriesChart.tsx:352`) 이 칸에 남는 자리는 좁은
                   *    창에서 그보다 작다. 오너 규칙(「세로 스크롤은 대사표에서만」)에
                   *    어긋나지만 고칠 자리는 **공유 키트**이고 이 레인은 `src/ui/**` 를
                   *    못 만진다 ⇒ 보고서의 「키트 소유자에게 남기는 것」에 적었다.
                   *  ⛔ `px` 로 재서 주는 수로 우회하려다 **되돌렸다** — 패널 몸통은
                   *    키를 내용이 정하므로 「잰 키 = 내용 키」 고리에 걸린다
                   *    (`_book/Waterfall.tsx::useBoxHeight` 머리).
                   *  ★ 오너의 실제 창 **1920x911 에서는 250px 로 다 들어온다**(실측). */
                  <SeriesChart
                    times={preview.path.days}
                    xLabels={preview.path.days.map((d) => `D+${d}`)}
                    dates={preview.path.days.map((d) => `D+${d}`)}
                    series={[
                      {
                        id: 'path',
                        label: preview.path.step ? '경로 (계단)' : '경로 (bp)',
                        values: preview.path.bp,
                        kind: preview.path.step ? 'step' : 'line',
                      },
                    ]}
                    digits={1}
                    height="fill"
                    label={`설계 경로 1계열 · D+0 ~ D+${scenario.days} · 이동 bp`}
                  />
                ) : (
                  <Text type="supporting" color="secondary">
                    경로 없음
                  </Text>
                )}
              </Panel>
            </StackItem>
            </VStack>
          </StackItem>
        </HStack>
      ) : step === 2 ? (
        <Panel
          title="Results (만원)"
          source={
            Object.keys(runs).length > 0
              ? `${activeIds.length} 케이스 x ${cols.length} 줄 · 엔진의 분해 그대로`
              : '안 돌림'
          }
          info={`${
            resultView === 'parts'
              ? '성분 x 케이스 - 같은 북이 네 경로에서 각각 어디서 돈을 벌고 잃나. 값매겨지지 않은 자산 갈래는 행 자체가 없다(0 이 아니다).'
              : '줄 x 케이스 - 열은 케이스 넷으로 묶여 있어 줄이 늘어도 표가 안 넓어진다. 헤지 후보 줄은 흐리고, 합계와 헤지 후를 따로 적는다. 아래 그림은 케이스마다 그 손익이 언제 쌓이는지다.'
          }${
            collapsed.length > 0
              ? ` · ⚠ 같은 상품이 두 줄 이상인 것(${collapsed.join(', ')})은 엔진이 한 줄로 묶는다`
              : ''
          }`}
          actions={
            <PanelTabs
              views={[
                {id: 'parts' as const, label: '성분'},
                {id: 'lines' as const, label: '줄'},
              ]}
              current={resultView}
              onPick={setResultView}
            />
          }
          status={err ? 'empty' : undefined}
          fill
        >
          {err ? (
            <Text type="supporting" color="secondary">
              {err}
            </Text>
          ) : caseCols.length === 0 || Object.keys(runs).length === 0 ? (
            <Text type="supporting" color="secondary">
              북을 적고 시나리오를 골라 '실행'을 누르면 엔진이 영업일마다 다시 값을 매긴다.
            </Text>
          ) : (
            <VStack gap={3} height="100%">
              {/*  표는 **내용만큼**만 쓴다 — 세 줄짜리 북이 패널을 혼자 쓰고 290px 이
                  비던 자리다(2026-11-23 둘째 판). */}
              <StackItem>
                <ByCaseTable
                  rows={resultView === 'parts' ? partRows : lineRows}
                  cases={caseCols}
                  firstHeader={resultView === 'parts' ? '성분' : '줄'}
                  onPick={(id) => {
                    setSelected(id as CaseId)
                    setStep(3)
                  }}
                />
              </StackItem>
              {/*  ★ 남는 높이는 **경로 그림**이 먹는다 — 그래서 패널 키가 북 크기와
                  무관하게 일정하다. 표는 「만기에 얼마」, 그림은 **「언제 갈라지나」**라
                  같은 수를 두 번 적는 것이 아니다. */}
              <StackItem size="fill">
                {paths4 ? (
                  <SeriesChart
                    times={paths4.days}
                    xLabels={paths4.days.map((d) => `D+${d}`)}
                    dates={paths4.days.map((d) => `D+${d}`)}
                    series={paths4.series.map((x) => ({
                      id: x.id,
                      label: x.label,
                      values: x.values.map((v) => (v == null ? null : v / 10_000)),
                    }))}
                    digits={0}
                    height="fill"
                    label={`시계열 ${paths4.series.length}계열 · D+0 ~ D+${
                      paths4.days.at(-1) ?? 0
                    } · 케이스별 누적 손익 만원`}
                  />
                ) : (
                  <Text type="supporting" color="secondary">
                    경로를 못 받았어요.
                  </Text>
                )}
              </StackItem>
            </VStack>
          )}
        </Panel>
      ) : (
        <Panel
          title={`Detail, ${SIM_CASES.find((c) => c.id === selected)?.label ?? ''} (만원)`}
          source={
            detail
              ? `만기 ${signed(scenario.days)}일 · 손익분기 ${
                  detail.summary.breakEvenDay < 0 ? '없음' : `D+${detail.summary.breakEvenDay}`
                } · 만기 손익 ${signed(manwon(detail.summary.finalTotal) ?? 0, 0)}`
              : ''
          }
          info={DETAIL_INFO[detailView]}
          actions={
            <PanelTabs
              views={[
                {id: 'wf' as const, label: '워터폴'},
                {id: 'path' as const, label: '성분 경로'},
                {id: 'legs' as const, label: '다리'},
                {id: 'recon' as const, label: '대사'},
              ]}
              current={detailView}
              onPick={setDetailView}
            />
          }
          fill
        >
          {!detail ? (
            <Text type="supporting" color="secondary">
              아직 없음
            </Text>
          ) : (
            <VStack gap={2} height="100%">
              {/*  1f — 단기 다리가 이 케이스에서 **안 움직인다**는 사실. */}
              {shortNote ? (
                <Text type="supporting" color="secondary">
                  CD91은 기준금리 이벤트로만 움직임 - 이 케이스엔 이벤트가 없어 1Y 이하 다리의 앞 3개월 픽싱이 안 움직인다
                </Text>
              ) : null}
              {detail.exclusions && detail.exclusions.length > 0 ? (
                <VStack gap={1}>
                  {detail.exclusions.map((x) => (
                    <Text key={x.assetClass ?? x.reason} type="supporting" color="secondary">
                      {`${x.assetClass} 제외 - ${x.reason} (${x.asOf})`}
                    </Text>
                  ))}
                </VStack>
              ) : null}

              <StackItem size="fill">
                {detailView === 'wf' ? (
                  /*  ★★★ **머리 그림이 풋볼필드다** [B8]. 옛 판은 여기가 **고른 케이스
                   *  하나의 워터폴**이었다 — 네 경로를 견주려면 케이스를 네 번 갈아
                   *  끼워야 했고, 견주는 것이 이 화면의 목적이다.
                   *  ⇒ 위에 네 시나리오를 한 그림에, **누르면** 그 시나리오의 워터폴이
                   *    아래에(B7 꼴). 기본은 Base(`selected` 의 초기값이 `'base'`). */
                  <VStack gap={2} height="100%">
                    <StackItem>
                      <FootballField
                        rows={field}
                        selected={selected}
                        onPick={(id) => setSelected(id as CaseId)}
                      />
                    </StackItem>
                    <StackItem size="fill">
                      {wf && wf.bars.length > 1 ? (
                        <Waterfall bars={wf.bars} />
                      ) : (
                        <Text type="supporting" color="secondary">
                          성분이 하나뿐이라 워터폴이 설 자리가 없어요.
                        </Text>
                      )}
                    </StackItem>
                  </VStack>
                ) : detailView === 'path' ? (
                  paths ? (
                    <SeriesChart
                      times={paths.days}
                      xLabels={paths.days.map((d) => `D+${d}`)}
                      dates={paths.days.map((d) => `D+${d}`)}
                      series={paths.series.map((x) => ({
                        id: x.id,
                        label: x.label,
                        values: x.values.map((v) => (v == null ? null : v / 10_000)),
                      }))}
                      digits={0}
                      height="fill"
                      label={`시계열 ${paths.series.length}계열 · D+0 ~ D+${
                        paths.days.at(-1) ?? 0
                      } · 누적 손익 만원`}
                    />
                  ) : (
                    <Text type="supporting" color="secondary">
                      엔진이 성분 경로를 안 줬어요.
                    </Text>
                  )
                ) : detailView === 'legs' ? (
                  <PnlTable rows={legRows} startupLabel="잔차" />
                ) : reconRows.length === 0 ? (
                  <Text type="supporting" color="secondary">
                    대사표가 비어 있어요 - 이 북에는 스왑 줄이 없습니다.
                  </Text>
                ) : (
                  <ReconTable
                    rows={reconRows}
                    tenors={simBlock?.tenors ?? []}
                    summary={reconSum}
                    dates={reconDayList}
                    range={reconDay}
                    onRange={setReconDay}
                    unitNote="하루가 세 줄이다 - KRD(그날 아침) x Δ금리(그날 변화) = 추정 손익 · 묶음마다 Σ추정 + 잔차 = 평가 · 수는 모두 엔진이 낸 그대로다"
                  />
                )}
              </StackItem>
            </VStack>
          )}
        </Panel>
      )}
    </Wizard>
  )
}

const DETAIL_INFO: Record<'wf' | 'path' | 'legs' | 'recon', string> = {
  wf: '위는 네 시나리오의 범위 그림 - 줄마다 그 경로의 최악~최선 범위이고 점이 만기 손익이다(색도 만기 손익이 정한다). 줄을 누르면 아래 워터폴이 그 시나리오로 바뀐다. 아래는 성분이 왼쪽부터 쌓여 토탈에서 끝나는 그림이고, 부호가 섞여도 막대는 누적 위에서 뜬다 - 쌓기(stack)가 아니라 누적 경계를 직접 센다.',
  path: '엔진이 누적해 준 성분 경로(decompositionDaily). 가로축은 날짜가 아니라 영업일 수다.',
  legs: '엔진의 줄·다리별 분해 그대로. 다리가 둘 이상인 줄만 펼친다.',
  recon: '한 테너의 손익 = -KRD x Δ금리. 엔진이 셋을 다 주므로 줄마다 손으로 맞춰 볼 수 있다.',
}
