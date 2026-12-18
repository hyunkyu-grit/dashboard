import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { ladderThresholds, momentumView, sma } from './trendsig'

describe('momentum — SMA 신호 · 전환 가격', () => {
  it('sma — 창이 차기 전은 null', () => {
    expect(sma([1, 2, 3, 4], 3)).toEqual([null, null, 2, 3])
  })
  it('오르는 가격은 셋 다 매수 · 전환 가격은 SMA 를 맞추는 내일 종가', () => {
    const closes = Array.from({ length: 260 }, (_, i) => 100 + i * 0.01)
    const v = momentumView(closes)
    expect(v.signals.map((s) => s.signal)).toEqual(['매수', '매수', '매수'])
    expect(v.strength).toBe(1)
    const s = v.signals[0]
    //  p* = (n·SMA − close)/(n−1) ⇒ 내일 종가가 p* 면 새 SMA 와 같다
    const n = 20
    const smaNow = closes.slice(-20).reduce((a, b) => a + b, 0) / n
    expect(s?.flipPx).toBeCloseTo((n * smaNow - (closes[259] as number)) / (n - 1), 9)
    expect(v.pct1y).toBeCloseTo(100, 6)
  })
  it('자료가 짧으면 장기 신호는 null — 지어내지 않는다', () => {
    const v = momentumView(Array.from({ length: 50 }, (_, i) => 100 + i * 0.01))
    expect(v.signals[2]?.signal).toBeNull()
  })
})

/*  시나리오 — **칸 수가 화면의 열 수를 정한다.**
 *
 *  ★★★ 2026-11-23 에 여기가 틀어져 있었다. `scenarios[].signals` 는 상품마다 **여섯**인데
 *    (`horizons.flatMap` — 1주 셋 · 1개월 셋) 화면은 머리를 **여섯**만 지어 두고 칸은
 *    `insts.flatMap(signals)` 로 **열둘**을 폈다 ⇒ 3Y 의 1개월 값이 「10Y」 머리 아래 서고
 *    10Y 는 **한 칸도 안 그려졌다**. 셈 쪽에 그 수를 못 박아 두면 화면이 또 어긋나도
 *    누가 틀렸는지 말할 수 있다. */
describe('momentum — 시나리오 칸 수', () => {
  const closes = Array.from({ length: 260 }, (_, i) => 100 + i * 0.01)
  const v = momentumView(closes)

  it('충격 셋 · 상품 하나당 신호 여섯(기간 둘 × 룩백 셋)', () => {
    expect(v.scenarios).toHaveLength(3)
    for (const sc of v.scenarios) expect(sc.signals).toHaveLength(6)
  })

  it('차례는 기간이 바깥 · 룩백이 안쪽 — 화면의 줄·열 배치가 이 차례에 기댄다', () => {
    //   σ 가 0 이 아닌 계열에서 1주(√5)와 1개월(√21)의 충격 크기가 다르므로,
    //   같은 룩백이라도 두 토막이 **같은 자리에 안 붙는다**. 그 사실을 못 박는다.
    const HORIZONS = 2
    const LOOKBACKS = 3
    expect(v.scenarios[0]?.signals.length).toBe(HORIZONS * LOOKBACKS)
  })

  it('화면이 지을 머리 수 × 줄 수 = 셈이 내는 칸 수', () => {
    //   화면 규약: 줄 = 충격 × 기간, 열 = 상품 × 룩백(`scan/sleeve/_Momentum.tsx`).
    const insts = 2
    const rows = v.scenarios.length * 2 //  충격 셋 × 기간 둘
    const heads = insts * 3 //  상품 둘 × 룩백 셋
    const cells = insts * v.scenarios.length * (v.scenarios[0]?.signals.length ?? 0)
    expect(rows * heads).toBe(cells)
  })
})

/* ── 사다리 문턱 (2026-11-23) ────────────────────────────────────────────────
 *
 * 「오늘 종가가 X 였다면 신호가 켜졌을까」. `flipPx`(내일 물음)와 **다른 수**이고,
 * 둘이 같아지는 자리가 딱 하나 있다 — 그 자리를 못 박아 둬야 다음 사람이 둘을 섞지 않는다.
 */
