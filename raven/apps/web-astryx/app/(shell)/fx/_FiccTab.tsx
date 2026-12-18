'use client'

import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl'
import {Text} from '@astryxdesign/core/Text'
import * as stylex from '@stylexjs/stylex'
import {useEffect, useMemo, useState} from 'react'
import {type NativeUnit, normAxes, normUnitOf, rebase} from '@/lib/homefi'
import {MISSING, level as fmtLevel, unsignedDelta} from '@/lib/format'
import {ChartLegend, SeriesChart} from '@/src/ui/chart/SeriesChart'
import {
  type DenseColumn,
  type DenseGroup,
  type DenseRow,
  DenseTable,
} from '@/src/ui/data/DenseTable'
import {ChgCell} from '@/src/ui/data/ChgCell'
import {PctCell} from '@/src/ui/data/PosBar'
import {Panel} from '@/src/ui/shell/Panel'
import {RANGE_POS_DEF} from '@/src/ui/finance/formatters'
import {deltaText} from '../home/now/_fmt'
import {MonthlyChange} from './_MonthlyChange'
import type {FiccRow} from './_rows'
import {
  FICC_MAX_PICKS,
  type FitHeights,
  type GroupSpec,
  MAX_UNITS_LEVEL,
  type RowSpec,
  flatTableHeight,
  planMonthly,
  planRows,
  tableHeight,
  unitsOf,
} from './_spec'

/* FICC 두 하위 탭이 **같이 쓰는 한 벌** — `curve/rates/RatesTab.tsx` 를 본떴다.
 *
 * 왼쪽 표 · 오른쪽 위 그림 · 오른쪽 아래 월간. 고른 것은 **탭 안의 `useState`** 이고
 * 저쪽과 같다(스토어도 컨텍스트도 없다). 고른 **차례**가 색을 정하므로 끄고 켜도 남은
 * 선의 색이 안 바뀐다.
 *
 * ★★★ **안쪽 스크롤이 없다** [OWNER 2026-11-23 D4 — 2026-11-03 결정을 이 탭에서 덮는다].
 *   그러면 「안 들어가는 줄」을 어떻게 하나 — **안 그리고 「외 N」을 제목 줄에 적는다**
 *   (HOME 이 2026-11-23 에 같은 결정을 했다). 그래서 이 부품은 **재야** 한다:
 *     ① 첫 그림은 서버가 준 **1440 묶음**(구역 줄 없음) — 넘칠 수 없는 쪽에서 출발한다
 *     ② `requestAnimationFrame` 에서 패널 몸통의 **빈 키**와 줄 높이를 잰다
 *     ③ 그 키로 `planRows`·`planMonthly` 를 다시 돌린다
 *   ⚠ 재는 것은 **몸통이 받은 키**(`clientHeight`)다 — 내용 키가 아니다. 그래서 줄을
 *     늘려도 그 수가 안 움직이고 **왔다 갔다 하지 않는다**(한 번 돌면 끝난다).
 *   ⚠ 서체가 늦게 오면 줄 높이가 커진다 ⇒ `document.fonts.ready` 뒤에 한 번 더 잰다
 *     (`src/ui/shell/RowSnap.tsx` 가 같은 함정을 적어 뒀다).
 *
 * ★★ **그림 칸의 바닥은 360px** [명세 §1920 fill]. 월간이 그 밑으로 그림을 누르지 못한다.
 */

/** 실측 기본값(Astryx `density="compact"` · 2026-11-23 1440·1920 · `rowTall` 2026-12-01).
 *  **재면 덮인다.** */
const FALLBACK: FitHeights = {head: 30, row: 30, group: 37, rowTall: 49}

/** 그림 칸이 내려갈 수 없는 바닥 [명세 §1920 fill]. `tools/check_ficc_layout.py` 가
 *  **1920 에서** 같은 수로 센다 — 두 자리에 적힌 수이고, 어긋나면 그 자가 빨개진다. */
const CHART_MIN = 360

/** 오른쪽 열의 고랑 — `VStack gap={2}`. */
const COL_GAP = 8

/* ★★★ **월간 판의 키를 «못 박는다».**
 *
 * 왜 플렉스에 안 맡기나(실측 2026-11-23 · 세 판을 거쳤다):
 *   둘 다 `size="fill"` 로 두면 split 이 **내용에 따라** 움직인다 — 줄을 늘리면 그 판이
 *   더 받고, 그래서 「받은 키로 줄을 세는」 셈이 **제 입력을 바꾼다**(그림이 457 → 322 →
 *   292px 로 내려갔고 빈 자리가 56px 로 남았다). 재고-세고-다시 재는 바퀴다.
 * ⇒ 키를 **셈해서 박고** 그림이 남는 자리를 받는다. 한 방향이라 한 바퀴에 멎고,
 *   빈 자리가 **구조적으로 0** 이다(박은 키 = 테두리 + 표 키).
 * ⚠ 날 px 글자가 아니라 StyleX 동적 값이다 — `src/ui/chart/swatch.ts` 가 같은 통로를 쓴다.
 */
const mstyle = stylex.create({
  box: (px: number) => ({height: px, flexGrow: 0, flexShrink: 0}),
})

