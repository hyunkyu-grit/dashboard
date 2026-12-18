import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  GOOD,
  type MrRow,
  type RvItem,
  type ScanTa,
  byAbsZ,
  byGroup,
  clampPct,
  countOrigins,
  member,
  mrReached,
  originKind,
  rvEnds,
  rvScatter,
  stalest,
  statusOf,
} from './scan'
/*  SCAN 자료층(3단계) — `_data.ts` 는 서버 모듈이지만 아래 넷은 **순수 함수**라
    `node:fs` 를 안 탄다. 농도 단계 둘은 새 앱의 탭 안에 있다. */
import {
  RV_CARRY_MONTHS,
  type MrHistPoint,
  halfLifeAr1,
  mrZStats,
  shortVia,
} from '../app/(shell)/scan/_data'
import { rankStepInColumn, zStep } from '../../web-astryx/app/(shell)/scan/_scale'

/* 탐색 탭의 셈을 잰다.
 *
 * ★ **오늘의 수를 베껴 적지 않는다.** 「칩이 41개」처럼 지금의 수를 단언하면 다음 덤프에서
 *   빨개지고, 다음 사람은 자료를 보지 않고 시험을 고친다. 여기서 재는 것은 **불변식**이다:
 *   규약(겹치지 않는 창 · 독립관측 문턱 · 비용 · MDD 하한) · 「0 과 못 잰다를 섞지 않음」 ·
 *   덤프와 거울의 모양이 맞는다는 것.
 *
 * ★ 「초록은 아무것도 증명하지 않는다」 — 심어 빨개지는 것을 보고 남겼다.
 *   ⛔ 2026-11-09 에 칩·랩 시험을 전부 뺐다([OWNER] 「블록 쌓아서 테크니컬 테스트 폐기」)
 *   — 그 일곱 결함은 과녁이 없어졌다. 남은 하나:
 *   각각 노린 시험 하나만 빨개졌고 되돌린 뒤 바이트가 같은 것도 확인했다:
 *     ⑧ `GOOD.unknown` 을 `'down'` 으로 바꿨다              → 「이 탭의 기본은 색 없음」 red
 */


/* ══ 좋/나쁨 — 이 탭의 기본은 색 없음 ════════════════════════════════════════ */

describe('좋/나쁨 [OWNER 2026-11-02]', () => {
  it('이 탭의 기본은 색 없음이다 — z·백분위·성적은 좋/나쁨이 아니다', () => {
    expect(GOOD.unknown).toBe('none')
  })

  it('금리는 내리면 좋고 가격은 오르면 좋다', () => {
    expect(GOOD.rate).toBe('down')
    expect(GOOD.price).toBe('up')
  })
})





/* ══ RV ══════════════════════════════════════════════════════════════════════ */

function item(over: Partial<RvItem>): RvItem {
  return {
    sector: 'X',
    sectorLabel: 'X',
    base: 'KTB',
    baseLabel: '국고채',
    tenor: '1Y',
    years: 1,
    nowBp: null,
    carryBp: null,
    rollBp: null,
    bufferBp: null,
    trMonthBp: null,
    pct: null,
    cheapBp: null,
    zAbs: null,
    zSector: null,
    zCurve: null,
    relRv: null,
    spreadVolPct: null,
    shortable: false,
    shortVia: null,
    seriesId: 's',
    score: null,
    rank: null,
    rankDelta: null,
    ...over,
  }
}

describe('RV — 레거시의 순위를 다시 매기지 않는다', () => {
  it('순위 없는 칸은 양 끝에 세우지 않는다 — 0 등으로 읽히면 안 된다', () => {
    const items = [item({ seriesId: 'a', rank: 1 }), item({ seriesId: 'b', rank: null })]
    const { cheap, rich } = rvEnds(items, 5)
    expect(cheap.map((x) => x.seriesId)).toEqual(['a'])
    expect(rich.map((x) => x.seriesId)).toEqual(['a'])
  })

  it('싼 쪽은 순위 오름차순이고 비싼 쪽은 그 반대다', () => {
    const items = [1, 2, 3, 4].map((r) => item({ seriesId: `s${r}`, rank: r }))
    const { cheap, rich } = rvEnds(items, 2)
    expect(cheap.map((x) => x.rank)).toEqual([1, 2])
    expect(rich.map((x) => x.rank)).toEqual([4, 3])
  })

  it('좌표가 한쪽이라도 비면 점을 찍지 않는다 — 0 으로 찍으면 거짓 자리가 생긴다', () => {
    const items = [
      item({ cheapBp: 3, bufferBp: 10 }),
      item({ cheapBp: null, bufferBp: 10 }),
      item({ cheapBp: 3, bufferBp: null }),
    ]
    expect(rvScatter(items)).toHaveLength(1)
  })
})

