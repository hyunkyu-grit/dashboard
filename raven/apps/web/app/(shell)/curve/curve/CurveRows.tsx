'use client'

import { useMemo, useState } from 'react'
import { seriesPalette } from '@/components/charts/theme'
import { useChartTheme } from '@/components/charts/useChartTheme'
import { Panel } from '@/components/Panel'
import { type CurveHist, curveAt, nearestBefore } from '@/lib/curve'
import { rate } from '@/lib/format'
import { CurveChart, type CurveSeries } from '@/components/charts/CurveChart'

/* 커브 겹치기 — **한 줄이 한 커브**다. 코이핀 `CURV`(`스크린샷 2026-11-04 082719.png`).
 *
 * ── 저쪽을 옆에 놓고 다른 점을 센다 (2026-11-04) ─────────────────────────────
 * 「참고」가 아니라 **복제**다(`rules/frontend.md` 「코이핀을 복제한다」). 오너가 센 일곱 중
 * 이 화면이 고친 것:
 *   ① 그림이 창의 약 57% — 우리는 35% 였다 ⇒ `FIG_H`.
 *   ② 곡선 **점마다 값** — ⛔ **2026-11-09 에 버렸다.** `lightweight-charts` 로 옮기면서
 *      `priceToCoordinate` 가 모든 값에 0 을 돌려줘 자리를 못 잰다(`CurveFig.tsx` 머리의
 *      실측). 테너마다의 값은 **아래 표**가 적는다 — 수가 사라진 것은 아니다.
 *   ③ x 축 등간격 범주 — ★ **2026-11-09 에 만기축으로 바꿨다.** 등간격은 30Y→50Y 를
 *      2Y→3Y 와 같은 거리로 그려 장기 기울기를 거짓으로 가파르게 만든다(`CurveFig.tsx` 머리).
 *   ④ 오른쪽 끝 **신원 + 날짜 배지** — ◐ LWC 의 `title` 이 문자열 하나라 **한 줄**로 섰다.
 *   ⑤ 표 줄 왼쪽에 **계열색 막대**와 `···` 메뉴 ⇒ 아래 표.
 *   ⑥ 표 맨 아래 `+ Add Country` 줄 ⇒ `+ 커브 추가`(표 안의 줄이지 바깥 단추가 아니다).
 *   ⑦ **큰 수 띠도 설명 문단도 없다** ⇒ `page.tsx` 에서 띠를 걷고 여기서 문단 셋을 걷었다.
 *      걷은 문단이 말하던 사실(휴장일 당김 · 못 세운 줄)은 **패널 머리의 출처 한 줄**로
 *      옮겼다 — 지운 게 아니라 코이핀이 사실을 두는 자리에 둔 것이다.
 *
 * ── 왜 고정 기본값을 안 쓰나 (2026-11-03) ────────────────────────────────────
 * 코이핀 `CURV` 에는 고정 시점이 없다 — 표의 **행마다 날짜 고르개**(`03 Nov, 2026 ▾`)가
 * 붙고 `+ Add Country` 로 줄을 더한다. 저쪽이 푸는 문제는 「어느 넷을 고를까」가 아니라
 * **「고르는 일을 사람에게 준다」**이다. ⇒ 넷은 **기본으로 켜 둔 줄**이지 못이 아니다.
 *
 * ── 날짜는 «있는 날»만 고른다 ────────────────────────────────────────────────
 * 고르개가 `<input type="date">` 가 아니라 **덤프에 든 날짜의 목록**이다. 달력에서 아무 날이나
 * 고르게 하면 휴장일을 골랐을 때 빈 줄이 되고, 그 줄은 「자료가 없다」가 아니라 「0」으로
 * 읽힌다. 목록이면 **고를 수 있는 것이 곧 있는 것**이라 그 함정이 사라진다.
 *
 * ── 색 ───────────────────────────────────────────────────────────────────────
 * 계열색(`seriesPalette`)이지 방향색이 아니다. 곡선은 오른 것도 내린 것도 아니다.
 * 표의 색 막대와 그림의 선은 **같은 자**로 고른다 — 따로 고르면 표가 범례 노릇을 못 한다.
 */

