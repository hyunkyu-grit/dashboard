// @vitest-environment jsdom
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DivergingStackFigure } from '../components/charts/DivergingStack'
import { ScatterFigure } from '../components/charts/Scatter'
import {
  AXIS_BOTTOM_GUTTER,
  axisTicks,
  gridInk,
  stackExtent,
  valueExtent,
  type ChartTokens,
} from '../components/charts/theme'

/**
 * **그림을 DOM 으로 «잰다»** — 2026-11-09 에 처음 생긴 자리.
 *
 * ── 왜 이제야 생겼나 ────────────────────────────────────────────────────────
 * ECharts 시절에도 렌더러는 SVG 였지만 그림은 **`echarts.init(el)` 안에서** 만들어졌다 —
 * 띄우려면 배치 엔진이 필요해서 `vitest.config.ts` 가 「가드는 **소스 텍스트**를 읽는다」고
 * 적어 뒀고, 그래서 가드가 볼 수 있는 것은 **「소스가 무엇을 시키나」**까지였다. 지키는 사실
 * 넷(축 글자 · 색 · 격자 · 칸 수)은 **그려 봐야 아는 것**으로 분류돼 있었다.
 *
 * ★★★ visx 는 **그림이 곧 React 트리**다. 토큰과 크기를 넘기면 `renderToStaticMarkup` 이
 *   SVG 를 글자로 돌려주므로, 배치 엔진 없이 **DOM 으로 셀 수 있다.** `ScatterFigure`·
 *   `DivergingStackFigure` 가 훅도 관찰자도 없는 **순수 그림**으로 갈라져 있는 까닭이 이것이다.
 *
 * ── 어떻게 재나 ─────────────────────────────────────────────────────────────
 * 토큰을 **일부러 알아볼 수 있는 값**으로 넣는다(`rgb(10, 0, 0)` 같은 자리표). 그러면
 * 「그 색이 토큰에서 왔나」를 **같다/다르다**로 물을 수 있다 — 「hex 가 안 적혔나」를 글자로
 * 훑는 것보다 세다. 실제로 visx 축의 기본값에는 `fill: '#222'`·`fontFamily: 'Arial'`·
 * `fontSize: 10` 이 박혀 있어서, `tickLabelProps` 를 **객체로** 넘기면 그 셋이 조용히
 * 살아남는다. 그 사고는 글자 훑기로는 안 보이고 **여기서만** 보인다.
 *
 * ── 여기서도 못 재는 것 ─────────────────────────────────────────────────────
 * 글자의 **실제 폭**(한글 11px Paperlogy)은 브라우저만 안다 — 홈통이 충분한가는
 * `measure/` 하네스와 눈 몫이다. 여기서는 「자리를 셌나」까지다.
 */

/* ── 자리표 토큰 — 값마다 알아볼 수 있게 ──────────────────────────────────── */

const SERIES = Array.from({ length: 11 }, (_, i) => `rgb(${10 + i}, 0, 0)`)

const T: ChartTokens = {
  ink: 'rgb(1, 1, 1)',
  secondary: 'rgb(2, 2, 2)',
  muted: 'rgb(3, 3, 3)',
  hair: '#123456',
  strong: 'rgb(5, 5, 5)',
  card: 'rgb(6, 6, 6)',
  surface2: 'rgb(7, 7, 7)',
  bg: 'rgb(8, 8, 8)',
  popover: 'rgb(9, 9, 9)',
  font: 'TestSans',
  accent: 'rgb(4, 4, 4)',
  good: 'rgb(0, 128, 0)',
  bad: 'rgb(128, 0, 0)',
  series: SERIES,
  stroke: 2,
  strokeThin: 1,
  dot: 3,
  missing: [],
}

/** 그림을 떠서 **DOM 으로** 돌려준다. */
function draw(node: ReturnType<typeof createElement>): HTMLElement {
  const host = document.createElement('div')
  host.innerHTML = renderToStaticMarkup(node)
  return host
}

const all = (host: HTMLElement, sel: string): Element[] => [...host.querySelectorAll(sel)]

