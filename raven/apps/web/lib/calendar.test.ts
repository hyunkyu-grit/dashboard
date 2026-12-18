import { describe, expect, it } from 'vitest'
import {
  auctionView,
  dLabel,
  daySense,
  type EconCard,
  type EconWeek,
  type ExtraCard,
  type ExtraKind,
  eventsView,
  holidayRows,
  numOf,
  shownDays,
  withCalExtras,
  parseCsv,
  policyView,
  records,
  rollingZ,
  absorbRows,
  bucketOf,
  omoDays,
  omoSeriesKey,
  type OmoRow,
  prevOf,
  swapRounds,
  PREV_NONE_PUBLIC,
  PREV_ROUNDS,
  TENOR_BUCKETS,
  Z_MIN_OBS,
  Z_WINDOW_DAYS,
} from './calendar'

/* 캘린더 세 화면의 셈을 잰다.
 *
 * ★ 수를 베껴 적지 않는다. 「ktb_auction 은 1,137행」처럼 **오늘의 수**를 단언하면 다음
 *   수집에서 빨개지고, 다음 사람은 자료를 보지 않고 시험을 고친다. 그래서 여기서 재는
 *   것은 **불변식**이다: 규약(창·관측수·부호) · 「0 과 못 잰다를 섞지 않음」 · 대사가
 *   돈다는 것. 오늘의 수는 `scripts/dump_calendar_tab.py` 가 돌 때마다 다시 센다.
 *
 * ★ 「초록은 아무것도 증명하지 않는다」 — **일곱**을 심어 빨개지는 것을 보고 남겼다.
 *   각각 **노린 시험 하나만** 빨개졌고, 되돌린 뒤 바이트가 같은 것도 확인했다:
 *     ① CSV 파서에서 큰따옴표 처리를 껐다        → 「쉼표가 든 칸」 2건 red
 *     ② `rollingZ` 의 `gap <= 0` → `gap < 0`      → 「같은 날 형제」 red (closed-left)
 *     ③ `numOf('')` 가 0 을 돌려주게 했다         → 「빈 칸은 0 이 아니다」 red
 *     ④ `surpriseStd` 를 `+btcZ` 로 뒤집었다      → 「양수 = 약세」 red
 *     ⑤ 라우트가 `auction` 에 `eventsView` 를 걸게 했다 → 「같은 몸통」 red
 *     ⑥ 라우트의 `cache-control` 을 `max-age=60` 으로 → 「캐시하지 않는다」 red
 *     ⑦ 라우트의 모르는-이름 분기를 껐다          → 「404 다」 red
 */

const TODAY = '2026-11-02'

describe('CSV — 쉼표가 든 칸', () => {
  it('큰따옴표 안의 쉼표로 열이 밀리지 않는다', () => {
    const text = 'a,b,c\r\n1,"x,y",3\r\n'
    expect(parseCsv(text)).toEqual([
      ['a', 'b', 'c'],
      ['1', 'x,y', '3'],
    ])
  })

  it('BOM 을 열 이름에 붙이지 않는다', () => {
    const rows = records('﻿입찰일,종목명\r\n2026-11-02,2년물\r\n')
    expect(Object.keys(rows[0] ?? {})).toEqual(['입찰일', '종목명'])
  })

  it('두 겹 큰따옴표는 글자 하나다', () => {
    expect(parseCsv('a\n"he said ""hi"""\n')[1]).toEqual(['he said "hi"'])
  })

  it('꼬리 개행이 빈 행을 만들지 않는다', () => {
    expect(parseCsv('a,b\n1,2\n')).toHaveLength(2)
  })

  it('열이 모자란 줄을 버리지 않는다 — 빈 칸으로 채운다', () => {
    const rows = records('a,b,c\n1,2\n')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toEqual({ a: '1', b: '2', c: '' })
  })
})

describe('빈 칸은 0 이 아니다', () => {
  it('빈 문자열·글자는 null', () => {
    expect(numOf('')).toBeNull()
    expect(numOf('  ')).toBeNull()
    expect(numOf('없음')).toBeNull()
    expect(numOf(undefined)).toBeNull()
  })

  it('0 은 0 이다', () => {
    expect(numOf('0')).toBe(0)
    expect(numOf('0.0')).toBe(0)
  })

  it('천단위 쉼표를 읽는다', () => {
    expect(numOf('21,000')).toBe(21000)
  })
})

describe('D-n', () => {
  it('오늘은 D-0 · 미래는 D-n · 과거는 D+n', () => {
    expect(dLabel(0)).toBe('D-0')
    expect(dLabel(3)).toBe('D-3')
    expect(dLabel(-3)).toBe('D+3')
  })

  it('못 읽은 날짜는 빈 글자다 — 0 이 아니다', () => {
    expect(dLabel(null)).toBe('')
    expect(dLabel(undefined)).toBe('')
  })
})

