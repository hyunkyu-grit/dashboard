/*  ⚠ **별칭을 쓰면 안 되는 자리다.** `@/src/ui/*` 는 **앱마다 다른 곳**을 가리킨다 —
    `apps/web` 의 tsconfig 는 제 `src/ui`(옛 앱이 쓰는 사본)로, `apps/web-astryx` 의
    tsconfig 는 제 `src/ui` 로 읽는다. 이 시험은 `apps/web` 에서 도는데 **보는 것은
    astryx 쪽 조각**이라, 별칭으로 적으면 `pnpm test` 는 통과하고(vitest 는 별칭을
    `../web-astryx/src/ui` 로 돌려 둔다) **tsc 는 「모듈 없음」으로 깨진다**
    (실측 2026-11-24: 그 꼴로 여섯 줄이 빨갰다). ⇒ 경계를 넘을 때는 **상대 경로**다. */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { zeroDomain } from '../../web-astryx/src/ui/chart/domain'
import {
  LEND_WINDOWS,
  type LendWindow,
  dBalance,
  lendSeries,
  netFlow,
} from '../../web-astryx/app/(shell)/flow/holdings/_lend'

/* 대차 그림의 **불변식** — 2026-11-20.
 *
 * 이 파일이 지키는 것 넷:
 *   ① 덤프의 회계 항등식 `순증 = 신규 − 상환` (그리는 것과 **무관하게** 참이어야 한다)
 *   ② **그리는 막대가 Δ잔량**이라는 것(오너 결정) — 그리고 그 둘이 **다르다**는 측정
 *   ③ 자동으로 맞춘 값축이 **그린 점을 다 품는다**는 것
 *   ④ 창을 갈아도 **두 칸이 같이 움직인다**는 것(한 날의 수가 창마다 다르면 안 된다)
 *
 * ★★★ ①과 ②는 **같이** 있어야 뜻이 있다. ① 만 두면 「그러니 순증을 그리면 된다」로
 *   읽히고, ② 만 두면 「순증은 안 맞는 수였나」로 읽힌다. 둘 다 참이고 **서로 다른 수**다.
 */

const ROOT = path.resolve(import.meta.dirname, '..')
const read = (rel: string) =>
  JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')) as Record<string, never>

type Lending = {
  day: {date: string; chg: number; net: number; trade: number; repay: number}
  top: {code: string; name: string; sub: string}[]
  byDate: {rows: {date: string; label: string; values: number[]; total: number; sourceTotal: number}[]}
}
type Holdings = {
  lending: {
    dates: string[]
    unit: string
    balance: (number | null)[]
    trade: (number | null)[]
    repay: (number | null)[]
  }
}

const lending = () => read('public/data/flow_lending.json') as unknown as Lending
const holdings = () => read('public/data/flow_holdings.json') as unknown as Holdings

const near = (a: number, b: number) => Math.abs(a - b) < 1e-6

describe('① 덤프 항등식 — 순증 = 신규 − 상환', () => {
  it('`flow_lending.json` 의 날마다 **정확히** 성립한다', () => {
    const rows = lending().byDate.rows
    expect(rows.length, '대차 일별 줄이 없다').toBeGreaterThan(0)
    const bad = rows.filter((r) => {
      //   이 덤프는 상환을 **음수로** 싣는다 ⇒ 신규 + (−상환) 이 순증이다.
      const [trade, repay] = r.values as [number, number]
      return !near(trade + repay, r.total)
    })
    expect(bad.map((r) => r.date), '순증이 신규−상환과 다른 날').toEqual([])
  })

  it('머리 칸(`day`)도 같은 항등식을 지킨다', () => {
    const d = lending().day
    expect(near(d.trade - d.repay, d.net), `${d.date}: ${d.trade} − ${d.repay} ≠ ${d.net}`).toBe(
      true,
    )
  })

  it('★ 그런데 그 순증은 **Δ잔량이 아니다** — 같은 날 덤프가 둘을 나란히 싣는다', () => {
    const d = lending().day
    //   `chg` 는 잔량의 하루 변화, `net` 은 신규−상환. 둘이 같으면 이 레인의 결정이
    //   근거를 잃는다 ⇒ 그때는 이 시험이 **빨개져서** 사람을 부른다.
    expect(near(d.chg, d.net), '둘이 같아졌다 — 막대를 Δ잔량으로 두는 까닭을 다시 보라').toBe(
      false,
    )
  })
})

