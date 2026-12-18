import { describe, expect, it } from 'vitest'
import { telegramToWeb } from './telegramHtml'

/* 아카이브가 **그날 나간 바로 그 글자**를 다시 그린다 — 그 글자의 속은 LLM 이 **바깥
 * 뉴스**를 읽고 쓴 것이다. 「우리 파이프라인이 지었다」는 **안전의 근거가 아니다.**
 *
 * ★ 이 시험이 지키는 모양은 둘이다:
 *   ① 실행되는 것은 **허용목록 안**뿐이다(거르개가 아니라 되돌리기).
 *   ② **모르는 것은 사라지지 않고 글자로 보인다** — 지우면 「그 문장이 없다」로 읽힌다.
 */

describe('허용한 것만 태그로 선다', () => {
  it('굵게·기울임·코드는 그대로 간다', () => {
    expect(telegramToWeb('<b>국고 3년</b> <i>강세</i> <code>KTB3</code>')).toBe(
      '<b>국고 3년</b> <i>강세</i> <code>KTB3</code>',
    )
  })

  it('★ `<script>` 는 **지워지지 않고 글자로** 보인다', () => {
    const out = telegramToWeb('<script>alert(1)</script>')
    expect(out, '스크립트가 태그로 살아남았다').not.toContain('<script')
    expect(out, '모르는 태그를 지워 버렸다 — 글자로 보여야 한다').toContain('&lt;script&gt;')
  })

  it('★ `<img onerror>` 도 글자다 — 거르개가 아니라 허용목록이라서', () => {
    const out = telegramToWeb('<img src=x onerror="alert(1)">')
    expect(out).not.toContain('<img')
    expect(out).toContain('onerror')  // 글자로 남는다. 속성으로는 안 선다
  })

  it('★ 허용 태그에 **속성을 붙여 오면** 통과하지 못한다', () => {
    const out = telegramToWeb('<b onmouseover="alert(1)">x</b>')
    expect(out, '속성이 든 여는 태그가 살아남았다').not.toContain('<b onmouseover')
    expect(out).toContain('</b>')  // 닫는 쪽은 허용목록에 있다
  })
})

describe('링크 — `https?:` 만', () => {
  it('바른 주소는 선다 (새 창 · `noopener`)', () => {
    const out = telegramToWeb('<a href="https://x.co/a">기사</a>')
    expect(out).toBe(
      '<a href="https://x.co/a" rel="noopener noreferrer" target="_blank">기사</a>',
    )
  })

  it('⛔ `javascript:`·`data:` 는 링크가 되지 못한다', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,<b>x</b>', '//evil.co']) {
      const out = telegramToWeb(`<a href="${bad}">누르지 마라</a>`)
      expect(out, `${bad} 가 href 로 섰다`).not.toContain('<a href=')
    }
  })

  it('⛔ 따옴표를 끊어 속성을 더하는 것도 막힌다', () => {
    const out = telegramToWeb('<a href="https://x.co" onclick="alert(1)">x</a>')
    expect(out, 'onclick 이 속성으로 섰다').not.toContain('<a href=')
  })
})

describe('접히는 인용 → `<details>`', () => {
  it('텔레그램 전용 속성을 브라우저가 아는 것으로 바꾼다', () => {
    const out = telegramToWeb('<blockquote expandable>출처</blockquote>')
    expect(out).toContain('<details')
    expect(out).toContain('</details>')
    expect(out).not.toContain('blockquote')
  })

  it('줄바꿈은 `<br/>`', () => {
    expect(telegramToWeb('가\n나')).toBe('가<br/>나')
  })

  it('`&` 는 한 번만 escape 된다 — 두 번 escape 하면 글자가 보인다', () => {
    expect(telegramToWeb('A & B')).toBe('A &amp; B')
    expect(telegramToWeb('A &amp; B')).toBe('A &amp;amp; B')
  })
})
