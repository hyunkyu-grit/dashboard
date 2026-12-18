/* 텔레그램 HTML → 브라우저 HTML. **허용목록으로 짓는다.**
 *
 * ★★★ 이 파일이 생긴 까닭은 앞 판의 주석 한 줄이 **반만 맞았기** 때문이다:
 *   「우리가 만든 글자만 들어온다 — 바깥 입력이 아니다.」
 *   HTML 을 **짓는 것**은 우리 파이프라인이지만 **안의 글자**는 LLM 이 **바깥 뉴스**를
 *   읽고 쓴 것이다. 「바깥 입력이 아니다」가 아니라 **「바깥 글이 우리 파이프라인을 지나
 *   온 것」**이고 그 둘은 다르다. 2026-11-10 에 `market-data/live` 에서 밟은 것과 **같은
 *   모양**이다 — **출처 이름으로 안전을 판정했다.**
 *
 * ⛔ **거르는 식으로 짓지 않는다**(「`<script>` 를 지운다」). 거르개는 빠뜨린 것이 통과하고,
 *   무엇을 빠뜨렸는지 알 길이 없다. ⇒ **전부 escape 한 뒤 아는 것만 되돌린다.** 모르는
 *   태그는 지워지지 않고 **글자로 보인다** — 그게 옳다. 사라지면 「그 문장이 없다」로 읽힌다.
 *
 * ⚠ 라이브러리를 안 들였다. DOMPurify 는 서버에서 jsdom 을 끌고 오고, 여기서 다루는
 *   어휘는 **텔레그램이 지원하는 좁은 묶음**이라 허용목록이 스물 줄로 끝난다.
 */

/** 텔레그램이 지원하고 우리 브리핑이 실제로 쓰는 것. 늘리려면 **여기 한 줄**이다. */
const PAIRS = ['b', 'strong', 'i', 'em', 'u', 's', 'code', 'pre'] as const

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' }

/** 한 줄로 쓰는 href 검사 — `https?:` 만. `javascript:`·`data:` 는 통과하지 못한다. */
function safeHref(raw: string): string | null {
  const url = raw.trim()
  return /^https?:\/\/[^\s"'<>]+$/.test(url) ? url : null
}

export function telegramToWeb(html: string): string {
  let s = html.replace(/[&<>]/g, (c) => ESC[c] as string)

  //   접히는 인용 → `<details>`. 텔레그램 전용 속성이라 브라우저가 모른다.
  s = s
    .replace(
      /&lt;blockquote expandable&gt;/g,
      '<details class="mt-2 text-[var(--color-fg-muted)]"><summary>자료·면책</summary>',
    )
    .replace(/&lt;\/blockquote&gt;/g, '</details>')
  //   ⚠ **접히지 않는 `<blockquote>` 는 안 되돌린다.** 닫는 쪽이 하나라 짝을 가릴 수 없고
  //     (둘 다 `</blockquote>`), 브리핑은 `expandable` 만 낸다. 늘리려면 닫는 쪽부터 센다.

  for (const t of PAIRS) {
    s = s.replace(new RegExp(`&lt;${t}&gt;`, 'g'), `<${t}>`)
    s = s.replace(new RegExp(`&lt;/${t}&gt;`, 'g'), `</${t}>`)
  }

  //   `<a href="…">` — 속성은 href 하나만 살린다(`onclick`·`style` 은 안 되돌린다).
  //   ⚠ 겹따옴표는 escape 하지 않으므로 여기서 `"` 그대로 만난다. `&quot;` 꼴은 올 수
  //     없다 — 왔다면 `&` 가 먼저 `&amp;` 로 escape 돼서 이 패턴에 안 걸린다.
  s = s.replace(/&lt;a href="([^"]*)"&gt;/g, (whole, raw: string) => {
    const url = safeHref(raw)
    return url ? `<a href="${url}" rel="noopener noreferrer" target="_blank">` : whole
  })
  s = s.replace(/&lt;\/a&gt;/g, '</a>')

  return s.replace(/\n/g, '<br/>')
}
