/*  ⚠ **별칭을 쓰면 안 되는 자리다.** `@/src/ui/*` 는 **앱마다 다른 곳**을 가리킨다 —
    `apps/web` 의 tsconfig 는 제 `src/ui`(옛 앱이 쓰는 사본)로, `apps/web-astryx` 의
    tsconfig 는 제 `src/ui` 로 읽는다. 이 시험은 `apps/web` 에서 도는데 **보는 것은
    astryx 쪽 조각**이라, 별칭으로 적으면 `pnpm test` 는 통과하고(vitest 는 별칭을
    `../web-astryx/src/ui` 로 돌려 둔다) **tsc 는 「모듈 없음」으로 깨진다**
    (실측 2026-11-24: 그 꼴로 여섯 줄이 빨갰다). ⇒ 경계를 넘을 때는 **상대 경로**다. */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { MAX_PICKS, groupState, togglePick } from '../../web-astryx/src/ui/data/picks'
import { type Point, type RangeKey, rangeFits } from '../../web-astryx/src/ui/chart/range'
import { fittingRanges, keepRange } from '../../web-astryx/src/ui/chart/windows'
//   문턱은 **셈 층의 정본**에서 온다 — 검사가 250/750 을 또 적으면 두 번째 정본이 된다.
import { WIN_1Y, WIN_3Y } from '@/lib/stats'

/* 체크칸과 창 칸의 **규칙** — 2026-11-20.
 *
 * ★★★ 이 파일이 지키는 것은 「무엇이 켜지나」가 아니라 **「안 켜질 때 까닭을 말하나」**다.
 *   앞 판은 일곱째 줄과 단위가 다른 줄에서 **조용히 `return`** 했고 체크칸은 켜진 채였다 —
 *   눌러도 아무 일이 안 나고 어디에도 까닭이 없었다. 조용한 거절은 결함이다.
 */

const ROOT = path.resolve(import.meta.dirname, '..')
const RANGES: readonly RangeKey[] = ['1M', '3M', '6M', 'YTD', '1Y', '3Y']

describe('상한 — **여섯**이고, 막힐 때 까닭이 있다', () => {
  it('수가 여섯이다 (색 칸 여덟에서 끌어오지 않는다)', () => {
    expect(MAX_PICKS).toBe(6)
  })

  const unit = () => '계약'
  const six = ['a', 'b', 'c', 'd', 'e', 'f']

  it('여섯까지는 는다', () => {
    const r = togglePick({picks: six.slice(0, 5), id: 'f', unitOf: unit, max: MAX_PICKS})
    expect(r.picks).toEqual(six)
    expect(r.note).toBeNull()
  })

  it('★ 일곱째는 **안 켜지고 까닭이 온다** — 조용히 무시하지 않는다', () => {
    const r = togglePick({picks: six, id: 'g', unitOf: unit, max: MAX_PICKS})
    expect(r.picks).toEqual(six)
    expect(r.note, '까닭 없이 거절했다').not.toBeNull()
    expect(r.note).toContain(String(MAX_PICKS))
  })

  it('켜진 줄은 언제나 꺼진다 — 상한이 찼어도', () => {
    const r = togglePick({picks: six, id: 'c', unitOf: unit, max: MAX_PICKS})
    expect(r.picks).toEqual(['a', 'b', 'd', 'e', 'f'])
    expect(r.note).toBeNull()
  })
})

describe('단위 — 한 그림에 하나이고, 갈아탈 때 **비운 것을 말한다**', () => {
  const unitOf = (id: string) => (id.startsWith('fut') ? '계약' : '억원')

  it('같은 단위는 그냥 는다', () => {
    const r = togglePick({picks: ['fut:a'], id: 'fut:b', unitOf, max: MAX_PICKS})
    expect(r.picks).toEqual(['fut:a', 'fut:b'])
    expect(r.note).toBeNull()
  })

  it('★ 다른 단위를 누르면 **그 줄 하나만** 남고 까닭이 온다', () => {
    const r = togglePick({picks: ['fut:a', 'fut:b'], id: 'cash:x', unitOf, max: MAX_PICKS})
    expect(r.picks).toEqual(['cash:x'])
    expect(r.note).not.toBeNull()
    expect(r.note).toContain('계약')
    expect(r.note).toContain('억원')
  })

  it('단위를 모르는 줄은 규칙을 안 건다 (거절도 비움도 없다)', () => {
    const r = togglePick({picks: ['fut:a'], id: 'z', unitOf: () => null, max: MAX_PICKS})
    expect(r.picks).toEqual(['fut:a', 'z'])
    expect(r.note).toBeNull()
  })

  it('보유 화면은 **전부 억원**이라 갈아타는 일이 없다', () => {
    const r = togglePick({picks: ['보험기금'], id: '외국인', unitOf: () => '억원', max: MAX_PICKS})
    expect(r.picks).toEqual(['보험기금', '외국인'])
    expect(r.note).toBeNull()
  })
})

