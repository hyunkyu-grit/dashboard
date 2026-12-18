import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ROOT, globalsCss, sources, stripComments } from '../guards/_source'

/**
 * 패널 격자 가드 — **격자가 서 있는 네 자리를 한 벌로 본다.**
 *
 *   ① `globals.css` 토큰     — 3열 경계가 열 하한과 틈에서 «식으로» 나온 수인가
 *   ② `globals.css` 기본 규칙 — 격자 자식의 기본이 전폭인가(안 그러면 격자를 깐 날 화면이 깨진다)
 *   ③ `PanelGrid`·`Panel`    — 토큰과 경계를 실제로 **쓰는가**(안 쓰면 토큰이 낡아도 아무도 모른다)
 *   ④ 화면                   — 계보(`fold`)가 맨 아래인가 · 손으로 짠 두 칸 격자가 남았나
 *
 * 왜 `guards/` 가 아니라 여기 있나: `guards/**` 는 다른 세션의 소유라 손대지 않는다.
 * `vitest.config.ts` 가 `components/**\/*.test.ts` 를 센다(계열색 관문이 같은 자리에 있다).
 *
 * ★ 수로 문턱을 두지 않는다(`guards/_source.ts` 머리). 「격자를 쓰는 화면이 N개 넘음」은 파일이
 *   줄면 조용히 낡는다. 대신 **틀을 증명한 두 화면**을 이름으로 집는다.
 */

/** `name: 12px` 꼴에서 수를 읽는다. 없으면 `null` — 0 이 아니다. */
function px(css: string, name: string): number | null {
  const m = new RegExp(`${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:\\s*(\\d+(?:\\.\\d+)?)px`).exec(
    css,
  )
  return m ? Number(m[1]) : null
}

/** `<Panel …>` 여는 태그 하나를 통째로 집는다 — 속성이 여러 줄이고 `{}` 안에 `>` 가 있을 수 있다. */
function openTag(code: string, start: number): string {
  let depth = 0
  let q: string | null = null
  for (let i = start; i < code.length; i++) {
    const c = code[i] as string
    const p = code[i - 1]
    if (q) {
      if (c === q && p !== '\\') q = null
      continue
    }
    if (c === '"' || c === "'" || c === '`') {
      q = c
      continue
    }
    if (c === '{') depth++
    else if (c === '}') depth--
    else if (c === '>' && depth === 0 && p !== '=') return code.slice(start, i + 1)
  }
  return code.slice(start)
}

/** `<Panel` 이지 `<PanelGrid` 가 아니다. */
const PANEL_OPEN = /<Panel(?![A-Za-z])/g

const inShell = (rel: string) => rel.startsWith('app/(shell)/') && !/\.test\.tsx?$/.test(rel)

describe('패널 격자 — 토큰', () => {
  const css = globalsCss()

  it('3열 경계는 열 하한과 틈에서 나온 수다 (--container-cols3 = 3×--grid-col-min + 2×--spacing-3)', () => {
    const min = px(css, '--grid-col-min')
    const gap = px(css, '--spacing-3')
    const cols3 = px(css, '--container-cols3')
    expect(min, '--grid-col-min 이 globals.css 에 없다').not.toBeNull()
    expect(gap, '--spacing-3 이 globals.css 에 없다').not.toBeNull()
    expect(cols3, '--container-cols3 이 globals.css 에 없다').not.toBeNull()
    expect(
      cols3,
      `--container-cols3 ${cols3} ≠ 3×${min} + 2×${gap} = ${3 * (min as number) + 2 * (gap as number)}. ` +
        '한쪽만 고쳤다 — 3열 경계와 2칸 패널의 경계가 갈린다.',
    ).toBe(3 * (min as number) + 2 * (gap as number))
  })

  it('격자 자식의 기본은 전폭이고, 그 규칙은 유틸 아래 층(components)에 있다', () => {
    const m = /@layer components\s*\{[\s\S]*?\.sr-grid\s*>\s*:where\(\*\)\s*\{([^}]*)\}/.exec(css)
    expect(m, '`@layer components { .sr-grid > :where(*) { … } }` 가 globals.css 에 없다').not.toBeNull()
    expect(m?.[1] ?? '', '기본값이 `grid-column: 1 / -1` 이 아니다').toMatch(
      /grid-column:\s*1\s*\/\s*-1/,
    )
  })
})

