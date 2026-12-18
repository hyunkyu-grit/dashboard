'use client'

import { useEffect, useRef } from 'react'
import { ChartTip, useChartTip } from './ChartTip'
import {
  CandlestickSeries,
  createChart,
  CrosshairMode,
  HistogramSeries,
  LineStyle,
  TickMarkType,
  type IChartApi,
  type Time,
} from 'lightweight-charts'
import { level } from '../../lib/format'
import { CHART_FONT, gridInk } from './theme'
import { useChartTheme } from './useChartTheme'

/** 덤프가 `ohlc.order` 에 **글자로** 적어 보내는 순서. 한쪽만 고치면 이 부품이 멈춘다. */
export const OHLC_ORDER = '시 · 고 · 저 · 종'

/* 캔들 — **`lightweight-charts`(Chart by TradingView).**
 *
 * [OWNER 2026-11-09] 「이제 차팅은 앞으로 Chart by TradingView 로 전부 교체하기, 앞으로
 * 차팅은 **이걸로 고정**」 · 「아마도 라이트웨이트차트일거임」.
 * 2026-11-09 아침에 ECharts 로 지었다가 같은 날 저녁에 옮겼다. `rules/frontend.md` §그림.
 *
 * ── ★★★ 한 번 뺐던 라이브러리다 — 그 넷을 풀고 들어간다 ────────────────────────
 * 2026-11-03 에 LWC 를 뗀 까닭은 「투박해서」가 아니라 **기본값과 싸웠기** 때문이다.
 * 규약이 그 넷을 적어 뒀고, 여기서 하나씩 끈다. **안 풀면 같은 자리에서 또 진다.**
 *   ① 긴 단위가 축 꼬리로 붙어 눈금이 **폭 160px** → `localization.priceFormatter` 를
 *      **우리 `lib/format::level`** 로 지어 짧게 만든다. 단위는 축에 안 붙인다(패널이 적는다).
 *   ② 한국어 로캘 x축이 `일/2026년/3월/11` 로 섞임 → `tickMarkFormatter` 를 **우리가** 짓는다
 *      (`YY-MM` · `MM-DD`). 로캘에 맡기지 않는다.
 *   ③ 양 끝 라벨 잘림 → `fixLeftEdge`·`fixRightEdge` + `rightOffset` 으로 자리를 비운다.
 *   ④ 가로 격자가 거의 안 보임 → 색을 **토큰**에서 주고 `GRID_INK` 를 섞어 ECharts 쪽과
 *      **같은 잉크**로 맞춘다(`theme.ts::GRID_INK` 가 코이핀 19.0/255 를 재서 정한 값이다).
 *
 * ── 자료 순서 — 라이브러리의 버릇을 자료층에 박지 않는다 ──────────────────────
 * 덤프는 **「시 · 고 · 저 · 종」 자연순**으로 보내고(`ohlc.order` 가 그 글자다) 바꿔 넣는
 * 일은 이 부품이 한다(`toLwc`). ⚠ LWC 는 ECharts 와 달리 **이름 있는 객체**
 * (`{time, open, high, low, close}`)를 받으므로 자리 뒤집힘이 원리상 안 난다 — ECharts
 * 판에서 설명창이 한 칸씩 밀렸던 결함(`[자리번호, 열림, 닫힘, 저, 고]`)이 **사라진다.**
 * 그래도 `order` 단언은 **남긴다**: 덤프가 순서를 바꾸면 여기가 조용히 틀리기 때문이다.
 *
 * ── 색 — 상승 초록이 «아니다». 좋/나쁨 축이다 ──────────────────────────────────
 * ⛔ `rules/frontend.md` 「상승 초록/하락 빨강(우리는 좋/나쁨 축)은 안 가져온다」.
 *   그런데 오른 봉이 초록이다 — 모순이 아니라 축이 그렇게 떨어진다: 국채선물 **가격**이
 *   오르면 금리가 내린 것이라 강세고, 규약이 `good='up'` 을 「가격 · **순매수**」에 걸어 뒀다.
 *   ⇒ 토큰 `t.good`/`t.bad` 를 쓴다. TradingView 기본색(`#26a69a` 류)을 **안 쓴다.**
 * ⚠ 금리·스프레드(오르면 나쁨)를 그리려면 `good` 손잡이를 먼저 만들어야 한다 — 지금 이
 *   부품이 받는 것은 `good='up'` 인 계열(가격·순매수)뿐이다.
 *
 * ⚠⚠ **캐논과 어긋나는 자리 하나를 «알고» 둔다.** 규약은 「색은 **변화분에만**. 레벨에는
 *   입히지 않는다」인데, LWC 의 **마지막 값 배지**는 끄지 않는 한 마지막 봉의 방향으로
 *   칠해진다(내린 날이면 빨강). 배지의 **수는 레벨**이므로 엄밀히는 규약 밖이다.
 *   그래도 두는 까닭 둘: ① 색이 말하는 것은 **그 봉의 방향**(변화분)이고 수만 레벨이다
 *   ② [OWNER 2026-11-09] 가 차팅을 이 라이브러리로 **고정**했고 저쪽의 관례가 그것이다.
 *   ⇒ **지우지 마라.** 「레벨에 색이 들어갔다」로 읽고 끄면 저쪽 관례를 깨는 쪽이 된다.
 *     ECharts 판에서는 이 자리를 중립 토큰(`t.strong`)으로 손수 그렸었다 — 그 선택은
 *     라이브러리가 배지를 안 줬기 때문이지 규약이 더 엄했기 때문이 아니다.
 *
 * ── x축 ──────────────────────────────────────────────────────────────────────
 * LWC 의 시간축은 **거래일만 담으면 주말이 저절로 접힌다**(`BusinessDay` 를 준다).
 * ECharts 판에서 「범주축이라 규약의 예외」라고 길게 적어야 했던 자리가 **없어졌다** —
 * 이쪽은 시간축인데도 빈 날을 안 그린다. 넘기는 자료는 여전히 **연속 거래일**이어야 한다.
 *
 * ── 2026-11-09 저녁 — **장중 1분봉과 거래량을 이 부품이 받는다** ───────────────
 * [OWNER 2026-11-09] OHLC 박자는 「**일봉 + 1분봉까지**」다. 1분봉 화면(`scan/intraday`)을
 * 세우면서 **새 캔들 부품을 짓지 않았다** — 같은 그림을 두 번 지으면 어느 날 둘이 갈린다
 * (같은 날 커브 그림에서 정확히 그 일이 났다: 두 레인이 각자 옮겨 **가로축이 갈렸다**).
 * ⇒ 손잡이 둘을 **넓혔다.** 안 주면 일봉은 글자 한 자도 안 바뀐다:
 *   · `times` — **epoch 초**(장중). 주면 `Time` 을 수로 넘긴다. LWC 의 장중 축은 자료가
 *     없는 구간(야간·주말)을 **접으므로** 세션 다섯을 이어 붙여도 빈 땅이 안 생긴다.
 *     ⚠ `UTCTimestamp` 는 **UTC 로 찍힌다** ⇒ 덤프가 KST 벽시계를 UTC 로 읽은 초를 준다
 *       (`dump_scan_intraday.py::epoch` · 그 사실을 `tz` 에 글자로 적어 보낸다).
 *   · `volume` — 거래량 막대(`HistogramSeries`). **아래 20% 를 제 눈금으로** 쓴다.
 *     ⚠ 색은 **중립 한 색**이다(`t.hair`). 거래량은 **레벨**이고 규약이 「색은 변화분에만」
 *       이라, 오른 분을 초록으로 칠하면 레벨에 좋/나쁨을 입히는 쪽이 된다.
 *     ⚠ 거래량 **0 은 사실이다**(그 분에 거래가 없었다 — 1분봉에서 22.6%). `null` 과
 *       섞지 않는다: 0 은 그리고, `null` 인 분은 봉째로 빠진다(`toLwc` 와 같은 규칙).
 */

