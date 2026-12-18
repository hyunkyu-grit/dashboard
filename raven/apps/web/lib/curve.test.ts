import { describe, expect, it } from 'vitest'
import {
  CELL_KIND_LABEL,
  RANGE_CUTS,
  RANGE_WORD_UNKNOWN,
  RANGE_WORDS,
  type CellKind,
  type CurveHist,
  type SpreadFamily,
  curveAt,
  isDroppedCreditGrade,
  nearestBefore,
  pairCell,
  pairRow,
  pointsOf,
  rangeWord,
  rangeWordShares,
} from './curve'

/* 커브 이력·쌍·판정어의 규약을 시험으로 못박는다.
 * 산문으로만 적어 두면 다음 사람이 다르게 읽는다 — 특히 **경계**와 **못 잰 것**을. */

describe('판정어 — 1년 레인지 안의 자리를 낱말로', () => {
  it('문턱이 다섯 칸을 가른다', () => {
    expect(RANGE_CUTS).toEqual([10, 35, 65, 90])
    expect(RANGE_WORDS).toHaveLength(RANGE_CUTS.length + 1)
  })

  it('가치중립적이다 — 「싸다/비싸다」를 쓰지 않는다', () => {
    for (const w of RANGE_WORDS) {
      expect(w).not.toMatch(/싸|비싸|고평가|저평가|좋|나쁘/)
    }
  })

  /* [OWNER 2026-11-03] 「건조한 게 낫고 … 코이핀이랑 생긴 거를 거의 카피캣」.
     판정어가 **명사로 끝나야** 한다 — 앞 판은 「1년 레인지 위쪽이에요」였고, 말투가
     규약이 아니라 취향으로 적혀 있어서 되돌리기 쉬웠다. 시험이 그 자리를 못박는다. */
  it('명사로 끝난다 — 설명하는 말끝을 쓰지 않는다', () => {
    for (const w of [...RANGE_WORDS, RANGE_WORD_UNKNOWN]) {
      expect(w).not.toMatch(/(이에요|예요|에요|어요|입니다|습니다|합니다)$/)
    }
  })

  it('양 끝이 제 낱말에 들어간다', () => {
    expect(rangeWord(0)).toBe('1년 최저 부근')
    expect(rangeWord(100)).toBe('1년 최고 부근')
  })

  it('경계는 아래가 열리고 위가 닫힌다', () => {
    expect(rangeWord(9.9)).toBe('1년 최저 부근')
    expect(rangeWord(10)).toBe('1년 레인지 아래쪽')
    expect(rangeWord(34.9)).toBe('1년 레인지 아래쪽')
    expect(rangeWord(35)).toBe('1년 레인지 한가운데')
    expect(rangeWord(64.9)).toBe('1년 레인지 한가운데')
    expect(rangeWord(65)).toBe('1년 레인지 위쪽')
    expect(rangeWord(89.9)).toBe('1년 레인지 위쪽')
    expect(rangeWord(90)).toBe('1년 최고 부근')
  })

  it('못 잰 자리는 **낱말이 없다** — 「가운데」로 메우지 않는다', () => {
    expect(rangeWord(null)).toBeNull()
    expect(rangeWord(undefined)).toBeNull()
    expect(rangeWord(Number.NaN)).toBeNull()
    expect(rangeWord(Number.POSITIVE_INFINITY)).toBeNull()
  })
})

describe('문턱이 가르는 날의 비율 — 근거는 덤프의 ECDF', () => {
  /** 균등분포의 ECDF: 위치 k 이하가 k%. 이 경우 칸은 문턱 차이 그대로여야 한다. */
  const uniform = Array.from({ length: 101 }, (_, k) => k)

  it('균등분포면 칸이 문턱 간격과 같다', () => {
    expect(rangeWordShares(uniform)).toEqual([10, 25, 30, 25, 10])
  })

  it('비율의 합은 100 이다 — 칸이 빠지거나 겹치지 않는다', () => {
    const s = rangeWordShares(uniform)
    expect(s).not.toBeNull()
    expect((s as number[]).reduce((a, b) => a + b, 0)).toBeCloseTo(100, 6)
  })

  it('첫 칸은 0 에서 시작한다 — 자리가 정확히 0 인 날(1년 최저)이 첫 칸의 것이다', () => {
    /* 1할이 바닥(0)에 몰린 분포. 첫 칸이 그 1할을 품어야 한다. */
    const piled = Array.from({ length: 101 }, (_, k) => 10 + k * 0.9)
    const s = rangeWordShares(piled) as number[]
    expect(s[0]).toBeCloseTo(19, 6)
  })

  it('칸 수가 낱말 수와 같다', () => {
    expect(rangeWordShares(uniform)).toHaveLength(RANGE_WORDS.length)
  })

  it('ECDF 가 없으면 **0 이 아니라 못 잰 것**이다', () => {
    expect(rangeWordShares(null)).toBeNull()
    expect(rangeWordShares(undefined)).toBeNull()
    expect(rangeWordShares([1, 2, 3]), '101개가 아니면 못 잰 것').toBeNull()
  })
})