describe('② 그리는 막대는 Δ잔량이다', () => {
  it('`dBalance` 가 잔량의 **하루 차**다 (첫 칸은 `null`)', () => {
    expect(dBalance([10, 12, null, 20])).toEqual([null, 2, null, null])
    const xs = holdings().lending.balance
    const d = dBalance(xs)
    expect(d[0]).toBeNull()
    for (let i = 1; i < xs.length; i++) {
      const a = xs[i]
      const b = xs[i - 1]
      if (a == null || b == null) continue
      expect(d[i], `${i}번째 칸`).toBeCloseTo(a - b, 6)
    }
  })

  it('`lendSeries` 가 **그 배열을** 막대로 내놓는다', () => {
    const L = holdings().lending
    const cut = lendSeries(L, '40D', L.unit)
    const full = dBalance(L.balance)
    const want = L.dates.slice(-40)
    expect(cut.dates).toEqual(want)
    cut.dates.forEach((t, k) => {
      const i = L.dates.indexOf(t)
      expect(cut.dBalance[k], `${t}`).toEqual(full[i])
      expect(cut.balance[k], `${t}`).toEqual(L.balance[i])
    })
  })

  it('★ 막대(Δ잔량)와 순증은 **실제로 다르다** — 맞는 날이 절반도 안 된다', () => {
    const L = holdings().lending
    const cut = lendSeries(L, '40D', L.unit)
    let same = 0
    let pairs = 0
    cut.dates.forEach((t, k) => {
      const i = L.dates.indexOf(t)
      const net = netFlow(L.trade[i] ?? null, L.repay[i] ?? null)
      const d = cut.dBalance[k]
      if (net == null || d == null) return
      pairs += 1
      if (near(d, net)) same += 1
    })
    expect(pairs).toBe(40)
    /*  ★★★ **못 박은 수를 쓰지 않는다 — 실측 2026-11-23(이 세션에서 두 번째다).**
     *  앞 판은 `toBe(13)` 이었고 예정 덤프가 한 번 돌자 **12 가 되어 고친 것 없이
     *  빨개졌다**(`guards/flow-picks.test.ts` 의 `toBe(947)` 과 같은 병이다 — 창이
     *  하루 밀리면 들고 나는 날이 갈린다).
     *  지키려는 것은 「열셋」이 아니라 **「둘은 화해하지 않는다」**다 ⇒ 그것만 적는다.
     *  덤프가 진짜로 고쳐져 둘이 맞기 시작하면 이 줄은 **그때** 빨개진다. */
    expect(same).toBeLessThan(pairs / 2)
    expect(same).toBeGreaterThan(0)
  })

  it('말풍선이 **내역 셋**을 그대로 든다 — 그리지 않았다고 잃지 않는다', () => {
    const L = holdings().lending
    const cut = lendSeries(L, '40D', L.unit)
    const at = cut.dates[cut.dates.length - 1] as string
    const rows = cut.tipAt(at)
    expect(rows.map((r) => r.name)).toEqual([
      '신규 (대차거래)',
      '상환 (대차상환)',
      '순증 (신규−상환)',
    ])
    for (const r of rows) expect(r.value).toContain(L.unit)
    //   창 밖의 날은 줄이 없다(0 을 지어내지 않는다).
    expect(cut.tipAt('1999-01-01')).toEqual([])
  })

  it('⛔ **종목별 일별 이력이 덤프에 없다** — 그래서 대상 고르개가 없다(오너 결정 1)', () => {
    const d = lending()
    expect(d.top.length).toBe(12)
    //   종목 줄 어디에도 **수의 배열**이 없다 = 그릴 선이 없다. 파일을 통째로 걷는다.
    const arrays: string[] = []
    const walk = (v: unknown, at: string) => {
      if (Array.isArray(v)) {
        if (v.length > 2 && v.every((x) => x == null || typeof x === 'number')) arrays.push(at)
        v.forEach((x, i) => walk(x, `${at}[${i}]`))
        return
      }
      if (v && typeof v === 'object') {
        for (const [k, x] of Object.entries(v)) walk(x, `${at}.${k}`)
      }
    }
    walk(d.top, 'top')
    expect(arrays, '종목 줄에 일별 계열이 생겼다면 고르개를 되살려라').toEqual([])
  })
})

