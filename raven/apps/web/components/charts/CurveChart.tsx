'use client'

import { useEffect, useRef } from 'react'
import { ChartTip, useChartTip } from './ChartTip'
import {
  createChart,
  CrosshairMode,
  LineSeries,
  LineStyle,
  type IChartApi,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts'
import { curveAxis } from './curveAxis'
import { level } from '../../lib/format'
import {
  CHART_FONT,
  gridInk,
  markerSize,
  oneUnit,
  seriesPalette,
  strokeWidth,
  splitUnit,
} from './theme'
import { useChartTheme } from './useChartTheme'

/* 커브 — **`lightweight-charts` 의 `createYieldCurveChart`.**
 *
 * [OWNER 2026-11-09] 「차팅은 앞으로 Chart by TradingView 로 고정」 · 「커브차트까지만
 * 구현해두기」. 2026-11-09 에 ECharts 에서 옮겼다.
 *
 * ── ★★★ 가로축 자리는 **로그**다 ─────────────────────────────────────────────
 * [OWNER 2026-11-09] 「커브 간격 적당히 열어주는게 맞지 않을까 … **로그스케일** 사용하는
 * 방향성으로」. 셈은 `curveAxis.ts` 에 떼어 뒀고(시험이 직접 먹인다) 거기 머리에 셋을
 * 재서 적어 뒀다 — 범주축 6%/만기선형 6%/로그 **56%**(1M~3Y 가 쓰는 폭).
 * ⇒ **두 배가 같은 간격**이다. 6M→1Y 와 1Y→2Y 가 정확히 같다.
 *
 * ⚠ 그래서 **`createYieldCurveChart` 를 안 쓴다.** 그쪽은 가로축이 **개월 선형**이라
 *   자리를 바꿀 수 없고(눈금 글자도 제가 짓는다), 자리를 비틀면 글자가 거짓이 된다.
 *   ⇒ 일반 `createChart` 에 **자리를 날짜로 실어** 보내고 `tickMarkFormatter` 로 테너
 *     글자를 되돌린다. **날짜는 자리를 만드는 수단이고 뜻이 없다** — 그 사실을 여기 적는다.
 *   ★ 덤으로 **끝 배지에 값이 선다** — 만기축 차트는 이름만 찍었다(그 한계가 사라졌다).
 *
 * ── 2026-11-03 의 설계를 **반만 지켰다** ─────────────────────────────────────
 * 그때 Koyfin 실측으로 「선 그림에 범례가 없다. 선 끝에 **이름 + 값** 배지를 찍고 배지가
 * 값 순으로 정렬돼 **순위표 노릇**까지 한다」로 정했다.
 * ✅ **이름**은 선다 — `title` + `lastValueVisible` 이 가격축에 찍고 자리도 알아서 쌓는다.
 *    ⇒ 범례를 되살리지 마라. 그 44px 은 그림의 것이다.
 * ⚠ **값은 안 선다.** `createYieldCurveChart` 는 일반 시간축 차트와 **다르게** 배지에
 *   마지막 값을 안 찍는다(실측 2026-11-09). 좁혀 본 것들:
 *     · 혼잡이 아니다 — `fx/basis` 는 계열이 **하나**인데도 이름만 섰다.
 *     · 차트 전역 `localization.priceFormatter` 탓도 아니다 — 빼도 같았다.
 *     · 계열 `priceFormat`(custom) 을 걸어도 같았다. 같은 설정으로 `TimeSeries`(일반
 *       `createChart`)는 **「국고 3Y 84.8bp」로 값까지 찍는다** — 차이는 차트 종류뿐이다.
 *   ⇒ 「순위표 노릇」은 **못 한다.** 이름이 범례 몫은 하므로 그대로 두고, 값이 꼭 필요하면
 *     ① 옆에 표를 두거나 ② 이 그림만 일반 시간축 차트로 바꾸는(만기축을 포기하는) 수가 있다.
 *     **오너 결정 자리**이고, 지금은 못 한다는 사실을 적어 둔다.
 *
 *
 * ⛔ **점마다 값(`pointLabels`)을 버렸다 — 2026-11-09, [OWNER] 「점마다 값회귀든 일단 버리시고」.**
 *   HTML `span` 을 좌표에 얹어 되살리려 했는데 DOM 으로 재니 `left` 는 맞고 **`top` 이
 *   전부 0px** 이었다(상자 176px) — `priceToCoordinate` 가 이 차트에서 모든 값에 0 을
 *   돌려준다(프레임 둘·150ms·`subscribeVisibleLogicalRangeChange` 셋 다 같았다).
 *   ⇒ 틀린 자리에 숫자를 띄우느니 **안 그린다.** 커브는 **선 + 끝 배지**로 읽는다.
 *   ⚠⚠ **이 자리의 앞 글은 거짓이 됐다 — 2026-11-09 저녁.** 그 글은 「`stackPointLabels`
 *     는 안 지웠다 — 배지 더미(`stackBadges`)가 같은 알맹이(`stackColumn`)를 쓰고 **그쪽은
 *     살아 있다**」였는데, 그날 LWC 가 **제 손으로 끝 배지를 그리게** 되면서 그 더미가 같이
 *     죽었다. 실측(소비자 수): `endBadge` 0 · `badgeGutter` 0 · `badgeWidths` 0 ·
 *     `stackBadges` 0 · `stackColumn` 0 · `stackPointLabels` 0 — 남은 참조는 **주석과
 *     `theme.test.ts` 뿐**이다.
 *   ⬜ **그래서 그 여섯은 「초록인데 아무것도 안 지키는」 상태다.** 지우는 것이 맞고
 *     (`Surface.tsx`·`Treemap.tsx` 선례: 소비자 0 → 지운다), 다만 **같은 절에 살아 있는
 *     셋**(`textUnits`·`AXIS_UNIT_PX`·`axisGutter` — visx 의 `Scatter`·`DivergingStack` 이
 *     쓴다)과 `markerSize` 가 섞여 있어 네 덩이로 흩어진 수술이다. 급히 째지 않고
 *     **지금 사실만 적어 둔다** — 글이 코드보다 낡으면 다음 사람이 글을 믿고 되돌린다.
 *     ★ `plant.py` 에서 그 더미를 겨누던 펄 둘은 **이미 지웠다**(지킬 대상이 없다).
 *
 * ── ★★★ 커브 그림은 **이 부품 하나다** (2026-11-09) ─────────────────────────
 * `curve/curve` 가 제 그림(`CurveFig.tsx`)을 따로 들고 있었다. 차이는 셋이었고 **전부
 * props 로 들어왔다**: 표와 같은 자로 고른 색(`colors`) · 배지 뒷자리(`sub`) · 높이.
 * ⇒ 그 파일을 지웠다. 그 머리가 스스로 적어 둔 걱정이 **그대로 현실이 됐기** 때문이다 —
 *   「베끼면 두 커브 그림의 가로축이 어느 날 조용히 갈린다」. 실제로 갈렸다: 한쪽은
 *   오너의 **로그 간격**([OWNER 2026-11-09] 「5Y 10Y 20Y 30Y 는 1.5배씩이나 로그스케일」)
 *   이고 다른 쪽은 `createYieldCurveChart` 의 **개월 간격**이었다.
 *
 * ── 한 축에는 같은 단위만 ────────────────────────────────────────────────────
 * ⚠ 국고(%)와 BSS(bp)를 같이 그렸더니 BSS 의 폭이 축을 지배해 국고 커브가 평평한 직선으로
 *   보였다(2026-11-02 실측). 단위가 다르면 **패널을 나눈다.** `oneUnit()` 이 개발에서 던진다.
 */

export type CurveSeries = {
  name: string
  /** 배지 뒷자리 — 신원의 나머지 절반(`1주 전 2026-10-27` 처럼 **어느 날인가**).
   *  같은 커브의 다른 날을 겹쳐 보는 그림에서 이름만으로는 줄이 안 갈린다.
   *  ⚠ LWC 의 끝 배지는 계열 `title` 이고 `title` 은 **문자열 하나**다
   *    (`SeriesOptionsCommon.title: string`) — 두 줄을 세울 자리가 없어 **한 줄에** 싣는다. */
  sub?: string
  points: (number | null)[]
}



export function CurveChart({
  tenors,
  series,
  height,
  digits = 2,
  colors,
}: {
  tenors: string[]
  series: CurveSeries[]
  /** 안 주면 `--chart-h`(176px). ⚠ **옛 판과 같은 기본을 지킨다** — 라이브러리만 갈고
   *  배치 계약은 안 바꾼다. `fill` 로 바꿨더니 `fill` 을 안 켠 패널에서 높이가 0 이 돼
   *  **패널이 통째로 비었다**(실측 2026-11-09 `macro/global` 수익률곡선). */
  height?: number
  /** 배지의 소수 자리. bp 판은 1, % 판은 2~3. */
  digits?: number
  /** 안 주면 `seriesPalette`. **표가 범례 노릇을 하는 화면**은 표의 색점과 같은 자로
   *  고른 색을 넘긴다 — 따로 고르면 표와 그림의 같은 줄이 다른 색이 된다. */
  colors?: string[]
}) {
  const t = useChartTheme()
  const box = useRef<HTMLDivElement | null>(null)
  const tip = useChartTip<{ date: string; rows: { name: string; value: string; color: string }[] }>()

  /* ⚠ 한 축에 두 단위를 섞으면 **개발에서 던진다.** 이름 끝의 `(…)` 를 단위로 읽는 일은
     `theme.ts::splitUnit` 한 벌이 한다 — 여기 복사본을 두지 않는다. */
  oneUnit(
    series.map((s) => splitUnit(s.name).unit),
    'CurveChart',
  )

  useEffect(() => {
    if (!box.current || !t) return
    const el = box.current

    /* 자리와 글자를 **한 곳에서** 낸다 — 두 곳에서 셈하면 한쪽이 밀려도 안 걸린다. */
    const { pos, label } = curveAxis(tenors)
    if (tenors.length && pos.every((x) => x == null)) {
      const msg = `CurveChart: 테너를 하나도 못 읽었다 — ${tenors.slice(0, 5).join(' · ')}`
      if (process.env.NODE_ENV !== 'production') throw new Error(msg)
      console.error(msg)
    }

    /* ★ 자리(로그)를 **날짜로** 바꾼다. 날짜는 **뜻이 없다** — LWC 시간축이 자리를
       받아 주는 그릇일 뿐이고, 축 글자는 아래 `tickMarkFormatter` 가 테너로 되돌린다.
       하루 단위로 벌려야 LWC 가 눈금을 솎지 않는다(초 단위면 같은 날로 뭉친다). */
    const DAY = 86_400
    const BASE = 0
    const at = (p: number) => ((BASE + Math.round(p * 1000) * DAY) as UTCTimestamp)
    const text = new Map<number, string>()
    pos.forEach((p, i) => {
      const l = label[i]
      if (p != null && l) text.set(at(p) as unknown as number, l)
    })

    const chart: IChartApi = createChart(el, {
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
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: t.strong, scaleMargins: { top: 0.12, bottom: 0.12 } },
      timeScale: {
        borderColor: t.strong,
        fixLeftEdge: true,
        fixRightEdge: true,
        /* 눈금은 **테너 글자**다. 날짜를 그대로 적으면 뜻 없는 수가 축에 선다.
           ⚠ `createYieldCurveChart` 를 쓰는 길에서는 이 이름이 아니라
             **`yieldCurve.formatTime`** 이 그 일을 한다(타이핑 `YieldCurveOptions.formatTime`,
             옆 레인이 2026-11-09 에 확인했다 — 「만기축에는 그 자리가 없다」고 적었던
             앞 판이 틀렸다). 우리는 그 공장을 **떠났으므로** 여기 `tickMarkFormatter` 가
             맞는 이름이다. 되돌릴 날을 위해 남긴다. */
        tickMarkFormatter: (time: Time) => text.get(time as unknown as number) ?? '',
      },
    })

    const palette = seriesPalette(t, series.length)
    //   십자선이 읽을 손잡이 — 계열마다 하나.
    const legends: { api: ReturnType<typeof chart.addSeries>; name: string; suf: string; color: string }[] = []
    for (const [i, sr] of series.entries()) {
      const line = chart.addSeries(LineSeries, {
        color: colors?.[i] ?? palette[i] ?? t.ink,
        /* 폭은 토큰이다 — `--chart-stroke`(globals.css). 날 수를 적으면 램프가 거짓이 된다. */
        lineWidth: strokeWidth(t.stroke),
        /* ★ 범례 대신 **선 끝 배지**(이름 + 값) — 2026-11-03 Koyfin 실측으로 고른 모양. */
        title: sr.sub ? `${splitUnit(sr.name).name} ${sr.sub}` : splitUnit(sr.name).name,
        lastValueVisible: true,
        priceLineVisible: false,
        priceScaleId: 'right',
        pointMarkersVisible: true,
        pointMarkersRadius: markerSize(t) / 2,
        priceFormat: {
          type: 'custom',
          minMove: 10 ** -digits,
          formatter: (v: number) => level(v, digits),
        },
      })
      legends.push({
        api: line,
        name: sr.sub ? `${splitUnit(sr.name).name} ${sr.sub}` : splitUnit(sr.name).name,
        suf: splitUnit(sr.name).unit ? ` ${splitUnit(sr.name).unit}` : '',
        color: colors?.[i] ?? palette[i] ?? t.ink,
      })
      line.setData(
        sr.points
          .map((v, k) => ({ p: pos[k], v }))
          .filter((d): d is { p: number; v: number } => d.p != null && d.v != null)
          .map((d) => ({ time: at(d.p), value: d.v })),
      )
    }
    chart.timeScale().fitContent()

    /*  [OWNER 2026-11-16] 말풍선 — 테너 축 그림에도 십자선 상자. 가로축이 만기라 머리줄은
        **테너 이름**이다(날짜가 아니다 — `curveAxis` 가 자리를 날짜로 실어 보낸 것뿐). */
    chart.subscribeCrosshairMove((pp) => {
      if (pp.time == null || pp.point == null) {
        tip.hide()
        return
      }
      const rows = legends.flatMap((lg) => {
        const d = pp.seriesData.get(lg.api) as { value?: number } | undefined
        if (d?.value == null || !Number.isFinite(d.value)) return []
        return [{ name: lg.name, value: `${d.value.toFixed(digits)}${lg.suf}`, color: lg.color }]
      })
      if (rows.length === 0) {
        tip.hide()
        return
      }
      tip.show({ left: pp.point.x, top: pp.point.y, data: { date: text.get(pp.time as unknown as number) ?? '', rows } })
    })

    return () => chart.remove()
  }, [tenors, series, t, digits, colors, tip.show, tip.hide])

  return (
    <div className="relative w-full min-w-0" style={{ height: height ?? 'var(--chart-h)' }}>
      <div
        ref={box}
        role="img"
        aria-label={`커브 ${series.map((s) => s.name).join(' · ')}`}
        className="h-full w-full min-w-0"
      />
      {t && tip.open && tip.data ? (
        <ChartTip t={t} left={tip.left} top={tip.top}>
          <div className="sr-tnum">{tip.data.date}</div>
          {tip.data.rows.map((r) => (
            <div key={r.name} className="flex items-center gap-1.5">
              <span aria-hidden style={{ width: 6, height: 6, borderRadius: 999, background: r.color }} />
              <span>{r.name}</span>
              <span className="sr-tnum ml-auto">{r.value}</span>
            </div>
          ))}
        </ChartTip>
      ) : null}
    </div>
  )
}
