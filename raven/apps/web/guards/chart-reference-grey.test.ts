import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { stripComments, walk } from './_source'

/* ★★★ **기준 표시는 회색이다** — 그 규칙이 되돌아오는 것을 막는 자.
 *
 * 지키는 규칙: `docs/OWNER_RULES.md` §2.3
 *   「σ 수준은 **회색 음영 구역**: ±1σ·±2σ 를 **회색 두 틴트**로, 평균은 **얇은 회색 선**.
 *    **자료 선만 색을 가진다.** **오늘 값만** 선에 꼬리표를 붙인다.」
 *   — [OWNER LANE 2 R-2 / 2.5b, 2026-12-01 10:28]
 *
 * ── 왜 생겼나 ───────────────────────────────────────────────────────────────
 * SCAN 재건이 이 규칙을 **놓쳤다** — 규칙이 옛 브리프에만 있었기 때문이다. 실측
 * 2026-12-01: `scan/rv` 의 스프레드 이력이 **색 다섯 줄**(보라·청록·주황·초록·빨강)을
 * 그었고, 그 다섯은 전부 평균과 ±1σ·±2σ 였다. 자료 선은 그중 **하나**였는데 여섯 줄이
 * 모두 색을 가져서 **어느 것이 값인지 눈이 못 골랐다.**
 *
 * ★★★ **고장의 모양이 「색을 잘못 적었다」가 아니었다.** 공유 부품(`SeriesChart`)은
 *   `band`·`fill`·`rules` 를 **이미 회색으로** 긋고 있었다 — 깨진 것은 **부르는 쪽**이
 *   기준값을 **상수 계열**로 넘긴 것이다(`values: vals.map(() => l.v)`). 계열은 색을
 *   받으므로 기준선이 자료인 척하게 된다. ⇒ **공유 부품만 보는 가드는 이 사고를 못 봤다.**
 *   그래서 이 가드는 **둘 다** 본다: 부품의 잉크와 **부르는 쪽의 관용구**.
 *
 * ── 무엇을 보나 (셋) ────────────────────────────────────────────────────────
 *  ① 공유 그림 부품(`src/ui/chart/**`)에서 **기준 표시에 붙는 색**이 회색 목록 안인가.
 *     닻: `fillColor` · `ruleInk` · `const ink =` · `ReferenceLine` · `ReferenceArea`.
 *  ② **상수 계열 관용구**가 화면에 있나 — `values: …map(() => 상수)`. 가로선을 계열로
 *     위장하는 그 수법이고, `scan/rv` 를 깬 바로 그 줄이다. (`=> null` 은 **자리 채우기**라
 *     뺀다 — 안 그린다.)
 *  ③ `SeriesChart` 의 `fill={{… token: '…'}}` 에 적힌 토큰이 회색 목록 안인가.
 *
 * ── 회색 목록은 **잰 값**이다 (2026-12-01, `:3664` 라이트) ───────────────────
 *   --color-border            #00000014      --color-text-primary     #000000
 *   --color-border-emphasized #d4d4d4        --color-text-disabled    #919191
 *   --color-text-secondary    #474747        --color-background-muted #f1f1f1
 * ★★★ **목록이 「회색인가」와 「있는가」를 **같이** 막는다.** 이 테마에는 없는 이름이
 *   있고(`--color-border-subtle` · `--color-background-wash` · `--color-background-secondary`),
 *   **없는 var 를 색으로 쓰면 조용히 `rgb(0,0,0)` 이 칠해진다.** 실측 2026-12-01:
 *   `scan/mr` 의 「어제」 빈 점이 `--color-background-wash` 라 **까맣게** 칠해져 있었다
 *   (`getComputedStyle(el).fill === 'rgb(0, 0, 0)'`). 이름만 보고 「회색이겠지」 하면
 *   검정을 통과시킨다 ⇒ **잰 적 있는 이름만** 목록에 든다.
 *
 * ── ⚠ 이 가드가 **못 보는 것** (적어 두는 편이 전능한 척보다 낫다) ───────────
 *  · **변수·템플릿·런타임 토큰으로 들어오는 색.** `stroke={ink}` 처럼 한 칸 건너오면
 *    이름이 이 파일에 안 적히므로 못 쫓는다. 상수 문자열만 본다.
 *  · **삼항·조건부 색.** `a ? 'var(--x)' : 'var(--y)'` 는 두 이름을 다 보긴 하지만,
 *    조건이 자료인지 기준인지는 **모른다.**
 *  · **「이 표시가 기준인가 자료인가」를 못 가른다.** 닻 낱말로 짐작할 뿐이다 —
 *    닻 밖에서 손으로 그린 SVG 기준선(`<line>`·`<rect>`)은 **안 걸린다.**
 *  · **화소를 안 본다.** 투명도·겹침으로 결과가 회색이 아니게 되는 것은 스크린샷만 잡는다.
 *  · 목록은 **그날 잰 값**이다 — 테마가 바뀌면 **다시 재야** 한다. 이름이 사라져도
 *    이 가드는 모른다(그래서 ③ 의 사고가 났다).
 *
 * ── ⛔ 이 가드가 **일부러 안 보는 것** ──────────────────────────────────────
 *  · **변화 칸의 색**(`ChgCell` · `toneInk` · `TONE_TEXT` · `--sr-good/--sr-bad`).
 *    `docs/OWNER_RULES.md` §2.1 이 2026-12-01 에 「변화 값은 **색을 입는다**」로
 *    뒤집었다 — 유리하면 초록·불리하면 빨강이고 **그것이 맞는 동작**이다. 여기서
 *    빨갛게 만들면 다음 사람이 §2.1 을 되돌린다. **자료 표시의 색은 규칙 밖이다.**
 *  · **캔들의 녹/적**([OWNER 2026-11-09] 「이건 예외」) — 자료다.
 *
 * ⚠ **주석은 안 본다** — `stripComments` 를 지난 코드만 센다. 이 리포는 규칙의 *설명*을
 *   규칙의 *위반*으로 읽은 검사기에 하루를 태운 적이 있다. 바로 이 머리말이 금지된 색
 *   이름을 여러 개 적고 있으므로, 주석을 세면 **이 파일이 저를 빨갛게 만든다.**
 */

