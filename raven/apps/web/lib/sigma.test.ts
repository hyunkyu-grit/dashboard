import { describe, expect, it } from 'vitest'
import FIX from '@/lib/__fixtures__/bss3y-sigma.json'
import {
  mrRowToSampleSigma,
  sampleSigmaZScale,
  sigmaGapPct,
  toSampleSigma,
  type MrRow,
} from '@/lib/scan'

/* σ 규약 회귀 — **2026-09-02 BSS-3Y 사건을 실측 계열로 다시 밟는다** (DEFS-LOCK D2).
 *
 * ── 그 사건이 무엇이었나 ──────────────────────────────────────────────────────
 * `v2:backend/app/mr.py:398-406` 이 적어 둔 것: 보드가 ddof=1(표본), 전략 엔진
 * (`mrbacktest.rolling_series`)이 모집단 σ 라 **같은 계열·같은 창·같은 날**의 z 가
 * `√((w−1)/w)` 배 갈렸고, 「BSS-3Y 봉 중 진입 문턱 반대편에 선 봉」이 있었다.
 * 그때 보드를 엔진 쪽(모집단)으로 맞췄고, 그 결과 **RV 쪽 z(표본 σ)와 갈렸다** —
 * 그 갈림이 `EXPLORE_SPEC.md` Step 3 §B 가 센 결함이다.
 *
 * ── 이 시험이 지키는 것 ───────────────────────────────────────────────────────
 *   ① 고정본의 엔진 z 가 **정말 모집단 σ** 다 (우리가 식을 바로 읽었나)
 *   ② 옮기기 전에는 **문턱 반대편에 서는 봉이 실제로 있다** (사건의 재현)
 *   ③ 옮긴 뒤에는 보드 z 와 RV 규약 z 가 **전 봉에서 같은 쪽**이다 (D2 가 요구한 단언)
 *   ④ 환산이 닫힌 식이다 — 원 계열을 다시 읽지 않고 `(z, ma, upper, w)` 만으로 같은 수가 난다
 *
 * ⚠ **고정본은 1,683봉이다.** `mr.py:401` 의 글은 「2,958봉」이라 적는데 그것은
 *   2026-09-02 의 길이다 — 2026-09-22 에 국고 다리가 민평으로 바뀌면서
 *   (`mrseries.py::_merge_govt:194-254`) BSS-3Y 가 **2020-01-02 부터**가 됐다.
 *   그래서 「2,958봉 전부」를 그대로는 못 밟는다. 사건의 **꼴**을 지금 길이의 실측
 *   계열에서 밟고, 어긋난 수는 `DEFS_LOCK_REPORT.md` §Drift 에 적었다.
 */

type Row = { t: string; v: number; z: number | null }
const ROWS = FIX.rows as Row[]
const W = FIX.lookback as number
const K = FIX.entryZ as number

/** 창 안 모집단 σ 로 잰 z — 엔진 규약(`mr.py::_bands:421-424`)을 그대로 적은 것. */
function zPop(vals: number[], i: number, w: number): number | null {
  if (i < w - 1) return null
  const win = vals.slice(i - w + 1, i + 1)
  const m = win.reduce((a, b) => a + b, 0) / w
  const varP = win.reduce((a, b) => a + (b - m) ** 2, 0) / w
  const sd = Math.sqrt(varP)
  return sd > 0 ? (vals[i] as number - m) / sd : null
}

/** 같은 창을 **표본 σ(ddof=1)** 로 — RV 규약(`rv.py::z_score:735-742`). */
function zSample(vals: number[], i: number, w: number): number | null {
  if (i < w - 1) return null
  const win = vals.slice(i - w + 1, i + 1)
  const m = win.reduce((a, b) => a + b, 0) / w
  const varS = win.reduce((a, b) => a + (b - m) ** 2, 0) / (w - 1)
  const sd = Math.sqrt(varS)
  return sd > 0 ? (vals[i] as number - m) / sd : null
}

const VALS = ROWS.map((r) => r.v)