/** 기본 줄 — 되돌릴 수 있다. 「+ 커브 추가」가 더하는 줄의 기본 자리(행 수)도 여기 둔다. */
const ADD_BACK_ROWS = 63 // 약 3개월 전. 더한 줄이 오늘과 겹쳐 안 보이는 것을 막는다

/**
 * 그림 높이. **코이핀 `082719` 를 재서** 나온 수다 — 1919×908 창에서 머리띠 아래 851px 중
 * 그림 패널이 483px(57%), 그중 캔버스가 435px 다. 앞판은 `--chart-h`(176px)라 35% 였고
 * 그게 오너가 센 차이다. 440 은 그 435 를 우리 패널 안쪽 여백에 맞춰 올린 것이다.
 * ⚠ 램프의 수가 아니다 — 세로 눈금 램프는 **행 높이**의 것이고 캔버스 높이는 거기 없다
 *   (`CurveChart` 를 부르는 열두 자리가 이미 120·160·176·220 을 쓴다).
 */
const FIG_H = 440

type Row = {
  /** 줄의 신원. 날짜를 바꿔도 줄은 그대로라 색이 안 튄다. */
  key: string
  /** 사람이 읽는 이름. 기본 줄은 「1주 전」, 더한 줄은 「고른 날」. */
  label: string
  /** 덤프 날짜 배열의 색인. */
  index: number
}

function defaultRows(d: CurveHist): Row[] {
  const dates = d.govt.dates
  return d.govt.overlays.flatMap((o) => {
    const i = dates.indexOf(o.used)
    if (i < 0) return []
    return [{ key: o.id, label: o.label, index: i }]
  })
}

