import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  OHLC_ORDER,
  tickText,
  tickTimeText,
  toLwc,
  toLwcVolume,
} from '../components/charts/Candles'

/* 캔들의 **자리 순서와 빈 칸**을 지킨다 — 2026-11-09.
 *
 * ★ **라이브러리를 옮기면서 이 가드의 과녁도 바뀌었다.** ECharts 판에서는
 *   「`[열림, 닫힘, 저, 고]` 로 바꿔 넣는 한 줄」이 과녁이었고, 설명창이 한 칸씩 밀린
 *   결함이 실제로 났다(`params.data` 가 다섯이었다). `lightweight-charts` 는
 *   **이름 있는 객체**(`{time, open, high, low, close}`)를 받으므로 그 결함이 **원리상
 *   안 난다** — 과녁이 사라진 셈이다.
 *   ⇒ 그래도 지킬 것이 둘 남는다:
 *     ① 덤프가 보내는 **순서 글자**(`order`) — 덤프가 바꾸면 이 부품이 조용히 틀린다.
 *     ② **못 잰 날을 0 으로 메우지 않는 것** — LWC 는 `null` 을 못 받아서, 메우고 싶은
 *        유혹이 생기는 자리다. 메우면 그날 값이 0 으로 그려진다.
 */

const ROOT = path.join(__dirname, '..')
const DUMP = path.join(ROOT, 'public', 'data', 'scan_ta.json')
const DUMP_MIN = path.join(ROOT, 'public', 'data', 'scan_intraday.json')

type Dump = {
  instruments: {
    id: string
    ohlc: {
      window: number
      order: string
      dates: string[]
      bars: (number | null)[][]
      volume: (number | null)[]
    }
  }[]
}

function dump(): Dump {
  /* 없으면 **건너뛰지 않는다** — 덤프를 안 돌린 것은 「검사할 것이 없다」가 아니라 결함이다. */
  expect(
    fs.existsSync(DUMP),
    '덤프가 없다: public/data/scan_ta.json — dump_scan_ta.py --write',
  ).toBe(true)
  return JSON.parse(fs.readFileSync(DUMP, 'utf8')) as Dump
}

describe('캔들 자료', () => {
  it('toLwc 가 [시,고,저,종] 을 이름 있는 칸에 꽂는다', () => {
    //   네 수를 **서로 다르게** 둬서 자리가 바뀌면 반드시 틀리게 한다.
    expect(toLwc(['2026-11-06'], [[1, 4, 2, 3]])).toEqual([
      { time: '2026-11-06', open: 1, high: 4, low: 2, close: 3 },
    ])
  })

  it('못 잰 날은 **0 으로 메우지 않고 빠진다**', () => {
    expect(toLwc(['2026-11-06'], [[1, 4, null, 3]])).toEqual([])
    expect(toLwc(['2026-11-05', '2026-11-06'], [[null, null, null, null], [1, 4, 2, 3]])).toEqual([
      { time: '2026-11-06', open: 1, high: 4, low: 2, close: 3 },
    ])
  })

  it('눈금 글자를 **로캘에 안 맡긴다** — 섞인 글자가 나오던 자리다', () => {
    /* 앞 판에서 한국어 로캘이 `일/2026년/3월/11` 로 섞어 내던 그 자리(`rules/frontend.md` ⛔②). */
    expect(tickText('2026-11-06', false)).toBe('11-06')
    expect(tickText('2026-01-05', true)).toBe('26-01')
  })

  it('덤프가 보낸 order 가 부품이 기대하는 글자와 같다', () => {
    for (const inst of dump().instruments) {
      expect(
        inst.ohlc.order,
        `${inst.id} 의 ohlc.order 가 부품과 다르다 — 덤프가 순서를 바꾸면 부품이 조용히 틀린다`,
      ).toBe(OHLC_ORDER)
    }
  })

  it('덤프의 봉이 네 수 · 날짜와 길이가 같다', () => {
    for (const inst of dump().instruments) {
      const o = inst.ohlc
      expect(o.bars.length, `${inst.id} 봉 수`).toBe(o.dates.length)
      expect(o.volume.length, `${inst.id} 거래량 수`).toBe(o.dates.length)
      expect(o.window, `${inst.id} window 가 실제 봉 수와 다르다`).toBe(o.dates.length)
      for (const b of o.bars) expect(b.length).toBe(4)
    }
  })

  it('고 ≥ 저 이고 시·종이 그 안이다 — 2013 뒤에 한해 (옛 자리는 원천의 사실)', () => {
    //   덤프의 `guard_ohlc` 가 파이썬 쪽에서 같은 것을 센다. 여기서 한 번 더 보는 까닭은
    //   **화면이 읽는 바로 그 바이트**를 재기 때문이다 — 직렬화에서 자리가 밀리면 여기서 걸린다.
    for (const inst of dump().instruments) {
      const o = inst.ohlc
      for (let i = 0; i < o.bars.length; i += 1) {
        const bar = o.bars[i]
        const day = o.dates[i]
        if (!bar || !day) continue
        const [open, high, low, close] = bar
        if (open == null || high == null || low == null || close == null) continue
        expect(high, `${inst.id} ${day} 고 < 저`).toBeGreaterThanOrEqual(low)
        if (day < '2013-01-01') continue
        expect(close, `${inst.id} ${day} 종이 고저 밖`).toBeLessThanOrEqual(high)
        expect(close, `${inst.id} ${day} 종이 고저 밖`).toBeGreaterThanOrEqual(low)
        expect(open, `${inst.id} ${day} 시가 고저 밖`).toBeLessThanOrEqual(high)
        expect(open, `${inst.id} ${day} 시가 고저 밖`).toBeGreaterThanOrEqual(low)
      }
    }
  })
})

