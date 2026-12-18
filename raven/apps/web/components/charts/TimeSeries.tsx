'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { type Zone, attachZones } from './zones'
import {
  createChart,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  LineType,
  type IChartApi,
  type ISeriesApi,
  type Time,
} from 'lightweight-charts'
/* ⚠ ECharts 쪽 헬퍼(`chartGrid`·`timeAxis`·`valueAxis`·`endBadge`·`stackBadges`…)는
   **더 이상 안 쓴다** — LWC 가 축·배지·격자를 제 손으로 그린다. 남은 것은 «수와 글자»를
   짓는 것들뿐이고, 그 수는 두 라이브러리가 **같이** 쓴다. */
import {
  AXIS_TICKS,
  CHART_FONT,
  gridInk,
  seriesPalette,
  splitUnit,
  tickSuffix,
  strokeWidth,
  unitFormatter,
  valueExtent,
} from './theme'
import { ChartTip, useChartTip } from './ChartTip'
import { useChartTheme } from './useChartTheme'
import type { ChartTokens } from './theme'
import {
  RangeTabs,
  hasMonthlyTime,
  medianStepDays,
  normalizeTime,
  sliceRange,
  type Point,
  type RangeKey,
} from './RangeTabs'


/* 시계열 선 — **ECharts 시간축.**
 *
 * ── 왜 lightweight-charts 를 뗐나 (2026-11-03, 레인 H) ──────────────────────
 * 오너: 「지금 그래프 라이트웨이트로 그리는 게 맞는지 의심되는데 **너무 투박하게** 그려져서」.
 * 답: **라이브러리가 투박한 게 아니다.** 그런데 **고칠 때마다 기본값과 싸웠다.** 실측 셋:
 *   ① 긴 단위를 축 꼬리로 붙이니 눈금 여덟 줄이 `1560.00달러당 현지통화` 를 되풀이하고
 *      폭 160px 를 먹고 값 배지와 겹쳤다
 *   ② 한국어 로캘 x축이 `일 / 2026년 / 3월 / … / 11` 로 섞였고, `tickMarkFormatter` 로
 *      고쳤더니 이번엔 **양 끝 라벨이 잘렸다**(그 자리가 이 판의 첫 수락 조건이다)
 *   ③ 가로 격자가 점선+연한 색이라 확대해야 보였다
 * 같은 싸움을 **ECharts 쪽에서는 `theme.ts` 가 이미 끝내 놨다** — 축선·격자·계열색 열하나·
 * 값 배지·단위 꼬리·ΔE 배정이 전부 재서 박혀 있다. 라이브러리를 하나 줄이면 두 벌을
 * 맞추는 일도 같이 사라진다(코이핀은 자체 SVG, Valley 는 uPlot — 둘 다 LWC 를 안 쓴다).
 * ★ **캔들·호가 스트리밍 테이프를 지을 때는 lightweight-charts 를 다시 본다.**
 *
 * ── 지키는 것 ────────────────────────────────────────────────────────────────
 * · **못 잰 날(`v: null`)은 구멍이다.** 0 으로 메우거나 양옆을 잇지 않는다(`connectNulls:false`).
 * · **오른쪽 끝 값 배지** — 코이핀이 범례 대신 쓰는 장치. 자리는 `stackBadges` 가 센다.
 * · **축 눈금에 긴 단위를 안 붙인다.** 짧은 기호(`%`·`bp`)만(`tickSuffix`).
 * · x축 날짜 자는 우리 것(`timeTickLabel`) — 해 `2026` · 달 `3월` · 날 `11.03`.
 * · 가로·세로 격자 **실선**, 잉크는 `GRID_INK`(코이핀 19/255 실측) · 계열색은 ΔE 가 가장 먼 조합.
 * · 선은 **1px**(초점만 2px) · **마디 점 없음** — 둘 다 코이핀 시계열 실측이다.
 * · 계단선(`step`)·초점 계열(`focus`) 유지.
 *
 * ── 2026-11-03 전판에서 가져온 것 — **「영업일 계열」 전제를 뺀 자리** ──────────
 * 쓰려는 계열의 간격이 일별만이 아니다(정책금리 주간 · 금통위 118일 · 실효환율 월간).
 *   ① 창을 **날짜로** 자른다 — `RangeTabs.sliceRange`.
 *   ② `step` 계열은 **계단선**이고 창 왼쪽 밖의 관측 하나를 끌어온다.
 *   ③ **실제로 그린 구간**을 수로 적는다. 탭이 「1M」인데 계단 계열이라 넓어졌으면 그 사실이
 *      화면에 있어야 한다 — 없으면 탭이 거짓말을 한다.
 * ★ 그래서 x축이 **범주축이면 안 된다.** 등간격으로 세우면 118일 뜀과 하루가 같아 보인다.
 */

