import {describe, expect, it} from 'vitest'
import bt from './__fixtures__/backtest.json'
import sim from './__fixtures__/simulate.json'
import dv01fx from './__fixtures__/dv01.json'
import {
  type BacktestResult,
  type SimResult,
  avgGrossDv01Won,
  backtestWaterfallParts,
  casePartRows,
  engineDv01Won,
  hasColumn,
  pnlParts,
  rateTotal,
  reconCoverage,
  reconDayRows,
  reconWindowSummary,
  shortEndFrozen,
  simWaterfallParts,
  thetaTotal,
  waterfallBars,
} from './scenariopnl'
import fs from 'node:fs'
import path from 'node:path'
import {type ExpandLeg, isNeutral, legNotionals} from './scenariobook'
import * as book from './scenariobook'

/* **패리티 — 화면에 선 수가 엔진이 낸 수와 같은가.**
 *
 * 붙박이는 2026-11-23 감사가 실제로 돌린 응답이다(`lib/__fixtures__/`):
 *   백테스트 북 다섯(a~e) × 창 둘(W1·W2) · 시뮬 북 셋 × 케이스 넷.
 * 민평 MySQL 이 끊겨 있어도 이 시험은 돈다 — 그래서 붙박이로 떠 두었다.
 *
 * ★ 허용오차는 오너가 준 것: **손익 0.5 만원 · DV01 0.01 만원/bp**. 여기서는 더 좁게
 *   0.01 만원으로 재는데, 옮겨 적기만 하므로 **딱 맞아야** 하기 때문이다.
 */
const MAN = 10_000
const EPS = 0.01 // 만원
const EPS_DV01 = 0.01 // 만원/bp

const BOOKS = bt as unknown as Record<string, BacktestResult & {identical?: boolean}>
const SIMS = sim as unknown as Record<string, {cases: Record<string, SimResult & {identical?: boolean}>}>
/*  옛  응답 — **지운 경로의 증거**로만 남는다(아래 「달랐다」 시험). */
type OldDv01 = {legs: {tenor: string; dv01: number; notional: number | null}[]}
const DV01 = dv01fx as unknown as Record<string, OldDv01>

const man = (won: number | null | undefined) => (won == null ? null : won / MAN)
const names = Object.keys(BOOKS)

describe('엔진과 Argus 는 **같은 바이트**를 본다', () => {
  it('아홉 번의 백테스트가 :8200 과 BFF 에서 md5 가 같았다', () => {
    expect(names.length).toBeGreaterThanOrEqual(8)
    for (const k of names) expect(BOOKS[k]?.identical, k).toBe(true)
  })
  it('시뮬 열둘도 같았다', () => {
    let n = 0
    for (const b of Object.values(SIMS)) {
      for (const [c, r] of Object.entries(b.cases)) {
        expect(r.identical, c).toBe(true)
        n += 1
      }
    }
    expect(n).toBeGreaterThanOrEqual(12)
  })
})