/* ── 1분봉 — 2026-11-09 ───────────────────────────────────────────────────────
 *
 * [OWNER 2026-11-09] OHLC 박자는 「일봉 + **1분봉까지**」다. 캔들 부품을 **다시 짓지
 * 않고 넓혔으므로**(`times`·`volume` 두 손잡이) 가드도 같은 파일에서 넓힌다 — 가드를
 * 두 파일로 가르면 한쪽만 고쳐지는 바로 그 병이 가드 층에서 난다.
 *
 * ★ 일봉과 **다른** 사실 둘을 여기서 못 박는다:
 *   ① 「종·시가 고저 밖」에 **예외가 없다**(일봉은 2012년 6행을 봐준다). 1분봉은 두 표
 *      전 구간 실측이 0 이라 봐줄 자리가 없고, 미리 봐주는 문을 열면 새 결함이 그 문으로
 *      들어온다.
 *   ② 거래량 **0 은 사실**이라 점이 **남는다**(그 분에 거래가 없었다 · 1분봉의 22.6%).
 */

type MinDump = {
  sessionsShipped: number
  order: string
  instruments: {
    id: string
    sessions: { d: string; mins: number; zeroVolMins: number }[]
    intraday: {
      window: number
      sessions: number
      order: string
      tz: string
      times: number[]
      dates: string[]
      bars: (number | null)[][]
      volume: (number | null)[]
    }
  }[]
}

function minDump(): MinDump {
  expect(
    fs.existsSync(DUMP_MIN),
    '덤프가 없다: public/data/scan_intraday.json — dump_scan_intraday.py --write',
  ).toBe(true)
  return JSON.parse(fs.readFileSync(DUMP_MIN, 'utf8')) as MinDump
}

