import { describe, expect, it } from 'vitest'
import { assertCorpus, lines, sources } from './_source'

/**
 * 말줄임 절대 금지 — 캐논 「말줄임 절대 금지」 절이 규칙 본문이다.
 * **허용 목록은 없다.** 목록이 생기는 순간 다음 칸이 그 목록에 줄을 선다.
 *
 * ★ 주석은 안 본다(`_source::stripComments`). desk 의 첫 검증기가 CSS 주석의
 *   「ellipsis 를 쓰지 않는다」를 위반으로 셌다 — 규칙 설명이 규칙 위반이 됐다.
 *
 * ★★ 이식하며 **넷을 더했다.** desk 는 CDS 를 썼고 Argus 는 Tailwind + shadcn 이라
 *    자르는 길이 유틸 클래스로 새로 생긴다. shadcn 예제는 절반이 `truncate` 를 달고 오고
 *    여러 컴포넌트가 `line-clamp` 를 쓴다. 복사해 올 때 **근원에서 지우는** 것이 규칙이고,
 *    이 가드가 안 지운 것을 잡는다. 안 더했으면 이식과 동시에 규칙이 조용히 죽었다.
 */
const BANNED = [
  { name: 'CSS text-overflow', re: /text-overflow\s*:/ },
  { name: 'inline textOverflow', re: /\btextOverflow\b/ },
  { name: 'Tailwind truncate', re: /(^|["'\s])truncate(["'\s]|$)/ },
  { name: 'Tailwind line-clamp', re: /\bline-clamp-(\d+|none)\b/ },
  { name: 'CSS line-clamp', re: /-webkit-line-clamp\s*:/ },
  { name: 'CDS overflow="truncate"', re: /overflow\s*=\s*["']truncate["']/ },
  /* JS 로 자르는 판본. `.slice(0, n) + '…'` 꼴. 진행 중 표기의 '…' 는 대상이 아니므로
   * 「자르기와 … 가 한 줄에 같이 선 것」만 잡는다. */
  {
    name: 'JS 로 자른 …',
    re: /\.(slice|substring|substr)\([^)]*\)\s*\+\s*['"`]\s*(…|\.\.\.)/,
  },
]

describe('말줄임 금지', () => {
  const srcs = sources()

  it('잴 소스가 있다', () => {
    expect(assertCorpus(srcs), '코퍼스에서 빠진 파일').toEqual([])
  })

  it('어느 칸도 글자를 잘라 …로 두지 않는다', () => {
    const hits: string[] = []
    for (const s of srcs)
      for (const { n, text } of lines(s))
        for (const b of BANNED)
          if (b.re.test(text)) hits.push(`${s.rel}:${n} — ${b.name}`)
    expect(hits, hits.join('\n')).toEqual([])
  })
})

/** JSX 본문의 마크다운은 **강조가 아니라 글자**다.
 *
 * desk 에서 창 본문 두 곳에 `**부분낙찰률**` 이 별표째 화면에 섰다. 문서를 쓰던 손이 화면에
 * 그대로 간 것이고, 「폭이 좁아 생기는 잘림」과 같은 등급의 읽기 결함이라 여기 같이 둔다 —
 * 둘 다 **글자가 글자대로 안 서는** 병이다.
 */
describe('JSX 본문에 마크다운을 쓰지 않는다', () => {
  const srcs = sources(['.tsx'])
  it('별표 강조가 화면에 서지 않는다', () => {
    const hits: string[] = []
    for (const s of srcs)
      for (const { n, text } of lines(s)) {
        if (/['"`]/.test(text)) continue // 문자열 리터럴 안은 자료다
        if (/\*\*[^*\s][^*]*\*\*/.test(text))
          hits.push(`${s.rel}:${n} — ${text.trim().slice(0, 60)}`)
      }
    expect(hits, hits.join('\n')).toEqual([])
  })
})
