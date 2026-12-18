// @vitest-environment jsdom
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { FactorGrid } from '../app/(shell)/home/now/FactorGrid'
import { GlobalYields } from '../app/(shell)/home/now/GlobalYields'

/**
 * 홈 두 판의 **줄과 칸** — 2026-11-12.
 *
 * ★★★ **이 가드가 무엇을 보는지 먼저 적는다.** 「줄 선이 열 전체를 지나나」는 **계산된
 * 스타일**의 질문인데 `renderToStaticMarkup` 은 글자만 준다(배치 엔진이 없다). 둘 중
 * 하나만 보면 둘 다 못 잡는다:
 *   · DOM 만 보면 — 클래스가 붙었는지는 알아도 그 클래스가 **무엇을 하는지** 모른다
 *   · CSS 만 보면 — 규칙은 알아도 화면이 그 클래스를 **쓰는지** 모른다
 * ⇒ **둘을 잇는다.** ① 본문 줄의 **모든 칸**이 `th`/`td` 로 `tbody` 안에 있고 표가
 *   수식 클래스를 든다(DOM) ② 그 수식 클래스가 `th` 와 `td` **둘 다**에 선을 긋고
 *   마지막 줄에서만 끈다(CSS). 둘이 다 참이면 「열 전체를 지난다」가 참이다.
 *
 * ⚠ 앞 결함이 정확히 그 틈에 있었다 — `td` 에만 선을 긋는 규칙과 `td` 만 끄는 규칙이
 *   있었고, 줄머리는 `th` 라 **아무도 안 보는 칸**이었다(`HOME_NOW_TABLE_DIAG.md` §②).
 */

const CSS = fs.readFileSync(path.join(import.meta.dirname, '..', 'app', 'globals.css'), 'utf8')

/** `<tbody>…</tbody>` 조각들. 정규식으로 긁되 **여는 태그 속성까지** 함께 본다. */
function bodies(html: string): string[] {
  return [...html.matchAll(/<tbody[\s\S]*?<\/tbody>/g)].map((m) => m[0])
}

/** 한 `<tr>` 안의 최상위 칸 수 — `th` 와 `td` 를 **같이** 센다(그게 이 가드의 핵이다). */
function cellsOf(tr: string): number {
  return [...tr.matchAll(/<t[hd][\s>]/g)].length
}

function rowsOf(body: string): string[] {
  return [...body.matchAll(/<tr[\s\S]*?<\/tr>/g)].map((m) => m[0])
}

const YIELDS = {
  tenors: ['2Y', '5Y', '10Y', '30Y'],
  deltaHead: '10Y bp',
  asof: '2026-11-11',
  source: 'macro_bbg.json · curves',
  rows: [
    {
      id: 'kr',
      label: '한국',
      flagCc: 'KR',
      flag: '',
      home: true,
      asof: '2026-11-11',
      behind: 0,
      cells: [
        { tenor: '2Y', level: 3.725 },
        { tenor: '5Y', level: 3.812 },
        { tenor: '10Y', level: 3.95 },
        { tenor: '30Y', level: 4.017 },
      ],
      d10: 10.0,
      pct10: 2.6,
    },
    {
      id: 'gb',
      label: '영국',
      flagCc: 'GB',
      flag: '',
      home: false,
      asof: '2026-11-09',
      behind: 2,
      cells: [
        { tenor: '2Y', level: 4.557 },
        { tenor: '5Y', level: 4.753 },
        { tenor: '10Y', level: 5.127 },
        { tenor: '30Y', level: 5.608 },
      ],
      d10: -1.5,
      pct10: -0.29,
    },
  ],
}

const CELL = (bp: number | null) => ({ bp, z: 0, n: 500 })
const BOARD = {
  asof: '2026-11-11',
  funding: 'CD 91일',
  rows: [
    { id: 'short', label: 'Short', tenor: '3Y', carry: CELL(9), roll: CELL(0.1), mom: { '3M': CELL(4.9) } },
    { id: 'mid', label: 'Mid', tenor: '5Y', carry: CELL(11), roll: CELL(1), mom: { '3M': CELL(20.5) } },
    { id: 'long', label: 'Long', tenor: '10Y', carry: CELL(14.5), roll: CELL(0.7), mom: { '3M': CELL(35) } },
  ],
}

