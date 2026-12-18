import type {
  IChartApi,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesApi,
  ISeriesPrimitive,
  SeriesAttachedParameter,
  SeriesType,
  Time,
} from 'lightweight-charts'

/* **날짜 구간 음영** — Flow 명세가 「신호는 오직 이것으로만 보인다」고 한 그 표현.
 *
 * ★★★ 왜 부품이 아니라 LWC 프리미티브인가: 음영은 **그림의 좌표계** 위에 있어야 한다.
 *   HTML 로 덮으면 기간 탭을 누르거나 창을 끌 때 **그림과 음영이 따로 논다**(x 가 날짜가
 *   아니라 픽셀이 되므로). 프리미티브는 `timeToCoordinate` 를 쓰므로 늘 같이 움직인다.
 *
 * 명세의 렌더 규칙 그대로:
 *   · 연속한 날이 **한 창**이고, 알파 15% 로 **계열 뒤**에 깔린다.
 *   · 창 **안쪽 위**에 10px 작은 글자(「매수」·「매도」). 색 글자가 아니다.
 *   · 창이 **24px 보다 좁으면 글자를 뗀다**(칠은 남긴다) — FIX_SPEC §3.2.
 *
 * ── 2026-11-13 · 한 프리미티브가 **세 가지**를 그린다 ──────────────────────────
 * Panel B(FIX_SPEC §3.2)가 음영 말고 둘을 더 요구했다 — 롤 주간 **빗금** 세로띠와 포지션의
 * **±1σ 띠**, 그리고 플롯 **안** 왼쪽 위의 엑셀식 **범례**. 셋 다 「그림 좌표계 위의 장식」이라
 * 같은 프리미티브에 넣었다 — `TimeSeries.tsx` 의 `zones` 프롭 하나로 다 들어가므로 그 부품을
 * 안 고친다(다른 세션이 고치는 파일). 종류는 `kind` 로 가른다:
 *   · (없음)      날짜 구간 칠 — 지금까지의 음영. `hatch` 면 칠 대신 45° 빗금.
 *   · `'band'`    날마다 `lo·hi` 를 잇는 반투명 띠(계열색 10%) — 붙은 계열의 값축을 쓴다.
 *   · `'legend'`  색선 + 이름. 플롯 왼쪽 위 고정.
 *
 * ⚠ 색은 **부르는 쪽이 토큰에서 풀어 준다**(`useChartTheme`). 여기에 hex 를 적지 않는다 —
 *   오너가 `FLOW_BUY`/`FLOW_SELL` 을 바꾸면 그림도 같이 따라와야 한다(명세).
 */

export type ZoneSpan = {
  kind?: undefined
  /** 포함하는 첫날·마지막날(`YYYY-MM-DD`). */
  from: string
  to: string
  /** 칠 색(이미 푼 값). */
  color: string
  /** 창 안에 적을 글자. 좁으면 **안 적는다**. */
  label?: string
  /** 칠 대신 **45° 빗금**(롤 주간). */
  hatch?: boolean
}

export type ZoneBand = {
  kind: 'band'
  color: string
  points: readonly { t: string; lo: number; hi: number }[]
}

export type ZoneLegend = {
  kind: 'legend'
  items: readonly { color: string; name: string }[]
}

export type Zone = ZoneSpan | ZoneBand | ZoneLegend

/** 글자 한 줄의 높이·여백 — 램프 밖 수를 안 쓰려고 한 곳에 모은다. */
const FONT_PX = 10
const PAD_X = 4
const PAD_Y = 3
/** 창 라벨을 적는 최소 폭(px) — FIX_SPEC §3.2. */
export const LABEL_MIN_PX = 24
/** 알파 — 명세의 「about 15%」. 띠는 10%(§3.2). 빗금 선 간격 6px. */
export const ZONE_ALPHA = 0.15
export const BAND_ALPHA = 0.1
const HATCH_GAP = 6
/** 범례 견본 선 길이와 줄 높이. */
const LEGEND_SWATCH = 12
const LEGEND_LINE = 14

type Scope = {
  context: CanvasRenderingContext2D
  bitmapSize: { width: number; height: number }
  horizontalPixelRatio: number
  verticalPixelRatio: number
}

class ZoneRenderer implements IPrimitivePaneRenderer {
  constructor(
    private readonly chart: IChartApi,
    private readonly series: ISeriesApi<SeriesType> | null,
    private readonly zones: readonly Zone[],
    private readonly labelColor: string,
  ) {}

