import { describe, expect, it } from 'vitest'
import { mrLevelSeries, rollingZ } from './mrz'

const swap = {
  tenors: ['2Y', '3Y', '5Y'],
  dates: ['d1', 'd2', 'd3'],
  levels: [
    [3.0, 3.1, 3.2],
    [3.2, 3.2, 3.5],
    [3.5, 3.6, 3.7],
  ],
}

describe('mrz — MR 줄을 IRS 수준으로 다시 짓는다', () => {
  it('IRC = 긴 − 짧은 (bp)', () => {
    expect(mrLevelSeries(swap, 'IRC-2Y-3Y')).toEqual([20, 10, 30].map((x) => expect.closeTo(x, 6)))
  })
  it('IRF = 2×가운데 − 양끝 (bp)', () => {
    const v = mrLevelSeries(swap, 'IRF-2Y-3Y-5Y') as number[]
    expect(v[0]).toBeCloseTo((2 * 3.2 - 3.0 - 3.5) * 100, 6)
  })
  it('BSS·FUT 는 이 파일에 없다 — null', () => {
    expect(mrLevelSeries(swap, 'BSS-3Y')).toBeNull()
    expect(mrLevelSeries(swap, 'FUT-KTB3')).toBeNull()
  })
  it('롤링 z — 창이 차기 전은 null, 그 뒤는 (v−평균)/표본σ', () => {
    const z = rollingZ([1, 2, 3, 4], 3)
    expect(z[0]).toBeNull()
    expect(z[1]).toBeNull()
    expect(z[2]).toBeCloseTo(1, 6) // (3−2)/1
  })
})

import { halfLifeRolling, histSeries } from './mrz'
describe('mrz — BSS/FSW 이력 · 반감기', () => {
  it('BSS-3Y 는 bsw-3Y-KTB 칸', () => {
    const hist = { dates: ['a'], cells: [{ id: 'bsw-3Y-KTB', values: [1] }] }
    expect(histSeries(hist, 'BSS-3Y')).toEqual([1])
    expect(histSeries(hist, 'IRC-2Y-3Y')).toBeNull()
  })
  it('AR(1) φ=0.5 면 반감기 1일', () => {
    const v: number[] = [8]
    for (let i = 0; i < 40; i++) v.push((v[i] as number) * 0.5)
    const hl = halfLifeRolling(v, 20)
    expect(hl[hl.length - 1]).toBeCloseTo(1, 3)
  })
})
