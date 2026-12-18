import { describe, expect, it } from 'vitest'
import { globalsCss, lines, sources } from './_source'

/**
 * **지워진 Tailwind 기본 색 유틸을 쓰지 않는다.**
 *
 * `app/globals.css` 가 `@theme` 에서 `--color-*: initial` 로 Tailwind 의 기본 색 스케일을
 * **통째로 지운다**(램프 밖 색을 「정책」이 아니라 「존재하지 않음」으로 만들려고).
 * 그래서 `text-white`·`bg-gray-500` 같은 유틸은 **클래스가 안 만들어진다.**
 *
 * ★ 안 만들어지면 오류가 나는 게 아니라 **아무 일도 안 일어난다.** 글자는 상속색을 쓰고
 *   화면은 멀쩡해 보인다. 2026-11-03 에 실제로 이렇게 당했다:
 *
 *     `Shell.tsx` 의 활성 레일 항목이 `text-white` 였는데 안 먹어서 `--color-fg` 를
 *     상속했다. **다크 기본일 때는 `--color-fg` 가 마침 흰색이라 맞아 보였고**,
 *     라이트로 바꾸자 어두운 레일 위에 어두운 글자가 되어 **「오늘」이 사라졌다.**
 *     한 달을 깨진 채로 지나갔는데 아무 검사도 안 울었다.
 *
 * 쓸 것: 토큰(`text-[var(--color-fg)]`) 또는 임의값(`bg-[rgb(255_255_255/0.10)]`).
 * 임의값은 Tailwind 가 그대로 만들어 주므로 **살아 있다** — 그래서 여기서 안 잡는다.
 */

/** 지워진 기본 팔레트. Tailwind v4 가 `--color-*` 에서 내주던 이름들. */
const PALETTE =
  'white|black|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|' +
  'teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose'

/** `text-white`·`bg-gray-500`·`border-zinc-200`·`ring-blue-500` …
 *  ⚠ 대괄호 임의값(`text-[var(--x)]`)은 **안 걸린다** — 그건 살아 있다. */
const DEAD = new RegExp(
  `\\b(?:text|bg|border|ring|outline|fill|stroke|divide|from|via|to|shadow|accent|caret|decoration)` +
    `-(?:${PALETTE})(?:-\\d{2,3})?\\b(?!-\\[|\\[)`,
  'g',
)

describe('지워진 색 유틸', () => {
  const srcs = sources()

  it('`--color-*: initial` 이 실제로 있다 — 이 가드의 전제', () => {
    /* ★ 전제가 사라지면 이 가드는 **엉뚱한 것을 금지하는 가드**가 된다.
     * 「0 위반」으로 조용히 초록일 게 아니라, 전제부터 확인한다. */
    expect(globalsCss(), '`--color-*: initial` 이 없다 — 그러면 기본 색이 살아 있고 이 가드는 틀렸다').toMatch(
      /--color-\*:\s*initial/,
    )
  })

  it('지워진 기본 색 유틸을 쓰지 않는다 — 안 먹는데 오류도 안 난다', () => {
    const hits: string[] = []
    for (const s of srcs) {
      if (s.rel.startsWith('guards/')) continue // 목록을 글자로 든 자리는 사용이 아니다
      for (const { n, text } of lines(s))
        for (const m of text.matchAll(DEAD))
          hits.push(`${s.rel}:${n} — ${m[0]} (클래스가 안 만들어진다)`)
    }
    expect(
      hits,
      `지워진 색 유틸 ${hits.length}곳. 토큰(\`text-[var(--color-…)]\`)이나 임의값을 써라:\n` +
        hits.join('\n'),
    ).toEqual([])
  })

  it('임의값은 안 잡는다 — 그건 살아 있다', () => {
    /* 재는 쪽이 너무 넓으면 멀쩡한 코드를 고치게 만든다. 경계를 단언으로 박는다. */
    const alive = [
      'className="bg-[rgb(255_255_255/0.10)]"',
      'className="text-[var(--color-fg)]"',
      'className="border-[var(--color-hairline)]"',
    ]
    for (const t of alive) expect([...t.matchAll(DEAD)], t).toEqual([])
    const dead = ['className="text-white"', 'className="bg-gray-500"', 'className="border-zinc-200"']
    for (const t of dead) expect([...t.matchAll(DEAD)].length, t).toBeGreaterThan(0)
  })
})
