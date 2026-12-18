import { describe, expect, it } from 'vitest'

import {
  CHG_DAYS,
  CREDIT_SECTORS,
  FINGERPRINT_DAYS,
  type FlowCashDump,
  type FlowCreditDump,
  type FlowFuturesDump,
  type FlowPdDump,
  GROUP_CASH,
  GROUP_CREDIT,
  GROUP_FUT,
  flowPanelA,
  flowRow,
} from '@/lib/flowpanel'
import { POSITION_ANCHOR } from '@/lib/stats'

/* Flow Panel A 자료 층 — **심은 결함에 빨개지는지** 먼저 본다(`CLAUDE.md`).
 *
 * 여기서 지키는 명세의 사실들:
 *   ① 1Y·3Y 는 **포지션** 백분위다 — 흐름이 아니다
 *   ② 5D % 는 분모가 1년 최대 |P| 의 5% 미만이면 `-`
 *   ③ 지문은 60칸이고 칠은 그 줄의 1년 |f| 안에서 네 단계, **중립은 `null`**
 *   ④ 격차 줄은 **포지션의 차**다(흐름의 차가 아니다)
 *   ⑤ 묶음 셋과 선물 줄 다섯을 명세가 글자로 적었다
 *   ⑥ 크레딧은 섹터마다 **20일 순매수 1위** 주체 한 줄
 */

const days = (n: number): string[] => {
  //   기준점(2023-01-02)부터 하루씩. 영업일 흉내는 안 낸다 — 이 시험이 묻는 것이 아니다.
  const out: string[] = []
  const d = new Date('2023-01-02T00:00:00Z')
  for (let i = 0; i < n; i++) {
    out.push(d.toISOString().slice(0, 10))
    d.setUTCDate(d.getUTCDate() + 1)
  }
  return out
}

describe('flowRow — 줄 하나', () => {
  it('누적은 **기준점부터의 포지션**이고 1Y·3Y 는 그 포지션의 자리다', () => {
    const n = 800
    const r = flowRow({
      id: 'x',
      group: 'g',
      label: 'l',
      unit: '계약',
      dates: days(n),
      values: Array.from({ length: n }, () => 1),
    })
    expect(r.position).toBe(n)
    expect(r.p1y).toBe(100)
    expect(r.p3y).toBe(100)
  })

  it('★ 1Y 는 **흐름**이 아니라 포지션을 본다 — 둘이 갈리는 계열로 가른다', () => {
    //   흐름은 오늘 바닥(1)인데 포지션은 오늘이 꼭대기다.
    const n = 300
    const flows = Array.from({ length: n }, (_, i) => (i < n - 1 ? 100 : 1))
    const r = flowRow({
      id: 'x',
      group: 'g',
      label: 'l',
      unit: '계약',
      dates: days(n),
      values: flows,
    })
    expect(r.p1y).toBe(100)
  })

  it('창이 안 차면 3Y 가 `null` — 0 이 아니다', () => {
    const n = 23
    const r = flowRow({
      id: 'x',
      group: 'g',
      label: 'l',
      unit: '억원',
      dates: days(n),
      values: Array.from({ length: n }, (_, i) => i + 1),
    })
    expect(r.p3y).toBeNull()
  })

  it('5D Chg 는 **포지션의 차**다', () => {
    const n = 20
    const r = flowRow({
      id: 'x',
      group: 'g',
      label: 'l',
      unit: '계약',
      dates: days(n),
      values: Array.from({ length: n }, () => 10),
    })
    expect(r.chg5).toBe(10 * CHG_DAYS)
  })

  it('5D % 는 분모가 **1년 최대 |P| 의 5% 미만**이면 `null` (명세 가드)', () => {
    const n = 30
    const values = Array.from({ length: n }, (_, i) => (i < n - CHG_DAYS ? 0 : 1000))
    const r = flowRow({ id: 'x', group: 'g', label: 'l', unit: '계약', dates: days(n), values })
    expect(r.chg5).toBe(1000 * CHG_DAYS)
    expect(r.pct5).toBeNull()
  })

  it('5D % 가 **설 때는 선다**', () => {
    const n = 30
    const r = flowRow({
      id: 'x',
      group: 'g',
      label: 'l',
      unit: '계약',
      dates: days(n),
      values: Array.from({ length: n }, () => 10),
    })
    expect(r.pct5).toBeCloseTo(20, 6)
  })

  it('지문은 60칸이고 **중립은 `null`** 이다 — 0 단계가 아니다', () => {
    const n = 100
    const values = Array.from({ length: n }, (_, i) => (i % 10 === 0 ? 0 : i))
    const r = flowRow({ id: 'x', group: 'g', label: 'l', unit: '계약', dates: days(n), values })
    expect(r.fingerprint).toHaveLength(FINGERPRINT_DAYS)
    expect(r.fingerprint.at(-1)?.date).toBe(days(n).at(-1))
    expect(r.fingerprint.find((c) => c.flow === 0)?.step).toBeNull()
    expect(Math.max(...r.fingerprint.map((c) => c.step ?? -1))).toBe(3)
  })

  it('0 인 날은 연속을 끊는다 — `lib/stats.ts` 와 같은 정의', () => {
    const r = flowRow({
      id: 'x',
      group: 'g',
      label: 'l',
      unit: '억원',
      dates: days(4),
      values: [5, 5, 0, 5],
    })
    expect(r.streak).toBe(1)
  })

  it('롤 꼬리표는 **지문 창에 겹칠 때만** 선다', () => {
    const n = 100
    const values = Array.from({ length: n }, () => 1)
    const a = flowRow({
      id: 'a',
      group: 'g',
      label: 'l',
      unit: '계약',
      dates: days(n),
      values,
      rolls: Array.from({ length: n }, (_, i) => i < 5),
    })
    const b = flowRow({
      id: 'b',
      group: 'g',
      label: 'l',
      unit: '계약',
      dates: days(n),
      values,
      rolls: Array.from({ length: n }, (_, i) => i > n - 3),
    })
    expect(a.roll).toBe(false)
    expect(b.roll).toBe(true)
  })
})

