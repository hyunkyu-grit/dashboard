import { describe, expect, it } from 'vitest'
import type { Universe, UniverseRow } from './api'
import type { FlowDaily } from './flow'
import {
  ageHours,
  bandOf,
  CAL_GAPS,
  cardTally,
  clockLabel,
  closeLine,
  closeTone,
  dDays,
  decodeEntities,
  detailRows,
  FACTOR_GAPS,
  factorRows,
  flowThree,
  glance,
  nextEvents,
  opsSections,
  opsTally,
  CREDIT_EIGHT,
  CREDIT_NAME,
  creditName,
  bigRows,
  eventRows,
  HEADLINE_MAX,
  gridKeeps,
  parseBrief,
  phaseOf,
  sessionOf,
  premarketLedes,
  premarketLine,
  rangeEdges,
  readingTime,
  rowGood,
  scoreCard,
  scoreFromNext,
  scoreMany,
  snapHeadlines,
  splitLabel,
  tenorGrid,
  tenorTally,
  yesterdayKr,
  type Calendar,
  type Card,
  type Scored,
  type SnapRow,
  type TodaySnapshot,
} from './today'

/* 「오늘」의 셈을 시험으로 못박는다.
 *
 * ★ 수는 **2026-08-24 주간 리포트 PDF 에서 읽은 값**이 아니라, 그 표의 **정의**를 시험한다.
 *   PDF 의 3.879 는 그날의 커브이고 우리 자료는 다른 날이라 값으로 맞출 수 없다.
 *   맞춰야 하는 것은 정의와 **단위**다 — 스팁 95.700 이 bp 라는 사실이 그 증거다.
 */

function row(label: string, now: number | null, d1: number | null): UniverseRow {
  return {
    id: label,
    label,
    kind: 'govt',
    unit: '%',
    now,
    deltas: { d1, mtd: null, ytd: null },
    basisValues: { d1: null, mtd: null, ytd: null },
    range1y: null,
    sortKey: [0],
    quoted: true,
    movePct: null,
    key: false,
  }
}

function universe(rows: UniverseRow[]): Universe {
  return { asof: '2026-10-30', rows, sources: {}, absent: [] }
}

/* 1Y 3.0% · 3Y 3.5% · 10Y 4.0% — 손으로 셀 수 있는 수로 골랐다.
 *   레벨 = (3.0+3.5+4.0)/3 = 3.5 %
 *   스팁 = (4.0-3.0)×100   = 100 bp
 *   커브 = (2×3.5-3.0-4.0)×100 = 0 bp   ← 0 이 나오는 자리를 일부러 둔다 */
const U = universe([row('국고 1Y', 3.0, -1), row('국고 3Y', 3.5, 2), row('국고 10Y', 4.0, 5)])

describe('요인 스코어보드 [A] — 정의와 단위', () => {
  const f = factorRows(U)

  it('세 요인의 정의를 글자로 같이 넘긴다 — 화면이 제 손으로 적지 않게', () => {
    expect(f.map((x) => x.definition)).toEqual(['(1Y+3Y+10Y)/3', '10Y - 1Y', '2x3Y - 1Y - 10Y'])
  })

  it('레벨은 평균이라 % 다', () => {
    expect(f[0]?.unit).toBe('%')
    expect(f[0]?.now).toBeCloseTo(3.5, 10)
  })

  it('스팁·커브는 차라서 bp 다 — PDF 의 95.700 이 0.957 이 아닌 까닭', () => {
    expect(f[1]?.unit).toBe('bp')
    expect(f[1]?.now).toBeCloseTo(100, 10)
    expect(f[2]?.unit).toBe('bp')
    expect(f[2]?.now).toBeCloseTo(0, 10)
  })

  it('변화분은 이미 bp 라 ×100 하지 않는다 — 같이 올리면 변화가 100배가 된다', () => {
    expect(f[0]?.deltas.d1).toBeCloseTo((-1 + 2 + 5) / 3, 10)
    expect(f[1]?.deltas.d1).toBeCloseTo(5 - -1, 10)
    expect(f[2]?.deltas.d1).toBeCloseTo(2 * 2 - -1 - 5, 10)
  })

  it('테너가 빠지면 요인 전체가 못 잰 것이다 — 0 으로 메우면 스팁이 -10Y 가 된다', () => {
    const g = factorRows(universe([row('국고 1Y', 3.0, -1), row('국고 3Y', 3.5, 2)]))
    expect(g.every((x) => x.now === null)).toBe(true)
    expect(g.every((x) => x.deltas.d1 === null)).toBe(true)
  })

  it('「0」과 「아직 못 잰다」가 섞이지 않는다 — 커브 0bp 는 값이고 백분위는 못 잰 것이다', () => {
    expect(f[2]?.now).toBe(0)
    expect(f[2]?.pct).toBeNull()
    expect(f.every((x) => x.pct === null), '요인 백분위는 결합분포 없이 못 만든다').toBe(true)
  })
})

describe('오늘 한눈에', () => {
  const g = glance(U)

  it('3Y·10Y 는 수준(%) 이고 3s10s 는 차(bp) 다', () => {
    expect(g.map((x) => x.unit)).toEqual(['%', '%', 'bp'])
    expect(g[2]?.now).toBeCloseTo(50, 10)
    expect(g[2]?.d1).toBeCloseTo(5 - 2, 10)
  })

  it('없는 테너는 null — 빈 수를 0 으로 그리지 않는다', () => {
    const h = glance(universe([row('국고 1Y', 3.0, -1)]))
    expect(h.every((x) => x.now === null)).toBe(true)
  })
})

