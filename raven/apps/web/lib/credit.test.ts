import { describe, expect, it } from 'vitest'
import {
  type CrOffer,
  type CrView,
  type CreditCurveDump,
  type DtsResponse,
  TTM_EDGES,
  cheapOffers,
  curveBoard,
  curveSeries,
  devOf,
  dtsByRank,
  dtsGrid,
  ladderFacts,
  ladderGrid,
  medianHigh,
  offerValue,
  ttmBucket,
} from './credit'

/* 크레딧 탭의 셈 — **이 파일이 재는 것은 「수가 맞나」가 아니라 「섞지 않았나」다.**
 *
 * 이 레인에서 조용히 틀릴 수 있는 자리가 넷이고 넷 다 **그럴듯한 틀린 수**를 낸다:
 *   ① 「민평에」 오퍼(bpe = 0)를 중앙값에 넣으면 거의 모든 칸이 0 이 된다
 *   ② 잔존 칸 경계가 엔진과 갈리면 격자가 **말없이** 다른 칸을 말한다
 *   ③ 짝수 중앙값을 아래쪽으로 고르면 엔진과 대사가 영영 안 맞는다
 *   ④ 「싸다」의 자를 `bpe` 와 `bpc` 사이에서 행마다 다르게 고르면 순위가 잡음이 된다
 * 그래서 시험이 전부 **섞임**을 겨눈다. 수 하나가 맞는지는 대사(`ladderRecon`)가 본다.
 */

/* ── 픽스처 ───────────────────────────────────────────────────────────────────
 * 엔진 응답 모양을 손으로 짰다. 열 이름은 `kbond_schema.CreditQuote` 실측(2026-11-02)에서
 * 왔고, 「민평에」 비율을 실제 책과 비슷하게(3/5) 둔다 — 비율이 작으면 ① 결함이 숨는다. */

function offer(o: Partial<CrOffer>): CrOffer {
  return { t: 50000, s: 'S', ...o }
}

/** 한 칸(회사채 AA0 ~1년)에 다섯 — 값 부른 둘, 「민평에」 셋. */
const CELL_OFFERS: CrOffer[] = [
  offer({ n: '가', cls: '회사채', cls2: '회사채', rt: 'AA0', ttm: 0.5, bpe: 4, bpc: 5 }),
  offer({ n: '나', cls: '회사채', cls2: '회사채', rt: 'AA0', ttm: 0.8, bpe: 10, bpc: 11 }),
  offer({ n: '다', cls: '회사채', cls2: '회사채', rt: 'AA0', ttm: 0.2, bpe: 0, atmp: true }),
  offer({ n: '라', cls: '회사채', cls2: '회사채', rt: 'AA0', ttm: 0.3, bpe: 0, atmp: true }),
  offer({ n: '마', cls: '회사채', cls2: '회사채', rt: 'AA0', ttm: 0.4, bpe: 0, atmp: true }),
]

function view(extra: Partial<CrView> = {}): CrView {
  return {
    T: 60000,
    now: '16:40:00',
    ver: 19,
    age_steps: [60, 300],
    offers: CELL_OFFERS,
    buckets: [
      { k: '회사채|AA0', cls: '회사채', rt: 'AA0', n: 5, nat: 3, mb: 1, bp_med: 7, bpc_med: 8 },
    ],
    heat: {
      /* 엔진이 센 칸 — `n` 은 다섯(「민평에」 포함) · `med` 는 0(안 뺐다) */
      cells: { '회사채|AA0|~1년': { med: 0, n: 5, lo: 0, hi: 10, est: 0 } },
      rows: [],
      buckets: ['~1년', '1~2', '2~3', '3~5', '5~10', '10년+'],
    },
    ...extra,
  }
}

/* ══ 잔존 칸 ══════════════════════════════════════════════════════════════════ */

