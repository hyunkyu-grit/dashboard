import { describe, expect, it } from 'vitest'
import { rvExtras, sectorSpreadSeries } from './rvextra'

const hist = {
  dates: ['a', 'b', 'c'],
  cells: [
    { id: 'bsw-3Y-KTB', values: [10, 11, 12] },
    { id: 'bsw-3Y-SPB', values: [-20, -21, -23] },
  ],
}

describe('rvextra — 섹터 스프레드를 본드스왑 칸으로 다시 짓는다', () => {
  it('섹터 − 기준 = bsw_기준 − bsw_섹터', () => {
    expect(sectorSpreadSeries(hist, 'SPB', 'KTB', '3Y')).toEqual([30, 32, 35])
  })
  it('칸이 없는 테너는 null — 지어내지 않는다', () => {
    expect(sectorSpreadSeries(hist, 'SPB', 'KTB', '2.5Y')).toBeNull()
    const m = rvExtras([{ seriesId: 'x', sector: 'SPB', base: 'KTB', tenor: '2.5Y', bufferBp: 10 }], hist)
    expect(m.get('x')?.beOverSigma).toBeNull()
  })
})
