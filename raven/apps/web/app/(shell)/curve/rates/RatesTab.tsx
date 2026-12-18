'use client'

import { HStack } from '@astryxdesign/core/Layout'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Text } from '@astryxdesign/core/Text'
import { Tooltip } from '@astryxdesign/core/Tooltip'
import { useMemo, useState } from 'react'
import { RANGES, type RangeId } from '@/components/curve/controls'
import {
  RANGE_POS_DEF,
  RANGE_POS_WORD,
  cvBp,
  cvCheap,
  cvChg,
  cvManwon,
  cvPct,
  cvPrice,
  cvRate,
  cvRatio,
  cvTail,
} from '@/src/ui/finance/formatters'
import { ChartLegend, SeriesChart } from '@/src/ui/chart/SeriesChart'
import { type DenseGroup, DenseTable } from '@/src/ui/data/DenseTable'
import { HeatTable } from '@/src/ui/data/HeatTable'
import { Panel } from '@/src/ui/shell/Panel'

/* 금리 탭 — 국고 · IRS · 국채선물. **「변화」 탭이 여기로 들어왔다.**
 *
 * ★★★ **2026-11-16 에 «패널 안쪽»을 Astryx 로 다시 지었다.** [OWNER] 「rebuild the
 *   internals from scratch with Astryx components and template patterns, using Astryx
 *   defaults … Carry over no old markup or CSS inside a panel.」
 *   바뀐 것: 목록이 `div` 격자(`.cv-row`) → **`Table`** · 행렬이 `div`/손수 `<table>` →
 *   **`Table`** · 기간·보기·색 토글이 손수 단추 → **`SegmentedControl`** · 그림의 둘레가
 *   손수 SVG(FitChart) → **lightweight-charts + Astryx 범례**.
 *   ⛔ **구성은 그대로다**(왼쪽 목록 · 오른쪽 위 그림 · 오른쪽 아래 행렬) — [OWNER] 「keep
 *   the composition」. 패널도 셋 그대로다.
 *
 * ★★★ **IRS 를 지어 쓰지 않는다.** 명세는 「No IRS source ⇒ IRS = KTB + BSS」를 대비해
 *   뒀는데 **원천이 실제로 있다**(`risk.json::swap.levels`, 테너 여덟). 지어 쓰면 레거시의
 *   스왑스프레드와 **갈린다** — 같은 수가 두 화면에서 다르게 서는 길이다.
 *
 * ★★ **100억 위험 보기가 수준·캐리 열을 안 가져온다**(명세). 수준은 왼쪽 목록에 이미 있고,
 *   캐리는 CD 91일 기준이라 **두 번째 캐리 정의**가 화면에 생긴다.
 *
 * ⚠ 그림은 **이력이 있는 계열만** 선다. 국고 6M·9M·1.5Y·7Y 와 선물은 창고에 일별 이력이
 *   없다 — 목록에는 오늘 수가 서고 그림에서는 빠지며, 그 사실을 패널 아래 한 줄로 적는다.
 */

export type RateRow = {
  id: string
  tenor: string
  level: number | null
  /** 기간 다섯의 변화(bp). 고르개가 **이 열을 실제로 바꾼다.** */
  chgs: { d1: number | null; mtd: number | null; ytd: number | null; m1: number | null; y1: number | null }
  pct: number | null
  /**
   * 커브 명세의 열 셋 — 「% | 3M C+R | C+R/σ」.
   * ⚠ 전부 **`lib/carry.ts`** 가 센다 — 여기서 다시 셈하지 않는다.
   */
  pctChg: Record<string, number | null>
  cr: number | null
  crSigma: number | null
  /** 100억 위험 보기의 넷 — 없으면 `null` 이고 칸이 `-` 가 된다. */
  risk: {
    weeklySigma: number | null
    cvar95: number | null
    tail: number | null
    hedged: number | null
  } | null
  /** 일별 이력. 없으면 그림에서 빠진다. */
  history: (number | null)[] | null
}

export type FuturesRow = {
  id: string
  label: string
  price: number | null
  implied: number | null
  cheap: number | null
}

type View = '변화' | '100억 위험'

const PERIODS = [
  { id: 'd1', label: '1D' },
  { id: 'mtd', label: 'MTD' },
  { id: 'm1', label: '1M' },
  { id: 'ytd', label: 'YTD' },
  { id: 'y1', label: '1Y' },
] as const
type PeriodId = (typeof PERIODS)[number]['id']