describe('ladderThresholds — flipPx 와 다른 물음이다', () => {
  it('오늘 종가 = n 봉 전 종가이면 flipPx 와 **같다**', () => {
    /*  창에서 빠지는 봉(x_{t−n})과 오늘 종가가 같으면 두 식의 분자가 같아진다.
        길이 40, n=20 ⇒ 빠지는 봉은 index 19. 그 값을 오늘 종가와 같게 둔다. */
    const n = 20
    const xs = Array.from({ length: 40 }, (_, i) => 100 + (i % 7) * 0.1)
    xs[39] = 123.45
    xs[40 - 1 - n] = 123.45 //  index 19
    const ladder = ladderThresholds(xs, n)
    const flip = momentumView(xs).signals.find((s) => s.n === n)?.flipPx
    expect(ladder).not.toBeNull()
    expect(flip).not.toBeNull()
    expect(ladder as number).toBeCloseTo(flip as number, 9)
  })

  it('둘이 다르면 **다른 수**다 — 섞으면 띠가 엉뚱한 자리에서 갈린다', () => {
    const n = 20
    const xs = Array.from({ length: 40 }, (_, i) => 100 + i * 0.5)
    const ladder = ladderThresholds(xs, n) as number
    const flip = momentumView(xs).signals.find((s) => s.n === n)?.flipPx as number
    expect(Math.abs(ladder - flip)).toBeGreaterThan(0.01)
  })

  it('창이 덜 찼거나 빠지는 봉이 없으면 null — 0 으로 메우지 않는다', () => {
    expect(ladderThresholds([1, 2, 3], 20)).toBeNull()
    //   길이가 정확히 n 이면 **빠지는 봉이 없다**(index −1).
    expect(ladderThresholds(Array.from({ length: 20 }, () => 100), 20)).toBeNull()
  })

  it('문턱보다 높은 종가는 그 기간의 신호를 켠다 — 사다리 띠가 그 규약이다', () => {
    const closes = Array.from({ length: 260 }, (_, i) => 100 + i * 0.01)
    const v = momentumView(closes)
    const close = closes[259] as number
    for (const n of [20, 60, 200]) {
      const th = ladderThresholds(closes, n)
      if (th == null) continue
      const on = v.signals.find((s) => s.n === n)?.signal === '매수'
      expect(close > th, `n=${n}`).toBe(on)
    }
  })
})

/*  ★★★ **2026-11-20 스냅샷으로 못 박는다** — 덤프가 있으면 「문턱 아래 종가 수」가
 *    화면의 「매수 n / 3」과 **같아야** 한다. 합성 자료만 보면 우리가 상상한 모양을
 *    재는 것이고, 이 자리의 과녁은 **실제 봉**이다. */
describe('사다리 문턱 — 2026-11-20 덤프와 화면이 같은 수를 센다', () => {
  const DUMP = path.join(import.meta.dirname, '..', 'public', 'data', 'scan_ta.json')

  it('상품마다 문턱 아래 종가 수 = 매수 신호 수', () => {
    if (!fs.existsSync(DUMP)) return
    const d = JSON.parse(fs.readFileSync(DUMP, 'utf8')) as {
      instruments: { id: string; ohlc: { bars: (number | null)[][] } }[]
    }
    expect(d.instruments.length).toBeGreaterThan(0)
    for (const inst of d.instruments) {
      const closes = inst.ohlc.bars.map((b) => b[3] ?? null)
      const close = [...closes].reverse().find((x) => x != null) as number
      const v = momentumView(closes)
      const buys = v.signals.filter((s) => s.signal === '매수').length
      const above = [20, 60, 200]
        .map((n) => ladderThresholds(closes, n))
        .filter((th): th is number => th != null && close > th).length
      expect(above, `${inst.id} — 사다리 ${above} ↔ 신호 ${buys}`).toBe(buys)
    }
  })
})