export type CandleSeries = {
  /** 거래일 `YYYY-MM-DD` — 장중이면 `YYYY-MM-DD HH:MM:SS`(x축은 `times` 가 쥔다). */
  dates: readonly string[]
  /** `[시, 고, 저, 종]` 자연순. 못 잰 칸은 `null`. */
  bars: readonly (readonly (number | null)[])[]
  /** 덤프가 보낸 순서 글자. `OHLC_ORDER` 와 달라지면 멈춘다. */
  order: string
  /** **장중 전용** — epoch 초. 없으면 `dates` 를 거래일로 읽는다(일봉). */
  times?: readonly number[]
  /** 거래량. 0 은 **사실**이고 `null` 은 못 잼이다. 없으면 막대를 안 그린다. */
  volume?: readonly (number | null)[]
}

export type LwcBar = { time: Time; open: number; high: number; low: number; close: number }
export type LwcBarValue = { time: Time; value: number }

/** 한 칸의 x 값 — 장중이면 epoch 초, 일봉이면 거래일 글자. 둘을 **한 자리에서** 고른다
 *  (두 자리에서 고르면 봉과 거래량의 x 가 갈린다). */
function timeAt(
  i: number,
  dates: readonly string[],
  times: readonly number[] | undefined,
): Time | null {
  if (times) {
    const s = times[i]
    return typeof s === 'number' && Number.isFinite(s) ? (s as Time) : null
  }
  const d = dates[i]
  return d ? (d as Time) : null
}

