'use client'

import { HStack } from '@astryxdesign/core/Layout'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Text } from '@astryxdesign/core/Text'
import { Tooltip } from '@astryxdesign/core/Tooltip'
import { useMemo, useState } from 'react'
import { type RangeKey, sliceRange } from '@/components/charts/RangeTabs'
import { CurveSectionChart } from '@/src/ui/chart/CurveSectionChart'
import { ChartLegend, SeriesChart } from '@/src/ui/chart/SeriesChart'
import { type DenseGroup, DenseTable } from '@/src/ui/data/DenseTable'
import { type HeatCell, HeatTable } from '@/src/ui/data/HeatTable'
import { cvPct, cvSigma, cvSigmaChg } from '@/src/ui/finance/formatters'
import { Panel } from '@/src/ui/shell/Panel'

/* 변동성 탭 — **시간축이 아니라 만기축**이다.
 *
 * ★ **2026-11-16 패널 안쪽을 Astryx 로 다시 지었다**(본은 `docs/rebuild/PATTERNS.md`).
 *   구성 그대로 — 왼쪽 목록 · 오른쪽 위 그림 · σ20 추이 · 아래 행렬.
 *
 * [OWNER 2026-11-04 명세] 「Chart: cross-section by tenor, not time. σ20 line with dots,
 *  median line, P10 to P90 band with dashed edges.」
 *
 * ★★ σ 에는 **좋/나쁨이 없다.** 변동성이 커지는 게 우리에게 좋은지는 **포지션을 알아야**
 *   말할 수 있고 우리는 포지션을 모른다 ⇒ 아래 표의 농도는 **부호 없는 한 색**이고
 *   Δσ 칸에는 방향색을 안 입힌다(CLAUDE.md 「없는 판단을 농도로 지어내지 않는다」).
 *
 * ★ **규약 패널을 지웠다**(명세 「규약 panel moves to an "i" tooltip」). 글은 그대로
 *   살아 있고 자리만 「i」로 옮겼다 — 지운 것이 아니라 옮긴 것이다.
 */

export type VolCell = {
  tenor: string
  sigma20: number | null
  sigma60: number | null
  sigma250: number | null
  chg: number | null
  p10: number | null
  median: number | null
  p90: number | null
  pct: number | null
}

/** 콘 한 테너 — 모양만 받는다(셈은 `lib/risk.ts::volCone`). `'use client'` 라 창구를 안 지난다. */
export type ConeView = {
  tenor: string
  steps: readonly {
    days: number
    min: number | null
    p25: number | null
    p50: number | null
    p75: number | null
    max: number | null
    today: number | null
    n: number
  }[]
}