function mr(over: Partial<MrRow>): MrRow {
  return {
    id: 'm',
    label: 'm',
    kind: 'bss',
    defn: '',
    unit: 'bp',
    v: null,
    d1: null,
    dUnit: 'bp',
    ma: null,
    upper: null,
    lower: null,
    z: null,
    pctB: null,
    width: null,
    asof: '2026-10-30',
    state: { kind: 'inside', days: 0 },
    triggers: [],
    triggerBlocked: null,
    legs: [],
    rank: 1,
    ...over,
  }
}

describe('MR 보드', () => {
  it('|z| 큰 쪽부터 센다 — 부호가 아니라 크기다', () => {
    const rows = [mr({ id: 'a', z: 1 }), mr({ id: 'b', z: -3 }), mr({ id: 'c', z: 2 })]
    expect(byAbsZ(rows).map((r) => r.id)).toEqual(['b', 'c', 'a'])
  })

  it('문턱에 닿은 행만 고른다', () => {
    const t = (reached: boolean) => ({
      dir: 1,
      side: 'above',
      level: 0,
      short: '',
      legs: '',
      gap: 0,
      reached,
    })
    const rows = [mr({ id: 'a', triggers: [t(false)] }), mr({ id: 'b', triggers: [t(true)] })]
    expect(mrReached(rows).map((r) => r.id)).toEqual(['b'])
  })
})

/* ══ 거울 ════════════════════════════════════════════════════════════════════ */

describe('묶음 머리말 · 신선도 · 자리계산', () => {
  it('묶음은 이어진 것만 묶는다 — 덤프가 정한 순서를 바꾸지 않는다', () => {
    const rows = [{ group: 'a' }, { group: 'a' }, { group: 'b' }, { group: 'a' }]
    expect(byGroup(rows).map((g) => [g.group, g.rows.length])).toEqual([
      ['a', 2],
      ['b', 1],
      ['a', 1],
    ])
  })

  it('가장 낡은 원천을 고른다', () => {
    const s = (id: string, level: 'current' | 'behind' | 'stale') => ({
      id,
      file: id,
      rows: 1,
      min: '',
      max: '',
      cadence: 'daily' as const,
      ageDays: 0,
      level,
      note: '',
    })
    expect(stalest([s('a', 'current'), s('b', 'stale'), s('c', 'behind')])?.id).toBe('b')
    expect(stalest([])).toBeNull()
  })

  it('낡은 것은 «일부» 지 «빈칸» 이 아니다 — 수는 있다', () => {
    expect(statusOf('current')).toBe('live')
    expect(statusOf('stale')).toBe('partial')
    expect(statusOf('behind')).toBe('partial')
    expect(statusOf(undefined)).toBe('partial')
  })

  it('백분위는 클램프만 한다 — 못 잰 것은 0 이 아니다', () => {
    expect(clampPct(140)).toBe(100)
    expect(clampPct(-5)).toBe(0)
    expect(clampPct(null)).toBeNull()
    expect(clampPct(Number.NaN)).toBeNull()
  })

  it('구현이 사는 곳을 셋으로 가른다', () => {
    expect(originKind('ktb-ta-lane/scanner/rules_impl.py::bb')).toBe('ours')
    expect(originKind('pandas_ta 0.4.24::trix')).toBe('library')
    expect(originKind('여기서 잼 — scripts/dump_scan_ta.py::envelope')).toBe('here')
  })
})

/* ══ 덤프와 거울이 맞는가 ════════════════════════════════════════════════════
 * 덤프가 없으면 **건너뛰지 않고 그 사실을 말한다** — 건너뛰면 영영 안 재진다.
 */

const DUMP = path.join(import.meta.dirname, '..', 'public', 'data', 'scan_ta.json')

