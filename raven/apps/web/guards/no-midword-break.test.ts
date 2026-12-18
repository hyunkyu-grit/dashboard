import { describe, expect, it } from 'vitest'
import { globalsCss, lines, sources } from './_source'

/**
 * 낱말 중간 줄바꿈 금지 — 한글은 낱말 사이에서만 접힌다.
 *
 * 잰다 셋:
 *  ① 뿌리에 `word-break: keep-all` 이 **한 번** 있다(상속되므로 한 번이면 된다).
 *  ② 그 한 번이 흩어지지 않았다.
 *  ③ 낱말을 쪼개는 선언이 어디에도 없다.
 * `overflow-wrap: break-word` 는 허용 — 끊을 자리 없는 긴 토큰만 막는다.
 *
 * ★ 이식하며 Tailwind 유틸(`break-all`·`wrap-anywhere`·`break-words` 아닌 것)을 더했다.
 *   CSS 선언만 막으면 유틸 클래스로 같은 일을 하는 길이 열려 있다.
 */
describe('낱말 중간 줄바꿈 금지', () => {
  const srcs = sources()

  it('뿌리 globals.css 가 keep-all 을 건다', () => {
    expect(globalsCss()).toMatch(/body\s*\{[^}]*word-break\s*:\s*keep-all/)
  })

  it('keep-all 이 여기저기 흩어져 있지 않다 (상속된다)', () => {
    const where = srcs.filter((s) => /keep-all/.test(s.code)).map((s) => s.rel)
    expect(where, where.join(' · ')).toEqual(['app/globals.css'])
  })

  it('낱말을 쪼개는 선언이 없다', () => {
    const hits: string[] = []
    for (const s of srcs)
      for (const { n, text } of lines(s)) {
        if (/word-?[Bb]reak\s*[:=]\s*['"]?\s*break-(all|word)/.test(text))
          hits.push(`${s.rel}:${n} word-break`)
        if (/overflow-?[Ww]rap\s*[:=]\s*['"]?\s*anywhere/.test(text))
          hits.push(`${s.rel}:${n} overflow-wrap:anywhere`)
        // Tailwind 유틸 — `break-words`(= overflow-wrap:break-word)는 허용이라 뺀다
        if (/(^|["'\s])break-all(["'\s]|$)/.test(text))
          hits.push(`${s.rel}:${n} .break-all`)
        if (/(^|["'\s])wrap-anywhere(["'\s]|$)/.test(text))
          hits.push(`${s.rel}:${n} .wrap-anywhere`)
      }
    expect(hits, hits.join('\n')).toEqual([])
  })
})
