'use client'

import {TipBox, TipRow} from '@/src/ui/chart/ChartTip'
import {seriesColorName} from '@/src/ui/finance/semantics'
import {HStack} from '@astryxdesign/core/HStack'
import {StackItem} from '@astryxdesign/core/Layout'
import {Button} from '@astryxdesign/core/Button'
import {Panel} from '@/src/ui/shell/Panel'
import * as stylex from '@stylexjs/stylex'
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl'
import {Text} from '@astryxdesign/core/Text'
import {VStack} from '@astryxdesign/core/VStack'
import {useMemo, useState} from 'react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {type RangeKey, sliceRange} from '@/src/ui/chart/range'
import type {FiccRow} from '@/lib/home'
import {type NativeUnit, normAxes, normUnitOf, rebase} from '@/lib/homefi'

/* 정규화 그림 — 켜진 줄을 **창 첫날 대비**로 눕혀 겹쳐 그린다.
 *
 * ★ 셈은 **옛 모듈 그대로**다: 창 자르기 `sliceRange`(날짜로 자른다 — 점 수로 자르면
 *   엿새 어긋난다) · 눕히기 `rebase` · 축 고르기 `normAxes`. 두 번째 판본을 안 만든다.
 * ★ 그리는 자는 **템플릿이 쓰는 recharts** 다(`dashboard` 템플릿 `ActiveUsersChart` 의
 *   설정 그대로: `CartesianGrid` 가로만 · 축선·눈금선 없음 · `type="linear"` ·
 *   `dot={false}` · 말풍선은 Astryx `Card`). 색은 `--color-data-categorical-*` 토큰.
 * ★ 축은 **쓰인 단위가** 정한다 — 금리(bp)와 가격(%)이 섞이면 왼쪽 bp · 오른쪽 %.
 *   한 축에 뭉개면 「3bp」와 「3%」가 같은 높이에 서서 그림이 거짓말을 한다.
 */

/** 명세의 열 중 **일곱**만 선다 — `1D`(일중 자료 없음) · `5Y·10Y`(덤프가 3년) 는 빼 둔다. */
const RANGES: readonly RangeKey[] = ['5D', '1M', '3M', '6M', 'YTD', '1Y', '3Y']

/** 계열 색 여덟 — Astryx 의 범주형 자료 토큰. 아홉째부터는 선이 구별이 안 된다. */
const SERIES_TOKENS = [
  'blue',
  'orange',
  'purple',
  'teal',
  'pink',
  'green',
  'cyan',
  'red',
] as const
const stroke = (i: number) =>
  `var(--color-data-categorical-${SERIES_TOKENS[i % SERIES_TOKENS.length]})`

/** 그림 칸 — 남는 키를 받되 **바닥 아래로는 안 내려간다.** 160 은 가로축 글자(20) 위에
 *  눈금 넷이 서는 가장 낮은 키다(실측 1440 · 그 아래부터 눈금이 둘로 준다). */
const PLOT = stylex.create({box: {minHeight: 160}})

/** 범례 점 — 선 색 그대로. 8px 원 하나라 부품이 없다(열지도 칸과 같은 통로). */
function Swatch({color}: {color: string}) {
  return (
    // astryx-ok: 계열색 점 — Astryx 에 「임의 색 점」 부품이 없다 (GAPS G6 와 같은 자리)
    <StackItem style={{background: color, width: 8, height: 8, borderRadius: '50%'}} />
  )
}

type Pt = {t: string; v: number | null}

