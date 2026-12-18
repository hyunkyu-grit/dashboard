import { describe, expect, it } from 'vitest'
import {
  BOND_KINDS,
  buildSimulateBody,
  canChooseDirection,
  directionLabel,
  generateShockCurves,
} from './simbody'
import {
  DEFAULT_SCENARIO,
  type Scenario,
  type ScenarioCase,
} from './simscenario'

/* 시뮬레이션 요청 몸통 — **v2 의 산술을 못 박는다**.
 *
 * ★ 이 파일이 지키는 것은 「우리 코드가 도나」가 아니라 **「v2 와 같은 수를 내나」**다.
 *   정본은 `sauron-v2/src/sim/scenario.ts` 이고, 여기 적힌 수는 **그 식에서 나온 것**이다.
 *
 * ⛔ 실측으로 배운 것(2026-11-10): 6M 마디를 대충 `−bp` 로 두고 손으로 돌렸더니
 *   3Y 100억·180일·+30bp 에서 **55,032,730원**이 나왔고, 제대로 된 식으로는
 *   **55,024,544원**이었다. **마디 하나가 8,186원을 바꾼다** — 그래서 식을 못 박는다.
 */

describe('쇼크 커브 — 마디 열하나와 그 값', () => {
  it('마디가 **열하나**다 — 빼면 엔진의 보간이 달라진다', () => {
    const c = generateShockCurves(30)
    expect(c.swapCurve.length, '스왑 마디 수').toBe(11)
    expect(c.bondCurves['국채']?.length, '채권 마디 수').toBe(11)
    expect(c.swapCurve.map((n) => n.t)).toEqual([
      1 / 365, 0.25, 0.5, 1, 2, 3, 5, 7, 10, 20, 30,
    ])
  })

  it('평행 쇼크(스프레드 0)에서 **3Y 가 목표 그대로**다 — 앵커가 3Y 인 까닭', () => {
    const c = generateShockCurves(30)
    const at3 = c.swapCurve.find((n) => n.t === 3)
    expect(at3?.val, '3Y 마디').toBeCloseTo(30, 9)
  })

  it('★ **6M 마디는 보간이다** — 「짧은 끝 그대로」가 아니다 (8,186원을 바꾼 자리)', () => {
    const c = generateShockCurves(30)
    const m6 = c.swapCurve.find((n) => n.t === 0.5)
    /* cdSpread = −30 · sixM = −30 + ((0 − (−30)) × 0.25) / 0.75 = −20 ⇒ val = 30 − 20 = 10 */
    expect(m6?.val, '스왑 6M').toBeCloseTo(10, 9)
    /* 채권의 짧은 끝은 **CD 가 아니라 기준금리**를 따른다 ⇒ 같은 자리에서 값이 다르다. */
    const b6 = c.bondCurves['국채']?.find((n) => n.t === 0.5)
    expect(b6?.val, '채권 6M').toBeCloseTo(10, 9)
    const b3m = c.bondCurves['국채']?.find((n) => n.t === 0.25)
    expect(b3m?.val, '채권 3M').toBeCloseTo(0, 9)
  })

  it('짧은 끝은 **0 으로 떨어진다** — 기준금리가 안 움직이면 1D 는 그대로다', () => {
    const c = generateShockCurves(30)
    expect(c.swapCurve[0]?.val, '1D').toBeCloseTo(0, 9)
  })
})

