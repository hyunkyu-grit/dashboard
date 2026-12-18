import { describe, expect, it } from 'vitest'
import { closeScoreboard, closeScoreboardLabels, creditNameMap } from './briefRows'

/* 장마감 점수판 — 명세가 줄을 **못박았다**(「these rows only」).
 *
 * 왜 시험이 필요한가: 점수판은 **빠져도 멀쩡해 보인다.** 열두 줄이 선 표는 열세 줄짜리와
 * 눈으로 구별이 안 되고, 줄 하나가 조용히 사라지면 트레이더는 그게 「오늘 없는 값」인지
 * 「원래 안 보이는 값」인지 모른다.
 * ⇒ **수와 이름을 둘 다** 잡는다. 수만 잡으면 이름이 바뀌어도 초록이다. */

describe('장마감 점수판 — 줄 목록', () => {
  it('★ **정확히 열세 줄**이다 — 4 국고 + 6 크레딧 + 3 시장', () => {
    expect(closeScoreboardLabels()).toHaveLength(13)
    expect(closeScoreboard()).toHaveLength(13)
  })

  it('이름과 **차례**가 명세와 같다', () => {
    expect(closeScoreboardLabels()).toEqual([
      '국고 1Y',
      '국고 3Y',
      '국고 5Y',
      '국고 10Y',
      '공사채 AAA',
      '산금채 AAA',
      '은행채 AAA',
      '카드채 AA+',
      '캐피탈채 AA-',
      '회사채 AAA',
      '달러원',
      'KOSPI',
      'KOSDAQ',
    ])
  })

  it('화면이 내는 줄이 그 목록과 **글자까지** 같다', () => {
    expect(closeScoreboard().map((r) => r.label)).toEqual(closeScoreboardLabels())
  })

  it('★ 「특은채」 = **산금채 AAA** — 오너 확인(2026-11-04)', () => {
    const m = creditNameMap().find((c) => c.spec === '특은채')
    expect(m?.dump).toBe('산금채 AAA')
  })

  it('묶음이 국고 4 · 크레딧 6 · 시장 3 이다', () => {
    const rows = closeScoreboard()
    expect(rows.filter((r) => r.group === '국고')).toHaveLength(4)
    expect(rows.filter((r) => r.group === '크레딧')).toHaveLength(6)
    expect(rows.filter((r) => r.group === '시장')).toHaveLength(3)
  })

  it('묶음이 **섞이지 않는다** — 국고 다음 크레딧 다음 시장', () => {
    const groups = closeScoreboard().map((r) => r.group)
    type G = (typeof groups)[number]
    const firstOf = (g: G) => groups.indexOf(g)
    const lastOf = (g: G) => groups.lastIndexOf(g)
    expect(lastOf('국고')).toBeLessThan(firstOf('크레딧'))
    expect(lastOf('크레딧')).toBeLessThan(firstOf('시장'))
  })
})