describe('σ 규약 — BSS-3Y 실측 계열 (DEFS-LOCK D2)', () => {
  it('고정본이 실측이고 비어 있지 않다', () => {
    expect(FIX.id).toBe('BSS-3Y')
    expect(ROWS.length).toBe(FIX.bars)
    expect(ROWS.length).toBeGreaterThan(1_500)
    expect(W).toBe(60)
    expect(K).toBe(2)
  })

  it('① 엔진 z 는 **모집단 σ** 다 — 우리가 적은 식과 전 봉이 맞는다', () => {
    let checked = 0
    for (let i = 0; i < ROWS.length; i++) {
      const got = ROWS[i]?.z
      if (got == null) continue
      const mine = zPop(VALS, i, W)
      expect(mine).not.toBeNull()
      /* 고정본이 4자리로 접혀 있다 — 그 자리수만큼만 견준다. */
      expect(mine as number).toBeCloseTo(got, 3)
      checked += 1
    }
    expect(checked).toBeGreaterThan(1_500)
  })

  it('① 표본 σ 로 재면 **다른 수**다 — 배수가 정확히 √(w/(w−1))', () => {
    const c = sampleSigmaZScale(W) as number
    let seen = 0
    for (let i = W; i < ROWS.length; i++) {
      const p = zPop(VALS, i, W)
      const s = zSample(VALS, i, W)
      if (p == null || s == null || p === 0) continue
      /* z_표본 = z_모집단 × c — 닫힌 식이다. */
      expect(s).toBeCloseTo(p * c, 10)
      seen += 1
    }
    expect(seen).toBeGreaterThan(1_500)
    expect(c).toBeLessThan(1)
  })

  it('② 옮기기 전 — 두 규약이 **문턱 반대편에 서는 봉이 실제로 있다** (사건 재현)', () => {
    let straddle = 0
    for (let i = W; i < ROWS.length; i++) {
      const p = zPop(VALS, i, W)
      const s = zSample(VALS, i, W)
      if (p == null || s == null) continue
      const outPop = Math.abs(p) >= K
      const outSample = Math.abs(s) >= K
      if (outPop !== outSample) straddle += 1
    }
    /* 이 수가 0 이면 사건을 못 밟은 것이다 — 시험이 아무것도 안 지킨다. */
    expect(straddle).toBeGreaterThan(0)
  })

  it('③ 옮긴 뒤 — 보드 z 와 RV 규약 z 가 **전 봉에서 같은 쪽**이다', () => {
    let compared = 0
    let disagree = 0
    for (let i = W; i < ROWS.length; i++) {
      const p = zPop(VALS, i, W)
      const rv = zSample(VALS, i, W)
      if (p == null || rv == null) continue
      /* 화면이 하는 그 환산 — 보드 행 하나를 통과시킨다. */
      const moved = toSampleSigma(
        { z: p, pctB: null, width: null, ma: null, upper: null, lower: null },
        W,
      )
      expect(moved.converted).toBe(true)
      expect(moved.z as number).toBeCloseTo(rv, 10)
      if (Math.abs(moved.z as number) >= K !== (Math.abs(rv) >= K)) disagree += 1
      compared += 1
    }
    expect(compared).toBeGreaterThan(1_500)
    expect(disagree).toBe(0)
  })

  it('③ 같은 단언을 **행 환산기**(`mrRowToSampleSigma`)로도 — 화면이 쓰는 그 길', () => {
    const c = sampleSigmaZScale(W) as number
    let n = 0
    for (let i = W; i < ROWS.length; i++) {
      const p = zPop(VALS, i, W)
      const rv = zSample(VALS, i, W)
      if (p == null || rv == null) continue
      const row = { id: 'BSS-3Y', z: p, pctB: 50 + (50 * p) / K, width: 4, ma: 0, upper: 2, lower: -2 } as unknown as MrRow
      const out = mrRowToSampleSigma(row, W)
      expect(out.z as number).toBeCloseTo(rv, 10)
      /* %B 도 같은 배수로 움직인다 — %B = 50 + 50·z/k 라 k 가 약분된다. */
      expect(out.pctB as number).toBeCloseTo(50 + (50 * rv) / K, 9)
      /* 밴드 반폭은 **1/c 배**로 넓어진다(같은 편차합을 더 작은 수로 나누므로). */
      expect(out.upper as number).toBeCloseTo(2 / c, 10)
      expect(out.lower as number).toBeCloseTo(-2 / c, 10)
      /* 폭도 같은 배수. */
      expect(out.width as number).toBeCloseTo(4 / c, 10)
      /* 치는 문턱·상태는 **안 건드린다** — 들어온 그대로 나간다. */
      expect(out.triggers).toBe(row.triggers)
      expect(out.state).toBe(row.state)
      n += 1
      if (n > 50) break
    }
    expect(n).toBeGreaterThan(50)
  })

  it('④ 남는 틈을 수로 적는다 — `|z| ≥ k` 와 「밴드 밖」이 갈릴 수 있는 띠', () => {
    /* 창이 짧을수록 넓다. 화면의 `상태` 열 tooltip 이 이 수를 적는다. */
    expect(sigmaGapPct(20) as number).toBeCloseTo(2.5978, 3)
    expect(sigmaGapPct(60) as number).toBeCloseTo(0.8439, 3)
    expect(sigmaGapPct(120) as number).toBeCloseTo(0.4193, 3)
    expect(sigmaGapPct(252) as number).toBeCloseTo(0.199, 3)
    /* 창이 서지 않으면 **지어내지 않는다**. */
    expect(sampleSigmaZScale(1)).toBeNull()
    expect(sigmaGapPct(1)).toBeNull()
  })

  it('못 잰 칸은 **0 으로 메우지 않는다**', () => {
    const out = toSampleSigma(
      { z: null, pctB: null, width: null, ma: null, upper: null, lower: null },
      W,
    )
    expect(out.z).toBeNull()
    expect(out.pctB).toBeNull()
    expect(out.width).toBeNull()
    expect(out.converted).toBe(true)
  })
})
