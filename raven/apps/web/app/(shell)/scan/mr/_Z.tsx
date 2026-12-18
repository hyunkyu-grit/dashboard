'use client'

import { useState } from 'react'
import { TimeSeries } from '@/components/charts/TimeSeries'
import { PeriodToggle } from '@/components/curve/controls'
import type { MrZSeries } from '@/lib/data'

/* 목업 14 — 오른쪽 「잔차 z 와 밴드」. 보드 줄 하나를 골라 z 이력에 ±k 선을 긋는다.
 * 셈은 `lib/mrz.ts`(IRS 수준 이력으로 줄을 다시 짓고 롤링 z). BSS·FSW·FUT 는 이력이 없어 목록에 없다. */
export function MrZ({ series, k }: { series: readonly MrZSeries[]; k: number }) {
  const [id, setId] = useState<string>(series[0]?.id ?? '')
  const cur = series.find((s) => s.id === id) ?? series[0]
  if (!cur) return null
  const band = (v: number) => cur.dates.map((d) => ({ t: d, v }))
  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div className="flex shrink-0 flex-wrap">
        <PeriodToggle
          label="줄"
          options={series.slice(0, 8).map((s) => ({ id: s.id, label: s.label }))}
          value={cur.id}
          onChange={setId}
        />
      </div>
      <div className="min-h-0 flex-[2]">
        <TimeSeries
          series={[
            { id: 'z', label: `${cur.label} z (σ)`, points: cur.dates.map((d, i) => ({ t: d, v: cur.z[i] ?? null })), focus: true },
            { id: 'up', label: `+${k}σ 진입 (σ)`, points: band(k) },
            { id: 'dn', label: `−${k}σ 진입 (σ)`, points: band(-k) },
          ]}
          unit="σ"
          digits={2}
          height="fill"
          ranges={['1Y', '3Y']}
          initial="1Y"
        />
      </div>
      {/* 목업 14 — 반감기 롤링 1Y(영업일). 평균회귀가 아닌 창은 빈다. */}
      <div className="min-h-0 flex-1">
        <TimeSeries
          series={[{ id: 'hl', label: `${cur.label} 반감기 (일)`, points: cur.dates.map((d, i) => ({ t: d, v: cur.halfLife[i] ?? null })), focus: true }]}
          unit="일"
          digits={0}
          height="fill"
          ranges={['1Y', '3Y']}
          initial="1Y"
        />
      </div>
    </div>
  )
}