describe('잔존 칸', () => {
  it('판정이 lo <= ttm < hi 다 — 경계가 위 칸으로 안 넘어간다', () => {
    expect(ttmBucket(0)).toBe('~1년')
    expect(ttmBucket(0.999)).toBe('~1년')
    /* ★1.0 이 「~1년」에 남으면 엔진과 한 칸씩 밀린다 */
    expect(ttmBucket(1)).toBe('1~2')
    expect(ttmBucket(2)).toBe('2~3')
    expect(ttmBucket(3)).toBe('3~5')
    expect(ttmBucket(5)).toBe('5~10')
    expect(ttmBucket(10)).toBe('10년+')
  })

  it('칸 밖은 «없다» — 0 번째 칸으로 떨어지지 않는다', () => {
    /* 엔진의 마지막 칸이 99 로 닫혀 있다. 「무한」이 아니다. */
    expect(ttmBucket(99)).toBeNull()
    expect(ttmBucket(-1)).toBeNull()
    expect(ttmBucket(null)).toBeNull()
    expect(ttmBucket(Number.NaN)).toBeNull()
  })

  it('라벨이 여섯이고 서로 다르다 (한 칸이 두 이름이면 격자 열이 겹친다)', () => {
    const labels = TTM_EDGES.map((e) => e[2])
    expect(labels).toHaveLength(6)
    expect(new Set(labels).size).toBe(6)
  })
})

/* ══ 중앙값 ══════════════════════════════════════════════════════════════════ */

describe('중앙값', () => {
  it('짝수에서 «위쪽»을 고른다 — 엔진 med() 와 같은 자', () => {
    /* ★평균으로 바꾸면 2.5 가 되고 엔진과 대사가 영영 안 맞는다 */
    expect(medianHigh([1, 2, 3, 4])).toBe(3)
    expect(medianHigh([4, 3, 2, 1])).toBe(3)
  })

  it('홀수는 가운데', () => {
    expect(medianHigh([5, 1, 3])).toBe(3)
  })

  it('빈 것은 «못 잰 것» — 0 이 아니다', () => {
    expect(medianHigh([])).toBeNull()
  })
})

/* ══ 재는 자 ══════════════════════════════════════════════════════════════════ */

describe('재는 자', () => {
  it('커브반영이 있으면 그걸로 — 없으면 민평대비', () => {
    expect(offerValue(offer({ bpe: 4, bpc: 5 }))).toBe(5)
    expect(offerValue(offer({ bpe: 4 }))).toBe(4)
  })

  it('둘 다 없으면 «못 잰 것»', () => {
    expect(offerValue(offer({}))).toBeNull()
  })

  it('0 은 값이다 — null 로 접지 않는다', () => {
    expect(offerValue(offer({ bpe: 0 }))).toBe(0)
    expect(offerValue(offer({ bpe: 4, bpc: 0 }))).toBe(0)
  })

  it('무리 대비는 padj 가 고른 자를 쓴다 — 엔진 alarm_hits 와 한 글자 같게', () => {
    /* padj 참이면 bpc − pmed · 거짓이면 bpe − pmed. 섞으면 순위가 잡음이 된다. */
    expect(devOf(offer({ padj: true, bpe: 4, bpc: 9, pmed: 5 }))).toBe(4)
    expect(devOf(offer({ padj: false, bpe: 4, bpc: 9, pmed: 5 }))).toBe(-1)
  })

  it('무리가 없으면 «못 잰 것» — 0 이 아니다', () => {
    expect(devOf(offer({ padj: true, bpc: 9 }))).toBeNull()
    expect(devOf(offer({ padj: true, pmed: 5 }))).toBeNull()
  })
})

/* ══ 격자 ════════════════════════════════════════════════════════════════════ */