describe('지운 네 등급 — 레거시 라벨에서 거르기 [OWNER 2026-11-03 「지워」]', () => {
  it('회사채 AA+ · AA · AA− · A 넷을 집는다', () => {
    /* 레거시는 U+2212 빼기표를 쓴다 — 글자를 그대로 비교하면 AA− 만 새어 나간다. */
    expect(isDroppedCreditGrade('회사 AA+ 3Y')).toBe(true)
    expect(isDroppedCreditGrade('회사 AA 3Y')).toBe(true)
    expect(isDroppedCreditGrade('회사 AA− 5Y')).toBe(true)
    expect(isDroppedCreditGrade('회사 AA- 5Y'), 'ASCII 하이픈 판도').toBe(true)
    expect(isDroppedCreditGrade('회사 A 10Y')).toBe(true)
  })

  it('남기는 여덟은 건드리지 않는다', () => {
    expect(isDroppedCreditGrade('회사 AAA 3Y'), '회사채 AAA 는 여덟 중 하나다').toBe(false)
    expect(isDroppedCreditGrade('국고 3Y')).toBe(false)
    expect(isDroppedCreditGrade('통안 3Y')).toBe(false)
    expect(isDroppedCreditGrade('은행 3Y')).toBe(false)
    expect(isDroppedCreditGrade('카드 3Y')).toBe(false)
    expect(isDroppedCreditGrade('기타금융 3Y')).toBe(false)
    expect(isDroppedCreditGrade('특수 3Y')).toBe(false)
    expect(isDroppedCreditGrade('산금 3Y')).toBe(false)
  })

  it('「회사」가 안 든 라벨은 등급을 안 본다 — 이름이 비슷한 다른 물건을 안 집는다', () => {
    expect(isDroppedCreditGrade('BSS 3Y')).toBe(false)
    expect(isDroppedCreditGrade('')).toBe(false)
  })

  /* ★ 2026-11-03 실측: 레거시 `/api/lab/creditdts` 의 `sectorLabel` 은 **테너 꼬리가 없다**
     (`회사채 AA+`). 앞판은 마지막 토막을 **무조건** 떼서 등급 자체가 지워졌고 — `'AA+'` →
     `''` — 네 등급이 `credit/curve` 의 DTS 표에 **그대로 섰다**(섹터 10 전부, 실측).
     여덟만 본다는 오너 결정이 화면에서 조용히 깨진 자리다. */
  it('테너 꼬리가 없는 라벨도 집는다 — DTS 의 sectorLabel 공간', () => {
    expect(isDroppedCreditGrade('회사채 AA+')).toBe(true)
    expect(isDroppedCreditGrade('회사채 AA')).toBe(true)
    expect(isDroppedCreditGrade('회사채 AA-')).toBe(true)
    expect(isDroppedCreditGrade('회사채 A')).toBe(true)
    expect(isDroppedCreditGrade('회사채 AAA'), '여덟 중 하나다').toBe(false)
  })

  it('테너 꼬리는 **테너 모양일 때만** 뗀다 — 등급을 꼬리로 오해하지 않는다', () => {
    expect(isDroppedCreditGrade('회사 AA+ 1.5Y')).toBe(true)
    expect(isDroppedCreditGrade('회사 AA+ 3M')).toBe(true)
  })
})

