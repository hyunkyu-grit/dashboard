
import { describe, expect, it } from 'vitest'
import { sources } from './_source'

/* 늘여서 채우는 그림의 **금지 둘** — 기법의 필연이라 가드로 박는다.
 *
 * [OWNER 2026-11-04 명세] 「**No text and no circles inside the SVG.** Axis labels,
 * end-value labels, end dots, event letters, and bar values are HTML spans positioned
 * by %.」 · 「Every line uses `vector-effect="non-scaling-stroke"`.」
 *
 * ★★★ 왜 가드인가. `preserveAspectRatio="none"` 는 가로·세로를 **다르게** 늘인다. 그래서
 *   그 안의 글자는 가로로 찌그러지고 원은 타원이 되고 선 두께는 축마다 다른 굵기가 된다.
 *   그런데 **1440 에서는 거의 안 보인다** — 비율이 우연히 1 에 가까울 때가 있어서다.
 *   375 나 1920 에서야 글자가 늘어난다. 눈으로 못 잡는 결함이라 글자로 잡는다.
 *
 * ⚠ 다음 사람이 「글자 하나쯤」을 SVG 안에 넣는 것은 **자연스러운 일**이다 — 다른 그림
 *   부품(ECharts)은 그렇게 그리고, SVG 에 글자를 쓰는 것이 보통이다. 그래서 주석이
 *   아니라 **검사**가 필요하다.
 *
 * ⚠ 이 가드는 **이 부품에만** 건다. `components/charts/` 의 다른 그림은 ECharts 가 그리고
 *   거기서는 글자가 맞다. 범위를 넓히면 멀쩡한 부품이 빨개진다.
 *
 * ★★ **`code` 를 본다, `raw` 를 보지 않는다.** 이 파일의 머리말에 금지된 태그 이름이 적혀
 *   있고(지금 이 문장도 그렇다) `raw` 를 보면 **설명 때문에** 가드가 터진다. 그러면 다음
 *   사람은 가드를 고치는 대신 **설명을 지운다** — `_source.ts` 머리말이 그 병을 길게 적어
 *   뒀고 이 리포에서 다섯 번 났다.
 */

/** 한 파일의 **주석을 걷은** 본문. 없으면 던진다 — 파일이 사라졌는데 초록이 되면 안 된다. */
function code(rel: string): string {
  //   `_source.ts` 가 `rel` 을 이미 슬래시로 맞춰 준다 — 여기서 또 바꾸면 윈도에서 안 맞는다.
  const hit = sources(['.ts', '.tsx']).find((s) => s.rel === rel)
  if (!hit) {
    throw new Error(
      `가드가 볼 파일이 없다: ${rel}. 옮겼으면 이 가드의 경로도 고쳐라 — ` +
        '없는 파일을 조용히 통과시키면 가드가 꺼진 것과 같다.',
    )
  }
  return hit.code
}

const CHART = 'components/charts/FitChart.tsx'
const MAP = 'components/charts/series.ts'

describe('늘여서 채우는 그림 — SVG 안의 금지', () => {
  it('★ 늘어나면 **찌그러지는 요소**가 SVG 안에 없다', () => {
    const s = code(CHART)
    /*   태그 이름을 **엮어서** 만든다 — 이 파일 자신에 글자로 적으면 다음 가드가
         이 파일을 훑을 때 그 이름을 「썼다」로 셀 수 있다(금지어가 금지어로 잡히는 병). */
    const banned = ['te' + 'xt', 'cir' + 'cle', 'tsp' + 'an', 'te' + 'xtPath']
    const hits = banned.filter((t) => new RegExp(`<${t}[\\s>/]`).test(s))
    expect(hits).toEqual([])
  })

  it('★ 그리는 선이 **전부** `non-scaling-stroke` 를 든다', () => {
    const s = code(CHART)
    /*   `stroke=` 를 든 요소마다 효과가 있어야 한다. 하나라도 빠지면 그 선만 축마다 다른
         굵기로 서고, 그건 「얇은 선」처럼 보여서 의심받지 않는다. */
    /*   ⚠ 두 꼴을 **다 센다** — `stroke="…"` 와 `stroke={…}`. 첫 판은 따옴표만 세서
         계열 선(`stroke={seriesColor(…)}`)을 놓쳤고 3 ≠ 4 로 거짓 실패가 났다.
         ⚠ `strokeWidth=`·`strokeDasharray=`·`strokeLinejoin=` 은 선을 **그리지 않는다** —
         `=` 앞이 `stroke` 로 끝나야 하므로 이 식이 그것들을 안 센다. */
    const strokes = s.match(/\bstroke=["{]/g) ?? []
    const effects = s.match(/vectorEffect="non-scaling-stroke"/g) ?? []
    expect(strokes.length).toBeGreaterThan(0)
    expect(effects.length).toBe(strokes.length)
  })

  it('`viewBox` 와 `preserveAspectRatio` 가 명세 그대로다', () => {
    const s = code(CHART)
    expect(s).toContain('viewBox="0 0 100 100"')
    expect(s).toContain('preserveAspectRatio="none"')
  })

  it('SVG 가 상자를 **꽉 채운다**', () => {
    expect(code(CHART)).toMatch(/absolute inset-0 h-full w-full/)
  })

  it('★ 그림 상자가 **남은 높이를 먹는다** — 없으면 패널 아래가 빈다', () => {
    expect(code(CHART)).toMatch(/relative min-w-0 flex-1/)
  })

  it('치수가 **램프에서만** 온다 — 날 px 가 없다', () => {
    const s = code(CHART)
    /*   인라인 `style` 값에 `12px` 같은 날 수가 들어오면 램프가 거짓이 된다.
         토큰(`var(--…)`)·퍼센트·`calc()` 만 쓴다. */
    const rawPx = s.match(/:\s*'(?!var\()[^']*\d+px/g) ?? []
    expect(rawPx).toEqual([])
  })
})

describe('계열색 지도', () => {
  it('★ 색 **값**을 TS 에 적지 않는다 — 값은 `globals.css` 에만 산다', () => {
    expect(/#[0-9a-fA-F]{3,8}\b/.test(code(MAP))).toBe(false)
  })

  it('지도에 없는 이름은 **던진다** — 조용히 같은 색을 두 계열에 주지 않는다', () => {
    expect(code(MAP)).toContain('throw new Error')
  })

  it('칸 번호가 **색 칸 수 안**에 있다', () => {
    const s = code(MAP)
    const slots = [...s.matchAll(/:\s*(\d+),/g)].map((m) => Number(m[1]))
    expect(slots.length).toBeGreaterThan(5)
    for (const n of slots) {
      expect(n).toBeGreaterThanOrEqual(1)
      //   `SERIES_COUNT` 는 11 이다 — 넘으면 CSS 에 없는 변수를 부르고 색이 조용히 빈다.
      expect(n).toBeLessThanOrEqual(11)
    }
  })
})
