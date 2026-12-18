import { describe, expect, it } from 'vitest'
import { sources } from './_source'

/* 몸통에 **좌우 여백이 있어야** 표를 가장자리로 내보낼 수 있다.
 *
 * ── 무엇이 났나 (2026-11-04 실측) ────────────────────────────────────────────
 * `globals.css` 의 전폭 규칙은 몸통이 **좌우 12px 를 두르고 있다는 전제** 위에 선다:
 *
 *     .sr-panel-body > .sr-table { width: calc(100% + 2 * 12px); margin-inline: -12px }
 *
 * 되돌릴 여백이 없으면 저 음수 마진이 표를 상자 **밖으로** 12px 씩 밀어내고, 몸통을 감싼
 * `ScrollPort` 가 `overflow:auto` 라 그만큼을 **자른다.** 브리핑 점수판이 그랬다 —
 * 왼쪽에서 「공사채」가 「용사채」로, 오른쪽에서 「0.6bp」가 「0.6b」로 잘렸다.
 *
 * ★★★ 왜 가드인가. **잘린 티가 거의 안 난다.** 12px 는 글자 한 자가 아니라 **반 자**라
 *   화면에서는 글꼴이 조금 이상한 것처럼 보인다. 측정기도 못 잡았다 — 열 바닥·창 스크롤·
 *   그림 늘림은 전부 통과였고(8/8 초록) **눈으로 봐야** 보였다. 자가 통과시킨 결함이다.
 *
 * ★★ 다음 사람이 `p-3` 을 빠뜨리는 것은 **자연스러운 일**이다. `sr-panel-body` 라는 이름은
 *   「몸통이다」만 말하고 「여백을 네가 둘러야 한다」를 말하지 않는다. 이름이 안 말하는 계약은
 *   주석이 아니라 **검사**가 지켜야 한다.
 *
 * ⚠ 이 가드는 `p-3` 한 글자를 요구하지 않는다 — 좌우 여백을 **주기만** 하면 된다
 *   (`p-3`·`px-3`·`p-3 pt-0` …). 요구를 좁히면 멀쩡한 자리가 빨개지고, 그러면 다음 사람이
 *   가드를 끈다. 다만 **세로만 주는 여백**(`py-3`)은 좌우를 안 주므로 통과시키지 않는다.
 */

/** `className="…"` 안에서 `sr-panel-body` 를 쓰는 자리를 모은다. */
function usages(): { rel: string; cls: string }[] {
  const out: { rel: string; cls: string }[] = []
  for (const s of sources(['.tsx'])) {
    //   `className` 의 값만 본다 — 주석은 `_source` 가 이미 걷었다.
    for (const m of s.code.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)) {
      const cls = m[1] ?? m[2] ?? ''
      if (/\bsr-panel-body\b/.test(cls)) out.push({ rel: s.rel, cls })
    }
  }
  return out
}

/** 좌우 여백을 주는 유틸인가. `p-N`·`px-N` 만 좌우를 준다(`py-N`·`pt-N` 은 아니다). */
function hasInlinePad(cls: string): boolean {
  return /\bp-[0-9]\b/.test(cls) || /\bpx-[0-9]\b/.test(cls)
}

describe('패널 몸통의 좌우 여백', () => {
  it('이 가드가 셀 대상이 실제로 있다 — 0 으로 통과하지 않는다', () => {
    //   0건이면 가드가 꺼진 것과 같다. 이름이 바뀌었으면 여기서 빨개져야 한다.
    expect(usages().length).toBeGreaterThanOrEqual(3)
  })

  it('`sr-panel-body` 를 쓰는 자리는 **전부** 좌우 여백을 두른다', () => {
    const bad = usages().filter((u) => !hasInlinePad(u.cls))
    expect(
      bad.map((b) => `${b.rel}: className="${b.cls}"`),
      '여백이 없으면 `globals.css` 의 전폭 음수 마진이 표를 상자 밖으로 밀어내고 ' +
        '`ScrollPort` 가 좌우 12px 씩 잘라 먹는다 — `p-3` 을 더해라',
    ).toEqual([])
  })
})