describe('날짜 당기기 — 가장 가까운 «앞» 영업일', () => {
  const dates = ['2025-10-31', '2026-10-02', '2026-10-26', '2026-11-02']

  it('그 날이 있으면 그 날이다', () => {
    expect(nearestBefore(dates, '2026-10-26')).toBe(2)
  })

  it('없으면 **앞으로** 당긴다 — 뒤로 밀지 않는다', () => {
    /* 1년 전 2025-11-02 는 일요일이라 창에 없다. 앞 영업일 2025-10-31 이 답이고,
       뒤(2026-10-02)를 집으면 「1년 전」이 11개월 전이 된다. */
    expect(nearestBefore(dates, '2025-11-02')).toBe(0)
  })

  it('창 앞을 벗어나면 **메우지 않는다**', () => {
    expect(nearestBefore(dates, '2020-01-01')).toBeNull()
    expect(nearestBefore([], '2026-11-02')).toBeNull()
  })

  it('창 뒤로 벗어나면 마지막 날이다', () => {
    expect(nearestBefore(dates, '2030-01-01')).toBe(3)
  })
})

describe('그 날의 커브 한 벌', () => {
  const d2 = {
    ...dump,
    govt: {
      ...dump.govt,
      dates: ['2026-11-01', '2026-11-02'],
      tenors: [
        {
          id: '3Y', label: '', unit: '%', asof: null, now: null, changes: null,
          changeFrom: null, range1y: null, range1yN: 0, values: [3.7, 3.74],
          ticker: 'GVSK3Y Index', obs: 2,
        },
        {
          id: '10Y', label: '', unit: '%', asof: null, now: null, changes: null,
          changeFrom: null, range1y: null, range1yN: 0, values: [null, 4.04],
          ticker: 'GVSK10Y Index', obs: 1,
        },
      ],
    },
  } satisfies CurveHist

  it('테너 순서를 덤프가 준 대로 지킨다', () => {
    expect(curveAt(d2, 1)).toEqual([3.74, 4.04])
  })

  it('못 잰 칸은 `null` 이다 — 0 으로 메우면 커브가 바닥으로 꺾인다', () => {
    expect(curveAt(d2, 0)).toEqual([3.7, null])
  })

  it('없는 색인은 전부 `null`', () => {
    expect(curveAt(d2, 99)).toEqual([null, null])
  })
})

describe('점 짝짓기 — 날짜축을 공유한다', () => {
  it('날짜와 값을 짝짓는다', () => {
    expect(pointsOf(['2026-11-01', '2026-11-02'], [1.5, 2.5])).toEqual([
      { t: '2026-11-01', v: 1.5 },
      { t: '2026-11-02', v: 2.5 },
    ])
  })

  it('못 잰 날은 `null` 로 남는다 — 걸러 내면 양옆이 이어져 거짓이 된다', () => {
    expect(pointsOf(['a', 'b'], [null, 2])).toEqual([
      { t: 'a', v: null },
      { t: 'b', v: 2 },
    ])
  })

  it('값이 없으면 빈 배열이다(길이가 어긋나면 짧은 쪽까지)', () => {
    expect(pointsOf(['a'], null)).toEqual([])
    expect(pointsOf(['a', 'b', 'c'], [1])).toHaveLength(1)
  })
})

/** 최소한의 덤프 — 레인 순서가 알파벳이 아니라 **덤프가 준 순서**임을 보이려고
 *  일부러 `cells` 를 거꾸로 넣는다. */