const ASTRYX = path.resolve(import.meta.dirname, '../../web-astryx')
const CHART_KIT = path.join(ASTRYX, 'src/ui/chart')
const SCREENS = path.join(ASTRYX, 'app')

/** 잰 적 있는 중립 잉크만. 「있는가」와 「회색인가」를 같이 막는다(머리말). */
const GREY = [
  '--color-border',
  '--color-border-emphasized',
  '--color-text-secondary',
  '--color-text-primary',
  '--color-text-disabled',
  '--color-background-muted',
] as const

/** 기준 표시를 가리키는 닻 — 이 낱말이 선 줄의 색만 센다. */
const ANCHOR = /fillColor|ruleInk|const ink =|ReferenceLine|ReferenceArea/

type Hit = { rel: string; n: number; text: string }

function read(dir: string): { rel: string; code: string }[] {
  return walk(dir, ['.ts', '.tsx']).map((file) => ({
    rel: path.relative(ASTRYX, file).split(path.sep).join('/'),
    code: stripComments(fs.readFileSync(file, 'utf8')),
  }))
}

/** `var(--x)` 와 `token('--x')` 양쪽에서 토큰 이름을 긁는다. */
function tokensIn(text: string): string[] {
  return [...text.matchAll(/--color-[a-z0-9-]+/g)].map((m) => m[0] as string)
}

function scan(files: { rel: string; code: string }[], pick: (t: string) => boolean): Hit[] {
  const out: Hit[] = []
  for (const f of files) {
    f.code.split('\n').forEach((text, i) => {
      if (pick(text)) out.push({ rel: f.rel, n: i + 1, text: text.trim() })
    })
  }
  return out
}

const show = (hits: Hit[]): string =>
  hits.map((h) => `${h.rel}:${h.n}  ${h.text}`).join('\n')

describe('기준 표시는 회색이다 (OWNER_RULES §2.3)', () => {
  it('코퍼스가 비어 있지 않다 — 경로가 옮겨 가면 **가드가 죽는다**', () => {
    //   ★ 파일 수를 문턱으로 세지 않는다(줄면 조용히 낡는다). 있어야 할 이름을 집는다.
    const rels = read(CHART_KIT).map((f) => f.rel)
    expect(rels).toContain('src/ui/chart/SeriesChart.tsx')
    expect(rels).toContain('src/ui/chart/bandSeries.ts')
    expect(read(SCREENS).length).toBeGreaterThan(50)
  })

  it('① 공유 그림 부품의 기준 표시 잉크가 **회색 목록 안**이다', () => {
    const bad = scan(read(CHART_KIT), (text) => {
      if (!ANCHOR.test(text)) return false
      return tokensIn(text).some((t) => !GREY.includes(t as (typeof GREY)[number]))
    })
    expect(show(bad)).toBe('')
  })

  it('② 화면이 기준값을 **상수 계열**로 넘기지 않는다 (`scan/rv` 를 깬 관용구)', () => {
    //   `values: xs.map(() => …)` — 인자 없는 화살표라 **모든 날이 같은 값**이다 = 가로선.
    //   `=> null` 은 자리 채우기라 뺀다(그 칸은 안 그려진다).
    const bad = scan([...read(SCREENS), ...read(CHART_KIT)], (text) => {
      const m = /values:\s*[^,]*?\.map\(\(\)\s*=>\s*([^)]*)\)/.exec(text)
      return m != null && m[1]?.trim() !== 'null'
    })
    expect(show(bad)).toBe('')
  })

  it('③ `fill={{… token }}` 에 적힌 토큰이 **회색 목록 안**이다', () => {
    const bad = scan([...read(SCREENS), ...read(CHART_KIT)], (text) => {
      const m = /token:\s*'(--color-[a-z0-9-]+)'/.exec(text)
      return m != null && !GREY.includes(m[1] as (typeof GREY)[number])
    })
    expect(show(bad)).toBe('')
  })
})
