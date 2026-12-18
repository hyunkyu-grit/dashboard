/**
 * @file zoneSeries.ts
 * @input 날짜마다의 **국면**(`'buy'` · `'sell'` · 없음)과 두 색
 * @output 그 날들을 **칸 높이 전체**로 칠하는 LWC custom series
 * @position `SeriesChart` 가 `zones` 로 받아 쓴다. 화면이 직접 부르지 않는다.
 *
 * ★★★ **왜 또 custom series 인가.** 옆의 `bandSeries.ts` 는 **두 값 사이**를 칠한다 —
 *   세로로 잘린 면이다. 여기서 필요한 것은 **세로로 통짜인 띠**다
 *   ([OWNER 2026-12-02 2.2] 「full-height light vertical bands」). 값 둘로는 못 그린다:
 *   눈금이 자료에 따라 움직이므로 `lo`·`hi` 에 「충분히 큰 수」를 넣으면 **그 수가 눈금을
 *   끌고 간다**(그러면 주선이 납작해진다). ⇒ **화소 좌표**로 칸 높이를 다 칠한다.
 *
 * ★★★ **눈금을 안 건드린다.** `priceValueBuilder` 가 **빈 배열**을 돌려준다 — 이 계열은
 *   값이 없으므로 자동 눈금에 한 표도 안 던지고, 오른쪽 눈금에 제 글자도 안 세운다.
 *   (`bandSeries` 는 `[lo, hi]` 를 돌려줘 **일부러** 눈금을 넓힌다 — 거기서는 띠가
 *    자료의 자리를 말하기 때문이다. 여기 띠는 **배경**이라 반대다.)
 *
 * ★ 색은 **옅은 초록·옅은 빨강**이다. 방향색 토큰([OWNER 2026-11-09] 의 팔레트 예외)을
 *   **옅게** 쓰는 자리이고, 뜻은 색만이 아니라 **말풍선의 낱말**이 같이 진다
 *   (`OWNER_RULES` §1 「색 조각 하나로 뜻을 지지 않는다」).
 * ★ **주선보다 먼저** 추가한다 — LWC 는 추가 순서로 그린다(`bandSeries` 와 같은 규율).
 * ⚠ 국면이 없는 날은 **안 칠한다**(흰 바탕) — 「중립」을 제 색으로 칠하면 세 색이 되고,
 *   오너가 적은 것은 둘 + 흰 바탕이다.
 */

import type {
  CustomData,
  CustomSeriesOptions,
  CustomSeriesPricePlotValues,
  CustomSeriesWhitespaceData,
  ICustomSeriesPaneRenderer,
  ICustomSeriesPaneView,
  PaneRendererCustomData,
  PriceToCoordinateConverter,
  Time,
} from 'lightweight-charts'
import {customSeriesDefaultOptions} from 'lightweight-charts'

/*  ★ `fancy-canvas` 를 안 들인다 — 까닭은 `bandSeries.ts` 머리말의 그것과 같다.
    여기서는 **칸 높이**가 더 필요하므로 `bitmapSize` 를 하나 더 적는다. */
type BitmapScope = {
  context: CanvasRenderingContext2D
  horizontalPixelRatio: number
  verticalPixelRatio: number
  bitmapSize: {width: number; height: number}
}
type DrawTarget = {
  useBitmapCoordinateSpace<T>(f: (scope: BitmapScope) => T): T
}

/** 한 날의 국면. 없으면 안 칠한다. */
export type ZoneKind = 'buy' | 'sell'

export type ZoneData = CustomData<Time> & {
  zone?: ZoneKind | null
}

export type ZoneSeriesOptions = CustomSeriesOptions & {
  buyColor: string
  sellColor: string
}

const DEFAULTS: ZoneSeriesOptions = {
  ...customSeriesDefaultOptions,
  buyColor: 'rgba(47, 125, 51, 0.10)',
  sellColor: 'rgba(192, 38, 44, 0.10)',
  lastValueVisible: false,
  priceLineVisible: false,
} as ZoneSeriesOptions

class ZoneRenderer implements ICustomSeriesPaneRenderer {
  private _data: PaneRendererCustomData<Time, ZoneData> | null = null
  private _options: ZoneSeriesOptions | null = null

  update(data: PaneRendererCustomData<Time, ZoneData>, options: ZoneSeriesOptions): void {
    this._data = data
    this._options = options
  }

  draw(target: DrawTarget, _priceToCoordinate: PriceToCoordinateConverter): void {
    const data = this._data
    const opts = this._options
    if (!data || !opts || data.bars.length === 0 || data.visibleRange === null) return
    target.useBitmapCoordinateSpace((scope) => {
      const ctx = scope.context
      const {from, to} = data.visibleRange as {from: number; to: number}
      const hr = scope.horizontalPixelRatio
      const h = scope.bitmapSize.height
      /*  칸 **반 폭** — 이웃한 같은 국면 칸이 **틈 없이** 이어져야 「구간」으로 읽힌다.
          한 칸씩 따로 칠하면 세로 줄무늬가 되고 그것은 다른 그림이다. */
      const half = Math.max(1, (data.barSpacing * hr) / 2)
      let run: {x0: number; x1: number; kind: ZoneKind} | null = null

      const flush = () => {
        if (run == null) return
        ctx.fillStyle = run.kind === 'buy' ? opts.buyColor : opts.sellColor
        ctx.fillRect(run.x0, 0, Math.max(1, run.x1 - run.x0), h)
        run = null
      }

      for (let i = from; i < to; i++) {
        const bar = data.bars[i]
        const kind = bar?.originalData?.zone ?? null
        if (bar == null || kind == null) {
          flush()
          continue
        }
        const cx = bar.x * hr
        const x0 = cx - half
        const x1 = cx + half
        if (run != null && run.kind === kind) {
          run.x1 = x1
        } else {
          flush()
          run = {x0, x1, kind}
        }
      }
      flush()
    })
  }
}

export class ZoneSeries implements ICustomSeriesPaneView<Time, ZoneData, ZoneSeriesOptions> {
  private _renderer = new ZoneRenderer()

  priceValueBuilder(_d: ZoneData): CustomSeriesPricePlotValues {
    //   ★ **빈 배열** — 이 계열은 자동 눈금에 한 표도 안 던진다(머리말 ★★★).
    return []
  }

  isWhitespace(d: ZoneData | CustomSeriesWhitespaceData<Time>): d is CustomSeriesWhitespaceData<Time> {
    return (d as ZoneData).zone == null
  }

  renderer(): ICustomSeriesPaneRenderer {
    return this._renderer
  }

  update(data: PaneRendererCustomData<Time, ZoneData>, options: ZoneSeriesOptions): void {
    this._renderer.update(data, options)
  }

  defaultOptions(): ZoneSeriesOptions {
    return DEFAULTS
  }
}