describe('아침 브리프 — 한 글자도 버리지 않는다', () => {
  it('엔티티를 푼다. &amp; 를 마지막에 풀어 두 번 풀리지 않는다', () => {
    expect(decodeEntities('S&amp;P500')).toBe('S&P500')
    expect(decodeEntities('&amp;lt;sup&amp;gt;')).toBe('&lt;sup&gt;')
    expect(decodeEntities('&middot;')).toBe('·')
  })

  it('링크는 주소를 잃지 않고 제목을 글자로 남긴다', () => {
    const b = parseBrief('· <a href="https://x.test/a?b=1&amp;c=2">제목</a> (CNBC)')
    const spans = b[0]?.[0]?.spans ?? []
    expect(spans[0]?.text).toBe('· ')
    expect(spans[1]).toEqual({ text: '제목', href: 'https://x.test/a?b=1&c=2' })
    expect(spans[2]?.text).toBe(' (CNBC)')
  })

  it('꺾쇠가 화면에 글자로 서지 않는다', () => {
    const b = parseBrief('<a href="u">t</a>')
    const all = b.flat().flatMap((l) => l.spans.map((s) => s.text)).join('')
    expect(all).not.toContain('<')
    expect(all).not.toContain('>')
  })

  it('빈 줄은 단락 경계다 — 줄을 버리지 않는다', () => {
    const b = parseBrief('[10/30(금)] 머리\n\n■ 한눈에 보기\n· 하나\n· 둘\n')
    expect(b.length).toBe(2)
    expect(b[0]?.[0]?.kind).toBe('title')
    expect(b[1]?.[0]?.kind).toBe('section')
    expect(b[1]?.length).toBe(3)
  })

  it('원본의 … 를 우리가 더 자르지 않는다', () => {
    const src = '· <a href="u">Dollar rises for October as rate hike bets remain elevate…</a> (Investing)'
    const got = parseBrief(src).flat()[0]?.spans[1]?.text
    expect(got).toBe('Dollar rises for October as rate hike bets remain elevate…')
  })
})

describe('D-n', () => {
  it('달력일로 센다', () => {
    expect(dDays('2026-11-02', '2026-11-06')).toBe(4)
    expect(dDays('2026-11-02', '2026-11-02')).toBe(0)
    expect(dDays('2026-11-02', '2026-12-09')).toBe(37)
  })

  it('못 읽는 날짜는 null 이고 0 이 아니다', () => {
    expect(dDays('2026-11-02', '')).toBeNull()
    expect(dDays('없음', '2026-11-02')).toBeNull()
  })

  it('지난 이벤트는 빼고 앞에서 limit 개만', () => {
    const cal: Calendar = {
      generated: '',
      today: '2026-11-02',
      events: [
        { date: '2026-10-30', time: '', tz: 'ET', who: 'Fed', kind: 'FOMC', title: '지난 것' },
        { date: '2026-11-03', time: '10:00', tz: 'ET', who: 'BLS', kind: '지표', title: 'JOLTS' },
        { date: '2026-11-06', time: '08:30', tz: 'ET', who: 'BLS', kind: '지표', title: '고용' },
        { date: '2026-12-09', time: '', tz: 'ET', who: 'Fed', kind: 'FOMC', title: 'FOMC' },
      ],
      sources: [],
      absent: [],
    }
    const n = nextEvents(cal, '2026-11-02', 2)
    expect(n.map((e) => e.title)).toEqual(['JOLTS', '고용'])
    expect(n[0]?.dn).toBe(1)
  })
})

describe('상황판 — 규율 셋', () => {
  const status = {
    generated: '2026-10-30 15:14:50',
    tasks: { status: 'fail', n: 32, n_fail: 2, why: '실패 둘', rows: [{ name: 'A', verdict: 'fail', why: 'rc 1' }] },
    feed: { status: 'ok', age_h: 0 },
    backend: { status: 'ok', n_msg: 10915 },
    gate: { status: 'ok' },
    web: { status: 'fail', n_drift: 1, rows: [] },
    survival: { status: 'ok', mb: 637 },
    n_fail: 2,
    n_unknown: 0,
  }

  it('구역 여섯을 언제나 돌려준다 — 파일에 없는 구역은 사라지지 않고 모름이 된다', () => {
    const s = opsSections({ generated: 'x' })
    expect(s.length).toBe(6)
    expect(s.every((x) => x.verdict === 'unknown'), '못 물어본 것은 초록이 아니다').toBe(true)
  })

  it('② 모르는 상태 글자는 초록으로 떨어지지 않는다', () => {
    const s = opsSections({ ...status, gate: { status: '처음 보는 글자' } })
    const gate = s.find((x) => x.id === 'gate')
    expect(gate?.verdict).toBe('other')
    expect(opsTally(status, s).ok).toBe(3)
  })

  it('③ 모름은 따로 센다 — 초록·고장 어느 쪽에도 안 들어간다', () => {
    const s = opsSections({ ...status, feed: { status: 'unknown', why: '폴더가 없다' } })
    const t = opsTally({}, s)
    expect([t.ok, t.fail, t.unknown, t.other]).toEqual([3, 2, 1, 0])
    expect(t.ok + t.fail + t.unknown + t.other).toBe(t.n)
  })

  it('파일이 적어 둔 수와 우리가 센 수를 대사한다', () => {
    const s = opsSections(status)
    expect(opsTally(status, s).mismatch, '맞으면 조용하다').toBeNull()
    expect(opsTally({ ...status, n_fail: 0 }, s).mismatch).toContain('고장')
  })

  it('구역이 들고 있는 사실을 버리지 않는다', () => {
    const tasks = opsSections(status).find((x) => x.id === 'tasks')
    expect(tasks?.facts.find((f) => f.k === '작업 수')?.v).toBe(32)
    expect(tasks?.rows[0]?.why).toBe('rc 1')
  })

  it('판이 몇 시간 전 것인가 — 못 읽으면 null 이고 0 이 아니다', () => {
    const now = Date.parse('2026-10-30T18:14:50')
    expect(ageHours('2026-10-30 15:14:50', now)).toBeCloseTo(3, 6)
    expect(ageHours(undefined, now)).toBeNull()
    expect(ageHours('어제', now)).toBeNull()
  })
})