describe('줄별 분해 — 부분의 합이 합계다', () => {
  it.each(names)('%s · 줄마다 캐리+조달+롤다운+풀투파+금리+개시 = 합계', (k) => {
    const res = BOOKS[k] as BacktestResult
    for (const r of pnlParts(res)) {
      if (r.total == null) continue
      const sum =
        (r.carry ?? 0) + (r.funding ?? 0) + (r.rolldown ?? 0) + (r.pullToPar ?? 0) +
        (r.rate ?? 0) + (r.startup ?? 0)
      expect(Math.abs(man(sum - r.total) as number), `${k} ${r.name}`).toBeLessThan(EPS)
    }
  })

  it.each(names)('%s · 줄 합계가 북 손익이다', (k) => {
    const res = BOOKS[k] as BacktestResult
    const sum = pnlParts(res)
      .filter((r) => !r.leg && r.id !== '__total')
      .reduce((s, r) => s + (r.total ?? 0), 0)
    expect(Math.abs(man(sum - (res.pnl ?? 0)) as number), k).toBeLessThan(EPS)
  })

  it.each(names)('%s · 「북 합계」 줄이 KPI 셋과 같다', (k) => {
    const res = BOOKS[k] as BacktestResult
    const tot = pnlParts(res).find((r) => r.id === '__total')
    expect(tot).toBeDefined()
    expect(Math.abs(man((tot?.rate ?? 0) - rateTotal(res)) as number)).toBeLessThan(EPS)
    const theta =
      (tot?.carry ?? 0) + (tot?.funding ?? 0) + (tot?.rolldown ?? 0) +
      (tot?.pullToPar ?? 0) + (tot?.startup ?? 0)
    expect(Math.abs(man(theta - thetaTotal(res)) as number)).toBeLessThan(EPS)
  })

  it.each(names)('%s · 낙폭 기여의 합이 최대 낙폭이다', (k) => {
    const res = BOOKS[k] as BacktestResult
    const dd = res.lines.filter((l) => l.dd_contribution != null)
    if (dd.length === 0) return
    const sum = dd.reduce((s, l) => s + (l.dd_contribution ?? 0), 0)
    expect(Math.abs(man(sum - res.max_drawdown) as number), k).toBeLessThan(EPS)
  })
})

describe('⛔ 없는 것은 **n/a** 다 — 0 이 아니다', () => {
  it('선물 줄의 캐리·롤다운은 null 이다 (엔진 `lines[]` 는 0 으로 접는다)', () => {
    const res = BOOKS['W1/e_twelve'] as BacktestResult
    const fut = pnlParts(res).find((r) => r.id === 'FUT:3Y')
    expect(fut, '선물 줄이 붙박이에 있어야 한다').toBeDefined()
    expect(fut?.carry).toBeNull()
    expect(fut?.rolldown).toBeNull()
    expect(fut?.total).not.toBeNull()
    //   같은 줄을 엔진의 `lines[]` 에서 읽으면 **0** 이다 — 그래서 저기서 안 읽는다.
    const ln = res.lines.find((l) => l.id === 'FUT:3Y')
    expect(ln?.carry).toBe(0)
  })

  it('스왑 줄의 조달·풀투파는 null 이다', () => {
    const res = BOOKS['W1/a_outright_6M_pay'] as BacktestResult
    const row = pnlParts(res).find((r) => !r.leg)
    expect(row?.funding).toBeNull()
    expect(row?.pullToPar).toBeNull()
  })
})

describe('조달과 풀투파는 **접히지 않는다**', () => {
  it('채권 줄의 조달이 제 칸에 선다 (lines[] 는 캐리에 더해 버린다)', () => {
    const res = BOOKS['W1/d_bond_vs_irs'] as BacktestResult
    const bondPos = res.positions.find((p) => p.kind === 'cashbond')
    const row = pnlParts(res).find((r) => r.id === bondPos?.id && !r.leg)
    expect(bondPos?.funding).not.toBeNull()
    expect(row?.funding).toBe(bondPos?.funding)
    expect(row?.carry).toBe(bondPos?.carry)
    expect(row?.pullToPar).toBe(bondPos?.pullToPar)
    //   엔진의 접힌 판과 **다르다**는 것이 이 시험의 요점이다.
    const ln = res.lines.find((l) => l.id === bondPos?.id)
    expect(ln?.carry).not.toBe(bondPos?.carry)
    expect(Math.abs((ln?.carry ?? 0) - ((bondPos?.carry ?? 0) + (bondPos?.funding ?? 0))))
      .toBeLessThan(1)
  })
})