describe('요청 몸통', () => {
  const legs = [{ id: 'x' }]
  /** 손잡이 한 벌 — 목표만 갈아 쓰는 작은 도우미(기본은 v2 의 씨앗 그대로). */
  const sc = (patch: Partial<ScenarioCase> = {}, top: Partial<Scenario> = {}): Scenario => ({
    ...DEFAULT_SCENARIO,
    ...top,
    cases: {
      ...DEFAULT_SCENARIO.cases,
      base: { ...DEFAULT_SCENARIO.cases.base, ...patch },
    },
  })
  const body = (
    shape: 'ramp' | 'step',
    simDays = 180,
    patch: Partial<ScenarioCase> = {},
    top: Partial<Scenario> = {},
  ) =>
    buildSimulateBody({
      legs,
      baseDate: '2026-11-09',
      simDays,
      shape,
      scenario: sc(patch, top),
      caseId: 'base',
    })

  it('`step` 은 경로를 **비운다** — 둘을 같이 보내면 엔진이 경로만 따른다', () => {
    const b = body('step')
    expect(b?.customPath).toEqual([])
    expect(b?.shockType).toBe('step')
  })

  it('`ramp` 는 **직선 둘**이다 — 안 손댄 경유지는 안 싣는다', () => {
    const b = body('ramp')
    expect(b?.customPath).toEqual([
      { day: 0, bp: 0 },
      { day: 180, bp: 30 },
    ])
  })

  it('★ **손댄 경유지만** 실린다 — 직선 위 기본값을 넣으면 답이 2~3% 달라진다', () => {
    const b = body('ramp', 180, { waypoints: { 90: 5 } })
    expect(b?.customPath).toEqual([
      { day: 0, bp: 0 },
      { day: 90, bp: 5 },
      { day: 180, bp: 30 },
    ])
  })

  it('`shockMode` 가 **matrix** 다 — `parallel` 은 swapCurve 를 통째로 버린다', () => {
    const b = body('ramp', 30, { shockBp: 10 })
    expect(b?.shockMode).toBe('matrix')
    /* `irsCurves` 는 **비워** 보낸다 — 백엔드가 기준일 스냅샷에서 읽는다. */
    expect(b?.irsCurves).toEqual([])
  })

  it('앵커가 3Y 가 아니면 **전선 값이 환산된다**(`toWireBp`)', () => {
    /* 앵커 10Y · 목표 30 · spread10y 10 ⇒ wire = 30 − 10 = 20, 10Y 마디는 다시 30. */
    const b = body('ramp', 180, { shockBp: 30, spread10y: 10 }, { anchorTenor: '10Y' })
    expect(b?.baseShockBp).toBeCloseTo(20, 9)
    expect(b?.shockCurves.swapCurve.find((n) => n.t === 10)?.val).toBeCloseTo(30, 9)
    /* 경로도 같은 비율로 환산된다 — 끝점이 앵커의 목표가 아니라 전선 값이다. */
    expect(b?.customPath.at(-1)?.bp).toBeCloseTo(20, 9)
  })

  it('기준금리 이벤트는 `fundingEvents` 로 가고 **CD 추가가 합쳐진다**', () => {
    const b = body('ramp', 180, {
      events: [{ key: 1, date: '2026-12-01', shiftBp: -25, cdSpreadBp: 10 }],
    })
    expect(b?.fundingEvents).toEqual([{ date: '2026-12-01', shiftBp: -15 }])
    /* 창 안의 이벤트가 짧은 끝을 끌어올린다 — 1D 마디가 더 이상 0 이 아니다. */
    expect(b?.shockCurves.swapCurve[0]?.val).toBeCloseTo(-25, 9)
  })

  it('다리가 없거나 기준일이 없으면 **안 짓는다**', () => {
    expect(
      buildSimulateBody({
        legs: [],
        baseDate: '2026-11-09',
        simDays: 1,
        shape: 'step',
        scenario: sc(),
        caseId: 'base',
      }),
    ).toBeNull()
    expect(
      buildSimulateBody({
        legs,
        baseDate: '',
        simDays: 1,
        shape: 'step',
        scenario: sc(),
        caseId: 'base',
      }),
    ).toBeNull()
  })
})

describe('방향 이름 — 거꾸로 적으면 라벨이 없는 것보다 나쁘다', () => {
  it('★ `+1` 은 **페이**다 (내가 1판에서 「리시브」라 적었다)', () => {
    expect(directionLabel('3Y', 'outright', 1)).toBe('페이')
    expect(directionLabel('3Y', 'outright', -1)).toBe('리시브')
  })

  it('스프레드·플라이는 **다리를 적는다** — 단어를 지어내지 않는다', () => {
    expect(directionLabel('1Y-3Y', 'spread', 1)).toBe('스티프너 (3Y 페이 · 1Y 리시브)')
    expect(directionLabel('1Y-3Y', 'spread', -1)).toBe('플래트너 (3Y 리시브 · 1Y 페이)')
    expect(directionLabel('1Y-3Y-5Y', 'fly', 1)).toBe('3Y 페이 · 1Y/5Y 리시브')
  })

  it('채권은 **매수만** · 선물은 매수/매도 · 퓨처스왑은 두 다리', () => {
    for (const k of BOND_KINDS) {
      expect(directionLabel('KTB3', k, -1), `${k} 는 매도가 없다`).toBe('매수')
      expect(canChooseDirection(k), `${k} 는 방향을 못 고른다`).toBe(false)
    }
    expect(directionLabel('KTBF', 'futures', 1)).toBe('매수')
    expect(directionLabel('FS3', 'futuresswap', 1)).toBe('IRS 페이 · 선물 매수')
    expect(canChooseDirection('outright')).toBe(true)
  })
})