  draw(target: { useBitmapCoordinateSpace: (cb: (scope: Scope) => void) => void }): void {
    target.useBitmapCoordinateSpace((scope) => {
      for (const z of this.zones) {
        if (z.kind === 'band') this.band(scope, z)
        else if (z.kind === 'legend') this.legend(scope, z)
        else this.span(scope, z)
      }
    })
  }

  private span({ context: ctx, bitmapSize, horizontalPixelRatio: hr, verticalPixelRatio: vr }: Scope, z: ZoneSpan): void {
    const ts = this.chart.timeScale()
    const x1 = ts.timeToCoordinate(z.from as Time)
    const x2 = ts.timeToCoordinate(z.to as Time)
    if (x1 == null || x2 == null) return
    //   끝날도 **포함**이라 한 칸 너비를 더한다 — 안 더하면 하루짜리 창이 폭 0 이 된다.
    const w = ts.options().barSpacing ?? 6
    const left = Math.round(Math.min(x1, x2) * hr - (w * hr) / 2)
    const right = Math.round(Math.max(x1, x2) * hr + (w * hr) / 2)
    const width = Math.max(1, right - left)

    ctx.save()
    if (z.hatch) {
      /* 빗금 — 창을 잘라 두고 45° 선을 간격대로 긋는다. 색은 머리카락선 토큰(`--color-hairline`). */
      ctx.beginPath()
      ctx.rect(left, 0, width, bitmapSize.height)
      ctx.clip()
      ctx.strokeStyle = z.color
      ctx.lineWidth = 1 * hr
      const gap = HATCH_GAP * hr
      const h = bitmapSize.height
      ctx.beginPath()
      for (let x = left - h; x < right; x += gap) {
        ctx.moveTo(x, h)
        ctx.lineTo(x + h, 0)
      }
      ctx.stroke()
    } else {
      ctx.globalAlpha = ZONE_ALPHA
      ctx.fillStyle = z.color
      ctx.fillRect(left, 0, width, bitmapSize.height)
    }
    ctx.restore()

    if (!z.label) return
    ctx.save()
    ctx.font = `${FONT_PX * vr}px system-ui, sans-serif`
    const tw = ctx.measureText(z.label).width
    //   ⚠ **창이 24px 보다 좁거나 글자보다 좁으면 글자를 뗀다**(명세). 억지로 그리면 옆 창으로 넘친다.
    if (width >= LABEL_MIN_PX * hr && tw + PAD_X * 2 * hr <= width) {
      ctx.fillStyle = this.labelColor
      ctx.textBaseline = 'top'
      ctx.fillText(z.label, left + PAD_X * hr, PAD_Y * vr)
    }
    ctx.restore()
  }