/* ══════════════════════════════════════════════════════════════════════════════
 * 장전 · 장마감 브리핑
 * ══════════════════════════════════════════════════════════════════════════════
 *
 * ★ 가장 중요한 시험은 **채점**이다. 본보기에서 가져온 것의 핵이 「아침 판을 저녁에 센다」
 *   이고, 그것이 조용히 틀리면 화면이 사전등록 규약을 깨면서도 초록으로 보인다.
 *   그래서 「적중·빗나감」보다 **보류가 제대로 나는지**를 더 많이 센다 — 못 센 것을
 *   빗나감으로 떨어뜨리면 적중률이 거짓이 된다.
 */

function anyRow(
  label: string,
  kind: UniverseRow['kind'],
  unit: string,
  now: number | null,
  d1: number | null,
  pct: number | null = null,
): UniverseRow {
  return {
    id: label,
    label,
    kind,
    unit,
    now,
    deltas: { d1, mtd: null, ytd: null },
    basisValues: { d1: null, mtd: null, ytd: null },
    range1y: pct == null ? null : { min: 1, max: 9, avg: 5, pct },
    sortKey: [0],
    quoted: true,
    movePct: null,
    key: false,
  }
}

/** 카드 한 장. 시험마다 바꿀 칸만 덮어쓴다. */
function card(over: Partial<Card> = {}): Card {
  return {
    date: '2026-11-03',
    writtenAt: '2026-11-03T07:40:00+09:00',
    late: false,
    prereg: true,
    openAt: '09:00',
    rule: {
      id: 'us10y-sign-v1',
      thresholdBp: 2,
      says: '',
      judge: '',
      why: '',
      inputId: 'us10y',
      judgeId: 'govt10y',
    },
    stance: '우호',
    stanceBand: 'down',
    input: { us10yDeltaBp: -5, us2yDeltaBp: -3, asof: '2026-11-02', collectedKst: '', source: '' },
    base: { asof: '2026-11-02', govt10y: 4.0, govt3y: 3.7, source: '', why: null },
    ...over,
  }
}

describe('시계 — 판을 고르는 것이지 자료를 고르는 것이 아니다', () => {
  it('15:30 을 넘으면 장마감 판이 먼저다', () => {
    expect(phaseOf(new Date('2026-11-03T09:00:00'))).toBe('premarket')
    expect(phaseOf(new Date('2026-11-03T15:29:00'))).toBe('premarket')
    expect(phaseOf(new Date('2026-11-03T15:30:00'))).toBe('close')
    expect(phaseOf(new Date('2026-11-03T23:59:00'))).toBe('close')
  })

  it('머리의 시각은 본보기와 같은 꼴이다', () => {
    expect(clockLabel(new Date('2026-11-03T07:32:00'))).toBe('26.11.03 07:32')
  })
})

describe('읽는 시간 — 지어내지 않고 센다', () => {
  it('공백을 뺀 글자 수로 센다', () => {
    const r = readingTime(['가 나 다', '라\n마'])
    expect(r.chars).toBe(5)
    expect(r.perMinute).toBe(500)
  })

  it('글이 없으면 0분이다 — 없는 글에 1분을 붙이지 않는다', () => {
    expect(readingTime([]).minutes).toBe(0)
    expect(readingTime(['', '  ']).minutes).toBe(0)
  })

  it('한 글자라도 있으면 최소 1분이다', () => {
    expect(readingTime(['가']).minutes).toBe(1)
    expect(readingTime(['가'.repeat(1500)]).minutes).toBe(3)
  })
})

describe('세 칸 — 아침과 저녁이 같은 자를 쓴다', () => {
  it('문턱 위아래로 가른다', () => {
    expect(bandOf(-2)).toBe('down')
    expect(bandOf(-1.9)).toBe('flat')
    expect(bandOf(0)).toBe('flat')
    expect(bandOf(1.9)).toBe('flat')
    expect(bandOf(2)).toBe('up')
  })

  it('못 잰 값은 보합이 아니다', () => {
    expect(bandOf(null)).toBeNull()
    expect(bandOf(undefined)).toBeNull()
    expect(bandOf(Number.NaN)).toBeNull()
  })

  it('문턱을 바꾸면 칸이 바뀐다 — 카드가 제 문턱을 들고 다니는 까닭', () => {
    expect(bandOf(-5, 10)).toBe('flat')
    expect(bandOf(-5, 2)).toBe('down')
  })
})