describe('평행/기울기는 **한 줄이라도** 있으면 센다', () => {
  it('열두 줄 북에서 둘만 갈려 있어도 열이 선다', () => {
    const rows = pnlParts(BOOKS['W1/e_twelve'] as BacktestResult)
    const got = rows.filter((r) => !r.leg && r.rateParallel != null)
    expect(got.length).toBeGreaterThan(0)
    expect(got.length).toBeLessThan(rows.filter((r) => !r.leg).length)
    expect(hasColumn(rows, 'rateParallel')).toBe(true)
  })
  it('갈린 줄은 평행+기울기 = 금리 이동', () => {
    for (const k of names) {
      for (const r of pnlParts(BOOKS[k] as BacktestResult)) {
        if (r.rateParallel == null || r.rateSlope == null || r.rate == null) continue
        expect(Math.abs(man(r.rateParallel + r.rateSlope - r.rate) as number), `${k} ${r.name}`)
          .toBeLessThan(EPS)
      }
    }
  })
})

describe('DV01 — 화면에 **엔진이 체결한 수 하나**만 선다', () => {
  /* ⛔⛔ **실행 전 추정을 없앴다 — 2026-11-23 둘째 판.**
   *   첫 판은 `/api/dv01/{id}`(기준일 커브)로 추정을 적고 이름표를 달았다. 그래도 한
   *   칸에 두 수가 선다. 진입일 커브의 DV01 을 주는 입구가 엔진에 **없어서**
   *   (`main.py:592` 질의 인자 없음 · `instruments.py:559` `pvbp: 0.0` 플레이스홀더)
   *   실행 전 칸은 **수가 없다**(「실행 후 확정」).
   */
  const ASTRYX = path.join(
    __dirname, '..', '..', 'web-astryx', 'app', '(shell)', 'risk',
  )
  const read = (...f: string[]) => fs.readFileSync(path.join(ASTRYX, ...f), 'utf8')

  it('북 패널이 `/api/v2/dv01` 을 **안 부른다**', () => {
    for (const f of [['_book', 'BookPanel.tsx'], ['backtest', '_Book.tsx'], ['sim', '_Sim.tsx']]) {
      expect(read(...f), f.join('/')).not.toContain('/api/v2/dv01')
    }
  })

  it('기준일 커브 추정 함수가 **모듈에서 사라졌다**', () => {
    for (const dead of ['grossDv01Won', 'netDv01Won', 'legSizes']) {
      expect(Object.keys(book)).not.toContain(dead)
    }
  })

  it('실행 전 칸의 글자는 「실행 후 확정」이다 — 수가 아니다', () => {
    expect(read('_book', 'BookPanel.tsx')).toContain('실행 후 확정')
  })

  it.each(names)('%s · 평균 DV01 은 줄별 **체결** DV01 의 평균이다', (k) => {
    const res = BOOKS[k] as BacktestResult
    const per = res.positions.map((p) => engineDv01Won(p)?.gross ?? 0).filter((v) => v > 0)
    if (per.length === 0) {
      expect(avgGrossDv01Won(res)).toBeNull()
      return
    }
    const mean = per.reduce((a, b) => a + b, 0) / per.length
    expect(Math.abs(man(mean - (avgGrossDv01Won(res) as number)) as number)).toBeLessThan(EPS_DV01)
  })

  it('체결 총 DV01 이 감사의 수 그대로다 — 49.52 / 1,728.68 / 930.38', () => {
    const got = (key: string, id: string) => {
      const p = (BOOKS[key] as BacktestResult).positions.find((x) => x.id === id)
      return man(engineDv01Won(p!)?.gross as number) as number
    }
    expect(got('W1/a_outright_6M_pay', '6M')).toBeCloseTo(49.52, 2)
    expect(got('W1/b_curve_2Y10Y', '2Y-10Y')).toBeCloseTo(1728.68, 2)
    expect(got('W1/c_fly_2Y5Y10Y', '2Y-5Y-10Y')).toBeCloseTo(930.38, 2)
  })

  it('커브·플라이의 **체결** 순 DV01 이 0 이다 (중립이라고 불러도 된다)', () => {
    for (const k of names) {
      for (const p of (BOOKS[k] as BacktestResult).positions) {
        const d = engineDv01Won(p)
        if (!d || (p.legs?.length ?? 0) < 2) continue
        expect(Math.abs(man(d.net) as number), `${k} ${p.label}`).toBeLessThan(EPS_DV01)
        expect(isNeutral(d.net)).toBe(true)
      }
    }
  })

  /*  ★ **빨강-먼저의 증거를 수로 남긴다.** 옛 경로가 적던 수를 여기서 다시 지어
      체결값과 견준다 — 둘이 다르다는 것이 그 경로를 지운 까닭이다. */
  it('⛔ 옛 기준일-커브 추정은 체결값과 **달랐다** (그래서 지웠다)', () => {
    const old = (sid: string) => {
      const p = DV01[sid] as OldDv01
      return (
        p.legs.reduce(
          (t, l) => t + Math.abs(l.dv01 * 1e10 * ((l.notional ?? 100) / 100) * 1e-4),
          0,
        ) / MAN
      )
    }
    const booked = (key: string, id: string) => {
      const p = (BOOKS[key] as BacktestResult).positions.find((x) => x.id === id)
      return man(engineDv01Won(p!)?.gross as number) as number
    }
    expect(old('6M')).toBeCloseTo(49.37, 2)
    expect(old('2Y-10Y')).toBeCloseTo(1668.91, 2)
    expect(old('2Y-5Y-10Y')).toBeCloseTo(909.59, 2)
    //   셋 다 허용오차(0.01 만원/bp)를 넘는다 — 한 칸에 둘을 세울 수 없다.
    expect(Math.abs(old('6M') - booked('W1/a_outright_6M_pay', '6M'))).toBeGreaterThan(EPS_DV01)
    expect(Math.abs(old('2Y-10Y') - booked('W1/b_curve_2Y10Y', '2Y-10Y'))).toBeGreaterThan(EPS_DV01)
    expect(
      Math.abs(old('2Y-5Y-10Y') - booked('W1/c_fly_2Y5Y10Y', '2Y-5Y-10Y')),
    ).toBeGreaterThan(EPS_DV01)
  })
})