const dump = {
  generated: '',
  today: '2026-11-03',
  histRows: 750,
  rangeRows: 252,
  govt: {
    table: '',
    category: '',
    rows: 0,
    allDates: 0,
    firstDate: null,
    dates: [],
    tenors: [],
    overlays: [],
    overlaysSkipped: [],
  },
  matrix: {
    table: '',
    tables: [],
    irsTable: 'sim_portfolio.mkt_irs_close',
    irsRows: 0,
    futSource: '',
    futWhy: null,
    rows: 0,
    allDates: 0,
    firstDate: null,
    dates: ['2026-11-02'],
    lanes: [
      { code: 'KTB', label: '국고채', labelSource: 'ours', isBase: true },
      { code: 'MSB', label: '통안증권', labelSource: 'ours', isBase: false },
      { code: 'CB1', label: '회사채 AAA', labelSource: 'creditdts', isBase: false },
    ],
    families: [
      { id: 'curve', label: '커브', note: '긴 테너 − 짧은 테너', rows: 1, cells: 3, live: 2 },
      { id: 'futureswap', label: '퓨처스왑', note: '국채선물 내재금리 − IRS', rows: 1, cells: 3, live: 1 },
    ],
    pairs: [
      { id: '3s10s', family: 'curve', name: '3s10s', label: '10Y vs 3Y', tenors: ['3Y', '10Y'] },
      { id: 'fsw-3Y', family: 'futureswap', name: '3Y', label: '선물 3Y vs IRS 3Y', tenors: ['3Y'] },
    ],
    lags: [],
    cells: [
      {
        id: '3s10s-CB1', label: '', unit: 'bp', asof: '2026-11-02', now: 12,
        changes: null, changeFrom: null, range1y: null, range1yN: 0, values: [12],
        pair: '3s10s', family: 'curve' as const, lane: 'CB1', laneLabel: '회사채 AAA',
        kind: 'spreadCurve' as const, obs: 1, why: null,
      },
      {
        id: '3s10s-MSB', label: '', unit: 'bp', asof: null, now: null,
        changes: null, changeFrom: null, range1y: null, range1yN: 0, values: null,
        pair: '3s10s', family: 'curve' as const, lane: 'MSB', laneLabel: '통안증권',
        kind: 'spreadCurve' as const, obs: 0, why: '통안증권 10Y 창 750영업일 내내 빔',
      },
      {
        id: '3s10s-KTB', label: '', unit: 'bp', asof: '2026-11-02', now: 30,
        changes: null, changeFrom: null, range1y: null, range1yN: 0, values: [30],
        pair: '3s10s', family: 'curve' as const, lane: 'KTB', laneLabel: '국고채',
        kind: 'curve' as const, obs: 1, why: null,
      },
      {
        id: 'fsw-3Y-KTB', label: '', unit: 'bp', asof: '2026-11-02', now: 2.6,
        changes: null, changeFrom: null, range1y: null, range1yN: 0, values: [2.6],
        pair: 'fsw-3Y', family: 'futureswap' as const, lane: 'KTB', laneLabel: '국고채',
        kind: 'futureSwap' as const, obs: 1, why: null,
      },
      {
        id: 'fsw-3Y-MSB', label: '', unit: 'bp', asof: null, now: null,
        changes: null, changeFrom: null, range1y: null, range1yN: 0, values: null,
        pair: 'fsw-3Y', family: 'futureswap' as const, lane: 'MSB', laneLabel: '통안증권',
        kind: 'futureSwap' as const, obs: 0,
        why: '국채선물은 국고채만 — 통안증권 는 선물 없음',
      },
      {
        id: 'fsw-3Y-CB1', label: '', unit: 'bp', asof: null, now: null,
        changes: null, changeFrom: null, range1y: null, range1yN: 0, values: null,
        pair: 'fsw-3Y', family: 'futureswap' as const, lane: 'CB1', laneLabel: '회사채 AAA',
        kind: 'futureSwap' as const, obs: 0,
        why: '국채선물은 국고채만 — 회사채 AAA 는 선물 없음',
      },
    ],
  },
  pos: { obs: 0, series: 0, ecdf: null, note: '' },
  sources: [],
  absent: [],
} satisfies CurveHist

describe('스프레드 행렬 — 행은 덤프가 준 레인 순서(위험 사다리)', () => {
  it('알파벳이 아니라 레인 목록 순서로 선다', () => {
    expect(pairRow(dump, '3s10s').map((c) => c.lane)).toEqual(['KTB', 'MSB', 'CB1'])
  })

  it('못 선 칸도 **지우지 않는다** — 까닭을 들고 행에 남는다', () => {
    const msb = pairCell(dump, '3s10s', 'MSB')
    expect(msb?.obs).toBe(0)
    expect(msb?.now).toBeNull()
    expect(msb?.why).toContain('통안증권')
  })

  it('국고만 `curve` 이고 나머지는 `spreadCurve` — 두 뜻을 섞지 않는다', () => {
    expect(pairCell(dump, '3s10s', 'KTB')?.kind).toBe('curve')
    expect(pairCell(dump, '3s10s', 'CB1')?.kind).toBe('spreadCurve')
  })

  it('없는 쌍·레인은 `null` 이다', () => {
    expect(pairCell(dump, '2s10s', 'KTB')).toBeNull()
    expect(pairRow(dump, '2s10s')).toEqual([])
  })
})