describe('금리 내린 테너 수 — 0 과 못 잰 것을 섞지 않는다', () => {
  const u = universe([
    anyRow('국고 1Y', 'govt', '%', 3.0, -3),
    anyRow('국고 3Y', 'govt', '%', 3.5, 0),
    anyRow('국고 10Y', 'govt', '%', 4.0, 5),
    anyRow('국고 20Y', 'govt', '%', 4.1, null),
    anyRow('통안 3Y', 'credit', 'bp', 6, -1),
  ])

  it('국고만 세고 넷이 합쳐 n 이 된다', () => {
    const t = tenorTally(u)
    expect(t).toEqual({ n: 4, down: 1, up: 1, flat: 1, absent: 1 })
    expect(t.down + t.up + t.flat + t.absent).toBe(t.n)
  })
})

describe('큰 수 — 몇 개까지 세우나', () => {
  const snapOf = (n: number) =>
    ({
      overnight: {
        asof: '2026-11-02',
        rows: Array.from({ length: n }, (_, i) => ({ id: `r${i}`, big: true }) as unknown as SnapRow),
      },
    }) as unknown as TodaySnapshot

  it('띠는 넷에서 끊는다 — 여섯이 같은 크기로 서면 답이 안 갈린다', () => {
    expect(HEADLINE_MAX).toBe(4)
    expect(bigRows(snapOf(6))).toHaveLength(4)
  })

  it('띠 + 표 = **전부**. 어느 쪽에도 안 드는 계열이 없다', () => {
    const s = snapOf(6)
    const ids = new Set([...bigRows(s), ...detailRows(s)].map((r) => r.id))
    expect(ids.size, '겹치지도 빠지지도 않는다').toBe(6)
    expect(detailRows(s).map((r) => r.id), '띠에서 밀린 둘이 표로 내려온다').toEqual(['r4', 'r5'])
  })
})

describe('일정 — 표 하나로 잇는다', () => {
  const cal = {
    generated: '',
    today: '2026-11-03',
    sources: [],
    absent: [],
    events: [
      { date: '2026-11-03', time: '23:00', tz: 'KST', who: 'BLS', kind: '지표', title: 'JOLTS' },
      { date: '2026-11-03', time: '', tz: 'KST', who: 'BLS', kind: '지표', title: 'JOLTS' },
      { date: '2026-11-05', time: '', tz: 'KST', who: 'FOMC', kind: '회의', title: '의사록' },
      { date: '2026-11-09', time: '', tz: 'KST', who: '한은', kind: '회의', title: '금통위' },
    ],
  } as unknown as Calendar

  it('오늘 것이 두 번 들지 않는다 — 이어 붙이면 그렇게 된다', () => {
    const rows = eventRows(cal, '2026-11-03', 6)
    expect(rows.filter((e) => e.dn === 0)).toHaveLength(2)
    expect(rows).toHaveLength(4)
  })

  it('한도는 **뒤에만** 건다 — 오늘 것은 안 자른다', () => {
    const rows = eventRows(cal, '2026-11-03', 1)
    expect(rows.map((e) => e.dn), '오늘 둘 + 뒤 하나').toEqual([0, 0, 2])
  })

  it('지난 것은 안 든다', () => {
    expect(eventRows(cal, '2026-11-06', 6).map((e) => e.dn)).toEqual([3])
  })
})