describe('1분봉 자료', () => {
  it('`times` 를 주면 x 가 **epoch 초**다 — 글자 날짜를 안 쓴다', () => {
    expect(toLwc(['2026-11-06 09:01:00'], [[1, 4, 2, 3]], [1762419660])).toEqual([
      { time: 1762419660, open: 1, high: 4, low: 2, close: 3 },
    ])
  })

  it('거래량 막대가 **봉과 같은 걸러내기**를 쓴다 — 자리가 밀리지 않는다', () => {
    const dates = ['2026-11-06 09:01:00', '2026-11-06 09:02:00']
    const times = [100, 160]
    /* 첫 봉이 못 잼이면 **그 분의 거래량도 빠진다.** 안 맞추면 막대가 옆 봉 아래로 밀려
       다른 분의 거래량을 말한다. */
    expect(
      toLwcVolume(
        dates,
        [
          [null, null, null, null],
          [1, 4, 2, 3],
        ],
        [7, 9],
        times,
      ),
    ).toEqual([{ time: 160, value: 9 }])
  })

  it('거래량 **0 은 남고** `null` 만 빠진다 — 둘을 섞지 않는다', () => {
    const dates = ['2026-11-06 09:01:00', '2026-11-06 09:02:00']
    const times = [100, 160]
    const bars = [
      [1, 4, 2, 3],
      [1, 4, 2, 3],
    ]
    expect(toLwcVolume(dates, bars, [0, null], times)).toEqual([{ time: 100, value: 0 }])
  })

  it('장중 눈금 글자도 **로캘에 안 맡긴다**', () => {
    /* 09:01 KST 를 UTC 로 눌러 보낸 초(덤프 `epoch`) — 축에 09:01 로 서야 한다. */
    const sec = Date.UTC(2026, 10, 6, 9, 1) / 1000
    expect(tickTimeText(sec, false)).toBe('09:01')
    expect(tickTimeText(sec, true)).toBe('11-06')
  })

  it('덤프가 보낸 order 가 일봉과 **같은 글자**다 — 부품이 하나다', () => {
    const d = minDump()
    expect(d.order).toBe(OHLC_ORDER)
    for (const inst of d.instruments) {
      expect(inst.intraday.order, `${inst.id} 의 order`).toBe(OHLC_ORDER)
    }
  })

  it('네 줄(times · dates · bars · volume)의 길이가 같고 `window` 가 그 수다', () => {
    for (const inst of minDump().instruments) {
      const b = inst.intraday
      expect(b.bars.length, `${inst.id} 봉 수`).toBe(b.dates.length)
      expect(b.times.length, `${inst.id} 시각 수`).toBe(b.dates.length)
      expect(b.volume.length, `${inst.id} 거래량 수`).toBe(b.dates.length)
      expect(b.window, `${inst.id} window 가 실제 봉 수와 다르다`).toBe(b.dates.length)
      for (const bar of b.bars) expect(bar.length).toBe(4)
    }
  })

  it('세션 수가 **덤프가 센 수**와 같다 — 화면이 손으로 적지 않는다', () => {
    const d = minDump()
    for (const inst of d.instruments) {
      expect(inst.intraday.sessions, `${inst.id} 세션 수`).toBe(inst.sessions.length)
      expect(inst.sessions.length, `${inst.id} 세션 수가 창보다 많다`).toBeLessThanOrEqual(
        d.sessionsShipped,
      )
      /* 세션 줄의 분 수를 더하면 담긴 분이다 — 둘이 갈리면 한쪽이 낡았다. */
      const mins = inst.sessions.reduce((a, s) => a + s.mins, 0)
      expect(mins, `${inst.id} 세션 분 합`).toBe(inst.intraday.window)
    }
  })

  it('시각이 **앞으로만** 간다 — 가로축이 뒤로 가지 않는다', () => {
    for (const inst of minDump().instruments) {
      const t = inst.intraday.times
      for (let i = 1; i < t.length; i += 1) {
        expect(t[i], `${inst.id} ${inst.intraday.dates[i]} 가 앞 분보다 이르다`).toBeGreaterThan(
          t[i - 1] as number,
        )
      }
    }
  })

  it('고 ≥ 저 이고 시·종이 그 안이다 — **예외 없이 모든 분**', () => {
    for (const inst of minDump().instruments) {
      const b = inst.intraday
      for (let i = 0; i < b.bars.length; i += 1) {
        const bar = b.bars[i]
        const at = b.dates[i]
        if (!bar || !at) continue
        const [open, high, low, close] = bar
        if (open == null || high == null || low == null || close == null) continue
        expect(high, `${inst.id} ${at} 고 < 저`).toBeGreaterThanOrEqual(low)
        expect(close, `${inst.id} ${at} 종이 고저 밖`).toBeLessThanOrEqual(high)
        expect(close, `${inst.id} ${at} 종이 고저 밖`).toBeGreaterThanOrEqual(low)
        expect(open, `${inst.id} ${at} 시가 고저 밖`).toBeLessThanOrEqual(high)
        expect(open, `${inst.id} ${at} 시가 고저 밖`).toBeGreaterThanOrEqual(low)
      }
    }
  })

  it('거래 없는 분이 **행으로 와 있다** — 0 이지 결측이 아니다', () => {
    for (const inst of minDump().instruments) {
      const zeros = inst.intraday.volume.filter((v) => v === 0).length
      const counted = inst.sessions.reduce((a, s) => a + s.zeroVolMins, 0)
      expect(zeros, `${inst.id} 거래량 0 인 분`).toBe(counted)
      /* `null` 로 바꿔 보내면 「못 쟀다」가 되고 막대가 사라진다 — 그 둘을 섞지 않는다. */
      expect(
        inst.intraday.volume.filter((v) => v == null).length,
        `${inst.id} 거래량이 null 인 분 — 0 과 섞였다`,
      ).toBe(0)
    }
  })
})
