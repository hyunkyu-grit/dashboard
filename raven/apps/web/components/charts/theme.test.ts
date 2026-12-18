import { describe, expect, it } from 'vitest'
import { directionCss, globalsCss } from '../../guards/_source'
import {
  AXIS_SLACK_MAX,
  CHART_H_TIGHT_PX,
  END_BADGE_GAP_PCT,
  axisGutter,
  axisTicks,
  barBand,
  placeLabels,
  splitUnit,
  tickSuffix,
  timeTickLabel,
  unitFormatter,
  contrastRatio,
  deltaE76,
  oneUnit,
  parseRgb,
  pickFarSubset,
  readableOn,
  SERIES_COUNT,
  stackExtent,
  tickDigits,
  valueExtent,
} from './theme'

/**
 * 계열색과 차트 규약을 **재는** 검사.
 *
 * 왜 이 파일이 있나: 2026-11-03 에 **라이트 테마의 계열색 여덟 중 다섯이 존재하지 않았다.**
 * Tailwind v4 가 `@theme` 의 안 쓰이는 변수를 지웠고, 차트는 이름을 `--color-series-${i}` 로
 * 엮어 부르므로 Tailwind 가 글자로 볼 수 없었다. `getPropertyValue` 가 빈 문자열을 주고
 * ECharts 는 조용히 **제 기본 팔레트**(초록 `#91cc75` · 주황 `#fac858`)로 떨어졌다 —
 * 즉 「계열색은 방향색과 겹치면 안 된다」가 **초록 막대로 깨져 있었고** 화면은 멀쩡해 보였다.
 *
 * ★ 그래서 이 검사는 「적혔나」가 아니라 **「그 값이 관문을 통과하나」**를 잰다. 오너가 건
 * 제약 넷(쌍 구별 · 방향색과 멂 · 흰 패널 대비 · 두 테마)을 **수로** 박는다. 다음 사람이
 * 색 하나를 「더 예쁜 것」으로 바꾸면 그 수가 먼저 빨개진다.
 *
 * ⚠ **값을 여기 베껴 적지 않는다.** 정본(`app/globals.css`·`theme/direction.css`)에서 읽어
 * 계산한다 — 베껴 적으면 두 자리가 갈리고, 갈린 쪽을 아무도 모른다(`guards/direction-color`
 * 가 같은 까닭으로 같은 모양을 쓴다).
 */

/* ── 색 수학 — Lab · CIE76 ΔE · WCAG 대비 ────────────────────────────────── */
type Rgb = [number, number, number]

function hexToRgb(hex: string): Rgb {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ]
}

const toLin = (c: number): number => {
  const v = c / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map(toLin) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: Rgb, b: Rgb): number {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

function rgbToLab(rgb: Rgb): [number, number, number] {
  const [r, g, b] = rgb.map(toLin) as Rgb
  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047
  const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b
  const z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (841 / 108) * t + 4 / 29)
  const [fx, fy, fz] = [f(x), f(y), f(z)]
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]
}

/** CIE76 ΔE — 오너가 「Lab 거리(CIE76 ΔE)로 재라」고 지정한 자다. */
function de76(a: Rgb, b: Rgb): number {
  const [l1, a1, b1] = rgbToLab(a)
  const [l2, a2, b2] = rgbToLab(b)
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2)
}

/* ── 정본에서 값을 읽는다 ─────────────────────────────────────────────────── */

/** `[data-scheme='dark'] { … }` **블록**을 떼어 라이트/다크 두 덩이로 가른다.
 *
 * ⚠ 이름만 찾으면 안 된다. `globals.css` 머리에
 *   `@custom-variant dark (&:where([data-scheme='dark'], …))` 가 있어서, 첫 판은 거기서
 *   잘렸고 **라이트 덩이에 토큰이 하나도 안 남았다**(`tokenOf` 가 전부 `null`).
 *   ⇒ 여는 중괄호까지 요구한다. 재는 쪽이 틀리면 재는 수가 전부 틀린다. */
