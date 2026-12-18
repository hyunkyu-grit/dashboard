import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ROOT } from './_source'

/**
 * **뜨는 창이 띄울 자료**를 지킨다 — 달력의 과거 회차(`calendar.json`)와 ECON 칸의
 * 계열(`macro_econ.json`).
 *
 * [OWNER 2026-11-04] 「누르면 그 **과거 이력**들이 쭉 나오는 거야 — 창 하나가 위에 새로
 * 떠서」. 부품(`components/Sheet.tsx`)은 섰고 이 가드는 **띄울 자료**를 본다.
 *
 * ── 무엇이 무서운가 — 넷 다 화면이 멀쩡해 보인다 ──────────────────────────────
 * ① **`eventId` 로 묶기.** 원천의 `event_id` 는 계열 번호가 아니라 **회차 번호**다
 *    (실측 2026-11-04 — 미 실업수당 청구: 10-15 558719 · 10-22 559167 · 10-29 559749).
 *    그걸로 묶으면 **모든 묶음이 한 회차**가 되고, 화면에서 그건 「아직 안 쌓였다」와
 *    구별이 안 된다. 인계문이 실제로 「eventId 별 과거 회차」라고 적고 있었다.
 * ② **열쇠 규칙이 두 자리에 생기기.** 접미(`(Sep)`)를 떼는 규칙이 덤프와 화면 양쪽에
 *    생기면 한 글자만 달라도 창이 영영 빈다. ⇒ 열쇠는 덤프가 짓고 화면은 집기만 한다.
 * ③ **끊은 사실을 숨기기.** 회차를 48 로 끊었는데 `rounds` 를 안 싣고 `shown` 만 싣는
 *    순간 「97회가 있었다」가 사라진다(코이핀은 「101개 중 1-9」를 적는다).
 * ④ **못 잰 칸에 계열을 매달기.** `v=null` 인데 점이 서면 화면이 「값은 모르지만 추세는
 *    안다」를 그린다 — 「0 과 아직 못 잰다를 섞지 않는다」의 계열판이다.
 *
 * ── 이 가드가 못 재는 것 ──────────────────────────────────────────────────────
 * 그 수가 **참인가.** 원천이 틀리면 우리도 똑같이 틀린다. 그건 덤프 머리의 대사가 하는
 * 일이다. 여기서 재는 것은 **모양과 셈**뿐이다.
 */

const DATA = path.join(ROOT, 'public', 'data')

type Round = {
  date: string
  actual: string | null
  actualNum: number | null
  consensus: string | null
  consensusNum: number | null
  previous: string | null
  previousNum: number | null
  vintages: number
}
type Series = {
  key: string
  source: string
  cc: string
  event: string
  rounds: number
  shown: number
  minDate: string | null
  maxDate: string | null
  shownFrom: string | null
  shownTo: string | null
  points: Round[]
}
type Cal = {
  econ: {
    events: { seriesKey?: string; eventId?: string; source?: string; cc?: string }[]
    history: {
      keys: number
      rounds: number
      shown: number
      cap: number
      rows: number
      unlinkedKeys: number
      minDate: string | null
      maxDate: string | null
      series: Record<string, Series>
    }
  }
}
type Cell = { v: number | null; asof: string | null; src: string; series: { t: string; v: number }[] }
type Econ = {
  cols: { id: string; cadence: string }[]
  rows: { id: string; label: string; cells: Record<string, Cell> }[]
  fill: { filled: number }
  seriesFill: { cells: number; points: number; depth: { steps: number; months: number; moves: number } }
  seriesAbsent: { id: string; reason: string }[]
}

function read<T>(name: string): T | null {
  const f = path.join(DATA, `${name}.json`)
  if (!fs.existsSync(f)) return null
  return JSON.parse(fs.readFileSync(f, 'utf8')) as T
}