describe('테너 × 상품 — 축을 종목에서 바꾼 자리', () => {
  it('상품 이름은 마지막 토막을 떼어 만든다 — 등급이 상품의 일부다', () => {
    expect(splitLabel('회사 AAA 10Y')).toEqual({ product: '회사 AAA', tenor: '10Y' })
    expect(splitLabel('국고 10Y')).toEqual({ product: '국고', tenor: '10Y' })
    expect(splitLabel('BSS')).toEqual({ product: 'BSS', tenor: '' })
  })

  it('행마다 좋·나쁨이 다르다 — RV 는 색이 없다', () => {
    expect(rowGood(anyRow('국고 3Y', 'govt', '%', 1, 1))).toBe('down')
    expect(rowGood(anyRow('산금 3Y', 'credit', 'bp', 1, 1))).toBe('down')
    expect(rowGood(anyRow('BSS 3Y', 'bss', 'bp', 1, 1)), 'BSS 는 싸냐 비싸냐다').toBe('none')
    expect(rowGood(anyRow('퓨처스왑 3Y', 'futuresswap', 'bp', 1, 1))).toBe('none')
    expect(rowGood(anyRow('3년 국채선물 가격', 'futures', '가격', 1, 1))).toBe('up')
    expect(rowGood(anyRow('3년 국채선물 저평가', 'futures', '가격', 1, 1))).toBe('none')
    expect(rowGood(anyRow('3년 국채선물 내재금리', 'futures', '%', 1, 1))).toBe('down')
  })

  it('없는 칸은 null 이고 0 이 아니다', () => {
    const g = tenorGrid(
      universe([
        anyRow('국고 3Y', 'govt', '%', 3.5, 2),
        anyRow('국고 10Y', 'govt', '%', 4.0, 3),
        anyRow('통안 3Y', 'credit', 'bp', 6, -1),
      ]),
    )
    expect(g.tenors).toEqual(['3Y', '10Y'])
    expect(g.rows.map((r) => r.id)).toEqual(['국고', '통안'])
    expect(g.rows[1]?.cells[1], '통안 10Y 는 없다').toBeNull()
    expect(g.rows[1]?.cells[0]?.d1).toBe(-1)
  })

  /* ★ [OWNER 2026-11-03] 「우리가 보는 크레딧 여덟」. 지우는 게 아니라 **층을 가른다**. */
  it('레거시 이름을 덤프 이름으로 옮긴다 — 섹터가 아니라 섹터+등급이 한 칸이다', () => {
    expect(creditName('특수'), '오너 말로 공사채 AAA').toBe('공사채 AAA')
    expect(creditName('기타금융'), '오너 말로 캐피탈채 AA-').toBe('캐피탈채 AA-')
    expect(creditName('통안'), '덤프는 통안증권이라 적는다').toBe('통안증권')
    expect(creditName('회사 AAA')).toBe('회사채 AAA')
    /* U+2212 빼기표 — 눈으로 같아 보이지만 ASCII 하이픈이 아니다. */
    expect(creditName('회사 AA−')).toBe('회사채 AA-')
    expect(creditName('회사 AA-'), 'ASCII 하이픈은 레거시 키가 아니다 — 그대로 돌려준다').toBe(
      '회사 AA-',
    )
    expect(creditName('아직 없는 섹터'), '모르는 이름은 버리지 않고 제 이름으로').toBe(
      '아직 없는 섹터',
    )
  })

  it('매핑이 가리키는 여덟이 실제로 CREDIT_EIGHT 다 — 두 자리에 적힌 이름이 안 갈리게', () => {
    const mapped = Object.values(CREDIT_NAME)
    for (const name of CREDIT_EIGHT) expect(mapped, `${name} 가 매핑 밖에 있다`).toContain(name)
    expect(CREDIT_EIGHT).toHaveLength(8)
  })

  it('여덟만 그린다 — BSS·퓨처스왑은 크레딧이 아니라 그대로 선다', () => {
    expect(gridKeeps('govt', '국고채')).toBe(true)
    expect(gridKeeps('credit', '캐피탈채 AA-')).toBe(true)
    expect(gridKeeps('credit', '회사채 AA+'), '[OWNER 「지워」] 접기에도 두지 않는다').toBe(false)
    expect(gridKeeps('credit', '회사채 A')).toBe(false)
    expect(gridKeeps('bss', 'BSS'), '스왑스프레드는 크레딧이 아니다').toBe(true)
    expect(gridKeeps('futuresswap', '퓨처스왑'), '선물스왑도 크레딧이 아니다').toBe(true)
  })

  it('격자가 뺀 행을 **이름으로 말한다** — 조용히 사라지지 않는다', () => {
    const g = tenorGrid(
      universe([
        anyRow('국고 3Y', 'govt', '%', 3.5, 2),
        anyRow('특수 3Y', 'credit', 'bp', 12, 1),
        anyRow('회사 AA+ 3Y', 'credit', 'bp', 30, 1),
        anyRow('회사 A 3Y', 'credit', 'bp', 40, 1),
        anyRow('BSS 3Y', 'bss', 'bp', 2, 1),
      ]),
    )
    expect(g.rows.map((r) => r.label)).toEqual(['국고채', '공사채 AAA', 'BSS'])
    expect(g.dropped).toEqual(['회사채 AA+', '회사채 A'])
    /* id 는 레거시 이름이다 — 이름을 고쳐도 리액트 키가 안 흔들린다. */
    expect(g.rows.map((r) => r.id)).toEqual(['국고', '특수', 'BSS'])
  })

  it('뺀 행에만 있던 테너는 **열로도 안 남는다** — 전 행이 · 인 유령 열이 생긴다', () => {
    const g = tenorGrid(
      universe([
        anyRow('국고 3Y', 'govt', '%', 3.5, 2),
        anyRow('회사 AA 20Y', 'credit', 'bp', 30, 1),
      ]),
    )
    expect(g.tenors, '20Y 는 뺀 행에만 있었다').toEqual(['3Y'])
  })

  it('레인지 가장자리도 **같은 범위**를 본다 — 한 화면에 두 범위가 서지 않게', () => {
    const e = rangeEdges(
      universe([
        anyRow('국고 10Y', 'govt', '%', 4.0, 2, 99),
        anyRow('회사 AA 10Y', 'credit', 'bp', 30, 1, 1),
      ]),
    )
    expect(e.map((r) => r.label)).toEqual(['국고 10Y'])
  })

  it('선물(가격)은 격자에 안 든다 — 변화의 단위가 다르다', () => {
    const g = tenorGrid(
      universe([
        anyRow('국고 3Y', 'govt', '%', 3.5, 2),
        anyRow('3년 국채선물 가격', 'futures', '가격', 103, -0.11),
      ]),
    )
    expect(g.rows.map((r) => r.id)).toEqual(['국고'])
  })
})