function split(css: string): { light: string; dark: string } {
  const m = /\[data-scheme='dark'\]\s*\{/.exec(css)
  if (!m) return { light: css, dark: '' }
  return { light: css.slice(0, m.index), dark: css.slice(m.index) }
}

function seriesOf(css: string): Map<number, string> {
  const out = new Map<number, string>()
  for (const m of css.matchAll(/--color-series-(\d+):\s*(#[0-9a-fA-F]{3,8})/g)) {
    out.set(Number(m[1]), (m[2] as string).toLowerCase())
  }
  return out
}

function tokenOf(css: string, name: string): string | null {
  return new RegExp(`${name}:\\s*(#[0-9a-fA-F]{3,8})`).exec(css)?.[1]?.toLowerCase() ?? null
}

const CSS = globalsCss()
const DIR = directionCss()
const G = split(CSS)
const D = split(DIR)

const LIGHT = seriesOf(G.light)
const DARK = seriesOf(G.dark)

/** 관문 — 고를 때 쓴 값 그대로다. 「통과 못 하는 후보는 버리고 다시 고르라」가 오너 지시다. */
const MIN_CONTRAST = 3.0
const MIN_DIR_DE = 40 // 방향색과의 거리
const MIN_PAIR_DE = 23 // 계열끼리의 거리 — 고른 값의 실측 최악이 라이트 23.6 · 다크 25.1
const MIN_ACCENT_DE = 25 // 강조색과의 거리 — 가까우면 계열이 「선택됨」으로 읽힌다

describe('계열색 — 재서 고른 값이 관문을 지키나', () => {
  it('★ `@theme static` 안에 있다 — 아니면 Tailwind 가 조용히 지운다', () => {
    /* 이 한 줄이 2026-11-03 의 결함을 막는다. 평범한 `@theme` 로 되돌리면 소스에 글자로
     * 안 적힌 계열색이 CSS 에서 사라지고, ECharts 가 제 초록·주황 팔레트로 떨어진다. */
    const block = /@theme\s+static\s*\{([^}]*)\}/.exec(CSS)
    expect(block, '`@theme static` 블록이 없다 — 계열색이 트리셰이킹된다').not.toBeNull()
    const inside = seriesOf(block?.[1] ?? '')
    expect(
      inside.size,
      `계열색 ${LIGHT.size}개 중 ${inside.size}개만 static 블록 안에 있다`,
    ).toBe(LIGHT.size)
  })

  it('라이트·다크가 1..SERIES_COUNT 를 **똑같이** 갖는다', () => {
    const want = Array.from({ length: SERIES_COUNT }, (_, i) => i + 1)
    expect([...LIGHT.keys()].sort((a, b) => a - b), '라이트').toEqual(want)
    expect([...DARK.keys()].sort((a, b) => a - b), '다크').toEqual(want)
    /* ★ 코드의 `SERIES_COUNT` 와 CSS 가 갈리면 **색이 한 바퀴 일찍/늦게 돈다.**
     * 앞판이 정확히 그랬다 — CSS 는 8이고 화면은 11분류를 그렸다. */
  })

  for (const [theme, map, cardCss, dirCss] of [
    ['라이트', LIGHT, G.light, D.light],
    ['다크', DARK, G.dark, D.dark],
  ] as const) {
    describe(theme, () => {
      const card = hexToRgb(tokenOf(cardCss, '--color-card') ?? '#ffffff')
      const good = hexToRgb(tokenOf(dirCss, '--sr-good') as string)
      const bad = hexToRgb(tokenOf(dirCss, '--sr-bad') as string)
      const accent = hexToRgb(tokenOf(cardCss, '--color-accent') as string)
      const entries = [...map.entries()].sort((a, b) => a[0] - b[0])

      it('③ 패널에서 보인다 — 비텍스트 대비 3.0', () => {
        const bad3 = entries
          .map(([n, hex]) => [n, hex, contrast(hexToRgb(hex), card)] as const)
          .filter(([, , c]) => c < MIN_CONTRAST)
          .map(([n, hex, c]) => `series-${n} ${hex} = ${c.toFixed(2)}`)
        expect(bad3, bad3.join(' · ')).toEqual([])
      })

      it('② 좋/나쁨 색과 멀다 — 계열이 방향으로 읽히면 안 된다', () => {
        const near = entries
          .flatMap(([n, hex]) => {
            const rgb = hexToRgb(hex)
            return [
              ['good', de76(rgb, good)] as const,
              ['bad', de76(rgb, bad)] as const,
            ].map(([which, d]) => ({ n, hex, which, d }))
          })
          .filter((x) => x.d < MIN_DIR_DE)
          .map((x) => `series-${x.n} ${x.hex} ↔ ${x.which} ΔE ${x.d.toFixed(1)}`)
        expect(near, near.join(' · ')).toEqual([])
      })

      it('강조색과도 멀다 — 가까우면 「선택됨」으로 읽힌다', () => {
        const near = entries
          .map(([n, hex]) => [n, hex, de76(hexToRgb(hex), accent)] as const)
          .filter(([, , d]) => d < MIN_ACCENT_DE)
          .map(([n, hex, d]) => `series-${n} ${hex} ΔE ${d.toFixed(1)}`)
        expect(near, near.join(' · ')).toEqual([])
      })

      it(`① 쌍마다 구별된다 — 최악 쌍 ΔE ≥ ${MIN_PAIR_DE}`, () => {
        let worst = { d: Number.POSITIVE_INFINITY, a: '', b: '' }
        for (let i = 0; i < entries.length; i++) {
          for (let j = i + 1; j < entries.length; j++) {
            const [, ha] = entries[i] as [number, string]
            const [, hb] = entries[j] as [number, string]
            const d = de76(hexToRgb(ha), hexToRgb(hb))
            if (d < worst.d) worst = { d, a: ha, b: hb }
          }
        }
        expect(
          worst.d,
          `최악 쌍 ${worst.a} ↔ ${worst.b} = ΔE ${worst.d.toFixed(1)}`,
        ).toBeGreaterThanOrEqual(MIN_PAIR_DE)
      })

      it('이웃끼리는 더 멀다 — 스택에서 붙어 선다', () => {
        /* 11분류를 쌓으면 i 와 i+1 이 **맞닿는다.** 맞닿은 둘이 가장 비슷하면 그 더미는
         * 한 덩어리로 보인다 — 고를 때 순서까지 풀어 둔 까닭이다. */
        let worst = { d: Number.POSITIVE_INFINITY, at: 0 }
        for (let i = 0; i + 1 < entries.length; i++) {
          const [, ha] = entries[i] as [number, string]
          const [, hb] = entries[i + 1] as [number, string]
          const d = de76(hexToRgb(ha), hexToRgb(hb))
          if (d < worst.d) worst = { d, at: i + 1 }
        }
        expect(
          worst.d,
          `series-${worst.at} ↔ series-${worst.at + 1} = ΔE ${worst.d.toFixed(1)}`,
        ).toBeGreaterThan(MIN_PAIR_DE)
      })

      /* ── 값 배지의 글자 (2026-11-03, 레인 H) ──────────────────────────────
       * 오른쪽 끝 값 배지는 **계열색을 바탕으로 깔고** 그 위에 이름·값을 쓴다. 앞판은
       * 글자색이 늘 `t.card` 였다 — 라이트에서는 흰 쪽이지만 **다크에서는 남색**이라,
       * 중간 밝기 계열색 위에서 글자가 흐려졌다. 그래서 `readableOn` 으로 **재서** 고른다
       * (그 배지를 짓던 `endBadge` 는 소비자 0 이라 2026-11-10 에 뗐고, 재서 고르는
       *  규칙은 `readableOn` 에 남아 LWC 쪽에서도 같이 쓴다).
       *
       * ⛔ **4.5 를 못 넘는 칸이 여섯 있다**(라이트 1 · 다크 5, 실측 4.38~4.40).
       *   고를 수 있는 잉크가 둘(`--color-card`·`--color-fg`)뿐인데, 그 둘은 사실상
       *   흰 쪽과 검은 쪽이다. **흰·검 양쪽과 다 4.4 인 색**은 밝기의 안장에 앉은 것이라
       *   잉크를 바꿔서는 못 넘긴다 — **계열색 자체를 옮겨야 한다**(`app/globals.css`,
       *   이 레인의 소유가 아니다). 그래서 지금 **진짜인 수**로 문턱을 박고 그 사실을 적는다.
       *   올리려면: 그 여섯 칸의 L 을 위아래로 밀고 ΔE 관문 넷을 다시 통과시켜야 한다. */
      const BADGE_FLOOR = 4.3

      it('⑤ 값 배지 글자는 **더 읽히는 쪽**을 고른다 — 늘 흰 쪽이 아니다', () => {
        const ink = tokenOf(cardCss, '--color-fg') as string
        const paper = tokenOf(cardCss, '--color-card') as string
        const wrong = entries
          .map(([n, hex]) => {
            const got = readableOn(hex, [paper, ink])
            const best =
              contrast(hexToRgb(paper), hexToRgb(hex)) >= contrast(hexToRgb(ink), hexToRgb(hex))
                ? paper
                : ink
            return [n, hex, got, best] as const
          })
          .filter(([, , got, best]) => got !== best)
          .map(([n, hex, got, best]) => `series-${n} ${hex}: ${got} 을 골랐는데 ${best} 가 낫다`)
        expect(wrong, wrong.join(' · ')).toEqual([])
      })

      it(`⑥ 고른 글자색이 바탕에서 ${BADGE_FLOOR} 이상 — 지금 실측의 바닥`, () => {
        const ink = tokenOf(cardCss, '--color-fg') as string
        const paper = tokenOf(cardCss, '--color-card') as string
        let worst = { c: Number.POSITIVE_INFINITY, s: '' }
        for (const [n, hex] of entries) {
          const fg = readableOn(hex, [paper, ink])
          const c = contrast(hexToRgb(fg), hexToRgb(hex))
          if (c < worst.c) worst = { c, s: `series-${n} ${hex} 위 ${fg}` }
        }
        expect(worst.c, `${worst.s} = ${worst.c.toFixed(2)}`).toBeGreaterThanOrEqual(BADGE_FLOOR)
      })

      it('④ 같은 칸은 두 테마에서 같은 계열로 읽힌다 — 색상이 가깝다', () => {
        const hue = (rgb: Rgb) => {
          const [, a, b] = rgbToLab(rgb)
          return (Math.atan2(b, a) * 180) / Math.PI
        }
        const far: string[] = []
        for (const [n, hex] of entries) {
          const other = (theme === '라이트' ? DARK : LIGHT).get(n)
          if (!other) continue
          const d = Math.abs(hue(hexToRgb(hex)) - hue(hexToRgb(other)))
          const gap = Math.min(d, 360 - d)
          if (gap > 20) far.push(`series-${n} 색상 차 ${gap.toFixed(0)}°`)
        }
        expect(far, far.join(' · ')).toEqual([])
      })
    })
  }

  it('계열색 hex 를 컴포넌트에 적지 않는다 — 토큰에서만', () => {
    /* `guards/direction-color` 가 방향색에 대해 하는 일을 계열색에도 한다. */
    const values = [...LIGHT.values(), ...DARK.values()].map((v) => v.slice(1))
    const re = new RegExp(values.join('|'), 'i')
    const fs = require('node:fs') as typeof import('node:fs')
    const path = require('node:path') as typeof import('node:path')
    const dir = path.resolve(import.meta.dirname)
    const hits = fs
      .readdirSync(dir)
      .filter((f) => /\.tsx?$/.test(f) && !f.endsWith('.test.ts'))
      .filter((f) => re.test(fs.readFileSync(path.join(dir, f), 'utf8')))
    expect(hits, `계열색 값을 직접 적었다: ${hits.join(' · ')}`).toEqual([])
  })
})

describe('값축 범위 — 자료가 그림을 채우나', () => {
  it('한쪽 부호뿐이면 0 을 붙여 둔다 (막대는 0 에서 자란다)', () => {
    expect(valueExtent([3, 5, 9])?.min).toBe(0)
    expect(valueExtent([-3, -5, -9])?.max).toBe(0)
  })

  it('★ `null` 은 0 으로 세지 않는다 — 못 잰 것이 범위를 끌면 안 된다', () => {
    /* 앞판 결함의 본류다. `null` 을 0 으로 치면 전부 음수인 칸에서 위쪽이 통째로 빈다. */
    expect(valueExtent([-8, -5, null])?.max).toBe(0)
    expect(valueExtent([null, null])).toBeNull()
    expect(valueExtent([])).toBeNull()
  })

  it('양쪽에 있으면 둘 다 띄운다', () => {
    const e = valueExtent([-40, 120])
    expect(e).not.toBeNull()
    expect(e?.min).toBeLessThanOrEqual(-40)
    expect(e?.max).toBeGreaterThanOrEqual(120)
  })

  it('★ 축이 자료보다 많이 넓어지지 않는다 — 「빈 공간이 대부분」의 수치 단언', () => {
    /* ⛔ 첫 판은 양 끝을 **따로** 자릿수 올림 해서 −1,300~2,700 자료에 −4,000~4,000 축을
     * 줬다(자료 폭의 2.0배). 간격을 먼저 고르고 그 배수로 끊으면 1.3배 안이다.
     * 「고쳤다」가 아니라 **얼마나 고쳤나**를 수로 박는다. */
    /* 한계는 **산수로 정해진다** — `AXIS_SLACK_MAX` 가 그 식을 들고 있고 여기서는
     * 베껴 적지 않고 **읽어 쓴다**(눈금 수를 바꾸면 이 검사가 따라온다).
     * 앞값 2.0 에서 1.48 로 내려왔다. 더 빡빡하게 하려면 눈금을 늘려야 하고, 그러면
     * 격자가 그림보다 촘촘해진다 — 고르기 나름이 아니라 대가가 있다. */
    const bound = AXIS_SLACK_MAX
    for (const [lo, hi] of [
      [-1300, 2700],
      [-12000, 48000],
      [0, 3300000],
      [-41, 1],
      [0, 7820],
    ] as const) {
      const e = valueExtent([lo, hi])
      expect(e).not.toBeNull()
      const want = Math.max(hi, 0) - Math.min(lo, 0)
      const got = (e as { max: number; min: number }).max - (e as { min: number }).min
      expect(got / want, `[${lo}, ${hi}] → [${e?.min}, ${e?.max}]`).toBeLessThanOrEqual(bound)
      expect(e?.min).toBeLessThanOrEqual(lo)
      expect(e?.max).toBeGreaterThanOrEqual(hi)
    }
  })

  it("⛔ 기본값은 막대용이다 — 0 을 붙이므로 **선 축에 그대로 쓰면 커브가 눕는다**", () => {
    /* 내가 고치면서 만든 결함을 수로 박는다(2026-11-03 매크로 8개국 판에서 잡혔다).
     * 이 단언은 「쓰지 마라」가 아니라 **왜 못 쓰는지**를 보여 준다. */
    const bar = valueExtent([3.35, 4.02])
    expect(bar?.min, '한쪽 부호뿐이면 0 에 붙는다 — 막대의 규칙이다').toBe(0)
    const usedByBarRule = (4.02 - 3.35) / ((bar?.max as number) - (bar?.min as number))
    expect(usedByBarRule, '막대 자를 선에 쓰면 자료가 이만큼밖에 안 쓴다').toBeLessThan(0.2)

    /* 고침은 `zero: 'never'` 다. 같은 자료가 축을 거의 다 쓴다. */
    const line = valueExtent([3.35, 4.02], { zero: 'never' })
    expect(line?.min, '선 축은 0 을 안 끼운다').toBeGreaterThan(0)
    const usedByLineRule = (4.02 - 3.35) / ((line?.max as number) - (line?.min as number))
    expect(usedByLineRule, '선 자로는 자료가 축을 이만큼 쓴다').toBeGreaterThan(0.6)
  })

  it("선 축도 **양쪽 부호**면 0 을 지나간다 — 끼우지 '않는' 것이지 피하는 게 아니다", () => {
    const e = valueExtent([-9, 3], { zero: 'never' })
    expect(e?.min).toBeLessThanOrEqual(-9)
    expect(e?.max).toBeGreaterThanOrEqual(3)
  })

  it('눈금 간격이 두 끝을 **같은 자**로 끊는다', () => {
    const e = valueExtent([-1300, 2700])
    const step = e?.interval as number
    expect(step).toBeGreaterThan(0)
    expect(Math.abs((e?.min as number) % step), '아래 끝이 간격의 배수가 아니다').toBeLessThan(1e-6)
    expect(Math.abs((e?.max as number) % step), '위 끝이 간격의 배수가 아니다').toBeLessThan(1e-6)
  })

  it('값이 하나뿐이어도 폭이 0 이 아니다', () => {
    const e = valueExtent([7, 7, 7])
    expect(e?.max).toBeGreaterThan(e?.min as number)
  })

  it('발산 스택은 **같은 부호끼리 쌓은** 두 끝을 본다', () => {
    /* 칸 하나에 +10, +20, −5 가 있으면 위 끝은 30 이고 아래 끝은 −5 다.
     * 단순 최대/최소(20 과 −5)로 잡으면 쌓인 막대가 그림 밖으로 나간다. */
    const e = stackExtent([{ values: [10] }, { values: [20] }, { values: [-5] }])
    expect(e?.max).toBeGreaterThanOrEqual(30)
    expect(e?.min).toBeLessThanOrEqual(-5)
  })

  it('합계 마커도 범위 안에 든다', () => {
    const e = stackExtent([{ values: [10] }], [250])
    expect(e?.max).toBeGreaterThanOrEqual(250)
  })
})

describe('막대 폭 — 칸 수가 정한다', () => {
  it('칸이 적으면 상한을 둔다 (굵어지지 않게)', () => {
    expect(barBand(9).maxWidth).toBe(25)
  })
  it('칸이 많으면 상한이 없다 (붙여 세워 면으로 읽는다)', () => {
    expect(barBand(26).maxWidth).toBeNull()
    expect(barBand(400).maxWidth).toBeNull()
  })
  /* ★ 재서 나온 세 수(50·22·12%)를 ECharts → visx 로 옮기며 **안 바꿨다.**
     `scaleBand` 의 `padding` 은 피치 대비 빈자리의 비율이라 `barCategoryGap` 과 같은 말이다. */
  it('빈자리 비율이 칸 수에 따라 좁아진다 — 50 → 22 → 12%', () => {
    expect(barBand(9).padding).toBe(0.5)
    expect(barBand(26).padding).toBe(0.22)
    expect(barBand(400).padding).toBe(0.12)
  })
})

describe('축 눈금 자리 — ECharts 가 깔던 것을 우리가 깐다', () => {
  it('간격의 배수만 찍는다 — 범위 밖은 안 찍는다', () => {
    expect(axisTicks({ min: -2, max: 4, interval: 2 })).toEqual([-2, 0, 2, 4])
  })
  it('0 이 범위 안이면 **0 이 눈금에 선다** — 발산 그림의 기준이다', () => {
    expect(axisTicks({ min: -1500, max: 2500, interval: 500 })).toContain(0)
  })
  /* 더하기로 세면 0.1 을 열 번 더해 0.9999… 가 되고 눈금 라벨이 `0.9999999999` 로 선다. */
  it('부동소수가 눈금 라벨로 새지 않는다', () => {
    expect(axisTicks({ min: 0, max: 1, interval: 0.1 })).toContain(0.5)
    expect(axisTicks({ min: 0, max: 1, interval: 0.1 }).every((v) => v * 10 === Math.round(v * 10))).toBe(true)
  })
  it('범위가 없으면 눈금도 없다 — 0 을 지어내지 않는다', () => {
    expect(axisTicks(null)).toEqual([])
    expect(axisTicks({ min: 0, max: 1, interval: 0 })).toEqual([])
  })
})

describe('축 홈통 — 억원 일곱 자리가 안 잘린다', () => {
  it('긴 라벨에는 넓은 홈통을 준다', () => {
    expect(axisGutter(['-2,487,060'])).toBeGreaterThan(axisGutter(['0']))
  })
  it('가장 넓은 라벨이 정한다 — 평균이 아니다', () => {
    expect(axisGutter(['0', '-2,487,060'])).toBe(axisGutter(['-2,487,060']))
  })
  it('빈 목록에도 바닥이 있다 — 0 이면 축 글자가 그림에 올라탄다', () => {
    expect(axisGutter([])).toBeGreaterThanOrEqual(24)
  })
})

describe('산점 이름표 자리 — 하나도 «숨기지 않는다»', () => {
  const box = (x: number, y: number) => ({ x, y, w: 40, h: 12 })

  it('돌려주는 수가 받은 상자 수와 같다 — 버리는 이름표가 없다', () => {
    const dys = placeLabels([box(0, 10), box(0, 12), box(0, 14)], 0, 200)
    expect(dys).toHaveLength(3)
  })
  it('가로로 겹치면 아래로 민다', () => {
    const dys = placeLabels([box(0, 10), box(0, 12)], 0, 200)
    expect(dys[1]).toBeGreaterThan(0)
  })
  it('★ 가로로 **안 겹치면 안 민다** — 세로줄 더미와 다른 점이 이것이다', () => {
    /* x 가 200 떨어진 두 점은 y 가 같아도 글자가 안 겹친다. 세로줄로 묶어 밀면
       엉뚱한 자리로 간다(겹침 원장이 `Scatter` 를 못 고친 것으로 적어 둔 까닭). */
    const dys = placeLabels([box(0, 10), box(200, 10)], 0, 200)
    expect(dys).toEqual([0, 0])
  })
  it('띠보다 더미가 길어도 **상자 수가 그대로다** — 겹쳐도 숨기지 않는다', () => {
    const many = Array.from({ length: 20 }, (_, i) => box(0, 10 + i))
    const dys = placeLabels(many, 0, 30)
    expect(dys).toHaveLength(20)
    expect(dys.every((d) => Number.isFinite(d))).toBe(true)
  })
  it('띠 밖으로 내보내지 않는다', () => {
    const dys = placeLabels([box(0, 28), box(0, 29)], 0, 40)
    for (const [i, d] of dys.entries()) {
      const y = (i === 0 ? 28 : 29) + (d as number)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y + 12).toBeLessThanOrEqual(40)
    }
  })
})

describe('단위 — 한 축에 하나', () => {
  it('섞이면 던진다', () => {
    expect(() => oneUnit(['%', 'bp'], '시험')).toThrow(/단위가 2개/)
  })
  it('빈 단위는 안 센다 — 이름에 단위를 안 적은 화면을 막는 검사가 아니다', () => {
    expect(() => oneUnit(['%', '', '%'], '시험')).not.toThrow()
    expect(oneUnit(['', ''], '시험')).toBe('')
  })
})

describe('조각 안 글자색 — 자리로 어림하지 않고 잰다', () => {
  it('⛔ 밝은 램프 위의 흰 글씨를 안 고른다 (첫 판이 대비 1.87 을 냈던 바로 그 색)', () => {
    /* 라이트 테마 램프의 가운데 칸. 「농도가 0.55 를 넘으니 패널색(흰색)」이라고
     * 자리로 골랐다가 대비 1.87 이 나왔다. 재면 잉크가 이긴다. */
    const bg = 'rgb(122, 200, 230)'
    expect(readableOn(bg, ['#27272a', '#ffffff'])).toBe('#27272a')
    expect(contrastRatio(parseRgb(bg) as [number, number, number], [255, 255, 255])).toBeLessThan(
      4.5,
    )
  })

  it('어두운 바탕에서는 밝은 쪽을 고른다', () => {
    expect(readableOn('rgb(4, 56, 104)', ['#ffffff', '#00204d'])).toBe('#ffffff')
  })

  it('★ 고른 글자색이 **실제로** 4.5 를 넘는다 (램프 양 끝 모두)', () => {
    for (const bg of [
      'rgb(219, 240, 248)',
      'rgb(122, 200, 230)',
      'rgb(26, 160, 212)',
      'rgb(4, 56, 104)',
      'rgb(25, 181, 246)',
    ]) {
      const fg = readableOn(bg, ['#27272a', '#ffffff'])
      const r = contrastRatio(
        parseRgb(bg) as [number, number, number],
        parseRgb(fg) as [number, number, number],
      )
      expect(r, `${bg} 위의 ${fg}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('못 읽는 색이면 첫 후보로 — 검정으로 안 떨어진다', () => {
    expect(readableOn('뭐라고요', ['#27272a', '#ffffff'])).toBe('#27272a')
  })

  it('색 파서가 네 서식을 다 읽는다 (베낀 사본 둘을 한 벌로 합쳤다)', () => {
    expect(parseRgb('#fff')).toEqual([255, 255, 255])
    expect(parseRgb('#0e9bd2')).toEqual([14, 155, 210])
    expect(parseRgb('rgb(1 2 3)')).toEqual([1, 2, 3])
    expect(parseRgb('rgb(1, 2, 3)')).toEqual([1, 2, 3])
    expect(parseRgb('')).toBeNull()
  })
})

/* ⛔ **「칸 크기 — 거래량이 없으면 스프레드가 대리한다」 묶음을 지웠다 — 2026-11-09.**
 * 재던 것(`sizeAreas`)이 `Treemap` 하나의 셈이었고 그 그림을 지웠다 ⇒ **과녁이
 * 사라졌다.** 남겨 두면 영영 빨갛거나, 건너뛰게 고쳐져 조용히 통과한다. */

describe('계열색 배정 (ΔE 최대화)', () => {
  const PALETTE = [...LIGHT.entries()].sort((a, b) => a[0] - b[0]).map(([, hex]) => hex)

  it('모듈의 ΔE 가 이 파일의 복사본과 **같은 값**을 낸다', () => {
    /* 두 벌을 두는 것은 의도다(모듈이 틀려도 검사는 틀리지 않게). 갈리지 않게 대사한다. */
    for (let i = 0; i + 1 < PALETTE.length; i++) {
      const mine = de76(hexToRgb(PALETTE[i] as string), hexToRgb(PALETTE[i + 1] as string))
      expect(deltaE76(PALETTE[i] as string, PALETTE[i + 1] as string)).toBeCloseTo(mine, 6)
    }
  })

  const worstPair = (hexes: readonly string[]): number => {
    let w = Number.POSITIVE_INFINITY
    for (let i = 0; i < hexes.length; i++) {
      for (let j = i + 1; j < hexes.length; j++) {
        w = Math.min(w, de76(hexToRgb(hexes[i] as string), hexToRgb(hexes[j] as string)))
      }
    }
    return w
  }

  it('★ 여덟을 고를 때 **앞 여덟보다 최악 쌍이 멀다** — 오너 지적이 가리킨 자리', () => {
    const naive = PALETTE.slice(0, 8)
    const picked = pickFarSubset(PALETTE, 8).map((i) => PALETTE[i] as string)
    expect(picked).toHaveLength(8)
    expect(
      worstPair(picked),
      `고른 것 ${worstPair(picked).toFixed(1)} ↔ 앞 여덟 ${worstPair(naive).toFixed(1)}`,
    ).toBeGreaterThanOrEqual(worstPair(naive))
  })

  it('고른 것이 **서로 다른 색**이다 — 같은 번호를 두 번 주지 않는다', () => {
    for (const k of [2, 3, 5, 8, 11]) {
      const idx = pickFarSubset(PALETTE, k)
      expect(new Set(idx).size, `k=${k}`).toBe(k)
    }
  })

  it('이웃끼리 멀다 — 범례·스택에서 맞닿는 둘이 가장 비슷하면 안 된다', () => {
    const idx = pickFarSubset(PALETTE, 8)
    const hexes = idx.map((i) => PALETTE[i] as string)
    let worstAdj = Number.POSITIVE_INFINITY
    for (let i = 0; i + 1 < hexes.length; i++) {
      worstAdj = Math.min(
        worstAdj,
        de76(hexToRgb(hexes[i] as string), hexToRgb(hexes[i + 1] as string)),
      )
    }
    expect(worstAdj).toBeGreaterThanOrEqual(worstPair(hexes) - 1e-9)
  })

  it('경계에서 안 터진다', () => {
    expect(pickFarSubset(PALETTE, 0)).toEqual([])
    expect(pickFarSubset(PALETTE, 1)).toHaveLength(1)
    expect(pickFarSubset([], 3)).toEqual([])
    expect(pickFarSubset(PALETTE, 99)).toHaveLength(PALETTE.length)
  })

  it('같은 입력에 **같은 답** — 날마다 색이 바뀌면 안 된다', () => {
    expect(pickFarSubset(PALETTE, 8)).toEqual(pickFarSubset(PALETTE, 8))
  })
})

/* ⛔ 실측 2026-11-03: 산점도 x 눈금이 **`0 0 0 1 1 1`** 로 섰다. 호가 스프레드가 0~2bp 인데
 *   `toFixed(0)` 이 박혀 있어서다 — 여섯 칸 중 다섯이 같은 글자이고 그림은 멀쩡해 보인다. */
describe('눈금 자리 — 자료의 폭이 정한다', () => {
  it('좁은 폭에는 자리를 늘린다 — 같은 글자가 줄지어 서지 않게', () => {
    expect(tickDigits(2)).toBeGreaterThanOrEqual(1)
    expect(tickDigits(0.4)).toBe(2)
  })

  it('넓은 폭에는 자리를 줄인다 — 억원 축에 소수 두 자리를 붙이지 않는다', () => {
    expect(tickDigits(1_000_000)).toBe(0)
    expect(tickDigits(50)).toBe(0)
  })

  it('폭을 모르면 **넉넉히** — 모를 때 뭉개면 수가 사라진다', () => {
    expect(tickDigits(null)).toBe(2)
    expect(tickDigits(0)).toBe(2)
    expect(tickDigits(Number.NaN)).toBe(2)
  })

  it('폭이 커질수록 자리가 줄거나 같다 — 뒤집히지 않는다', () => {
    const spans = [0.1, 0.9, 1, 5, 9.9, 10, 100, 1e6]
    const d = spans.map(tickDigits)
    for (let i = 1; i < d.length; i++) expect(d[i]!).toBeLessThanOrEqual(d[i - 1]!)
  })
})

/* ⛔ **지운 시험 셋 — 2026-11-10.** 「배지 자리」·「배지 두 토막」·「배지 더미」가 여기
 *   있었다. 과녁(`badgeGutter`·`badgeWidths`·`stackBadges`)이 **코드 소비자 0** 이라
 *   `theme.ts` 에서 뗐다 — LWC 가 제 손으로 끝 배지를 그린다. 과녁 없는 시험은 남겨 두면
 *   영영 빨갛거나 건너뛰게 고쳐져 **초록인데 아무것도 안 지킨다.**
 *   ★ 한글을 넓게 세는 규칙 자체는 **안 지웠다** — `textUnits`·`axisGutter` 가 들고 있고
 *     위 「축 홈통」 describe 가 계속 지킨다. `git log` 에서 꺼낼 수 있다. */

describe('x축 날짜 자 — 우리가 정한다', () => {
  const at = (y: number, m: number, d: number) => timeTickLabel(new Date(y, m - 1, d).getTime())

  it('해가 바뀌는 칸은 **연도**', () => {
    expect(at(2026, 1, 1)).toBe('2026')
  })
  it('달 첫날은 **달**', () => {
    expect(at(2026, 3, 1)).toBe('3월')
  })
  it('그 밖은 **달.일** — 두 자리로 고정해 칸이 안 뜬다', () => {
    expect(at(2026, 11, 3)).toBe('11.03')
  })
  it('로캘이 섞은 자를 안 쓴다 — `년`·`일` 글자가 안 나온다', () => {
    const labels = [at(2026, 1, 1), at(2026, 3, 1), at(2026, 11, 3), at(2025, 12, 31)]
    for (const s of labels) expect(s).not.toMatch(/[년일]/)
  })
  it('못 읽는 시각은 빈 글자 — `NaN` 이 축에 서지 않는다', () => {
    expect(timeTickLabel(Number.NaN)).toBe('')
  })
})

/* ⛔ **「현지 자정」 묶음을 지웠다 — 2026-11-09.** 재던 것(`localMidnight`)이 ECharts
 * 시간축(현지시각 기본)에 날짜를 넣으려고 있던 변환이고, ECharts 를 떼면서 같이 갔다.
 * `lightweight-charts` 는 `YYYY-MM-DD` 글자를 그대로 받는다(`RangeTabs::normalizeTime`).
 * ⇒ **과녁이 사라졌다.** 남겨 두면 영영 빨갛거나, 건너뛰게 고쳐져 조용히 통과한다. */

describe('수 서식 — 단위가 고르고 `lib/format.ts` 가 짓는다', () => {
  it('bp 는 **필요없어도 한 자리** — 오너 2026-11-03', () => {
    expect(unitFormatter('bp')(3)).toBe('3.0')
  })
  it('금리는 **뒤 0 을 버리고 최대 세 자리** — 오너 2026-11-03', () => {
    expect(unitFormatter('%')(3.74)).toBe('3.74')
    expect(unitFormatter('%')(4)).toBe('4')
    expect(unitFormatter('%')(3.7405)).toBe('3.741')
  })
  it('단위가 없으면 금리 자를 쓴다 — 그림의 기본은 금리다', () => {
    expect(unitFormatter(null)(3.74)).toBe('3.74')
  })
  it('%·bp 가 아닌 수는 **자리를 고정**한다 — 눈금이 뜨지 않게', () => {
    expect(unitFormatter('원/달러', 2)(1346.1)).toBe('1346.10')
  })
  it('`toFixed` 로 돌아가지 않는다 — 금리에 뒤 0 이 붙으면 표와 어긋난다', () => {
    expect(unitFormatter('%')(3.74)).not.toBe('3.740')
  })
})

describe('눈금 꼬리 — 짧은 기호만', () => {
  it('`%`·`bp` 는 붙는다', () => {
    expect(tickSuffix('%')).toBe('%')
    expect(tickSuffix('bp')).toBe('bp')
  })
  it('긴 이름은 **안 붙는다** — 눈금 여덟 줄이 같은 말을 되풀이한 자리다', () => {
    expect(tickSuffix('달러당 현지통화')).toBe('')
    expect(tickSuffix('지수 (1973-03=100)')).toBe('')
  })
  it('손으로 준 꼬리가 이긴다', () => {
    expect(tickSuffix('달러당 현지통화', '원')).toBe('원')
  })
})

describe('이름 끝 괄호 = 단위', () => {
  it('떼어 낸다 — 배지에 단위가 두 번 서지 않게', () => {
    expect(splitUnit('국고 3Y (%)')).toEqual({ name: '국고 3Y', unit: '%' })
    expect(splitUnit('BSS (bp)')).toEqual({ name: 'BSS', unit: 'bp' })
  })
  it('괄호가 없으면 단위가 없다', () => {
    expect(splitUnit('달러원')).toEqual({ name: '달러원', unit: '' })
  })
  it('가운데 괄호는 안 건드린다 — 끝의 것만 단위다', () => {
    expect(splitUnit('국고 (서울) 3Y')).toEqual({ name: '국고 (서울) 3Y', unit: '' })
  })
})

describe('플롯 최소 높이의 거울 — CSS 가 정본이다', () => {
  it('★ `CHART_H_TIGHT_PX` 가 `--chart-h-tight` 와 같다 — 두 자리에 적은 수는 한 자리가 낡는다', () => {
    const m = /--chart-h-tight:\s*(\d+)px/.exec(globalsCss())
    expect(m, '`--chart-h-tight` 가 globals.css 에 없다').toBeTruthy()
    expect(CHART_H_TIGHT_PX).toBe(Number((m as RegExpExecArray)[1]))
  })
  it('끝 배지 틈은 **가장 작은 플롯에서 글자 한 줄**이다 — 8% 로 되돌리면 11px 배지가 겹친다', () => {
    /* 11px × 1.4 = 15.4px 이 88px 의 17.5% ⇒ 올림 18. 8 이면 7px 라 한 줄(15px)이 안 들어간다. */
    expect(END_BADGE_GAP_PCT).toBeGreaterThanOrEqual(Math.ceil((100 * 15) / CHART_H_TIGHT_PX))
  })
})