/* ── 종류 넷 [OWNER 2026-11-04] ──────────────────────────────────────────────
 * 「SPRD 에서는 우리가 가진 **Curve, Fly, Bond Swap, Future Swap** 이런 식으로 보여주기」.
 * 행 축이 넷으로 갈렸다 — 갈림이 **자료에 있는지**(줄마다 `family`)와, 못 세는 조합이
 * **0 이 아니라 「못 잼」**인지를 시험이 못박는다. */
describe('스프레드 종류 넷 — 행 축이 묶음으로 갈린다', () => {
  it('줄마다 어느 묶음인지가 **자료에** 있다 — 화면이 이름으로 짐작하지 않는다', () => {
    const byFamily = (f: SpreadFamily) => dump.matrix.pairs.filter((p) => p.family === f)
    expect(byFamily('curve').map((p) => p.id)).toEqual(['3s10s'])
    expect(byFamily('futureswap').map((p) => p.id)).toEqual(['fsw-3Y'])
    expect(byFamily('fly'), '이 덤프에 플라이 줄이 없다').toEqual([])
  })

  it('줄 id 는 **묶음을 가로질러 고유**하다 — 겹치면 다른 묶음의 칸이 섞여 선다', () => {
    const ids = dump.matrix.pairs.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('칸도 묶음을 들고 있다 — 틴트의 자가 묶음마다 하나여야 한다', () => {
    const fsw = pairRow(dump, 'fsw-3Y')
    expect(fsw.every((c) => c.family === 'futureswap')).toBe(true)
  })

  it('국채선물이 없는 레인은 **0 이 아니라 못 잼**이고 까닭이 선물을 가리킨다', () => {
    const cb1 = pairCell(dump, 'fsw-3Y', 'CB1')
    expect(cb1?.obs).toBe(0)
    expect(cb1?.now, '0 으로 메우면 「퓨처스왑 0bp」라는 틀린 사실이 선다').toBeNull()
    expect(cb1?.why).toContain('선물')
    expect(pairCell(dump, 'fsw-3Y', 'KTB')?.now).toBe(2.6)
  })

  it('채운 칸 수를 **덤프가 센다** — 화면이 세면 그것도 셈이다', () => {
    for (const f of dump.matrix.families) {
      const cells = dump.matrix.cells.filter((c) => c.family === f.id)
      expect(cells.length, `${f.id} 칸 수`).toBe(f.cells)
      expect(cells.filter((c) => c.obs > 0).length, `${f.id} 채운 칸`).toBe(f.live)
    }
  })
})

describe('읽는 뜻 — 같은 뺄셈이 레인마다 다른 물건이다', () => {
  it('덤프가 내는 일곱 가지 뜻에 **전부** 이름이 있다', () => {
    const kinds: CellKind[] = [
      'curve', 'spreadCurve', 'fly', 'spreadFly', 'bondSwap', 'assetSwap', 'futureSwap',
    ]
    for (const k of kinds) expect(CELL_KIND_LABEL[k], k).toBeTruthy()
    expect(Object.keys(CELL_KIND_LABEL).sort()).toEqual([...kinds].sort())
  })

  it('이름이 **명사로 끝난다** — 화면 말투는 건조하다', () => {
    for (const v of Object.values(CELL_KIND_LABEL)) {
      expect(v, v).not.toMatch(/(이에요|예요|에요|어요|입니다|습니다|합니다)$/)
    }
  })

  it('국고 행과 나머지 일곱의 이름이 **다르다** — 같으면 두 물건이 한 이름이 된다', () => {
    expect(CELL_KIND_LABEL.curve).not.toBe(CELL_KIND_LABEL.spreadCurve)
    expect(CELL_KIND_LABEL.fly).not.toBe(CELL_KIND_LABEL.spreadFly)
    expect(CELL_KIND_LABEL.bondSwap).not.toBe(CELL_KIND_LABEL.assetSwap)
  })
})