describe('다리 명목은 `expand` 가 **진입일 커브**에서 준다 (1h)', () => {
  /*  실측 2026-11-23 · `POST /api/instruments/expand`
      `{seriesId:'2Y-10Y', direction:1, notional:1e10, baseDate:'2025-11-11'}`
      → 10Y 10,000,000,000 · 2Y 44,516,767,204.04 — **체결 명목과 같다**. */
  const EXPANDED: ExpandLeg[] = [
    {id: '2Y-10Y#0', tenor: '10Y', notional: 10_000_000_000, direction: -1, pvbp: 8_643_382.804965},
    {id: '2Y-10Y#1', tenor: '2Y', notional: 44_516_767_204.04252, direction: 1, pvbp: 8_643_382.804965},
  ]

  it('붙박이의 **체결** 명목과 같다', () => {
    const p = (BOOKS['W1/b_curve_2Y10Y'] as BacktestResult).positions[0]
    const booked = new Map((p?.legs ?? []).map((l) => [l.tenor, l.notional]))
    for (const l of legNotionals(EXPANDED, 1e10, 1e10)) {
      expect(l.notionalWon, l.tenor).toBeCloseTo(booked.get(l.tenor) as number, 0)
    }
  })

  it('명목은 **선형**이라 비율로 늘린다 — 요청을 다시 안 한다', () => {
    const half = legNotionals(EXPANDED, 1e10, 5e9)
    expect(half[1]?.notionalWon).toBeCloseTo(44_516_767_204.04252 / 2, 2)
  })

  it('다리가 하나면 **안 적는다** — 친 명목이 곧 다리 명목이다', () => {
    expect(legNotionals([EXPANDED[0] as ExpandLeg], 1e10, 1e10)).toEqual([])
    expect(legNotionals(null, 1e10, 1e10)).toEqual([])
  })

  it('★ `pvbp` 가 **체결 DV01 과 같다** — 그래서 돌리기 전에 적을 수 있다', () => {
    /*  ⛔ 2026-11-24 까지 이 자리는 「`pvbp` 는 언제나 0 — 엔진이 안 채운다」였고
        북 표의 DV01 칸이 「실행 후 확정」이었다. v2 `instruments.py::_leg_row` 가
        `_build_legs` 의 `leg.dv01` 을 **그대로** 싣게 되어(sauron-v2 `e18a0617`)
        이제 채워진다 — 새 셈이 아니라 백테스트가 체결에 쓰는 그 값이다.
        ★ 두 다리가 **같은 값**인 것이 DV01 중립으로 쳤다는 증거다. */
    for (const l of EXPANDED) expect(l.pvbp).toBeGreaterThan(0)
    const gross = book.expandGrossDv01Won(EXPANDED, 1e10, 1e10)
    //   체결 DV01 1,728.68 만원/bp (`proof_dv01`, 북 b) — 만원으로 비교한다.
    expect(man(gross) as number).toBeCloseTo(1728.68, 1)
  })
})

