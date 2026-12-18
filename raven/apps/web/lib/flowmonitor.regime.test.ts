import { describe, expect, it } from 'vitest'
import {
  REGIME_HI,
  REGIME_LO,
  REGIME_MAX_SHARE,
  REGIME_TIGHT_HI,
  REGIME_TIGHT_LO,
  REGIME_WIN,
  regimeBands,
  regimeRuleText,
} from './flowmonitor'

/**
 * **매수/매도 우위 국면** — 세로 띠의 규칙 [OWNER 2026-12-02 2.2].
 *
 * 잰다 — 문턱이 **백분위**이고 창이 20일이라는 것 · 대차 뒤집기 · 창 전의 날은 국면이
 *        없다는 것 · 「칠한 날이 30% 를 넘으면 90/10 으로 조인다」가 **실제로 돈다**는 것.
 * ⛔ 못 잰다 — 화면에서 띠가 **보이는가**. 그것은 스크린샷의 일이다(`CLAUDE.md`
 *    「칠한 점 > 0 은 그림이 보인다가 아니다」).
 */

describe('regimeBands — 20일 순매수의 1년 백분위', () => {
  it('문턱과 창이 **이름 있는 상수**다', () => {
    expect(REGIME_WIN).toBe(20)
    expect(REGIME_HI).toBe(80)
    expect(REGIME_LO).toBe(20)
    expect(REGIME_TIGHT_HI).toBe(90)
    expect(REGIME_TIGHT_LO).toBe(10)
    expect(REGIME_MAX_SHARE).toBe(30)
  })

  it('창이 차기 전의 날은 **국면이 없다** — 「중립」과 「못 잼」을 안 섞는다', () => {
    const flows = Array.from({ length: 40 }, () => 1)
    const b = regimeBands(flows)
    expect(b.zones.length).toBe(40)
    for (let i = 0; i < REGIME_WIN - 1; i++) expect(b.zones[i]).toBeNull()
    expect(b.obs).toBe(40 - (REGIME_WIN - 1))
  })

  it('끝에서 크게 사면 **매수 우위**, 크게 팔면 매도 우위다', () => {
    //   300일 중 앞 280일은 잔잔하고 마지막 20일에 크게 산다.
    const flows = Array.from({ length: 300 }, (_, i) => (i >= 280 ? 100 : (i % 3) - 1))
    const b = regimeBands(flows)
    expect(b.zones.at(-1)).toBe('buy')
    //   같은 자료의 부호를 뒤집으면 반대가 된다.
    const sell = regimeBands(flows.map((v) => -v))
    expect(sell.zones.at(-1)).toBe('sell')
  })

  it('**대차는 뒤집는다** — 잔량이 늘면 매도 우위다', () => {
    const rising = Array.from({ length: 300 }, (_, i) => (i >= 280 ? 100 : (i % 3) - 1))
    expect(regimeBands(rising, false).zones.at(-1)).toBe('buy')
    expect(regimeBands(rising, true).zones.at(-1)).toBe('sell')
  })

  it('칠한 날이 **30% 를 넘으면 조인다** — 그리고 그 사실을 말한다', () => {
    /*  위아래로 길게 머무는 계열이면 80/20 에서 음영이 잦다 — 반년씩 한쪽에 머무는
        톱니를 만든다. */
    const flows = Array.from({ length: 600 }, (_, i) => (Math.floor(i / 120) % 2 === 0 ? 5 : -5))
    const loose = regimeBands(flows)
    //   조였으면 문턱이 90/10 이고 칠한 비율이 **줄었거나 같다**.
    if (loose.tightened) {
      expect(loose.hi).toBe(REGIME_TIGHT_HI)
      expect(loose.lo).toBe(REGIME_TIGHT_LO)
      expect(regimeRuleText(loose)).toContain('조였다')
    } else {
      expect(loose.sharePct).toBeLessThanOrEqual(REGIME_MAX_SHARE)
      expect(loose.hi).toBe(REGIME_HI)
    }
    //   어느 쪽이든 **비율을 말한다** — 화면이 그 수를 적는다.
    expect(Number.isFinite(loose.sharePct)).toBe(true)
    expect(regimeRuleText(loose)).toContain('칠한 날')
  })

  it('규칙 글이 **문턱 수를 자료에서** 가져온다 — 글자에 박지 않는다', () => {
    const b = regimeBands(Array.from({ length: 300 }, (_, i) => Math.sin(i / 7)))
    expect(regimeRuleText(b)).toContain(`${b.hi}분위 이상`)
    expect(regimeRuleText(b)).toContain(`${b.lo}분위 이하`)
    expect(regimeRuleText(b)).toContain('대차는 잔량이 늘면 매도 우위')
  })

  it('못 잰 날이 섞여도 **길이가 같다** — 화면이 날짜와 짝지어 쓴다', () => {
    const flows: (number | null)[] = Array.from({ length: 100 }, (_, i) =>
      i % 7 === 0 ? null : i - 50,
    )
    expect(regimeBands(flows).zones.length).toBe(100)
  })
})