describe('③ 자동으로 맞춘 값축이 그린 점을 다 품는다', () => {
  it('0 을 **반드시** 품는다 — 값이 전부 한쪽 부호여도', () => {
    const r = zeroDomain([-3.0, -2.6, -2.8])
    expect(r).not.toBeNull()
    expect((r as {minValue: number}).minValue).toBeLessThan(0)
    expect((r as {maxValue: number}).maxValue).toBeGreaterThanOrEqual(0)
  })

  it('값이 하나도 없으면 `null` — 범위를 지어내지 않는다', () => {
    expect(zeroDomain([])).toBeNull()
    expect(zeroDomain([null, undefined, Number.NaN])).toBeNull()
  })

  it('전부 0 이어도 **빈 범위를 안 준다**', () => {
    const r = zeroDomain([0, 0, 0])
    expect(r).not.toBeNull()
    const {minValue, maxValue} = r as {minValue: number; maxValue: number}
    expect(maxValue).toBeGreaterThan(minValue)
  })

  it('★ 실제 자료에서 **창마다** 그린 점이 전부 범위 안이다', () => {
    const L = holdings().lending
    for (const w of LEND_WINDOWS) {
      const cut = lendSeries(L, w.id, L.unit)
      for (const key of ['balance', 'dBalance'] as const) {
        const vs = cut[key]
        const r = zeroDomain(vs)
        expect(r, `${w.id}/${key}: 범위를 못 잡았다`).not.toBeNull()
        const {minValue, maxValue} = r as {minValue: number; maxValue: number}
        for (const v of vs) {
          if (v == null) continue
          expect(v, `${w.id}/${key}: ${v} 가 [${minValue}, ${maxValue}] 밖`).toBeGreaterThanOrEqual(
            minValue,
          )
          expect(v).toBeLessThanOrEqual(maxValue)
        }
      }
    }
  })
})

describe('④ 창을 갈면 **두 칸이 같이** 움직인다', () => {
  it('날짜축이 하나다 — 잔량과 Δ잔량의 길이가 늘 같다', () => {
    const L = holdings().lending
    for (const w of LEND_WINDOWS) {
      const cut = lendSeries(L, w.id, L.unit)
      expect(cut.balance.length, w.id).toBe(cut.dates.length)
      expect(cut.dBalance.length, w.id).toBe(cut.dates.length)
    }
  })

  it('★ **한 날의 수는 창에 안 달렸다** — 창을 넓혀도 같은 날의 두 칸이 같은 수다', () => {
    const L = holdings().lending
    const cuts = LEND_WINDOWS.map((w) => ({
      id: w.id as LendWindow,
      cut: lendSeries(L, w.id, L.unit),
    }))
    const base = cuts[0] as (typeof cuts)[number]
    for (const other of cuts.slice(1)) {
      for (const [k, t] of base.cut.dates.entries()) {
        const j = other.cut.dates.indexOf(t)
        expect(j, `${other.id} 에 ${t} 가 없다`).toBeGreaterThanOrEqual(0)
        expect(other.cut.balance[j], `${t} 잔량`).toEqual(base.cut.balance[k])
        expect(other.cut.dBalance[j], `${t} Δ잔량`).toEqual(base.cut.dBalance[k])
      }
    }
  })

  it('창이 넓어질수록 점이 는다 — `40D ⊂ 3M ⊂ 1Y`', () => {
    const L = holdings().lending
    const n = (w: LendWindow) => lendSeries(L, w, L.unit).dates.length
    expect(n('40D')).toBe(40)
    expect(n('3M')).toBeGreaterThan(n('40D'))
    expect(n('1Y')).toBeGreaterThan(n('3M'))
  })
})