describe('대사 — 손 검산이 닫힌다', () => {
  it.each(['W1/a_outright_6M_pay', 'W1/c_fly_2Y5Y10Y'])(
    '%s · 테너별 추정을 다 더하면 엔진의 estTotal 이다',
    (k) => {
      const res = BOOKS[k] as BacktestResult
      const sum = reconWindowSummary(res.recon?.swap ?? null, null)
      const hand = Object.values(sum.perTenor).reduce<number>((a, v) => a + (v ?? 0), 0)
      expect(sum.est).not.toBeNull()
      expect(Math.abs(man(hand - (sum.est as number)) as number), k).toBeLessThan(EPS)
    },
  )

  it('6M 북의 테너별 손익과 잔차가 감사의 수 그대로다', () => {
    const res = BOOKS['W1/a_outright_6M_pay'] as BacktestResult
    const sum = reconWindowSummary(res.recon?.swap ?? null, null)
    const at = (t: string) => man(sum.perTenor[t] ?? null)
    expect(at('6M')).toBeCloseTo(713.71, 1)
    expect(at('3M')).toBeCloseTo(-461.98, 1)
    expect(at('1D')).toBeCloseTo(-20.85, 1)
    //  창 합계는 **한 입구**에서만 나온다(`reconWindowSummary`) — 옛 `reconResidual`
    //  은 같은 수를 두 번째로 세던 자리라 지웠다.
    expect(man(sum.est)).toBeCloseTo(230.88, 1)
    expect(man(sum.valuation)).toBeCloseTo(255.23, 1)
    expect(man(sum.residual)).toBeCloseTo(24.35, 1)
  })

  it('대사 구간이 북을 다 못 덮으면 **그 사실과 금액**을 낸다', () => {
    const c = reconCoverage(BOOKS['W1/c_fly_2Y5Y10Y'] as BacktestResult)
    expect(c).not.toBeNull()
    expect(c?.full).toBe(false)
    /*  ⚠ **금액을 못 박지 않는다** — 덤프 기준일이 움직이면 바뀐다(실측
        2026-11-24: 11-20 자료의 1,100만원대가 11-23 자료에서 839.7만원). 이 시험이
        지키는 것은 「구간 밖 평가가 **0 이 아니고 화면에 적힌다**」는 것이다. */
    expect(Math.abs(man(c?.outsideValuation ?? 0) as number)).toBeGreaterThan(1)
    const full = reconCoverage(BOOKS['W1/a_outright_6M_pay'] as BacktestResult)
    expect(full?.full).toBe(true)
  })
})

