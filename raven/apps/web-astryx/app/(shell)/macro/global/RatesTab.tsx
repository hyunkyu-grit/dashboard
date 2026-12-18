'use client'

/* GLOBAL › Rates — 왼쪽 표 하나 · 오른쪽 그림 둘.
 *
 * ★★★ **이 조각은 셈하지 않는다.** 표에 서는 수와 범례에 서는 수는 전부 덤프의 열이다
 *   (`chart.rows[].d1·d1w·d1m·ytd·pct·changeBp[창]` — 분위는 **곁열**이다). 여기서 하는 일은
 *   ① 고른 줄을 모으고 ② 덤프가 준 `cuts[창]` 으로 배열을 자르고 ③ 「Change」 모드에서
 *   선을 그 창의 `base` 에 앉히는 것뿐이다. ③ 만 값에 손을 대는데 그건 **그림의 자리**
 *   이고 [OWNER] 「change = bp from the first point of the range, **taken from the dump
 *   history**」가 그 입력을 덤프로 못박아 둔 것이다. 범례의 글자는 `changeBp` 를 쓴다.
 *
 * ★★ **묶음 머리는 1920 에서만 선다** [OWNER D4]. 1440 에서는 본문 높이가 607px 이고
 *   줄 열여덟(30px) + 머리(30px) = 570px 이라 **37px 짜리 묶음 머리 여섯**(222px)을
 *   올릴 자리가 없다(합 792px > 607px). 그래서 좁을 때는 묶음을 **한 자리**로 접고
 *   줄 이름이 나라를 말한다(`US 2Y` · `KR 10Y`) — 이름에 이미 들어 있다.
 *   ⚠ 폭은 **마운트 뒤에** 재서 켠다(`ResizeObserver`). 서버에서 창 폭을 모르므로 첫
 *     그림은 늘 「좁은 쪽」이고, 그러면 수분화(hydration)가 어긋나지 않는다.
 *
 * ⚠ `DenseTable` 의 `max` 는 **여덟**(기본 `MAX_SERIES`)이다 — 계열색이 여덟 칸이다.
 */

import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl'
import {Text} from '@astryxdesign/core/Text'
import {useEffect, useMemo, useState} from 'react'
import {ChartLegend, type ChartSeries, SeriesChart} from '@/src/ui/chart/SeriesChart'
import {CurveSectionChart} from '@/src/ui/chart/CurveSectionChart'
import {type DenseGroup, DenseTable} from '@/src/ui/data/DenseTable'
import {PctCell} from '@/src/ui/data/PosBar'
import {Panel} from '@/src/ui/shell/Panel'
import {MISSING, type Good} from '@/lib/format'
import {GROUP_H, HEAD_H, ROW_H, fullBodyH} from '../_fit'
import {ChgCell} from '@/src/ui/data/ChgCell'
import {deltaText} from '../../home/now/_fmt'

/*  ⛔ 폭으로 가르던 `GROUPS_AT = 1700` 을 **버렸다** [OWNER 2026-11-24].
    묶음 머리가 드느냐는 **세로 자리**의 문제이고, 오너의 창은 1920 이지만 높이가
    **911** 이라 1080 기준의 「넓으면 묶음 머리」가 그 화면에서 265px 넘쳤다.
    ⇒ 아래 `plan()` 이 **잰 높이에서** 묶음 머리와 줄 수를 같이 정한다. */

/** 창 토글 — 덤프의 `chart.ranges` 와 같은 자이고 글자만 여기 있다. */
const RANGES = [
  {id: '3m', label: '3M'},
  {id: '1y', label: '1Y'},
  {id: '3y', label: '3Y'},
] as const
type RangeId = (typeof RANGES)[number]['id']

const MODES = [
  {id: 'level', label: '수준'},
  {id: 'change', label: '변화'},
] as const
type ModeId = (typeof MODES)[number]['id']