describe('장마감 점수판 — 값', () => {
  it('★★★ 수준이 **수이거나 `null`** 이다 — 불린이 새지 않는다', () => {
    /*   실측으로 형 검사가 잡은 결함: `today_snapshot` 의 `big` 은 「큰 수 여섯에 드나」
         **불린**인데 이름만 보고 수준으로 집었다. 그대로 갔으면 KOSPI 칸에 `true` 가 섰다.
         이름이 그럴듯한 필드를 집는 실수는 다시 난다 ⇒ 형을 시험으로도 박는다. */
    for (const r of closeScoreboard()) {
      expect(typeof r.level === 'number' || r.level === null).toBe(true)
      expect(typeof r.delta === 'number' || r.delta === null).toBe(true)
      expect(typeof r.level).not.toBe('boolean')
    }
  })

  it('★★★ **짝이 실제로 맞았는지** 센다 — 조용한 미스를 잡는다', () => {
    /*   실측 결함(2026-11-04): 덤프의 id 가 **소문자**(`kospi`)인데 `'KOSPI'` 로 찾아서
         짝이 안 맞았다. 값이 `null` 로 서고 **오류도 안 났고**, 「수이거나 null」 시험은
         `null` 을 허용해서 초록이었다 — 눈으로도 안 보이는 고요한 실패다.
       ⇒ 짝이 맞았으면 `asof` 가 함께 온다. 그것으로 센다.
       ⚠ 덤프가 없는 환경에서는 셋 다 `null` 이 정상이므로, **하나라도 맞았으면 전부
         맞아야 한다**로 센다(원천이 같은 파일이다). */
    const rows = closeScoreboard()
    const kospi = rows.find((r) => r.label === 'KOSPI')
    const kosdaq = rows.find((r) => r.label === 'KOSDAQ')
    expect(kospi).toBeDefined()
    expect(kosdaq).toBeDefined()
    //   둘은 같은 파일에서 오므로 「하나는 맞고 하나는 안 맞음」이면 열쇠가 틀린 것이다.
    expect(kospi!.asof === null).toBe(kosdaq!.asof === null)
    if (kospi!.asof !== null) {
      expect(kospi!.level).not.toBeNull()
      expect(kosdaq!.level).not.toBeNull()
    }
  })

  it('★★★ 시장 세 줄이 **한 기준일**을 쓴다 — 표와 그림이 같은 수를 보이는 근거', () => {
    /*   실측 2026-11-04: `today_snapshot` KOSPI 11-02 = 5859.08 · 창고 11-03 = 5648.79.
         같은 날로 맞대면 **0.00 차**라 원천이 갈린 게 아니라 **날짜가 갈린** 것이었다.
         표가 11-02 를 보이고 그림이 11-03 까지 그리면 KOSPI 가 −3.59% 로 어긋나고
         명세의 대사 게이트가 터진다 ⇒ 셋이 한 블록에서 와야 한다. */
    const market = closeScoreboard().filter((r) => r.group === '시장')
    expect(market).toHaveLength(3)
    const asofs = new Set(market.map((r) => r.asof))
    expect(asofs.size).toBe(1)
    //   출처도 한 파일이어야 한다 — 파일이 둘이면 언젠가 날짜가 또 갈린다.
    for (const r of market) expect(r.from).toContain('brief_intraday')
  })

  it('값이 없어도 줄이 **자리를 지킨다** — 빼지 않는다', () => {
    //   덤프가 없는 환경에서도 열세 줄이 선다(값은 `null`).
    expect(closeScoreboard()).toHaveLength(13)
  })

  it('금리와 스프레드는 **내리면 좋다**', () => {
    for (const r of closeScoreboard()) {
      if (r.group === '국고' || r.group === '크레딧') expect(r.good).toBe('down')
    }
  })

  it('★ 달러원은 **좋/나쁨이 없다** — 포지션을 알아야 말할 수 있다', () => {
    const krw = closeScoreboard().find((r) => r.label === '달러원')
    expect(krw?.good).toBe('none')
  })

  it('단위가 줄마다 적혀 있다 — 화면이 짐작하지 않는다', () => {
    for (const r of closeScoreboard()) {
      expect(r.levelUnit).toBeTruthy()
      expect(r.deltaUnit).toBeTruthy()
      expect(r.levelDigits).toBeGreaterThanOrEqual(0)
      expect(r.deltaDigits).toBeGreaterThanOrEqual(0)
    }
  })

  it('국고는 수익률 **3자리** · 변화 **1자리**(bp)', () => {
    const r = closeScoreboard().find((x) => x.label === '국고 10Y')
    expect(r?.levelUnit).toBe('%')
    expect(r?.levelDigits).toBe(3)
    expect(r?.deltaUnit).toBe('bp')
    expect(r?.deltaDigits).toBe(1)
  })

  it('★ 줄마다 **제 기준일**을 든다 — 묶어서 하나로 적지 않는다', () => {
    const rows = closeScoreboard()
    //   실측 2026-11-04: `curve_hist` 11-03 · `credit_curve` 11-02 로 **다르다.**
    //   필드가 있는지만 본다(값은 덤프가 정한다).
    for (const r of rows) {
      expect(r).toHaveProperty('asof')
      expect(r.from).toBeTruthy()
    }
  })
})
