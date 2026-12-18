import { DEV_SOURCE, PANEL_BOX, PANEL_HEAD, stripDevSource } from '../Panel'
import { seriesColor } from './series'
import { HoverLayer, type HoverSeries } from './HoverLayer'
import { END_BADGE_GAP_PCT, axisTicks } from './theme'
import {
  type Domain,
  alignedDomains,
  barAt,
  gaps,
  levelDomains,
  spreadLabels,
  toArea,
  toPath,
  xAt,
  yAt,
} from './stretch'

/* 브리핑 전시물 — **칸을 늘여서 꽉 채우는** 그림. 자바스크립트 0줄.
 *
 * [OWNER 2026-11-04 명세] 「Plot box = position:relative; flex:1 1 auto … Inside: one SVG,
 * viewBox="0 0 100 100" preserveAspectRatio="none", absolutely filling the plot box. Data
 * mapped to 0-100. Every line uses vector-effect="non-scaling-stroke". **No text and no
 * circles inside the SVG.** Axis labels, end-value labels, end dots, event letters, and bar
 * values are HTML spans positioned by %.」
 *
 * ★★★ 왜 이 기법이 **이 일에 맞나.** `preserveAspectRatio="none"` 가 가로·세로를 다르게
 *   늘이므로 그림이 칸을 **정확히** 채운다 — 크기 관찰자도, 다시 그리기도, `'use client'`
 *   도 없다. **서버 부품**이라 수화(hydration)가 아예 안 돈다. 오너의 제일 큰 법
 *   (「밑에 비어서도 안 되고」)이 계산 없이 지켜진다.
 *
 * 그 대가가 금지 둘이고, **취향이 아니라 기법의 필연**이다:
 *   · 글자·원은 같이 찌그러진다 ⇒ SVG 안에 `<text>`·`<circle>` 을 두지 않는다.
 *     전부 **HTML `span`** 으로 % 자리에 얹는다(안 찌그러진다).
 *   · 선 두께도 찌그러진다 ⇒ 모든 선에 `vector-effect="non-scaling-stroke"`.
 *   시험(`FitChart.test.ts`)이 둘을 지킨다 — 다음 사람이 「글자 하나쯤」 넣으면 빨개진다.
 *
 * ── ⚠ 프런트 규약 둘과 부딪친다. 둘 다 적어 둔다 ──────────────────────────────
 *
 * ① `.claude/rules/frontend.md` 「**그림 라이브러리는 ECharts core 하나다**」.
 *    이 부품은 **라이브러리가 아니다** — 같은 규약이 「표 셀 안 스파크라인 → inline SVG
 *    `<path>`」를 이미 허용하고, 이것은 그 길을 그림 한 칸 크기로 넓힌 것이다.
 *    ⇒ 라이브러리는 여전히 **하나**다. 그러나 **그림 구현이 둘**이 되었으므로 경계를 박는다:
 *        · **분석 화면** — ECharts SVG(`TimeSeries.tsx`). 기간 탭·십자선·여러 축·히트맵·
 *          `type:'time'` 축이 필요한 모든 것.
 *        · **브리핑 두 판** — 이 부품. 칸을 꽉 채우는 작은 그림 여섯.
 *    브리핑 그림을 ECharts 로 옮기거나 분석 그림을 손수 SVG 로 내려 짓지 말 것.
 *    (같은 경계를 `rules/frontend.md` 에도 적었다 — 규칙이 한쪽에만 있으면 없는 규칙이다.)
 *
 * ② 같은 규약 「**시계열 선은 `type:'time'` 이다. 범주축으로 세우면 118일 뜀(금통위)과
 *    하루가 같아 보인다**」. 이 부품의 x 는 **자리순**(`xAt(i, n)`)이라 범주축이다.
 *    ⇒ **쓸 수 있는 자료가 정해진다.** 칸이 **고르게 벌어진** 계열만 넘긴다:
 *        · 장중 1분 격자(빈 분 0 — 덤프가 실측으로 확인) ✅
 *        · 연속 20영업일(주말·휴일을 접는 것은 거래일 그림의 **정석**이다) ✅
 *        · ⛔ 날짜가 띄엄띄엄한 계열(금통위·입찰·분기 자료)은 **넘기지 마라.**
 *          118일 뜀이 하루처럼 보인다 — 그건 이 부품이 못 하는 일이고, ECharts 가 할 일이다.
 *    `null` 칸은 자리를 **지키고** 음영으로 선다(`gaps`) — 그래서 「빈 날」은 접히지 않는다.
 *
 * ── 치수는 전부 램프에서 ───────────────────────────────────────────────────────
 * 명세가 적은 `33px` 머리 · `gap 10px` · `min-height 230px/120px` · `margin 16 40 18 30` ·
 * 제목 `18px` · 주석 `10.5px` 는 **이 리포의 램프 밖**이다(CLAUDE.md: 간격 0·2·4·6·8·12·16 ·
 * 세로 40·32·26·22·20·18 · Tailwind 기본 스케일은 지워 뒀다). 같은 뜻의 램프 값으로 옮긴다:
 *     머리 33 → `--row-head` **28**      ·  주석 10.5 → `--text-legal` **10**
 *     그림 여백 16/40/18/30 → `--chart-inset-top/-end/-bottom/-start` **8/48/24/32**
 *     칸 최소 높이 230 → `--chart-h` **176**   ·  그림 최소 120 → `--chart-h-tight` **88**
 * ★ 최소 높이는 **최소**다. 열이 뷰포트를 채우므로 1080 에서 실제 높이는 셋 다 230 을 넘는다.
 *   작은 창에서는 176 이 **더 낫다** — 230 을 박으면 그 창에서 열이 넘친다.
 */