/** 나라 묶음 머리 — `groupOrder`(page.tsx `GROUP_ORDER`)의 영어 열쇠를 화면 글자로.
 *  ★ 나라 **이름**은 이제 `docs/LABEL_RULE.md` §3 에 있다(2026-11-30 에 더해졌다) —
 *    「QUEUED TO INTEGRATOR」라 적어 둔 앞 판의 글이 낡았다.
 *
 *  ★★★ **여섯째 열쇠가 빠져 있었다**(2026-12-01 리뷰). `?? g` 폴백이라 화면에
 *    `vs Korea` 가 **영어 그대로** 섰는데 `tools/check_label_rule.py` 는 **초록**이었다 —
 *    그 자는 리터럴을 세지 폴백이 무엇을 내는지 못 본다. ⇒ 열쇠를 **다 적는다.**
 *    `groupOrder` 에 글자를 더하는 사람은 **여기도 더한다.** */
const GROUP_LABEL: Record<string, string> = {
  'United States': '미국',
  Eurozone: '유로존',
  Japan: '일본',
  'United Kingdom': '영국',
  Korea: '한국',
  'vs Korea': '한국 대비',
}

/** 표의 한 줄 — **글자는 서버가 짓고** 여기서는 색만 입힌다. */
export type RateRowView = {
  id: string
  label: string
  group: string
  unit: '%' | 'bp'
  /** 수준 글자. 스프레드는 bp, 금리는 % 다 — 서버가 단위를 보고 지었다. */
  lastText: string
  d1: number | null
  d1w: number | null
  d1m: number | null
  ytd: number | null
  pct: number | null
  /** 그 줄의 기준일. 묶음 머리의 덧말이 이것으로 「as of …」 를 적는다. */
  asof: string | null
  /** **넓은 창에서만** 서는 줄인가. */
  wide: boolean
  /** 그 줄의 기준일이 **가장 새 줄보다 뒤처졌으면** 그 날짜. 같으면 `null`. */
  staleAt: string | null
  /** 줄 전체의 ⓘ — 원천·다리·공유일수. */
  tip: string
  /** 변화 칸의 좋/나쁨. 금리는 `down`(내리면 좋다) · **스프레드는 `none`**(색 없음). */
  good: Good
}

export type CurveCountry = {
  id: string
  label: string
  asof: string
  /** `axis` 와 **같은 길이**. 못 받은 테너는 `null` — 그림이 건너뛴다. */
  today: (number | null)[]
  prior: (number | null)[]
  m1: (number | null)[]
  priorFrom: string | null
  m1From: string | null
}

