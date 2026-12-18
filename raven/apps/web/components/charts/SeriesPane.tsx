'use client'

import { useMemo, useState } from 'react'
import { ChartKey } from './ChartKey'
import { TimeSeries, type Series } from './TimeSeries'
import type { Point, RangeKey } from './RangeTabs'
import { seriesPalette } from './theme'
import { useChartTheme } from './useChartTheme'

/* 계열 고르개 + 시계열 — **표가 곧 범례다**(코이핀 실측 틀 ①).
 *
 * 저쪽은 왼쪽 표의 체크박스가 오른쪽 그림에 계열을 올린다. 범례를 캔버스에 그리지 않고
 * **고르는 자리가 곧 범례**라서, 고르는 일과 읽는 일이 한 몸이 된다.
 *
 * ★ 수준이 서로 다른 계열을 한 축에 올리면 작은 쪽이 바닥에 눕는다. 그래서 **고를 수 있는
 *   것은 같은 단위끼리**로 묶어 받는다(부르는 쪽이 묶는다). 섞이면 그 사실을 적고 안 그린다.
 *
 * ── 2026-11-03 레인 H: **둘이던 부품을 하나로 합쳤다** ──────────────────────
 * 같은 물건이 `app/(shell)/fx/_series.tsx` 에도 있었다. 첫 판이 거기 있었고, 같은 고르개가
 * 필요한 화면이 셋 더 생겨(`macro/global`·`fx/basis`·`curve/change`) 부품 자리로 옮기면서
 * **원본을 안 지웠다.** 둘이 갈리기 시작했고(이쪽만 색 막대·`step`·`initialRange` 가 생겼다)
 * `fx/fx` 는 낡은 쪽을 쓰고 있었다 — 같은 화면 묶음인데 그림이 서로 달랐다.
 * ⇒ 이쪽 한 벌만 남기고 저쪽을 지웠다. 부르는 쪽은 import 한 줄만 바뀐다.
 */

export type SeriesRow = {
  id: string
  label: string
  unit?: string | null
  digits?: number | null
  series?: readonly Point[] | null
  /** 계단선으로 그릴 계열(정책금리처럼 «바뀐 날에만» 점이 있는 것). */
  step?: boolean
}

export function SeriesPane({
  rows,
  initial,
  height = 240,
  initialRange,
  /** 그릴 수 있는 계열이 하나도 없을 때 화면이 할 말. **명사로 끝낸다.** */
  emptyNote = '이력 없음',
  attribution,
}: {
  rows: readonly SeriesRow[]
  /** 처음 켜 둘 계열 id. 비우면 앞 둘. */
  initial?: readonly string[]
  height?: number
  initialRange?: RangeKey
  emptyNote?: string
  /**
   * ⛔ **죽은 꼭지다.** 고지 줄(`ChartAttribution`)이 `lightweight-charts` 의 것이었고
   * 그 라이브러리를 뗐다. [OWNER 2026-11-03] 「계보는 코이핀처럼」 — 저쪽은 화면에 안 둔다.
   * 받기만 하고 아무것도 안 한다. 부르는 쪽 넷이 다른 레인 소유라 인자를 못 지운다.
   */
  attribution?: boolean
}) {
  // 「점이 둘 있다」가 아니라 **「값이 든 점이 둘 있다」**가 그릴 수 있다는 뜻이다.
  const usable = useMemo(
    () => rows.filter((r) => (r.series ?? []).filter((p) => p.v != null).length >= 2),
    [rows],
  )
  const [on, setOn] = useState<string[]>(() => {
    const want = initial?.filter((id) => usable.some((r) => r.id === id)) ?? []
    return want.length > 0 ? want : usable.slice(0, 2).map((r) => r.id)
  })

  const t = useChartTheme()
  const picked = usable.filter((r) => on.includes(r.id))
  const palette = t ? seriesPalette(t, picked.length) : []
  const units = [...new Set(picked.map((r) => r.unit ?? '').filter(Boolean))]
  const mixed = units.length > 1

  const series: Series[] = picked.map((r, i) => ({
    id: r.id,
    label: r.label,
    points: r.series ?? [],
    focus: i === 0,
    step: r.step,
  }))

  const toggle = (id: string) =>
    setOn((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  if (usable.length === 0) {
    return <p className="text-body text-[var(--color-fg-secondary)]">{emptyNote}</p>
  }

  /* ★ 칩의 색은 **캔버스와 같은 배정**이어야 한다 — 다른 자로 고르면 범례가 거짓이 된다.
     켠 계열만 색을 받는다(끈 것은 선이 없으므로 색도 없다).
     ★ 칩을 **여기서 그리지 않는다.** 같은 모양을 `ChartKey` 가 이미 그리고 있었고(그림 넷이
       쓴다), 둘로 두면 한쪽만 고치는 날이 온다 — 이 리포가 그 함정에 여섯 번 빠졌다.
       열쇠는 **id** 다(라벨은 겹칠 수 있다). */
  const chips = (
    <ChartKey
      items={usable.map((r) => {
        const at = picked.findIndex((x) => x.id === r.id)
        return {
          id: r.id,
          name: r.label,
          color: at >= 0 && t ? ((palette[at] as string) ?? 'transparent') : 'transparent',
        }
      })}
      hidden={new Set(usable.filter((r) => !on.includes(r.id)).map((r) => r.id))}
      onToggle={toggle}
      /* 여기 칩은 범례가 아니라 **고르개**다 — `fx/fx` 는 통화 스물다섯이 걸린다.
         한 줄로 두면 열다섯이 스크롤 뒤로 숨어 「고를 수 있다」가 안 보인다. */
      wrap
    />
  )

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {picked.length === 0 ? (
        <>
          {chips}
          <p className="text-body text-[var(--color-fg-secondary)]">계열 미선택</p>
        </>
      ) : mixed ? (
        <>
          {chips}
          {/* 말투 건조하게 — 까닭은 한 줄, 마침표 하나. */}
          <p className="text-body text-[var(--color-fg-secondary)]">
            단위 혼재 ({units.join(' · ')}) — 한 축에 올리면 작은 쪽이 바닥에 눕습니다.
          </p>
        </>
      ) : (
        /* 칩을 `legend` 로 넘긴다 ⇒ **기간 탭 → 칩 → 그림** 순이 된다(저쪽 실측 순서). */
        <TimeSeries
          series={series}
          height={height}
          unit={units[0]}
          {...(picked[0]?.digits != null ? { digits: picked[0].digits } : {})}
          legend={chips}
          {...(initialRange ? { initial: initialRange } : {})}
        />
      )}
    </div>
  )
}