describe('레인지 가장자리 — 신고가가 아니라 자리', () => {
  const u = universe([
    anyRow('국고 1Y', 'govt', '%', 3.0, -1, 96),
    anyRow('국고 3Y', 'govt', '%', 3.5, 1, 50),
    anyRow('국고 10Y', 'govt', '%', 4.0, 2, 3),
    anyRow('국고 20Y', 'govt', '%', 4.1, 2, null),
  ])

  it('가장자리에 든 것만, 가까운 순으로', () => {
    const e = rangeEdges(u, 8, 10)
    expect(e.map((r) => r.label)).toEqual(['국고 10Y', '국고 1Y'])
    expect(e[0]?.side).toBe('low')
    expect(e[1]?.side).toBe('high')
  })

  it('백분위가 없는 칸은 빠진다 — 지어내지 않는다', () => {
    expect(rangeEdges(u, 8, 100).some((r) => r.label === '국고 20Y')).toBe(false)
  })
})

describe('★ 장전 복기 — 보류가 제대로 나는가', () => {
  const close = universe([anyRow('국고 10Y', 'govt', '%', 3.95, -5)])
  const closeToday = { ...close, asof: '2026-11-03' }

  it('아침 칸과 종가 칸이 같으면 적중', () => {
    const s = scoreCard(card(), closeToday)
    expect(s.verdict).toBe('hit')
    expect(s.actualBand).toBe('down')
    expect(s.actualBp).toBe(-5)
    expect(s.how).toBe('live')
  })

  it('다르면 빗나감', () => {
    const s = scoreCard(card({ stance: '비우호', stanceBand: 'up' }), closeToday)
    expect(s.verdict).toBe('miss')
  })

  it('개장 뒤에 적힌 판은 채점하지 않는다 — 사후에 적은 전망은 전망이 아니다', () => {
    const s = scoreCard(card({ late: true, prereg: false }), closeToday)
    expect(s.verdict).toBe('withheld')
    expect(s.why).toContain('개장 뒤')
    expect(s.actualBp, '보류에는 실현값을 적지 않는다').toBeNull()
  })

  it('모르는 규칙은 초록으로 떨어지지 않는다', () => {
    const s = scoreCard(card({ rule: { ...card().rule, id: '처음 보는 규칙' } }), closeToday)
    expect(s.verdict).toBe('withheld')
  })

  it('그 날 종가가 아직 없으면 보류다 — 어제 종가로 오늘 카드를 채점하지 않는다', () => {
    /* `close` 의 기준일은 카드 날짜(11-03)보다 이르다. 그 종가로 채점하면 **다른 날의
       움직임**으로 오늘 전망을 채점하게 된다. 보류 문장이 두 날짜를 다 적는지 센다. */
    const s = scoreCard(card(), close)
    expect(s.verdict).toBe('withheld')
    expect(s.why).toContain(card().date)
    expect(s.why).toContain(close.asof)
  })

  it('종가를 못 읽어도 보류다', () => {
    expect(scoreCard(card(), null).verdict).toBe('withheld')
  })

  it('국고 10Y 변화가 없으면 보류다 — 0 으로 메우면 보합이라는 거짓이 된다', () => {
    const noD1 = { ...universe([anyRow('국고 10Y', 'govt', '%', 3.95, null)]), asof: '2026-11-03' }
    expect(scoreCard(card(), noD1).verdict).toBe('withheld')
  })

  it('★ 문턱은 카드에서 읽는다 — 규칙을 고쳐도 옛 카드는 옛 규칙으로 채점된다', () => {
    const wide = card({ rule: { ...card().rule, thresholdBp: 10 } })
    const s = scoreCard(wide, closeToday)
    /* 같은 −5bp 인데 문턱 10 이면 보합이라 「우호」와 어긋난다 */
    expect(s.thresholdBp).toBe(10)
    expect(s.actualBand).toBe('flat')
    expect(s.verdict).toBe('miss')
  })
})

describe('★ 카드 사슬 — 지난 판도 채점된다', () => {
  const d3 = card({ date: '2026-11-03', base: { ...card().base, asof: '2026-11-02', govt10y: 4.0 } })
  const d4 = card({
    date: '2026-11-04',
    base: { ...card().base, asof: '2026-11-03', govt10y: 3.95 },
  })

  it('다음 카드의 기준선이 그날 종가다 — 퍼센트 차에 100 을 곱해 bp', () => {
    const s = scoreFromNext(d3, d4)
    expect(s.actualBp).toBeCloseTo(-5, 6)
    expect(s.actualBand).toBe('down')
    expect(s.verdict).toBe('hit')
    expect(s.how, '어디서 온 수인지 적는다').toBe('chain')
  })

  it('날짜가 안 맞으면 보류다 — 이틀치를 하루로 읽지 않는다', () => {
    const skipped = card({
      date: '2026-11-05',
      base: { ...card().base, asof: '2026-11-04', govt10y: 3.9 },
    })
    const s = scoreFromNext(d3, skipped)
    expect(s.verdict).toBe('withheld')
    expect(s.why).toContain('2026-11-04')
  })

  it('다음 카드가 없으면 보류다', () => {
    expect(scoreFromNext(d3, null).verdict).toBe('withheld')
  })

  it('묶음은 종가가 손에 있으면 레거시로, 없으면 사슬로 센다', () => {
    const u = { ...universe([anyRow('국고 10Y', 'govt', '%', 3.95, -5)]), asof: '2026-11-04' }
    /* `readCards` 와 같은 차례 — 새것이 먼저다 */
    const out = scoreMany([d4, d3], u)
    expect(out[0]?.how, '11-04 는 종가가 손에 있다').toBe('live')
    expect(out[1]?.how, '11-03 은 사슬로').toBe('chain')
  })
})