export function CurveRows({ d }: { d: CurveHist }) {
  const dates = d.govt.dates
  const tenors = d.govt.tenors.map((t) => t.id)
  const [rows, setRows] = useState<Row[]>(() => defaultRows(d))
  const [seq, setSeq] = useState(0)
  const [menu, setMenu] = useState<string | null>(null)
  const t = useChartTheme()

  /* 오래된 줄부터 그린다 — 라이브러리가 **나중에 더한 계열을 위에** 그리므로 순서가 곧
     위아래다(ECharts 도 LWC 도 그렇다).
     (실측 2026-11-03: 오늘을 먼저 그렸더니 3bp 차인 1주 전 선이 그 위를 덮었다.) */
  const drawn = useMemo(() => [...rows].sort((a, b) => a.index - b.index), [rows])
  const series = useMemo<CurveSeries[]>(
    () =>
      drawn.map((r) => ({
        name: r.label,
        sub: dates[r.index] ?? '',
        points: curveAt(d, r.index),
      })),
    [drawn, d, dates],
  )

  /* 표의 색 막대는 **그림과 같은 순서**로 매겨야 같은 색이 된다. */
  const drawOrder = useMemo(() => new Map(drawn.map((r, i) => [r.key, i])), [drawn])
  const palette = t ? seriesPalette(t, rows.length) : null
  const colorOf = (key: string) =>
    palette ? ((palette[drawOrder.get(key) ?? 0] as string) ?? 'transparent') : 'transparent'

  const isDefault =
    rows.length === d.govt.overlays.length &&
    rows.every(
      (r, i) => r.key === d.govt.overlays[i]?.id && dates[r.index] === d.govt.overlays[i]?.used,
    )

  const addRow = () => {
    const base = Math.max(0, dates.length - 1 - ADD_BACK_ROWS)
    const want = dates[base] ?? dates[0] ?? ''
    const i = nearestBefore(dates, want) ?? 0
    setRows((prev) => [...prev, { key: `add-${seq}`, label: '고른 날', index: i }])
    setSeq((n) => n + 1)
  }

  /* 걷어 낸 문단 둘이 말하던 사실 — 휴장일 당김과 못 세운 줄 — 을 **출처 한 줄**로 옮긴다.
     코이핀은 사실을 패널 머리 오른쪽에 둔다(`rules/frontend.md` 「계보 — 화면에서 뺀다」). */
  const shifted = d.govt.overlays
    .filter((o) => o.shiftDays !== 0)
    .map((o) => `${o.label} ${o.used}(원함 ${o.wanted})`)
  const skipped = d.govt.overlaysSkipped.map((s) => `${s.label} 없음`)
  const source = [
    `${d.govt.table} ${d.govt.category}`,
    `${dates.length}영업일 (${dates[0] ?? ''} ~ ${dates[dates.length - 1] ?? ''})`,
    ...shifted,
    ...skipped,
  ].join(' · ')

  return (
    <Panel
      span="full"
      title="커브 겹치기 — 한 줄이 한 커브"
      source={source}
      status={rows.length > 0 ? 'live' : 'empty'}
    >
      <CurveChart
        tenors={tenors}
        series={series}
        colors={drawn.map((r) => colorOf(r.key))}
        height={FIG_H}
      />

      <table className="sr-table mt-2">
        <thead>
          <tr>
            {/* 색 막대 칸 — 머리는 비운다(코이핀도 비어 있다). */}
            <th />
            <th />
            <th>커브</th>
            <th>날짜</th>
            {tenors.map((tn) => (
              <th key={tn} className="sr-num">
                {tn}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const vals = curveAt(d, r.index)
            return (
              <tr key={r.key}>
                <td>
                  {/* 계열색 **막대**(코이핀은 점이 아니라 줄 왼쪽의 세로 막대다). */}
                  <span
                    aria-hidden="true"
                    className="block h-3 w-0.5"
                    style={{ background: colorOf(r.key) }}
                  />
                </td>
                <td className="relative">
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={menu === r.key}
                    aria-label={`${r.label} 줄 메뉴`}
                    /* 과녁은 패딩으로 24 를 넘기고 음수 여백으로 자리를 돌려준다. */
                    className="text-label -my-1 -mx-2 px-2 py-1 text-[var(--color-fg-muted)]"
                    onClick={() => setMenu((m) => (m === r.key ? null : r.key))}
                  >
                    ···
                  </button>
                  {menu === r.key && (
                    <div
                      role="menu"
                      /* 겉은 `components/DataTable.tsx::SURFACE` 와 **같은 글자**다 —
                         한 리포에 떠 있는 상자가 두 모양이면 어느 날 하나만 고쳐진다. */
                      className="rounded-panel absolute z-10 flex flex-col gap-0.5 border border-[var(--color-hairline)] bg-[var(--color-popover)] p-1.5"
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setMenu(null)
                      }}
                    >
                      <button
                        type="button"
                        role="menuitem"
                        className="text-label px-2 py-1"
                        onClick={() => {
                          setRows((prev) => prev.filter((x) => x.key !== r.key))
                          setMenu(null)
                        }}
                      >
                        줄 빼기
                      </button>
                    </div>
                  )}
                </td>
                <td>{r.label}</td>
                <td>
                  {/* 고를 수 있는 것이 **곧 있는 날**이다 — 휴장일을 고를 길이 없다. */}
                  <select
                    className="text-label bg-transparent"
                    aria-label={`${r.label} 의 날짜`}
                    value={dates[r.index] ?? ''}
                    onChange={(e) => {
                      const i = dates.indexOf(e.target.value)
                      if (i < 0) return
                      setRows((prev) =>
                        prev.map((x) => (x.key === r.key ? { ...x, index: i } : x)),
                      )
                    }}
                  >
                    {[...dates].reverse().map((dt) => (
                      <option key={dt} value={dt}>
                        {dt}
                      </option>
                    ))}
                  </select>
                </td>
                {vals.map((v, i) => (
                  <td key={tenors[i]} className="sr-num">
                    {v == null ? <span className="text-[var(--color-fg-muted)]">-</span> : rate(v)}
                  </td>
                ))}
              </tr>
            )
          })}
          {/* 맨 아래 줄 — 코이핀 `+ Add Country` 자리. 표 **안의 줄**이지 바깥 단추가 아니다. */}
          <tr>
            <td />
            <td />
            <td colSpan={2 + tenors.length}>
              <button
                type="button"
                className="text-label -my-1 -mx-2 px-2 py-1"
                onClick={addRow}
              >
                + 커브 추가
              </button>
              {!isDefault && (
                <button
                  type="button"
                  className="text-label -my-1 ml-2 px-2 py-1 text-[var(--color-fg-muted)]"
                  onClick={() => setRows(defaultRows(d))}
                >
                  기본으로
                </button>
              )}
            </td>
          </tr>
        </tbody>
      </table>
    </Panel>
  )
}
