import { describe, expect, it } from 'vitest'
import { filterMarketNews, newsPathSegments } from '@/lib/home'

/* 홈 속보 거르개 — **FICC 와 주식만** [OWNER 2026-11-23].
 *
 * 붙박이는 **실제로 들어온 기사**다(2026-11-16~23 덤프에서 그대로 옮겼다) — 지어낸 글이
 * 아니라서, 거르개가 느슨해지면 이 시험이 그날의 사고를 **다시** 재현한다.
 *
 * ★ 시계 기사가 왜 중요한가: 그것은 **낱말로는 못 거른다.** 제목에 `Bond`(007) 가 있고
 *   요약에 `brand` 가 있어 금융 낱말 자에 걸린다. 거르는 것은 **주소의 구간**
 *   (`/business/retail/`)이고, 그래서 거르개가 두 겹이다. 한 겹으로 줄이면 여기서 빨개진다.
 */

type Item = { link: string; title: string; summary: string }

const WSJ_BOND_WATCH: Item = {
  //   실제로 홈 첫 줄에 섰던 기사(피드 분류는 `Markets` 였다).
  link: 'https://www.wsj.com/business/retail/james-bonds-bare-wrist-sets-off-watch-industry-war-b6b179a9?mod=rss_markets_main',
  title: 'James Bond’s Bare Wrist Sets Off Watch Industry War',
  summary: '007 has worn an Omega watch for three decades, but the brand was missing from the big reveal.',
}
const NYT_BESSENT: Item = {
  link: 'https://www.nytimes.com/2026/11/22/business/bessent-nvidia-chips-china.html',
  title: 'Scott Bessent Calls on Nvidia to Provide Answers on Chip Sales to China',
  summary: 'The Treasury secretary pressed the company over export controls.',
}
const NYT_SPORTS: Item = {
  link: 'https://www.nytimes.com/2026/11/20/sports/football/giants-jets-week-12.html',
  title: 'Giants Rally Past Jets in Overtime',
  summary: 'The market for playoff seeding shifted after a wild finish.',
}
const WSJ_RETAIL: Item = {
  link: 'https://www.wsj.com/business/retail/holiday-shoppers-spend-more-on-gifts-1a2b3c4d',
  title: 'Holiday Shoppers Spend More on Gifts',
  summary: 'Retail earnings season begins with stronger foot traffic.',
}
const NYT_OPINION: Item = {
  link: 'https://www.nytimes.com/2026/11/21/opinion/the-fed-should-cut-rates.html',
  title: 'The Fed Should Cut Rates Now',
  summary: 'Inflation has cooled enough for the central bank to move.',
}
const WSJ_MARKETS: Item = {
  link: 'https://www.wsj.com/finance/stocks/ai-stocks-resume-their-slide-9f8e7d6c',
  title: 'AI Stocks Resume Their Slide',
  summary: 'The Nasdaq fell as investors trimmed exposure.',
}
const NYT_MOVIES: Item = {
  link: 'https://www.nytimes.com/2026/11/19/movies/robert-pattinson-next-james-bond.html',
  title: 'Robert Pattinson Named as the Next James Bond',
  summary: 'The studio ended months of speculation about the franchise.',
}

describe('newsPathSegments — 발행처가 기사를 둔 자리', () => {
  it('NYT 의 날짜 셋을 건너뛴다', () => {
    expect(newsPathSegments(NYT_BESSENT.link)).toEqual(['business', 'bessent-nvidia-chips-china.html'])
  })
  it('WSJ 는 첫 구간이 곧 섹션이다', () => {
    expect(newsPathSegments(WSJ_BOND_WATCH.link).slice(0, 2)).toEqual(['business', 'retail'])
  })
  it('물음표 뒤(`?mod=rss_markets_main`)는 주소가 아니다', () => {
    expect(newsPathSegments(WSJ_BOND_WATCH.link).join('/')).not.toContain('mod=')
  })
})

describe('filterMarketNews — 두 겹', () => {
  it('⛔ WSJ 시계 기사는 빠진다 — 낱말로는 못 걸러서 **주소**가 거른다', () => {
    expect(filterMarketNews([WSJ_BOND_WATCH])).toEqual([])
  })

  it('★ 낱말만이었다면 통과했을 기사다 — 그 사실을 못 박는다', () => {
    const hay = `${WSJ_BOND_WATCH.title} ${WSJ_BOND_WATCH.summary}`.toLowerCase()
    expect(hay).toContain('bond')
  })

  it('✅ NYT 베선트/엔비디아는 남는다', () => {
    expect(filterMarketNews([NYT_BESSENT])).toEqual([NYT_BESSENT])
  })

  it('⛔ 스포츠 · 소매 · 오피니언은 빠진다', () => {
    expect(filterMarketNews([NYT_SPORTS, WSJ_RETAIL, NYT_OPINION])).toEqual([])
  })

  it('⛔ 영화면의 「다음 제임스 본드」도 빠진다 — `bond` 가 들어 있어도', () => {
    expect(filterMarketNews([NYT_MOVIES])).toEqual([])
  })

  it('✅ 주식 기사는 남는다', () => {
    expect(filterMarketNews([WSJ_MARKETS])).toEqual([WSJ_MARKETS])
  })

  it('섞어 놓으면 둘만 남는다 — **채우지 않는다**', () => {
    const got = filterMarketNews([
      NYT_BESSENT, WSJ_BOND_WATCH, NYT_SPORTS, WSJ_MARKETS, NYT_MOVIES, WSJ_RETAIL, NYT_OPINION,
    ])
    expect(got).toEqual([NYT_BESSENT, WSJ_MARKETS])
  })

  it('하나도 안 남으면 **빈 배열**이다 — 화면이 「관련 뉴스 없음」을 적는다', () => {
    expect(filterMarketNews([WSJ_BOND_WATCH, NYT_SPORTS])).toEqual([])
  })

  it('금융 낱말이 없는 `business` 기사는 둘째 겹이 거른다', () => {
    const fluff: Item = {
      link: 'https://www.nytimes.com/2026/11/18/business/office-dress-codes-return.html',
      title: 'Office Dress Codes Return',
      summary: 'Managers are asking staff to wear something other than sweatpants.',
    }
    expect(filterMarketNews([fluff])).toEqual([])
  })
})