/** 자연순 `[시, 고, 저, 종]` + 날짜(또는 epoch 초) → LWC 의 **이름 있는** 봉.
 *
 * ★ 넷 중 하나라도 못 잰 날은 **봉을 안 만든다.** LWC 는 `null` 을 못 받고, 0 으로 메우면
 *   그날 가격이 0 이 된다 — 「0」과 「아직 못 잰다」를 섞지 않는 규칙의 이 부품 판이다. */
export function toLwc(
  dates: readonly string[],
  bars: readonly (readonly (number | null)[])[],
  times?: readonly number[],
): LwcBar[] {
  const out: LwcBar[] = []
  for (let i = 0; i < bars.length; i += 1) {
    const b = bars[i]
    const t = timeAt(i, dates, times)
    if (!b || t == null) continue
    const [o, h, l, c] = b
    if (o == null || h == null || l == null || c == null) continue
    out.push({ time: t, open: o, high: h, low: l, close: c })
  }
  return out
}

/** 거래량 막대 — **봉과 같은 걸러내기**를 쓴다.
 *
 * ★ 봉이 빠진 칸의 거래량도 빠진다. 안 맞추면 막대가 옆 봉 아래에 서서 **다른 분의
 *   거래량**을 말한다(자리가 밀리는 바로 그 결함의 거래량판).
 * ⚠ 거래량 `0` 은 **그린다** — 그 분에 거래가 없었다는 사실이다. `null` 만 빠진다. */
export function toLwcVolume(
  dates: readonly string[],
  bars: readonly (readonly (number | null)[])[],
  volume: readonly (number | null)[],
  times?: readonly number[],
): LwcBarValue[] {
  const out: LwcBarValue[] = []
  for (let i = 0; i < bars.length; i += 1) {
    const b = bars[i]
    const t = timeAt(i, dates, times)
    if (!b || t == null) continue
    const [o, h, l, c] = b
    if (o == null || h == null || l == null || c == null) continue
    const v = volume[i]
    if (v == null) continue
    out.push({ time: t, value: v })
  }
  return out
}

