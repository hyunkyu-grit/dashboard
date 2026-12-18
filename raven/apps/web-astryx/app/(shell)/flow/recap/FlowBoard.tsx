'use client'

import {HStack, StackItem} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {ToggleButton, ToggleButtonGroup} from '@astryxdesign/core/ToggleButton'
import {VStack} from '@astryxdesign/core/VStack'
import {useMemo} from 'react'
import {regimeBands, regimeRuleText} from '@/lib/flowmonitor'
import {RangePlot, type RangePlotRow} from '@/src/ui/chart/RangePlot'
import {ChartLegend, SeriesChart} from '@/src/ui/chart/SeriesChart'
import {RANGES, type RangeKey, rangeFits, rangeStart} from '@/src/ui/chart/range'
import {type DenseGroup, DenseTable} from '@/src/ui/data/DenseTable'
import {Columns} from '@/src/ui/shell/Columns'
import {Panel} from '@/src/ui/shell/Panel'
import {useStickyList, useStickyOne} from '@/src/ui/shell/sticky'
import {MISSING, signed} from '@/lib/format'
import type {
  DetailSeries,
  FlowMonitorView,
  MonGroup,
  MonRowView,
} from '@/app/(shell)/flow/_data'
import {alignTo} from '../_align'
import {MONITOR_COLUMNS} from '../_columns'
import {More, RAIL_W, ROW_H, dotPanelH, fullFit, useAvail} from '../_fit'
import {PosRuler, ScoreCell} from '../_viz'

/* 수급 — **승인 목업 `FLOW.dc.html` 의 네 판** [conform(flow) · 2026-12-01].
 *
 * ── 목업의 판 넷, 그리고 어디에 섰나 ───────────────────────────────────────
 * ① 이름 없는 **고르개 띠** — 맨 위 한 줄 전폭. `3선 / 10선 / 현물` 토글 + 「합산:」 글.
 *    ⚠ 목업의 칩은 **일곱**이다(`3선 · 10선 · 3/5/10/20/30년 현물`). 테너별 현물 축은
 *      창고에 **없다** — 현물 묶음의 보기는 `one` 하나다(`MonGroup.rows`) ⇒ 토글은
 *      **셋**이고 그 셋은 [OWNER 2026-12-01 11:10 §7.1] 이 「유지」라 못 박은 것이다.
 * ② **Investor Monitor** — 왼쪽, 줄 둘을 통째로 차지. 목업의 일곱 열을 그대로 세운다
 *    (흐름 1주·1개월·3개월이 **돌아왔다** — 목업이 표에 두었다).
 * ③ **Position - Dot Plot** — 오른쪽 위. 앞 판의 `Flow Score`(창 z 순위)가 **자리를
 *    내준다**: 창 z 는 이제 ② 의 세 열이 그린다 ⇒ 같은 수가 두 번 서지 않는다(MECE).
 * ④ **Cumulative 60D and Daily** — 오른쪽 아래. 위 = 60일 누적(선) · 아래 = 일별(막대).
 *
 * ★★★ **우위 음영은 누적 그림 «안»에 있다** [OWNER 2026-12-01 11:10 §7.1].
 *   그 결정이 §7 의 「띠로 칠하지 않는다」를 **뒤집는다**. 음영은 ④ 의 **윗칸**(누적)에서
 *   영선과 누적선 사이를 칠한다 — 목업의 누적칸에는 음영이 **없고**(실측: 폴리라인 둘 +
 *   회색 눈금 + 회색 영선뿐) 초록/빨강 250개는 **아랫칸의 일별 막대**다. 즉 이 음영은
 *   목업에 더하는 것이고, 오너가 더하라 한 것이다.
 *   ⚠ **색은 중립 한 가지로 남는다** — `chart-reference-grey` 가드가 `fill={{token}}` 을
 *     회색 여섯 중 하나로 묶는다(`--color-border`). 좋/나쁨 두 틴트는 그 가드와
 *     `bandSeries.ts` 머리말을 같이 고쳐야 열린다(대기줄). ⇒ 뜻은 **자리**(영선 위/아래)와
 *     **글자**가 지고 색이 지지 않는다 — GS·Citi 가 「BUYING ↑」을 글자로 적는 그 어법이다.
 *
 * ★★★ **「합」은 축 안에서만 한다** — 3선+10선 은 10년등가로 합치고, 선물과 현물은
 *   **한 수로 안 합친다**(단위 계약↔억원 · 주체 축에서 겹치는 이름이 외국인·은행 둘뿐 ·
 *   테너별 DV01 이 창고에 없다 — `spec/flow.md` Q-1 미결). `guards/flow-axis.test.ts`
 *   여섯이 이 글이 아니라 **코드의 모양**을 본다(주석을 지우고 읽는다).
 *
 * ★★★ **왼쪽 판은 화면 바닥까지 선다** [lane-c · 2026-12-02 — 앞 판을 뒤집었다].
 *   앞 판은 「빈 흰 자리 없다」를 좇아 판 키를 **줄 수**로 지었다(`VStack height={monH}`).
 *   그러면 줄이 여덟인 이 화면은 **절반에서 끝나고** 줄이 열셋인 `flow/holdings` 는 거의
 *   다 차서, **같은 코드가 자료 때문에 다른 화면**이 됐다. 두 화면을 한 쌍으로 보라는
 *   요구가 그것보다 늦고 세다 ⇒ 둘 다 `StackItem size="fill"` 로 바닥까지.
 *   ⚠ 대가는 판 **안** 아래의 빈자리다 — 앞 판 주석이 「잰 빈자리를 못 재는 빈자리로
 *     옮긴 셈」이라 적은 그 맞바꿈의 **반대 방향**이고, 이번엔 눈에 보이는 쪽을 골랐다.
 * ★ 왼쪽 폭은 **두 화면이 같은 상수**(`_fit.RAIL_W`)다 — 까닭은 그 상수의 머리말에.
 */