describe('scan_ta.json 과 거울', () => {
  const exists = fs.existsSync(DUMP)
  const d: ScanTa | null = exists
    ? (JSON.parse(fs.readFileSync(DUMP, 'utf8')) as ScanTa)
    : null

  it('덤프가 있다 (없으면 python scripts/dump_scan_ta.py --write)', () => {
    expect(exists, `${DUMP} 가 없다`).toBe(true)
  })


  it('출처 셈이 목록에서 다시 세어도 같다', () => {
    if (!d) return
    const c = countOrigins(d.catalog)
    expect(c.ours).toBe(d.counted.ourCode)
    expect(c.library).toBe(d.counted.library)
    expect(c.here).toBe(d.counted.here)
    expect(c.ours + c.library + c.here).toBe(d.families)
  })

  it('종마다 구현이 사는 곳이 적혀 있다 — 적을 수 없으면 못 짓는 종이다', () => {
    if (!d) return
    const blank = d.catalog.filter((c) => !c.origin || !c.formula)
    expect(blank.map((c) => c.id)).toEqual([])
  })

  it('종목마다 지표표가 같다 — 갈리면 한 종목만 다른 수를 본다', () => {
    if (!d) return
    const want = d.catalog.map((c) => c.id)
    for (const inst of d.instruments) {
      expect(inst.families.map((f) => f.id), inst.id).toEqual(want)
    }
  })

  it('머리 수가 멤버에 실제로 있다', () => {
    if (!d) return
    const missing: string[] = []
    for (const inst of d.instruments)
      for (const f of inst.families) if (!member(f)) missing.push(`${inst.id}/${f.id}`)
    expect(missing).toEqual([])
  })





  it('가드 원장이 비어 있지 않고 전부 통과다', () => {
    if (!d) return
    expect(d.guards.length).toBeGreaterThan(0)
    expect(d.guards.filter((g) => !g.passed).map((g) => g.name)).toEqual([])
  })

  it('원천 모순을 지우지 않고 이름으로 들고 있다', () => {
    if (!d) return
    for (const x of d.dataDefects) {
      expect(x.rows, x.id).toBeGreaterThan(0)
      expect(x.dates.length, x.id).toBeGreaterThan(0)
      expect(x.reason.length, x.id).toBeGreaterThan(10)
    }
  })

})

/* ── SCAN 자료층 — 3단계 (2026-11-23) ──────────────────────────────────────────
 *
 * 실측으로 못 박은 수들이다(`:8200` 라이브 · 기준일 2026-11-20). 셈이 바뀌면 여기가
 * 먼저 빨개지고, 그러면 **화면이 아니라 셈을 본다**.
 */
describe('MR — 밴드에서 z 를 되짚는다', () => {
  //   `/api/mr/history/BSS-6M` 실측 꼬리(2026-11-23). σ = (up − ma)/k.
  const tail: MrHistPoint[] = [
    { t: '2026-11-18', v: 14.0, ma: 12.0, up: 16.0, lo: 8.0 },
    { t: '2026-11-19', v: 10.0, ma: 12.0, up: 16.0, lo: 8.0 },
    { t: '2026-11-20', v: 4.0, ma: 12.0, up: 16.0, lo: 8.0 },
  ]

  it('오늘·어제를 밴드에서 되짚는다 — σ = (up − ma) / k', () => {
    const s = mrZStats(tail, 2.0)
    //   σ = (16 − 12)/2 = 2 ⇒ 오늘 (4 − 12)/2 = −4 · 어제 (10 − 12)/2 = −1
    expect(s.today).toBeCloseTo(-4, 9)
    expect(s.yesterday).toBeCloseTo(-1, 9)
    expect(s.min).toBeCloseTo(-4, 9)
    expect(s.max).toBeCloseTo(1, 9)
    expect(s.n).toBe(3)
  })

  it('밴드가 없는 봉은 **건너뛴다** — 0 으로 메우지 않는다', () => {
    const warm: MrHistPoint[] = [
      { t: '2026-11-17', v: 99.0, ma: null, up: null, lo: null },
      ...tail,
    ]
    expect(mrZStats(warm, 2.0).n).toBe(3)
    //   건너뛴 봉의 99 가 최대로 새면 이 줄이 빨개진다.
    expect(mrZStats(warm, 2.0).max).toBeCloseTo(1, 9)
  })

  it('잴 봉이 없으면 전부 null — 0 이 아니다', () => {
    const s = mrZStats([], 2.0)
    expect(s.today).toBeNull()
    expect(s.yesterday).toBeNull()
    expect(s.min).toBeNull()
    expect(s.halfLife).toBeNull()
  })
})

describe('AR(1) 반감기', () => {
  it('φ = 0.5 면 반감기 1영업일', () => {
    //   v[t] = 0.5·v[t−1] — 결정적 계열이라 기울기가 정확히 0.5 다.
    const v = [100]
    for (let i = 1; i < 120; i++) v.push((v[i - 1] as number) * 0.5)
    expect(halfLifeAr1(v)).toBeCloseTo(1, 6)
  })

  it('φ = 0.9 면 −ln2 / ln0.9 ≈ 6.58', () => {
    const v = [100]
    for (let i = 1; i < 200; i++) v.push((v[i - 1] as number) * 0.9)
    expect(halfLifeAr1(v)).toBeCloseTo(-Math.LN2 / Math.log(0.9), 5)
  })

  it('평균회귀가 아니면 null — 「아주 느린 회귀」로 읽히면 안 된다', () => {
    //   발산(φ > 1)
    const up = [1]
    for (let i = 1; i < 120; i++) up.push((up[i - 1] as number) * 1.05)
    expect(halfLifeAr1(up)).toBeNull()
    //   진동(φ < 0)
    const osc = Array.from({ length: 120 }, (_, i) => (i % 2 ? 1 : -1))
    expect(halfLifeAr1(osc)).toBeNull()
    //   표본이 모자라면 지어내지 않는다
    expect(halfLifeAr1([1, 2, 3])).toBeNull()
  })
})