export function NormChart({
  rows,
  calendars,
  onDrop,
}: {
  rows: readonly FiccRow[]
  calendars: Record<string, string[]>
  onDrop: (id: string) => void
}) {
  const [range, setRange] = useState<string>('1Y')

  const series = useMemo(
    () =>
      rows.map((r) => {
        const w = r.series as NonNullable<FiccRow['series']>
        const dates = calendars[w.cal] ?? []
        const native = w.native as NativeUnit
        const pts: Pt[] = dates.map((d, i) => ({t: d, v: w.v[i] ?? null}))
        const cut = sliceRange(pts, range as RangeKey)
        return {
          id: r.id,
          label: r.chartLabel ?? r.label,
          unit: normUnitOf(native),
          points: rebase(cut, native),
        }
      }),
    [rows, calendars, range],
  )

  /* 달력이 계열마다 다를 수 있다 ⇒ 날짜의 **합집합** 위에 세운다. 빈 날은 `null` 이고
     0 이 아니다 — 0 으로 채우면 없던 급락을 그린다. */
  const data = useMemo(() => {
    const byDate = new Map<string, Record<string, number | null | string>>()
    for (const s of series) {
      for (const p of s.points) {
        const row = byDate.get(p.t) ?? {t: p.t}
        row[s.id] = p.v
        byDate.set(p.t, row)
      }
    }
    return [...byDate.values()].sort((a, b) => String(a.t).localeCompare(String(b.t)))
  }, [series])

  const axes = useMemo(
    () => normAxes(rows.map((r) => (r.series as NonNullable<FiccRow['series']>).native)),
    [rows],
  )

  const picker = (
    /*  ★ `size="sm"` [F6 · 2026-11-30] — 칸이 **일곱**(5D~3Y)이라 기본 치수에서 320px 이고
        1200 에서 패널 오른쪽을 **45px 뚫었다**(글자 가드 `outside-panel`). 같은 화면의
        이웃 고르개(`_FactorHeat`)가 이미 `sm` 이라 생김새도 그쪽에 맞는다. */
    <SegmentedControl value={range} onChange={setRange} label="기간" size="sm">
      {RANGES.map((k) => (
        <SegmentedControlItem key={k} value={k} label={k} />
      ))}
    </SegmentedControl>
  )

  if (series.length === 0) {
    return (
      <Panel id="chart" title="Normalized Chart" actions={picker} fill>
        <Text type="supporting" color="secondary">계열 0 · 표의 체크박스로 고름</Text>
      </Panel>
    )
  }

  const from = String(data[0]?.t ?? '')
  const to = String(data[data.length - 1]?.t ?? '')
  //   머리의 기준일 자리 — 다른 패널의 `asof` 와 **같은 자리**다. 점 수는 ⓘ 로 간다.
  const span = data.length > 0 ? `${from} ~ ${to}` : ''
  /* 그림의 접근 이름 — **끝 값을 글자로** 싣는다. 캔버스/SVG 에 그린 수는 DOM 에 안 남아
     값 명세가 못 본다 ⇒ 안 적으면 옛 판에 있던 수가 「사라졌다」로 찍힌다. */
  const ends = series.map((s) => {
    const last = [...s.points].reverse().find((q) => q.v != null)
    return `${s.label} ${last?.v == null ? '-' : last.v.toFixed(1)}${s.unit}`
  })
  //   가름표는 ` / ` 다 — 홈 본문에 가운뎃점을 안 쓴다(자가 센다).
  const aria = `시계열 ${series.length}계열 / ${from} ~ ${to} / ${ends.join(' / ')}`

  return (
    /*  ★ 머리를 **다른 패널과 같은 꼴**로 [OWNER 2026-11-23]: 제목 왼쪽 · 기준일(여기서는
        창의 날짜 범위) 오른쪽 · 조작부(기간 탭)는 **그 오른쪽 같은 줄**. 앞 판은 날짜와
        기간 탭이 몸통 첫 줄에 있어서 이 패널만 머리가 한 줄 더 있었다. */
    <Panel
      id="chart"
      title="Normalized Chart"
      source={span}
      info={`${data.length}점`}
      actions={picker}
      fill
    >

      {/*  ★ 그림이 **남는 키를 받는다** [OWNER 2026-11-23 「1440 에서 구르는 칸은 다섯뿐」].
           앞 판은 `height={300}` 이 **못 박혀** 있어서 이 패널의 내용 키가 404px 로 고정이었고,
           1440 에서 열이 282px 밖에 못 줘서 **범례가 상자 밖으로 잘렸다**(실측: 넘침 122px).
           패널 몸통이 구르지 않으려면 그림이 **줄어들 줄 알아야** 한다 — 수가 아니라 자리다.
           ⚠ 바닥(`minHeight`)을 둔다 — 열이 아주 좁아지면 그림이 0 으로 접히는데, 그건
             「작게 보인다」가 아니라 **「없다」**로 읽힌다. */}
      <StackItem size="fill" xstyle={PLOT.box}>
      <VStack role="img" aria-label={aria} height="100%">
      <ResponsiveContainer width="100%" height="100%">
        {/*  ★★★ **위 여백이 18 이다 — 5 가 아니다** [F6 · 2026-11-30]. 아래 축 머리의
             단위 글자(`position: 'top'` · `offset: 8`)는 **그림판 «위»**에 선다. 5 로는
             그 글자가 SVG 꼭대기보다 **14px 높은 자리**에 그려져 통째로 잘렸다
             (실측 @1200x900: 글자 y=337 · svg 꼭대기 351 — 글자 가드 `clip-y`).
             26 = `offset` 16 + 글자 줄 상자 14 를 담는 수. ⚠ 18/offset 8 로는 그 글자가
             **맨 위 눈금(`135`)과 2px 겹쳤다** — 여백만 주고 `offset` 을 안 올리면
             글자가 눈금 쪽으로 내려앉는다(실측 2026-11-30, 두 번째 판).
             아래 여백 10 은 **x 눈금을 4px 내려** 왼쪽 맨 아래 y 눈금(`-45`)과의
             2px 겹침을 떼기 위한 것이다(`tickMargin` 과 한 벌). */}
        <LineChart data={data} margin={{top: 26, right: 10, left: 0, bottom: 10}}>
          <CartesianGrid horizontal vertical={false} stroke="var(--color-border)" />
          <XAxis
            dataKey="t"
            tick={{fontSize: 'var(--font-size-sm)', fill: 'var(--color-text-secondary)'}}
            axisLine={false}
            tickLine={false}
            //   ★ **64** [F6 · 2026-11-30] — 48 에서는 1920 에서 날짜 둘이 2px 겹쳤다
            //     (`2025-12-02`). 날짜가 열 글자라 48 은 글자 폭보다 좁았다.
            minTickGap={64}
            /*  ★ 눈금 글자를 **4px 더 내린다**(기본 8). 맨 왼쪽 날짜는 그림판 왼쪽 끝에
                서는데 그 자리에 왼쪽 축의 맨 아래 눈금(`-45`)이 있어 **2px 겹쳤다**
                (실측 @1920x1080). 가로로는 못 떼므로 **세로로** 뗀다. */
            tickMargin={12}
          />
          {axes.map((u, i) => (
            <YAxis
              key={u}
              yAxisId={u}
              orientation={i === 0 ? 'left' : 'right'}
              tick={{fontSize: 'var(--font-size-sm)', fill: 'var(--color-text-secondary)'}}
              axisLine={false}
              tickLine={false}
              width={44}
              /*  ★ 축 머리에 **단위**를 적는다 — 두 축이 설 때(`bp` 왼쪽 · `%` 오른쪽)
                  어느 쪽이 어느 단위인지 그림만 보고는 알 길이 없었다. 글자는 `normUnitOf`
                  가 낸 그것 그대로이고 여기서 새로 짓지 않는다. */
              label={{
                value: u,
                position: 'top',
                offset: 16,
                fill: 'var(--color-text-secondary)',
                fontSize: 'var(--font-size-sm)',
              }}
            />
          ))}
          <Tooltip content={<ChartTooltip />} cursor={{stroke: 'var(--color-border)'}} />
          {series.map((s, i) => (
            <Line
              key={s.id}
              yAxisId={s.unit}
              type="linear"
              dataKey={s.id}
              name={s.label}
              stroke={stroke(i)}
              strokeWidth={2}
              dot={false}
              connectNulls
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
      </VStack>
      </StackItem>

      {/*  범례 = **지우개**다. 켜진 것만 서므로 누르면 그 줄의 체크가 꺼진다.
           ★ 앞 판은 `Token` 이었는데 그 부품의 ×단추가 알약(20px)을 **4px 넘쳐**
             새 가로 넘침 자가 울렸다(실측 2026-11-23 · 아이콘과 무관하다). 칩 자체를
             누르는 `Button` 한 겹으로 바꾸면 넘침이 0 이고 과녁도 커진다. */}
      <HStack gap={2} wrap="wrap" vAlign="center">
        {series.map((s, i) => (
          /* 칩 글자는 **계열 이름 그대로** — 축 이름을 붙이면 옛 판의 `BSS 3Y` 가
             값 명세에서 사라진 글자로 찍힌다(실측). 축 이름은 축이 들고 있다.
             ★ 앞에 **그 선의 색점**을 단다 — 색이 없으면 범례가 「켜진 목록」일 뿐이라
               어느 선이 어느 이름인지 그림에서 못 잇는다. 색은 `stroke(i)` 한 곳에서
               오므로 선과 점이 **같은 차례의 같은 토큰**이다. */
          /*  ★ `size="sm"` 에서 **지우개 단추가 알약을 2px 넘친다**(실측 2026-11-23:
               알약 20 ← 내용 22 · `check_screens` 의 「가려서 못 닿음」). 그 넘침은 아이콘과
               무관하다(아이콘을 숨겨도 22). Astryx 부품 속을 덮지 않고 **프롭으로** 한 단
               키운다 — 범례는 누르는 물건이라 작은 쪽이 옳지도 않다. */
          <Button
            key={s.id}
            variant="ghost"
            size="sm"
            label={s.label}
            icon={<Swatch color={stroke(i)} />}
            onClick={() => onDrop(s.id)}
          />
        ))}
      </HStack>
    </Panel>
  )
}

/** 말풍선 — 템플릿과 같은 모양(Astryx `Card` 안에 한 줄씩). */
function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: {name?: string; value?: number | null; color?: string}[]
  label?: string | number
}) {
  if (!active || !payload?.length) return null
  return (
    <TipBox head={String(label ?? '')}>
      {payload.map((e, i) => (
        //   점 색은 **그 선의 색**이다 — 줄 번호가 색을 정하는 규약을 그대로 쓴다.
        <TipRow
          key={e.name}
          name={e.name ?? ''}
          value={e.value == null ? null : e.value.toFixed(1)}
          tone={seriesColorName(i)}
        />
      ))}
    </TipBox>
  )
}
