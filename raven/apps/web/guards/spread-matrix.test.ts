import { describe, expect, it } from 'vitest'
import { lines, sources } from './_source'

/**
 * `curve/curve` 의 **스프레드 세 칸 틀과 행렬**이 코이핀 `sprd` 를 복제한 자리를 못박는다.
 *
 * ── 왜 생겼나 ────────────────────────────────────────────────────────────────
 * [OWNER 2026-11-04] 우리 행렬을 붙여 놓고 「**이런 부분들 코이핀이랑 너무 다르잖아 …
 * 구성 자체를 흔들어도 된다고 내가 몇 번을 말해**」. 앞 레인이 「세 칸 틀을 안 옮겼다」를
 * 못 한 것으로 남겼고, 그 사이 **시험은 전부 초록이었다** — `curve-koyfin` 은 `CURV` 쪽
 * 그림만 보고 `SPRD` 쪽은 **덤프에 묶음 넷이 있나**까지만 봤기 때문이다.
 *
 * ── 이 가드가 재는 것과 못 재는 것 ────────────────────────────────────────────
 *   잰다 — 틀의 **순서**(왼쪽 목록 · 오른쪽 위 그림 · 오른쪽 아래 행렬)
 *          행렬에서 걷은 칸 셋(범례 · 값 아닌 열 · 두 번째 줄 이름)
 *          단위 꼬리가 **첫 행에만** 걸려 있나
 *          음수 표기 — 이 화면(`bpMinus`)과 **리포 정본(`signed`)이 같은 빼기표**다
 *          [대체 2026-11-06, job5 — 전에는 이 화면만 빼기표였고 정본은 괄호였다]
 *          `spreads.css` 가 토큰만 쓰나(날 hex·날 px 0)
 *   못 잰다 — 「같아 보이나」. 틴트의 농도·꼬리의 높이는 그려 봐야 알고 그건 짝 그림 몫이다.
 *            여기서는 **되돌아갔나**까지만 본다.
 */

const DIR = 'app/(shell)/curve/curve'

function src(rel: string): string {
  const f = sources(['.ts', '.tsx', '.css']).find((s) => s.rel === rel)
  expect(f, `${rel} 를 못 찾음 — 파일이 옮겨졌으면 이 가드가 **조용히 빈다**`).toBeTruthy()
  return (f as { code: string }).code
}

describe('SPRD — 세 칸 틀', () => {
  it('왼쪽 목록 · 오른쪽 위 그림 · 오른쪽 아래 행렬 **그 순서**다', () => {
    const code = src(`${DIR}/Spreads.tsx`)
    /* ★ 뒤에 무엇이 오는지까지 본다. `<SplitFrame` 만 집으면 `<SplitFrameOops` 도
       통과한다 — 심은 결함이 초록으로 지나갔고 플랜트가 그걸 잡았다(2026-11-04). */
    expect(code, '세 칸 틀을 안 쓴다 — 패널을 세로로 쌓으면 저쪽과 다른 화면이다').toMatch(
      /<SplitFrame[\s/>]/,
    )
    const r = code.indexOf('right={')
    expect(r, 'SplitFrame 의 오른쪽 칸이 없다').toBeGreaterThan(-1)
    const fig = code.indexOf('<TimeSeries', r)
    const mx = code.indexOf('<Matrix', r)
    expect(fig, '오른쪽 칸에 그림이 없다').toBeGreaterThan(-1)
    expect(mx, '오른쪽 칸에 행렬이 없다').toBeGreaterThan(-1)
    /* 순서가 뜻이다 — 저쪽은 **그림이 위**이고 행렬이 그 아래다(`082709`·`082621`·`082644`). */
    expect(fig, '행렬이 그림 위에 섰다').toBeLessThan(mx)
  })

  it('종류 고르개가 행렬 위의 칩이 아니라 **목록의 묶음 머리줄**이다', () => {
    const code = src(`${DIR}/Spreads.tsx`)
    expect(code, '묶음 머리줄이 없다').toMatch(/data-group/)
    expect(code, '묶음마다 접힌다 — 저쪽 목록의 `[-]`').toMatch(/aria-expanded/)
    const mx = src(`${DIR}/Matrix.tsx`)
    expect(mx, '행렬이 제 안에서 종류를 고른다 — 고르개는 목록 쪽이다').not.toMatch(
      /aria-pressed/,
    )
  })
})

