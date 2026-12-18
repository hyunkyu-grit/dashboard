'use client'

import { HStack } from '@astryxdesign/core/Layout'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Text } from '@astryxdesign/core/Text'
import { Tooltip } from '@astryxdesign/core/Tooltip'
import { useMemo, useState } from 'react'
import { RANGES, type RangeId } from '@/components/curve/controls'
import { ChartLegend, SeriesChart } from '@/src/ui/chart/SeriesChart'
import { type DenseGroup, DenseTable } from '@/src/ui/data/DenseTable'
import { type HeatCell, HeatTable } from '@/src/ui/data/HeatTable'
import {
  MISSING,
  RANGE_POS_DEF,
  RANGE_POS_WORD,
  cvBp,
  cvChg,
  cvPct,
  cvRatio,
} from '@/src/ui/finance/formatters'
import { Panel } from '@/src/ui/shell/Panel'

/* 스프레드 탭 — 커브 · 플라이 · 본드스왑 BSS · 퓨처스왑 FSW.
 *
 * ★ **2026-11-16 패널 안쪽을 Astryx 로 다시 지었다**(본은 `docs/rebuild/PATTERNS.md`).
 *   구성은 그대로 — 왼쪽 목록 · 오른쪽 위 그림 · 오른쪽 아래 행렬 셋.
 *
 * ★★ **부호를 뒤집지 않는다.** `bondswap` = IRS − 현물 · `futureswap` = IRS − 선물내재.
 *   덤프가 그 부호로 셈했고 레거시도 그렇다. 화면에서 뒤집으면 **같은 스프레드가 두 자리에서
 *   반대 부호**가 되고, 그 차이를 발견하는 날은 보통 포지션을 잡은 다음이다.
 *
 * ⚠ **행렬 열 이름은 `lib/sectors.ts` 에서 온다.** 명세 본문의 「산금 AAA」는 덤프 이름이고
 *   Visual spec 이 「Do not show dump names」로 덮는다 — 같은 문서 안에서 뒤가 이긴다.
 */

export type SpreadRow = {
  id: string
  /** 목록에 서는 짧은 이름(`3s10s`). */
  name: string
  /** 덧말(`10Y vs 3Y`). */
  note: string
  level: number | null
  chgs: Record<string, number | null>
  pct: number | null
  /** 고른 기간의 변화 ÷ |이전 수준|(%). |이전 수준| < 5bp 면 `null`(명세 가드). */
  pctChg: Record<string, number | null>
  /** 3M C+R(bp) — 다리별 C+R 을 **수준과 같은 가중치**로 합친 것. 못 재면 `null`. */
  cr: number | null
  /** PCA z — IRS 다리의 3인자 재구성 잔차 ÷ σ(250일). **IRS 가 다리인 줄(BSS·FSW)에만**. */
  pcaZ: number | null
  history: (number | null)[] | null
}

/** |z| 가 이 위면 굵게(FIX_SPEC §4.3). 색은 없다 — 싸다/비싸다는 판단이다. */
const Z_BOLD = 2
function zCell(z: number | null): React.ReactNode {
  if (z == null || !Number.isFinite(z)) return MISSING
  const text = cvRatio(z)
  return Math.abs(z) >= Z_BOLD ? <b className="font-semibold">{text}</b> : text
}

const PERIODS = [
  { id: 'd1', label: '1D' },
  { id: 'd5', label: '1W' },
  { id: 'd21', label: '1M' },
  { id: 'ytd', label: 'YTD' },
  { id: 'd250', label: '1Y' },
] as const
type PeriodId = (typeof PERIODS)[number]['id']

const GROUPS = [
  { id: 'curve', label: '커브', note: '긴 테너 − 짧은 테너' },
  { id: 'fly', label: '플라이', note: '2 × 가운데 − 양끝' },
  { id: 'bondswap', label: '본드스왑 BSS', note: 'IRS − 현물' },
  { id: 'futureswap', label: '퓨처스왑 FSW', note: 'IRS − 선물내재' },
] as const

const PCA_Z_DEF =
  'IRS 수준 PCA 3인자(750일) 재구성의 잔차 ÷ 잔차 σ(250일). IRS 가 다리인 BSS·FSW 줄에만 — 국고 줄은 -. |z|≥2 굵게. 색 없음(싸다/비싸다는 판단)'
const MATRIX_INFO =
  '칸을 누르면 그 줄의 국고 계열이 그림에 선다 · 못 잰 칸은 회색 빼기표 · 농도 범례는 안 단다(코이핀 행렬 둘 다 없다)'