export type FitAxis = {
  /** 축 단위 꼬리 — `bp` · `%`. 숫자 옆이 아니라 **축 끝**에 한 번 적는다. */
  unit: string
  /** 눈금에 적을 소수 자리. */
  digits: number
}

export type FitSeries = {
  /** `series.ts` 의 색 지도 열쇠. 지도에 없으면 **던진다**. */
  id: string
  label: string
  /** 어느 축인가. 기본은 왼쪽. */
  axis?: 'L' | 'R'
  /** 이미 축 단위로 옮겨진 값. `null` 은 「못 받았다」이고 0 이 아니다. */
  values: readonly (number | null)[]
  /** 선을 굵게 — 초점 계열 하나에만. */
  focus?: boolean
}

export type FitMark = {
  /** 몇 번째 점인가. */
  i: number
  /** `A`~`D`. */
  letter: string
}

export type FitBar = {
  label: string
  value: number | null
  /** 우리에게 좋은가 — 색이 이걸 따른다. 수의 부호가 아니다. */
  good: 'up' | 'down' | 'none'
}

/** 기준시각 판정 — 명세의 freshness gate 가 내는 것. */
export type FitStale = {
  /** 마지막 자료의 날짜·시각. */
  lastAt: string
  /** 왜 묵었나. 「stale」이라고만 적지 않는다 — 멈춘 날짜를 적는다. */
  label: string
}

const INSET = {
  top: 'var(--chart-inset-top)',
  end: 'var(--chart-inset-end)',
  bottom: 'var(--chart-inset-bottom)',
  start: 'var(--chart-inset-start)',
}

function fmt(v: number, digits: number): string {
  const s = v.toFixed(digits)
  //   −기호는 U+2212. 하이픈은 숫자 꼬리에서 폭이 안 맞는다.
  return s.startsWith('-') ? `−${s.slice(1)}` : s
}

/** 눈금 넷 — 아래·영선·위 그리고 그 사이. 축마다 **같은 자리**에 선다(영선이 맞춰져 있다). */
/** 눈금은 **{1,2,5}×10ᵏ 등간격**이고 0 이 범위에 들면 0 이 선다(감사 2026-11-12 M8 —
 *  앞 판은 위·중간·아래 셋이라 `4 / −17 / −38` 같은 눈금이 섰다). 셋 이상 들어가는 가장 굵은 step. */
function ticks(d: Domain, digits: number): { at: number; text: string }[] {
  const span = d.hi - d.lo
  if (!(span > 0)) return [{ at: 50, text: fmt(d.hi, digits) }]
  const pow = 10 ** Math.floor(Math.log10(span / 4))
  const steps = [10, 5, 2, 1, 0.5, 0.2, 0.1].map((m) => m * pow)
  let vals: number[] = []
  for (const step of steps) {
    vals = axisTicks({ min: d.lo, max: d.hi, interval: step })
    if (vals.length >= 3) break
  }
  return vals.map((v) => ({ at: ((d.hi - v) / span) * 100, text: fmt(v, digits) }))
}

