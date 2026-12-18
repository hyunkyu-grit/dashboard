import { describe, expect, it } from 'vitest'
import { trendHistory } from '@/lib/trendsig'
import {
  BACKFILL_DAYS,
  recompute,
} from '../../web-astryx/app/(shell)/scan/sleeve/_recompute'

/* 실행 기록 **backfill** — 「다시 셈한 것」과 「그날 본 것」을 섞지 않는다 (2026-12-02).
 *
 * [OWNER 2026-12-02 5.1] 「recompute the last 60 trading days … as type "재계산" with the
 *   recompute timestamp, one row per date plus a FLIP row on each state change. Live runs
 *   keep RUN/FLIP/WARN/DATA and append after; **never mix types**; 재계산 tooltip says
 *   recomputed, not observed live. **Missing input = DATA row, no guessing.**」
 *
 * ★★★ **이 자가 막는 사고.** 되셈한 줄은 live 줄과 **한 판에 선다**. 둘이 같은 꼴이면
 *   기록이 거짓을 말한다 — 「2026-10-14 08:45 에 돌았다」가 아니라 「오늘 그 날을 되셈했다」다.
 *   그래서 **시각 꼴**(날짜만)과 **꼬리표**(재계산)가 가르는 자이고, 이 시험이 그 둘을 못 박는다.
 *
 * ⚠ 이 자가 **못 보는 것**: 그려진 띠. 색과 구분선은 DOM 에서 읽어 확인했다
 *   (실측 2026-12-02: 빨강 198 · 초록 262 · 못 잼 18 · 중립 2 · FLIP 날 20).
 *   ★ 그 확인이 실제로 결함을 하나 잡았다 — `borderLeft` 줄임을 StyleX 가 버려서
 *     **구분선이 0개**였다(`_Strip.tsx` 의 그 주석).
 */

const WINDOWS = [20, 60, 200] as const

/** 오르다 내리는 종가 — 20일선을 **확실히 두 번** 가로지른다. */
function closes(n: number): number[] {
  return Array.from({ length: n }, (_, i) => 100 + Math.sin(i / 7) * 5)
}

/** 날짜가 겹치지 않게 — 위 `inst` 의 날짜는 돌림수라 시험용으로 따로 만든다. */
function days(n: number): string[] {
  const out: string[] = []
  const d = new Date(Date.UTC(2026, 0, 1))
  while (out.length < n) {
    d.setUTCDate(d.getUTCDate() + 1)
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) out.push(d.toISOString().slice(0, 10))
  }
  return out
}

function one(n = 300) {
  const c = closes(n)
  return {
    id: 'ktb3',
    short: '3선',
    dates: days(n),
    closes: c,
    trend: trendHistory(c),
  }
}