export function RatesTab({
  rows,
  chart,
  curve,
  groupOrder,
  source,
  chartSource,
  curveSource,
  crossNote,
  spreadNote,
}: {
  rows: readonly RateRowView[]
  chart: {
    dates: readonly string[]
    cuts: Record<string, number>
    series: readonly {
      id: string
      label: string
      unit: '%' | 'bp'
      axis: 'left' | 'right'
      values: readonly (number | null)[]
      base: Record<string, number | null>
      /** 창마다 **마지막 − 첫**(bp) — 「Change」 모드 범례의 글자. */
      changeText: Record<string, string>
      /** 「Level」 모드 범례의 글자. */
      lastText: string
    }[]
  }
  curve: {axis: readonly string[]; countries: readonly CurveCountry[]}
  groupOrder: readonly string[]
  source: string
  chartSource: string
  curveSource: string
  crossNote: string
  spreadNote: string
}) {
  const [checked, setChecked] = useState<string[]>(['us-10y', 'kr-10y'])
  const [range, setRange] = useState<RangeId>('1y')
  const [mode, setMode] = useState<ModeId>('level')
  const [country, setCountry] = useState<string>(curve.countries[0]?.id ?? 'us')
  /** 창 높이 — 서버는 모른다. 첫 그림은 **가장 좁은 쪽**(0)이고 마운트 뒤에 잰다. */
  const [vh, setVh] = useState(0)
  useEffect(() => {
    const read = () => setVh(window.innerHeight)
    read()
    window.addEventListener('resize', read)
    return () => window.removeEventListener('resize', read)
  }, [])

  const toggle = (id: string) =>
    setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))

  /*  ★★★ **드는 만큼 세운다** — 창 높이에서 셈하고, 셈에 쓰는 수는 **전부 실측**이다
      [OWNER 2026-11-24]. 2026-11-24 `probe` 로 Rates 판을 갈라 재니:
        표 머리 **30** · 묶음 머리 **37** · 줄 **30** · 표를 감싼 칸이 표보다 **13px 작다**
      ⇒ `need(g, n) = 30 + 37g + 30n` 이고 `need ≤ 몸통` 이면 든다.
      ⚠ 그 13px 은 **화면의 빈자리가 아니라 자의 눈금 오차**였다 — `FIT.table` 의 flex 가
        표를 감싼 칸을 표보다 13px 짧게 잡는데, 자가 직계 자식만 재서 그만큼을 빈자리로
        셌다. 자를 고쳤다(`tools/check_global_layout.py` — 자손 전부를 훑는다). **자가
        틀린 자리에서 줄을 빼면 화면이 더 나빠진다**: 그 13 을 믿고 ② 로 갔다가 4px
        넘쳤고, 되짚어 보니 ③ 이 처음부터 들었다.

      사다리 — **키가 큰 쪽부터** 보고 드는 첫 칸을 쓴다(자리를 남기지 않는다):
        ① 나라 묶음 여섯 + 스무 줄   852   (몸통 869 = 창 1080 에서 든다 · 빈 17)
        ② 큰 묶음 **둘** + 스무 줄    704   (몸통 700 에 **4px 안 든다**)
        ③ 묶음 하나 + 스무 줄         667   (몸통 **700** = 창 **911** 에서 든다 · 빈 33)
        ④ 묶음 하나 + 스무 줄       607   (몸통 599 에 8px 안 든다)
        ⑤ 묶음 하나 + 열일곱 줄       577   (몸통 599 = 창 810 에서 든다 · 빈 22)
      ⚠ ① 이 1920 에서 못 드는 까닭은 **폭이 아니라 높이**다 — 오너 창의 innerHeight 는
        911 이고 몸통이 700px 이다. 1080 이었으면 ① 이 들었다. 폭으로 가르던 옛 규칙
        (`GROUPS_AT = 1700`)이 그래서 틀렸다.
      ⚠ ② 의 「큰 묶음 둘」은 한 나라의 수준·커브(`Rates`)와 **원화 대비 스프레드**
        (`vs Korea`)로 가른 것이다 — 데스크가 다르게 읽는 두 축. 지금 두 창에서는
        ② 가 안 뽑히지만(911 에 4px 모자란다) 그 사이 높이의 창을 위해 남겨 둔다.
      ⚠ 줄을 뺄 차례는 **넓은 창 전용 둘(`US 3Y`·`KR 5Y`) 먼저**, 그다음 `US 5Y` 다
        — 미 커브는 2Y·10Y·30Y 와 10Y-2Y 가 지고 5Y 가 그중 가장 덜 실린다.
        **한국·vs Korea 줄은 어느 칸에서도 안 뺀다.**
      ⚠ `DenseTable` 은 묶음마다 머리를 **반드시** 세운다(빈 이름표로도 37px — 실측).
        그 한 줄은 `src/ui/data/DenseTable.tsx` 라 이 단계의 허용 파일이 아니다 ⇒
        공유 단계의 숙제. 들면 ⑤ 가 스무 줄로 올라간다(머리 0 ⇒ 630 ≤ 599 는 아니니
        1440 은 열아홉까지다). */
  const DROP_LAST = 'us-5y'
  const plan = useMemo(() => {
    const body = fullBodyH(vh)
    const noWide = rows.filter((r) => !r.wide)
    const fewer = noWide.filter((r) => r.id !== DROP_LAST)
    const need = (g: number, n: number) => HEAD_H + g * GROUP_H + n * ROW_H
    const ladder = [
      {rows, mode: 'country' as const, g: groupOrder.length},
      {rows, mode: 'coarse' as const, g: 2},
      {rows, mode: 'one' as const, g: 1},
      {rows: noWide, mode: 'one' as const, g: 1},
      {rows: fewer, mode: 'one' as const, g: 1},
    ]
    const last = ladder[ladder.length - 1]
    if (vh === 0) return last
    return ladder.find((c) => need(c.g, c.rows.length) <= body) ?? last
  }, [rows, groupOrder, vh])
  const shown = plan.rows

  const columns = [
    {label: '종가', kind: 'rate' as const},
    {label: '1D', kind: 'bp' as const},
    {label: '1W', kind: 'bp' as const},
    {label: '1M', kind: 'bp' as const},
    {label: 'YTD', kind: 'bp' as const},
    /*  ★ **132px 이다 — 80 도 120 도 아니다.** 실측 2026-11-23: `PctCell` 은 수(「81.8%」
        잉크 42) + 틈 6 + 띠 **48** + 칸 여백 20 = **116px** 을 요구하고, 80 에서는 수가
        **다섯 줄로 접혀** 줄 키가 30 → **109px** 이 됐다(스무 줄이 2,008px). 램프의
        `pct`(80)는 띠가 없는 칸의 수이므로 이 칸에는 안 맞는다.
        ★★★ **120 → 132 (2026-11-24)**: 자료가 `JP-KR 10Y` 를 1년 **최고점**으로 밀어
        「**100.0%**」가 떴고, 120 에서 그 한 줄만 30 → **49px** 로 접혔다(실측). 네 글자
        (`93.4%`)까지만 들던 폭이었다 — 분위는 **0.0 에서 100.0 까지** 가고 그 양 끝이
        가장 드물게 나타나므로, 흔한 값으로 폭을 맞추면 **드문 날에만 접힌다.**
        ⚠ 다음 사람에게: 이 칸의 폭은 「오늘 보이는 가장 긴 수」가 아니라 **값의 치역**
          (`100.0%`)으로 잡아라. 그게 이 자리를 두 번 틀리게 만든 뿌리다. */
    {label: '1년 자리', width: 132, kind: 'pct' as const, help: RANGE_HELP},
  ]

  /*  ★★★ S4c [ChgCell] 이 줄은 **전부 금리·스프레드**다(sovereign 수익률과 vs Korea 차) —
   *  s4_common.md 가 못박은 규칙대로 **`ofRate` 기본값(참)을 그대로 쓴다** ⇒ % 줄이
   *  안 선다. 수는 전과 **같다**(`Delta` 가 짓던 그 bp 글자를 `ChgCell` 이 그대로 짓는다). */
  const cells = (r: RateRowView) => [
    <Text key="l" hasTabularNumbers>
      {r.lastText}
    </Text>,
    <ChgCell key="d1" abs={r.d1} absText={deltaText(r.d1, 1)} good={r.good} split="abs" />,
    <ChgCell key="d1w" abs={r.d1w} absText={deltaText(r.d1w, 1)} good={r.good} split="abs" />,
    <ChgCell key="d1m" abs={r.d1m} absText={deltaText(r.d1m, 1)} good={r.good} split="abs" />,
    <ChgCell key="ytd" abs={r.ytd} absText={deltaText(r.ytd, 1)} good={r.good} split="abs" />,
    <PctCell key="pct" pct={r.pct} label={`${r.label} 1년 범위 안의 자리`} />,
  ]

  /** 좁을 때 묶음 머리 하나가 드는 **기준일 글자** — 가장 새 날과 뒤처진 날을 같이 적는다.
   *  ⚠ 세는 것은 **실제로 선 줄**(`narrow`)이다. `rows` 로 세면 한 줄을 뺀 창에서
   *    「18 series」라 적고 열일곱이 서서 **화면이 거짓말을 한다**(실측에서 그랬다). */
  const asofNote = useMemo(() => {
    const days = [...new Set(shown.map((r) => r.asof).filter((x) => !!x))].sort()
    const n = `${shown.length} of ${rows.length} series`
    if (days.length === 0) return n
    const tail = days.length > 1 ? ` (oldest ${days[0]})` : ''
    return `${n} · as of ${days.at(-1)}${tail}`
  }, [shown, rows])

  /*  묶음 — 넓으면 나라마다 하나, 좁으면 **한 자리**로 접는다(머리 한 줄만 선다).
      ⚠ `DenseTable` 은 묶음마다 머리를 세우므로 「머리 0줄」은 이 부품으로 못 만든다.
        한 자리로 접으면 머리가 **한 줄**이고 그것이 이 폭에서 드는 최소다. */
  const groups: DenseGroup[] = useMemo(() => {
    const view = (r: RateRowView) => ({
      id: r.id,
      label: r.label,
      cells: cells(r),
      /*  ⛔ **뒤처진 날짜 꼬리를 안 단다**(2026-11-24). 이름 칸에 「EZ 2Y 2026-11-19」로
          붙으면 `DENSE_LABEL_CAP`(136px)을 넘어 **다섯 줄이 두 줄로 접혔다** — 자료가
          11-23 으로 넘어가며 뒤처진 줄이 하나에서 다섯으로 는 날 드러났다.
          기준일은 **묶음 머리의 덧말**(`as of …`)과 **줄 말풍선**(창마다 닻 날짜)이
          이미 적는다 ⇒ 글자를 잃지 않고 접힘을 없앴다. */
      tip: r.tip,
    })
    /** 그 묶음에 든 줄들의 기준일 — 나라마다 최신일이 달라 묶음별로 적는 쪽이 참이다. */
    const note = (mine: RateRowView[]) => {
      const days = [...new Set(mine.map((r) => r.asof).filter((x) => !!x))].sort()
      return days.length ? `as of ${days.join(' / ')}` : undefined
    }
    if (plan.mode === 'one') {
      return [{id: 'all', label: '금리', note: asofNote, rows: shown.map(view)}]
    }
    if (plan.mode === 'coarse') {
      //   ★ 둘로 자르는 자리 = **원화 대비 스프레드인가**. 나라 묶음 이름을 쓰지 않는다.
      const vs = shown.filter((r) => r.group === 'vs Korea')
      const own = shown.filter((r) => r.group !== 'vs Korea')
      return [
        {id: 'own', label: '금리', note: note(own), rows: own.map(view)},
        {id: 'vs', label: '한국 대비', note: note(vs), rows: vs.map(view)},
      ].filter((g) => g.rows.length > 0)
    }
    return groupOrder.map((g) => {
      const mine = shown.filter((r) => r.group === g)
      //   ★ 묶음 머리의 덧말이 **그 묶음의 기준일**이다 — 패널의 출처 줄을 뺀 자리를
      //     이 글자가 받는다(아래 ★★★). 나라마다 최신일이 달라서 묶음별로 적는 쪽이
      //     한 줄로 묶는 것보다 참이다.
      return {id: g, label: GROUP_LABEL[g] ?? g, note: note(mine), rows: mine.map(view)}
    })
  }, [shown, plan.mode, groupOrder, asofNote])

  const cut = chart.cuts[range] ?? 0
  const dates = useMemo(() => chart.dates.slice(cut), [chart.dates, cut])

  /*  그림에 설 계열 — 고른 것만. 차례가 색을 정한다(끄고 켜도 남은 색이 안 바뀐다). */
  const picked = useMemo(
    () => checked.map((id) => chart.series.find((s) => s.id === id)).filter((s) => !!s),
    [checked, chart.series],
  )

  const lines: ChartSeries[] = useMemo(
    () =>
      picked.map((s) => {
        const win = s.values.slice(cut)
        if (mode === 'level') {
          return {id: s.id, label: s.label, values: win, axis: s.axis}
        }
        /*  「Change」 — 창의 **첫 값**(덤프의 `base`)에 선을 앉힌다. %계열은 bp 로
            옮기고(×100) bp 계열은 그대로다 ⇒ 두 단위가 **한 축(bp)** 으로 모인다. */
        const b = s.base[range]
        const k = s.unit === '%' ? 100 : 1
        return {
          id: s.id,
          label: s.label,
          values: b == null ? win.map(() => null) : win.map((v) => (v == null ? null : (v - b) * k)),
          axis: 'right' as const,
        }
      }),
    [picked, cut, mode, range],
  )

  const legend = useMemo(
    () =>
      picked.map((s) => ({
        id: s.id,
        label: s.label,
        last: mode === 'level' ? s.lastText : s.changeText[range],
      })),
    [picked, mode, range],
  )

  const pick = curve.countries.find((c) => c.id === country) ?? curve.countries[0]
  const curveLines: ChartSeries[] = pick
    ? [
        {id: 'today', label: `오늘 ${pick.asof}`, values: pick.today},
        {id: 'prior', label: `전일 ${pick.priorFrom ?? MISSING}`, values: pick.prior},
        {id: 'm1', label: `1M 전 ${pick.m1From ?? MISSING}`, values: pick.m1},
      ]
    : []

  return (
    <HStack gap={2} vAlign="stretch" height="100%">
      <VStack gap={2} width={TABLE_W} height="100%">
        {/*  ⚠ 출처 줄을 빼 봤지만 **한 px 도 안 줄었다**(실측: 몸통 599 → 599) — `Panel` 의
             머리는 출처가 없어도 같은 키다. 그래서 되돌렸다. 기준일은 머리의 출처 줄과
             **묶음 머리의 덧말**과 **줄의 뒤처짐 꼬리** 셋이 적는다. */}
        <DenseTable
          id="macro.rates"
          noClip
          title="금리"
          source={source}
          columns={columns}
          groups={groups}
          checked={checked}
          onToggle={toggle}
        />
      </VStack>

      <StackItem size="fill">
        <VStack gap={2} height="100%">
          <Panel
            id="macro.rates.chart"
            title="그림"
            source={chartSource}
            fill
            actions={
              <HStack gap={2} vAlign="center">
                <SegmentedControl
                  label="기간"
                  value={range}
                  onChange={(v) => setRange(v as RangeId)}
                >
                  {RANGES.map((r) => (
                    <SegmentedControlItem key={r.id} value={r.id} label={r.label} />
                  ))}
                </SegmentedControl>
                <SegmentedControl label="보기" value={mode} onChange={(v) => setMode(v as ModeId)}>
                  {MODES.map((r) => (
                    <SegmentedControlItem key={r.id} value={r.id} label={r.label} />
                  ))}
                </SegmentedControl>
              </HStack>
            }
          >
            <ChartLegend series={legend} onRemove={toggle} />
            <SeriesChart
              dates={dates}
              series={lines}
              digits={mode === 'level' ? 3 : 1}
              height="fill"
              label={`Chart ${lines.length} series · ${dates[0] ?? MISSING} ~ ${dates.at(-1) ?? MISSING} · ${mode}`}
            />
          </Panel>

          <Panel
            id="macro.rates.curve"
            title="수익률곡선"
            source={curveSource}
            info={`${crossNote} ${spreadNote}`}
            fill
            actions={
              <SegmentedControl
                label="나라"
                value={country}
                onChange={(v) => setCountry(v as string)}
              >
                {curve.countries.map((c) => (
                  <SegmentedControlItem key={c.id} value={c.id} label={c.label} />
                ))}
              </SegmentedControl>
            }
          >
            <ChartLegend series={curveLines.map((l) => ({id: l.id, label: l.label}))} />
            <CurveSectionChart
              tenors={curve.axis}
              series={curveLines}
              digits={3}
              height="fill"
              label={`Yield Curve ${pick?.label ?? MISSING} · Today / Prior day / 1M ago · ${curve.axis.length} tenors`}
            />
          </Panel>
        </VStack>
      </StackItem>
    </HStack>
  )
}

/** 1Y Range 열 머리의 ⓘ — 뜻을 열 이름이 아니라 말풍선이 적는다(열이 좁다). */
const RANGE_HELP =
  '최근 250 관측 안에서의 자리 · (종가 − 최저) / (최고 − 최저). 0% 가 최저, 100% 가 최고다.'

/** 왼쪽 표의 폭 — 수는 `src/ui/data/cols.ts` 의 램프에서 나오고(`1Y Range` 만 실측)
 *  여기서 더한다: 체크 36 + 이름 136 + Last 72 + bp 88x4 + Range **132** = **728**
 *  · 물받이 26 ⇒ **754**.
 *  ⚠ 2026-11-24: `Range` 가 120 → 132 로 넓어졌는데 이 수를 740 에 두니 물받이가
 *    26 → 12 로 줄었다(합계가 안 맞는 주석이 남는 것이 더 나쁘다 — 다음 사람이 그
 *    주석을 믿고 열을 더한다). 합을 다시 세고 올렸다. */
const TABLE_W = 754