describe('묶음 머리 — **세 가지** 상태', () => {
  it('하나도 안 켜짐 / 일부 / 전부', () => {
    expect(groupState(['a', 'b'], [])).toBe(false)
    expect(groupState(['a', 'b'], ['a'])).toBe('indeterminate')
    expect(groupState(['a', 'b'], ['a', 'b'])).toBe(true)
  })

  it('★ 일부만 켠 묶음이 **꺼진 것으로 안 그려진다**(앞 판의 결함)', () => {
    expect(groupState(['a', 'b', 'c'], ['b'])).not.toBe(false)
  })

  it('고를 것이 없는 묶음은 꺼짐이다 — 「전부 켜짐」이 아니다', () => {
    expect(groupState([], [])).toBe(false)
    expect(groupState([], ['a'])).toBe(false)
  })
})

/* ── 창 칸 — 못 채우는 창은 **지운다** ───────────────────────────────────── */

type Dump = {dates: string[]; series?: Record<string, Record<string, (number | null)[]>>}
const dump = (rel: string) =>
  JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')) as Dump & Record<string, never>

/** 그 덤프의 날짜축을 **값이 있는 점**으로 만든다(포지션은 누적이라 전 구간에 값이 있다). */
function points(dates: readonly string[]): Point[] {
  return dates.map((t, i) => ({t, v: i}))
}

describe('창 칸 — 자료가 못 채우면 안 내건다', () => {
  const fut = dump('public/data/flow_futures.json')
  const cash = dump('public/data/flow_daily.json') as unknown as {
    series: {dates: string[]}
  }
  const credit = dump('public/data/flow_credit.json')

  //   선물은 **기준점(2023-01-02) 앞이 `null`** 이다 — 그 모양을 그대로 흉내 낸다.
  const futPts: Point[] = fut.dates.map((t) => ({t, v: t >= '2023-01-02' ? 1 : null}))
  const cashPts = points(cash.series.dates)
  const creditPts = points(credit.dates)

  /*  ★★★ **못 박은 수를 쓰지 않는다 — 실측 2026-11-23.** 앞 판은 `947` 을 그대로 적었고
   *  그날 밤 예정 덤프가 돌아 하루가 늘자(1,689→1,690일 · 947→948) **고친 것이 없는데
   *  검사가 빨개졌다.** 이 검사가 지키려는 것은 「몇 개인가」가 아니라 **「어느 칸이 서나를
   *  가르는 문턱의 어느 쪽인가」**다 ⇒ 그 관계만 적는다. 수는 매일 는다. */
  it('창 칸을 가르는 **문턱의 어느 쪽인가** (수는 매일 늘어도 이 관계는 안 바뀐다)', () => {
    const futN = futPts.filter((p) => p.v != null).length
    //   3Y 는 750영업일을 쓴다 — 선물만 그 위, 나머지는 아래.
    expect(futN).toBeGreaterThanOrEqual(WIN_3Y)
    expect(cashPts.length).toBeLessThan(WIN_3Y)
    //   1Y 는 250영업일 — 현물은 겨우 넘고(그래서 1Y 는 서고 3Y 는 안 선다) 크레딧은 못 넘는다.
    expect(cashPts.length).toBeGreaterThanOrEqual(WIN_1Y)
    expect(creditPts.length).toBeLessThan(WIN_1Y)
    //   크레딧은 1M(20영업일)만 넘는다.
    expect(creditPts.length).toBeGreaterThanOrEqual(20)
    expect(creditPts.length).toBeLessThan(60)
  })

  it('국채선물 — 여섯 칸 전부', () => {
    expect(fittingRanges(RANGES, [futPts])).toEqual(['1M', '3M', '6M', 'YTD', '1Y', '3Y'])
  })

  it('국고 현물 — **3Y 가 없다**(250일)', () => {
    expect(fittingRanges(RANGES, [cashPts])).toEqual(['1M', '3M', '6M', 'YTD', '1Y'])
  })

  it('★ 크레딧 — **1M 하나**(29일). YTD 도 없다', () => {
    expect(fittingRanges(RANGES, [creditPts])).toEqual(['1M'])
  })

  it('⚠ `rangeFits` 혼자서는 YTD 를 **늘 참**이라 한다 — 그 구멍을 `fittingRanges` 가 막는다', () => {
    //   그 함수의 `span === 'ytd'` 가 덮는 비율을 안 보고 빠져나간다. 고친 것이 아니라
    //   **덧댄 것**이므로 이 시험이 그 사실을 적어 둔다(아래 줄이 깨지면 함수가 고쳐진 것이다).
    expect(rangeFits(creditPts, 'YTD')).toBe(true)
    expect(fittingRanges(['YTD'], [creditPts])).toEqual([])
  })

  it('★ 섞어 고르면 **교집합**이다', () => {
    expect(fittingRanges(RANGES, [futPts, cashPts])).toEqual(['1M', '3M', '6M', 'YTD', '1Y'])
    expect(fittingRanges(RANGES, [cashPts, creditPts])).toEqual(['1M'])
    expect(fittingRanges(RANGES, [futPts, cashPts, creditPts])).toEqual(['1M'])
  })

  it('고른 칸이 사라지면 **남은 것 중 가장 긴 것**으로 선다 — 그림을 안 비운다', () => {
    expect(keepRange('3Y', ['1M', '3M', '6M', 'YTD', '1Y'], RANGES)).toBe('1Y')
    expect(keepRange('3Y', ['1M'], RANGES)).toBe('1M')
    expect(keepRange('1Y', ['1M', '3M', '6M', 'YTD', '1Y'], RANGES)).toBe('1Y')
    expect(keepRange('1Y', [], RANGES)).toBeNull()
  })
})