export function SpreadsTab({
  rows,
  dates,
  matrix,
  asof,
  source,
  info,
}: {
  rows: Record<string, readonly SpreadRow[]>
  dates: readonly string[]
  matrix: {
    rows: readonly { id: string; label: string }[]
    cols: readonly string[]
    /** 칸 — 수준(bp)·1D 변화(bp)·1Y 자리(%). 행렬의 색 토글이 뒤 둘을 읽는다. */
    cells: readonly (readonly { value: number | null; d1: number | null; pct: number | null }[])[]
  }
  asof: string
  source: string
  /** 화면에 안 적는 원천·셈 설명 — ⓘ 로 간다. */
  info: string
}) {
  const [checked, setChecked] = useState<string[]>(['sp-3s10s', 'sp-2s10s'])
  const [period, setPeriod] = useState<PeriodId>('d1')
  const [range, setRange] = useState<RangeId>('1y')

  const toggle = (id: string) =>
    setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))

  const all = useMemo(() => GROUPS.flatMap((g) => rows[g.id] ?? []), [rows])

  const cut = useMemo(() => {
    const days = RANGES.find((r) => r.id === range)?.days ?? dates.length
    return Math.max(0, dates.length - days)
  }, [range, dates.length])

  /** 고른 **차례**가 색을 정한다 — `checked` 순서로 모은다. */
  const lines = useMemo(
    () =>
      checked
        .map((id) => all.find((r) => r.id === id))
        .filter((r): r is SpreadRow => !!r?.history)
        .map((r) => ({
          id: r.id,
          label: r.name,
          values: (r.history as (number | null)[]).slice(cut),
        })),
    [all, checked, cut],
  )
  const shownDates = useMemo(() => dates.slice(cut), [dates, cut])
  /*  끝 값은 **범례가 글자로** 적는다 — LWC 는 캔버스에 그려 DOM 에 안 남는다
      (`PATTERNS.md` §4). 단위는 bp 라 `cvBp`. */
  const legend = useMemo(
    () =>
      lines.map((l) => {
        const live = l.values.filter((v): v is number => v != null)
        return { id: l.id, label: l.label, last: live.length ? cvBp(live.at(-1)) : undefined }
      }),
    [lines],
  )

  const periodLabel = PERIODS.find((p) => p.id === period)?.label ?? ''

  const groups: DenseGroup[] = GROUPS.map((g) => ({
    id: g.id,
    label: g.label,
    note: g.note,
    rows: (rows[g.id] ?? []).map((r) => ({
      id: r.id,
      label: `${r.name} · ${r.note}`,
      cells: [
        cvBp(r.level),
        cvChg(r.chgs[period] ?? null),
        cvChg(r.pctChg[period] ?? null),
        cvPct(r.pct),
        cvBp(r.cr),
        zCell(r.pcaZ),
      ],
    })),
  }))

  const heatCells: HeatCell[][] = matrix.rows.map((row, ri) =>
    matrix.cols.map((_, ci) => {
      const c = matrix.cells[ri]?.[ci]
      //   국고 열(첫 칸)만 그 줄의 계열과 이어진다 — 나머지 레인은 목록에 없다.
      return {
        value: c?.value ?? null,
        text: cvBp(c?.value),
        d1: c?.d1 ?? null,
        pct: c?.pct ?? null,
        seriesId: ci === 0 && row.id ? row.id : undefined,
      }
    }),
  )

  const first = all.find((r) => r.id === checked[0])

  return (
    <div className="cv-body">
      <div className="cv-list">
        <DenseTable
          title="스프레드"
          columns={[
            /*  폭은 **재서** 적는다(`PATTERNS.md` §열 폭) — Astryx 머리 칸은 안 접힌다. */
            { label: '수준 bp', width: 56 },
            { label: `Δ ${periodLabel} bp`, width: 60 },
            { label: '%', width: 52 },
            { label: `${RANGE_POS_WORD} %`, width: 100, help: RANGE_POS_DEF },
            { label: '3M C+R bp', width: 78 },
            { label: 'PCA z', width: 56, help: PCA_Z_DEF },
          ]}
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
              <Tooltip content={info}>
                <Text type="supporting" color="secondary" aria-label={info}>
                  i
                </Text>
              </Tooltip>
            </HStack>
          }
        />
      </div>

      <div className="cv-right">
        <Panel
          title="스프레드 이력"
          source={source}
          fill
          actions={
            <SegmentedControl label="창" value={range} onChange={(v) => setRange(v as RangeId)}>
              {RANGES.map((r) => (
                <SegmentedControlItem key={r.id} value={r.id} label={r.label} />
              ))}
            </SegmentedControl>
          }
        >
          <ChartLegend series={legend} onRemove={toggle} />
          {first && (
            <Text type="supporting" color="secondary">
              {`${RANGE_POS_WORD} ${cvPct(first.pct)}%`}
            </Text>
          )}
          <SeriesChart
            dates={shownDates}
            series={lines}
            digits={1}
            height="fill"
            label={`스프레드 이력 ${lines.length}계열 · ${shownDates[0] ?? '-'} ~ ${shownDates.at(-1) ?? '-'}`}
          />
          <Text type="supporting" color="secondary">
            0 선은 스프레드 0 — 부호는 덤프가 셈한 그대로다(IRS − 현물 · IRS − 선물내재)
          </Text>
        </Panel>

        <HeatTable
          title="스프레드 행렬 · IRS · 열 − 행"
          source={`기준 ${asof} · 커브 일곱 × 레인 ${matrix.cols.length}`}
          info={MATRIX_INFO}
          good="down"
          rowHead="행"
          rowLabels={matrix.rows.map((r) => r.label)}
          colLabels={matrix.cols}
          cells={heatCells}
          unit="bp"
          onPick={toggle}
        />
      </div>
    </div>
  )
}
