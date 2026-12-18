/* RV 덧셈 — 목업 13 「손익분기/σ · 52주 범위」.
 *
 * API(`/api/rv/analysis`)는 σ 도 52주 최소·최대도 안 준다(`spreadVolPct` 는 백분위다 — 이름만
 * 보고 나누면 틀린다). 섹터 스프레드의 일별 이력은 `curve_hist.matrix` 의 본드스왑 칸으로
 * 다시 지을 수 있다: 섹터 − 기준 = (IRS − 기준) − (IRS − 섹터) = bsw_기준 − bsw_섹터.
 * 테너는 본드스왑 칸이 있는 것만(6M·9M·1Y·2Y·3Y·5Y·10Y) — 1.5Y·2.5Y 는 `null`.
 *
 *   손익분기/σ = 버티는 폭(bp) ÷ σ(3개월 스프레드 변화, 트레일링 250일, bp)
 *   52주 범위 = 최근 250일의 최소·최대·평균·오늘 */

import { stdev } from './risk'

export type RvExtra = {
  seriesId: string
  sigma3mBp: number | null
  beOverSigma: number | null
  range: { min: number; max: number; avg: number; now: number } | null
}

type Hist = { dates: string[]; cells: { id: string; values?: (number | null)[] }[] }
const H3M = 63
const WIN = 250

export function sectorSpreadSeries(hist: Hist, sector: string, base: string, tenor: string): (number | null)[] | null {
  const a = hist.cells.find((c) => c.id === `bsw-${tenor}-${base}`)?.values
  const b = hist.cells.find((c) => c.id === `bsw-${tenor}-${sector}`)?.values
  if (!a || !b) return null
  return a.map((x, i) => (x == null || b[i] == null ? null : x - (b[i] as number)))
}

export function rvExtras(
  items: readonly { seriesId: string; sector: string; base: string; tenor: string; bufferBp: number | null }[],
  hist: Hist | null,
): Map<string, RvExtra> {
  const out = new Map<string, RvExtra>()
  for (const it of items) {
    const s = hist ? sectorSpreadSeries(hist, it.sector, it.base, it.tenor) : null
    if (!s) {
      out.set(it.seriesId, { seriesId: it.seriesId, sigma3mBp: null, beOverSigma: null, range: null })
      continue
    }
    const tail = s.slice(-WIN)
    const live = tail.filter((x): x is number => x != null)
    const chg: number[] = []
    for (let i = H3M; i < tail.length; i++) {
      const a = tail[i - H3M]
      const b = tail[i]
      if (a != null && b != null) chg.push(b - a)
    }
    const sigma = chg.length >= 20 ? stdev(chg) : null
    const now = live.length ? (live[live.length - 1] as number) : null
    out.set(it.seriesId, {
      seriesId: it.seriesId,
      sigma3mBp: sigma,
      beOverSigma: sigma != null && sigma > 0 && it.bufferBp != null ? it.bufferBp / sigma : null,
      range:
        live.length >= 20 && now != null
          ? { min: Math.min(...live), max: Math.max(...live), avg: live.reduce((p, c) => p + c, 0) / live.length, now }
          : null,
    })
  }
  return out
}