export function FitChart({
  title,
  source,
  series = [],
  bars,
  left,
  right,
  xTicks = [],
  xLabels,
  marks = [],
  note,
  stale = null,
  dots = false,
  band = null,
  actions,
  chips,
  bare = false,
  plotHeight,
  level: isLevel = false,
  barLabels = true,
}: {
  title: string
  /** 어디서 온 수인가. 적을 수 없으면 그 그림은 아직 못 짓는 그림이다. */
  source: string
  series?: readonly FitSeries[]
  /** 막대 그림일 때. 선과 **같이** 쓰지 않는다 — 한 칸에 한 가지만. */
  bars?: readonly FitBar[]
  left: FitAxis
  right?: FitAxis
  /** x 눈금 — 몇 번째 점에 무슨 글자인가. */
  xTicks?: readonly { i: number; text: string }[]
  /** 칸 이름 — 말풍선 머리줄에 선다(날짜·테너·창). 없으면 「i / n」. */
  xLabels?: readonly string[]
  marks?: readonly FitMark[]
  note?: string
  stale?: FitStale | null
  /** 점을 **모든** 마디에 찍는다(커브 단면처럼 점이 적은 그림). 기본은 끝에만. */
  dots?: boolean
  /** 분포 띠 — P10~P90 과 중앙값. 변동성 탭의 「평소 어디였나」. 계열색을 안 쓴다. */
  band?: {
    lo: readonly (number | null)[]
    mid: readonly (number | null)[]
    hi: readonly (number | null)[]
  } | null
  /** 머리 오른쪽 컨트롤 — 기간 단추 등. 범례 **앞**에 선다. */
  actions?: React.ReactNode
  /** 머리 아래 칩 줄 — 고른 계열마다 하나. */
  chips?: React.ReactNode
  /** **틀 없이** — 패널 상자와 머리를 안 그리고 칩·그림·주석만 낸다.
   *  한 패널 안에 그림이 둘 이상 설 때(커브 탭의 그림 + Δ 띠) 쓴다. 머리가 둘이면
   *  읽는 사람이 「패널이 둘인가」를 먼저 묻게 된다. */
  bare?: boolean
  /** 그림 상자의 높이를 **못박는다**(Δ 띠의 84px). 안 주면 남은 높이를 다 먹는다. */
  plotHeight?: string
  /** 막대 **칸 이름**을 그릴까. Δ 띠처럼 낮은 상자에서는 값 글자와 겹치므로 끈다
   *  — 테너는 바로 위 그림의 x 눈금과 아래 표가 같은 칸에 적는다. */
  barLabels?: boolean
  /** **수준** 그림인가. 참이면 축이 0 을 안 품고 영선도 안 그린다(금리 3.5~4.5%).
   *  거짓(기본)은 변화량 그림 — 0 이 기준이라 늘 영역 안이다. */
  level?: boolean
}) {
  const n = bars ? bars.length : Math.max(0, ...series.map((s) => s.values.length))
  const lefts = series.filter((s) => (s.axis ?? 'L') === 'L')
  const rights = series.filter((s) => s.axis === 'R')

  /* 축 둘의 **영선을 맞춘다** — 명세의 「Zero lines aligned」. 막대는 왼쪽 축 하나다. */
  /* 띠(P10~P90)도 **축 안에** 들어야 한다 — 빼고 재면 띠가 상자 밖으로 나간다. */
  const bandVals = band ? [...band.lo, ...band.mid, ...band.hi] : []
  const pick = isLevel ? levelDomains : alignedDomains
  const { domains, zeroAt } = pick(
    bars
      ? [bars.map((b) => b.value)]
      : [
          [...lefts.flatMap((s) => [...s.values]), ...bandVals],
          rights.flatMap((s) => [...s.values]),
        ],
  )
  const dL = domains[0]
  const dR = domains[1] ?? null

  /* 묶은 것이 묵었으면 선을 흐리게 — 숫자는 **안 지운다**(지우면 「없다」가 된다). */
  const dim = stale ? 'opacity-40' : ''

  /* 끝값 배지 — **값 순서(위에서 아래)로** 세우고 겹치면 밀어낸다.
     순서를 값으로 잡는 까닭: 선이 위에서 아래로 그 순서로 끝나므로 배지도 같은 순서여야
     「어느 선의 값인가」가 눈으로 이어진다(명세 「sorted by value」). */
  const ends = bars
    ? []
    : series
        .flatMap((s) => {
          const d = s.axis === 'R' ? dR : dL
          if (!d) return []
          let i = s.values.length - 1
          while (i >= 0 && (s.values[i] == null || !Number.isFinite(s.values[i] as number))) i--
          if (i < 0) return []
          const v = s.values[i] as number
          const axis = s.axis === 'R' ? (right ?? left) : left
          return [{ id: s.id, x: xAt(i, n), y: yAt(v, d), text: fmt(v, axis.digits) }]
        })
        .sort((a, b) => a.y - b.y)
  /*  틈은 **가장 작은 플롯(88px)에서 11px 글자 한 줄**로 센다(`theme.ts::END_BADGE_GAP_PCT`).
      기본 8% 는 8px 글자·176px 패널 가정이라 배지가 11px 가 된 뒤 8~10px 씩 겹쳤다(2026-11-11). */
  const chipTops = spreadLabels(
    ends.map((e) => e.y),
    END_BADGE_GAP_PCT,
  )

  /*  [OWNER 2026-11-16] 말풍선 — 손수 SVG 라 LWC 의 십자선이 없다. 덮개 한 겹(`HoverLayer`)에
      **글자로 바꾼 값**을 넘긴다(함수가 안 넘어가야 서버 부품으로 남는다). */
  const hover: HoverSeries[] = bars
    ? [
        {
          id: 'bars',
          name: left.unit ? `값 (${left.unit})` : '값',
          color: 'var(--color-fg-muted)',
          text: bars.map((b) => (b.value == null || !Number.isFinite(b.value) ? null : fmt(b.value, left.digits))),
          y: dL ? bars.map((b) => (b.value == null || !Number.isFinite(b.value) ? null : yAt(b.value, dL))) : undefined,
        },
      ]
    : series.map((s2) => {
        const d = s2.axis === 'R' ? dR : dL
        const axis = s2.axis === 'R' ? (right ?? left) : left
        return {
          id: s2.id,
          name: `${s2.label}${axis.unit ? ` (${axis.unit})` : ''}`,
          color: seriesColor(s2.id),
          text: s2.values.map((v) => (v == null || !Number.isFinite(v) ? null : fmt(v as number, axis.digits))),
          y: d ? s2.values.map((v) => (v == null || !Number.isFinite(v) ? null : yAt(v as number, d))) : undefined,
        }
      })
  const hoverLabels = xLabels ?? (bars ? bars.map((b) => b.label) : undefined)

  const plot = (
    <>
      {/* 그림 상자 — 여기가 **남은 높이를 다 먹는다.** 안의 SVG 가 이 상자를 꽉 채운다. */}
      <div
        className={plotHeight ? 'relative min-w-0 shrink-0' : 'relative min-w-0 flex-1'}
        style={{
          ...(plotHeight ? { height: plotHeight } : { minHeight: 'var(--chart-h-tight)' }),
          marginTop: INSET.top,
          marginRight: INSET.end,
          marginBottom: INSET.bottom,
          marginLeft: INSET.start,
        }}
      >
        <HoverLayer n={n} series={hover} labels={hoverLabels} />
        <svg
          aria-hidden
          className={`absolute inset-0 h-full w-full ${dim}`}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          {/* 못 받은 구간 음영 — 명세의 「missing span shaded」. 선을 이어 메우지 않는다. */}
          {!bars &&
            series.flatMap((s) =>
              gaps(s.values).map((g) => (
                <rect
                  key={`${s.id}-gap-${g.from}`}
                  x={g.from}
                  y={0}
                  width={Math.max(0, g.to - g.from)}
                  height={100}
                  fill="var(--color-surface-2)"
                />
              )),
            )}

          {/* 분포 띠 — P10~P90. **계열색을 안 쓴다**(참고선이지 계열이 아니다).
              가장자리는 명세대로 점선 `4 3`, 가운데는 실선. 선보다 먼저 그려 뒤에 깔린다. */}
          {band && dL && (
            <>
              <path d={toArea(band.hi, band.lo, dL)} fill="var(--color-surface-2)" />
              {(['hi', 'lo'] as const).map((k) => (
                <path
                  key={`band-${k}`}
                  d={toPath(band[k], dL)}
                  fill="none"
                  stroke="var(--color-fg-muted)"
                  strokeWidth="var(--chart-stroke-thin)"
                  strokeDasharray="4 3"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              <path
                d={toPath(band.mid, dL)}
                fill="none"
                stroke="var(--color-line-strong)"
                strokeWidth="var(--chart-stroke-thin)"
                vectorEffect="non-scaling-stroke"
              />
            </>
          )}

          {/* 영선 — 축 둘이 **같은 줄**을 쓴다. 그 줄 하나가 「올랐나 내렸나」를 가른다.
              ⚠ 수준 그림에는 **안 그린다** — 0 이 영역 밖이고 금리 0% 는 기준이 아니다. */}
          {!isLevel && (
          <line
            x1={0}
            x2={100}
            y1={(1 - zeroAt) * 100}
            y2={(1 - zeroAt) * 100}
            stroke="var(--color-line-strong)"
            strokeWidth="var(--chart-stroke-thin)"
            vectorEffect="non-scaling-stroke"
          />
          )}

          {/* 칸을 가르는 세로 줄 — 막대가 공중에 뜨지 않게 한다(`theme.ts` 지적 ③). */}
          {xTicks.map((t) => (
            <line
              key={`v-${t.i}`}
              x1={xAt(t.i, n)}
              x2={xAt(t.i, n)}
              y1={0}
              y2={100}
              stroke="var(--color-hairline)"
              strokeWidth="var(--chart-stroke-thin)"
              vectorEffect="non-scaling-stroke"
            />
          ))}

          {bars
            ? bars.map((b, i) => {
                if (b.value == null || !dL) return null
                const { x, w } = barAt(i, n)
                const y0 = (1 - zeroAt) * 100
                const y1 = yAt(b.value, dL)
                return (
                  /*  ★ 막대의 key 는 **자리(i)** 다 — 이름이 아니다. 2026-11-12 에 이름이 빈 막대
    (분포 히스토그램의 칸)가 여럿이라 React 가 「같은 key 둘」로 **195건** 울었다.
    이름은 그릴 때만 쓰는 글자이고 **고유하다는 보장이 없다**(빈 칸·같은 테너·같은 구간).
    배열이 통째로 다시 만들어지는 그림이라 자리 key 가 안전하다. */
                  <rect
                    // biome-ignore lint/suspicious/noArrayIndexKey: 막대 배열은 한 번 만들어 **정렬도 삽입도 없다** — 자리가 곧 그 막대다. 이름으로 key 하면 빈 이름이 겹쳐 React 가 운다(2026-11-12 실측 195건).
                    key={`bar-${i}`}
                    x={x}
                    width={w}
                    y={Math.min(y0, y1)}
                    height={Math.abs(y1 - y0)}
                    fill={
                      b.good === 'none'
                        ? 'var(--color-fg-muted)'
                        : b.good === 'up'
                          ? 'var(--sr-good)'
                          : 'var(--sr-bad)'
                    }
                  />
                )
              })
            : series.map((s) => {
                const d = s.axis === 'R' ? dR : dL
                if (!d) return null
                return (
                  <path
                    key={s.id}
                    d={toPath(s.values, d)}
                    fill="none"
                    stroke={seriesColor(s.id)}
                    strokeWidth={s.focus ? 'var(--chart-stroke)' : 'var(--chart-stroke-thin)'}
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                )
              })}

          {/* 사건 자리 — 세로 줄만. 글자는 밖에서 HTML 로 얹는다. */}
          {marks.map((m) => (
            <line
              key={`m-${m.letter}`}
              x1={xAt(m.i, n)}
              x2={xAt(m.i, n)}
              y1={0}
              y2={100}
              stroke="var(--color-fg-muted)"
              strokeWidth="var(--chart-stroke-thin)"
              strokeDasharray="2 2"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>

        {/* ── 여기부터 전부 **HTML**이다. 늘어나는 SVG 안에 두면 찌그러진다. ──
            ★ 눈금·끝 배지는 **11px**(`text-legal`)이다. [OWNER 2026-11-04 커브 명세] 「축·끝 배지
            **11** · 단위 꼬리 10(라틴 9)」. 이 그림은 11-04 에 8px(`text-micro`)로 지어졌고 그 뒤
            램프가 20/15/14/12/11/8 로 닫히면서 **8 은 선언된 라틴 단위·코드 배지 전용**이 됐다
            (`prim/Unit`) — 2026-11-11 글자 가드가 이 그림의 눈금·배지 **297건**을 `size-min` 으로
            집었다. 눈금은 단위가 아니므로 선언으로 피하지 않고 **크기를 올린다**. */}

        {/* 왼쪽 눈금 */}
        {dL &&
          ticks(dL, left.digits).map((t) => (
            <span
              key={`ly-${t.at}`}
              /* ★ 양 끝 눈금(0%·100%)은 **플롯 안쪽에 붙인다** — 반 글자 밖으로 내밀면 위는 단위
                 꼬리·패널 머리와, 아래는 x 눈금과 부딪친다(2026-11-11). 가운데 눈금만 선 위에 중심. */
              className={`text-legal sr-tnum absolute text-right text-[var(--color-fg-muted)] ${
                t.at <= 0 ? '' : t.at >= 100 ? '-translate-y-full' : '-translate-y-1/2'
              }`}
              style={{ top: `${t.at}%`, right: '100%', paddingRight: 'var(--spacing-1)' }}
            >
              {t.text}
            </span>
          ))}
        {/* 축 머리의 단위 꼬리(`bp`·`%`) — **라틴 단위라 8 을 쓸 수 있고, 그 사실을 선언한다**
            (`data-unit` · 글자 가드 ② 의 면제 근거는 선언뿐이다). 눈금·배지와 달리 올리지 않는다. */}
        <span
          data-unit
          className="text-micro absolute text-[var(--color-fg-muted)]"
          /* ⛔ 꼬리를 **위로 올리지 마라** — 2026-11-11 에 `calc(100% + 1em)` 으로 올렸더니 패널 머리의
             출처 줄(1440 에서 두 줄로 접힘)과 겹쳤다. 위 눈금(0%)과의 충돌은 **눈금을 플롯 안쪽에
             붙여서**(아래 `t.at <= 0 ? ''`) 푼다 — 꼬리는 제자리(플롯 바로 위)다. */
          style={{ bottom: '100%', right: '100%', paddingRight: 'var(--spacing-1)' }}
        >
          {left.unit}
        </span>

        {/* 오른쪽 눈금 — 축이 둘일 때만 */}
        {right && dR && (
          <>
            {/* ★ **끝 배지가 눈금을 이긴다.** 오른쪽 눈금과 끝 배지는 같은 열(`left:100%`)에 서므로
                88px 플롯에선 반드시 부딪친다(2026-11-11 실측 `−5.1`(눈금 50%)↔`−20`(배지 56%) 10px).
                LWC·코이핀의 가격축이 그렇듯 **마지막 값 배지가 그 자리의 눈금을 덮는다** — 배지 틈
                (`END_BADGE_GAP_PCT`) 안에 드는 눈금은 안 세운다. 값은 배지가 더 정확히 말한다. */}
            {ticks(dR, right.digits)
              .filter((t) => {
                /* 양 끝 눈금은 안쪽에 붙어 서므로(아래 className) 글자 **중심**은 닻이 아니라
                   반 틈만큼 안쪽이다 — 닻으로 재면 0% 눈금이 22% 배지와 3px 겹친다(실측). */
                const half = END_BADGE_GAP_PCT / 2
                const mid = t.at <= 0 ? half : t.at >= 100 ? 100 - half : t.at
                return !chipTops.some((c) => Math.abs(c - mid) < END_BADGE_GAP_PCT)
              })
              .map((t) => (
              <span
                key={`ry-${t.at}`}
                className={`text-legal sr-tnum absolute text-[var(--color-fg-muted)] ${
                  t.at <= 0 ? '' : t.at >= 100 ? '-translate-y-full' : '-translate-y-1/2'
                }`}
                style={{ top: `${t.at}%`, left: '100%', paddingLeft: 'var(--spacing-1)' }}
              >
                {t.text}
              </span>
            ))}
            <span
              data-unit
              className="text-micro absolute text-[var(--color-fg-muted)]"
              style={{ bottom: '100%', left: '100%', paddingLeft: 'var(--spacing-1)' }}
            >
              {right.unit}
            </span>
          </>
        )}

        {/* x 눈금 */}
        {xTicks.map((t) => (
          <span
            key={`x-${t.i}`}
            /* 양 끝 눈금은 **안쪽으로 붙인다** — 가운데 정렬이면 반쪽이 플롯 밖 축 열로 나가 오른쪽
               눈금·배지와 겹친다(2026-11-11 실측 `11-10`↔`−11.5` 6건). `DivergingStack` 의 「양 끝
               라벨 반폭」과 같은 자리다. */
            className={`text-legal sr-tnum absolute whitespace-nowrap text-[var(--color-fg-muted)] ${
              xAt(t.i, n) <= 0 ? '' : xAt(t.i, n) >= 100 ? '-translate-x-full' : '-translate-x-1/2'
            }`}
            /* 8px(`spacing-2`) — 4 였을 때 아래 눈금(100%, 반 글자 내려옴)과 첫 x 라벨이 모서리에서
               4px 겹쳤다(2026-11-11 글자 가드 `0.0`↔`3M`). */
            style={{ left: `${xAt(t.i, n)}%`, top: '100%', paddingTop: 'var(--spacing-2)' }}
          >
            {t.text}
          </span>
        ))}

        {/* 막대 값 — 칸 가운데, 막대 끝 바로 밖 */}
        {bars?.map((b, i) => {
          const { mid } = barAt(i, n)
          const v = b.value
          const zig = n >= 6 && i % 2 === 1
          /*  ★★★ 2026-11-11 글자 가드 — **음수 값이 상자를 벗어나 x 라벨과 겹쳤다.**
              `today/home` 의 「국고 전일 대비」에서 가장 깊은 막대(`−1.2`)의 값 글자가 칸 라벨
              (`5Y`)과 **1200px 에서 9px · 1440 에서 6px · 1920 에서 2px** 겹쳤다. 좁을수록
              나빠지는 것이 까닭을 말한다: 막대 끝은 **%**(여유 8%)인데 글자 한 줄은 **px** 라
              상자가 낮을수록 그 한 줄이 더 큰 %를 먹는다 ⇒ 바닥 바깥으로 삐져나가고, 거기가
              바로 칸 라벨 자리다(`top: 100%`).
              ⇒ **벗어날 때만 막대 끝 «위»로 적는다**(0 쪽). 글자는 여전히 제 막대 끝에 붙어
              있고 상자 안에 있다 — 값을 숨기지도, 끝에서 떼어 놓지도 않는다.
              ⚠ 재는 자는 `END_BADGE_GAP_PCT`(= 가장 낮은 플롯 88px 에서 11px 글자 한 줄 = 16%)
                **이미 있는 것**을 쓴다. 지그재그 줄은 한 줄이 아니라 **두 줄**을 센다. */
          const flipUp =
            v != null && v < 0 && dL
              ? yAt(v, dL) + END_BADGE_GAP_PCT * (zig ? 2 : 1) > 100
              : false
          const up = (v != null && v >= 0) || flipUp
          return (
            /*  값 글자도 **자리**로 key 한다 — 위 ★ 와 같은 까닭. */
            // biome-ignore lint/suspicious/noArrayIndexKey: 막대 배열은 한 번 만들어 **정렬도 삽입도 없다** — 자리가 곧 그 막대다. 이름으로 key 하면 빈 이름이 겹쳐 React 가 운다(2026-11-12 실측 195건).
            <span key={`bv-${i}`}>
              <span
                className="text-legal sr-tnum absolute -translate-x-1/2 whitespace-nowrap text-[var(--color-fg-secondary)]"
                /* ★ 막대가 여섯 넘으면 **값 글자를 지그재그로** 세운다 — 홀수 막대는 한 줄(1em) 더
                   올린다. 이 그림은 % 좌표라 렌더 때 픽셀 폭을 모르므로 **세어서** 건너뛸 수 없고,
                   값을 숨기면 「없는 값」이 된다(거짓). 실측 2026-11-11 `curve/credit` 1200px 에서
                   여덟 막대의 값이 이웃과 6px 겹쳤고 1440 부터는 안 겹쳤다 — 좁을 때만 생기는 겹침을
                   줄을 둘로 나눠 푼다. 양수는 막대 위, 음수는 막대 아래 — 그 방향으로 한 줄 더. */
                style={{
                  left: `${mid}%`,
                  top: v == null || !dL ? '50%' : `${yAt(v, dL)}%`,
                  marginTop: up
                    ? zig
                      ? 'calc(-1 * var(--spacing-3) - 1em)'
                      : 'calc(-1 * var(--spacing-3))'
                    : zig
                      ? 'calc(var(--spacing-1) + 1em)'
                      : 'var(--spacing-1)',
                }}
              >
                {v == null ? '–' : fmt(v, left.digits)}
              </span>
              {barLabels && (
                <span
                  className="text-legal absolute -translate-x-1/2 whitespace-nowrap text-[var(--color-fg-muted)]"
                  style={{ left: `${mid}%`, top: '100%', paddingTop: 'var(--spacing-1)' }}
                >
                  {b.label}
                </span>
              )}
            </span>
          )
        })}

        {/* 모든 마디의 점 — 마디가 적은 그림(커브 단면)에서만 켠다.
            ⚠ **HTML 이다.** SVG 안의 `<circle>` 은 가로·세로가 다르게 늘어나 타원이 된다. */}
        {dots &&
          !bars &&
          series.flatMap((s) => {
            const d = s.axis === 'R' ? dR : dL
            if (!d) return []
            return s.values.flatMap((v, i) =>
              v == null || !Number.isFinite(v)
                ? []
                : [
                    <span
                      /* 자리(i)가 **곧 x 좌표**다 — 마디 점의 신원은 「몇 번째 날」이고, 계열 안에서 자리가 바뀌면 그건 다른 점이다. 값은 겹치므로 값으로는 키를 못 만든다. */
                      // biome-ignore lint/suspicious/noArrayIndexKey: 위 까닭
                      key={`dot-${s.id}-${i}`}
                      aria-hidden
                      className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                      style={{
                        left: `${xAt(i, n)}%`,
                        top: `${yAt(v, d)}%`,
                        width: 'var(--chart-dot)',
                        height: 'var(--chart-dot)',
                        background: seriesColor(s.id),
                      }}
                    />,
                  ],
            )
          })}

        {/* 끝값 배지와 마디 점 — 점도 **HTML**이다(SVG 안의 원은 찌그러진다).
            ★ 배지는 **겹치지 않게 밀어낸다**(`spreadLabels`). 점은 제자리에 둔다 —
              점까지 밀면 그림이 거짓말을 한다. 배지만 움직이고 점은 선 위에 남는다. */}
        {!bars && ends.length > 0 && (
          <>
            {ends.map((e) => (
              <span
                key={`dotend-${e.id}`}
                aria-hidden
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                  left: `${e.x}%`,
                  top: `${e.y}%`,
                  width: 'calc(var(--chart-dot) * 2)',
                  height: 'calc(var(--chart-dot) * 2)',
                  background: seriesColor(e.id),
                }}
              />
            ))}
            {ends.map((e, k) => (
              <span
                key={`end-${e.id}`}
                /*  ⚠ **글자색에 계열색을 쓰지 않는다.** 계열색 열한 칸 중 여섯이 카드 위에서
                    3.2:1 이라(실측 2026-11-04) 글자 기준 4.5:1 을 못 넘는다 — 선으로는
                    충분해도(비문자 3:1) 글자로는 모자라다. 신원은 **왼쪽 띠**가 들고
                    대비는 본문색이 든다. `guards/curve-section.test.ts` 가 지킨다. */
                className="text-legal sr-tnum absolute -translate-y-1/2 whitespace-nowrap text-[var(--color-fg)]"
                style={{
                  left: '100%',
                  top: `${chipTops[k] ?? e.y}%`,
                  marginLeft: 'var(--spacing-1)',
                  paddingLeft: 'var(--spacing-1)',
                  borderLeft: `var(--chart-stroke) solid ${seriesColor(e.id)}`,
                }}
              >
                {e.text}
              </span>
            ))}
          </>
        )}

        {/* 사건 글자 A~D */}
        {marks.map((m) => (
          <span
            key={`ml-${m.letter}`}
            data-code
            className="text-micro absolute -translate-x-1/2 rounded-control px-1 text-[var(--color-fg)]"
            style={{
              left: `${xAt(m.i, n)}%`,
              bottom: '100%',
              background: 'var(--color-surface-2)',
            }}
          >
            {m.letter}
          </span>
        ))}
      </div>
    </>
  )

  const inner = (
    <>
      {/* 고른 계열의 칩 줄 — 머리와 그림 사이. 없으면 자리도 안 차지한다. */}
      {chips}
      {plot}
      {note && (
        <p
          className="text-legal shrink-0 px-3 text-[var(--color-fg-muted)]"
          style={{ paddingBottom: 'var(--spacing-1)' }}
        >
          {note}
        </p>
      )}
    </>
  )

  if (bare) return inner

  return (
    /* ⛔ **`h-full` 이 아니다.** 열(`.brief-col`)이 세로 플렉스라 `h-full` 은 패널마다
       「열 전체 높이」를 요구하고, 그림 셋이 한 열에 서면 **합이 세 배**가 되어 상자 밖으로
       넘친다(실측 2026-11-04 1920 장전 **−389px** · 1440 **−694px**).
       명세도 `flex: 1 1 0` 이다 — 셋이 남은 높이를 **나눠** 갖는다. */
    <section className={`${PANEL_BOX} min-h-0 flex-1`} style={{ minHeight: 'var(--chart-h)' }}>
      {/* 머리 — 제목 왼쪽, 범례와 칩 오른쪽. 좁아지면 **접힌다**(`flex-wrap`). */}
      <header
        className={`${PANEL_HEAD} flex-wrap border-b border-[var(--color-hairline)] py-1`}
        style={{ minHeight: 'var(--row-head)' }}
      >
        <h2 className="text-strong whitespace-nowrap">{title}</h2>
        {actions}
        <span className="text-label ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
          {series.map((s) => (
            <span key={s.id} className="flex items-center gap-1 whitespace-nowrap">
              <span
                aria-hidden
                className="inline-block"
                style={{
                  width: 'var(--spacing-2)',
                  height: 'var(--chart-stroke)',
                  background: seriesColor(s.id),
                }}
              />
              <span className="text-[var(--color-fg-secondary)]">
                {s.label}
                {s.axis === 'R' ? ' (R)' : ''}
              </span>
            </span>
          ))}
          {stale && (
            <span className="whitespace-nowrap text-[var(--color-accent)]">{stale.label}</span>
          )}
          <span className="sr-mono whitespace-nowrap text-[var(--color-fg-muted)]">
            {DEV_SOURCE.test(source) ? stripDevSource(source) : source}
          </span>
        </span>
      </header>

      {inner}
    </section>
  )
}