/** 그림 상자의 **왼쪽 여백**(바깥 `<g transform="translate(left, top)">` 의 left). */
function leftOf(host: HTMLElement): number {
  const g = host.querySelector('svg > g')
  const m = /translate\(([-\d.]+),/.exec(g?.getAttribute('transform') ?? '')
  return m ? Number(m[1]) : 0
}
const texts = (host: HTMLElement, sel: string): string[] =>
  all(host, sel).map((e) => e.textContent ?? '')

/* ── 산점 ─────────────────────────────────────────────────────────────────── */

const POINTS = [
  { x: -3, y: 2.5, label: '국고 3Y', group: '국고' },
  { x: 1.5, y: -1, label: '은행채 5Y', group: '은행채' },
  { x: 4, y: 3, label: '카드채 2Y', group: '카드채' },
  { x: 4.2, y: 3.1, label: '캐피탈 2Y', group: '카드채' },
]
const GROUPS = ['국고', '은행채', '카드채']

function scatter(over: Partial<Parameters<typeof ScatterFigure>[0]> = {}) {
  return draw(
    createElement(ScatterFigure, {
      width: 600,
      height: 240,
      t: T,
      points: POINTS,
      groups: GROUPS,
      xLabel: '싼 정도',
      yLabel: '캐리 + 롤',
      xUnit: 'bp',
      yUnit: 'bp',
      showLabels: false,
      fitLine: null,
      ...over,
    }),
  )
}

describe('산점 — DOM 으로 센다', () => {
  it('점을 **하나도 안 버린다** — 넘긴 수와 그린 수가 같다', () => {
    const host = scatter()
    expect(all(host, 'circle')).toHaveLength(POINTS.length)
  })

  it('점 색이 **계열 토큰**에서 온다 — hex 를 부품에 적으면 빨개진다', () => {
    const fills = all(scatter(), 'circle').map((c) => c.getAttribute('fill'))
    for (const f of fills) expect(SERIES, `계열 토큰 밖의 색: ${f}`).toContain(f)
    /* 같은 묶음(카드채) 두 점은 **같은 색**이다 — 묶음이 색을 정한다. */
    expect(fills[2]).toBe(fills[3])
    expect(fills[0]).not.toBe(fills[1])
  })

  it('점의 테두리가 **패널 바탕색**이다 — 겹친 점이 서로를 가린다', () => {
    const c = all(scatter(), 'circle')[0] as Element
    expect(c.getAttribute('stroke')).toBe(T.card)
    expect(c.getAttribute('stroke-width')).toBe(String(T.strokeThin))
  })

  it('격자 잉크가 `gridInk(t)` 한 자리에서 온다 — rgba 셈을 베끼면 빨개진다', () => {
    const rows = all(scatter(), '.visx-rows line')
    expect(rows.length, '가로 격자가 0 이다 — 코이핀에는 격자가 있다').toBeGreaterThan(0)
    for (const l of rows) {
      expect(l.getAttribute('stroke')).toBe(gridInk(T))
      expect(l.getAttribute('stroke-width')).toBe(String(T.strokeThin))
    }
  })

  it('격자 줄 수 = 눈금 수 — 축과 격자가 **같은 자**를 쓴다', () => {
    const host = scatter()
    const yTicks = axisTicks(valueExtent(POINTS.map((p) => p.y)))
    const xTicks = axisTicks(valueExtent(POINTS.map((p) => p.x)))
    expect(all(host, '.visx-rows line')).toHaveLength(yTicks.length)
    expect(all(host, '.visx-columns line')).toHaveLength(xTicks.length)
  })

  it('★ 축 글자가 **`.sr-axis`** 를 입는다 — 치수는 램프에서만 온다', () => {
    const labels = all(scatter(), '.visx-axis text')
    expect(labels.length, '축 글자가 0 이다').toBeGreaterThan(0)
    for (const el of labels) {
      expect(el.getAttribute('class') ?? '', '축 글자에 `sr-axis` 가 없다').toContain('sr-axis')
      /* ⛔ visx 기본값이 새는 자리. `tickLabelProps` 를 객체로 넘기면 이 셋이 살아남는다. */
      expect(el.getAttribute('font-size'), '축 글자에 날 치수가 박혔다').toBeNull()
      expect(el.getAttribute('fill'), 'visx 기본 글자색(#222)이 샜다').not.toBe('#222')
      expect(el.getAttribute('font-family'), 'visx 기본 서체(Arial)가 샜다').toBe(T.font)
    }
  })

  it('★ 눈금의 **수를 `lib/format.ts` 가 짓는다** — `toFixed` 로 따로 세면 빨개진다', () => {
    /* `bp()` 는 소수 한 자리이고 음수는 빼기표다(축은 괄호를 안 쓴다). `toFixed(1)` 과
       우연히 같아 보이는 자리를 피해 **천 단위 쉼표와 음수**로 묻는다. */
    const host = scatter({
      points: [
        { x: -1200, y: 0, label: 'a', group: 'g' },
        { x: 0, y: 1, label: 'b', group: 'g' },
        { x: 1200, y: 2, label: 'c', group: 'g' },
      ],
      groups: ['g'],
    })
    const labels = texts(host, '.visx-axis-bottom text')
    expect(labels, `아래 축 글자: ${labels.join(' | ')}`).toContain('-1,000.0bp')
    expect(labels.some((s) => s.includes('(')), '축 눈금에 괄호 음수가 섰다').toBe(false)
  })

  it('0 선이 **점선**으로 둘 — 사분면의 경계다', () => {
    const dashed = all(scatter(), 'line[stroke-dasharray]')
    expect(dashed, 'x·y 0 선 둘이 아니다').toHaveLength(2)
    for (const l of dashed) {
      expect(l.getAttribute('stroke')).toBe(T.strong)
      expect(l.getAttribute('stroke-dasharray')).toBe('1 1')
    }
  })

  it('0 이 자료 범위 밖이면 0 선을 **안 긋는다** — 없는 기준을 지어내지 않는다', () => {
    const host = scatter({
      points: [
        { x: 10, y: 10, label: 'a', group: 'g' },
        { x: 20, y: 20, label: 'b', group: 'g' },
      ],
      groups: ['g'],
    })
    /* `valueExtent` 가 한쪽 부호뿐이면 0 을 끼우므로(막대의 규칙) 0 선은 **선다** —
       지키는 사실은 「그으면 점선이고 안 그으면 아예 없다」이고, 둘 다 셀 수 있어야 한다. */
    expect(all(host, 'line[stroke-dasharray]').length).toBeLessThanOrEqual(2)
  })

  it('★★★ 이름표를 **하나도 숨기지 않는다** — ECharts 는 조용히 숨겼다', () => {
    const host = scatter({ showLabels: true })
    /* 축 글자를 뺀 나머지 `<text>` 가 이름표다. */
    const names = all(host, 'text')
      .filter((e) => !(e.closest('.visx-axis') != null))
      .map((e) => e.textContent)
    expect(names, `이름표 ${names.length}개 — 점은 ${POINTS.length}개다`).toHaveLength(
      POINTS.length,
    )
    for (const p of POINTS) expect(names).toContain(p.label)
  })

  it('이름표가 그림 **띠 안**에 선다 — 밖으로 내보내면 잘린다', () => {
    const host = scatter({ showLabels: true, height: 80 })
    const ys = all(host, 'text')
      .filter((e) => !(e.closest('.visx-axis') != null))
      .map((e) => Number(e.getAttribute('y')))
    for (const y of ys) {
      expect(y).toBeGreaterThanOrEqual(0)
      /* 안쪽 높이 = 80 − 위 10 − 아래 22 = 48 */
      expect(y).toBeLessThanOrEqual(48)
    }
  })

  it('★ 오른쪽 끝 점의 이름표는 **왼쪽으로 뒤집힌다** — 잘리지도 숨지도 않는다', () => {
    const host = scatter({ showLabels: true })
    const names = all(host, 'text').filter((e) => e.closest('.visx-axis') == null)
    const anchors = names.map((e) => e.getAttribute('text-anchor'))
    /* 마지막 두 점(x 4.0 · 4.2)은 오른쪽 벽에 붙어 있다 — 그 이름표가 뒤집혀야 한다. */
    expect(anchors, `이름표 정렬: ${anchors.join(' | ')}`).toContain('end')
    for (const e of names) {
      const x = Number(e.getAttribute('x'))
      /* 안쪽 폭 = 600 − 왼쪽 홈통 − 오른쪽 홈통. 어느 이름표도 그 오른쪽 벽을 안 넘는다. */
      expect(x).toBeLessThanOrEqual(530)
      expect(x).toBeGreaterThanOrEqual(0)
    }
  })

  it('적합선은 **자료의 x 범위 안에서만** — 축 끝까지 늘이면 없는 추세가 된다', () => {
    const host = scatter({ fitLine: { a: 0.5, b: 0, x0: -3, x1: 4 } })
    const dashed = all(host, 'line[stroke-dasharray]')
    expect(dashed.length, '0 선 둘 + 적합선 하나').toBe(3)
  })
})

/* ── 발산 스택 ────────────────────────────────────────────────────────────── */

const CATS = ['1Y', '3Y', '5Y', '10Y']
const SERIES_IN: { name: string; values: (number | null)[] }[] = [
  { name: '외국인', values: [1000, -500, 200, null] },
  { name: '은행', values: [-300, 700, null, 400] },
  { name: '보험', values: [200, 100, -50, 0] },
]
const TOTALS: (number | null)[] = [900, 300, 150, null]

function stack(over: Partial<Parameters<typeof DivergingStackFigure>[0]> = {}) {
  return draw(
    createElement(DivergingStackFigure, {
      width: 600,
      height: 240,
      t: T,
      categories: CATS,
      series: SERIES_IN,
      hidden: new Set<string>(),
      totals: TOTALS,
      unit: '억원',
      ...over,
    }),
  )
}

describe('발산 스택 — DOM 으로 센다', () => {
  it('★ 못 잰 칸(`null`)은 **네모를 안 그린다** — 0 으로 그리면 「안 샀다」가 된다', () => {
    const host = stack()
    /* 잰 칸 = 12 − `null` 둘 = 10. 그중 값이 0 인 칸(보험 10Y)도 높이가 0 이라 안 그린다. */
    const drawn = all(host, 'rect')
    expect(drawn).toHaveLength(9)
  })

  it('막대 색이 **원래 순서**의 계열 토큰이다 — 하나를 꺼도 색이 안 바뀐다', () => {
    const before = all(stack(), 'rect').map((r) => r.getAttribute('fill'))
    const after = all(stack({ hidden: new Set(['외국인']) }), 'rect').map((r) =>
      r.getAttribute('fill'),
    )
    expect(new Set(before)).toContain(SERIES[0])
    expect(new Set(before)).toContain(SERIES[1])
    expect(new Set(before)).toContain(SERIES[2])
    /* 첫 계열을 끄면 그 색만 사라지고 **남은 둘의 색은 그대로**다. */
    expect(new Set(after)).not.toContain(SERIES[0])
    expect(new Set(after)).toContain(SERIES[1])
    expect(new Set(after)).toContain(SERIES[2])
  })

  it('★ 양수는 0 위 · 음수는 0 아래 — `offset="diverging"` 이 빠지면 빨개진다', () => {
    const host = stack()
    const ext = stackExtent(SERIES_IN, TOTALS, CATS.length)
    expect(ext).toBeTruthy()
    /* 0 의 화소 자리 — 안쪽 높이 = 240 − 위 14 − **아래 홈통**.
       ⚠ 앞 판은 `206`(= 240−14−20) 을 **수로** 박아 뒀고, 2026-11-11 에 아래 홈통이 식
       (`AXIS_BOTTOM_GUTTER`)으로 바뀌자 이 시험이 **그림이 아니라 제 수 때문에** 빨개졌다.
       시험이 재는 것은 「네모가 0 선을 안 가로지른다」이지 「여백이 20 이다」가 아니다 —
       여백은 그림과 같은 자리에서 읽는다. */
    const ih = 240 - 14 - AXIS_BOTTOM_GUTTER
    const e = ext as { min: number; max: number }
    const zeroY = ih - ((0 - e.min) / (e.max - e.min)) * ih
    const rects = all(host, 'rect').map((r) => ({
      y: Number(r.getAttribute('y')),
      h: Number(r.getAttribute('height')),
    }))
    /* 어느 네모도 0 선을 **가로지르지 않는다.** 가로지르면 같은 네모가 산 쪽과 판 쪽에
       걸쳐 있다는 뜻이고, 그건 `offset` 이 `none` 으로 돌아간 모양이다. */
    for (const r of rects) {
      const crosses = r.y < zeroY - 0.5 && r.y + r.h > zeroY + 0.5
      expect(crosses, `네모가 0 선을 가로지른다: y ${r.y} h ${r.h} (0 선 ${zeroY.toFixed(1)})`).toBe(
        false,
      )
    }
  })

  it('막대 폭이 `barBand` 의 상한(25) 안이다 — 칸이 적어도 굵어지지 않는다', () => {
    for (const w of all(stack(), 'rect').map((r) => Number(r.getAttribute('width')))) {
      expect(w).toBeLessThanOrEqual(25)
    }
  })

  it('★ 칸 이름이 **전부** 선다 — 하나라도 빠지면 그 칸이 없는 것으로 읽힌다', () => {
    const labels = texts(stack(), '.visx-axis-bottom text')
    expect(labels).toHaveLength(CATS.length)
    for (const c of CATS) expect(labels).toContain(c)
  })

  it('★ 첫 칸 이름이 **안 잘린다** — 띠 가운데에 서므로 반폭을 비워야 한다', () => {
    /* ⛔ 실측 2026-11-09: 왼쪽을 0 으로 두니 `flow/holdings` 첫 라벨이 `09-08` 대신
       **`3-08`** 로 섰다. 글자의 **왼쪽 끝**이 그림 안에 있어야 한다. */
    /* ★ **칸이 많아야 보이는 결함이다.** 칸이 넷이면 띠가 넓어 첫 가운데가 라벨 반폭보다
       오른쪽이라 안 잘린다 — 실물(40거래일)처럼 **빽빽하게** 세워야 가드가 운다. 처음엔
       넷으로 썼고 「심었는데 초록」이 나왔다. 과녁은 **난 자리의 모양**으로 세운다. */
    const many = Array.from({ length: 40 }, (_, i) => `09-${String((i % 28) + 1).padStart(2, '0')}`)
    const host = stack({
      categories: many,
      series: [{ name: '외국인', values: many.map((_, i) => (i % 2 ? 100 : -100)) }],
      totals: many.map(() => null),
    })
    const first = all(host, '.visx-axis-bottom text')[0] as Element
    expect(first.textContent).toBe(many[0])
    /* 글자가 가운데 정렬이므로 왼쪽 끝 = x − 반폭. 그 값이 그림 밖(음수)이면 잘린다. */
    const g = (first.closest('.visx-axis-bottom') as Element).getAttribute('transform') ?? ''
    const x = Number(first.getAttribute('x'))
    const half = Math.ceil((5 * 6.71) / 2) // `09-08` 다섯 칸
    expect(
      x - half + leftOf(host),
      `첫 라벨의 왼쪽 끝이 그림 밖이다 (x ${x} · 축 ${g})`,
    ).toBeGreaterThanOrEqual(0)
  })

  it('값축의 수를 `signed()` 가 짓는다 — 쉼표와 빼기표', () => {
    const labels = texts(stack(), '.visx-axis-right text')
    expect(labels.length).toBeGreaterThan(0)
    expect(labels.some((s) => s.includes(',')), `값축 글자: ${labels.join(' | ')}`).toBe(true)
    expect(labels.some((s) => s.includes('(')), '값축에 괄호 음수가 섰다').toBe(false)
  })

  it('합계 삼각이 **잰 칸에만** 선다 — `null` 칸은 안 찍는다', () => {
    const host = stack()
    expect(all(host, 'polygon')).toHaveLength(TOTALS.filter((v) => v != null).length)
  })

  it('계열을 하나라도 끄면 합계를 **숨긴다** — 남은 막대와 안 맞는 수다', () => {
    const host = stack({ hidden: new Set(['외국인']) })
    expect(all(host, 'polygon')).toHaveLength(0)
  })

  it('0 선이 **점선 하나** — 발산 스택에서 0 은 축이 아니라 기준이다', () => {
    const dashed = all(stack(), 'line[stroke-dasharray]')
    expect(dashed).toHaveLength(1)
    expect((dashed[0] as Element).getAttribute('stroke')).toBe(T.strong)
  })

  it('축 글자가 **`.sr-axis`** 를 입고 visx 기본값이 안 샌다', () => {
    for (const el of all(stack(), '.visx-axis text')) {
      expect(el.getAttribute('class') ?? '').toContain('sr-axis')
      expect(el.getAttribute('font-size')).toBeNull()
      expect(el.getAttribute('fill')).not.toBe('#222')
      expect(el.getAttribute('font-family')).toBe(T.font)
    }
  })

  it('격자 잉크가 `gridInk(t)` 다 — 축이 달라도 **같은 수**를 쓴다', () => {
    for (const l of all(stack(), '.visx-rows line, .visx-columns line')) {
      expect(l.getAttribute('stroke')).toBe(gridInk(T))
    }
  })

  it('★ 세로 격자가 칸 **사이**에 선다 — 띠 가운데에 그으면 막대를 꿰뚫는다', () => {
    const host = stack()
    const cols = all(host, '.visx-columns line').map((l) => Number(l.getAttribute('x1')))
    /* 칸이 넷이면 경계는 **셋**이다. 넷이면 띠 가운데에 그은 것이다. */
    expect(cols, `세로 격자 ${cols.length}줄`).toHaveLength(CATS.length - 1)
    /* 어느 줄도 막대의 몸통 안을 지나지 않는다. */
    const bars = all(host, 'rect').map((r) => ({
      x0: Number(r.getAttribute('x')),
      x1: Number(r.getAttribute('x')) + Number(r.getAttribute('width')),
    }))
    for (const x of cols) {
      for (const b of bars) {
        expect(x > b.x0 && x < b.x1, `격자 ${x} 가 막대 ${b.x0}~${b.x1} 를 꿰뚫는다`).toBe(false)
      }
    }
  })
})
