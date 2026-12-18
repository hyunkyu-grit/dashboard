/**
 * @file bandSeries.ts
 * @input 날짜마다의 `lo`·`hi` 두 값 + 채울 색
 * @output 두 계열 **사이**를 면으로 칠하는 LWC **custom series**
 * @position `SeriesChart` 가 `fill` 로 받아 쓴다. 그림을 쓰는 화면이 직접 부르지 않는다.
 *
 * ★★★ **왜 custom series 인가.** 이 리포는 두 번 같은 벽에 막혔다 —
 *   `SeriesChart` 머리말의 `band` 설명이 「LWC 에는 두 계열 **사이를 채우는** 계열이 없고
 *   (`AreaSeries` 는 **0 선까지** 채운다), 억지로 만들면 겹친 두 영역의 색이 섞여 값이
 *   안 읽힌다」라 적어 두고 **가는 선 셋**으로 대신했다.
 *   ⇒ 그 글은 맞았지만 **결론이 낡았다.** `lightweight-charts` **5.2.1** 에는
 *     `addCustomSeries` 와 `ICustomSeriesPaneView` 가 있다(실측: `dist/typings.d.ts`
 *     1626줄·1862줄) ⇒ **제 렌더러를 끼울 수 있다.** 두 영역을 겹치는 수법이 아니라
 *     **한 번에 한 면**을 칠하므로 색이 안 섞인다.
 *
 * ★★★ **면은 자료가 아니라 «배경»이다.** 그래서 셋을 지킨다 —
 *   ① 색은 **중립 잉크**다. 계열색(좋/나쁨·브랜드)을 쓰지 않는다. 띠가 계열색을 쓰면
 *      「이 구간이 좋다/나쁘다」로 읽히는데, 띠가 말하는 것은 **어디까지인가**다.
 *   ② 범례에 안 선다 · 가격선·마지막값·크로스헤어 표시를 **안 만든다**(`priceLineVisible`
 *      따위를 끄는 것으로 끝나지 않는다 — custom series 는 제 그림만 그린다).
 *   ③ **주선보다 먼저** 그려져야 한다. LWC 는 **추가한 순서**로 그리므로 부르는 쪽이
 *      `fill` 을 **선보다 앞에** 추가한다(`SeriesChart` 가 그렇게 한다).
 *
 * ⚠ **`priceValueBuilder` 가 자동 눈금을 정한다.** `[lo, hi]` 를 돌려주므로 띠가 화면
 *   밖으로 나가지 않는다 — 대신 **띠가 눈금을 넓힌다.** σ 밴드처럼 넓은 띠를 주면
 *   주선이 가운데로 눌리는데, 그것이 「값의 자리」를 보여 주는 그림에서는 **맞는 쪽**이다.
 *   눌리는 게 싫으면 띠를 좁히는 것이 답이고 눈금을 속이는 것이 아니다.
 *
 * ⚠ **빈 날은 면을 끊는다.** `lo`·`hi` 중 하나라도 없으면 그 칸은 whitespace 다 —
 *   이어 버리면 「그 사이에도 띠가 있었다」가 된다(이 리포의 「0 과 모름을 섞지 않는다」).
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
import { customSeriesDefaultOptions } from 'lightweight-charts'

/*  ★ **`fancy-canvas` 를 안 들인다.** LWC 의 `draw(target: CanvasRenderingTarget2D, …)` 는
    그 패키지의 타입인데 저쪽은 **`lightweight-charts` 가 다시 내보내지 않고**(실측:
    `typings.d.ts:3` 이 `import … from 'fancy-canvas'`), 이 앱의 `node_modules` 에
    **링크돼 있지도 않다**(pnpm 가게에만 있다). 의존성을 하나 더 들이는 것은
    「라이브러리는 둘로 고정」([OWNER 2026-11-09])에 걸린다.
    ⇒ **내가 실제로 쓰는 면만** 적는다. 쓰는 것은 셋뿐이다 — 캔버스 문맥과 두 화소비.
    ⚠ 저쪽이 이 셋의 이름을 바꾸면 `tsc` 가 `draw` 의 서명에서 잡는다(구조 타입이라
      더 넓은 매개변수는 받아들여진다). */
type BitmapScope = {
  context: CanvasRenderingContext2D
  horizontalPixelRatio: number
  verticalPixelRatio: number
}
type DrawTarget = {
  useBitmapCoordinateSpace<T>(f: (scope: BitmapScope) => T): T
}