export type Series = {
  id: string
  label: string
  points: readonly Point[]
  /**
   * 이 계열의 **단위**. `axes` 와 짝이다 — 적힌 단위의 축에 올라탄다.
   * 안 적으면 첫 축(또는 그림 하나뿐인 `unit`)이다.
   */
  unit?: string
  /**
   * **창을 자른 뒤** 그 창 안에서 다시 셈할 것. 정규화 그림이 쓴다.
   *
   * ★ 자르기 «뒤»여야 하는 까닭: 「창 첫날 대비」는 **창이 정한다.** 미리 눕혀 놓고
   *   자르면 1M 을 눌러도 1년 전 기준이 그대로 남아 선이 0 에서 출발하지 않는다.
   * ⚠ 날짜(`t`)를 바꾸지 않는 함수여야 한다 — 축과 「그린 구간」 글자가 어긋난다.
   */
  rebase?: (pts: readonly Point[]) => Point[]
  /** 선을 굵게 세울 것인가(초점 계열). */
  focus?: boolean
  /**
   * **막대**로 그릴 것인가(`'bars'`). 기본은 선이다.
   *
   * ⛔ 왜 필요한가 — [OWNER 2026-11-10] 「**그냥 일별 외국인 매수세** 이런거(이런거 할 때는
   *   어쩔 수 없이 **OHLC를 포기**해야겠지..)」. 일별 순매수는 하루가 **한 수**이고, 그 수는
   *   **구간이 아니라 사건**이다 — 선으로 이으면 「어제 +500 에서 오늘 −300 으로 서서히
   *   흘렀다」로 읽히지만 실제로는 두 날에 각각 한 번 산 것이고 **그 사이에는 값이 없다.**
   *   누적(`cum`)은 이어지는 양이라 선이 맞다 ⇒ 한 그림에 **막대 + 선**이 같이 선다.
   *
   * ★ 막대 색은 **칸마다** `good`/`bad` 로 칠한다(양수 초록 · 음수 빨강). 계열색을 쓰지
   *   않는 까닭: 부호가 뜻의 전부인 계열이라 색이 「분류」가 아니라 「좋/나쁨」을 말해야
   *   한다([OWNER 2026-11-02] 「좋은 건 초록」 · `good='up'` 자리다).
   * ⚠ 그래서 **`good` 이 `'up'` 인 계열에만** 쓴다. 금리처럼 내리는 것이 좋은 계열에
   *   막대를 켜면 색이 거꾸로 선다 — 그 계열은 선으로 둬라.
   */
  kind?: 'line' | 'bars'
  /**
   * **계단선**으로 그릴 것인가. 정책금리·기준금리처럼 «바뀐 날에만» 점이 있는 계열은
   * 점을 직선으로 이으면 「두 달에 걸쳐 서서히 올랐다」로 읽힌다 — 실제로는 하루에
   * 25bp 올랐고 나머지 날은 그대로였다. 계단이 그 사실의 모양이다.
   */
  step?: boolean
}

/** 배지 한 칸의 높이(글자 10px + 위아래 여백 2px + 테두리 없음). 코이핀 실측 ≈ 13px. */
const _BADGE_H = CHART_FONT.badge + 4

