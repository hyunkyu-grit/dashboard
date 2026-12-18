import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/* 주체 추이 덤프의 **계약** — 2026-11-10.
 *
 * [OWNER 2026-11-10] 「자리는 `flow/intraday` 말고도 **그냥 일별 외국인 매수세** 이런거
 * (이런거 할 때는 어쩔 수 없이 **OHLC를 포기**해야겠지..)」
 *
 * ★ 왜 **덤프**를 재나 — 그림이 캔버스라 DOM 으로 못 센다. 그래서 「그림이 맞나」는 못 묻고
 *   **「그림이 받는 수가 맞나」**를 묻는다. 여기가 틀리면 화면은 멀쩡히 뜨고 **수만 틀린다**
 *   (이 리포에서 가장 비싼 결함의 모양: rc 0 · 200 OK · 틀린 수).
 *
 * 지키는 것 넷:
 *   ① **창이 250 이다** — `dump_flow_intraday.OHLC_DAYS`·선물 일봉과 같은 수여야 한다
 *      (`docs/DECISIONS.md` #3). 다르면 두 화면을 나란히 놓고 겹쳐 읽다가 틀린다.
 *   ② **누적은 일별의 달린 합이다** — 화면이 셈하지 않으므로 덤프가 틀리면 아무도 안 잡는다.
 *   ③ **`null` 을 0 으로 메우지 않았다** — `증권사` 는 원천이 2006-12-15 뒤로 안 채운다.
 *      0 으로 메우면 「안 샀다」가 되고 그건 거짓이다.
 *   ④ **`live` 가 실제로 값이 실린 날 수다** — 화면이 「미수집」을 그 수로 가린다. 이 수가
 *      거짓이면 빈 계열이 고를 수 있는 칸으로 서고, 빈 그림이 「안 샀다」로 읽힌다.
 */

const ROOT = path.join(__dirname, '..')
const DUMP = path.join(ROOT, 'public', 'data', 'flow_daily.json')

/** 결정 #3 의 그 수. **여기 적는 까닭**: 덤프가 창을 줄이면 화면은 조용히 짧아진다. */
const WINDOW = 250

type Row = { investor: string; values: (number | null)[]; cum: (number | null)[]; live: number }
type Dump = {
  series?: { from: string; to: string; days: number; dates: string[]; rows: Row[] }
}

function dump(): Dump {
  /* 없으면 **건너뛰지 않는다** — 덤프를 안 돌린 것은 「검사할 것이 없다」가 아니라 결함이다. */
  expect(fs.existsSync(DUMP), `덤프 없음: ${DUMP} — python scripts/dump_flow_daily.py --write`).toBe(
    true,
  )
  return JSON.parse(fs.readFileSync(DUMP, 'utf8')) as Dump
}

describe('주체 추이 — 그림이 받는 수가 맞나', () => {
  const d = dump()
  const s = d.series

  it('① 덤프에 `series` 가 있고 창이 **250거래일**이다 — 결정 #3 과 같은 수', () => {
    expect(s, '`series` 칸이 없다 — 덤프가 묵었다').toBeTruthy()
    const sr = s as NonNullable<Dump['series']>
    expect(sr.days).toBe(WINDOW)
    expect(sr.dates.length).toBe(WINDOW)
    /* 날짜는 **오름차순**이다 — 그림이 그 순서를 그대로 읽는다. */
    expect([...sr.dates].sort()).toEqual(sr.dates)
    expect(sr.from).toBe(sr.dates[0])
    expect(sr.to).toBe(sr.dates[sr.dates.length - 1])
  })

  it('② 누적이 일별의 **달린 합**이다 — 화면은 셈하지 않는다', () => {
    const sr = s as NonNullable<Dump['series']>
    for (const r of sr.rows) {
      let run = 0
      let seen = false
      r.values.forEach((v, i) => {
        if (v != null) {
          run += v
          seen = true
        }
        /* 못 잰 날은 **이전 누적을 들고 간다** — 0 으로 떨어뜨리면 누적이 끊긴다. */
        const want = seen ? Math.round(run * 10) / 10 : null
        expect(r.cum[i], `${r.investor} ${sr.dates[i]} 누적`).toBe(want)
      })
    }
  })

  it('③ 길이가 날짜와 같고 **빈 날을 0 으로 안 메웠다**', () => {
    const sr = s as NonNullable<Dump['series']>
    for (const r of sr.rows) {
      expect(r.values.length, `${r.investor} values`).toBe(sr.days)
      expect(r.cum.length, `${r.investor} cum`).toBe(sr.days)
    }
    /* 원천이 한 번도 안 채운 열이 **있다**(증권사). 그 계열이 0 으로 차 있으면
       「안 샀다」가 되므로, 0 이 아니라 `null` 인지 본다. */
    const dead = sr.rows.filter((r) => r.live === 0)
    for (const r of dead) {
      expect(r.values.every((v) => v == null), `${r.investor} 는 미수집인데 수가 실렸다`).toBe(true)
      expect(r.cum.every((v) => v == null), `${r.investor} 누적이 비어 있지 않다`).toBe(true)
    }
  })

  it('④ `live` 가 **실제로 값이 실린 날 수**다 — 화면이 이 수로 「미수집」을 가른다', () => {
    const sr = s as NonNullable<Dump['series']>
    for (const r of sr.rows) {
      expect(r.live, `${r.investor} live`).toBe(r.values.filter((v) => v != null).length)
    }
    /* 적어도 한 계열은 **살아 있어야** 한다. 전부 죽으면 화면이 빈 그림을 띄우는데
       그것은 「자료가 없다」이지 「안 샀다」가 아니다 — 수로 가른다. */
    expect(sr.rows.some((r) => r.live > 0), '값이 실린 계열 0').toBe(true)
  })
})