export function VolTab({
  rows,
  cones,
  trend,
  asof,
  source,
  rules,
}: {
  rows: readonly VolCell[]
  /** 커브 명세 Tab 5 「콘」 — 테너마다 창 여섯(5·10·20·60·120·250)의 분위와 오늘. */
  cones: readonly ConeView[]
  /** σ20 이력(목업 07 「σ20 추이」) — 콘에서 고른 테너의 것을 그린다. */
  trend: readonly { tenor: string; dates: string[]; values: (number | null)[] }[]
  asof: string
  source: string
  /** 「규약」 전문 — 패널에서 「i」로 옮겼다. */
  rules: string
}) {
  const [checked, setChecked] = useState<string[]>(['sigma20'])
  const [metric, setMetric] = useState<'sigma20' | 'sigma250'>('sigma20')
  /* 명세: 「segmented control: 만기별 σ (default) / 콘」 · 콘은 「the tenor selected in the
     left table (default 3Y)」 — 왼쪽 표는 묶음(σ20/σ250)을 고르지 줄을 안 고르므로 테너는
     머리의 고르개로 둔다. */
  const [view, setView] = useState<'sigma' | 'cone'>('sigma')
  const [coneTenor, setConeTenor] = useState<string>(
    cones.some((c) => c.tenor === '3Y') ? '3Y' : (cones[0]?.tenor ?? ''),
  )
  const cone = cones.find((c) => c.tenor === coneTenor) ?? null

  const toggle = (id: string) =>
    setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))

  const groups: DenseGroup[] = [
    {
      id: 's20',
      label: 'σ20',
      note: '20영업일 · 연율 bp',
      pickId: 'sigma20',
      rows: rows.map((r) => ({
        id: `s20-${r.tenor}`,
        label: r.tenor,
        cells: [cvSigma(r.sigma20), cvSigmaChg(r.chg), cvPct(r.pct)],
        pickable: false,
      })),
    },
    {
      id: 's60',
      label: 'σ60',
      note: '60영업일 · 수준만',
      pickId: 'sigma250',
      rows: rows.map((r) => ({
        id: `s60-${r.tenor}`,
        label: r.tenor,
        cells: [cvSigma(r.sigma60), null, null],
        pickable: false,
      })),
    },
  ]

  const line = useMemo(
    () => [
      {
        id: metric,
        label: metric === 'sigma20' ? 'σ20' : 'σ250',
        values: rows.map((r) => (metric === 'sigma20' ? r.sigma20 : r.sigma250)),
      },
    ],
    [rows, metric],
  )

  /** 분포 띠는 **σ20 의 것**이다 — σ250 을 보고 있을 때는 안 그린다(남의 분포가 된다). */
  const band =
    metric === 'sigma20'
      ? {
          lo: rows.map((r) => r.p10),
          mid: rows.map((r) => r.median),
          hi: rows.map((r) => r.p90),
        }
      : null

  const cols = ['σ20', '전일대비', 'σ250', 'P10', '중앙값', 'P90', '분포 자리 %']
  const cells: HeatCell[][] = rows.map((r) => [
    { value: null, text: cvSigma(r.sigma20) },
    { value: null, text: cvSigmaChg(r.chg) },
    { value: null, text: cvSigma(r.sigma250) },
    { value: null, text: cvSigma(r.p10) },
    { value: null, text: cvSigma(r.median) },
    { value: null, text: cvSigma(r.p90) },
    //   [OWNER 커브 명세] 「remove the gray shading from 분포 자리 % — plain numbers」.
    //   앞 판은 이 칸에만 농도를 줬다(`value: r.pct`) — 명세가 그 회색을 **뜻 없는 음영**으로
    //   집었다. 값은 그대로, 칠만 뺀다.
    { value: null, text: cvPct(r.pct) },
  ])

  const views = [
    { id: 'sigma' as const, label: '만기별 σ' },
    { id: 'cone' as const, label: '콘' },
  ]
  const tr = trend.find((x) => x.tenor === coneTenor) ?? trend[0]
  /*  옛 `TimeSeries` 는 제 안에 창 단추(1Y·3Y)를 들고 있었다. 새 판은 **패널 머리**가 든다 —
      그림은 자료만 받는다(`PATTERNS.md` §4).
      ★★★ 창은 **날짜로** 자른다 — 점 수로 세면 안 된다. 옛 `sliceRange` 를 그대로 부른다
      (그 머리말의 실측: 점 수로 세면 드문 계열의 선이 창 한가운데서 시작한다).
      실측 2026-11-16: 252점으로 자르니 1Y 창이 **248점짜리 날짜 창과 엿새 어긋났다**. */
  const [trendRange, setTrendRange] = useState<RangeKey>('1Y')
  const trendPts = useMemo(
    () => (tr ? sliceRange(tr.dates.map((d, i) => ({ t: d, v: tr.values[i] ?? null })), trendRange) : []),
    [tr, trendRange],
  )
  const trendLast = [...trendPts].reverse().find((pt) => pt.v != null)?.v ?? null

  const viewToggle = (
    <SegmentedControl label="보기" value={view} onChange={(v) => setView(v as 'sigma' | 'cone')}>
      {views.map((v) => (
        <SegmentedControlItem key={v.id} value={v.id} label={v.label} />
      ))}
    </SegmentedControl>
  )
  const rulesDot = (
    <Tooltip content={rules}>
      <Text type="supporting" color="secondary" aria-label={rules}>
        i
      </Text>
    </Tooltip>
  )

  return (
    <div className="cv-body">
      <div className="cv-list">
        <DenseTable
          title="변동성"
          columns={[
            /*  폭은 **재서** 적는다(`PATTERNS.md` §열 폭). */
            { label: '수준 bp', width: 64 },
            { label: '전일대비', width: 68 },
            { label: '분포 자리 %', width: 88 },
          ]}
          groups={groups}
          checked={checked}
          onToggle={toggle}
          actions={rulesDot}
        />
      </div>

      <div className="cv-right">
        {view === 'cone' && cone ? (
          /* 콘 — x 는 측정 창(등간격) · 띠 = P25~P75(가운데 = 중앙값) · 가는 선 둘 =
             최소·최대 · 굵은 선 = 오늘. ⚠ 띠는 **채운 면이 아니라 가는 선 셋**이다
             (LWC 에 두 계열 사이를 채우는 계열이 없다 — `SeriesChart` 머리말). */
          <Panel
            title={`콘 — IRS ${cone.tenor}`}
            source={source}
            fill
            actions={
              <HStack gap={2} vAlign="center">
                {viewToggle}
                <SegmentedControl label="테너" value={coneTenor} onChange={setConeTenor}>
                  {cones.map((c) => (
                    <SegmentedControlItem key={c.tenor} value={c.tenor} label={c.tenor} />
                  ))}
                </SegmentedControl>
                {rulesDot}
              </HStack>
            }
          >
            <SeriesChart
              dates={[]}
              times={cone.steps.map((_, i) => i)}
              xLabels={cone.steps.map((st) => `${st.days}일`)}
              series={[
                { id: 'cone-today', label: '오늘', values: cone.steps.map((st) => st.today) },
                { id: 'cone-min', label: '최소', values: cone.steps.map((st) => st.min) },
                { id: 'cone-max', label: '최대', values: cone.steps.map((st) => st.max) },
              ]}
              band={{
                lo: cone.steps.map((st) => st.p25),
                mid: cone.steps.map((st) => st.p50),
                hi: cone.steps.map((st) => st.p75),
              }}
              digits={1}
              height="fill"
              label={`콘 IRS ${cone.tenor} · 창 ${cone.steps.length}`}
            />
            <Text type="supporting" color="secondary">
              {`트레일링 750일의 굴린 σ 분포 · n = ${cone.steps.map((st) => `${st.days}일 ${st.n}`).join(' · ')}${cone.steps.some((st) => st.n < 750) ? ' (750 미만은 있는 만큼)' : ''}`}
            </Text>
          </Panel>
        ) : (
          <Panel
            title="만기별 σ"
            source={source}
            fill
            actions={
              <HStack gap={2} vAlign="center">
                {viewToggle}
                <SegmentedControl
                  label="무엇을"
                  value={metric}
                  onChange={(v) => setMetric(v as 'sigma20' | 'sigma250')}
                >
                  <SegmentedControlItem value="sigma20" label="σ20" />
                  <SegmentedControlItem value="sigma250" label="σ250" />
                </SegmentedControl>
                {rulesDot}
              </HStack>
            }
          >
            <CurveSectionChart
              tenors={rows.map((r) => r.tenor)}
              series={line}
              band={band}
              digits={1}
              height="fill"
              label={`만기별 σ · ${metric === 'sigma20' ? 'σ20' : 'σ250'} · 테너 ${rows.length}`}
            />
            <Text type="supporting" color="secondary">
              {metric === 'sigma20'
                ? '점선 = P10 · P90, 가운데 실선 = 중앙값. 색이 없다 — σ 에는 좋/나쁨이 없다'
                : 'σ250 에는 분포 띠를 안 그린다 — 띠는 σ20 의 분포다'}
            </Text>
          </Panel>
        )}

        {/* 목업 07: 콘 아래 「σ20 추이」. 고른 테너 하나 · 1Y/3Y. */}
        {tr && (
          <Panel
            title={`σ20 추이 — IRS ${tr.tenor}`}
            source={`${asof} · bp`}
            fill
            actions={
              <SegmentedControl
                label="창"
                value={trendRange}
                onChange={(v) => setTrendRange(v as RangeKey)}
              >
                <SegmentedControlItem value="1Y" label="1Y" />
                <SegmentedControlItem value="3Y" label="3Y" />
              </SegmentedControl>
            }
          >
            {/*  끝 값은 **범례가 글자로** 적는다 — 옛 `TimeSeries` 는 머리줄에 적었고
                 LWC 는 캔버스에 그린다(`PATTERNS.md` §4). 단위까지 붙여 옛 글자와 맞춘다. */}
            <ChartLegend
              series={[
                {
                  id: `s20-${tr.tenor}`,
                  label: `σ20 ${tr.tenor}`,
                  last: trendLast == null ? undefined : `${cvSigma(trendLast)}bp`,
                },
              ]}
            />
            <SeriesChart
              dates={trendPts.map((pt) => pt.t)}
              series={[
                {
                  id: `s20-${tr.tenor}`,
                  label: `σ20 ${tr.tenor} (bp)`,
                  values: trendPts.map((pt) => pt.v),
                },
              ]}
              digits={1}
              height={180}
              label={`σ20 추이 IRS ${tr.tenor} · ${trendPts[0]?.t ?? '-'} ~ ${trendPts.at(-1)?.t ?? '-'} · ${trendPts.length}점`}
            />
          </Panel>
        )}

        <HeatTable
          title="만기별 σ · 분포 안의 자리"
          source={`기준 ${asof}`}
          info={rules}
          good="none"
          rowLabels={rows.map((r) => r.tenor)}
          colLabels={cols}
          cells={cells}
        />
      </div>
    </div>
  )
}