/** epoch 초(KST 벽시계를 UTC 로 읽은 것) → `HH:MM`. 눈금과 「그린 구간」이 **같은 자**를 쓴다. */
function hhmmOf(sec: number): string | null {
  if (!Number.isFinite(sec)) return null
  const d = new Date(sec * 1000)
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`
}

/** 값축이 자료에 남기는 숨구멍 — **0**. 까닭은 `extAt` 주석에 있다(두 군데서 주지 않는다). */
const AXIS_MARGINS = { top: 0, bottom: 0 } as const

/** 마지막 점과 오른쪽 테두리 사이에 비우는 **칸 수**. 끝 값 배지가 앉을 자리다. */
const RIGHT_OFFSET = 3

/** 뜨는 상자가 적는 것 — 날짜 한 줄과 계열마다 한 줄. */
type TipRow = { name: string; value: string; color: string; y: number | null }
/** `flip` — 커서가 플롯 폭 35% 를 넘으면 말풍선이 커서 **왼쪽**에 선다. `w` 는 플롯 폭(px). */
type TipData = { date: string; rows: TipRow[]; flip: boolean; w: number }
/** 끝 라벨 알약 — 값축 자리에 계열색으로. LWC 내장 라벨은 플롯 안으로 넘어와서 껐다(명세 E4). */
type Pill = { top: number; text: string; color: string }
const PILL_GAP = 15
const BUBBLE_GAP = 22 // 말풍선 높이 18 + 4px 떼기
const BUBBLE_MAX = 6 // 이보다 많으면 목록 상자 하나

/**
 * 십자선이 집은 시각을 **글자로**. 축 눈금과 달리 여기서는 **자르지 않는다** —
 * 축은 폭이 좁아 `MM-DD` 로 줄이지만 상자는 어느 해인지까지 적는다.
 */
function stampOf(time: Time): string {
  if (typeof time === 'number') return hhmmOf(time) ?? ''
  return typeof time === 'string' ? time : ''
}

export function TimeSeries({
  series,
  height = 220,
  initial = '1Y',
  unit,
  tick,
  digits,
  legend,
  axes,
  ranges,
  intraday = false,
  zones = [],
}: {
  series: readonly Series[]
  /** 수(px) 또는 `'fill'`(제 상자를 채운다). */
  height?: number | 'fill'
  initial?: RangeKey
  /**
   * 계열의 단위 — **한 그림에 하나**. 섞이면 부르는 쪽이 나눈다.
   * 하는 일 둘: ① 수 서식을 고른다(`bp` → `bp()` · `%` → `rate()` · 그 밖 → `level`)
   * ② 짧으면(세 글자 이하) 눈금·배지 **꼬리**가 된다. 긴 이름은 **어디에도 안 선다** —
   * 패널 머리의 출처 한 줄이 그 일을 한다(코이핀 `gyld` 가 그 모양이다).
   */
  unit?: string
  /** 꼬리를 손으로 정할 때. 비우면 `unit` 이 짧을 때 그걸 쓴다. */
  tick?: string
  /** `%`·`bp` 가 **아닌** 단위(원/달러·지수)의 고정 소수 자리. 금리·bp 는 오너 규칙이 정한다. */
  digits?: number
  /**
   * 기간 탭 **아래 · 그림 위**에 설 줄(보통 계열 고르개 칩).
   *
   * ★ 자리가 여기인 까닭은 실물이다 — `gyld_행렬틴트.jpg` 에서 위에서부터
   *   **기간 탭 → 범례 칩 → 그림** 순이다.
   */
  legend?: React.ReactNode
  /** 내걸 기간 칸 — 안 적으면 기본 여섯이다(`RangeTabs.DEFAULT_RANGE_KEYS`). */
  ranges?: readonly RangeKey[]
  /**
   * **값축 목록.** 하나면 지금까지와 같고, **둘이면 왼쪽·오른쪽으로 갈라 선다.**
   *
   * ⛔ 왜 넓혔나(2026-11-04, 홈 레인): 홈의 정규화 그림은 금리(bp)와 환율(%)을 **같은
   *   그림에** 올린다. 이 부품은 단위를 하나만 받았고(`oneUnit` 이 둘이면 **던진다**),
   *   그래서 섞인 그림을 그릴 수 없었다. 단위를 하나로 뭉개면 「3bp 올랐다」와 「3%
   *   올랐다」가 **같은 높이**에 서서 그림이 거짓말을 한다 ⇒ 축을 둘로 가른다.
   *
   * ⚠ 둘까지다. 셋이 되면 어느 선이 어느 축인지 사람이 못 따라간다 — 패널을 나눠라.
   * ⚠ 계열은 제 `unit` 으로 축을 고른다. 못 찾으면 **첫 축**이다.
   */
  axes?: readonly { unit: string; name: string; digits?: number; tick?: string }[]
  /**
   * **장중 축**(하루 안). `t` 가 `YYYY-MM-DD` 가 아니라 **epoch 초 글자**다.
   *
   * ★★★ 왜 꼭지가 필요한가 — 이 부품의 시각은 `RangeTabs.normalizeTime` 을 지나며
   *   `YYYY-MM-DD` 로 **정규화**된다. `HH:MM` 은 `null` 이라 **점이 조용히 버려진다**
   *   (2026-11-11 실측: 장중 경로를 그대로 넘기면 빈 그림이 뜬다). 날짜 계열과 장중
   *   계열은 **자르는 법도 눈금도 다르므로** 글자 꼴로 가르지 않고 꼭지로 가른다.
   * ⇒ 참이면 ① 기간 탭을 **안 세우고**(하루치라 1M·1Y 가 뜻이 없다) ② 창을 **안 자르고**
   *   ③ 눈금을 `HH:MM` 로 찍는다. 축 둘·범례·십자선은 그대로다.
   * ⚠ epoch 는 **KST 벽시계를 UTC 로 읽은 초**다(`dump_flow_intraday::_epoch_kst` ·
   *   `dump_scan_intraday::epoch` 와 같은 약속). LWC 가 UTC 로 찍으므로 그래야 `09:00`
   *   이 `09:00` 으로 선다.
   */
  intraday?: boolean
  /**
   * **날짜 구간 음영** — Flow 명세: 「신호는 오직 이것으로만 보인다(표에는 칠도 배지도
   * 글자도 없다)」. 계열 **뒤**에 깔리고 창 안쪽 위에 작은 글자가 선다.
   *
   * ★ 색은 **부르는 쪽이 토큰에서 푼 값**이다 — 이 부품도, `zones.ts` 도 hex 를 안 적는다.
   * ⚠ 기간 탭을 눌러도 같이 움직인다(프리미티브가 `timeToCoordinate` 를 쓴다) — HTML 로
   *   덮는 길을 고르면 창을 끌 때 그림과 음영이 따로 논다.
   */
  zones?: readonly Zone[]
}) {
  const t = useChartTheme()
  const box = useRef<HTMLDivElement>(null)
  const chart = useRef<IChartApi | null>(null)
  const [range, setRange] = useState<RangeKey>(initial)

  // 칸을 켤지는 **가장 긴 계열**이 정한다 — 하나라도 채우면 그 창은 그릴 수 있다.
  const longest = series.reduce<readonly Point[]>(
    (a, s) => (s.points.length > a.length ? s.points : a),
    [],
  )

  /* 창을 자르고 **한 번만** `[타임스탬프, 값]` 으로 바꾼다. 그리는 쪽과 세는 쪽이
     같은 배열을 보게 해서 그림과 글자가 어긋나지 않게 한다. */
  const cut = useMemo(
    () =>
      series.map((s) => {
        /* ★ **자른 뒤에** 다시 눕힌다. 「창 첫날 대비」는 창이 정하므로 순서가 바뀌면
           1M 을 눌러도 선이 0 에서 출발하지 않는다. */
        const cutPts = intraday
          ? [...s.points]
          : sliceRange(s.points, range, { anchor: s.step })
        const pts = s.rebase ? s.rebase(cutPts) : cutPts
        const data: { time: Time; value?: number }[] = []
        for (const p of pts) {
          //   장중은 epoch 초(숫자) · 날짜 계열은 `YYYY-MM-DD`(글자). LWC 가 둘 다 받는다.
          const iso = intraday ? Number(p.t) : normalizeTime(p.t)
          if (iso == null || (typeof iso === 'number' && !Number.isFinite(iso))) continue
          /* ★ 못 잰 날은 **값 없는 점**(LWC 의 whitespace)으로 넣는다 — 선이 끊긴다.
             걸러 내면 양옆이 이어져 「그날도 그 수였다」가 되고, 0 으로 넣으면 수준이
             바닥으로 떨어진다. 둘 다 없는 사실을 그림이 지어내는 것이다.
             ⚠ LWC 는 `null` 을 **못 받는다** — 그래서 `value` 를 «빼는» 것이 그 자리다. */
          if (p.v == null) data.push({ time: iso as Time })
          else data.push({ time: iso as Time, value: p.v })
        }
        return { ...s, iso: pts, data }
      }),
    [series, range],
  )

  /* 실제로 그린 구간 — **수로 적을 것**이라 그리는 쪽과 같은 배열에서 센다. */
  const drawn = useMemo(() => {
    let lo: string | null = null
    let hi: string | null = null
    let n = 0
    for (const s of cut) {
      for (const p of s.iso) {
        /*  장중은 **시각**을 적는다 — 날짜로 정규화하면 전부 `null` 이라 「자료 없음」이
            뜬다. 자료가 있는데 없다고 적는 것은 이 리포가 금지한 거짓이다
            (2026-11-11 실측: `flow/path` 가 선 다섯을 그려 놓고 「자료 없음」이라 적었다). */
        const d = intraday ? hhmmOf(Number(p.t)) : normalizeTime(p.t)
        if (d == null) continue
        if (lo == null || d < lo) lo = d
        if (hi == null || d > hi) hi = d
      }
      n = Math.max(n, s.iso.length)
    }
    return { from: lo, to: hi, n }
  }, [cut, intraday])

  const stepDays = medianStepDays(longest)
  const monthly = series.some((s) => hasMonthlyTime(s.points))

  /* 배지 글자 — **이름(단위 괄호를 뗀 것) + 값**. 폭을 재야 홈통을 넓힐 수 있어서
     그리기 전에 만든다. 어림으로 잡으면 한글 이름에서 배지가 잘린다. */
  /** 값축 목록. 안 주면 **하나**이고 지금까지와 똑같이 돈다. */
  const axList = useMemo(
    () =>
      axes && axes.length > 0
        ? axes.slice(0, 2).map((a) => ({ unit: a.unit, name: a.name, digits: a.digits ?? digits, tick: a.tick ?? tick }))
        : [{ unit: unit ?? '', name: '', digits, tick }],
    [axes, unit, digits, tick],
  )
  /** 계열 → 축 번호. 못 찾으면 **첫 축**이다(조용히 떨어뜨리지 않는다). */
  const axisOf = useMemo(
    () =>
      cut.map((s) => {
        const i = axList.findIndex((a) => a.unit === (s.unit ?? unit ?? ''))
        return i < 0 ? 0 : i
      }),
    [cut, axList, unit],
  )
  const fmtAt = useMemo(
    () => axList.map((a) => unitFormatter(a.unit, a.digits)),
    [axList],
  )
  const sufAt = useMemo(() => axList.map((a) => tickSuffix(a.unit, a.tick)), [axList])

  const shown = useMemo(
    () =>
      cut.map((s, i) => {
        const ai = axisOf[i] ?? 0
        const fmt = fmtAt[ai] as (v: number) => string
        const last = [...s.data].reverse().find((d) => d.value != null)
        return {
          name: splitUnit(s.label).name,
          value: last ? `${fmt(last.value as number)}${sufAt[ai] ?? ''}` : '',
        }
      }),
    [cut, axisOf, fmtAt, sufAt],
  )

  /** 그림을 읽어 줄 한 줄 — 캔버스에는 글자가 없다. 고를 것이 캔버스 안에 없으므로
   *  `role="img"` 가 맞다(고르는 일은 밖의 칩이 한다 — 프런트 규약 「키보드」절). */
  const aria = useMemo(() => {
    const head = `시계열 ${series.length}계열 · ${drawn.from ?? ''} ~ ${drawn.to ?? ''}`
    const body = shown.map((s) => `${s.name} ${s.value || '미수집'}`).join(' · ')
    return `${head} · ${body}`
  }, [series.length, drawn, shown])

  /** `'fill'` 이면 **제 상자를 채운다** — 수를 안 받는다(높이를 수로 박으면 뷰포트마다
   *  바닥이 비거나 그림이 잘린다, [OWNER 2026-11-04]). */
  const fill = height === 'fill'

  /** 커서를 따라다니는 상자의 상태. 부품은 **집에 있던 것**(`ChartTip`)을 쓴다 —
   *  그 부품이 패널 끝에서 제 크기를 재서 안쪽으로 뒤집는다(잘림 방지). */
  const tip = useChartTip<TipData>()
  const [pills, setPills] = useState<Pill[]>([])

  /**
   * 값축마다 **눈금 간격을 우리가 고정한다** — [OWNER 2026-11-12] 「간격이 딱딱딱 나와야
   * 하는데 지금은 너무 가변적」.
   *
   * ★★★ **LWC v5 에는 눈금 간격 손잡이가 없다.** 그래서 손잡이를 찾는 대신 **범위**를 준다:
   *   집에 있던 `valueExtent`(ECharts 때 쓰던 자)가 두 끝을 **같은 간격의 배수**로 끊어
   *   주므로, 그 범위를 `autoscaleInfoProvider` 로 넘기면 LWC 가 그 안에서 고르는 눈금이
   *   그 배수에 떨어진다. `zero: 'never'` 다 — 선·수준 축에 0 을 끼우면 3.5% 커브가
   *   0~4.5% 축에 납작하게 눕는다(`theme.ts::valueExtent` 의 ⛔ 절).
   * ⚠ 그래서 `scaleMargins` 를 **0 으로** 내렸다. 10% 를 남기면 LWC 가 보는 범위가 우리
   *   범위보다 넓어져 눈금이 배수에서 **다시 어긋난다**. 숨구멍은 `valueExtent` 가 이미
   *   4%(`AXIS_PAD`) 주고 배수로 올려 둔다 — 두 군데서 주면 축이 자료의 두 배가 된다.
   * ⬜ **그래도 LWC 가 눈금을 조용히 버리면**(안 들어가는 줄을 말없이 뺀다) 다음 수는
   *   값축 라벨을 끄고 `priceToCoordinate` 로 겹쳐 그리는 것이다. 먼저 이걸 재 본다.
   */
  const extAt = useMemo(
    () =>
      axList.map((_, ai) => {
        const vals: (number | null)[] = []
        cut.forEach((sr, i) => {
          if ((axisOf[i] ?? 0) !== ai) return
          for (const d of sr.data) vals.push(d.value ?? null)
        })
        return valueExtent(vals, { zero: 'never', target: AXIS_TICKS })
      }),
    [axList, cut, axisOf],
  )

  /* ── 그린다 — `lightweight-charts`. 테마·자료·축이 바뀌면 다시. ──────────── */
  useEffect(() => {
    if (!t || !box.current) return
    const el = box.current
    /* 그린 구간이 400일을 넘으면 `YY-MM`, 아니면 `MM-DD` — 축 전체가 한 서식이다. */
    const ds = cut.flatMap((sr) => sr.data.map((d) => d.time)).filter((x): x is string => typeof x === 'string')
    const longSpan = ds.length > 1 && Date.parse(ds[ds.length - 1] as string) - Date.parse(ds[0] as string) > 400 * 864e5    /*  음영 프리미티브를 뗄 손잡이 — 그림을 지울 때 같이 뗀다(안 떼면 누수다). */
    let detachZones: (() => void) | null = null
    const c: IChartApi = createChart(el, {
      autoSize: true,
      layout: {
        background: { color: 'transparent' },
        textColor: t.muted,
        fontFamily: t.font,
        fontSize: CHART_FONT.axis,
        attributionLogo: false,
      },
      grid: {
        horzLines: { color: gridInk(t), style: LineStyle.Solid },
        vertLines: { color: gridInk(t), style: LineStyle.Solid },
      },
      /* 내장 축 라벨(검은 상자)은 끈다 — 날짜·값은 계열별 말풍선이 적는다(명세 E2). */
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { labelVisible: false },
        horzLine: { labelVisible: false },
      },
      /* 값축은 **오른쪽이 기본**(코이핀 실측). 둘째 축이 있으면 왼쪽이 열린다.
         ⚠ `scaleMargins` 가 **0** 인 까닭은 위 `extAt` 주석에 있다 — 숨구멍을 두 군데서
         주면 눈금이 배수에서 어긋나고 축이 자료의 두 배가 된다. */
      rightPriceScale: { borderColor: t.strong, scaleMargins: AXIS_MARGINS },
      leftPriceScale: {
        visible: axList.length > 1,
        borderColor: t.strong,
        scaleMargins: AXIS_MARGINS,
      },
      timeScale: {
        borderColor: t.strong,
        fixLeftEdge: true,
        fixRightEdge: true,
        /* ★ 마지막 점을 테두리에서 **띄운다**. 없으면 끝 값 배지가 플롯 쪽으로 넘어와
           마지막 수에 겹친다(`rules/frontend.md` §그림 ⛔③ 이 적어 둔 그 자리). */
        rightOffset: RIGHT_OFFSET,
        /* ⚠ 로캘에 안 맡긴다 — 한국어 로캘이 `일/2026년/3월/11` 로 섞어 내던 자리
           (`rules/frontend.md` §그림 ⛔②). */
        tickMarkFormatter: (time: Time) => {
          //   장중 — epoch 초를 **UTC 로** 읽는다(덤프가 벽시계를 UTC 로 넣었다).
          if (typeof time === 'number') return hhmmOf(time) ?? ''
          //   한 축에 서식 하나(감사 M8 — 앞 판은 1월만 `YY-MM` 이라 `26-01` 과 `03-03` 이 섞였다).
          const d = typeof time === 'string' ? time : ''
          return d ? (longSpan ? `${d.slice(2, 4)}-${d.slice(5, 7)}` : d.slice(5)) : ''
        },
      },
    })
    chart.current = c

    const palette = seriesPalette(t, cut.length)
    /** 뜨는 상자가 읽을 목록 — 계열 손잡이 ↔ 이름·서식·색. 상자가 계열을 다시 찾지 않는다. */
    const legends: {
      api: ISeriesApi<'Line'> | ISeriesApi<'Histogram'>
      name: string
      fmt: (v: number) => string
      suf: string
      color: string
    }[] = []
    cut.forEach((sr, i) => {
      const ai = axisOf[i] ?? 0
      const fmt = fmtAt[ai] as (v: number) => string
      const suf = sufAt[ai] ?? ''
      const priceFormat = {
        type: 'custom' as const,
        minMove: 0.0001,
        formatter: (v: number) => `${fmt(v)}${suf}`,
      }
      /** 눈금 간격을 고정하는 범위. 같은 축의 계열은 **같은 범위**를 돌려준다. */
      const ext = extAt[ai] ?? null
      const autoscaleInfoProvider = () =>
        ext ? { priceRange: { minValue: ext.min, maxValue: ext.max } } : null

      /* ── 막대 계열 — 하루가 한 수인 계열(일별 순매수) ──────────────────────────
         ★ 칸마다 색을 **값의 부호**로 준다. 선 계열과 달리 `color` 를 점에 실어야 하므로
           여기서 자료를 다시 빗는다(`setData` 가 받는 꼴이 다르다).
         ⚠ `null` 은 **건너뛴다** — 0 으로 메우면 「안 샀다」가 되고 그건 거짓이다
           (`증권사` 가 250거래일 중 0일이다). LWC 는 빠진 날을 그냥 안 그린다. */
      if (sr.kind === 'bars') {
        const bars: ISeriesApi<'Histogram'> = c.addSeries(HistogramSeries, {
          priceScaleId: ai === 0 ? 'right' : 'left',
          priceFormat,
          autoscaleInfoProvider,
          /* 끝 배지를 안 켠다 — 막대의 마지막 값은 「오늘 하루」이고, 그 자리에 서면
             누적 선의 끝 배지와 겹쳐 둘 중 하나가 LWC 안에서 가려진다. 마지막 값은
             패널 머리의 큰 수와 고르개 줄이 적는다. */
          lastValueVisible: false,
          priceLineVisible: false,
          title: splitUnit(sr.label).name,
        })
        bars.setData(
          sr.data.flatMap((d) =>
            d.value == null
              ? []
              : [{ time: d.time, value: d.value, color: d.value >= 0 ? t.good : t.bad }],
          ),
        )
        /* 막대의 칸 색은 **값의 부호**라 하나로 적을 수 없다 — 상자에서는 잉크로 둔다. */
        legends.push({ api: bars, name: splitUnit(sr.label).name, fmt, suf, color: t.ink })
        return
      }

      const line: ISeriesApi<'Line'> = c.addSeries(LineSeries, {
        color: palette[i] ?? t.ink,
        /* 선은 **1px**(초점만 2px) · 마디 점 없음 — 둘 다 코이핀 시계열 실측이다. */
        /* 폭은 토큰이다 — `--chart-stroke`/`--chart-stroke-thin`. 삼항의 **가지**에
           날 수를 적는 것이 이 가드가 한 번 놓친 꼴이다(그 시험 머리 ⛔). */
        lineWidth: strokeWidth(sr.focus ? t.stroke : t.strokeThin),
        pointMarkersVisible: false,
        /* 계단 계열은 **계단으로** 긋는다 — 직선으로 이으면 「두 달에 걸쳐 서서히
           올랐다」로 읽힌다(실제로는 하루에 25bp). */
        ...(sr.step ? { lineType: LineType.WithSteps } : {}),
        /* ★ 범례 대신 **선 끝 배지**(이름 + 값). 2026-11-03 Koyfin 실측으로 고른 모양이고
           LWC 가 그대로 준다 — 범례를 되살리지 마라. */
        /* 이름은 끝 라벨 알약·말풍선·범례가 들고 있다 — 축 안의 내장 제목 라벨은 안 세운다. */
        lastValueVisible: false,
        priceLineVisible: false,
        priceScaleId: ai === 0 ? 'right' : 'left',
        /* 축마다 **단위가 다르다**(bp 대 %) ⇒ 서식을 계열에 건다. 수는 우리 서식기가 짓는다.
           ⚠ 막대 계열과 **같은 꼴**을 쓴다 — 두 자리에 적으면 어느 날 한쪽만 고쳐진다. */
        priceFormat,
        autoscaleInfoProvider,
      })
      line.setData(sr.data)
      /*  음영은 **첫 선 하나에만** 붙인다 — 계열마다 붙이면 같은 창이 여러 번 칠해져
          알파가 겹치고(15% 가 40% 가 된다) 명세의 짙기가 깨진다. */
      if (zones.length > 0 && detachZones === null) {
        detachZones = attachZones(c, line, zones, t.muted)
      }
      legends.push({ api: line, name: splitUnit(sr.label).name, fmt, suf, color: palette[i] ?? t.ink })
    })
    c.timeScale().fitContent()
    /* 끝 라벨 알약 — 오른쪽 값축에 선 계열마다 하나. 겹치면 위에서부터 15px 씩 민다. */
    const place = () => {
      const got: Pill[] = []
      legends.forEach((lg, i) => {
        const sr = cut[i]
        if (!sr || sr.kind === 'bars' || (axisOf[i] ?? 0) !== 0) return
        const last = [...sr.data].reverse().find((d) => d.value != null)
        if (!last) return
        const y = lg.api.priceToCoordinate(last.value as number)
        if (y == null) return
        got.push({ top: y, text: `${lg.fmt(last.value as number)}${lg.suf}`, color: lg.color })
      })
      got.sort((a, b) => a.top - b.top)
      for (let i = 1; i < got.length; i++) {
        const prev = got[i - 1] as Pill
        const cur = got[i] as Pill
        if (cur.top < prev.top + PILL_GAP) cur.top = prev.top + PILL_GAP
      }
      setPills(got)
    }
    requestAnimationFrame(place)
    c.timeScale().subscribeVisibleLogicalRangeChange(place)
    const ro = new ResizeObserver(() => requestAnimationFrame(place))
    ro.observe(el)

    /* ── 커서를 따라다니는 상자 ──────────────────────────────────────────────────
       [OWNER 2026-11-12] 「커서 가져다대면 팝업같은게 같이 따라다니면서 띄워져있어야
       하는데 LWC 기능에서 아마 빼먹은듯」 — **맞다.** `subscribeCrosshairMove` 호출이
       이 리포에 0건이었고 십자선만 떠 있었다.
       ★ 상자를 **React 상태**로 띄운다(집 부품 `ChartTip` 이 그 모양이다). 자리는
         `param.point` 그대로 주고 **뒤집기는 그 부품에 맡긴다** — 우리가 다시 셈하지 않는다. */
    c.subscribeCrosshairMove((p) => {
      if (p.time == null || p.point == null) {
        tip.hide()
        return
      }
      const rows = legends.flatMap((lg) => {
        const d = p.seriesData.get(lg.api) as { value?: number } | undefined
        /* **못 잰 날은 줄을 안 세운다** — 0 으로 적으면 「그날 0 이었다」가 된다. */
        if (d?.value == null || !Number.isFinite(d.value)) return []
        return [{ name: lg.name, value: `${lg.fmt(d.value)}${lg.suf}`, color: lg.color, y: lg.api.priceToCoordinate(d.value) }]
      })
      if (rows.length === 0) {
        tip.hide()
        return
      }
      const w = el.clientWidth - c.priceScale('right').width()
      tip.show({ left: p.point.x, top: p.point.y, data: { date: stampOf(p.time), rows, flip: p.point.x > w * 0.35, w } })
    })

    return () => {
      //   프리미티브를 **먼저** 뗀다 — 그림을 지운 뒤 떼면 지워진 계열을 만진다.
      detachZones?.()
      ro.disconnect()
      chart.current = null
      c.remove()
    }
  }, [t, cut, axList, axisOf, fmtAt, sufAt, extAt, tip.show, tip.hide, zones])

  return (
    <div className={`flex min-w-0 flex-col gap-2 ${fill ? 'h-full min-h-0' : ''}`}>
      <div className="flex min-w-0 shrink-0 flex-wrap items-center gap-2">
        {intraday ? null : (
          <RangeTabs value={range} onChange={setRange} points={longest} {...(ranges ? { keys: ranges } : {})} />
        )}
        {/* ★ **그린 구간을 적는다.** 탭 이름만 믿게 두지 않는다 — 계단 계열은 창 왼쪽 밖의
            관측 하나를 끌어오므로 그림이 탭보다 넓어진다.
            말투는 **건조하게**(코이핀 `Displaying 1-9 out of 101 charts`) — 수와 명사만. */}
        <span className="text-label sr-tnum ml-auto text-[var(--color-fg-muted)]">
          {drawn.from && drawn.to ? `${drawn.from} ~ ${drawn.to} · ${drawn.n}점` : '자료 없음'}
          {stepDays != null && stepDays > 3 ? ` · 간격 ${stepDays}일` : ''}
          {monthly ? ' · 월별' : ''}
        </span>
      </div>
      {/* 범례 칩 — 기간 탭 **아래**, 그림 **위**(저쪽 실측 순서). */}
      {legend}
      {/* ★ 상자가 **이 자리**를 기준으로 뜬다(`position: absolute`) — 캔버스를 싸는 칸에
          `relative` 가 없으면 상자가 화면 왼쪽 위로 날아간다. */}
      <div className={`relative min-w-0 ${fill ? 'min-h-0 flex-1' : ''}`}>
        <div
          ref={box}
          role="img"
          aria-label={aria}
          className="h-full min-w-0"
          {...(fill ? {} : { style: { height } })}
        />
        {/* 끝 라벨 알약 — 값축 자리(오른쪽), 계열색 바탕·흰 글자·11px. */}
        {t &&
          pills.map((p) => (
            <span
              key={`${p.color}-${p.text}`}
              aria-hidden
              className="text-legal sr-tnum pointer-events-none absolute right-0 -translate-y-1/2 rounded-control px-1"
              style={{ top: p.top, background: p.color, color: 'var(--color-rail-fg)', lineHeight: '14px', zIndex: 10 }}
            >
              {p.text}
            </span>
          ))}
        {t && tip.open && tip.data && tip.data.rows.length <= BUBBLE_MAX ? (
          <Bubbles t={t} x={tip.left} data={tip.data} />
        ) : t && tip.open && tip.data ? (
          <ChartTip t={t} left={tip.left} top={tip.top}>
            <div className="sr-tnum">{tip.data.date}</div>
            {tip.data.rows.map((r) => (
              <div key={r.name} className="flex items-center gap-1.5">
                {/* 색 점 — 어느 선인지 글자 없이 가른다(코이핀 상자 실측). */}
                <span
                  aria-hidden
                  style={{ width: 6, height: 6, borderRadius: 999, background: r.color }}
                />
                <span>{r.name}</span>
                <span className="sr-tnum ml-auto">{r.value}</span>
              </div>
            ))}
          </ChartTip>
        ) : null}
      </div>
    </div>
  )
}

/**
 * ⛔ **빈 부품이다 — 아무것도 안 그린다.**
 *
 * 2026-11-03 까지 이 자리에 「TradingView Lightweight Charts™ (Apache-2.0)」 고지가 섰다.
 * 그 라이브러리를 뗐으므로(위 머리) 고지는 **사실이 아니게** 됐다. 지우지 않고 빈 채로
 * 두는 까닭 하나뿐이다 — 부르는 화면 넷(`curve/change`·`curve/curve`·`fx/basis`·
 * `macro/global`)이 **다른 레인 소유**라 import 를 이 레인이 못 지운다. 그쪽이 손댈 때
 * 같이 지운다.
 *
 * ★ 새 고지를 안 세우는 것은 결정이다 — [OWNER 2026-11-03] 「계보는 코이핀처럼」이고
 *   저쪽은 화면에 안 둔다. ECharts 도 Apache-2.0 이고 의무는 배포물의 `NOTICE` 지 화면이
 *   아니다. 의존성은 `package.json` 과 `pnpm-lock.yaml` 이 적는다.
 */
export function ChartAttribution() {
  return null
}

/** 계열별 말풍선(≤6) — 제 y 에 하나씩, 35% 를 넘으면 왼쪽으로, 겹치면 22px 씩 민다(명세 E2). */
function Bubbles({ t, x, data }: { t: ChartTokens; x: number; data: TipData }) {
  const rows = data.rows
    .filter((r): r is TipRow & { y: number } => r.y != null)
    .sort((a, b) => a.y - b.y)
    .map((r) => ({ ...r }))
  for (let i = 1; i < rows.length; i++) {
    const prev = rows[i - 1] as (typeof rows)[number]
    const cur = rows[i] as (typeof rows)[number]
    if (cur.y < prev.y + BUBBLE_GAP) cur.y = prev.y + BUBBLE_GAP
  }
  const side = data.flip ? { right: data.w - x + 8 } : { left: x + 8 }
  const box = {
    //   [OWNER 2026-11-13] 「말풍선은 투명하니까 뒤 그래프 때문에 안 보인다 — 흰 배경」. 토큰을
    //   CSS 변수로 **직접** 둔다(테마 객체가 아직 안 풀린 첫 그림에서 비어 보였다). 불투명.
    background: 'var(--color-popover)',
    opacity: 1,
    //   LWC 가 제 캔버스 층에 z-index 2·3 을 준다 — 안 올리면 말풍선이 십자선·선 **밑에** 그려져
    //   「투명해 보인다」(2026-11-13 실측). 알약도 같다.
    zIndex: 10,
    color: t.ink,
    border: `${t.strokeThin}px solid ${t.hair}`,
    borderRadius: 'var(--radius-control)',
    padding: '1px 6px',
    fontFamily: t.font,
    fontSize: CHART_FONT.tooltip,
    lineHeight: '16px',
    whiteSpace: 'nowrap' as const,
    pointerEvents: 'none' as const,
    position: 'absolute' as const,
  }
  return (
    <>
      <span className="sr-tip sr-tnum" style={{ ...box, ...side, top: 0 }}>
        {data.date}
      </span>
      {rows.map((r) => (
        <span key={r.name} className="sr-tip flex items-center gap-1.5" style={{ ...box, ...side, top: r.y, transform: 'translateY(-50%)' }}>
          <span aria-hidden style={{ width: 8, height: 8, borderRadius: 2, background: r.color }} />
          <span>{r.name}</span>
          <span className="sr-tnum">{r.value}</span>
        </span>
      ))}
    </>
  )
}
