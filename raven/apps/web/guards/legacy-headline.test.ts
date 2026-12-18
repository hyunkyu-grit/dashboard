import { describe, expect, it } from 'vitest'
/* ★ 새 앱(`apps/web-astryx`)의 순수 함수를 **여기서** 잰다 — 그쪽엔 시험 틀이 없고
 *   (vitest 를 더하는 건 오너 결정이다) 이 함수는 `@/` 별칭도 `node:fs` 도 안 쓴다. */
import {
  legacyHeadline,
  ustBars,
} from '../../web-astryx/src/lib/legacyHeadline'

/* 아카이브 타일의 **머리글과 막대**가 그날 글에서 제대로 나오나.
 *
 * ★★★ 이 시험이 지키는 자리: **머리글 안의 인용에 든 `다`** 다. 첫 판은 종결 `다` 를
 *   보이는 대로 끊어서 `무살렘 "인상 필요하다 본다" …` 를 `무살렘 "인상 필요하다` 로
 *   토막냈다. 따옴표 안은 세지 않는다.
 */
const wrap = (line: string) => `<b>${line}</b>`

describe('legacyHeadline', () => {
  it('꼬리표 판형은 뒤쪽 전부가 머리글이다 — 인용 속 「다」에 안 끊긴다', () => {
    const line =
      '[11/19(수) 아침 시황] : 무살렘 "인상 필요하다 본다" 발언에 2년물 +4.0bp'
    expect(legacyHeadline(wrap(line))).toBe(
      '무살렘 "인상 필요하다 본다" 발언에 2년물 +4.0bp',
    )
  })

  it('꼬리표 판형 — 종결이 없으면 줄 전체 (실제 2026-11-11)', () => {
    const line =
      '[11/11(수) 아침 시황] : 美 CPI 예상 상회에 2년물 +17.6bp, 10년물 +10.8bp'
    expect(legacyHeadline(wrap(line))).toBe(
      '美 CPI 예상 상회에 2년물 +17.6bp, 10년물 +10.8bp',
    )
  })

  it('▶ 판형 — 머리글 뒤에 본문이 붙어 있으면 첫 문장에서 끊는다 (실제 2026-11-10)', () => {
    const line =
      '원화 FICC 브리핑 — 장전 11월 10일 ▶ 유가 급락에 위험선호가 돌아왔고 오늘 10년이 앞섰다 미국 국채 - 2년 4.561% (+5.0bp)'
    expect(legacyHeadline(wrap(line))).toBe(
      '유가 급락에 위험선호가 돌아왔고 오늘 10년이 앞섰다',
    )
  })

  it('▶ 판형에서도 인용 속 「다」는 문장 끝이 아니다', () => {
    const line =
      '원화 FICC 브리핑 — 장전 11월 19일 ▶ 연은 총재가 "서두를 이유 없다 고 본다" 하자 2년물이 내렸다 미국 국채 - 2년 4.5%'
    expect(legacyHeadline(wrap(line))).toBe(
      '연은 총재가 "서두를 이유 없다 고 본다" 하자 2년물이 내렸다',
    )
  })
})

describe('ustBars', () => {
  it('옛 판형은 테너 넷을 준다 (실제 2026-11-10)', () => {
    const html = wrap(
      '미국 국채 - 2년 4.561% (+5.0bp) - 5년 4.677% (+3.2bp) - 10년 4.882% (+2.5bp) - 30년 5.278% (+1.4bp) - 10s2s 32.0bp (-2.5bp)',
    )
    expect(ustBars(html)).toEqual([
      { tenor: '2Y', bp: 5 },
      { tenor: '5Y', bp: 3.2 },
      { tenor: '10Y', bp: 2.5 },
      { tenor: '30Y', bp: 1.4 },
    ])
  })

  it('새 판형은 둘뿐이다 — 30년을 지어내지 않는다 (실제 2026-11-18)', () => {
    const html = wrap(
      '美 국채 2년 4.804%(-3.0bp) · 10년 5.107%(-2.6bp) · 2s10s 30.3bp(+0.4bp)',
    )
    expect(ustBars(html)).toEqual([
      { tenor: '2Y', bp: -3 },
      { tenor: '10Y', bp: -2.6 },
    ])
  })

  it('국고(한국) 수를 미 국채 막대로 끌어오지 않는다', () => {
    const html = wrap(
      '국고 3년 3.722%(-2.8bp) · 10년 3.962%(-3.5bp) 美 국채 2년 4.804%(-3.0bp) · 10년 5.107%(-2.6bp)',
    )
    expect(ustBars(html)).toEqual([
      { tenor: '2Y', bp: -3 },
      { tenor: '10Y', bp: -2.6 },
    ])
  })

  it('미 국채 토막이 없으면 빈손 — 부르는 쪽이 자리표를 세운다', () => {
    expect(ustBars(wrap('오늘은 국고만 적었다'))).toEqual([])
  })
})