describe('z 규약 — 730일 · 당일 제외 · 최소 8 · ddof=1', () => {
  /** 하루 간격 n 개. 앞 8개가 창에 쌓이도록. */
  function daily(values: (number | null)[], start = 1): { date: string; value: number | null }[] {
    return values.map((v, i) => ({
      date: `2026-01-${String(start + i).padStart(2, '0')}`,
      value: v,
    }))
  }

  it('사전 관측이 8 미만이면 못 잰 것이다 — 0 이 아니다', () => {
    const z = rollingZ(daily([1, 2, 3, 4, 5, 6, 7, 8]))
    /* 마지막 행조차 사전 7관측뿐이다. */
    expect(z.every((x) => x === null)).toBe(true)
    expect(Z_MIN_OBS).toBe(8)
  })

  it('사전 8관측이 모이면 잰다', () => {
    const z = rollingZ(daily([1, 2, 3, 4, 5, 6, 7, 8, 9]))
    expect(z.slice(0, 8).every((x) => x === null)).toBe(true)
    expect(z[8]).not.toBeNull()
  })

  it('ddof=1 로 잰다 — 모표준편차가 아니다', () => {
    /* 앞 8개가 1..8: 평균 4.5 · ddof1 표준편차 sqrt(42/7)=sqrt(6) */
    const z = rollingZ(daily([1, 2, 3, 4, 5, 6, 7, 8, 9]))
    expect(z[8]).toBeCloseTo((9 - 4.5) / Math.sqrt(6), 12)
  })

  it('같은 날 형제 행은 서로의 창에 안 들어간다 (closed-left)', () => {
    const base = [1, 2, 3, 4, 5, 6, 7, 8].map((v, i) => ({
      date: `2026-01-${String(i + 1).padStart(2, '0')}`,
      value: v,
    }))
    /* 같은 날 두 회차(이중 트랜치). 뒤 행이 앞 행을 창에 넣으면 사전 9관측이 되어
     * 두 z 가 달라진다 — 같아야 맞다. */
    const twins = [
      ...base,
      { date: '2026-01-09', value: 9 },
      { date: '2026-01-09', value: 9 },
    ]
    const z = rollingZ(twins)
    expect(z[8]).not.toBeNull()
    expect(z[9]).toBeCloseTo(z[8] as number, 12)
  })

  it('730일보다 먼 관측은 창 밖이다', () => {
    const old = { date: '2020-01-01', value: 1000 }
    const recent = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((v, i) => ({
      date: `2026-01-${String(i + 1).padStart(2, '0')}`,
      value: v,
    }))
    const withOld = rollingZ([old, ...recent])
    const withoutOld = rollingZ(recent)
    /* 2020 행은 2026 행의 창(730일) 밖이라 z 를 못 바꾼다. */
    expect(withOld[9]).toBeCloseTo(withoutOld[8] as number, 12)
    expect(Z_WINDOW_DAYS).toBe(730)
  })

  it('못 잰 값은 창에도 안 들어가고 제 z 도 없다', () => {
    const z = rollingZ(daily([1, 2, null, 4, 5, 6, 7, 8, 9, 10]))
    expect(z[2]).toBeNull()
    /* 10번째(인덱스 9)는 사전 관측이 8개(null 하나 빠져) ⇒ 잰다. */
    expect(z[9]).not.toBeNull()
  })

  it('표준편차가 0 이면 못 잰 것이다 — 0 으로 나누지 않는다', () => {
    const z = rollingZ(daily([5, 5, 5, 5, 5, 5, 5, 5, 5]))
    expect(z[8]).toBeNull()
  })
})