const RISK_INFO =
  '100억 위험 — 명목 100억 매수 · 주간 겹치지 않는 관측 · 꼬리는 CVaR95 ÷ 1σ · 헤지 후는 국채선물 β 26주'
const MATRIX_INFO =
  '크레딧 = 국고 + 섹터 스프레드 · IRS = risk.json::swap 의 수준(지어 쓰지 않는다) · 1Y 자리는 국고·IRS 열에만 있다(크레딧 수준의 이력이 덤프에 없다)'

export function RatesTab({
  govt,
  irs,
  futures,
  dates,
  matrix,
  asof,
  source,
  noHistory,
}: {
  govt: readonly RateRow[]
  irs: readonly RateRow[]
  futures: readonly FuturesRow[]
  dates: readonly string[]
  matrix: {
    rows: readonly string[]
    cols: readonly string[]
    cells: readonly (readonly { value: number | null; d1: number | null; pct: number | null }[])[]
  }
  asof: string
  source: string
  /** 이력이 없어 그림에 못 서는 계열 이름들. 패널 아래 한 줄로 적는다. */
  noHistory: readonly string[]
}) {
  const [checked, setChecked] = useState<string[]>(['ktb-3y', 'ktb-10y'])
  const [period, setPeriod] = useState<PeriodId>('d1')
  const [range, setRange] = useState<RangeId>('1y')
  const [view, setView] = useState<View>('변화')

  const toggle = (id: string) =>
    setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))

  const all = useMemo(() => [...govt, ...irs], [govt, irs])

  /** 그린 구간 — 기간 토글이 자른다. 그림은 **잘린 자료만** 받는다. */
  const cut = useMemo(() => {
    const days = RANGES.find((r) => r.id === range)?.days ?? dates.length
    return Math.max(0, dates.length - days)
  }, [dates.length, range])

  /** 그림에 설 계열 — 고른 것 중 **이력이 있는 것만**. 차례가 색을 정한다. */
  const lines = useMemo(
    () =>
      checked
        .map((id) => all.find((r) => r.id === id))
        .filter((r): r is RateRow => !!r?.history)
        .map((r) => ({
          id: r.id,
          label: `${r.id.startsWith('irs') ? 'IRS' : '국고'} ${r.tenor}`,
          values: (r.history as (number | null)[]).slice(cut),
        })),
    [all, checked, cut],
  )
  /*  끝 값 — 옛 판은 그림 **안**에 HTML 배지로 찍었다. LWC 는 캔버스에 그리므로 DOM 에
      글자가 안 남는다(값 명세가 못 본다 · 사람은 본다). ⇒ **범례가 글자로 적는다** —
      브리프의 「Legends … are Astryx components」와 같은 자리이고, 축 A 의 그 수가
      화면에서도 자에서도 안 사라진다. */
  const legend = useMemo(
    () =>
      lines.map((l) => {
        const live = l.values.filter((v): v is number => v != null)
        return { id: l.id, label: l.label, last: live.length ? cvRate(live.at(-1)) : undefined }
      }),
    [lines],
  )
  const shownDates = useMemo(() => dates.slice(cut), [dates, cut])

  const periodLabel = PERIODS.find((p) => p.id === period)?.label ?? ''
  const columns =
    view === '변화'
      ? [
          /*  폭은 **재서** 적는다 — 머리 글자가 요구하는 px + 칸 여백(`PATTERNS.md` §열 폭).
              Astryx 머리 칸은 안 접히고 말줄임은 금지라, 좁히면 글자가 잘린다. */
          { label: '수준 %', width: 56 },
          { label: `Δ ${periodLabel} bp`, width: 60 },
          { label: '%', width: 52 },
          { label: `${RANGE_POS_WORD} %`, width: 100, help: RANGE_POS_DEF },
          { label: '3M C+R bp', width: 78 },
          { label: 'C+R/σ', width: 56 },
        ]
      : [
          { label: '주간 1σ 만원', width: 100 },
          { label: 'CVaR95 만원', width: 100 },
          { label: '꼬리 · 헤지후 %', width: 120 },
        ]

  const cells = (r: RateRow) =>
    view === '변화'
      ? [
          cvRate(r.level),
          cvChg(r.chgs[period]),
          cvChg(r.pctChg[period] ?? null),
          cvPct(r.pct),
          cvBp(r.cr),
          cvRatio(r.crSigma),
        ]
      : [
          cvManwon(r.risk?.weeklySigma ?? null),
          cvManwon(r.risk?.cvar95 ?? null),
          `${cvTail(r.risk?.tail ?? null)} · ${cvPct(r.risk?.hedged ?? null)}`,
        ]

  const groups: DenseGroup[] = [
    {
      id: 'govt',
      label: '국고',
      note: '민평',
      rows: govt.map((r) => ({ id: r.id, label: `국고 ${r.tenor}`, cells: cells(r) })),
    },
    {
      id: 'irs',
      label: 'IRS',
      note: '스왑 종가',
      rows: irs.map((r) => ({ id: r.id, label: `IRS ${r.tenor}`, cells: cells(r) })),
    },
    {
      id: 'fut',
      label: '국채선물',
      note: '가격 · 내재금리 · 저평가',
      rows: futures.map((f) => ({
        id: f.id,
        label: f.label,
        cells: [cvPrice(f.price), cvRate(f.implied), cvCheap(f.cheap)],
        //   선물은 이력이 없어 그림에 못 선다 ⇒ **고를 수 없게** 둔다.
        //   고를 수 있는데 아무 일도 안 일어나면 「고장」으로 읽힌다.
        pickable: false,
      })),
    },
  ]

  const first = all.find((r) => r.id === checked[0])
  const helper = first ? `${RANGE_POS_WORD} ${cvPct(first.pct)}%` : ''

  const heatCells = matrix.rows.map((_, ri) =>
    matrix.cols.map((__, ci) => {
      const c = matrix.cells[ri]?.[ci]
      return { value: c?.value ?? null, text: cvRate(c?.value), d1: c?.d1 ?? null, pct: c?.pct ?? null }
    }),
  )

  return (
    <div className="cv-body">
      <div className="cv-list">
        <DenseTable
          title="금리"
          columns={columns}
          groups={groups}
          checked={checked}
          onToggle={toggle}
          actions={
            <HStack gap={2} vAlign="center">
              <SegmentedControl
                label="기간"
                value={period}
                onChange={(v) => setPeriod(v as PeriodId)}
              >
                {PERIODS.map((p) => (
                  <SegmentedControlItem key={p.id} value={p.id} label={p.label} />
                ))}
              </SegmentedControl>
              <SegmentedControl
                label="보기"
                value={view}
                onChange={(v) => setView(v as View)}
              >
                <SegmentedControlItem value="변화" label="변화" />
                <SegmentedControlItem value="100억 위험" label="100억 위험" />
              </SegmentedControl>
              <Tooltip content={RISK_INFO}>
                <Text type="supporting" color="secondary" aria-label={RISK_INFO}>
                  i
                </Text>
              </Tooltip>
            </HStack>
          }
        />
      </div>

      <div className="cv-right">
        <Panel
          title="금리 이력"
          source={source}
          fill
          actions={
            <SegmentedControl
              label="창"
              value={range}
              onChange={(v) => setRange(v as RangeId)}
            >
              {RANGES.map((r) => (
                <SegmentedControlItem key={r.id} value={r.id} label={r.label} />
              ))}
            </SegmentedControl>
          }
        >
          <ChartLegend series={legend} onRemove={toggle} />
          {helper && (
            <Text type="supporting" color="secondary">
              {helper}
            </Text>
          )}
          <SeriesChart
            dates={shownDates}
            series={lines}
            digits={3}
            height="fill"
            label={`금리 이력 ${lines.length}계열 · ${shownDates[0] ?? '-'} ~ ${shownDates.at(-1) ?? '-'}`}
          />
          {noHistory.length > 0 && (
            <Text type="supporting" color="secondary">
              {`일별 이력이 없어 그림에 못 서는 것 ${noHistory.length}: ${noHistory.join(' · ')}`}
            </Text>
          )}
        </Panel>

        <HeatTable
          title="금리 행렬"
          source={`기준 ${asof}`}
          info={MATRIX_INFO}
          rowHead="상품"
          rowLabels={matrix.rows}
          colLabels={matrix.cols}
          cells={heatCells}
          unit="%"
          good="down"
        />
      </div>
    </div>
  )
}