describe('적중률 — 센 것만 적는다', () => {
  const hit = { verdict: 'hit' } as Scored
  const miss = { verdict: 'miss' } as Scored
  const held = { verdict: 'withheld' } as Scored

  it('표본이 모자라면 적중률을 안 적는다', () => {
    const t = cardTally([hit, miss, held])
    expect(t.cards).toBe(3)
    expect(t.judged).toBe(2)
    expect(t.rate, '2일로 적중률을 적으면 화면이 규칙을 증명한 척한다').toBeNull()
    expect(t.rateWhy).toContain('20')
  })

  it('판정이 쌓이면 적는다 — 보류는 분모에 안 들어간다', () => {
    const rows = [...Array(15).fill(hit), ...Array(5).fill(miss), ...Array(9).fill(held)]
    const t = cardTally(rows)
    expect(t.judged).toBe(20)
    expect(t.rate).toBe(75)
    expect(t.withheld).toBe(9)
  })
})

describe('한 줄과 네 가지 — 못 읽은 것을 말한다', () => {
  const u = {
    ...universe([
      anyRow('국고 10Y', 'govt', '%', 4.0, 3.5),
      anyRow('국고 3Y', 'govt', '%', 3.74, 3),
    ]),
    asof: '2026-11-02',
  }
  const snapRow = (id: string, label: string, delta: number | null) => ({
    id,
    label,
    big: true,
    ticker: '',
    source: '',
    unit: '%',
    deltaUnit: 'bp',
    now: 4.91,
    prev: 4.93,
    prevDate: '2026-10-30',
    delta,
    deltaPct: null,
    good: 'down' as const,
    goodWhy: '',
    what: '',
    asof: '2026-11-02',
    ageDays: 1,
    insertedUtc: null,
    insertedKst: null,
  })
  const snap: TodaySnapshot = {
    generated: '',
    today: '2026-11-03',
    store: {
      table: 'bbg_data.timeseries',
      asof: '2026-11-02',
      collectedUtc: null,
      collectedKst: '2026-11-03 07:20:53',
      note: '',
    },
    sources: [],
    absent: [],
    overnight: { asof: '2026-11-02', rows: [snapRow('us10y', '미 10Y', -1.6), snapRow('us2y', '미 2Y', 0.6)] },
    kr: { rows: [] },
  }

  it('두 수의 부호가 어긋나면 그렇게 적는다 — 인과는 적지 않는다', () => {
    const line = premarketLine(snap, u)
    expect(line).toContain('어젯밤 미 10Y 1.6bp 내림')
    expect(line).toContain('어제 국고 10Y 3.5bp 오름')
    expect(line, '두 수가 어긋났다는 사실').toContain('반대 쪽')
    expect(line, '전망을 적지 않는다').not.toContain('전망')
  })

  it('재료가 없으면 못 읽었다고 적는다 — 수를 지어내지 않는다', () => {
    /* 「0」이 아니라 **못 잰 것**이라고 말하는지 본다. 말투는 2026-11-03 에 말랐다
       (「못 읽었어요」 → 「미수신」) — 못박는 것은 낱말이 아니라 **구분**이다. */
    expect(premarketLine(null, null)).toContain('미수신')
    expect(closeLine(null)).toContain('미수신')
    expect(premarketLine(null, null), '0 으로 메우지 않는다').not.toMatch(/0/)
  })

  it('장마감 한 줄은 센 것만 적는다', () => {
    const l = closeLine(u)
    expect(l).toContain('국고 2칸 중 내림 0 · 오름 2')
    expect(l).toContain('3s10s 0.5bp 확대')
  })

  it('네 가지는 언제나 넷이다 — 자료가 없어도 칸이 사라지지 않는다', () => {
    const none = premarketLedes({ snap: null, u: null, cal: null, card: null, todayIso: '2026-11-03' })
    expect(none.length).toBe(4)
    expect(none.every((l) => l.text.length > 0)).toBe(true)
    expect(none[3]?.text).toContain('아침 판 미기록')
  })

  it('늦게 적은 카드는 오늘 저녁에 채점되지 않는다고 적는다', () => {
    const l = premarketLedes({
      snap,
      u,
      cal: null,
      card: card({ late: true, prereg: false, writtenAt: '2026-11-03T10:26:00+09:00' }),
      todayIso: '2026-11-03',
    })
    expect(l[3]?.text, '사후에 적은 판은 채점하지 않는다').toContain('채점 제외')
    expect(l[3]?.text, '개장 뒤라는 사실').toContain('개장 뒤')
  })

  /* ══ 건조하게 — [OWNER 2026-11-03] 「「~예요」·「~입니다」로 설명하지 않는다」 ══════
   *
   * ★ 이 시험은 **심은 결함에 빨개지는 것을 보고** 믿기로 했다. 처음 쓴 판은
   *   `expect(premarketLine(null, null)).toContain('미수신')` 이었는데, 왼쪽 반을
   *   「못 읽었어요」로 되돌려 봐도 **초록이었다** — 오른쪽 반에 「미수신」이 남아서다.
   *   낱말이 «있나»를 묻는 시험은 한쪽만 젖어도 못 잡는다. 그래서 **말끝이 없나**를 묻는다.
   * ⚠ 수를 끼운 글에도 걸리므로, 새 글을 쓸 때 이 시험이 빨개지면 **글을 말려라**(끄지 말고).
   */
  const WET = /(이에요|예요|에요|어요|입니다|습니다|합니다|세요)/

  it('화면에 서는 글에 설명 말끝이 없다', () => {
    const texts: string[] = [
      premarketLine(null, null),
      premarketLine(snap, u),
      closeLine(null),
      closeLine(u),
      closeTone(null).why,
      closeTone(u).why,
      ...premarketLedes({ snap: null, u: null, cal: null, card: null, todayIso: '2026-11-03' }).map(
        (l) => l.text,
      ),
      /* 2026-11-04 — 이 함수가 문장 대신 **이름과 수**를 준다. 훑는 것은 양쪽 다다. */
      ...yesterdayKr({ u: null, snap: null, flow: null }).flatMap((f) => [f.k, f.v]),
      ...FACTOR_GAPS.map((g) => g.reason),
      ...CAL_GAPS.map((g) => g.reason),
      cardTally([]).rateWhy,
      scoreCard(card({ late: true }), null).why,
      scoreCard(card({ stanceBand: null }), null).why,
      scoreFromNext(card(), null).why,
    ]
    const wet = texts.filter((t) => WET.test(t))
    expect(wet, '설명 말끝이 남았다 — 명사로 끝낸다').toEqual([])
  })

  it('장마감 톤은 아침 판과 같은 문턱을 쓴다', () => {
    expect(closeTone(u).label).toBe('약세')
    expect(closeTone(null).label).toBe('못 잼')
  })
})

