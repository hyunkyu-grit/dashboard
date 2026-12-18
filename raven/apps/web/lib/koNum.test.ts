import { describe, expect, it } from 'vitest'
import { ko } from './koNum'

/* `ko()` 의 경계 — 지도 밖이면 **숫자 그대로**, `undefined`·빈 문자열은 **절대 아니다**.
 *
 * 왜: 나라·지표 수를 셀 때 `ko(COUNTRIES.length)` 가 화면 문자열에 직접 꽂힌다
 * (`macro/dash/page.tsx` · `lib/ia.ts` 의 `what`). 목록이 16개국으로 늘어나는 날
 * `ko(16)` 이 `undefined` 를 돌려주면 화면 글자가 `나라 undefined 개` 가 된다 —
 * 지도를 못 찾은 게 **빈 칸이 아니라 틀린 글자**로 드러나야 한다.
 */

describe('ko() — 지도 밖 경계', () => {
  it('지도 안(1~15)은 한글 고유수사다', () => {
    expect(ko(1)).toBe('하나')
    expect(ko(5)).toBe('다섯')
    expect(ko(15)).toBe('열다섯')
  })

  it('지도 밖(16 이상)은 **숫자 그대로** — undefined 가 아니다', () => {
    expect(ko(16)).toBe('16')
    expect(ko(100)).toBe('100')
    expect(ko(16)).not.toBeUndefined()
    expect(ko(16)).not.toBe('')
  })

  it('0 과 음수도 숫자 그대로다 — 지도에 없다', () => {
    expect(ko(0)).toBe('0')
    expect(ko(-1)).toBe('-1')
  })

  it('소수도 던지지 않는다 — 지도 키가 정수라 못 찾고 숫자로 떨어진다', () => {
    expect(ko(5.5)).toBe('5.5')
  })

  it('결과가 **절대 빈 문자열·undefined·null 이 아니다** — 화면 문자열에 안전하게 꽂힌다', () => {
    for (const n of [-5, 0, 1, 5, 15, 16, 50, 1000]) {
      const r = ko(n)
      expect(r, `ko(${n})`).not.toBeUndefined()
      expect(r, `ko(${n})`).not.toBeNull()
      expect(r, `ko(${n})`).not.toBe('')
    }
  })
})