describe('격자', () => {
  it('중앙값에서 «민평에»를 뺀다 — 이것이 이 파일이 있는 까닭 ①', () => {
    const g = ladderGrid(view())
    const cell = g.rows[0]?.cells[0]
    /* 다섯 중 값 부른 둘(bpc 5·11) → 짝수라 위쪽 11 */
    expect(cell?.medBp).toBe(11)
    /* ★엔진 값은 0 이다. 둘이 다른 것이 **정상**이고, 같아지면 「민평에」가 안 빠진 것이다. */
    expect(cell?.serverMedBp).toBe(0)
    expect(cell?.medBp).not.toBe(cell?.serverMedBp)
  })

  it('칸 수는 «민평에»를 포함해 센다 — 대사 상대가 엔진 heat.cells.n 이라서', () => {
    const g = ladderGrid(view())
    expect(g.rows[0]?.cells[0]?.n).toBe(5)
    expect(g.rows[0]?.cells[0]?.nQuoted).toBe(2)
    expect(g.recon.mismatch).toEqual([])
    expect(g.recon.checked).toBe(1)
  })

  it('엔진과 칸 수가 갈리면 «화면이 말할 수 있게» 어긋남을 싣는다 — 까닭 ②', () => {
    const v = view()
    /* 엔진이 넷이라고 했다면(= 우리 경계가 갈렸다면) 조용히 지나가지 않는다 */
    const heat = v.heat
    if (heat) heat.cells['회사채|AA0|~1년'] = { med: 0, n: 4 }
    const g = ladderGrid(v)
    expect(g.recon.mismatch).toEqual([
      { key: '회사채|AA0|~1년', mine: 5, server: 4 },
    ])
  })

  it('전부 «민평에» 인 칸은 중앙값이 null 이고 건수는 남는다 — 0 과 섞지 않는다', () => {
    const v = view({
      offers: CELL_OFFERS.filter((o) => o.atmp),
      heat: {
        cells: { '회사채|AA0|~1년': { med: 0, n: 3 } },
        rows: [],
        buckets: ['~1년', '1~2', '2~3', '3~5', '5~10', '10년+'],
      },
    })
    const cell = ladderGrid(v).rows[0]?.cells[0]
    expect(cell?.n).toBe(3)
    expect(cell?.nQuoted).toBe(0)
    expect(cell?.medBp).toBeNull()
    expect(cell?.bestBp).toBeNull()
  })

  it('호가가 없는 칸은 null — 「0bp」가 아니다', () => {
    const g = ladderGrid(view())
    /* 둘째 칸(1~2)에는 아무것도 없다 */
    expect(g.rows[0]?.cells[1]).toBeNull()
  })

  it('행의 가장 싼 칸을 집는다 — 색이 아니라 굵기가 읽을 수 있게', () => {
    const v = view({
      offers: [
        ...CELL_OFFERS,
        offer({ n: '바', cls: '회사채', cls2: '회사채', rt: 'AA0', ttm: 1.5, bpe: 30, bpc: 30 }),
      ],
      heat: {
        cells: {
          '회사채|AA0|~1년': { med: 0, n: 5 },
          '회사채|AA0|1~2': { med: 30, n: 1 },
        },
        rows: [],
        buckets: ['~1년', '1~2', '2~3', '3~5', '5~10', '10년+'],
      },
    })
    expect(ladderGrid(v).rows[0]?.cheapestBucket).toBe('1~2')
  })

  it('행 집합·순서를 «서버에서» 받는다 — 위험순 상수를 베끼지 않는다', () => {
    const v = view({
      buckets: [
        { k: '무위험|AAA', cls: '무위험', rt: 'AAA', n: 1 },
        { k: '회사채|AA0', cls: '회사채', rt: 'AA0', n: 5, nat: 3 },
      ],
    })
    expect(ladderGrid(v).rows.map((r) => r.key)).toEqual(['무위험|AAA', '회사채|AA0'])
  })

  it('기준 두 행(국고채·통안채)은 엔진 값을 그대로 쓴다 — 그 책은 offers 에 없다', () => {
    const v = view({
      classes: [{ cls: '국고', n: 40, gov: true }],
      heat: {
        cells: { '국고채|미상|2~3': { med: -2.37, n: 5, lo: -4.15, hi: -1.5, est: 0 } },
        rows: [['국고채', null]],
        buckets: ['~1년', '1~2', '2~3', '3~5', '5~10', '10년+'],
      },
    })
    const base = ladderGrid(v).rows.find((r) => r.kind === 'base')
    expect(base?.label).toBe('국고채')
    expect(base?.n).toBe(40)
    expect(base?.cells[2]?.medBp).toBe(-2.37)
    /* 기준 행은 대사 대상이 아니다(엔진 값을 쓰므로 늘 맞는다 — 세면 대사가 거짓말한다) */
    expect(ladderGrid(v).recon.checked).toBe(1)
  })
})

/* ══ 싼 것부터 ════════════════════════════════════════════════════════════════ */