/** 그림의 기간 램프 — **켠 것 중 가장 얕은 원천**이 받는 것만 선다(아래 `fits`). */
const RANGE_KEYS: readonly RangeKey[] = ['3M', '6M', 'YTD', '1Y', '3Y']

/** 토글 셋 — 축이 아니라 **계기**다. `3선`·`10선` 은 선물의 두 다리, `현물` 은 현물 묶음. */
const LEGS = [
  {id: '3선', label: '3선'},
  {id: '10선', label: '10선'},
  {id: '현물', label: '현물'},
] as const

/** 그림에 서는 계열의 상한 — `DESIGN_SPEC` §11. */
const MAX_SERIES = 8

/** 줄이 사는 **축**. 두 축의 수는 **한 번도 안 더한다** — 그 금지가 코드로 서는 자리다. */
type PickAxis = 'fut' | 'cash'

type Pick = {
  axis: PickAxis
  id: string
  label: string
  unit: string
  row: MonRowView
  detail: DetailSeries
}

const AXIS_LABEL: Record<PickAxis, string> = {fut: '국채선물', cash: '국고 현물'}

export function FlowBoard({view}: {view: FlowMonitorView}) {
  const fut = view.groups.find((g) => g.id === 'fut') ?? null
  const cash = view.groups.find((g) => g.id === 'cash') ?? null

  const [legs, setLegs] = useStickyList('flow.recap.legs', ['3선', '10선'])
  //   하나도 안 켜면 **빈 화면이 된다** ⇒ 직전 상태를 지킨다(토글이 0 이 되는 것을 막는다).
  const on = legs.length > 0 ? legs : ['3선', '10선']
  const futMode =
    on.includes('3선') && on.includes('10선')
      ? 'sum'
      : on.includes('3선')
        ? 'near'
        : on.includes('10선')
          ? 'far'
          : null
  const cashOn = on.includes('현물')

  /*  묶음 → 줄. 선물은 보기가 토글에서 나오고 현물은 보기가 하나다. */
  const futRows = futMode && fut ? (fut.rows[futMode] ?? []) : []
  const cashRows = cashOn && cash ? (cash.rows.one ?? []) : []
  const futUnit = futMode === 'sum' ? `10년등가 ${fut?.unit ?? '계약'}` : (fut?.unit ?? '계약')
  const cashUnit = cash?.unit ?? '억원'
  const pdIds = new Set(cash?.pdIds ?? [])

  const [checked, setChecked] = useStickyList('flow.recap.rows', ['외국인'])
  const all = [...futRows, ...cashRows]

  /*  ★★★ **축마다 제 기준일** (`OWNER_RULES` §6 「패널마다 제 기준일을 적고 기준일 다른
      패널끼리 빼지 않는다」). 앞 판은 네 자리에서 `fut?.asof ?? cash?.asof` 였고, 그러면
      **현물만 켠 날에도 선물 날짜**가 찍히고 둘을 같이 켠 날에는 **현물 줄에 선물 날짜**가
      찍힌다. 실측 2026-12-08: 선물 `flow_futures` 마지막 **2026-12-07** ↔ 현물 `se.to`
      (= `flow_daily`) **2026-12-04** — **사흘 차**다. 잠복이 아니라 오늘 서 있는 거짓이다.
      ⇒ 켠 축의 날짜만 적고, 둘이 켜져 있고 **다르면 둘 다** 적는다. 같으면 하나로 적는다. */
  const axisAsof = (() => {
    const a = futMode ? (fut?.asof ?? null) : null
    const b = cashOn ? (cash?.asof ?? null) : null
    if (a != null && b != null) return a === b ? a : `${a} (선물) · ${b} (현물)`
    return a ?? b ?? MISSING
  })()
  const live = checked.filter((id) => all.some((r) => r.id === id))
  const picked = live.length > 0 ? live : all.length > 0 ? [all[0]!.id] : []
  const toggle = (id: string) =>
    setChecked(
      picked.includes(id)
        ? picked.filter((x) => x !== id)
        : picked.length >= MAX_SERIES
          ? picked
          : [...picked, id],
    )

  /*  고른 줄 — **그 줄이 사는 묶음에서** 계열을 꺼낸다(단위가 줄마다 다를 수 있다). */
  const picks: Pick[] = useMemo(() => {
    const out: Pick[] = []
    const take = (
      axis: PickAxis,
      g: MonGroup | null,
      mode: string,
      rows: MonRowView[],
      unit: string,
    ) => {
      if (!g) return
      for (const r of rows) {
        if (!picked.includes(r.id)) continue
        const d = g.detail[mode]?.[r.id]
        if (d) {
          out.push({axis, id: r.id, label: r.label, unit: r.rawUnit ? r.unit : unit, row: r, detail: d})
        }
      }
    }
    if (futMode) take('fut', fut, futMode, futRows, futUnit)
    take('cash', cash, 'one', cashRows, cashUnit)
    return out
  }, [fut, cash, futMode, futRows, cashRows, futUnit, cashUnit, picked])

  /* ── 그림의 날짜축 — 고른 계열의 날짜를 **합집합**으로 ───────────────────── */
  const [range, setRange] = useStickyOne<RangeKey>('flow.recap.range', '1Y', [...RANGE_KEYS])
  const chart = useMemo(() => {
    const union = new Set<string>()
    for (const p of picks) for (const d of p.detail.dates) union.add(d)
    const axis = [...union].sort()
    /*  ⬜ **여기 결함이 하나 산다 — 고치는 것은 이 판이 아니다**(리뷰 2026-11-30·12-01).
        `v: 0` 짜리 점을 넘기므로 `rangeFits` 의 「값이 있는 점이 둘 이상인가」가 **원리상
        못 걸린다** — 날짜만 보고 길이를 재는 셈이다. 그리고 축이 **합집합**이라 기간은
        「켠 것 중 가장 **깊은** 원천」을 따라간다(머리말이 적은 「가장 얕은」이 아니다):
        현물만 켜면 1Y 가 끝이지만 선물과 같이 켜면 `3Y` 가 선다.
        ⇒ 고치려면 **축마다** 기간을 재고(`chart.blocks` 가 이미 축을 안다) 그중 짧은 쪽을
          쓰며, 점의 `v` 에 **진짜 값**을 넣어야 한다. 자리를 옮긴 뒤에도 살아남은 결함이라
          여기 적어 둔다 — 다음 사람이 다시 찾아내지 않게. */
    const pts = axis.map((t) => ({t, v: 0}))
    const fits = RANGE_KEYS.filter((k) => rangeFits(pts, k))
    const key = fits.includes(range) ? range : (fits[fits.length - 1] ?? '1Y')
    const from = rangeStart(pts, key)
    const dates = from == null ? axis : axis.filter((d) => d >= from)
    /*  ★★★ **합은 «축 안에서만» 난다.** 앞 판은 `picks` 전체를 한 번에 더해 막대 하나와
        음영 하나를 냈고, 현물을 켜고 현물 줄을 체크하면 **계약과 억원이 한 수**가 됐다
        (머리말 ★★★ 가 금지한다고 적어 둔 바로 그것이 코드에는 없었다 · 2026-11-30 리뷰).
        ⇒ 축마다 **제 칸 · 제 막대 · 제 음영**이고, 두 축이 같이 서면 **합계가 아예 없다**. */
    const sum = (xs: (number | null)[][]) =>
      dates.map((_, j) => {
        let s: number | null = null
        for (const x of xs) {
          const v = x[j]
          if (v == null) continue
          s = (s ?? 0) + v
        }
        return s
      })
    const blocks = (['fut', 'cash'] as PickAxis[])
      .map((a) => picks.filter((p) => p.axis === a))
      .filter((ps) => ps.length > 0)
      .map((ps) => {
        const cum = ps.map((p) => alignTo(dates, p.detail.dates, p.detail.cum))
        const flows = ps.map((p) => alignTo(dates, p.detail.dates, p.detail.flows))
        return {
          axis: ps[0]!.axis,
          unit: ps[0]!.unit,
          picks: ps,
          cum,
          cumSum: sum(cum),
          flowSum: sum(flows),
        }
      })
    return {dates, fits, key, blocks}
  }, [picks, range])

  /*  ★★★ **회색 면이 «국면 세로 띠»로 바뀌었다** [OWNER 2026-12-02 2.2]
      「Remove the gray above/below-zero fill … full-height light vertical bands, light
       green = 매수 우위, light red = 매도 우위, white otherwise.」
      ⛔ 앞 판은 영선과 누적 사이를 **회색 면**으로 칠했다(FT 의 surplus/deficit filled
        line). 그 그림의 결함은 **창의 시작점이 음영을 정한다**는 것이다 — 기간 토글을
        3M 에서 1Y 로 바꾸면 같은 날이 「매수 우위」에서 「매도 우위」로 뒤집혔다.
      ⇒ 이제 규칙이 **창과 무관**하다: 체크한 계열 합의 20일 순매수가 **제 1년 분포에서**
        어느 자리인가(`lib/flowmonitor.ts::regimeBands`). 셈은 그 한 곳이다.
      ⚠ **축이 둘이면 안 칠한다** — 두 축의 국면이 다를 수 있고 띠는 칸 전체라 한쪽만
        칠할 수가 없다. 그때는 범례가 글자로 말한다(아래 ⓘ).  */
  const regime = useMemo(() => {
    if (chart.blocks.length !== 1) return null
    //   체크한 줄 **합의 일별 순매수** 위에서 센다 — 오너가 적은 「sum of checked series」.
    return regimeBands(chart.blocks[0]!.flowSum)
  }, [chart])

  /* ── 표 — **목업의 일곱 열** ───────────────────────────────────────────── */
  /*  ★ 「흐름 1주·1개월·3개월」 세 칸이 **돌아왔다** [목업 ②]. 앞 판은 셋을 빼고 그 수를
      아래 점 플롯(`Flow Score`)에 그렸는데, 목업은 **셋을 표에** 두고 점 플롯을
      **포지션**에 준다 ⇒ 같은 수가 두 번 서지 않는다(MECE 는 지켜지고 자리만 바뀐다).
      ⚠ 폭 104 는 **막대 40 + 고랑 + `+11.9` 네 자리**를 한 줄에 담는 수다 — 92 로 좁히면
        그 네 자리가 접혀 그 줄만 30 → 49px 이 되고 맞춤 자가 줄 하나를 「외 N」 뒤로
        조용히 보낸다(실측 2026-11-24 · 그때 자는 아무 말도 안 했다). */
  //   ★ 열은 **`../_columns.ts`** 에 있다 — 레일 폭을 재는 가드가 조각을 안 들이고도
  //     같은 수를 읽어야 하기 때문이다(그 파일 머리말).
  const columns = MONITOR_COLUMNS

  const denseRow = (r: MonRowView, unit: string) => ({
    id: r.id,
    label: r.label,
    cells: [
      ...[0, 1, 2].map((k) => (
        <ScoreCell
          key={`w${k}`}
          fill={r.wins[k]?.fill}
          text={r.wins[k]?.text ?? MISSING}
          tip={`${r.label} ${r.wins[k]?.label ?? MISSING} 점수 ${r.wins[k]?.text ?? MISSING}σ · 창 합 ${signed(r.wins[k]?.sum ?? null)} ${r.rawUnit ? r.unit : unit}`}
        />
      )),
      <PosRuler
        key="pos"
        now={r.pos.now}
        prev={r.pos.prev}
        label={`${r.label} 포지션 ${r.pos.text}`}
        tip={`60일 누적 ${signed(r.pos.raw)} ${r.rawUnit ? r.unit : unit} · 1년 최대 |누적| ${signed(r.pos.scale)} · 일주일 전 ${r.pos.prevText}`}
      />,
      r.intensity,
      r.verdict,
    ],
    tip: [
      `1년 일별 표준편차 ${signed(r.sigma)} ${r.rawUnit ? r.unit : unit}`,
      `오늘 ${signed(r.last)} ${r.rawUnit ? r.unit : unit}`,
      `관측 ${r.obs}일`,
      r.roll ? '창에 롤이 겹친다' : null,
    ]
      .filter(Boolean)
      .join(' · '),
  })

  /*  ★★★ 왼쪽 판의 **키는 잰 상자에서** 나온다([OWNER 2026-11-24]). 목업처럼 줄 둘을
      차지하되 **제 줄만큼만** 서서 아래가 비지 않게 한다(위 ★). 안 드는 줄은 「외 N」이
      말하고 **안쪽 스크롤은 없다**. */
  const {avail, ref: availRef} = useAvail()
  const heads = (futMode && futRows.length > 0 ? 1 : 0) + (cashOn && cashRows.length > 0 ? 2 : 0)
  const mon = fullFit(all.length + Math.max(0, heads - 1), avail, ROW_H)
  const show = Math.max(1, mon.cap - Math.max(0, heads - 1))
  //   선물 묶음이 먼저 자리를 받고 현물이 남은 자리를 받는다(토글 차례와 같다).
  const futShown = futRows.slice(0, show)
  const cashShown = cashRows.slice(0, Math.max(0, show - futShown.length))
  const hidden = all.length - futShown.length - cashShown.length

  const groups: DenseGroup[] = []
  if (futMode && futShown.length > 0) {
    groups.push({
      id: 'fut',
      label: `국채선물 · ${futMode === 'sum' ? '3선+10선 합' : futMode === 'near' ? '3선' : '10선'} (${futUnit})`,
      note: fut?.asof ?? undefined,
      rows: futShown.map((r) => denseRow(r, futUnit)),
    })
  }
  if (cashOn && cashShown.length > 0) {
    groups.push({
      id: 'cash',
      label: `국고 현물 (${cashUnit})`,
      note: cash?.asof ?? undefined,
      rows: cashShown.filter((r) => !pdIds.has(r.id)).map((r) => denseRow(r, cashUnit)),
    })
    const pdRows = cashShown.filter((r) => pdIds.has(r.id))
    if (pdRows.length > 0) {
      groups.push({
        id: 'cash:pd',
        label: `${cash?.pdLabel ?? 'PD 보정'} (${cashUnit})`,
        tip: cash?.pdTip,
        hideHeaderPick: true,
        rows: pdRows.map((r) => denseRow(r, cashUnit)),
      })
    }
  }

  /* ── ③ Position - 52주 범위 플롯(풋볼 필드) — 목업의 오른쪽 위 ───────────── */
  /*  ★ 그림은 **표의 줄 전부**를 받는다(자리 순 여덟) — 체크한 줄만 그리면 기본 자리에서
      **점이 하나**라 순위 그림이 아니게 된다. 체크는 **④ 의 계열**을 고르는 것이고 이
      판은 **자리**다 — 묻는 것이 다르다.
      ★★★ **점 하나에서 풋볼 필드로 바뀌었다** [OWNER 2026-12-02 2.1] 「Dot Plot becomes a
        52-week range plot (football-field style) on Position」. 앞 판의 주석은 「빈
        동그라미와 1년 띠는 공유 부품을 고쳐야 열리고 그 파일은 울타리 밖」이었다 —
        **그 울타리가 2.1 로 열렸다**: 공유 부품 `src/ui/chart/RangePlot.tsx` 가 생겼고
        띠의 다섯 수는 `lib/flowmonitor.ts::rangeBand` 가 **한 곳에서** 낸다.
      ⚠ 1주 전은 **빠졌다** — 오너가 빈 동그라미를 **한 달 전**으로 못박았다. 1주 전은
        표의 「흐름 1주」 칸과 포지션 칸의 자(`PosRuler`)가 여전히 들고 있다. */
  const dots: RangePlotRow[] = useMemo(() => {
    return all
      .flatMap((r, i) => {
        /*  ★ 줄이 **어느 축**인가 — `all` 은 `[...futRows, ...cashRows]` 이므로 자리로
            가른다(id 로 가르지 않는다: 현물은 `cash:` 접두사가 있지만 그 규약에 기대면
            접두사가 바뀌는 날 조용히 틀린다). 이 줄의 말풍선에 **제 축의 날짜**를 적는다. */
        const rowAsof = (i < futRows.length ? fut?.asof : cash?.asof) ?? MISSING
        const b = r.pos.band
        //   띠를 못 재는 줄은 **안 그린다** — 0 으로 그리면 「범위가 없다」가 아니라
        //   「범위가 0 이다」로 읽힌다(이 리포의 「0 과 못 잼을 안 섞는다」).
        if (b == null) return []
        return [
          {
            id: r.id,
            label: r.label,
            lo: b.lo,
            hi: b.hi,
            q1: b.q1,
            q3: b.q3,
            med: b.med,
            now: b.now,
            prevM: b.prevM,
            /*  ★★★ **점 색은 «범위 안 자리»가 정한다** [OWNER 2026-12-02 2.1]
                「Filled dot = current, **green when favorable for a long-bond view**,
                red when unfavorable, **gray between the 40th and 60th percentile**.
                대차 reversed.」
                ⚠ **`CLAUDE.md` 의 「포지션 부호는 `good:'none'`」과 부딪치는 자리다.**
                  그 규칙은 「수취냐 지급이냐」라는 **부호**를 말하고, 여기서 칠하는 것은
                  부호가 아니라 **제 52주 범위의 어디쯤인가**다 — 높으면 그 주체의 수요가
                  센 쪽이고 그것이 롱에 유리하다. 그리고 2.1 이 **더 늦고 이 판을 집어
                  말한다**(`OWNER_RULES` §0 선후) ⇒ 칠한다.
                ★ 가운데 40~60% 는 **회색**이라 「애매한 자리」가 색을 안 얻는다. */
            good: 'up' as const,
            nowText: r.pos.text,
            prevText: b.prevText,
            loText: b.loText,
            hiText: b.hiText,
            medText: b.medText,
            rank: b.rank,
            obs: b.obs,
            full: b.full,
            asof: rowAsof,
            note: `60일 누적 ${signed(r.pos.raw)} · 1주 전 ${r.pos.prevText}`,
          },
        ]
      })
      .slice(0, MAX_SERIES)
  }, [all, futRows.length, cash?.asof, fut?.asof])

  //   ★ [OWNER 2.1] 「Under 52 weeks … state it in the panel meta and tooltip」 — 판
  //     머리가 적을 사실을 여기서 센다(말풍선은 줄마다 제 관측 수를 적는다).
  const dotsShort = dots.some((d) => !d.full)

  const unitNote =
    futMode && cashOn
      ? ' · 선물(계약)과 현물(억원)은 한 수로 안 합친다. 단위가 다르고, 주체 축에서 이름이 겹치는 것이 외국인과 은행 둘뿐이며, 10년등가로 옮길 테너별 DV01 이 DB 에 없다. 묶음마다 제 단위로 표시된다'
      : ''

                                                                
  const bar = (
     <HStack gap={3} vAlign="center" wrap="wrap">
      <ToggleButtonGroup
        label="계기"
        type="multiple"
        value={[...on]}
        onChange={(v) => setLegs(v.length > 0 ? v : on)}
        size="sm"
      >
        {LEGS.map((l) => (
          <ToggleButton key={l.id} value={l.id} label={l.label} />
        ))}
      </ToggleButtonGroup>
      <Text type="supporting" color="secondary">
        {`합산: ${on.join(' + ')} · 누른 것끼리 더함, 10년 등가 (3년 × ${view.ratio} · ${view.ratioBasis})`}
      </Text>
    </HStack>
  )

  return (
    <VStack gap={2} height="100%">
      <StackItem size="static">{bar}</StackItem>
      <StackItem size="fill">
        <Columns
          gap={2}
          cols={[
            {
              key: 'rail',
              w: RAIL_W,
              body: (
                <VStack gap={2} height="100%" ref={availRef}>
                  {/*  ★★★ 판이 **화면 바닥까지** 선다 [lane-c · 2026-12-02]. 앞 판은 판 키를
                       **줄 수**로 못박아(`VStack height={monH}`) 줄이 여덟인 기본 자리에서
                       화면 절반에서 끝났다 — 옆 탭(보유)은 줄이 열셋이라 거의 다 차서, **같은
                       코드가 자료 때문에 다르게** 보였다. 한 쌍은 같은 꼴이어야 한다.
                       ⚠ 대가: 줄이 적은 날은 판 **안** 아래가 빈다(`OWNER_RULES` §8.1 ⒉ 와
                         부딪친다). 줄을 늘리는 것은 자료가 할 일이고, 두 화면이 서로 다른
                         키로 서는 것이 더 나쁘다고 보고 **바닥까지**를 골랐다. */}
                  <StackItem size="fill">
                      <DenseTable
                        id="flow.monitor"
                        title="Investor Monitor"
                        source={`${axisAsof}`}
                        info={`흐름 = 창 합 ÷ (1년 일별 표준편차 × √n) · 판정 1.5 / 0.7 / 0.2. 포지션 자는 줄마다 제 1년 최대로 구하므로 두 줄의 수를 계약으로 견주면 안 된다. 3선+10선 합산 = 10년등가(3년 × ${view.ratio} · ${view.ratioBasis})${unitNote}. 체크한 주체가 오른쪽 아래 누적 그림에 표시된다.`}
                        columns={columns}
                        groups={groups}
                        checked={picked}
                        onToggle={toggle}
                        max={MAX_SERIES}
                        actions={<More n={hidden} />}
                      />
                  </StackItem>
                </VStack>
              ),
            },
            {
              key: 'right',
              body: (
                <VStack gap={2} height="100%">
                  {/*  ★★★ **목업의 줄 키를 그대로 쓴다** — `grid-rows: 36px 420px 1fr`.
                       앞 판은 둘 다 `fill` 이라 **245 / 465** 로 갈렸고(실측 1920×911),
                       245px 에 범주 일곱이면 한 줄에 **35px** 이라 recharts 가 y 눈금을
                       **건너뛴다**: 사진에서 **점 일곱 · 이름표 넷**이었다(독립 리뷰가 짚고
                       스샷으로 확인). 점에 이름이 없으면 트레이더가 못 읽는다.
                       ⇒ 420 으로 못 박으면 한 줄에 60px 이라 일곱이 다 선다.
                       ⚠ 이 수는 **1920 의 수**다. 묶는 창 둘뿐이라([OWNER 10:58]) 그 둘에서
                         맞으면 된다 — 1440 은 참고 창이고 쫓지 않는다.
                       ★ [lane-c · 2026-12-02] **그 420 을 `dotPanelH` 가 짓는다** — 두 화면의
                         점 플롯 셋이 **한 식**에서 키를 받아야 보유 쪽의 「세 줄이 400px 에
                         떠 있다」가 같이 고쳐진다. 줄 여덟이면 천장 420 그대로다. */}
                  <StackItem size="static">
                    <VStack height={dotPanelH(dots.length)}>
                    <Panel
                      id="flow.score"
                      title="Position - Dot Plot"
                      source={`${axisAsof} · 52주 범위 0~100%`}
                      info={`줄마다 제 52주 범위를 0~100% 로 편 범위 그림이다. 옅은 회색 막대가 52주 최저에서 최고까지이고, 짙은 띠가 25~75분위, 작은 회색 눈금이 중앙값이다. 찬 동그라미가 지금이고 빈 동그라미가 한 달 전이다. 오른쪽 글자가 지금 값과 1년 자리다. 자리 큰 순으로 내려 읽는다. 찬 동그라미 색은 그 줄의 범위 안 자리가 정한다 - 위쪽이면 초록 아래쪽이면 빨강이고 가운데 40에서 60퍼센트는 회색이다. 높을수록 그 주체의 수요가 센 쪽이라 원화 채권 롱에 유리하다는 뜻이고, 부호 자체의 좋고 나쁨을 말하는 것이 아니다. 값 자체는 60일 누적 나누기 그 줄의 1년 최대 절대 누적 곱하기 10 이라 단위가 없고, 줄마다 제 분모라 두 줄의 값을 계약으로 견주면 안 된다. 띠가 52주를 다 못 채운 줄은 툴팁이 그 관측 수를 적는다.${dotsShort ? ' 지금 이 판에 짧은 창으로 구한 줄이 있다.' : ''}`}
                      fill
                    >
                      {dots.length > 0 ? (
                        <RangePlot rows={dots} valueName="포지션" />
                      ) : (
                        <Text type="supporting" color="secondary">
                          점 0 · 자리를 구하지 못한다
                        </Text>
                      )}
                    </Panel>
                    </VStack>
                  </StackItem>
                  <StackItem size="fill">
                    <Panel
                      id="flow.flow"
                      title="Cumulative 60D and Daily"
                      source={`${axisAsof} · ${chart.dates.length}거래일`}
                      info="축마다 칸 둘 · 위는 체크한 주체의 60일 누적 순매수(선), 아래는 그 축에서 체크한 줄의 합의 일별 순매수(막대). 우위 음영은 위 누적 칸 안에서 영선과 그 합의 누적 사이를 칠한다 · 영선 위면 매수 우위, 아래면 매도 우위이고 색이 아니라 자리와 글자가 뜻이다. 국채선물과 국고 현물을 같이 켜면 칸이 넷이 되고 합계는 없다: 단위가 다르고(계약 · 억원) 주체 축에서 이름이 겹치는 것이 외국인과 은행 둘뿐이며, 10년등가로 옮길 테너별 DV01 이 DB 에 없다."
                      actions={
                        /*  ★ 고르개는 **한 부품**이다 — 아래 `bar` 와 보유·대차의 고르개 넷이
                            다 `ToggleButtonGroup size="sm"` 다 [lane-c · 2026-12-02]. */
                        <ToggleButtonGroup
                          label="기간"
                          value={chart.key}
                          onChange={(v) => {
                            //   눌린 것을 다시 누르면 `null` 이 온다 — 기간이 없는 그림은
                            //   없으므로 **직전 값을 지킨다**(토글이 0 이 되는 것을 막는다).
                            if (v != null) setRange(v as RangeKey)
                          }}
                          size="sm"
                        >
                          {RANGES.filter((r) => chart.fits.includes(r.key)).map((r) => (
                            <ToggleButton key={r.key} value={r.key} label={r.label} />
                          ))}
                        </ToggleButtonGroup>
                      }
                      fill
                    >
                      {picks.length > 0 && chart.dates.length > 0 ? (
                        <VStack gap={1} height="100%">
                          <ChartLegend
                            series={chart.blocks.flatMap((b) =>
                              b.picks.map((p, i) => ({
                                id: p.id,
                                label: `${p.label} (${p.unit})`,
                                last: signed(b.cum[i]?.at(-1) ?? null),
                              })),
                            )}
                            onRemove={toggle}
                          />
                          {/*  ★★★ **합계가 없다는 말을 화면이 한다** — 말풍선이 아니라 여기다.
                               독자가 「합은 어디 있나」를 묻는 자리가 **두 칸이 나란히 선 그
                               자리**다. 색 조각이 아니라 글자다(GS 의 「BUYING ↑」 어법). */}
                          <Text type="supporting" color="secondary">
                            {regime != null
                              ? `${regimeRuleText(regime)} · 기준: 체크한 ${chart.blocks[0]?.picks.length ?? 0} 주체의 합 (${chart.blocks[0]?.unit ?? ''})`
                              : `${chart.blocks.map((b) => `${AXIS_LABEL[b.axis]} ${b.unit}`).join(' · ')} · 단위도 주체 축도 달라 합계를 내지 않는다. 축마다 제 칸 · 제 막대이고, 둘을 가로질러 더하지 마라. 국면 띠는 한 축일 때만 표시된다`}
                          </Text>
                          <StackItem size="fill">
                            <SeriesChart
                              dates={chart.dates}
                              series={chart.blocks.flatMap((b, k) => [
                                ...b.picks.map((p, i) => ({
                                  id: `cum-${p.id}`,
                                  label: `${p.label} 60일 누적 (${p.unit})`,
                                  values: b.cum[i] as (number | null)[],
                                  pane: k * 2,
                                })),
                                {
                                  id: `flow-sum-${b.axis}`,
                                  label: `${AXIS_LABEL[b.axis]} 합 일별 (${b.unit})`,
                                  values: b.flowSum,
                                  kind: 'bars' as const,
                                  //   ★ [OWNER 2.2] 「Daily bars one neutral gray」 —
                                  //     위 칸의 누적 선만 계열색을 쓴다.
                                  neutral: true,
                                  pane: k * 2 + 1,
                                },
                              ])}
                              zones={regime?.zones ?? null}
                              digits={0}
                              height="fill"
                              paneRatio={
                                chart.blocks.length === 1 ? [0.62, 0.38] : [0.31, 0.19, 0.31, 0.19]
                              }
                              zeroBase
                              label={`시계열 ${picks.length + chart.blocks.length}계열 · ${chart.dates[0] ?? MISSING} ~ ${chart.dates.at(-1) ?? MISSING} · ${chart.blocks.map((b) => `${AXIS_LABEL[b.axis]} 합 누적 ${signed(b.cumSum.at(-1) ?? null)} ${b.unit}`).join(' · ')}`}
                              tipExtra={(at) => {
                                const j = chart.dates.indexOf(at)
                                if (j < 0) return []
                                //   ★ 국면은 **그린 띠와 같은 자료**를 읽는다 — 말과 그림이
                                //     갈리면 어느 쪽이 참인지 아무도 모른다(3.4 의 교훈).
                                const z = regime?.zones[j] ?? null
                                return [
                                  {
                                    name: '국면',
                                    value:
                                      regime == null
                                        ? '축이 둘이라 구하지 않는다'
                                        : z === 'buy'
                                          ? '매수 우위'
                                          : z === 'sell'
                                            ? '매도 우위'
                                            : '중립',
                                  },
                                  ...(regime == null
                                    ? []
                                    : [{name: '국면 규칙', value: `${regime.hi}/${regime.lo} 분위`}]),
                                ]
                              }}
                            />
                          </StackItem>
                        </VStack>
                      ) : (
                        <Text type="supporting" color="secondary">
                          줄 0 · 왼쪽 표에서 주체를 체크하면 표시된다
                        </Text>
                      )}
                    </Panel>
                  </StackItem>
                </VStack>
              ),
            },
          ]}
        />
      </StackItem>
    </VStack>
  )
}