describe('야간 큰 수 — 변화의 단위를 눈썹이 들고 간다', () => {
  const mk = (id: string, label: string, big: boolean, unit: string, deltaUnit: string): SnapRow => ({
    id,
    label,
    big,
    ticker: '',
    source: '',
    unit,
    deltaUnit,
    now: 4.91,
    prev: null,
    prevDate: null,
    delta: -1.6,
    deltaPct: null,
    good: 'down',
    goodWhy: '',
    what: '',
    asof: '',
    ageDays: null,
    insertedUtc: null,
    insertedKst: null,
  })

  it('큰 수만 띠에 서고 변화 단위가 이름에 붙는다', () => {
    const snap: TodaySnapshot = {
      generated: '',
      today: '',
      store: { table: '', asof: '', collectedUtc: null, collectedKst: '', note: '' },
      sources: [],
      absent: [],
      overnight: {
        asof: '2026-11-02',
        rows: [mk('us10y', '미 10Y', true, '%', 'bp'), mk('gold', '금', false, '달러', '%')],
      },
      kr: { rows: [] },
    }
    const h = snapHeadlines(snap)
    expect(h.length).toBe(1)
    expect(h[0]?.eyebrow).toBe('미 10Y · Δbp')
    expect(h[0]?.unit, '수준의 단위와 변화의 단위는 다르다').toBe('%')
    expect(h[0]?.digits).toBe(3)
    expect(detailRows(snap).map((r) => r.id)).toEqual(['gold'])
  })
})

describe('수급 셋 — 없는 분류는 0 이 아니다', () => {
  it('파일에 없는 분류는 null 로 둔다', () => {
    const f = {
      unit: '억원',
      asof: '2026-10-29',
      cum: {
        cols: [{ id: 'd1', label: '최근일', from: '2026-10-29', to: '2026-10-29', days: 1 }],
        rows: [{ investor: '외국인', values: [3257] }],
        total: [3257],
      },
    } as unknown as FlowDaily
    const t = flowThree(f)
    expect(t.rows.map((r) => r.value)).toEqual([3257, null, null])
    expect(t.rows[1]?.absent).toBe(true)
    expect(t.col?.to).toBe('2026-10-29')
  })
})

describe('국면 — 판 고르기와 다른 수다', () => {
  const at = (h: number, m: number) => new Date(2026, 10, 3, h, m)

  it('09:00 전은 개장 전, 09:00 은 장중 (경계는 여는 쪽에 든다)', () => {
    expect(sessionOf(at(8, 59)).key).toBe('before')
    expect(sessionOf(at(9, 0)).key).toBe('during')
  })

  it('15:30 전은 장중, 15:30 은 장 마감 뒤 (닫는 경계도 여는 쪽에 든다)', () => {
    expect(sessionOf(at(15, 29)).key).toBe('during')
    expect(sessionOf(at(15, 30)).key).toBe('after')
  })

  it('다음 경계를 «시각으로» 말한다 — 「곧」 같은 말을 쓰지 않는다', () => {
    for (const h of [7, 11, 20]) {
      expect(sessionOf(at(h, 0)).next).toMatch(/\d\d:\d\d/)
    }
  })

  it('국면 셋이 전부 제 이름을 가진다 — 빈 글자가 없다', () => {
    const seen = new Set<string>()
    for (const h of [7, 11, 20]) {
      const s = sessionOf(at(h, 0))
      expect(s.label.length).toBeGreaterThan(1)
      seen.add(s.key)
    }
    expect(seen.size).toBe(3)
  })

  it('아침 10시에 «판»은 장전인데 «국면»은 장중이다 — 둘을 섞으면 이 시험이 깨진다', () => {
    expect(phaseOf(at(10, 0))).toBe('premarket')
    expect(sessionOf(at(10, 0)).key).toBe('during')
  })
})