describe('패널 격자 — 부품이 토큰을 쓴다', () => {
  const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8')

  it('PanelGrid 가 열 하한 토큰과 auto-fit 과 sr-grid 를 쓴다', () => {
    /* ★ 주석을 걷고 본다. 첫 판은 `toContain('var(--grid-col-min)')` 였는데 머리 주석이 같은 글자를
     * 들고 있어서 **날 수(`minmax(400px,1fr)`)를 심어도 초록**이었다(심은 결함 9 중 1 이 안 울렸다).
     * 설명을 사용으로 세는 병 — 그래서 «쓰일 때의 모양»(유틸 글자 그대로)만 집는다. */
    const src = stripComments(read('components/PanelGrid.tsx'))
    expect(src, '열 하한은 토큰(var(--grid-col-min))에서 — 날 수를 적으면 1152/1440 의 열 수가 식과 갈린다').toMatch(
      /grid-cols-\[repeat\(auto-fit,minmax\(var\(--grid-col-min\),1fr\)\)\]/,
    )
    /* 따옴표도 역따옴표도 받는다. `rows` 모드가 생기면서 className 이 템플릿 문자열이 됐는데,
       앞 판은 `"` 만 집어서 **멀쩡한 코드에 빨개졌다**. 가드가 집어야 하는 것은 따옴표가
       아니라 `sr-grid` 가 거기 서 있다는 사실이다 — 집는 것을 틀리면 다음 사람이 가드를
       맞추려고 코드를 되돌린다. */
    expect(src).toMatch(/className=\{?[`"][^`"]*\bsr-grid\b/)
    expect(src, 'dense 는 답 위에 근거를 세운다').not.toMatch(/grid-flow-(row-)?dense|auto-flow:\s*[^;]*dense/)
  })

  it('Panel 의 span 2 는 3열 경계(@cols3)에서만 2칸이고, full 은 남의 격자를 안 건드린다', () => {
    const src = read('components/Panel.tsx')
    expect(src).toMatch(/2:\s*'col-span-full @cols3:col-span-2'/)
    /* `full` 이 클래스를 달면 PanelGrid 밖의 격자(오늘 탭 `grid-cols-3`)에서 패널이 세로로 쌓인다. */
    expect(src, 'span full 은 클래스를 더하지 않는다 — 격자 밖으로 샌다').toMatch(/full:\s*''/)
    expect(src).toMatch(/1:\s*'col-auto'/)
  })
})

/* ── 뷰포트 틀 (2026-11-03) ──────────────────────────────────────────────────
 *
 * [OWNER] 「정말 대부분의 경우에는 **창 자체가 스크롤 되는 경우는 없었음**」.
 * 실측: 39화면 중 **29화면이 창을 굴렸다**(1440×1000). 코이핀 `gyld`·`sprd`·`corp`·`myd`
 * 넷 다 `document.body.scrollHeight = 0` · 창 스크롤 가능량 `0`.
 *
 * 이 네 가드는 그 틀이 **서 있는 네 자리**를 집는다. 넷 다 «글자 하나»만 지우면 조용히
 * 문서로 되돌아가는 자리다 — 그래서 수가 아니라 **그 글자**를 센다.
 *
 * ★ 심은 결함으로 먼저 빨개지는 것을 봤다(초록은 아무것도 증명하지 않는다). 심은 것 다섯:
 *     ① `Shell` 의 `h-dvh` → `min-h-screen`          → 「창이 굴러갈 자리」에서 빨강
 *     ② `main` 의 `overflow-y-auto` 제거             → 같은 가드에서 빨강
 *     ③ `main` 의 `min-h-0` 제거                     → 같은 가드에서 빨강
 *     ④ `PanelGrid` 의 `items-start` 복귀            → 「한 줄은 같은 높이」에서 빨강
 *     ⑤ `Panel` 몸통의 `ScrollPort` → 평범한 `div`   → 「몸통이 구른다」에서 빨강
 *   다섯 다 울었다. 울지 않는 가드를 남기면 다음 사람이 그걸 「통과」로 읽는다.
 */
describe('뷰포트 틀 — 창은 안 구르고 패널 «안»이 구른다', () => {
  const read = (rel: string) => stripComments(fs.readFileSync(path.join(ROOT, rel), 'utf8'))

  it('셸이 뷰포트다 — 바깥이 `h-dvh overflow-hidden` 이고 `main` 이 구르는 자리다', () => {
    const src = read('components/Shell.tsx')
    expect(src, '바깥이 `h-dvh overflow-hidden` 이 아니다 — 창이 굴러갈 자리가 생긴다').toMatch(
      /className="flex h-dvh overflow-hidden"/,
    )
    const main = /<main className="([^"]*)"/.exec(src)?.[1] ?? ''
    expect(main, '`<main>` 을 못 찾았다 — 세는 쪽이 깨졌다').not.toBe('')
    for (const need of ['min-h-0', 'flex-1', 'overflow-y-auto']) {
      expect(main, `<main> 에 \`${need}\` 가 없다. 셋이 한 벌이다: ` +
        '`min-h-0` 이 없으면 내용만큼 자라 `h-dvh` 를 뚫고, `overflow-y-auto` 가 없으면 ' +
        '넘친 것이 갈 데가 없다').toContain(need)
    }
    /* ★ 이 줄은 **심은 결함이 안 울어서** 생겼다. 앞 판은 `<main>` 만 봤는데, `h-dvh` 를
     * 뚫는 자리는 `<main>` 말고 그 **위의 세로 칸**(`flex-1 flex-col`)에도 있다 — 거기서
     * `min-h-0` 을 지우자 창이 다시 굴렀는데 가드는 초록이었다. 「범위가 좁은 가드는 고친
     * 자리만 지킨다」의 교과서 사례다. ⇒ 이름 하나를 집지 말고 **그 모양 전부**를 센다. */
    const cols = [...src.matchAll(/className="([^"]*)"/g)]
      .map((m) => m[1] as string)
      .filter((c) => c.includes('flex-1') && c.includes('flex-col'))
    expect(cols.length, '`flex-1 flex-col` 세로 칸을 하나도 못 찾았다 — 세는 쪽이 깨졌다').toBeGreaterThan(0)
    for (const c of cols) {
      expect(
        c,
        `세로 칸 \`${c}\` 에 \`min-h-0\` 이 없다. flex 자식의 기본 최소높이는 «내용»이라 ` +
          '이 칸이 바깥의 `h-dvh` 를 뚫고 자란다 — 그러면 창이 다시 구른다.',
      ).toContain('min-h-0')
    }
    /* 창이 안 구르므로 `sticky` 는 할 일이 없다. 남겨 두면 「이 화면은 창이 구른다」는
       거짓 단서가 된다 — 다음 사람이 그걸 보고 바깥 `overflow-hidden` 을 지운다. */
    expect(src, '창이 안 구르는데 `sticky` 가 남아 있다 — 거짓 단서다').not.toMatch(/\bsticky\b/)
  })

  it('한 줄의 패널은 같은 높이다 — `items-start` 가 격자에 없다', () => {
    const src = read('components/PanelGrid.tsx')
    const grid = /<div\b[\s\S]*?className={?`?[^`"]*sr-grid[\s\S]*?>/.exec(src)?.[0] ?? ''
    expect(grid, '`sr-grid` 를 단 요소를 못 찾았다 — 세는 쪽이 깨졌다').not.toBe('')
    expect(
      grid,
      '격자에 `items-start` 가 있다. 그러면 키 작은 패널 아래가 **바닥색으로** 빈다 — ' +
        '실측 2026-11-03 최악 443px(`news/sentiment`). 격자 기본값 `stretch` 로 둬라.',
    ).not.toMatch(/\bitems-start\b/)
    /* 높이를 나누려면 칸이 «내용»을 최소값으로 쓰면 안 된다. */
    expect(src, '`rows` 모드가 줄 바닥을 토큰에서 안 받는다 — 날 수를 쓰면 램프가 거짓이 된다').toMatch(
      /minmax\(var\(--panel-row-min\), 1fr\)/,
    )
    expect(src, '`rows` 모드에 `h-full` 이 없다 — 나눌 높이가 없으면 `1fr` 이 내용 높이가 된다').toMatch(
      /h-full/,
    )
  })

  it('패널 몸통이 구른다 — `Panel` 이 `ScrollPort` 를 쓰고 상자가 줄어들 수 있다', () => {
    const src = read('components/Panel.tsx')
    expect(src, '`Panel` 이 `ScrollPort` 를 안 쓴다 — 몸통이 안 구르면 패널이 자라고 창이 굴러간다').toMatch(
      /<ScrollPort\b/,
    )
    expect(
      src,
      '패널 상자에 `min-h-0` 이 없다. 격자 칸보다 내용이 길 때 상자가 **줄어들 수 있어야** ' +
        '몸통이 구른다 — 없으면 기본 최소높이가 «내용»이라 패널이 칸을 뚫는다.',
    ).toMatch(/rounded-panel flex min-h-0/)
  })

  it('구르는 자리는 하나다 — `ScrollRows` 가 제 몸통을 따로 들고 있지 않다', () => {
    const src = read('components/PanelGrid.tsx')
    const fn = /export function ScrollRows[\s\S]*$/.exec(src)?.[0] ?? ''
    expect(fn, '`ScrollRows` 를 못 찾았다 — 세는 쪽이 깨졌다').not.toBe('')
    expect(
      fn,
      '`ScrollRows` 가 제 `overflow`·`maxHeight` 를 들고 있다. 같은 일(넘치는 것을 안에서 ' +
        '굴리기)을 하는 자리가 둘이면 규약이 갈린다 — 실제로 `tabindex` 가 둘 다에서 빠져 ' +
        '있었다. 몸통은 `components/ScrollPort.tsx` 하나다.',
    ).not.toMatch(/overflow|maxHeight/)
    expect(fn).toMatch(/<ScrollPort\b/)
  })

  it('구르는 상자는 키보드로도 굴러간다 — 넘칠 때 `tabIndex` 가 붙는다', () => {
    const src = read('components/ScrollPort.tsx')
    expect(src, '`tabIndex` 가 없다 — 크롬은 `tabindex` 없는 스크롤 div 에 포커스를 안 준다').toMatch(
      /tabIndex=\{scrollable \? 0 : undefined\}/,
    )
    expect(
      src,
      '넘치는지 **재지** 않고 붙인다. 늘 붙이면 구르지도 않는 탭 정지가 패널마다 생기고, ' +
        '그러면 다음 사람이 시끄럽다고 규약을 끈다.',
    ).toMatch(/scrollHeight - \w+\.clientHeight > 1/)
  })
})

describe('패널 격자 — 화면', () => {
  const srcs = sources(['.tsx']).filter((s) => inShell(s.rel))

  it('잴 화면이 있다 — 틀을 증명한 두 화면이 격자를 쓴다', () => {
    /*  ⚠ `curve/curve` 가 빠졌다(2026-11-04) — 명세가 그 화면을 **한 패널**로 바꿨다
        (「커브 (no list) — One panel, flex: 1」). 격자를 안 쓰는 화면을 증명으로 들면
        가드가 늘 빨갛고, 그러면 다음 사람이 가드를 끈다. 틀을 증명하는 화면으로 바꾼다. */
    const must = ['app/(shell)/flow/recap/page.tsx', 'app/(shell)/macro/global/page.tsx']
    for (const rel of must) {
      const s = srcs.find((x) => x.rel === rel)
      expect(s, `${rel} 이 코퍼스에 없다`).toBeDefined()
      /* 파일 본문을 실패 문장에 싣지 않는다 — `toMatch` 는 받은 문자열 전체를 찍는다. */
      expect(/<PanelGrid\b/.test(s?.code ?? ''), `${rel} 이 PanelGrid 를 안 쓴다`).toBe(true)
    }
  })

  it('계보(fold)는 맨 아래다 — fold 패널 뒤에 내용 패널이 서지 않는다', () => {
    const hits: string[] = []
    for (const s of srcs) {
      let seenFold: number | null = null
      for (const m of s.code.matchAll(PANEL_OPEN)) {
        const tag = openTag(s.code, m.index)
        const line = s.code.slice(0, m.index).split('\n').length
        const fold = /\bfold\b/.test(tag)
        if (fold) {
          if (seenFold == null) seenFold = line
        } else if (seenFold != null) {
          hits.push(`${s.rel}:${line} — 내용 패널이 ${seenFold}번째 줄의 fold 패널 뒤에 선다`)
        }
      }
    }
    expect(
      hits,
      `계보 뒤에 내용이 ${hits.length}곳. 접은 패널(출처·원장·못 그리는 것)은 LineageRow 에 모아 맨 아래로:\n` +
        hits.join('\n'),
    ).toEqual([])
  })

  it('손으로 짠 두 칸 격자(grid grid-cols-N)로 Panel 을 감싸지 않는다 — PanelGrid + span 으로', () => {
    const hits: string[] = []
    const HAND = /className="grid grid-cols-\d+ gap-[\d.]+"\s*>\s*<Panel(?![A-Za-z])/g
    for (const s of srcs) {
      for (const m of s.code.matchAll(HAND)) {
        const line = s.code.slice(0, m.index).split('\n').length
        hits.push(`${s.rel}:${line}`)
      }
    }
    expect(hits, `손으로 짠 격자 ${hits.length}곳:\n${hits.join('\n')}`).toEqual([])
  })

  it('이 가드가 셀 대상이 실제로 있다 — 0 으로 통과하지 않는다', () => {
    const n = srcs.reduce((acc, s) => acc + [...s.code.matchAll(PANEL_OPEN)].length, 0)
    expect(n, 'Panel 호출을 하나도 못 찾았다 — 세는 쪽이 깨졌다').toBeGreaterThan(20)
  })
})