/** 한 칸의 띠 — 아래와 위. 둘 중 하나가 없으면 그 칸은 안 그린다. */
export type BandData = CustomData<Time> & {
  lo?: number | null
  hi?: number | null
}

export type BandSeriesOptions = CustomSeriesOptions & {
  /** 채우는 색. **중립 잉크**를 받는다(위 ①). */
  fillColor: string
}

const DEFAULTS: BandSeriesOptions = {
  ...customSeriesDefaultOptions,
  fillColor: 'rgba(0, 0, 0, 0.06)',
  /*  띠는 값의 자리를 **안 주장한다** — 오른쪽 눈금에 제 글자를 세우지 않는다. */
  lastValueVisible: false,
  priceLineVisible: false,
} as BandSeriesOptions

class BandRenderer implements ICustomSeriesPaneRenderer {
  private _data: PaneRendererCustomData<Time, BandData> | null = null
  private _options: BandSeriesOptions | null = null

  update(data: PaneRendererCustomData<Time, BandData>, options: BandSeriesOptions): void {
    this._data = data
    this._options = options
  }

  draw(target: DrawTarget, priceToCoordinate: PriceToCoordinateConverter): void {
    const data = this._data
    const opts = this._options
    if (!data || !opts || data.bars.length === 0 || data.visibleRange === null) {
      return
    }
    target.useBitmapCoordinateSpace((scope) => {
      const ctx = scope.context
      const { from, to } = data.visibleRange as { from: number; to: number }
      const hr = scope.horizontalPixelRatio
      const vr = scope.verticalPixelRatio

      /*  보이는 구간을 **끊이지 않는 토막**으로 나눈다 — 빈 칸에서 면을 닫는다(위 ⚠).
          한 토막은 위를 왼→오로 긋고 아래를 오→왼으로 되짚어 닫는다. */
      let run: { x: number; lo: number; hi: number }[] = []

      const flush = () => {
        if (run.length < 2) {
          /*  한 칸짜리 토막은 **면이 없다**(폭 0) — 억지로 폭을 주면 없는 날까지
              칠하는 것이 된다. 그냥 안 그린다. */
          run = []
          return
        }
        ctx.beginPath()
        ctx.moveTo(run[0].x * hr, run[0].hi * vr)
        for (let k = 1; k < run.length; k++) {
          ctx.lineTo(run[k].x * hr, run[k].hi * vr)
        }
        for (let k = run.length - 1; k >= 0; k--) {
          ctx.lineTo(run[k].x * hr, run[k].lo * vr)
        }
        ctx.closePath()
        ctx.fill()
        run = []
      }

      ctx.fillStyle = opts.fillColor
      for (let i = from; i < to; i++) {
        const bar = data.bars[i]
        const d = bar.originalData
        const lo = d?.lo
        const hi = d?.hi
        if (lo == null || hi == null) {
          flush()
          continue
        }
        const yLo = priceToCoordinate(lo)
        const yHi = priceToCoordinate(hi)
        if (yLo === null || yHi === null) {
          flush()
          continue
        }
        run.push({ x: bar.x, lo: yLo, hi: yHi })
      }
      flush()
    })
  }
}

/**
 * 띠 하나를 그리는 pane view.
 *
 * ⚠ **인스턴스를 계열마다 새로 만든다** — 렌더러가 제 자료를 들고 있으므로 하나를
 *   두 계열에 끼우면 나중 자료가 앞 것을 덮는다.
 */
export class BandSeries implements ICustomSeriesPaneView<Time, BandData, BandSeriesOptions> {
  private _renderer = new BandRenderer()

  priceValueBuilder(plotRow: BandData): CustomSeriesPricePlotValues {
    /*  자동 눈금이 띠를 품게 한다(위 ⚠). 마지막 값이 「지금 값」으로 쓰이는데 띠는
        값을 주장하지 않으므로 `hi` 를 뒤에 둔다 — 눈금 글자는 `lastValueVisible: false`
        로 이미 꺼져 있다. */
    const lo = plotRow.lo ?? Number.NaN
    const hi = plotRow.hi ?? Number.NaN
    return [lo, hi]
  }

  isWhitespace(data: BandData | CustomSeriesWhitespaceData<Time>): data is CustomSeriesWhitespaceData<Time> {
    const d = data as BandData
    return d.lo == null || d.hi == null
  }

  renderer(): ICustomSeriesPaneRenderer {
    return this._renderer
  }

  update(data: PaneRendererCustomData<Time, BandData>, options: BandSeriesOptions): void {
    this._renderer.update(data, options)
  }

  defaultOptions(): BandSeriesOptions {
    return DEFAULTS
  }
}
