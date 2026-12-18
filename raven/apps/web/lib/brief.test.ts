import { describe, expect, it } from 'vitest'
import {
  SESSIONS,
  clipToCommon,
  curveBarTitle,
  freshness,
  lastCommonAt,
  matchGate,
  matchText,
  windowText,
} from './brief'

/* 전시물 게이트 — **고요한 실패를 잡는 자들**이다.
 *
 * 게이트가 막는 것 넷은 전부 「화면이 멀쩡해 보이는데 틀린」 자리다:
 *   ① 9개월 묵은 그림이 **오늘 것처럼** 선다
 *   ② 글은 −4bp, 그림은 −2bp — **둘 다 그럴듯하다**
 *   ③ 제목이 「10년 주도」인데 그날은 3년이 움직였다
 *   ④ 한 계열만 하루 길어서 **한 계열만 움직인 것처럼** 보인다
 * 그리고 게이트 자신의 고요한 실패도 잡는다 — **「0건 통과」를 「통과」로 읽는 것**. */

describe('① 신선도', () => {
  it('장이 끝난 날의 자료는 **안 묵었다**', () => {
    const f = freshness('ktbFutures', '2026-11-03', '2026-11-03 15:45')
    expect(f.stale).toBe(false)
    expect(f.label).toBeNull()
    expect(f.behindDays).toBe(0)
  })

  it('하루 뒤처진 자료는 **묵었고, 멈춘 날짜를 적는다**', () => {
    const f = freshness('ktbFutures', '2026-11-04', '2026-11-03 15:45')
    expect(f.stale).toBe(true)
    expect(f.behindDays).toBe(1)
    //   「stale」이라고만 적지 않는다 — 날짜가 들어가야 한다.
    expect(f.label).toContain('2026-11-03')
  })

  it('장 마감 **전**에 끊긴 당일 자료도 묵은 것이다', () => {
    const f = freshness('ktbFutures', '2026-11-03', '2026-11-03 13:20')
    expect(f.stale).toBe(true)
    expect(f.behindDays).toBe(0) // 날짜는 같고 시각이 이르다
  })

  it('★ **미국장은 거래일이 하루 앞이다** — 0 으로 두면 늘 묵은 것으로 찍힌다', () => {
    //   실측: 11-04 아침에 bbg UST 는 11-03 까지 들고 있다. 그게 **제날**이다.
    const f = freshness('us', '2026-11-04', '2026-11-03')
    expect(f.stale).toBe(false)
    expect(SESSIONS.us.tradeDateOffset).toBe(-1)
  })

  it('미국장도 이틀 뒤처지면 묵는다', () => {
    const f = freshness('us', '2026-11-04', '2026-11-02')
    expect(f.stale).toBe(true)
    expect(f.behindDays).toBe(1)
  })

  it('장외는 15:30, 선물은 15:45 — **다른 마감을 쓴다**', () => {
    expect(SESSIONS.ktb.close).toBe('15:30')
    expect(SESSIONS.ktbFutures.close).toBe('15:45')
    //   15:40 이면 장외는 끝났고 선물은 안 끝났다.
    expect(freshness('ktb', '2026-11-03', '2026-11-03 15:40').stale).toBe(false)
    expect(freshness('ktbFutures', '2026-11-03', '2026-11-03 15:40').stale).toBe(true)
  })

  it('자료가 **아예 없으면** 묵은 것이고 「자료 없음」이다 — 0 이 아니다', () => {
    const f = freshness('ktb', '2026-11-04', null)
    expect(f.stale).toBe(true)
    expect(f.label).toBe('자료 없음')
    expect(f.lastAt).toBe('–')
  })

  it('날짜만 온 일별 계열도 **같은 눈금으로** 비교된다', () => {
    //   `2026-11-03` 은 그 날 마감에 찍힌 것으로 본다.
    expect(freshness('ktb', '2026-11-03', '2026-11-03').stale).toBe(false)
    expect(freshness('ktb', '2026-11-04', '2026-11-03').stale).toBe(true)
  })

  it('`T` 로 이은 시각도 받는다', () => {
    expect(freshness('ktbFutures', '2026-11-03', '2026-11-03T15:45:00').stale).toBe(false)
  })
})

describe('② 창은 한 자리에서', () => {
  it('부제와 주석이 **같은 창**을 말한다', () => {
    const t = windowText({ label: '20영업일', basis: '시작점 대비 bp' })
    expect(t.subtitle).toBe('20영업일')
    expect(t.note).toContain('20영업일')
    expect(t.note).toContain('시작점 대비 bp')
  })
})