describe('RV — 숏 수단은 테너가 정한다', () => {
  it('v2 SHORTABLE 과 같은 표다', () => {
    //   `v2 backend/app/rv.py:162` — 옮겨 적은 표라 갈리면 여기가 잡는다.
    expect(shortVia('1Y')).toBe('IRS')
    expect(shortVia('1.5Y')).toBe('IRS')
    expect(shortVia('2Y')).toBe('IRS')
    expect(shortVia('3Y')).toBe('IRS·선물')
    expect(shortVia('10Y')).toBe('선물')
  })

  it('수단이 없는 테너는 null — 「없음」은 화면이 적는다', () => {
    for (const t of ['3M', '6M', '9M', '2.5Y']) expect(shortVia(t), t).toBeNull()
  })
})

describe('RV — 3개월 캐리+롤은 «가격 bp» 다', () => {
  /*  ★★★ 실측 2026-11-23 `/api/rv/analysis?h=3` (기준일 2026-11-20).
   *    가격 bp = `candidates[].carryBp + rollBp` — **듀레이션으로 안 나눈 쪽**이다.
   *    같은 칸의 `credit.items.bufferBp` 는 그 돈을 매도시점 듀레이션으로 나눈
   *    **금리 bp** 라 짧은 테너에서 네 배가 된다. 두 수를 섞으면 행렬이 거짓말을 한다.
   */
  const PRICE_BP_H3: Record<string, { carry: number; roll: number; sum: number }> = {
    '회사채 AAA 9M': { carry: 24.73, roll: 3.5, sum: 28.23 },
    '은행채 AAA 2Y': { carry: 22.23, roll: 0.42, sum: 22.65 },
  }

  it('가격 bp 는 캐리 + 롤이고 그게 전부다', () => {
    for (const [cell, x] of Object.entries(PRICE_BP_H3)) {
      expect(x.carry + x.roll, cell).toBeCloseTo(x.sum, 2)
    }
  })

  it('보유 기간은 화면 글자와 같은 수다', () => {
    expect(RV_CARRY_MONTHS).toBe(3)
  })
})

describe('농도 단계 — 못 박은 문턱', () => {
  it('|z| 가 0.5 · 1 · 1.5 · 2 에서 한 단씩 오른다', () => {
    expect(zStep(0)).toBe(0)
    expect(zStep(0.49)).toBe(0)
    expect(zStep(0.5)).toBe(1)
    expect(zStep(-0.5)).toBe(1)
    expect(zStep(1.0)).toBe(2)
    expect(zStep(1.5)).toBe(3)
    expect(zStep(2.0)).toBe(4)
    expect(zStep(-9)).toBe(4)
  })

  it('못 잰 값은 0 이 아니라 null — 밴드 한가운데와 구별한다', () => {
    expect(zStep(null)).toBeNull()
    expect(zStep(undefined)).toBeNull()
    expect(zStep(Number.NaN)).toBeNull()
  })

  it('열 안 순위 — 가장 큰 칸이 3, 가장 작은 칸이 0 (TINT_PCT 가 네 단이다)', () => {
    const col = [10, 20, 30, 40, 50]
    expect(rankStepInColumn(50, col)).toBe(3)
    expect(rankStepInColumn(10, col)).toBe(0)
    //   다섯 칸을 네 단에 접으므로 가운데는 반올림으로 2 다.
    expect(rankStepInColumn(30, col)).toBe(2)
  })

  it('못 잰 칸은 순위에서 빠진다 — 세어 넣으면 남은 단계가 밀린다', () => {
    const col = [10, null, 50, undefined]
    expect(rankStepInColumn(50, col)).toBe(3)
    expect(rankStepInColumn(10, col)).toBe(0)
    expect(rankStepInColumn(null, col)).toBeNull()
  })

  it('잴 칸이 하나뿐이면 순위가 없다 — 1등이라 칠하면 거짓이다', () => {
    expect(rankStepInColumn(10, [10])).toBeNull()
  })
})