const RANGES = [
  {id: '1m', label: '1M', days: 21},
  {id: '3m', label: '3M', days: 63},
  {id: '1y', label: '1Y', days: 250},
] as const
type RangeId = (typeof RANGES)[number]['id']

const MODES = [
  {id: 'level', label: '수준'},
  {id: 'rebased', label: '기준화'},
] as const
type ModeId = (typeof MODES)[number]['id']

const CHART_INFO =
  '\'수준\'은 고시된 그대로 그립니다. 서로 다른 단위 둘이 왼쪽 축과 오른쪽 축에 각각 붙고, '
  + '셋째 단위는 켤 수 없다. \'기준화\'는 고른 기간의 첫 점 대비 변화율이며'
  + '(금리와 스프레드는 bp), 단위가 다른 계열을 한 자에 놓고 견줄 수 있다.'

/** 단위 토큰 → `lib/homefi` 의 네이티브 단위. 가격·지수·환율은 전부 `px` 다. */
function nativeOf(unit: string): NativeUnit {
  return unit === '%' ? '%' : unit === 'bp' ? 'bp' : 'px'
}

type Measured = {
  /** 왼쪽 표 패널의 몸통이 받은 키. */
  tableBody: number
  /** 오른쪽 열이 받은 키. */
  rightCol: number
  /** 월간 패널의 테두리(카드 − 몸통). */
  monthlyChrome: number
  h: FitHeights
  /** 월간 판의 줄 높이 — 왼쪽 표와 **다르다**. */
  mh: FitHeights | null
  /** 월간 판의 몸통이 **받은** 키. split 이 내용과 무관하므로 이 수가 안 흔들린다. */
  monthlyBody: number
}

/** 몸통 안의 `<tr>` 들에서 **실제** 줄 높이를 뽑는다. 못 뽑으면 실측 기본값.
 *
 * ★★★ **구역 줄은 «키»가 아니라 «칸 수»로 가른다** [2026-12-01].
 *   앞 판은 「구역 줄은 자료 줄보다 **크다**」고 보고 `min`=자료 · `max`=구역으로 갈랐다.
 *   그 가정이 `ChgCell` 로 깨졌다 — 가격 줄이 **두 줄(49px)** 이라 구역 줄(37px)보다
 *   **크다**. 그래서 `max` 가 자료 줄을 집고 `min` 이 자료 줄 키를 30 으로 낮춰,
 *   들어가는 줄 수를 **과대평가**하고 표가 몸통을 넘어 조용히 잘렸다(`_spec.ts::rowTall`
 *   의 실측 넉 줄).
 *   ⇒ 구역 줄은 `td` 가 **하나**다(`DenseTable` 이 `colSpan` 으로 한 칸만 낸다). 그것이
 *     모양의 사실이고 키는 사실이 아니다.
 */
function readHeights(root: HTMLElement | null): FitHeights {
  if (!root) return FALLBACK
  const head = root.querySelector('thead tr')
  const body = Array.from(root.querySelectorAll<HTMLElement>('tbody tr'))
  if (body.length === 0) return FALLBACK
  const px = (t: HTMLElement) => Math.round(t.getBoundingClientRect().height)
  const isGroup = (t: HTMLElement) => t.children.length <= 1
  const dataHs = body.filter((t) => !isGroup(t)).map(px).filter((v) => v > 0)
  const groupHs = body.filter(isGroup).map(px).filter((v) => v > 0)
  return {
    head: head ? Math.round(head.getBoundingClientRect().height) : FALLBACK.head,
    //   한 줄짜리 = 가장 짧은 자료 줄 · 두 줄짜리 = 가장 긴 자료 줄.
    row: dataHs.length ? Math.min(...dataHs) : FALLBACK.row,
    rowTall: dataHs.length ? Math.max(...dataHs) : FALLBACK.rowTall,
    group: groupHs.length ? Math.max(...groupHs) : FALLBACK.group,
  }
}