describe('지표 화면', () => {
  const v = eventsView(TODAY)

  /*  ★ 이 한 줄만 `econ_calendar.csv` 를 요구한다. 그 파일은 **공개 트리에 안 담긴다** —
   *  `source` 열이 `investing` 이고 `actual`·`consensus` 를 들고 있어서 상업 벤더의
   *  컨센서스를 공개 리포에 다시 싣는 꼴이 된다(나머지 여덟은 기획재정부·한국은행의
   *  공개 공고라 `apps/web/data/calendar/` 에 들여 뒀다).
   *  ⇒ 없으면 **까닭을 말하며 건너뛴다.** 「빨강」과 「잴 것이 없다」를 섞지 않는다 —
   *    데스크에는 그 파일이 있으므로 이 명제는 거기서 그대로 돈다. */
  if (v.counts.rows == null) {
    console.warn(
      '[calendar] econ_calendar.csv 가 없어 「실제 파일을 읽었다」를 건너뜁니다. '
      + '그 파일은 상업 벤더(investing)에서 긁은 것이라 공개 트리에 담기지 않습니다 — '
      + '데스크에서는 ARGUS_PROJECT_DIR 아래 '
      + '`03_data/collect/out/econ_calendar.csv` 를 읽습니다.',
    )
  }
  it.skipIf(v.counts.rows == null)('실제 파일을 읽었다', () => {
    expect(v.counts.rows).not.toBeNull()
    expect(v.counts.rows ?? 0).toBeGreaterThan(0)
  })

  it('다음과 지난이 겹치지 않는다', () => {
    for (const e of v.upcoming) expect(e.dn ?? -1).toBeGreaterThanOrEqual(0)
    for (const e of v.recent) expect(e.dn ?? 0).toBeLessThan(0)
  })

  it('다음 지표는 날짜·시각 오름차순이다', () => {
    const keys = v.upcoming.map((e) => `${e.date} ${e.time}`)
    expect(keys).toEqual([...keys].sort())
  })

  it('끊은 수가 아니라 센 수를 들고 있다 — 지난 건수가 보인 줄보다 많을 수 있다', () => {
    expect(v.counts.past ?? 0).toBeGreaterThanOrEqual(v.recent.length)
  })

  it('실제·컨센서스·전기를 숫자로 바꾸지 않는다 (단위가 붙어 있다)', () => {
    for (const e of [...v.upcoming, ...v.recent]) {
      expect(typeof e.actual).toBe('string')
      expect(typeof e.consensus).toBe('string')
    }
  })

  it('bok_schedule 로 금통위 D-n 을 세지 않는다 — 까닭이 이름으로 적혀 있다', () => {
    expect(v.bok.mpcKinds).toBe(0)
    expect(v.bok.futureRows).toBe(0)
    expect(v.absent.map((a) => a.id)).toContain('bok_schedule_mpc')
  })

  it('분 단위 공표시각이 실제로 분을 들고 있다', () => {
    expect(v.bok.minuteRows ?? 0).toBeGreaterThan(0)
  })

  it('「분 단위」라고 적은 말이 화면에 보인다 — 정시가 아닌 행을 골라 넘긴다', () => {
    /* 최근 창만 보이면 전부 `:00` 이라 그 말이 화면에 없는 말이 된다. */
    expect(v.bokMinute.length).toBeGreaterThan(0)
    for (const b of v.bokMinute) expect(b.hhmm.endsWith(':00')).toBe(false)
    /* 「요즘도 분까지 찍힌다」로 읽히지 않게 **시기**를 같이 말한다. */
    expect(v.bok.minuteRange).toMatch(/^\d{4}-\d{2}-\d{2} ~ \d{4}-\d{2}-\d{2}$/)
  })

  it('원천을 이름으로 말한다', () => {
    expect(v.sources.map((s) => s.id)).toContain('econ_calendar')
    expect(v.sources.map((s) => s.id)).toContain('bok_schedule')
  })
})