describe('싼 것부터', () => {
  const ranked = view({
    offers: [
      offer({ n: '싼것', pr: 1, pn: 5, pk: 'A ~1년', padj: true, bpc: 12, bpe: 12, pmed: 2 }),
      offer({ n: '중간', pr: 3, pn: 5, pk: 'A ~1년', padj: true, bpc: 5, bpe: 5, pmed: 2 }),
      offer({ n: '못잼', pr: 5, pn: 5, pk: 'A ~1년', padj: true, bpe: 1 }),
      offer({ n: '순위없음', bpe: 99 }),
    ],
  })

  it('무리 대비 큰 것부터 — 원값으로 세우지 않는다 (까닭 ④)', () => {
    expect(cheapOffers(ranked).map((r) => r.name)).toEqual(['싼것', '중간', '못잼'])
  })

  it('못 잰 것은 «뒤로» — 0 으로 보면 중간에 선다', () => {
    const rows = cheapOffers(ranked)
    expect(rows[rows.length - 1]?.name).toBe('못잼')
    expect(rows[rows.length - 1]?.devBp).toBeNull()
  })

  it('순위 없는 오퍼는 «뺀다» — 섞으면 「싸다」의 근거가 행마다 달라진다', () => {
    expect(cheapOffers(ranked).some((r) => r.name === '순위없음')).toBe(false)
  })

  it('나이는 책의 T 에서 재고 음수를 안 낸다', () => {
    const v = view({ T: 100, offers: [offer({ t: 500, pr: 1, bpe: 1, pmed: 0, padj: false })] })
    expect(cheapOffers(v)[0]?.ageSec).toBe(0)
  })

  it('뺀 건수를 «수로» 말한다 — 조용히 줄이지 않는다', () => {
    const g = ladderGrid(ranked)
    const f = ladderFacts(ranked, g, cheapOffers(ranked))
    expect(f.offers).toBe(4)
    expect(f.ranked).toBe(3)
    expect(f.noPeer).toBe(1)
  })

  it('사실 띠가 «민평에»와 값 부름을 따로 센다', () => {
    const v = view()
    const f = ladderFacts(v, ladderGrid(v), cheapOffers(v))
    expect(f.offers).toBe(5)
    expect(f.atMmp).toBe(3)
    expect(f.quoted).toBe(2)
  })
})

/* ══ 등급 커브 ════════════════════════════════════════════════════════════════ */

function pt(tenor: string, years: number, lvl: number | null, vs: number | null) {
  return {
    tenor,
    years,
    level: lvl,
    vsBaseBp: vs,
    d1Bp: null,
    d5Bp: null,
    d21Bp: null,
    vsBaseD1Bp: null,
    vsBaseD5Bp: null,
    vsBaseD21Bp: null,
    mtdBp: null,
    vsBaseMTDBp: null,
    range1y: null,
    range1yN: 0, range3y: null, range3yN: 0, spreadRange1y: null, spreadRange1yN: 0, spreadRange3y: null, spreadRange3yN: 0,
  }
}

const dump: CreditCurveDump = {
  generated: '2026-11-02T17:00:00+09:00',
  today: '2026-11-02',
  asof: '2026-10-30',
  base: 'KTB',
  baseLabel: '국고채',
  tenors: [
    { tenor: '3Y', years: 3 },
    { tenor: '30Y', years: 30 },
  ],
  lags: [{ id: 'd1', rows: 1, from: null }],
  rangeRows: 252,
  types: [
    /* SQL 의 `ORDER BY bond_type` 순서(알파벳)로 넣는다 — 위험순으로 다시 세우는지 본다 */
    {
      code: 'BD',
      label: '은행채 AAA',
      labelSource: 'creditdts',
      isBase: false,
      pts: [pt('3Y', 3, 4.102, 39.2), pt('30Y', 30, null, null)],
      missingTenors: ['30Y'],
    },
    {
      code: 'CB1',
      label: '회사채 AAA',
      labelSource: 'creditdts',
      isBase: false,
      pts: [pt('3Y', 3, 4.206, 49.6), pt('30Y', 30, null, null)],
      missingTenors: ['30Y'],
    },
    {
      code: 'KTB',
      label: '국고채',
      labelSource: 'ours',
      isBase: true,
      pts: [pt('3Y', 3, 3.71, null), pt('30Y', 30, 4.112, null)],
      missingTenors: [],
    },
  ],
  /* ★ `bondTypes` 는 **덤프가 싣는 수**(오너의 여덟)이고 `bondTypesInSource` 는 원천의 수다.
     둘이 다르다는 것이 사실이고, `droppedTypes` 가 **뺀 것을 이름으로** 말한다. */
  counts: {
    rows: 20100,
    dates: 1675,
    bondTypes: 8,
    bondTypesInSource: 12,
    droppedTypes: ['CB2', 'CB3', 'CB4', 'CB5'],
    tenorCols: 13,
    zeroCells: 24298,
    totalCells: 261300,
  },
  sources: [],
  absent: [],
}