export function FiccTab({
  title,
  info,
  data,
  base,
  extra,
  groups,
  monthlyIds,
  defaultPicks,
  note,
  columnSet = 'fx',
}: {
  /** 왼쪽 표의 제목 — 「FX and Funding」·「Commodities」. */
  title: string
  info?: string
  data: {rows: readonly FiccRow[]; dates: readonly string[]; source: string}
  base: readonly RowSpec[]
  extra: readonly RowSpec[]
  groups: readonly GroupSpec[]
  monthlyIds: readonly string[]
  defaultPicks: readonly string[]
  /** 표 위 한 줄 — 낡은 원천을 가리키는 글. 없으면 안 선다. */
  note?: string | null
  /*  ★★★ **열 묶음이 탭마다 다르다** — 2026-11-25 [OWNER #11 · 목업 `FICC_Commodity`].
      원자재는 **줄마다 단위가 다르다**(달러/배럴 · 달러/톤 · 센트/부셸 …) ⇒ 단위 열이
      서야 하고, 절대 변화(`Chg 1D`)도 덤프가 그 탭에만 싣는다(`abs1d`).
      기본값이 `'fx'` 라 **FX 탭은 한 글자도 안 바뀐다** — 바뀌는 쪽만 값을 준다. */
  columnSet?: 'fx' | 'commodity'
}) {
  const [checked, setChecked] = useState<string[]>([...defaultPicks])
  const [range, setRange] = useState<RangeId>('1y')
  const [mode, setMode] = useState<ModeId>('level')
  const [m, setM] = useState<Measured | null>(null)
  /** 잰 수가 **달라졌을 때만** state 를 바꾼다 — 두 번 잰다. */
  const setNext = (next: Measured) =>
    setM((prev) => (prev && JSON.stringify(prev) === JSON.stringify(next) ? prev : next))

  /*  ── ② 재기 ────────────────────────────────────────────────────────────────
      몸통이 **받은** 키를 잰다. 줄을 늘려도 그 수는 안 움직인다(위 ⚠).
      ★ `ref` 를 안 쓴다 — Astryx 배치 부품이 ref 를 넘겨 준다는 보장이 없고, 패널마다
        `data-panel-id` 손잡이가 **이미 있다**(값 관문이 쓰는 그 손잡이다 · `RowSnap` 과
        같은 통로). 두 열은 `vAlign="stretch"` 라 **키가 같다** ⇒ 오른쪽 열의 키를
        왼쪽 패널에서 읽는다. */
  useEffect(() => {
    const run = () => {
      const tPanel = document.querySelector<HTMLElement>('[data-panel-id="fx.table"]')
      const tBody = tPanel?.querySelector<HTMLElement>('[data-panel-body]')
      const mPanel = document.querySelector<HTMLElement>('[data-panel-id="fx.monthly"]')
      const mBody = mPanel?.querySelector<HTMLElement>('[data-panel-body]')
      if (!tPanel || !tBody) return
      /*  ★ 표가 쓸 수 있는 키는 몸통 키에서 **표가 아닌 자식**을 뺀 것이다. 지금은 0
          이지만(머리로 옮겼다) 0 이라고 가정하지 않는다 — 가정하면 다음에 한 줄을
          더하는 사람이 같은 자리를 다시 밟는다. */
      const kids = Array.from(tBody.children) as HTMLElement[]
      const notTable = kids
        .filter((k) => !k.querySelector('table'))
        .reduce((a, k) => a + Math.ceil(k.getBoundingClientRect().height), 0)
      //   ★★★ **같은 수면 state 를 안 건드린다** — 아래에서 두 번 잰다.
      setNext({
        tableBody: Math.floor(tBody.clientHeight) - notTable,
        rightCol: Math.floor(tPanel.getBoundingClientRect().height),
        monthlyChrome: mPanel && mBody
          ? Math.max(0, Math.round(mPanel.getBoundingClientRect().height)
            - Math.round(mBody.getBoundingClientRect().height))
          : 0,
        h: readHeights(tBody),
        //   ★ 월간 줄은 **더 크다**(`dividers="grid"` + 칸 여백 · 실측 30 대 40) ⇒
        //     그 판의 줄 높이를 **따로** 잰다. 왼쪽 표의 수로 셈하면 12px 이 넘친다.
        mh: mBody ? readHeights(mBody) : null,
        monthlyBody: mBody ? Math.floor(mBody.clientHeight) : 0,
      })
    }
    /*  ★★★ **두 번 잰다.** 첫 재기는 「1440 묶음 · 월간 여덟」이 선 그림을 보고,
        그 뒤 줄 수가 바뀌면 월간 판의 줄 키가 조금 달라진다(실측 2026-11-23: 그 한 번의
        어긋남으로 1920 에서 줄 하나를 덜 세워 빈 자리가 56px 이 됐다 · 천장 40).
        ⚠ 바퀴가 안 돈다 — 두 판이 다 `size="fill"` 이라 **split 이 내용과 무관**하고,
          같은 수면 state 를 안 건드린다(`setNext`). */
    const id = requestAnimationFrame(() => {
      run()
      requestAnimationFrame(run)
    })
    const t = window.setTimeout(run, 400)
    document.fonts?.ready.then(run)
    window.addEventListener('resize', run)
    return () => {
      cancelAnimationFrame(id)
      window.clearTimeout(t)
      window.removeEventListener('resize', run)
    }
    //   한 번만 건다 — 잰 수가 state 에 들어가고, 그 state 로 다시 재면 왔다 갔다 한다.
  }, [])

  const h = m?.h ?? FALLBACK

  /*  ── ③ 계획 ──────────────────────────────────────────────────────────────── */
  /*  ★★★ **두 줄짜리 줄을 «자료»에서 가른다** — `ChgCell` 이 절대 위 · % 아래로 쌓는 줄은
      `changeUnit === '%'`(가격·환율·원자재)이고, `'bp'`(금리·스프레드)는 % 가 뜻이 없어
      한 줄이다(`chg()` 가 그렇게 가른다 — **같은 갈래를 두 번 적지 않게** 그 열쇠를 쓴다).
      ⚠ 덤프에 없는 줄은 칸이 전부 비어 **한 줄**이다. */
  const isTall = useMemo(() => {
    const tall = new Set(
      data.rows.filter((r) => r.changeUnit === '%').map((r) => r.id))
    return (s: RowSpec) => tall.has(s.id)
  }, [data.rows])

  const plan = useMemo(
    //   ★ [OWNER 2026-12-01 10:06] 왼쪽 고르개는 **패널 안에서 구른다** ⇒ 줄을 깎지
    //     않는다. 모든 묶음이 서고, 히트맵에 선 계열은 **전부 위에서 고를 수 있다**.
    () => planRows(base, extra, groups.length, m?.tableBody ?? 0, h, isTall, true),
    [base, extra, groups.length, m?.tableBody, h, isTall],
  )

  /*  월간의 줄 — **그 판의 몸통이 받은 키**에 맞춘다. 두 판이 다 `size="fill"` 이라
      split 이 내용과 무관하게 먼저 정해지고, 그래서 이 수가 한 바퀴에 멎는다.
      ⚠ `rightCol`·`CHART_MIN`·`monthlyChrome` 으로 **거꾸로** 셈하지 않는다 — 그 길은
        split 을 내용에서 끌어내므로 한 번 틀리면 왔다 갔다 한다(실측에서 그랬다). */
  const monthlyPlan = useMemo(() => {
    const mh = m?.mh ?? h
    /*  ★★★ 자리가 **둘** 있다 — 둘 다 지킨다:
         ① 이 판의 몸통이 받은 키(`body`) — 넘으면 구른다(D4 금지)
         ② 그림 칸의 바닥(`CHART_MIN`) — 넘기면 그림이 360 밑으로 눌린다 [§1920 fill]
        ⚠ ②는 **지킬 수 있을 때만** 건다. 1440 에서 ②로 자르면 월간이 여섯이 되어 D5
          (못 박은 여덟)를 더 크게 깬다 — 거기서는 ②가 명세의 조건이 아니다. 1920 에서는
          ②를 걸어도 열다섯이 서므로 둘 다 지켜진다(실측 2026-11-23: 걸지 않으면 열셋이
          서고 그림이 **292px** 로 바닥 밑이었다). */
    const chrome = m?.monthlyChrome ?? 0
    //   그림의 바닥을 지키고 남는 키 — 이 판이 쓸 수 있는 최대다.
    const capH = (m?.rightCol ?? 0) - COL_GAP - CHART_MIN
    const fixedH = chrome + flatTableHeight(monthlyIds.length, mh)
    const rows = capH >= fixedH
      ? planMonthly(monthlyIds, plan.rows, capH - chrome, mh)
      : monthlyIds
    return {rows, height: chrome + flatTableHeight(rows.length, mh)}
  }, [m?.rightCol, m?.monthlyChrome, monthlyIds, plan.rows, h, m?.mh])
  const monthlyRows = monthlyPlan.rows

  const shown = plan.rows
  const byId = useMemo(
    () => new Map(data.rows.map((r) => [r.id, r])), [data.rows])

  /*  ── 그림 ─────────────────────────────────────────────────────────────────── */
  const cut = useMemo(() => {
    const days = RANGES.find((r) => r.id === range)?.days ?? data.dates.length
    return Math.max(0, data.dates.length - days)
  }, [data.dates.length, range])
  const shownDates = useMemo(() => data.dates.slice(cut), [data.dates, cut])

  /** Level 모드의 축 — 고른 **차례**가 오른쪽·왼쪽을 정한다(날마다 안 바뀐다). */
  const levelUnits = useMemo(() => unitsOf(shown, checked), [shown, checked])
  const fullPicks = checked.length >= FICC_MAX_PICKS
  const unitFull = mode === 'level' && levelUnits.length >= MAX_UNITS_LEVEL

  const lines = useMemo(() => {
    const normUnits: NativeUnit[] = []
    const out = checked
      .map((id) => byId.get(id))
      .filter((r): r is FiccRow => !!r?.history)
      .map((r) => {
        const native = nativeOf(r.unit)
        normUnits.push(native)
        const pts = shownDates.map((t, i) => ({t, v: r.history?.[cut + i] ?? null}))
        const vals = mode === 'rebased'
          ? rebase(pts, native).map((p) => p.v)
          : pts.map((p) => p.v)
        return {row: r, native, values: vals}
      })
    const axes = mode === 'rebased' ? normAxes(normUnits) : []
    return out.map((x) => ({
      id: x.row.id,
      label: mode === 'level' ? `${x.row.label} (${x.row.unit})` : x.row.label,
      values: x.values,
      axis: (mode === 'level'
        ? levelUnits.indexOf(x.row.unit) === 1 ? 'left' : 'right'
        : axes.indexOf(normUnitOf(x.native)) === 1 ? 'left' : 'right') as 'left' | 'right',
      unit: mode === 'level' ? x.row.unit : normUnitOf(x.native),
      digits: mode === 'level' ? x.row.digits : normUnitOf(x.native) === 'bp' ? 1 : 2,
    }))
  }, [checked, byId, shownDates, cut, mode, levelUnits])

  /*  끝 값은 **범례가 글자로** 적는다 — LWC 는 캔버스에 그려 DOM 에 글자가 안 남는다
      (`curve/rates` 가 같은 까닭을 적어 뒀다 · 값 관문이 이 글자를 센다). */
  const legend = useMemo(
    () =>
      lines.map((l) => {
        const live = l.values.filter((v): v is number => v != null)
        return {
          id: l.id,
          label: l.label,
          last: live.length
            ? `${unsignedDelta(live.at(-1), l.digits) === '' ? MISSING : fmtLevel(live.at(-1) ?? null, l.digits)}`
              + (mode === 'rebased' ? ` ${l.unit}` : '')
            : undefined,
        }
      }),
    [lines, mode],
  )

  const toggle = (id: string) =>
    setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))

  /*  ── 왼쪽 표 ──────────────────────────────────────────────────────────────── */
  /*  폭은 **재서** 적는다(`docs/rebuild/PATTERNS.md` §열 폭).
      ⚠ 첫 판은 변화 열을 76 으로 뒀고 실측에서 `+104.1`(MSB 1Y 의 1Y 변화)과
        `+43.93`(WTI 의 1Y 변화)이 **두 줄로 접혀** 그 줄만 49px 이 됐다 —
        접히는 칸 자가 울렸고 표가 몸통을 넘었다. 92 는 글리프 + 부호 + 다섯 자리다. */
  /*  ⚠ `Last` 가 **100** 인 까닭: 한때 낡은 줄이 이 칸에 기준일(`2026-09-07`, 열 자)을
      세웠고 88 에서 두 줄로 접혔다(실측 2026-11-24). 그 날짜는 2026-11-25 에 이름 옆으로
      갔지만(`_rows.ts::staleTail`) 「덤프에 없음」 글자가 아직 이 칸에 서므로 폭은 둔다. */
  const FX_COLUMNS: DenseColumn[] = [
    {label: '종가', width: 100, kind: 'rate'},
    {label: '1D', width: 92, kind: 'bp'},
    {label: '1W', width: 92, kind: 'bp'},
    {label: '1M', width: 92, kind: 'bp'},
    {label: '1Y', width: 92, kind: 'bp'},
    {label: '1년 자리', width: 132, help: RANGE_POS_DEF},
  ]
  /*  ★★★ S4c [ChgCell, 2026-11-30] **「Chg 1D」·「% 1D」 두 칸을 하나로 합쳤다.**
      체크리스트 「Changes are shown as both absolute and percent」는 **칸 부품**(위 절대 ·
      아래 작은 %)이 지므로 열을 둘로 가를 필요가 없어졌다.
      ★ `Unit` 이 서는 까닭은 그대로다 — 한 표 안에서 줄마다 단위가 다르다.
      ⚠ **92 → 108** (실측 2026-11-30, `shots1920.py`): 주석(Tin)의 1M 절대 변화
        「−10,932.0」이 92px 에서 **두 줄로 접혔다**(위 줄 자체가 쪼개졌다). 원자재는
        값 자리수가 FX 보다 크다(네 자리 상품도 있다) ⇒ 이 표의 변화 열만 108 로 넓힌다.
      ── `YTD` 열은 **자료가 있는데도 안 선다 — 폭이 없다** [R-9b · 2026-11-30] ──────
      앞 주석은 「못 세운다 — **덤프에 그 수가 없다**」였고 **그때는 참이었다**. 그 뒤
      `dump_fx_bbg.py::row_of` 가 `ytd`·`ytdAt` 를 싣는다(전년 **마지막 거래일** 종가
      대비) ⇒ **까닭이 바뀌었다.**
      ⛔⛔ **그런데 그 「22/22 에 값 · null 0」이 디스크의 덤프에는 안 맞는다** [2026-12-01].
        앞 주석은 그 수를 적어 뒀는데 **지금 서빙하는 덤프는 `ytd`·`ytdAt` 가 22/22 전부
        `null`** 이다 — 코드(`c773f292` 11-30 **19:09**)가 덤프(11-30 **09:25**)보다 **열
        시간 늦어** 그 셈이 **한 번도 돈 적이 없다**. ⇒ 막는 것이 **폭 하나가 아니라 둘**
        이다(명세 `docs/rebuild/spec/ficc.md` §3). 같은 커밋이 실은 `KTB 3Y − UST 3Y` 도
        같은 까닭으로 「덤프에 없음」으로 선다.
      ★★★ 오너의 조건은 **「표가 아직 들면」**이었고 **재니 안 든다**:
          python tools/check_wrap.py   (2026-11-30 · 과녁 대사 맞다)
            ✗ fx/commodity@1920x911#0: 표 여유가 더 나빠졌다 0 → **−84px**
            ✗ 1440 도 같고 리다이렉트 변종(`fx/gold`·`fx/metal`)도 같다
      ⚠ 그 줄이 같이 말해 주는 것: 이 표의 여유는 **이미 0** 이었다 — 92px 을 낼 자리가
        **처음부터 없었다**(2026-11-26 [A3] 가 뺀 `1Y` 열의 폭은 다른 열들이 이미 먹었다).
      ⬜ **그러니 열을 세우지 않았다.** 세우려면 하나가 양보해야 하고 셋 다 오너 몫이다:
        ⒜ 변화 열 셋(각 108)을 좁힌다 — 그 108 은 「−10,932.0 이 92 에서 두 줄로 접혔다」
          는 실측에서 나온 수라 되돌리면 그 접힘이 돌아온다 ⒝ `단위`(84) 열을 접는다 —
          한 표에 단위가 여럿이라 그 열이 서 있는 까닭이 있다 ⒞ [OWNER] 「양이 많으면
          **탭을 늘린다**」 ⇒ 원자재를 둘로 가른다
      ★ 자료 층·타입·`_rows.ts` 의 배선은 **그대로 두었다** — 양보가 정해지는 날 이 열은
        **한 줄**이다. ⇒ `docs/SHARED_QUEUE.md` #11 을 그 사실로 고쳤다. */
  const CMDTY_COLUMNS: DenseColumn[] = [
    {label: '단위', width: 84},
    {label: '종가', width: 80, kind: 'rate'},
    {label: '1D', width: 108, kind: 'bp'},
    {label: '1W', width: 108, kind: 'bp'},
    {label: '1M', width: 108, kind: 'bp'},
    {label: '1년 자리', width: 124, help: RANGE_POS_DEF},
  ]
  const columns: DenseColumn[] = columnSet === 'commodity' ? CMDTY_COLUMNS : FX_COLUMNS

  /*  ★★★ S4c [ChgCell] **변화 한 칸은 `ChgCell` 한 부품**이다 — `Delta` 를 거뒀다.
   *  `r.changeUnit` 이 가른다:
   *    · `bp`(펀딩·단기금리) — **금리·스프레드라 % 가 뜻이 없다**. 그 기간의 수(이미 bp)
   *      를 `abs` 에 그대로 주고 `ofRate` 는 기본값 `true` ⇒ % 줄이 안 선다. 전의
   *      `Delta` 와 **글자가 똑같다**(수를 바꾸지 않았다).
   *    · `%`(FX·원자재 — 가격·지수) — 수준이 가격이라 % 가 선다. **절대**(덤프의
   *      `abs1d`·`abs1w`·`abs1m`)를 위에, **그 기간의 % 를 아래에** 둔다(`ofRate=false`).
   *      ⚠ `abs1y` 는 **덤프에 없다** — 지어내지 않고 그 칸만 퍼센트 한 줄로 남긴다(옛
   *      칸과 같은 수이지만 글자에 `%` 를 달아 bp 줄과 안 섞이게 한다 — 이 칸의 옛 모양이
   *      바로 ChgCell 머리말이 말하는 「FICC 는 %만 서 있었다」의 그 결함이다).
   */
  const chg = (key: string, r: FiccRow, pct: number | null, abs?: number | null) => {
    if (r.changeUnit === 'bp') {
      return <ChgCell key={key} abs={pct} absText={deltaText(pct, 1)} good={r.good} split="abs" />
    }
    if (abs !== undefined) {
      return (
        <ChgCell
          key={key}
          abs={abs}
          absText={deltaText(abs, r.digits)}
          pct={pct}
          good={r.good}
          ofRate={false}
        />
      )
    }
    //   1Y — 절대가 없다(위 머리말). 글자에 %를 달아 bp 와 안 섞이게 한다.
    return (
      <ChgCell
        key={key}
        abs={pct}
        absText={pct == null ? MISSING : `${pct > 0 ? '+' : ''}${pct.toFixed(2)}%`}
        good={r.good}
        split="abs"
      />
    )
  }
  const cellsOf = (r: FiccRow) =>
    columnSet === 'commodity'
      ? [
          <Text key="unit" type="supporting" color="secondary">
            {r.unit}
          </Text>,
          r.lastText ?? (r.last == null ? null : fmtLevel(r.last, r.digits)),
          chg('d1', r, r.d1, r.abs1d),
          chg('d1w', r, r.d1w, r.abs1w),
          chg('d1m', r, r.d1m, r.abs1m),
          /*  ⬜ **연초 대비 칸이 설 자리** — 값은 이미 `r.ytd`·`r.ytdAt` 에 와 있다.
              열이 안 서는 까닭은 **폭**이고(위 ★★★ 의 −84px) 자료가 아니다. */
          <PctCell key="rng" pct={r.rangePct} label={`${r.label} 1년 자리`} />,
        ]
      : [
          /*  ★ 「덤프에 없음」만 이 자리에 글자로 선다. 낡은 줄의 기준일은 2026-11-25 에
              이름 옆(`staleTail`)으로 갔다 — 값 자리에 날짜가 서면 열이 「수」로 안 읽힌다. */
          r.lastText ?? (r.last == null ? null : fmtLevel(r.last, r.digits)),
          chg('d1', r, r.d1, r.abs1d),
          chg('d1w', r, r.d1w, r.abs1w),
          chg('d1m', r, r.d1m, r.abs1m),
          chg('d1y', r, r.d1y),
          <PctCell key="rng" pct={r.rangePct} label={`${r.label} 1년 자리`} />,
        ]

  /** 줄 하나 → `DenseRow`. **낡거나 이력이 없으면 고를 수 없다.** */
  const rowOf = (s: RowSpec): DenseRow => {
    const r = byId.get(s.id)
    if (!r) {
      return {id: s.id, label: s.label, cells: columns.map(() => null),
              pickable: false, staleAt: '덤프에 없음'}
    }
    /*  Level 모드에서 **셋째 단위**는 켤 수 없다 — 축이 둘뿐이다. 조용히 무시하지 않고
        `DenseTable` 의 상한과 **같은 통로**(체크칸 끔 + 까닭)로 막는다. */
    const thirdUnit = unitFull && !checked.includes(r.id) && !levelUnits.includes(r.unit)
    return {
      id: r.id,
      label: r.label,
      cells: cellsOf(r),
      staleAt: r.staleTail,
      tip: (thirdUnit
        ? `'수준'은 축이 둘이다. ${levelUnits.join(' · ')} 가 이미 자리를 썼다. `
          + `${r.unit} 를 더하려면 '기준화'로 바꾸거나 하나를 끄십시오.`
        : r.tip) ?? undefined,
      pickable: r.pickable && !thirdUnit,
    }
  }

  /*  ★★★ **묶음 머리의 체크칸을 안 세운다**(`hideHeaderPick`).
       *
       *  까닭 둘:
       *   ① ⛔ **이 까닭은 죽었다** [2026-12-01] — [OWNER 2026-11-23 D7] 「All FICC …
       *      column heads … short English」를 `docs/LABEL_RULE.md` 머리의
       *      [OWNER 2026-11-30] 이 **대체했다**. 아래 글은 **기록으로만** 남긴다.
       *      («그래도 체크칸은 안 세운다» — 까닭 ②가 혼자 선다.)
       *      [OWNER 2026-11-23] 「… short English」 — `DenseTable` 의 그 체크칸은 이름표가
       *      **「전부 켜기」/「전부 끄기」**(한국어)이고 `pickId` 가 없으면 **글자가 보인다**
       *      (실측 2026-11-23 스샷: 구역 줄마다 그 넉 자가 섰다). 그 글자는 공유 부품
       *      안에 있어 이 레인이 못 고친다 ⇒ 칸을 **안 세우는** 쪽으로 푼다.
       *   ② 한 번에 여섯까지인 표에서 「전부 켜기」는 **성립하지 않는다** — 묶음 하나가
       *      여덟 줄(Short-end)이라 누르면 상한에 걸려 멈춘다. `DenseTable` 머리말이
       *      `useTableSelection` 을 안 쓰는 까닭으로 적어 둔 그 사실이다.
       *  ⚠ 줄마다의 체크칸은 **그대로**다 — 고르는 길이 사라지는 것이 아니다.
       */
  /*  ★★★ **묶음 모양이 두 창에서 같다** [OWNER 2026-11-24]. 앞 판은 1440 에서 묶음을
       하나로 합쳤고(1920 에서는 넷·다섯) 같은 표가 창에 따라 다른 모양이었다.
       이제 줄이 **하나라도 있는 묶음**만 서고, 줄이 다 빠진 묶음은 머리도 같이 빠진다. */
  const denseGroups: DenseGroup[] = groups
    .map((g) => ({
      id: g.id,
      label: g.label,
      note: g.note,
      hideHeaderPick: true,
      rows: shown.filter((s) => s.group === g.id).map(rowOf),
    }))
    .filter((g) => g.rows.length > 0)

  /*  ★ 「외 N」은 **어디서나 같은 뜻**이다 [OWNER 2026-11-24]: 있는 줄 전부 − 그린 줄.
       표와 Monthly Change 가 같은 분모를 쓴다. */
  const totalRows = base.length + extra.length
  const hidden = plan.hidden
  const leftTitle = hidden > 0 ? `${title} · 외 ${hidden}` : title

  return (
    <HStack gap={2} vAlign="stretch" height="100%">
      <StackItem>
        {/*  ★★★ 폭은 **열의 합 + 패널 테두리**다(실측 2026-11-23):
             ⚠ **아래 수는 2026-11-23 의 것이고 두 판 낡았다**(이름 136→164 · Last 88→100 ·
             변화 넷→셋+1Y). **지금 실측은 표 800 / 상자 812 · 여유 12px** 이고
             원자재는 804/812 · 8px 다(2026-12-01 · 명세 §1). 폭의 정본은 아래
             `FX_COLUMNS`·`CMDTY_COLUMNS` 이고 이 줄은 **까닭의 기록**이다:
             체크 36 + 이름 136 + Last 88 + 변화 4x92 + 범위 132 = 760 · 테두리 54.
             첫 판은 700 이었고 표(760)가 패널보다 넓어 칸이 가로로 눌려 **접혔다**.
             ⚠ 1440 에서 오른쪽 열이 그만큼 줄어든다(1440 - 814 - 8 = 618) — 월간의
               달 칸을 44px 로 좁힌 까닭이 그것이다(`_MonthlyChange` 의 ★★★). */}
        <VStack gap={2} width={814} height="100%">
          <DenseTable
          /*  ★★★ 첫 열 머리는 **한글**이다 [OWNER 2026-11-30 · `docs/LABEL_RULE.md` 머리].
              이 자리에는 「첫 열 머리는 **영어**다 [OWNER 2026-11-23 D7]」가 적혀 있었고
              그 결정은 **대체됐다** — 「FICC, GLOBAL and ORDERBOOK use Korean to the same
              degree as the other tabs」. `docs/SHARED_QUEUE.md` #12 가 아직 D7 을 인용하지만
              **그 줄이 낡았다**(#12 는 남의 레인 줄이라 안 고쳤다 · 명세 §6 에 적었다).
              ⇒ 표가 둘이라 글자도 둘 — FX·펀딩은 줄이 **계열**이고 원자재는 **원자재**다
              (§4 용어집 「Commodities | 원자재」).
              ⚠ 짧게 — 이 글자가 이름 열의 폭 셈에 든다. */
          labelHeader={columnSet === 'commodity' ? '원자재' : '계열'}
          /*  ★ 이름 열 천장 — `Natural gas (HH)`(잉크 120) · `MSB 3M - UST 3M`(116) 이
              색점 24 + 여백 20 과 함께 한 줄로 서는 폭이다. 기본 136 에서는 둘이 접히고
              줄이 21 → 19 로 줄었다(실측 2026-11-26 · 1.1 이 드러낸 결함).
              ⚠ **원자재만 156** 이다 — 그 표는 `Unit` 열이 더 있어 폭이 상자(812)와 **딱
                같고**, `Chg 1D` 가 네 자리 수(`-3,091.0`)를 담을 8px 을 여기서 받는다.
                `Natural gas (HH)` 는 실측 잉크 123(색점 포함) + 칸 여백 16 = 139 라
                156 에 여유 17 로 든다. FX·펀딩 쪽은 164 그대로 — 그 폭을 다 쓴다. */
          labelCap={columnSet === 'commodity' ? 156 : 164}
            id="fx.table"
            noClip
            title={leftTitle}
            info={info}
            /*  ★★★ 낡은 원천 한 줄은 **머리**에 선다 — 몸통에 두면 두 줄로 접혀 40px 을
                먹고 표가 그만큼 줄을 잃는다(실측 2026-11-23: 1440 에서 한 줄 = 한 줄 반).
                HOME 이 2026-11-23 에 「외 N」을 제목 줄로 올린 것과 **같은 자리**다. */
            source={note ? `${data.source} · ${note}` : data.source}
            columns={columns}
            groups={denseGroups}
            checked={checked}
            onToggle={toggle}
            max={FICC_MAX_PICKS}
          />
        </VStack>
      </StackItem>

      <StackItem size="fill">
        <VStack gap={2} height="100%">
          <StackItem size="fill">
            <Panel
              id="fx.chart"
              title="그림"
              info={CHART_INFO}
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
                  <SegmentedControl
                    label="보기"
                    value={mode}
                    onChange={(v) => setMode(v as ModeId)}
                  >
                    {MODES.map((x) => (
                      <SegmentedControlItem key={x.id} value={x.id} label={x.label} />
                    ))}
                  </SegmentedControl>
                </HStack>
              }
            >
              <ChartLegend series={legend} onRemove={toggle} />
              {lines.length === 0 ? (
                <Text type="supporting" color="secondary">
                  고른 계열 없음. 왼쪽 표에서 줄을 켠다.
                </Text>
              ) : (
                <SeriesChart
                  dates={shownDates}
                  series={lines.map((l) => ({
                    id: l.id, label: l.label, values: l.values, axis: l.axis,
                  }))}
                  digits={lines[0]?.digits ?? 2}
                  height="fill"
                  label={
                    `Chart ${lines.length} series · ${mode === 'level' ? 'Level' : 'Rebased'}`
                    + ` · ${shownDates[0] ?? '-'} ~ ${shownDates.at(-1) ?? '-'}`
                    + ` · ${[...new Set(lines.map((l) => l.unit))].join(' / ')}`
                  }
                />
              )}
              {fullPicks && (
                <Text type="supporting" color="secondary">
                  {`한 번에 ${FICC_MAX_PICKS}계열까지다. 더하려면 하나를 끈다.`}
                </Text>
              )}
            </Panel>
          </StackItem>
          {/*  ★★★ 월간은 **제 키**이고 그림이 남는 자리를 받는다(`StackItem size="fill"`).
               첫 판은 월간 패널에도 `fill` 이 있어서 1440 에서 **465px** 을 먹고 그림을
               180px 로 눌렀다(실측) — 그림 바닥 360 을 두 배로 깼다. */}
          {/*  ★★★ **둘 다 `size="fill"`** 이다 — 오른쪽 열의 split 을 내용에서 떼어 낸다.
               `static` + `flexShrink: 0` 으로는 안 됐다(실측): `Panel` 안쪽 사슬이
               `minHeight: 100%` 라 판이 **제 내용보다 작은 키에 고정**되고 그 모자란
               12px 이 몸통 스크롤로 남는다. 둘 다 `fill` 이면 split 이 먼저 정해지고
               **그 키에 맞춰 줄 수를 센다**(위 `monthlyRows`) — 한 방향이다. */}
          {/*  키를 **박는다**(머리 ★★★). 처음 그림에서는 아직 못 쟀으므로 `fill` 로 둔다 —
               그때는 그림과 반반이고, 한 바퀴 뒤에 박힌 키로 자리 잡는다. */}
          <StackItem
            size={m ? undefined : 'fill'}
            xstyle={m ? mstyle.box(monthlyPlan.height) : undefined}
          >
          <MonthlyChange
            rows={data.rows}
            ids={monthlyRows}
            checked={checked}
            source={`${totalRows}줄 중 ${monthlyRows.length}줄`}
            hiddenNote={
              totalRows > monthlyRows.length
                ? `외 ${totalRows - monthlyRows.length}`
                : undefined
            }
          />
          </StackItem>
        </VStack>
      </StackItem>
    </HStack>
  )
}

/** 표가 요구하는 키 — 자가 읽을 수 있게 내보낸다(`tools/check_ficc_layout.py`). */
export {tableHeight}