describe('뜨는 창 — 달력의 과거 회차', () => {
  const cal = read<Cal>('calendar')

  it('덤프가 있다 — 없으면 아래 시험들이 영영 초록이 된다', () => {
    expect(cal, 'public/data/calendar.json 이 없다 (python scripts/dump_calendar.py --write)')
      .not.toBeNull()
    expect(cal?.econ?.history, 'calendar.json 에 econ.history 가 없다 — 뜨는 창에 띄울 자료가 없다')
      .toBeTruthy()
    expect(Object.keys(cal?.econ?.history?.series ?? {}).length, '계열이 하나도 없다')
      .toBeGreaterThan(0)
  })

  it('★★★ 열쇠가 **회차 번호가 아니다** — `eventId` 로 묶는 길을 막는다', () => {
    const ev = cal?.econ?.events ?? []
    const keys = new Set(ev.map((e) => e.seriesKey).filter((k): k is string => !!k))
    const ids = new Set(ev.map((e) => e.eventId).filter((v) => v != null && v !== ''))
    expect(keys.size, '카드에 seriesKey 가 하나도 없다').toBeGreaterThan(0)
    expect(ids.size, '카드에 eventId 가 하나도 없다 — 이 시험이 아무것도 안 센다').toBeGreaterThan(0)
    /* 열쇠 중 하나라도 `eventId` 와 같으면 회차 번호로 묶은 것이다. */
    for (const k of keys) {
      expect(ids.has(k), `seriesKey 가 eventId 와 같다: ${k} — 회차 번호로는 못 묶는다`).toBe(false)
    }
    /* 열쇠 모양은 `source|cc|이름` 셋이다. 파이프가 둘이어야 한다. */
    for (const k of keys) {
      expect(k.split('|').length, `열쇠 모양이 source|cc|이름 이 아니다: ${k}`).toBe(3)
    }
  })

  it('카드마다 열쇠가 있고 그 열쇠가 **실제로 계열을 집는다** — 배선 시험', () => {
    const ev = cal?.econ?.events ?? []
    const series = cal?.econ?.history?.series ?? {}
    expect(ev.length, '카드가 하나도 없다').toBeGreaterThan(0)
    const noKey = ev.filter((e) => e.seriesKey == null || e.seriesKey === '')
    expect(noKey.length, `카드 ${noKey.length}개에 seriesKey 가 없다 — 그 카드는 창이 안 열린다`)
      .toBe(0)
    /* 열쇠가 있는데 집히지 않으면 **배선이 끊긴 것**이다. 화면에서는 「회차 0회」와
       같아 보이고, 그 둘은 다르다. */
    const dead = ev.filter((e) => e.seriesKey != null && series[e.seriesKey] == null)
    expect(dead.map((e) => e.seriesKey), '열쇠가 있는데 계열이 안 집히는 카드가 있다').toEqual([])
  })

  it('★ 열쇠가 **실제로 묶는다** — 회차마다 갈리면 창이 늘 빈다', () => {
    const h = cal?.econ?.history
    if (h == null) return
    const vals = Object.values(h.series)
    /* 한 계열에 회차가 둘 이상인 것이 **하나라도** 있어야 묶인 것이다. 전부 1회면
       열쇠가 회차마다 갈린 것이고, 화면에서는 「자료가 안 쌓였다」로 보인다. */
    const multi = vals.filter((s) => s.rounds >= 2).length
    expect(multi, '모든 계열이 1회차다 — 열쇠가 회차마다 갈렸다(eventId 로 묶은 증상)')
      .toBeGreaterThan(0)
    /* 그리고 **대부분**이 묶여야 한다. 반 넘게 1회차면 규칙이 반쯤 깨진 것이다. */
    expect(multi / vals.length, `회차가 둘 이상인 계열이 ${multi}/${vals.length} 뿐이다`)
      .toBeGreaterThan(0.5)
  })

  it('끊은 사실을 **숨기지 않는다** — `shown` ≤ `rounds` 이고 `cap` 을 싣는다', () => {
    const h = cal?.econ?.history
    if (h == null) return
    expect(h.cap, '끊은 회차 수(cap)가 없다 — 화면이 그 수를 손으로 적게 된다').toBeGreaterThan(0)
    let rounds = 0
    let shown = 0
    for (const s of Object.values(h.series)) {
      expect(s.shown, `${s.key}: 실은 회차가 점 수와 다르다`).toBe(s.points.length)
      expect(s.shown, `${s.key}: 실은 회차가 있는 회차보다 많다`).toBeLessThanOrEqual(s.rounds)
      expect(s.shown, `${s.key}: cap(${h.cap})을 넘게 실었다`).toBeLessThanOrEqual(h.cap)
      rounds += s.rounds
      shown += s.shown
    }
    expect(h.rounds, '회차 합이 다시 센 것과 다르다').toBe(rounds)
    expect(h.shown, '실은 회차 합이 다시 센 것과 다르다').toBe(shown)
    expect(h.keys, '계열 수가 다시 센 것과 다르다').toBe(Object.keys(h.series).length)
    /* 끊긴 계열이 **하나라도** 있어야 위 `≤` 들이 실제로 돌았다는 뜻이다. */
    expect(shown, '실은 회차가 0 이다').toBeGreaterThan(0)
  })

  it('회차가 **날짜순이고 겹치지 않는다** · 끊은 폭과 전체 폭을 둘 다 적는다', () => {
    let truncated = 0
    for (const s of Object.values(cal?.econ?.history?.series ?? {})) {
      const days = s.points.map((p) => p.date)
      expect(days, `${s.key}: 회차가 날짜순이 아니거나 같은 날이 두 번 있다`)
        .toEqual([...new Set(days)].sort())
      const first = days[0]
      const last = days[days.length - 1]
      if (first != null && last != null) {
        /* `minDate`·`maxDate` 는 **이력 전부**의 폭이고 `shownFrom`·`shownTo` 가 실은
           것의 폭이다. 끊었으면 앞쪽이 더 이르다 — 그 어긋남이 「97개 중 48」을 말하게
           하는 자리라서, 둘을 같게 맞추라고 요구하면 끊은 사실이 숨는다. */
        expect(s.shownFrom, `${s.key}: shownFrom 이 첫 회차와 다르다`).toBe(first)
        expect(s.shownTo, `${s.key}: shownTo 가 마지막 회차와 다르다`).toBe(last)
        expect(
          s.minDate != null && s.minDate <= first,
          `${s.key}: minDate(${s.minDate})가 실은 첫 회차(${first})보다 늦다`,
        ).toBe(true)
        expect(s.maxDate, `${s.key}: maxDate 가 실은 마지막 회차와 다르다`).toBe(last)
        if (s.shown < s.rounds) truncated += 1
      }
      for (const p of s.points) {
        expect(p.vintages, `${s.key} ${p.date}: 받은 횟수가 1 보다 작다`).toBeGreaterThanOrEqual(1)
      }
    }
    /* ★ 끊긴 계열이 **하나라도** 있어야 위 `minDate <= shownFrom` 이 실제로 돌았다.
       하나도 없으면 그 단언은 늘 같은 날짜를 비교한 것이고 아무것도 안 센 것이다. */
    expect(truncated, '끊긴 계열이 하나도 없다 — 폭 두 쌍을 가르는 단언이 아무것도 안 샜다')
      .toBeGreaterThan(0)
  })

  it('「0」과 「아직 못 잼」을 섞지 않는다 — 글자와 숫자가 **짝**이다', () => {
    let paired = 0
    let missing = 0
    for (const s of Object.values(cal?.econ?.history?.series ?? {})) {
      for (const p of s.points) {
        for (const k of ['actual', 'consensus', 'previous'] as const) {
          const text = p[k]
          const n = p[`${k}Num` as 'actualNum' | 'consensusNum' | 'previousNum']
          if (text == null) {
            /* 글자가 없으면 숫자도 없다. 숫자만 서면 `676K` 가 `676` 으로 읽힌다. */
            expect(n, `${s.key} ${p.date}: ${k} 글자는 없는데 숫자가 있다`).toBeNull()
            missing += 1
          } else {
            paired += 1
          }
        }
      }
    }
    /* 양쪽이 **둘 다 0 이 아니어야** 위 단언이 실제로 돌았다. */
    expect(paired, '값이 든 칸이 하나도 없다 — 세는 쪽이 깨졌다').toBeGreaterThan(0)
    expect(missing, '빈 칸이 하나도 없다 — 세는 쪽이 깨졌다').toBeGreaterThan(0)
  })

  it('「없다」와 「안 싣는다」를 가른다 — 안 실은 열쇠를 **세어 둔다**', () => {
    const h = cal?.econ?.history
    if (h == null) return
    expect(h.rows, '이력 파일의 행수를 안 싣는다').toBeGreaterThan(0)
    expect(h.unlinkedKeys, '안 실은 열쇠 수가 없다 — 「없다」와 구별이 안 된다')
      .toBeGreaterThanOrEqual(0)
    expect(h.minDate, '이력의 시작일이 없다').toBeTruthy()
    expect(h.maxDate, '이력의 끝일이 없다').toBeTruthy()
  })
})