describe('대사표 — **하루가 세 줄**이고 묶음이 제 안에서 닫힌다 (v2 꼴)', () => {
  /*  ⛔⛔ 2026-11-25 에 이 표를 다시 지었다. 앞 판들은 **한 창을 대표하는 KRD** 를
   *    적으려 했고 그런 수는 없다 — 창 안에서 다리가 테너 칸을 건너간다(실측 북 c
   *    2Y 223.58 → 0.91). 시간가중평균 안은 잔차가 추정의 **471%**가 됐다.
   *    ⇒ [OWNER 2026-11-25] v2 꼴로: 서버의 하루 값을 **그대로** 세 줄에 싣는다.
   */
  const BK = ['W1/a_outright_6M_pay', 'W1/c_fly_2Y5Y10Y', 'W1/e_twelve'] as const

  it.each(BK)('%s · 칸이 **서버 값 그대로**다 (셈이 끼지 않았다)', (k) => {
    const res = BOOKS[k] as BacktestResult
    const b = res.recon?.swap ?? null
    const rows = reconDayRows(b, null)
    const byDay = new Map((b?.rows ?? []).map((r) => [r.t, r]))
    let checked = 0
    for (const row of rows) {
      const src = byDay.get(row.day)
      expect(src, row.day).toBeDefined()
      const want =
        row.metric === 'krd' ? src?.krd : row.metric === 'dbp' ? src?.dbp : src?.est
      if (row.metric === 'total') continue
      expect(row.cells, `${k} ${row.day} ${row.metric}`).toEqual(want ?? {})
      checked += 1
    }
    //  픽스처 깊이는 북마다 다르다(slim) ⇒ 「있는 만큼 **다** 쟀나」로 묻는다.
    const live = (b?.rows ?? []).filter((r) => !r.carryover).length
    const anchors = (b?.rows ?? []).filter((r) => r.carryover).length
    expect(checked).toBe(live * 3 + anchors)
    expect(checked, '잰 줄이 없으면 시험이 아니다').toBeGreaterThan(2)
  })

  it.each(BK)('%s · 묶음마다 **Σ추정 + 잔차 = 평가**', (k) => {
    const res = BOOKS[k] as BacktestResult
    const b = res.recon?.swap ?? null
    let worst = 0
    let days = 0
    for (const r of b?.rows ?? []) {
      if (r.carryover) continue
      if (r.estTotal == null || r.residual == null || r.valuation == null) continue
      worst = Math.max(worst, Math.abs(r.estTotal + r.residual - r.valuation))
      days += 1
    }
    const live = (b?.rows ?? []).filter(
      (r) => !r.carryover && r.estTotal != null && r.residual != null && r.valuation != null,
    ).length
    expect(days).toBe(live)
    expect(days, '잰 날이 없으면 시험이 아니다').toBeGreaterThan(2)
    //  서버가 `residual = round(평가) − Σ추정` 으로 내므로 **원 단위로 정확히** 닫힌다.
    expect(worst, `${k} 최대 |Σ추정+잔차−평가|`).toBeLessThanOrEqual(1)
  })

  it('하루가 셋 · 이월 닻은 **KRD 하나뿐**이다', () => {
    const res = BOOKS['W1/a_outright_6M_pay'] as BacktestResult
    const b = res.recon?.swap ?? null
    const rows = reconDayRows(b, null)
    const live = (b?.rows ?? []).filter((r) => !r.carryover).length
    const anchors = (b?.rows ?? []).filter((r) => r.carryover).length
    expect(rows.length).toBe(live * 3 + anchors)
    const a = rows.filter((r) => r.anchor)
    expect(a.length).toBe(anchors)
    for (const r of a) {
      expect(r.metric).toBe('krd')
      expect(r.estTotal).toBeNull()
      expect(r.residual).toBeNull()
      expect(r.valuation).toBeNull()
    }
    //  날짜는 묶음의 **첫 줄에만** 선다(v2 의 rowSpan 자리).
    const first = rows.slice(0, 3)
    expect(first.map((r) => r.date != null)).toEqual([true, false, false])
  })

  it('다리별 대사는 **일곱 줄**이다 — 다리 둘 x 셋 + 합계', () => {
    /*  실측 모양: `ASW:KTB:3Y` 의 `recon.bond` 줄마다 `legs` 둘(국고·IRS)이고
        다리마다 제 krd·dbp·est·estTotal·valuation·residual 을 진다(2026-11-25). */
    const rows = reconDayRows(
      {
        tenors: ['3Y'],
        rows: [
          {
            t: '2026-01-02', valuation: 100, carry: 0, rolldown: 0, startup: 0,
            estTotal: 90, residual: 10,
            legs: [
              {name: '국고', krd: {'3Y': 5}, dbp: {'3Y': 1}, est: {'3Y': -5},
               estTotal: -5, valuation: -4, residual: 1},
              {name: 'IRS', krd: {'3Y': -9}, dbp: {'3Y': 1}, est: {'3Y': 95},
               estTotal: 95, valuation: 104, residual: 9},
            ],
          },
        ],
      } as never,
      null,
    )
    expect(rows.length).toBe(7)
    expect(rows.map((r) => r.leg)).toEqual(['국고', '국고', '국고', 'IRS', 'IRS', 'IRS', '합계'])
    expect(rows.map((r) => r.metric)).toEqual(['krd', 'dbp', 'est', 'krd', 'dbp', 'est', 'total'])
    //  합계 줄은 **테너 칸을 비운다** — 두 커브의 KRD 를 한 칸에 못 더한다.
    expect(rows[6]?.cells).toEqual({})
    expect(rows[6]?.valuation).toBe(100)
    expect(rows[6]?.estTotal).toBe(90)
    expect(rows[6]?.residual).toBe(10)
  })
})