describe('등급 커브', () => {
  it('보드가 «위험순»으로 선다 — 알파벳순이면 사다리가 안 보인다', () => {
    expect(curveBoard(dump, '3Y').map((r) => r.code)).toEqual(['KTB', 'BD', 'CB1'])
  })

  it('그림에서 기준(국고)은 국고 대비 계열에서 «뺀다» — 자기 대비는 0 이라 뜻이 없다', () => {
    const lv = curveSeries(dump, 'level', ['3Y', '30Y']).map((s) => s.name)
    const vs = curveSeries(dump, 'vsBaseBp', ['3Y', '30Y']).map((s) => s.name)
    expect(lv).toContain('국고채 (%)')
    expect(vs.some((n) => n.startsWith('국고채'))).toBe(false)
  })

  it('못 잰 칸이 null 로 남는다 — 0 으로 메우면 선이 바닥을 찍는다', () => {
    const bd = curveSeries(dump, 'level', ['3Y', '30Y']).find((s) => s.name.startsWith('은행채'))
    expect(bd?.points).toEqual([4.102, null])
  })

  it('라벨 출처를 들고 간다 — 지어낸 이름과 원천 이름을 섞지 않는다', () => {
    const rows = curveBoard(dump, '3Y')
    expect(rows.find((r) => r.code === 'KTB')?.labelSource).toBe('ours')
    expect(rows.find((r) => r.code === 'BD')?.labelSource).toBe('creditdts')
  })

  it('없는 테너를 물으면 빈 보드 — 0 행을 지어내지 않는다', () => {
    expect(curveBoard(dump, '7Y')).toEqual([])
  })
})

/* ══ DTS ═════════════════════════════════════════════════════════════════════ */

const dts: DtsResponse = {
  asof: '2026-10-30',
  days: 1675,
  window: 252,
  floorBp: 5,
  basis: '국고 대비 스프레드가 제 평소보다 얼마나 벌어졌나 ÷ 지금 스프레드',
  excluded: [],
  items: [
    { sector: 'KDB', sectorLabel: '산금채 AAA', tenor: '3M', years: 0.25, nowBp: 26.8, meanBp: 20.9, denomBp: 26.8, floored: false, z: 0.222, seriesId: 'DTS-KDB-3M', rank: 48 },
    { sector: 'KDB', sectorLabel: '산금채 AAA', tenor: '6M', years: 0.5, nowBp: 44.3, meanBp: 24.6, denomBp: 44.3, floored: false, z: 0.444, seriesId: 'DTS-KDB-6M', rank: 5 },
    { sector: 'BD', sectorLabel: '은행채 AAA', tenor: '3M', years: 0.25, nowBp: 29.3, meanBp: 21.1, denomBp: 29.3, floored: false, z: 0.28, seriesId: 'DTS-BD-3M', rank: 27 },
  ],
}

describe('DTS', () => {
  it('순위는 레거시가 매긴 것을 쓴다 — 다시 세지 않는다', () => {
    expect(dtsByRank(dts).map((i) => i.seriesId)).toEqual([
      'DTS-KDB-6M',
      'DTS-BD-3M',
      'DTS-KDB-3M',
    ])
  })

  it('격자의 행·열 집합이 응답에 나온 순서를 따른다', () => {
    const g = dtsGrid(dts)
    expect(g.tenors).toEqual(['3M', '6M'])
    expect(g.rows.map((r) => r.sector)).toEqual(['KDB', 'BD'])
  })

  it('빈 칸은 null — 「z 가 0」이 아니다', () => {
    const g = dtsGrid(dts)
    expect(g.rows.find((r) => r.sector === 'BD')?.cells[1]).toBeNull()
  })
})

/* ⛔ [job3 2026-11-06] 호가 두께 시험 셋(「호가 두께」·「두께 트리맵」·「두께 산점」)을
 * 뺐다 — `lib/credit.ts::thicknessRows`·`thicknessTreemap`·`thicknessScatter` 가
 * 유일한 소비자(`quotes/bonds/_Thickness.tsx`)와 함께 나갔다. */