describe('뜨는 창 — ECON 칸의 계열', () => {
  const econ = read<Econ>('macro_econ')

  it('덤프가 있다 — 없으면 아래 시험들이 영영 초록이 된다', () => {
    expect(econ, 'public/data/macro_econ.json 이 없다').not.toBeNull()
    expect(econ?.seriesFill, 'macro_econ.json 에 seriesFill 이 없다').toBeTruthy()
  })

  it('못 잰 칸에는 **점이 하나도 없다**', () => {
    let nulls = 0
    let withSeries = 0
    for (const r of econ?.rows ?? []) {
      for (const [id, c] of Object.entries(r.cells)) {
        expect(Array.isArray(c.series), `${r.id}.${id}: series 가 배열이 아니다`).toBe(true)
        if (c.v == null) {
          expect(c.series.length, `${r.id}.${id}: 못 잰 칸인데 계열이 붙어 있다`).toBe(0)
          nulls += 1
        } else if (c.series.length > 0) {
          withSeries += 1
        }
      }
    }
    expect(nulls, '못 잰 칸이 하나도 없다 — 세는 쪽이 깨졌다').toBeGreaterThan(0)
    expect(withSeries, '계열이 선 칸이 하나도 없다 — 뜨는 창에 띄울 것이 없다').toBeGreaterThan(0)
  })

  it('계열이 선 칸 수를 **다시 센다** — 「값이 찬 칸」과 다른 수다', () => {
    const rows = econ?.rows ?? []
    let cells = 0
    let points = 0
    for (const r of rows) {
      for (const c of Object.values(r.cells)) {
        if (c.series.length > 0) cells += 1
        points += c.series.length
      }
    }
    expect(econ?.seriesFill.cells, '계열이 선 칸 수가 다시 센 것과 다르다').toBe(cells)
    expect(econ?.seriesFill.points, '점 수가 다시 센 것과 다르다').toBe(points)
    /* ★ 「값이 찬 칸」과 **같아지면** 그건 구조 네 열에 없는 계열을 지어낸 것이다. */
    expect(cells, '계열이 선 칸이 값이 찬 칸과 같다 — 계열 없는 열(구조 넷)에 점을 지어냈다')
      .toBeLessThan(econ?.fill.filled ?? 0)
    expect((econ?.seriesAbsent ?? []).length, '계열이 빈 칸의 까닭이 하나도 안 적혀 있다')
      .toBeGreaterThan(0)
  })

  it('점이 **시간순이고 깊이가 박자의 상한 안**이다', () => {
    const cadence = new Map((econ?.cols ?? []).map((c) => [c.id, c.cadence]))
    const d = econ?.seriesFill.depth
    if (d == null) return
    const cap = Math.max(d.steps, d.months, d.moves)
    for (const r of econ?.rows ?? []) {
      for (const [id, c] of Object.entries(r.cells)) {
        if (c.series.length === 0) continue
        const ts = c.series.map((p) => p.t)
        expect(ts, `${r.id}.${id}: 점이 시간순이 아니다`).toEqual([...ts].sort())
        expect(c.series.length, `${r.id}.${id}: 깊이 상한(${cap})을 넘는다`).toBeLessThanOrEqual(cap)
        for (const p of c.series) {
          /* `{t, v:null}` 을 실으면 그림이 그 자리를 0 으로 잇는다. */
          expect(p.v, `${r.id}.${id} ${p.t}: 값이 없는 점이 실려 있다`).not.toBeNull()
        }
        /* 연간 열에는 계열이 없어야 한다 — 한 해짜리 추출이다. */
        expect(cadence.get(id), `${r.id}.${id}: 연간 열에 계열이 붙어 있다`).not.toBe('연간')
      }
    }
  })
})