describe('⛔ 창 합계 줄에 **KRD 가 없다** (가드)', () => {
  /*  ★★★ 이 시험이 막는 것: 「창의 KRD」를 다시 적으려는 다음 판. 세 번 시도되고
   *    세 번 틀렸다(마지막 날 · 유효 · 시간가중평균 — 까닭은 `reconDayRows` 머리).
   *    여기서는 **모양**과 **성질**을 둘 다 못 박는다: 칸 이름에 krd 가 없고,
   *    모든 칸이 **날을 더해서 나온다**(KRD 는 그 성질을 가질 수 없다).
   */
  const res = BOOKS['W1/e_twelve'] as BacktestResult
  const b = res.recon?.swap ?? null
  const sum = reconWindowSummary(b, null)

  it('칸 이름에 krd 가 없다', () => {
    expect(Object.keys(sum)).toEqual(['perTenor', 'est', 'valuation', 'residual', 'days'])
    for (const k of Object.keys(sum)) expect(k.toLowerCase()).not.toContain('krd')
  })

  it('테너 칸은 **날의 추정을 더한 것**이다', () => {
    for (const t of b?.tenors ?? []) {
      let hand: number | null = null
      for (const r of b?.rows ?? []) {
        if (r.carryover) continue
        const v = r.est?.[t]
        if (v != null) hand = (hand ?? 0) + v
      }
      expect(sum.perTenor[t], t).toBe(hand)
    }
  })

  it('합계 셋도 날을 더한 것이다 — 그래서 창 합계도 닫힌다', () => {
    const live = (b?.rows ?? []).filter((r) => !r.carryover)
    expect(sum.days).toBe(live.length)
    expect(sum.est).toBe(live.reduce((a, r) => a + (r.estTotal ?? 0), 0))
    expect(sum.valuation).toBe(live.reduce((a, r) => a + (r.valuation ?? 0), 0))
    expect(sum.residual).toBe(live.reduce((a, r) => a + (r.residual ?? 0), 0))
    expect(
      Math.abs((sum.est as number) + (sum.residual as number) - (sum.valuation as number)),
    ).toBeLessThanOrEqual(1)
  })
})