describe('발행 · 입찰 화면', () => {
  const v = auctionView(TODAY)

  it('실제 파일을 읽었다', () => {
    expect(v.counts.competitive ?? 0).toBeGreaterThan(0)
    expect(v.auctions.length).toBeGreaterThan(0)
  })

  it('경쟁입찰 + 비경쟁인수 + 교환 + 바이백 이 전체 행과 맞는다', () => {
    const parts =
      (v.counts.competitive ?? 0) +
      (v.counts.nonComp ?? 0) +
      (v.counts.exchange ?? 0) +
      (v.counts.buyback ?? 0)
    expect(parts).toBe(v.counts.rows)
  })

  it('surprise_std 는 −btc_z 다 — 양수가 약세', () => {
    for (const a of v.auctions) {
      if (a.btcZ == null) {
        expect(a.surpriseStd).toBeNull()
        continue
      }
      expect(a.surpriseStd).toBeCloseTo(-a.btcZ, 12)
    }
  })

  it('bidToCover 는 응찰률의 100분의 1이다', () => {
    for (const a of v.auctions) {
      if (a.bidRatioPct == null) continue
      expect(a.bidToCover).toBeCloseTo(a.bidRatioPct / 100, 12)
    }
  })

  it('mmp_yield_pct · tail_vs_mmp_bp 는 의도적 NULL — 0 으로 채우지 않는다', () => {
    for (const a of v.auctions) {
      expect(a.mmpYieldPct).toBeNull()
      expect(a.tailVsMmpBp).toBeNull()
    }
    expect(v.absent.map((x) => x.id)).toContain('mmp_fields')
  })

  it('dealer_takeup_z 는 KR 에 없다 — 까닭이 이름으로 적혀 있다', () => {
    for (const a of v.auctions) expect(a.dealerTakeupZ).toBeNull()
    expect(v.absent.map((x) => x.id)).toContain('dealer_takeup_kr')
  })

  it('프록시라는 말과 진짜 tail 이 없다는 말이 화면 자료에 들어 있다', () => {
    expect(v.absent.map((x) => x.id)).toContain('auction_tail')
  })

  it('회사채는 넣지 않는다 [OWNER]', () => {
    expect(v.absent.map((x) => x.id)).toContain('corporate')
  })

  it('예정은 오늘 이후만이고 오름차순이다', () => {
    for (const s of v.schedule) expect(s.dn ?? -1).toBeGreaterThanOrEqual(0)
    const dates = v.schedule.map((s) => s.date)
    expect(dates).toEqual([...dates].sort())
  })

  it('입찰 결과는 날짜 내림차순이다', () => {
    const dates = v.auctions.map((a) => a.date)
    expect(dates).toEqual([...dates].sort().reverse())
  })

  it('z 를 잰 건이 경쟁입찰보다 많을 수 없다', () => {
    expect(v.counts.zScored ?? 0).toBeLessThanOrEqual(v.counts.competitive ?? 0)
    expect(v.counts.zScored ?? 0).toBeGreaterThan(0)
  })

  it('미국 z 는 **최소 관측수에 달렸다** — 못 잴 때만 「없음」으로 적힌다', () => {
    /*  ★★★ **정정 2026-11-05.** 앞판은 「미국은 z 를 **한 건도** 못 잰다」였고 그건
        **그날 자료의 사실**이었다(만기당 관측 8). 2026-11-05 덤프에서 **9** 가 되어
        문턱(`Z_MIN_OBS` 8)을 넘자 덤프가 `ust_z` 를 「없음」 목록에서 뺐고, 시험만
        남아 빨개졌다 — 코드도 화면도 멀쩡한데 **자료가 움직여서** 난 빨강이다.
        ⇒ 자료의 «결과»를 못박지 않고 **둘을 잇는 불변식**을 센다: 문턱을 못 넘으면
        「없음」이어야 하고, 넘었으면 「없음」이 아니어야 한다. 이쪽이 「덤프는 없다고
        적었는데 화면이 셈한다」와 그 반대를 **둘 다** 잡는다. */
    const mpt = v.ustFacts.maxPerTerm
    expect(mpt, 'ustFacts.maxPerTerm 을 못 읽었다 — 0 으로 통과하지 않는다').not.toBeNull()
    const said = v.absent.map((x) => x.id).includes('ust_z')
    expect(said, `maxPerTerm ${mpt} · Z_MIN_OBS ${Z_MIN_OBS}`).toBe((mpt ?? 0) <= Z_MIN_OBS)
  })

  it('미국 auctionDate 는 키로 쓸 수 없다 — 그래서 발행일로 세웠다', () => {
    expect(v.ustFacts.auctionDateFilled ?? 0).toBeLessThan(v.ustFacts.rows ?? 0)
    for (const u of v.ust) expect(u.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

describe('정책 화면', () => {
  const v = policyView(TODAY)

  it('실제 파일을 읽었다', () => {
    expect(v.bok).not.toBeNull()
    expect(v.mpcCounts.rows ?? 0).toBeGreaterThan(0)
  })

  it('남은 회의는 오늘 이후만이고 오름차순이다', () => {
    for (const m of v.upcoming) expect(m.dn ?? -1).toBeGreaterThanOrEqual(0)
    const dates = v.upcoming.map((m) => m.date)
    expect(dates).toEqual([...dates].sort())
  })

  it('변동폭을 bp 로 올린다 — 원천은 %p 다', () => {
    const moved = v.mpc.filter((m) => m.before != null && m.after != null && m.deltaBp !== 0)
    for (const m of moved)
      expect(m.deltaBp).toBeCloseTo(Math.round(((m.after as number) - (m.before as number)) * 100), 6)
  })

  it('동결은 0 이고 null 이 아니다 — 둘은 다른 말이다', () => {
    const hold = v.mpc.find((m) => m.decision === '동결')
    expect(hold?.deltaBp).toBe(0)
  })

  it('대사가 돈다 — 두 자리에 적힌 기준금리를 견준다', () => {
    expect(v.reconcile.map((c) => c.id)).toContain('bok_rate')
    const rate = v.reconcile.find((c) => c.id === 'bok_rate')
    expect(rate?.ok).toBe(true)
  })

  it('지난 회의가 scheduled 로 남아 있으면 어긋남으로 적는다', () => {
    const status = v.reconcile.find((c) => c.id === 'meeting_status')
    expect(status).toBeDefined()
    /* 어느 쪽이든 **판정이 있어야** 한다 — 조용히 빠지면 낡은 파일이 안 보인다. */
    expect(typeof status?.ok).toBe('boolean')
    expect((status?.text ?? '').length).toBeGreaterThan(0)
  })

  it('FedWatch 는 CME 를 원천으로 적는다 [OWNER]', () => {
    expect(v.fedwatch?.source).toContain('CME')
  })

  it('요지는 표가 아니라 단락으로 넘긴다 — 글자가 안 잘린다', () => {
    for (const s of v.summaries) expect(s.summary.length).toBeGreaterThan(40)
  })

  it('금통위 일정을 bok_schedule 로 세지 않는다', () => {
    expect(v.absent.map((a) => a.id)).toContain('bok_schedule_mpc')
  })

  it('어긋난 수를 화면이 세지 않는다 — 뷰가 들고 있다', () => {
    expect(v.reconcileBroken).toBe(v.reconcile.filter((c) => !c.ok).length)
  })
})

/* ══ BFF — 화면과 **같은 바이트** ══════════════════════════════════════════════
 *
 * 라우트가 제 손으로 셈하면 화면과 API 가 갈린다. 그걸 재는 길은 둘을 **견주는** 것뿐이라
 * 여기서 라우트를 직접 부른다(`app/` 은 vitest 범위 밖이지만 import 는 된다).
 */
describe('BFF /api/calendar/[view]', () => {
  async function call(view: string, today = TODAY) {
    const { GET } = await import('../app/api/calendar/[view]/route')
    return GET(new Request(`http://localhost/api/calendar/${view}?today=${today}`), {
      params: Promise.resolve({ view }),
    })
  }

  it('세 뷰가 화면과 같은 몸통을 준다', async () => {
    const pairs: [string, unknown][] = [
      ['events', eventsView(TODAY)],
      ['auction', auctionView(TODAY)],
      ['policy', policyView(TODAY)],
    ]
    for (const [view, direct] of pairs) {
      const res = await call(view)
      expect(res.status, view).toBe(200)
      expect(await res.json(), view).toEqual(JSON.parse(JSON.stringify(direct)))
    }
  })

  it('모르는 이름은 404 다 — 조용히 빈 것을 주지 않는다', async () => {
    const res = await call('nope')
    expect(res.status).toBe(404)
    expect((await res.json()).error).toBe('unknown_view')
  })

  it('캐시하지 않는다 — D-n 이 어제 것으로 굳으면 안 된다', async () => {
    const res = await call('policy')
    expect(res.headers.get('cache-control')).toContain('no-store')
  })
})

/* ══ 2026-11-12 — 기재부·한국은행 두 탭의 셈 ═══════════════════════════════════
 *
 * 재는 것은 **불변식**이다(위 ★ 와 같은 규율). 「교환이 5회」 같은 오늘의 수는 안 적는다 —
 * 원천이 매일 자라므로 그 수를 적으면 다음 사람이 자료를 안 보고 시험을 고친다.
 */
describe('직전 N 회차 — prevOf', () => {
  it('여섯을 못 채우면 `null` 이고 0 이 아니다', () => {
    const p = prevOf([1, 2, 3, 4, 5], 9)
    expect(p.n).toBe(0)
    expect(p.mean).toBeNull()
    expect(p.delta).toBeNull()
    expect(p.outside1Sd).toBeNull()
  })

  it('딱 여섯이면 선다 — 평균과 차이가 맞다', () => {
    const p = prevOf([1, 1, 1, 1, 1, 1], 3)
    expect(p.n).toBe(PREV_ROUNDS)
    expect(p.mean).toBe(1)
    expect(p.delta).toBe(2)
  })

  it('일곱째가 오면 **끝 여섯만** 본다 — 창이 구른다', () => {
    const p = prevOf([99, 1, 1, 1, 1, 1, 1], 1)
    expect(p.mean).toBe(1)
    expect(p.delta).toBe(0)
  })

  it('빈 칸은 **건너뛴다** — 0 으로 채우면 평균이 거짓으로 낮아진다', () => {
    const p = prevOf([null, 2, null, 2, 2, 2, 2, 2], 2)
    expect(p.n).toBe(PREV_ROUNDS)
    expect(p.mean).toBe(2)
  })

  it('σ 가 0 이면 밖/안을 **가르지 않는다**(`false` 가 아니다)', () => {
    expect(prevOf([5, 5, 5, 5, 5, 5], 7).outside1Sd).toBeNull()
  })

  it('이번 회차가 없으면 차이도 없다', () => {
    const p = prevOf([1, 2, 3, 4, 5, 6], null)
    expect(p.mean).not.toBeNull()
    expect(p.delta).toBeNull()
  })
})

describe('만기 버킷', () => {
  it('재정증권은 **제 버킷**이고 국고채와 섞이지 않는다', () => {
    expect(bucketOf('재정증권')).toBe('tbill')
    expect(bucketOf('3년물')).toBe('short')
    expect(bucketOf('물가연동국고채')).toBe('linker')
  })

  it('★ 「1년물」은 **외평채**라 단기 국고 버킷이 아니다', () => {
    /*  실측 2026-11-12: `종목명='1년물'` 22행의 `종목코드` 가 전부 `외평…` 이고 국고는
        0 이다. 단기에 넣으면 「단기 국고 공급」이 거짓으로 커진다.                  */
    expect(bucketOf('1년물')).toBe('fx')
    expect(bucketOf('2년물')).toBe('short')
  })

  it('모르는 라벨은 `null` — 어림짐작으로 안 넣는다', () => {
    expect(bucketOf('국고03625-2809')).toBeNull()
    expect(bucketOf('')).toBeNull()
  })
})

describe('공개시장운영 계열 이름', () => {
  it('★ 같은 2년 통안을 세 글자로 적어도 **한 계열**이다', () => {
    const keys = ['통안 2년', '통안 2년물', '통안 정례 2년물'].map((x) => omoSeriesKey('통안증권', x))
    expect(new Set(keys).size).toBe(1)
  })

  it('RP매입은 테너를 **묶는다** — 일수마다 갈리면 여섯을 못 채운다', () => {
    expect(omoSeriesKey('RP매입', '14일물')).toBe(omoSeriesKey('RP매입', '7일물'))
  })

  it('RP매각·통안계정은 테너가 계열에 **남는다**', () => {
    expect(omoSeriesKey('RP매각', '7일물')).not.toBe(omoSeriesKey('RP매각', '14일물'))
    expect(omoSeriesKey('통안계정', '통안계정 28일물')).toContain('28일')
  })

  it('일수를 못 읽으면 `null` 이다 — 기본값을 지어내지 않는다', () => {
    expect(omoDays('7일물')).toBe(7)
    expect(omoDays('통안 2년')).toBeNull()
  })
})

describe('흡수 잔액 재구성', () => {
  const row = (date: string, kind: string, item: string, award: number | null): OmoRow => ({
    id: `${date}-${kind}`,
    date,
    stage: '결과',
    kind,
    item,
    series: omoSeriesKey(kind, item),
    planEok: award,
    bidEok: award,
    awardEok: award,
    ratePct: 3,
    partialPct: null,
    bidders: null,
    bidTime: '',
    maturity: '',
    coverPct: 100,
    prevBid: PREV_NONE_PUBLIC,
    prevRate: PREV_NONE_PUBLIC,
    prevCover: PREV_NONE_PUBLIC,
  })

  it('낙찰이 만기까지 **살아 있고** 그 뒤에는 빠진다', () => {
    const out = absorbRows([row('2026-11-02', 'RP매각', '7일물', 8000)], '2026-11-12')
    const at = (d: string) => out.find((x) => x.date === d)
    expect(at('2026-11-02')?.rpSellEok).toBe(8000)
    expect(at('2026-11-08')?.rpSellEok).toBe(8000) // 일자 + 6 = 일곱째 날
    expect(at('2026-11-09')?.rpSellEok).toBeNull() // 만기 지남
  })

  it('두 구분을 **갈라** 담고 합을 따로 적는다', () => {
    const out = absorbRows(
      [row('2026-11-02', 'RP매각', '7일물', 8000), row('2026-11-02', '통안계정', '통안계정 28일물', 2000)],
      '2026-11-12',
    )
    const d = out.find((x) => x.date === '2026-11-02')
    expect(d?.rpSellEok).toBe(8000)
    expect(d?.msbAccountEok).toBe(2000)
    expect(d?.totalEok).toBe(10000)
  })

  it('일수를 못 읽는 회차는 **안 깐다** — 기본 일수를 지어내지 않는다', () => {
    expect(absorbRows([row('2026-11-02', 'RP매각', '', 8000)], '2026-11-12')).toEqual([])
  })

  it('공고 행은 안 센다 — 응찰이 아직 없다', () => {
    const notice = { ...row('2026-11-02', 'RP매각', '7일물', 8000), stage: '공고' }
    expect(absorbRows([notice], '2026-11-12')).toEqual([])
  })

  it('원천 **앞**의 날은 창에 안 든다 — 0 으로 깔면 「흡수가 없었다」가 된다', () => {
    const out = absorbRows([row('2026-11-02', 'RP매각', '7일물', 8000)], '2026-11-12')
    expect(out.every((x) => x.date >= '2026-11-02')).toBe(true)
  })
})

describe('기재부 · 한국은행 탭 — 실제 원천으로', () => {
  const v = auctionView(TODAY)

  /*  ⚠ **이 시험은 한 번 「공짜로 통과」했다**(2026-11-12). 처음 쓴 것은
      `auctions.some(재정증권) === false` 였는데, `auctions` 는 날짜 내림차순의 끝 20줄이고
      재정증권은 2026-06 에 멈췄으니 **거르개를 지워도 초록**이었다(심은 결함 ③ 이 안
      잡혔다). 정렬이 지켜 주는 것을 내 거르개가 지킨다고 읽은 것이다.
      ⇒ 아래 둘로 바꿨다: ① 가름이 **돌았다**는 것(둘 다 비어 있지 않다) ② 같은 줄이
        두 배열에 **동시에** 있지 않다. 둘은 정렬과 무관하다.                        */
  it('재정증권 가름이 **돌았고** 한 줄이 두 표에 겹치지 않는다', () => {
    expect(v.tbills.length).toBeGreaterThan(0)
    expect(v.auctions.length).toBeGreaterThan(0)
    const ktb = new Set(v.auctions.map((a) => a.id))
    expect(v.tbills.filter((t) => ktb.has(t.id))).toEqual([])
    expect(v.tbills.every((a) => a.tenor === '재정증권')).toBe(true)
  })

  it('버킷 금액에서 재정증권이 국고채 칸으로 **안 흘러든다**', () => {
    /*  재정증권은 주 1회 1조라 섞이면 단기 칸이 눈에 띄게 커진다. 그 달에 재정증권이
        있었는데 `tbill` 칸이 비면 어딘가로 흘러간 것이다.                          */
    const tbill = v.buckets.find((b) => b.id === 'tbill')
    expect(tbill).toBeDefined()
    const monthsWithTbill = new Set(v.tbills.map((t) => t.date.slice(0, 7)))
    if (monthsWithTbill.size > 0) expect(tbill?.prev6MonthAvgEok).not.toBe(0)
  })

  it('버킷 여섯이 늘 선다 — 입찰이 없는 달도 칸이 빠지지 않는다', () => {
    expect(v.buckets.map((b) => b.id)).toEqual(TENOR_BUCKETS.map((b) => b.id))
  })

  it('버킷의 차이는 **둘이 다 있을 때만** 선다', () => {
    for (const b of v.buckets)
      if (b.thisMonthEok == null || b.prev6MonthAvgEok == null) expect(b.deltaEok).toBeNull()
  })

  it('교환 회차의 다리 수는 **매입대상만** 센다 — 발행대상은 금액이 없다', () => {
    for (const s of v.swaps) expect(s.legs).toBeGreaterThanOrEqual(0)
    expect(v.swaps.every((s) => s.kind === '교환' || s.kind === '바이백')).toBe(true)
  })

  it('OMO 결과 행마다 계열 이름이 선다 — 묶을 열쇠가 없는 줄은 없다', () => {
    for (const o of v.omo) expect(o.series.length).toBeGreaterThan(0)
  })

  /*  ⚠ 이것도 한 번 공짜로 통과했다 — 실자료에 `예정금액 = 0` 인 줄이 없어서 심은 결함
      ⑤(0 으로 나누기 허용)가 안 잡혔다. **합성 줄로** 그 자리를 직접 때린다.         */
  it('응모율은 예정이 0 이면 **셈하지 않는다** — Infinity 가 화면에 서면 안 된다', () => {
    const made = swapRounds([
      { 구분: '교환', 회차: '1', 역할: '매입대상', 입찰일: '2026-01-02', 총예정금액: '0', 총응찰금액: '100', 총낙찰금액: '0', 응찰률: '' },
    ])
    expect(made).toHaveLength(1)
    expect(made[0]?.coverPct).toBeNull()
    for (const o of v.omo) if (o.coverPct != null) expect(Number.isFinite(o.coverPct)).toBe(true)
  })
})

/* ══ 주 격자 — 입찰과 정책 **밖의** 사건 (2026-11-23) ═══════════════════════════
 *
 * [OWNER 2026-11-23] 「Must include events the current calendar misses: 통안증권
 * auctions, RP매각, 통안계정, buyback/exchange, maturities, market holidays.」
 *
 * ★ 2026-11-23 까지 `withCalExtras` 는 **국고채 입찰과 정책 회의 둘만** 받았다. 통안·RP·
 *   휴장은 자료가 없어서 안 보인 것이 아니라 **안 꿰어서** 안 보였다 — 그 둘을 가르는
 *   시험이 없어서 아무도 몰랐다.
 */
describe('주 격자 — 통안 · 휴장 · 민감도', () => {
  const va = auctionView(TODAY)
  const vp = policyView(TODAY)
  const e = eventsView(TODAY).econ
  const weeks = withCalExtras(e?.weeks ?? [], va.schedule, vp.upcoming, va.notices, holidayRows())
  const days = weeks.flatMap((w) => w.days)
  const span = { min: days[0]?.date ?? '', max: days[days.length - 1]?.date ?? '' }

  it('`notices` 는 **공고만** 담고 날짜가 올라간다', () => {
    expect(va.notices.every((n) => n.stage === '공고')).toBe(true)
    const dates = va.notices.map((n) => n.date)
    expect([...dates].sort()).toEqual(dates)
  })

  it('격자 범위에 든 한은 공고가 **그 날짜에 선다** — 통안이 달력에서 사라지지 않는다', () => {
    const inSpan = va.notices.filter((n) => n.date >= span.min && n.date <= span.max)
    /*  바닥을 둔다 — 걸릴 것이 0 이면 아래 `for` 가 공짜로 통과한다(이 파일이 2026-11-12
        에 꼭 그 모양으로 한 번 틀렸다).                                            */
    expect(inSpan.length).toBeGreaterThan(0)
    expect(inSpan.some((n) => n.series.startsWith('통안'))).toBe(true)
    for (const n of inSpan) {
      const day = days.find((d) => d.date === n.date)
      expect(day, `${n.date} 칸이 없다`).toBeDefined()
      expect(day?.extra.some((x) => x.kind === 'bok' && x.label === n.series)).toBe(true)
    }
  })

  it('휴장이 **제 날짜**에 선다 — 한국 설날 사흘 · 미국 추수감사절', () => {
    const hol = holidayRows()
    /*  ★ 열쇠가 **날짜 + 나라**다. 2026-11-24 에 미국 휴장이 들어오면서 날짜 하나로
        묶으면 뒤 나라가 앞을 덮는다(실측: 01-01 이 「신정연휴」에서 미국 「신정」으로). */
    const by = new Map(hol.map((h) => [`${h.country ?? '한국'} ${h.date}`, h.name]))
    expect(by.get('한국 2026-01-01')).toBe('신정연휴')
    expect(by.get('한국 2026-02-17')).toBe('설날')
    expect(by.get('한국 2026-02-18')).toBe('설날 다음날')
    //   미국 — 격자가 「조용한 날」로 읽히던 이틀이다.
    expect(by.get('미국 2026-11-26')).toBe('추수감사절')
    expect(hol.find((h) => h.date === '2026-11-27' && h.country === '미국')?.kind).toBe(
      '조기폐장',
    )
    /*  ★★★ **두 시장이 갈리는 날이 있다** — 성금요일은 채권이 12:00 에 닫고 주식은
        **쉰다**. 한 시장만 적으면 나머지 시장의 날이 조용히 사라진다(실측 2026-11-24:
        첫 판이 성금요일을 「휴장」 한 줄로 적어 채권 쪽이 틀렸다). */
    const gf = hol.filter((h) => h.date === '2026-04-03')
    expect(gf).toHaveLength(2)
    expect(gf.find((h) => h.market === '채권')?.kind).toBe('조기폐장')
    expect(gf.find((h) => h.market === '주식')?.kind).toBe('휴장')
    //   같은 날 같은 꼴이면 **한 줄로 합쳐** 시장을 둘 다 적는다.
    const xmas = hol.filter((h) => h.date === '2026-12-25' && h.country === '미국')
    expect(xmas).toHaveLength(1)
    //   안에서 묶는 글자는 `|` 다 — 가운뎃점은 **값 자리의 글자**라 가드가 잡는다
    //   (`guards/missing-glyph`). 보이는 글자는 말풍선에서 ` - ` 로 풀린다.
    expect(xmas[0]?.market).toBe('채권|주식')
    //   채권만 쉬는 날 — 이것이 빠져 있었다.
    expect(hol.some((h) => h.date === '2026-10-12' && h.market === '채권')).toBe(true)
    expect(hol.some((h) => h.date === '2026-11-11' && h.market === '채권')).toBe(true)  })

  it('민감도 — 정책일 · 같은 시각 셋 · 빈 날', () => {
    expect(daySense([], [extra('policy')])).toBe('sensitive')
    expect(daySense([econAt('22:30'), econAt('22:30'), econAt('22:30')], [])).toBe('sensitive')
    /*  둘은 아직 `normal` 이다 — 문턱이 셋이다.                                    */
    expect(daySense([econAt('22:30'), econAt('22:30')], [])).toBe('normal')
    expect(daySense([], [extra('auction')])).toBe('normal')
    expect(daySense([], [extra('bok')])).toBe('normal')
    expect(daySense([], [])).toBe('quiet')
    /*  ★ **휴장만 있는 날은 조용하다** — 휴장은 입찰도 운영도 지표도 아니다.        */
    expect(daySense([], [extra('holiday')])).toBe('quiet')
  })

  it('시각이 빈 지표는 **한 묶음으로 안 센다** — 모르는 것을 동시라 하지 않는다', () => {
    expect(daySense([econAt(''), econAt(''), econAt('')], [])).toBe('normal')
  })

  it('격자는 평일 다섯이고 **주말은 사건이 있을 때만** 선다', () => {
    const w = weekOf('2026-02-16')
    expect(shownDays(w)).toHaveLength(5)
    const withSat = withCalExtras([w], [], [], [], [{ date: '2026-02-21', name: '토요일 사건' }])[0]
    expect(shownDays(withSat as EconWeek)).toHaveLength(6)
  })
})

/** 합성 주 하나 — 월요일부터 이레. 자료 없이 격자의 **자리**만 잰다. */
function weekOf(monday: string): EconWeek {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.parse(`${monday}T00:00:00Z`) + i * 86400000).toISOString().slice(0, 10)
    return { date: d, label: d, today: false, cards: [], extra: [], sense: 'quiet' as const }
  })
  return { id: monday, label: monday, current: true, rel: '이번 주', offset: 0, days, count: 0,
    filled: { importance: 0, previous: 0, consensus: 0, actual: 0 } }
}

/** 합성 지표 한 장 — 재는 것은 **시각**뿐이라 나머지는 빈 값이다. */
function econAt(time: string): EconCard {
  return { id: `x-${time}-${Math.random()}`, date: '2026-02-16', time, cc: 'US', country: '미국',
    importance: 3, event: 'x', short: 'x', eventKo: null, actual: null, consensus: null, previous: null,
    actualNum: null, consensusNum: null, previousNum: null, source: 'test', seriesKey: null }
}

function extra(kind: ExtraKind): ExtraCard {
  return { id: `e-${kind}`, label: kind, kind }
}