/** 눈금 글자 — **로캘에 안 맡긴다**(위 ②). 창이 넓으면 `MM-DD`, 해가 바뀌면 `YY-MM`. */
export function tickText(d: string, firstOfYear: boolean): string {
  return firstOfYear ? `${d.slice(2, 4)}-${d.slice(5, 7)}` : d.slice(5)
}

/** 장중 눈금 글자 — `HH:MM`, 날이 바뀌는 눈금은 `MM-DD`.
 *
 * ★ 「날이 바뀌는 눈금인가」를 **우리가 짐작하지 않는다** — LWC 가 `tickMarkType` 으로
 *   말해 준다(`Year`·`Month`·`DayOfMonth` 는 날 단위, `Time` 이하가 분 단위다).
 *   짐작하면 세션 첫 분이 09:01 이라는 가정이 박히고, 그 가정은 역사상 세 번 틀렸다
 *   (세션 시작이 10:02 → 09:01 → 08:46 으로 바뀌었다 · `dump_scan_intraday.py` 머리 ①).
 * ⚠ epoch 는 **UTC 로 읽는다** — 덤프가 KST 벽시계를 UTC 초로 눌러 보낸다(위 `times`). */
export function tickTimeText(sec: number, dayTick: boolean): string {
  const d = new Date(sec * 1000)
  const p = (n: number) => String(n).padStart(2, '0')
  return dayTick
    ? `${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`
    : `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`
}


