/* MR z 이력 — 목업 14 「3Y10Y · 잔차 z와 밴드」.
 *
 * MR 보드의 줄(`IRC-2Y-3Y`·`IRF-2Y-5Y-10Y`)을 IRS 수준 이력(`risk.json::swap`)으로 다시 지어
 * 롤링 z 를 센다. z = (v − MA_w) / σ_w (표본 σ · DEFS-LOCK D2). BSS·FSW·FUT 줄은 국고·선물
 * 이력이 이 파일에 없어 `null` — 지어내지 않는다. */

import { stdev } from './risk'

export type MrZSeries = { id: string; label: string; dates: string[]; z: (number | null)[]; v: (number | null)[]; halfLife: (number | null)[] }

type Swap = { tenors: string[]; dates: string[]; levels: (number | null)[][] }
/** `curve_hist.matrix` — 본드스왑(`bsw-3Y-KTB`)·퓨처스왑(`fsw-10Y-KTB`) 칸이 BSS·FSW 줄의 이력이다. */
export type Hist = { dates: string[]; cells: { id: string; values?: (number | null)[] }[] }

export function histSeries(hist: Hist, id: string): (number | null)[] | null {
  const parts = id.split('-')
  const key = parts[0] === 'BSS' ? `bsw-${parts[1]}-KTB` : parts[0] === 'FSW' ? `fsw-${parts[1]}-KTB` : null
  if (!key) return null
  return hist.cells.find((c) => c.id === key)?.values ?? null
}

/** 반감기(영업일) — 창 안 AR(1) 기울기 φ 로 −ln2 / ln φ. φ 가 (0,1) 밖이면 `null`(평균회귀가 아니다). */
export function halfLifeRolling(v: (number | null)[], w = 250): (number | null)[] {
  const out: (number | null)[] = []
  for (let i = 0; i < v.length; i++) {
    if (i < w) {
      out.push(null)
      continue
    }
    const xs: number[] = []
    const ys: number[] = []
    for (let j = i - w + 1; j <= i; j++) {
      const a = v[j - 1]
      const b = v[j]
      if (a != null && b != null) {
        xs.push(a)
        ys.push(b)
      }
    }
    if (xs.length < w * 0.8) {
      out.push(null)
      continue
    }
    const mx = xs.reduce((p, c) => p + c, 0) / xs.length
    const my = ys.reduce((p, c) => p + c, 0) / ys.length
    let sxx = 0
    let sxy = 0
    for (let k = 0; k < xs.length; k++) {
      sxx += ((xs[k] as number) - mx) ** 2
      sxy += ((xs[k] as number) - mx) * ((ys[k] as number) - my)
    }
    const phi = sxx === 0 ? null : sxy / sxx
    out.push(phi == null || phi <= 0 || phi >= 1 ? null : -Math.log(2) / Math.log(phi))
  }
  return out
}

/** `IRC-a-b` → L(b)−L(a) · `IRF-a-b-c` → 2L(b)−L(a)−L(c) (bp). 그 밖은 `null`. */
export function mrLevelSeries(swap: Swap, id: string): (number | null)[] | null {
  const parts = id.split('-')
  const kind = parts[0]
  const at = (tn: string | undefined) => {
    const i = tn ? swap.tenors.indexOf(tn) : -1
    return i >= 0 ? (swap.levels[i] ?? null) : null
  }
  if (kind === 'IRC' && parts.length === 3) {
    const a = at(parts[1])
    const b = at(parts[2])
    if (!a || !b) return null
    return swap.dates.map((_, i) => (a[i] == null || b[i] == null ? null : ((b[i] as number) - (a[i] as number)) * 100))
  }
  if (kind === 'IRF' && parts.length === 4) {
    const a = at(parts[1])
    const b = at(parts[2])
    const c = at(parts[3])
    if (!a || !b || !c) return null
    return swap.dates.map((_, i) =>
      a[i] == null || b[i] == null || c[i] == null ? null : (2 * (b[i] as number) - (a[i] as number) - (c[i] as number)) * 100,
    )
  }
  return null
}

/** 롤링 z — 창 `w` 가 다 차기 전은 `null`. */
export function rollingZ(v: (number | null)[], w: number): (number | null)[] {
  const out: (number | null)[] = []
  for (let i = 0; i < v.length; i++) {
    const win = v.slice(Math.max(0, i - w + 1), i + 1).filter((x): x is number => x != null)
    const x = v[i]
    if (x == null || win.length < w) {
      out.push(null)
      continue
    }
    const mean = win.reduce((a, b) => a + b, 0) / win.length
    const sd = stdev(win)
    out.push(sd == null || sd === 0 ? null : (x - mean) / sd)
  }
  return out
}

export function mrZSeries(
  swap: Swap,
  rows: readonly { id: string; label: string }[],
  window: number,
  hist: Hist | null = null,
  keep = 750,
): MrZSeries[] {
  const out: MrZSeries[] = []
  for (const r of rows) {
    let dates = swap.dates
    let v = mrLevelSeries(swap, r.id)
    if (!v && hist) {
      v = histSeries(hist, r.id)
      dates = hist.dates
    }
    if (!v) continue
    const z = rollingZ(v, window)
    const hl = halfLifeRolling(v)
    const from = Math.max(0, dates.length - keep)
    out.push({ id: r.id, label: r.label, dates: dates.slice(from), z: z.slice(from), v: v.slice(from), halfLife: hl.slice(from) })
  }
  return out
}