describe('되셈 — 줄의 꼴', () => {
  const r = recompute([one()], null, '2026-12-02 08:55', WINDOWS)

  it('창은 **60거래일**이고 날짜마다 재계산 줄이 **정확히 하나**다', () => {
    expect(r.days).toBe(BACKFILL_DAYS)
    const re = r.events.filter((e) => e.tag === '재계산')
    expect(re.length, '재계산 줄이 날짜 수와 다르다').toBe(BACKFILL_DAYS)
    expect(new Set(re.map((e) => e.ts)).size, '같은 날짜에 재계산 줄이 둘이다').toBe(BACKFILL_DAYS)
  })

  it('★ 되셈 줄의 시각은 **날짜만**이다 — 시·분을 적으면 「그때 돌았다」가 된다', () => {
    for (const e of r.events) {
      expect(e.ts, `${e.tag}: 시각 꼴이 날짜가 아니다 — ${e.ts}`).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })

  it('★ 재계산 줄의 말풍선이 **되셈이라고 말한다**(그리고 그 시각을 적는다)', () => {
    const re = r.events.find((e) => e.tag === '재계산')
    expect(re?.tip, '말풍선이 없다').toBeTruthy()
    expect(re?.tip, '되셈이라고 안 적는다').toContain('다시 셈한 것')
    expect(re?.tip, '그날 본 것이 아니라고 안 적는다').toContain('돌아서 본 것이 아니다')
    expect(re?.tip, '되셈한 시각을 안 적는다').toContain('2026-12-02 08:55')
  })

  it('live 의 넷과 **꼬리표가 안 섞인다**', () => {
    const tags = new Set(r.events.map((e) => e.tag))
    expect([...tags].sort(), '되셈이 안 내야 할 꼬리표를 냈다').toEqual(['DATA', 'FLIP', '재계산'].sort())
    //   ⛔ RUN·WARN 은 **작업만** 낸다 — 되셈은 한 바퀴 돈 적이 없고 가드를 돌린 적도 없다.
    expect(tags.has('RUN'), 'RUN 을 지어냈다').toBe(false)
    expect(tags.has('WARN'), 'WARN 을 지어냈다').toBe(false)
  })
})

describe('되셈 — FLIP 은 **바뀐 날에만**', () => {
  it('뒤집힌 날마다 줄이 서고, 그 수가 띠의 표시와 같다', () => {
    const r = recompute([one()], null, 'x', WINDOWS)
    const flipDays = r.contracts[0]?.days.filter((d) => d.flips.length > 0) ?? []
    const flipRows = r.events.filter((e) => e.tag === 'FLIP')
    expect(flipDays.length, '시험 자료에 뒤집힘이 하나도 없다 — 자가 아무것도 안 센다').toBeGreaterThan(0)
    //   줄 수는 **뒤집힌 기간의 수**다(한 날에 둘이 바뀌면 줄도 둘).
    const n = flipDays.reduce((a, d) => a + d.flips.length, 0)
    expect(flipRows.length, 'FLIP 줄 수가 뒤집힌 기간 수와 다르다').toBe(n)
    for (const e of flipRows) expect(e.msg, 'FLIP 줄이 방향을 안 적는다').toMatch(/→/)
  })

  it('★ 「못 잼 → 있음」은 **뒤집힘이 아니다** — 창이 그날 찬 것이다', () => {
    /*  창이 250봉이면 SMA 200 이 199번째부터 선다. 마지막 60일이 그 경계를 지나는
        길이(n = 250)를 고르면 **경계가 창 안에** 들어온다. 그 자리에서 `null → 매수` 를
        뒤집힘으로 세면 **없는 사건**이 기록에 남는다. */
    const r = recompute([one(250)], null, 'x', WINDOWS)
    const dayList = r.contracts[0]?.days ?? []
    const gapDays = dayList.filter((d) => d.states.some((s) => s == null))
    expect(gapDays.length, '경계가 창 안에 안 들어왔다 — 시험이 그 자리를 못 본다').toBeGreaterThan(0)
    //   빈 칸이 끝난 바로 다음 날에 200일 뒤집힘이 **없어야** 한다.
    const firstFull = dayList.findIndex((d) => d.states.every((s) => s != null))
    expect(firstFull, '창이 끝까지 안 찼다').toBeGreaterThan(0)
    const at = dayList[firstFull]
    expect(at?.flips.some((f) => f.n === 200), '「못 잼 → 있음」을 뒤집힘으로 셌다').toBe(false)
  })
})

describe('되셈 — 못 받은 입력은 **DATA 줄**이다 (0 으로 안 메운다)', () => {
  it('창이 덜 찬 날마다 DATA 줄이 서고, 그 수가 빈 칸 날 수와 같다', () => {
    const r = recompute([one(250)], null, 'x', WINDOWS)
    const gapDays = (r.contracts[0]?.days ?? []).filter((d) => d.states.some((s) => s == null))
    const data = r.events.filter((e) => e.tag === 'DATA' && e.msg.includes('구하지 못했다'))
    expect(data.length, 'DATA 줄 수가 빈 칸 날 수와 다르다').toBe(gapDays.length)
  })

  it('★ 혼합 이력이 **통째로 없으면** 날짜별 60줄이 아니라 **한 줄**이다', () => {
    /*  원천 하나가 없는 것은 **그 원천의 사실**이지 날짜별 사실이 아니다. 60줄이 같은 말을
        하면 기록이 그 말로 가득 차 나머지가 안 보인다(`log_run` 의 그 규율). */
    const r = recompute([one()], null, 'x', WINDOWS)
    const miss = r.events.filter((e) => e.tag === 'DATA' && e.msg.includes('signals.history'))
    expect(miss.length, '원천이 없다는 줄이 날짜마다 섰다').toBe(1)
  })

  it('혼합 이력이 있으면 재계산 줄이 **그 수를 적는다**', () => {
    const d = one()
    const hist = d.dates.slice(-3).map((date, i) => ({
      date,
      macroSign: -0.5,
      macroRate: 0.5,
      blendRate: { '3Y': 0.0227 + i, '10Y': -0.0033 },
    }))
    const r = recompute([d], hist, 'x', WINDOWS)
    const last = r.events.filter((e) => e.tag === '재계산').at(-1)
    expect(last?.msg, '혼합을 안 적는다').toContain('IRS 3Y 50/50')
    expect(last?.msg, '거시 다리를 안 적는다').toContain('거시')
    //   없는 날은 **안 적는다**(지어내지 않는다).
    const first = r.events.filter((e) => e.tag === '재계산')[0]
    expect(first?.msg, '이력에 없는 날에 혼합을 지어냈다').not.toContain('50/50')
  })
})