export function Candles({
  dates,
  bars,
  order,
  times,
  volume,
  label,
  digits = 2,
}: CandleSeries & {
  /** 무엇의 캔들인가 — `aria-label` 에 쓴다. */
  label: string
  /** 소수 자리. 가격 2 · 계약 0. 단위 글자는 축에 **안 붙인다**(위 ①). */
  digits?: number
}) {
  const t = useChartTheme()
  const box = useRef<HTMLDivElement | null>(null)
  const tip = useChartTip<{ date: string; rows: { k: string; v: string }[] }>()
  const mismatch = order !== OHLC_ORDER

  useEffect(() => {
    if (!box.current || !t || mismatch) return
    const el = box.current
    const chart: IChartApi = createChart(el, {
      autoSize: true, // 상자가 높이를 준다 — 수로 안 박는다
      layout: {
        background: { color: 'transparent' },
        textColor: t.muted,
        fontFamily: t.font,
        fontSize: CHART_FONT.axis,
        attributionLogo: false, // 자리를 먹는다. 표기는 패널 출처 줄이 글자로 한다
      },
      grid: {
        horzLines: { color: gridInk(t), style: LineStyle.Solid },
        vertLines: { color: gridInk(t), style: LineStyle.Solid },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: t.strong, scaleMargins: { top: 0.08, bottom: 0.08 } },
      timeScale: {
        borderColor: t.strong,
        //   ③ 양 끝 라벨이 잘리던 자리 — 끝을 고정하고 오른쪽에 자리를 비운다.
        fixLeftEdge: true,
        fixRightEdge: true,
        rightOffset: 2,
        //   ② 로캘에 안 맡긴다. 일봉은 `BusinessDay`(객체·글자) · 장중은 **수**로 들어온다.
        tickMarkFormatter: (time: Time, tickType: TickMarkType) => {
          if (typeof time === 'number') {
            return tickTimeText(time, tickType <= TickMarkType.DayOfMonth)
          }
          const d =
            typeof time === 'string'
              ? time
              : typeof time === 'object' && 'year' in time
                ? `${time.year}-${String(time.month).padStart(2, '0')}-${String(time.day).padStart(2, '0')}`
                : ''
          return d ? tickText(d, d.slice(5, 10) <= '01-31') : ''
        },
      },
      localization: {
        //   ① 축 눈금의 수는 **우리 서식기**가 짓는다 — 표와 그림이 같은 수를 보인다.
        priceFormatter: (p: number) => level(p, digits),
        //   십자선의 시각 — **장중에서만** 분까지 적는다. 가로 눈금은 하루가 230px 라
        //   날짜만 서는데(라이브러리가 고른다), 1분봉에서 「그 봉이 몇 시인가」는 십자선이
        //   답할 자리다. 일봉(`times` 없음)은 라이브러리 기본을 그대로 둔다.
        timeFormatter: (time: Time) =>
          typeof time === 'number'
            ? `${tickTimeText(time, true)} ${tickTimeText(time, false)}`
            : String(time),
      },
    })

    const series = chart.addSeries(CandlestickSeries, {
      upColor: t.good,
      downColor: t.bad,
      borderUpColor: t.good,
      borderDownColor: t.bad,
      wickUpColor: t.good,
      wickDownColor: t.bad,
      priceFormat: { type: 'price', precision: digits, minMove: 10 ** -digits },
    })
    series.setData(toLwc(dates, bars, times))

    //   거래량 — **아래 20% 를 제 눈금으로** 쓴다. 가격 눈금과 섞으면 막대가 봉을 덮는다.
    //   ⚠ 색은 중립 한 색이다(머리 ⚠) — 레벨에 좋/나쁨을 입히지 않는다.
    if (volume) {
      const bars_ = chart.addSeries(HistogramSeries, {
        color: t.hair,
        priceScaleId: 'vol',
        priceFormat: { type: 'volume' },
        lastValueVisible: false,
        priceLineVisible: false,
      })
      bars_.setData(toLwcVolume(dates, bars, volume, times))
      chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } })
    }

    chart.timeScale().fitContent()

    /*  [OWNER 2026-11-16] 말풍선 — 캔들에도 십자선 상자를 붙인다(선 그림과 같은 부품).
        시·고·저·종 넷을 한 상자에 적는다. */
    chart.subscribeCrosshairMove((p) => {
      const d = p.time == null || p.point == null ? null : (p.seriesData.get(series) as { open?: number; high?: number; low?: number; close?: number } | undefined)
      if (!d || d.open == null) {
        tip.hide()
        return
      }
      const at = typeof p.time === 'number' ? new Date(p.time * 1000).toISOString().slice(0, 16).replace('T', ' ') : String(p.time)
      tip.show({
        left: p.point?.x ?? 0,
        top: p.point?.y ?? 0,
        data: {
          date: at,
          rows: [
            { k: '시', v: (d.open as number).toFixed(digits) },
            { k: '고', v: (d.high as number).toFixed(digits) },
            { k: '저', v: (d.low as number).toFixed(digits) },
            { k: '종', v: (d.close as number).toFixed(digits) },
          ],
        },
      })
    })

    return () => chart.remove()
  }, [dates, bars, times, volume, t, mismatch, digits, tip.show, tip.hide])

  if (mismatch) {
    /* 건조하게 한 줄(`rules/frontend.md` 「말투 — 건조하게」). 설명하지 않는다. */
    return (
      <p className="text-legal text-muted">
        캔들 자료 순서 불일치 — 덤프 {order} · 부품 {OHLC_ORDER}
      </p>
    )
  }

  return (
    <div className="relative h-full min-h-0 w-full min-w-0 flex-1">
    <div
      ref={box}
      role="img"
      /* 셈하는 단위가 **자료의 박자**를 따른다 — 장중 2,100칸을 「거래일」이라 읽어 주면
         화면이 거짓말을 한다(`times` 가 있으면 1분봉이다). */
      aria-label={`${label} 캔들 ${dates.length}${times ? '분' : '거래일'}`}
      className="h-full min-h-0 w-full min-w-0"
    />
      {t && tip.open && tip.data ? (
        <ChartTip t={t} left={tip.left} top={tip.top}>
          <div className="sr-tnum">{tip.data.date}</div>
          {tip.data.rows.map((r) => (
            <div key={r.k} className="flex items-center gap-2">
              <span>{r.k}</span>
              <span className="sr-tnum ml-auto">{r.v}</span>
            </div>
          ))}
        </ChartTip>
      ) : null}
    </div>
  )
}