describe('③ 글 ↔ 그림 대사', () => {
  it('0.1bp 안이면 통과한다', () => {
    const m = matchGate([{ what: '국고 10Y', unit: 'bp', inText: -4.0, inExhibit: -4.05 }])
    expect(m.ok).toBe(true)
    expect(m.checked).toBe(1)
  })

  it('딱 0.1bp 차는 **통과**다 — 명세가 「to 0.1bp」라 적었다', () => {
    const m = matchGate([{ what: '국고 10Y', unit: 'bp', inText: -4.0, inExhibit: -4.1 }])
    expect(m.ok).toBe(true)
  })

  it('★ 어긋나면 실패이고 **둘을 다 적는다**', () => {
    const m = matchGate([{ what: '국고 10Y', unit: 'bp', inText: -4.0, inExhibit: -2.0 }])
    expect(m.ok).toBe(false)
    const txt = matchText(m)
    expect(txt).toContain('-4')
    expect(txt).toContain('-2')
    expect(txt).toContain('국고 10Y')
  })

  it('★★★ **부동소수점이 게이트를 거짓으로 터뜨리지 않는다**', () => {
    //   `|1.23 − 1.24|` 은 0.01 이 아니라 0.010000000000000009 다. 단순 `>` 로 재면
    //   멀쩡한 값이 실패로 찍히고, 그러면 사람이 게이트를 안 믿는다 — 꺼진 게이트가 된다.
    expect(Math.abs(1.23 - 1.24) > 0.01).toBe(true) // ← 날 비교는 이렇게 **틀린다**
    expect(matchGate([{ what: 'KOSPI', unit: 'pct', inText: 1.23, inExhibit: 1.24 }]).ok).toBe(true)
    /*   bp 쪽도 같은 자리가 있다. ⚠ 오차는 **위로도 아래로도** 난다 —
         `0.3 − 0.2` 는 0.09999999999999998 로 **아래로** 나서 이 결함이 안 보이고,
         `1.1 − 1.0` 은 0.10000000000000009 로 **위로** 나서 보인다.
         그래서 짝을 아무거나 고르면 **결함이 있는데도 시험이 초록**이다. */
    expect(Math.abs(1.1 - 1.0) > 0.1).toBe(true) // ← 날 비교는 이렇게 **틀린다**
    expect(matchGate([{ what: '국고 3Y', unit: 'bp', inText: 1.1, inExhibit: 1.0 }]).ok).toBe(true)
    //   그러면서 **진짜 어긋남은 여전히 잡는다**.
    expect(matchGate([{ what: '국고 3Y', unit: 'bp', inText: 1.3, inExhibit: 1.0 }]).ok).toBe(false)
  })

  it('% 는 0.01 자로 잰다', () => {
    expect(matchGate([{ what: 'KOSPI', unit: 'pct', inText: 1.23, inExhibit: 1.24 }]).ok).toBe(true)
    expect(matchGate([{ what: 'KOSPI', unit: 'pct', inText: 1.23, inExhibit: 1.3 }]).ok).toBe(false)
  })

  it('한쪽만 있는 줄은 **세지 않는다** — 글에만 있는 수는 결함이 아니다', () => {
    const m = matchGate([
      { what: '브렌트', unit: 'pct', inText: 1.1, inExhibit: null },
      { what: '나스닥', unit: 'pct', inText: null, inExhibit: 0.4 },
    ])
    expect(m.ok).toBe(true)
    expect(m.checked).toBe(0)
  })

  it('★★ `checked === 0` 은 **통과가 아니다** — 수가 남아야 한다', () => {
    const m = matchGate([])
    expect(m.ok).toBe(true)
    //   0건이면 「안 쟀다」다. 호출하는 쪽이 이 수를 같이 적어야 대사기가 꺼진 것을 안다.
    expect(m.checked).toBe(0)
  })

  it('`NaN` 을 값으로 세지 않는다', () => {
    const m = matchGate([{ what: 'x', unit: 'bp', inText: Number.NaN, inExhibit: 1 }])
    expect(m.checked).toBe(0)
  })

  it('통과하면 적을 글이 **없다**', () => {
    expect(matchText(matchGate([{ what: 'x', unit: 'bp', inText: 1, inExhibit: 1 }]))).toBeNull()
  })
})

describe('④ 커브 막대 제목', () => {
  it('가장 많이 움직인 구간으로 **짓는다**', () => {
    const t = curveBarTitle('국고 변화', [
      { label: '1Y', value: -0.6 },
      { label: '3Y', value: -0.3 },
      { label: '10Y', value: -4.0 },
    ])
    expect(t).toContain('10Y')
    expect(t).toContain('하락')
    expect(t).toContain('4.0')
  })

  it('오른 날은 **상승**이라 적는다', () => {
    expect(curveBarTitle('국고 변화', [{ label: '5Y', value: 7.2 }])).toContain('상승')
  })

  it('★ 전부 `null` 이면 **제목을 안 짓는다** — 「0bp 주도」로 적지 않는다', () => {
    expect(curveBarTitle('국고 변화', [{ label: '1Y', value: null }])).toBeNull()
    expect(curveBarTitle('국고 변화', [])).toBeNull()
  })
})

describe('⑤ 마지막 공통 시각', () => {
  it('둘 다 있는 **가장 늦은** 시각을 고른다', () => {
    const t = lastCommonAt([
      { at: ['2026-11-01', '2026-11-02', '2026-11-03'] },
      { at: ['2026-11-01', '2026-11-02'] },
    ])
    expect(t).toBe('2026-11-02')
  })

  it('겹치는 시각이 없으면 `null` 이다', () => {
    expect(lastCommonAt([{ at: ['2026-11-01'] }, { at: ['2026-11-02'] }])).toBeNull()
  })

  it('계열이 없으면 `null` 이다', () => {
    expect(lastCommonAt([])).toBeNull()
  })

  it('공통 시각까지 **자른다**', () => {
    const c = clipToCommon(['2026-11-01', '2026-11-02', '2026-11-03'], [1, 2, 3], '2026-11-02')
    expect(c.at).toEqual(['2026-11-01', '2026-11-02'])
    expect(c.values).toEqual([1, 2])
  })

  it('공통 시각이 없으면 **빈 계열**이다 — 지어내지 않는다', () => {
    const c = clipToCommon(['2026-11-01'], [1], null)
    expect(c.at).toHaveLength(0)
    expect(c.values).toHaveLength(0)
  })
})