describe('Global Yields — 줄 선이 **열 전체**를 지난다', () => {
  const html = renderToStaticMarkup(createElement(GlobalYields, { data: YIELDS as never }))

  it('표가 수식 클래스를 든다 — 안 들면 전역 규칙이 첫 칸에서 선을 끊는다', () => {
    expect(html).toContain('sr-table-lined')
  })

  it('본문 줄마다 칸이 **일곱**이다 — 나라 + 테너 넷 + bp + %', () => {
    const body = bodies(html)[0] as string
    const rows = rowsOf(body)
    expect(rows).toHaveLength(2)
    for (const tr of rows) expect(cellsOf(tr)).toBe(7)
  })

  it('CSS 가 `th` 와 `td` **둘 다**에 선을 긋는다', () => {
    /* 글자 하나를 집는 게 아니라 **그 규칙의 선택자**를 집는다. `td` 만 적힌 규칙으로
       돌아가면 이 단언이 빨개진다 — 그게 앞 결함의 모양이다. */
    expect(CSS).toMatch(/\.sr-table-lined tbody th,\s*\n?\s*\.sr-table-lined tbody td \{[^}]*border-bottom:/)
  })

  it('마지막 줄 아래에는 선을 **안 긋는다** — 패널 테두리와 겹친다', () => {
    expect(CSS).toMatch(/\.sr-table-lined tbody tr:last-child th,\s*\n?\s*\.sr-table-lined tbody tr:last-child td \{[^}]*transparent/)
  })

  it('좁은 패널에서 선을 끄는 전역 규칙을 **되돌린다**', () => {
    /* 홈의 이 패널은 폭 700px 미만 · 열 일곱이 아니라 전역 규칙의 과녁 안에 든다. */
    expect(CSS).toMatch(/@container \(max-width: 700px\)[\s\S]*?\.sr-table-lined:not\([\s\S]*?border-bottom-color: var\(--color-hairline\)/)
  })

  it('국기를 안 세운다 · 머리와 이름이 **파랗지 않다**', () => {
    expect(html).not.toContain('<svg')
    expect(html).not.toContain('--color-accent')
  })

  it('뒤진 줄에만 기준일이 서고 **수가 흐리다**', () => {
    expect(html).toContain('11-09')
    expect(html).not.toContain('>11-11<')
    expect(html).toContain('--color-fg-muted')
  })

  it('10Y % 열이 선다', () => {
    expect(html).toContain('10Y %')
  })
})

describe('FI Factor Heatmap — 격자', () => {
  const html = renderToStaticMarkup(
    createElement(FactorGrid, { board: BOARD as never, mom: '3M' }),
  )

  it('표가 아니라 **격자**다 — 칸이 틈으로 갈리므로 줄 선 규칙이 안 걸린다', () => {
    expect(html).not.toContain('<table')
    expect(html).toContain('role="table"')
    expect(html).toContain('display:grid')
  })

  it('이름 한 열 + 값 셋이 **똑같이** 나눈다', () => {
    expect(html).toContain('90px repeat(3, minmax(0, 1fr))')
  })

  it('줄마다 값 칸이 **셋**이고 줄 이름이 두 줄이다', () => {
    expect([...html.matchAll(/role="cell"/g)]).toHaveLength(9)
    expect([...html.matchAll(/role="rowheader"/g)]).toHaveLength(3)
    expect(html).toContain('KTB 3Y')
    expect(html).toContain('KTB 10Y')
  })

  it('머리가 **파랗지 않다** · 몸통에 토글도 범례도 없다', () => {
    expect(html).not.toContain('--color-accent')
    expect(html).not.toContain('role="tablist"')
    expect(html).not.toContain('농도 =')
  })
})