  private band({ context: ctx, horizontalPixelRatio: hr, verticalPixelRatio: vr }: Scope, z: ZoneBand): void {
    const s = this.series
    if (!s) return
    const ts = this.chart.timeScale()
    //   위 끝을 왼→오, 아래 끝을 오→왼으로 이어 닫는다. 좌표 없는 날(창 밖)은 건너뛴다.
    const top: [number, number][] = []
    const bottom: [number, number][] = []
    for (const p of z.points) {
      const x = ts.timeToCoordinate(p.t as Time)
      const yh = s.priceToCoordinate(p.hi)
      const yl = s.priceToCoordinate(p.lo)
      if (x == null || yh == null || yl == null) continue
      top.push([x * hr, yh * vr])
      bottom.push([x * hr, yl * vr])
    }
    if (top.length < 2) return
    ctx.save()
    ctx.globalAlpha = BAND_ALPHA
    ctx.fillStyle = z.color
    ctx.beginPath()
    top.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
    for (let i = bottom.length - 1; i >= 0; i--) ctx.lineTo(bottom[i]![0], bottom[i]![1])
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  private legend({ context: ctx, horizontalPixelRatio: hr, verticalPixelRatio: vr }: Scope, z: ZoneLegend): void {
    ctx.save()
    ctx.font = `${FONT_PX * vr}px system-ui, sans-serif`
    ctx.textBaseline = 'middle'
    let y = (PAD_Y + LEGEND_LINE / 2) * vr
    for (const it of z.items) {
      const x0 = PAD_X * hr
      ctx.strokeStyle = it.color
      ctx.lineWidth = 2 * vr
      ctx.beginPath()
      ctx.moveTo(x0, y)
      ctx.lineTo(x0 + LEGEND_SWATCH * hr, y)
      ctx.stroke()
      ctx.fillStyle = this.labelColor
      ctx.fillText(it.name, x0 + (LEGEND_SWATCH + PAD_X) * hr, y)
      y += LEGEND_LINE * vr
    }
    ctx.restore()
  }
}

class ZonePaneView implements IPrimitivePaneView {
  constructor(
    private readonly chart: IChartApi,
    private readonly series: ISeriesApi<SeriesType> | null,
    private readonly zones: readonly Zone[],
    private readonly labelColor: string,
  ) {}
  /** **계열 뒤**에 깔린다 — 명세의 「behind the series」. */
  zOrder(): 'bottom' {
    return 'bottom'
  }
  renderer(): IPrimitivePaneRenderer {
    return new ZoneRenderer(this.chart, this.series, this.zones, this.labelColor)
  }
}

/** 계열에 붙여 쓰는 음영 프리미티브. 창 목록을 **갈아 끼울 수 있다**(기간 탭). */
export class ZonesPrimitive implements ISeriesPrimitive<Time> {
  private views: ZonePaneView[] = []
  private series: ISeriesApi<SeriesType> | null = null
  constructor(
    private readonly chart: IChartApi,
    private zones: readonly Zone[],
    private labelColor: string,
  ) {
    this.rebuild()
  }
  /** LWC 가 붙일 때 불러 준다 — 띠가 **그 계열의 값축**을 쓰려면 계열 손잡이가 필요하다. */
  attached(p: SeriesAttachedParameter<Time>): void {
    this.series = p.series as ISeriesApi<SeriesType>
    this.rebuild()
  }
  detached(): void {
    this.series = null
  }
  private rebuild(): void {
    this.views = [new ZonePaneView(this.chart, this.series, this.zones, this.labelColor)]
  }
  setZones(zones: readonly Zone[], labelColor: string): void {
    this.zones = zones
    this.labelColor = labelColor
    this.rebuild()
  }
  paneViews(): readonly IPrimitivePaneView[] {
    return this.views
  }
}

/** 계열 하나에 음영을 붙인다. 떼는 함수를 돌려준다(그림을 지울 때 쓴다). */
export function attachZones(
  chart: IChartApi,
  series: ISeriesApi<SeriesType>,
  zones: readonly Zone[],
  labelColor: string,
): () => void {
  const p = new ZonesPrimitive(chart, zones, labelColor)
  series.attachPrimitive(p)
  return () => series.detachPrimitive(p)
}

/**
 * 날마다의 판정(`'buy' | 'sell' | null`)을 **연속 구간**으로 묶는다.
 *
 * ⚠ 날짜축에 구멍이 있어도 **자리로 잇는다** — 거래일 축이라 자리가 곧 이어짐이다.
 *   달력일로 이으면 주말이 창을 끊어 한 구간이 둘로 보인다.
 */
export function zonesFromSides(
  dates: readonly string[],
  sides: readonly ('buy' | 'sell' | null)[],
  color: (side: 'buy' | 'sell') => string,
  label: (side: 'buy' | 'sell') => string,
): ZoneSpan[] {
  const out: ZoneSpan[] = []
  let i = 0
  while (i < sides.length) {
    const s = sides[i]
    if (s == null) {
      i++
      continue
    }
    let j = i
    while (j + 1 < sides.length && sides[j + 1] === s) j++
    const from = dates[i]
    const to = dates[j]
    if (from && to) out.push({ from, to, color: color(s), label: label(s) })
    i = j + 1
  }
  return out
}

/** 롤 깃발(`lib/stats.ts::rollFlags`)의 **이어진 참**을 빗금 창으로 — 색은 머리카락선 토큰. */
export function rollZones(dates: readonly string[], flags: readonly boolean[], color: string): ZoneSpan[] {
  return zonesFromSides(
    dates,
    flags.map((f) => (f ? 'buy' : null)),
    () => color,
    () => '',
  ).map((z) => ({ from: z.from, to: z.to, color, hatch: true }))
}

/** 포지션과 롤링 띠(`lib/stats.ts::rollingBand`)를 띠 하나로. 띠가 없는 날은 건너뛴다. */
export function bandZone(
  dates: readonly string[],
  band: readonly ({ lo: number; hi: number } | null)[],
  color: string,
): ZoneBand {
  const points: { t: string; lo: number; hi: number }[] = []
  band.forEach((b, i) => {
    const t = dates[i]
    if (b && t) points.push({ t, lo: b.lo, hi: b.hi })
  })
  return { kind: 'band', color, points }
}