/* ── 묶기 ─────────────────────────────────────────────────────────────────── */

const D = days(40)
const first = D[0] as string
const last = D.at(-1) as string

const fut: FlowFuturesDump = {
  generated: '',
  unit: '계약',
  source: { table: 'T', rollTable: 'R', rows: 0, dates: D.length, min: first, max: last },
  dates: D,
  groups: ['외국인', '금융투자', '은행'],
  series: {
    '3선': { 외국인: D.map(() => 1), 금융투자: D.map(() => 2), 은행: D.map(() => 3) },
    '10선': { 외국인: D.map(() => 5), 금융투자: D.map(() => 6), 은행: D.map(() => 7) },
  },
  expiries: [],
  absent: [],
}

const cash: FlowCashDump = {
  unit: '억원',
  asof: last,
  source: { table: 'C', dates: D.length, min: first, max: last },
  series: {
    from: first,
    to: last,
    days: D.length,
    dates: D,
    rows: [
      { investor: '외국인', values: D.map(() => 10) },
      { investor: '은행', values: D.map(() => 20) },
      { investor: '보험+기금', values: D.map(() => 30) },
      { investor: '자산운용(공모)', values: D.map(() => 40) },
      { investor: '자산운용(사모)', values: D.map(() => 5) },
      { investor: '정부', values: D.map(() => 1) },
    ],
  },
}

const pd: FlowPdDump = {
  unit: '억원',
  source: { table: 'P' },
  basis: {
    split: { value: '둘이 나눠 받는다', kind: '사실' },
    share: { value: 0.6, kind: '가정' },
    supplyDefn: '경쟁+비경쟁',
  },
  rows: D.map((date) => ({ date, fiFlow: 100, bkFlow: 200, fiAdj: 111, bkAdj: 222 })),
}

const cre: FlowCreditDump = {
  generated: '',
  unit: '억원',
  source: { table: 'K', side: '순매수', rows: 0, dates: D.length, min: first, max: last },
  dates: D,
  sectors: [...CREDIT_SECTORS, '국채'],
  sectorTotal: '합계',
  groups: ['외국인', '은행'],
  investorTotal: '전체',
  nameMap: [{ spec: '공사채', source: '특수채', note: 'n' }],
  caveats: ['c'],
  absent: [],
  series: Object.fromEntries(
    [...CREDIT_SECTORS, '국채'].map((s) => [
      s,
      //   은행이 최근 20일에 더 샀다 ⇒ `매수 상위` 는 은행을 고른다.
      { 외국인: D.map(() => 1), 은행: D.map(() => 9), 전체: D.map(() => 10) },
    ]),
  ),
}