describe('SPRD — 행렬', () => {
  const mx = () => src(`${DIR}/Matrix.tsx`)

  it('줄 이름이 **한 덩이**다 — 두 이름을 한 칸에 붙이지 않는다', () => {
    /* 오너가 집은 첫 자리: 우리는 `3s10s` 와 `10Y vs 3Y` 가 붙어 있었고 저쪽은 `30Y vs 10Y`
       하나다. 줄머리 칸의 내용이 **식 하나**인지를 본다 — 두 번째 이름을 붙이려면 반드시
       `<span>` 이나 두 번째 `{}` 가 들어온다. */
    const m = /<th scope="row">([\s\S]*?)<\/th>/.exec(mx())
    expect(m, '줄머리 칸(`<th scope="row">`)을 못 찾음').toBeTruthy()
    const body = (m?.[1] ?? '').trim()
    expect(body, `줄머리 칸에 이름이 둘 이상 들어 있다: ${body}`).toMatch(
      /^\{[A-Za-z0-9_.?]+\}$/,
    )
  })

  it('단위 꼬리는 **첫 행에만** 선다', () => {
    /* 저쪽 실측(`082709`): `36.0bp` 가 첫 행에 한 번 서고 아래 여덟 행은 수만 있다.
       조건을 떼면 56칸 전부에 `bp` 가 붙어 수를 못 읽는다. */
    expect(mx(), '꼬리에 행 조건이 없다 — 모든 칸에 단위가 붙는다').toMatch(
      /i === 0 &&\s*<span className="sr-mx-u">/,
    )
  })

  it('행렬에 **값 아닌 열**이 없다 — 「1년 자리」 막대는 목록 쪽이다', () => {
    expect(mx(), '행렬에 막대 열이 돌아왔다').not.toMatch(/<PctBar/)
    expect(src(`${DIR}/Spreads.tsx`), '막대가 목록에서도 사라졌다').toMatch(/<PctBar/)
  })

  it('농도 범례를 안 단다 — 저쪽 행렬 둘 어디에도 색 눈금이 없다', () => {
    for (const rel of [`${DIR}/Matrix.tsx`, `${DIR}/Spreads.tsx`])
      expect(src(rel), `${rel} 에 범례가 돌아왔다`).not.toMatch(/RampKey/)
  })

  it('못 잰 칸은 `-` 이고 **틴트를 안 입는다** — 0 과 섞이지 않는다', () => {
    const code = mx()
    expect(code, '못 잰 칸 표시가 `MISSING` 이 아니다').toMatch(/\bMISSING\b/)
    /* 값이 `null` 인 칸에 램프 색을 넣으면 「작은 값」으로 읽힌다. 바탕은 CSS 의
       `[data-hole]` 이 주고 인라인 색은 **안 준다**. */
    expect(code, '못 잰 칸에도 인라인 틴트가 깔린다').toMatch(
      /hole \? undefined : \{ background: shade\(/,
    )
  })
})

describe('SPRD — 음수 표기', () => {
  it('이 화면은 **빼기표**다', async () => {
    const { bpMinus } = await import('../app/(shell)/curve/curve/Matrix')
    expect(bpMinus(-10.4), '괄호가 돌아왔다').toBe('-10.4')
    expect(bpMinus(10.4)).toBe('10.4')
    /* 반올림해서 0 이 되면 음수가 아니다 — `-0.0` 은 수가 아니다. */
    expect(bpMinus(-0.04), '반올림 0 에 부호가 붙었다').toBe('0.0')
    /* 「0」과 「아직 못 잰다」를 섞지 않는다. */
    expect(bpMinus(null)).toBe('-')
    expect(bpMinus(0)).toBe('0.0')
  })

  it('데스크 전체가 지금은 **같은 글자**다 [대체 2026-11-06, job5]', async () => {
    /* ★ 이 단언은 원래 반대였다 — 「행렬 하나를 고치려고 accounting() 을 열면 주간
       리포트 관례를 쓰는 화면 전부가 조용히 바뀐다」(오너 2026-11-02 결정)를 지켰다.
       [OWNER 2026-11-05] 가 「어디서나 마이너스」로 일반화하며 그 분기 자체가
       없어졌다 — `signed()`(옛 `accounting`) 와 `bp()` 도 이제 `bpMinus` 와
       **같은 글자**를 낸다. 이 시험은 이제 그 일치를 지킨다(둘이 다시 갈리면 빨개진다). */
    const { signed, bp } = await import('../lib/format')
    expect(signed(-1234), 'signed 가 괄호로 되돌아갔다').toBe('-1,234')
    expect(bp(-12.5), 'bp 수준 표기가 괄호로 되돌아갔다').toBe('-12.5')
  })

  it('같은 수를 한 화면에서 **두 모양으로** 찍지 않는다', () => {
    /* 왼쪽 목록의 `국고채` 열과 행렬의 `국고채` 열은 **같은 칸**이다. 한쪽만 바꾸면
       같은 26.3 이 `signed()` 와 `bpMinus` 로 **두 번 셈해** 나란히 선다 — 지금은
       글자가 같아도 셈이 두 벌이면 반올림 경계에서 갈릴 수 있다. */
    const bad: string[] = []
    for (const { n, text } of lines({
      file: '',
      rel: `${DIR}/Spreads.tsx`,
      raw: '',
      code: src(`${DIR}/Spreads.tsx`),
    }))
      if (/\b(bp|signed|level)\([^)]*\.now/.test(text))
        bad.push(`${DIR}/Spreads.tsx:${n} — 수준 칸은 \`bpMinus\` 하나다: ${text.trim()}`)
    expect(bad, bad.join('\n')).toEqual([])
  })
})

describe('SPRD — 행렬의 자', () => {
  const css = () => src(`${DIR}/spreads.css`)

  it('치수·색이 **토큰에서만** 온다 — 날 hex·날 px 0', () => {
    const bad: string[] = []
    for (const { n, text } of lines({ file: '', rel: 'spreads.css', raw: '', code: css() })) {
      if (/#[0-9a-fA-F]{3,8}\b/.test(text)) bad.push(`spreads.css:${n} — 날 hex: ${text.trim()}`)
      if (/:\s*-?\d*\.?\d+px/.test(text)) bad.push(`spreads.css:${n} — 날 치수: ${text.trim()}`)
    }
    expect(bad, bad.join('\n')).toEqual([])
  })

  it('수는 **가운데**, 칸 사이에 **세로선**이 선다', () => {
    const code = css()
    expect(code, '수가 가운데가 아니다 — 저쪽 행렬은 가운데맞춤이다').toMatch(
      /text-align:\s*center/,
    )
    expect(code, '세로 칸선이 없다 — 저쪽은 값 칸 사이에도 긋는다').toMatch(
      /border-left:\s*var\(--mark-hair\)/,
    )
  })

  it('값 칸 사이에는 **가로선이 없다** — 틴트가 맞닿아야 농도가 띠로 읽힌다', () => {
    /* 줄머리 칸(`tbody th`)과 마지막 행만 긋는다. `tbody td` 에 `border-bottom` 이
       생기면 저쪽과 다른 표가 된다. */
    const block = /\.sr-matrix tbody td\s*\{([\s\S]*?)\}/.exec(css())
    expect(block, '`.sr-matrix tbody td` 규칙이 없다').toBeTruthy()
    expect(block?.[1] ?? '', '값 칸에 가로선이 돌아왔다').not.toMatch(/border-bottom/)
    expect(css(), '줄머리 칸의 가로선까지 사라졌다').toMatch(
      /\.sr-matrix tbody th\s*\{[\s\S]*?border-bottom/,
    )
  })

  it('행 높이가 **램프의 `--row-control`** 이다 — 목록 행 높이로 되돌아가면 빨개진다', () => {
    /* 저쪽 실측 30px. 램프 여섯에 30 이 없어 가장 가까운 32(`--row-control`)를 쓴다 —
       까닭은 `spreads.css` 머리에. 20px(`--row-body`)로 돌아가면 목록 표가 된다. */
    expect(css()).toMatch(/height:\s*var\(--row-control\)/)
  })
})