describe('워터폴 — 막대가 **합계에서 끝난다** (부호가 섞여도)', () => {
  it('열두 줄 혼합 북: 마지막 막대가 **엔진 손익**에서 끝난다', () => {
    const res = BOOKS['W1/e_twelve'] as BacktestResult
    const parts = backtestWaterfallParts(res)
    expect(parts.some((p) => (p.u ?? 0) > 0)).toBe(true)
    expect(parts.some((p) => (p.u ?? 0) < 0)).toBe(true) // 부호가 섞였다
    const {bars, total} = waterfallBars(parts)
    /*  ⚠ 못 박은 수(52,954.07 만원)를 **뺐다** — 덤프 기준일이 움직이면 바뀌고,
        바뀔 때마다 사람이 수를 고치면 이 시험은 「지금 값이 지금 값과 같다」가 된다.
        지켜야 하는 것은 **막대가 엔진 손익에서 끝난다**는 불변식이다. */
    expect(man(total)).toBeCloseTo(man(res.pnl) as number, 1)
    //   막대마다 **앞 막대의 끝에서** 시작한다 — 쌓기가 아니라 누적 경계다.
    const body = bars.filter((b) => !b.total)
    let acc = 0
    for (const b of body) {
      expect(b.from).toBeCloseTo(acc, 6)
      acc += b.u
      expect(b.to).toBeCloseTo(acc, 6)
    }
    const last = bars.at(-1)
    expect(last?.total).toBe(true)
    expect(last?.from).toBe(0)
    expect(last?.to).toBeCloseTo(acc, 6)
  })

  it.each(names)('%s · 워터폴 합이 북 손익이다', (k) => {
    const res = BOOKS[k] as BacktestResult
    const {total} = waterfallBars(backtestWaterfallParts(res))
    expect(Math.abs(man(total - (res.pnl ?? 0)) as number)).toBeLessThan(EPS)
  })

  it('값매겨지지 않은 성분은 **막대가 없다** (0 막대를 지어내지 않는다)', () => {
    const {bars} = waterfallBars([
      {key: 'a', label: 'A', u: 10},
      {key: 'b', label: 'B', u: null},
      {key: 'c', label: 'C', u: -4},
    ])
    expect(bars.map((b) => b.key)).toEqual(['a', 'c', '__total'])
    expect(bars.at(-1)?.to).toBe(6)
  })
})

describe('시뮬', () => {
  const simNames = Object.keys(SIMS)
  it.each(simNames)('%s · 줄 합계가 만기 손익이다', (b) => {
    for (const [c, r] of Object.entries(SIMS[b]?.cases ?? {})) {
      const sum = r.lines.reduce((s, l) => s + l.total, 0)
      expect(Math.abs(man(sum - r.summary.finalTotal) as number), `${b}/${c}`).toBeLessThan(EPS)
    }
  })

  it('성분 × 케이스 표의 토탈 줄이 각 케이스의 만기 손익이다', () => {
    const cases = Object.values(SIMS['b_curve_2Y10Y']?.cases ?? {})
    const rows = casePartRows(cases)
    const total = rows.find((r) => r.id === '__total')
    expect(total?.cells.map((v) => man(v))).toEqual(
      cases.map((c) => man(c.summary.finalTotal)),
    )
    //   전부 0 인 성분은 **행이 없다**.
    expect(rows.some((r) => r.id === 'bondMtm')).toBe(false)
  })

  it('시뮬 워터폴도 만기 손익에서 끝난다', () => {
    for (const b of Object.values(SIMS)) {
      for (const [c, r] of Object.entries(b.cases)) {
        const {total} = waterfallBars(simWaterfallParts(r.totalReturnDecomposition))
        expect(Math.abs(man(total - r.summary.finalTotal) as number), c).toBeLessThan(EPS)
      }
    }
  })

  it('이벤트 없는 케이스에서 단기 다리가 **고정**이라고 적는다', () => {
    expect(shortEndFrozen(['6M', '3M'], 0)).toBe(true)
    expect(shortEndFrozen(['6M', '3M'], 1)).toBe(false)
    expect(shortEndFrozen(['2Y', '10Y'], 0)).toBe(false)
    //   붙박이로 확인: 6M 북은 이벤트 없는 세 케이스에서 **같은 수**였다.
    const six = SIMS['a_outright_6M_pay']?.cases ?? {}
    const flat = ['base_parallel', 'bear_flattener_anchor10Y', 'bull_bent_path']
      .map((c) => six[c]?.summary.finalTotal)
      .filter((v) => v != null)
    expect(flat.length).toBe(3)
    expect(new Set(flat).size).toBe(1)
  })
})