describe('flowPanelA — 묶기', () => {
  it('명세가 적은 **묶음 셋**과 선물 줄 다섯이 선다', () => {
    const p = flowPanelA({ futures: fut, cash, pd, credit: cre })
    expect(p.groups).toEqual([GROUP_FUT, GROUP_CASH, GROUP_CREDIT])
    expect(p.rows.filter((r) => r.group === GROUP_FUT).map((r) => r.label)).toEqual([
      '외국인 3선',
      '외국인 10선',
      '외국인 10선−3선 격차',
      '금융투자 3선',
      '금융투자 10선',
    ])
  })

  it('격차 줄은 **포지션의 차**다 — 흐름의 차가 아니다', () => {
    const p = flowPanelA({ futures: fut, cash: null, pd: null, credit: null })
    const g = p.rows.find((r) => r.id === 'fut:gap:외국인')
    expect(g?.position).toBe(4 * D.length)
    //   격차의 **일별 변화**가 흐름 칸이라 첫날은 못 잰다 ⇒ 연속이 하루 짧다.
    expect(g?.streak).toBe(D.length - 1)
  })

  it('PD 를 켜면 금융투자·은행이 **보정 계열**이고, 끄면 유통이다', () => {
    const on = flowPanelA({ futures: null, cash, pd, credit: null, pdOn: true })
    const off = flowPanelA({ futures: null, cash, pd, credit: null, pdOn: false })
    expect(on.rows.find((r) => r.label.startsWith('금융투자'))?.position).toBe(111 * D.length)
    expect(off.rows.find((r) => r.label.startsWith('금융투자'))?.position).toBe(100 * D.length)
    //   이름이 **무엇을 보고 있는지** 말한다 — 안 적으면 두 수가 같아 보인다.
    expect(on.rows.some((r) => r.label === '금융투자 (PD 보정)')).toBe(true)
    expect(off.rows.some((r) => r.label === '금융투자')).toBe(true)
  })

  it('자산운용은 **공모+사모 합**이다', () => {
    const p = flowPanelA({ futures: null, cash, pd, credit: null })
    expect(p.rows.find((r) => r.label === '자산운용')?.position).toBe((40 + 5) * D.length)
  })

  it('크레딧은 섹터마다 **20일 순매수 1위** 주체 한 줄이고, 매도 상위면 뒤집힌다', () => {
    const buy = flowPanelA({ futures: null, cash: null, pd: null, credit: cre })
    const sell = flowPanelA({
      futures: null,
      cash: null,
      pd: null,
      credit: cre,
      creditMode: 'top-sell',
    })
    expect(buy.rows.map((r) => r.label)).toEqual(CREDIT_SECTORS.map((s) => `${s} · 은행`))
    expect(sell.rows.map((r) => r.label)).toEqual(CREDIT_SECTORS.map((s) => `${s} · 외국인`))
    //   명세의 섹터 넷만 — 원천의 `국채`·`합계` 는 안 세운다.
    expect(buy.rows).toHaveLength(CREDIT_SECTORS.length)
  })

  it('PD 가정을 **갈라진 채로** 들고 간다 — 화면이 툴팁에 글자로 싣는다', () => {
    const p = flowPanelA({ futures: null, cash, pd, credit: null })
    expect(p.pdOn).toBe(true)
    expect(p.pdBasis?.split.kind).toBe('사실')
    expect(p.pdBasis?.share.kind).toBe('가정')
    expect(flowPanelA({ futures: null, cash, pd: null, credit: null }).pdBasis).toBeNull()
  })

  it('기준점을 **화면이 적을 수 있게** 싣는다', () => {
    expect(flowPanelA({ futures: fut, cash: null, pd: null, credit: null }).anchor).toBe(
      POSITION_ANCHOR,
    )
  })

  it('덤프가 없으면 빈 판을 준다 — 터지지 않는다', () => {
    const p = flowPanelA({ futures: null, credit: null, cash: null, pd: null })
    expect(p.rows).toEqual([])
    expect(p.groups).toEqual([])
  })
})
