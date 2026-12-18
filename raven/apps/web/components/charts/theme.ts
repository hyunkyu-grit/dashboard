import { bp, level, rate } from '@/lib/format'

/* 차트 규약 — **축·격자·막대폭·라벨이 사는 한 자리.**
 *
 * ⚠ **시계열 선은 이제 ECharts 가 그린다**(2026-11-03, 레인 H). `lightweight-charts` 를
 *   뗐다 — 까닭은 라이브러리가 투박해서가 아니라, 고칠 때마다 **기본값과 싸웠기** 때문이다
 *   (긴 단위 꼬리가 눈금 여덟 줄을 먹음 · 한국어 로캘 x축이 `일/2026년/3월/11` 로 섞임 ·
 *   고치니 양 끝 라벨이 잘림 · 가로 격자가 점선+연한 색이라 안 보임). 같은 싸움을 ECharts
 *   쪽에서는 이 파일이 **이미 끝내 놨다**(축선·격자·계열색 열하나·값 배지·단위 꼬리).
 * ★ **캔들·호가 스트리밍 테이프를 지을 때는 lightweight-charts 를 다시 본다.** 그쪽은
 *   `update()` 한 번에 마지막 봉만 다시 그리고 크로스헤어·창 이동이 내장이다 — 우리가
 *   뗀 까닭은 「선 그림」에 안 맞아서지 그 일에 안 맞아서가 아니다.
 *
 * 왜 한 자리인가: 앞판은 여섯 그림이 저마다 `grid: { left: 44, right: 12, ... }` 과
 * `fontSize: 11` 을 **베껴** 들고 있었다. 베낀 수는 갈린다 — 실제로 `grid.left` 가
 * 8·44·48·52 넷이었고 어느 쪽이 맞는지 화면에서는 알 수 없었다. 이 리포의 규칙이
 * 「넷을 짓고 축을 갈아 끼운다」이므로 축은 **갈아 끼울 수 있는 한 물건**이어야 한다.
 *
 * ── 오너 지적(2026-11-03)이 고친 것 ───────────────────────────────────────────
 * 「그림 그린듯이 나오고 금융 차트 같다는 감성이 하나도 없어요」. 재서 보니 까닭이 넷이다:
 *   ① **계열색 여덟이 전부 파랑 가족**이었고 수급 화면은 11분류를 쌓는다 ⇒ 한 덩어리.
 *   ② **축선·눈금이 아예 없었다** — 눈금 숫자가 그림 안에 떠 있었다.
 *   ③ **막대가 굵고 사이가 비었다** — 칸을 가르는 세로 줄이 없어 막대가 공중에 떴다.
 *   ④ 값 범위가 좁은데 높이는 고정이라 **빈 공간이 대부분**이었다.
 * 넷 다 여기서 고친다. 화면은 자료만 넘기고 생김새는 손대지 않는다.
 *
 * ── ⛔ 내가 찾은 조용한 결함 ─────────────────────────────────────────────────
 * ★★★ **라이트 테마의 계열색 여덟 중 다섯이 «존재하지 않았다».**
 *   Tailwind v4 는 `@theme` 의 변수를 **쓰이는 것만** 내보낸다. 그런데 차트는 이름을
 *   `--color-series-${i}` 로 **엮어서** 부르므로 Tailwind 가 글자로 볼 수 없다. 그래서
 *   소스에 글자 그대로 적힌 `--color-series-1`·`-3`·`-4` 셋만 살아남고 나머지는 CSS 에
 *   아예 안 실렸다. `getPropertyValue` 가 **빈 문자열**을 주고, ECharts 는 조용히
 *   **제 기본 팔레트**(초록 `#91cc75`·주황 `#fac858` …)로 떨어졌다.
 *   ⇒ 「계열색은 방향색과 겹치면 안 된다」는 규약이 **초록 막대로 깨져 있었고** 아무
 *     검사도 안 울었다(다크는 `[data-scheme]` 가 평범한 CSS 규칙이라 멀쩡했다 —
 *     **기본 테마에서만 깨져서** 더 안 보였다).
 *   고침: 계열색을 `@theme static` 블록으로 옮겨 **안 쓰여도 내보내게** 했다.
 *   ★ 이 자리에 다시 빠지지 않게 `readTokens()` 가 **못 푼 토큰을 세어 돌려준다** —
 *     조용히 기본색으로 떨어지는 대신 `missing` 이 수로 남는다(`theme.test.ts` 가 읽는다).
 */

/** 계열색 칸 수. `app/globals.css` 의 `--color-series-1..11` 과 **같아야 한다.**
 *  수급 화면이 11분류를 쌓는다 — 그게 이 수가 11인 까닭이다. */
export const SERIES_COUNT = 11

/** 글자 — Koyfin 실측(본문 12px/500 · 라벨 11px/500 · 작은 것 9px/700)을 따른다. */
export const CHART_FONT = {
  axis: 11,
  tooltip: 12,
  badge: 10,
  micro: 9,
  weightBody: 500,
  weightStrong: 600,
} as const

export type ChartTokens = {
  ink: string
  secondary: string
  muted: string
  hair: string
  strong: string
  card: string
  surface2: string
  bg: string
  popover: string
  font: string
  accent: string
  /** 좋/나쁨 색 — **값은 `theme/direction.css` 에만 산다.** 여기는 이름으로 읽을 뿐이고
   *  hex 를 적지 않는다(가드가 적힌 hex 를 잡는다).
   *  ⚠ 계열색이 아니다. 「우리에게 좋은가」가 정해지는 그림(트리맵 `good='up'|'down'`)에서만
   *  쓴다 — 분류를 가르는 데 쓰면 「외국인 순매수」가 손익 판단으로 읽힌다. */
  good: string
  bad: string
  series: string[]
  /** 선 두께 — `app/globals.css` 의 그림 치수 램프(`--chart-stroke*`)에서 온다.
   *  ⚠ 여기 수를 적지 않는다. 앞판은 `lineStyle: { width: 2 }` 와 `1.25` 를 부품마다
   *  박아 뒀고, **1.25 는 어느 램프에도 없는 수**였다(2026-11-04 실측). */
  stroke: number
  strokeThin: number
  /** 마디 점의 **반지름**(`--chart-dot`). 지름은 이 값의 두 배다 — `CURVE_SYMBOL`. */
  dot: number
  /** 못 푼 토큰 이름들. **비어 있어야 한다** — 하나라도 있으면 그 계열은 ECharts
   *  기본 팔레트(초록·주황)로 떨어져 방향색 규약을 깬다. */
  missing: string[]
}

/** 토큰을 **한 번 풀어** 넣는다. 캔버스는 CSS 변수를 못 읽는다.
 *  ⚠ 반드시 `useEffect` 안에서 부른다(`document` 를 만진다). */
export function readTokens(): ChartTokens {
  const cs = getComputedStyle(document.documentElement)
  const missing: string[] = []
  const v = (name: string, fallback: string): string => {
    const got = cs.getPropertyValue(name).trim()
    if (!got) {
      missing.push(name)
      return fallback
    }
    return got
  }
  /** `12px` → `12`. 못 읽으면 `missing` 에 남기고 폴백을 쓴다 — 색과 같은 규칙이다. */
  const px = (name: string, fallback: number): number => {
    const got = cs.getPropertyValue(name).trim()
    const n = Number.parseFloat(got)
    if (!got || !Number.isFinite(n)) {
      missing.push(name)
      return fallback
    }
    return n
  }
  const series: string[] = []
  for (let i = 1; i <= SERIES_COUNT; i++) {
    /* 폴백은 **잉크**다. 틀린 색으로 그리더라도 「초록 막대」는 안 만든다 —
     * 초록·빨강은 좋/나쁨 전용이고, 조용히 그 뜻을 빌려 쓰면 수를 거꾸로 읽는다. */
    series.push(v(`--color-series-${i}`, cs.getPropertyValue('--color-fg').trim() || '#27272a'))
  }
  return {
    ink: v('--color-fg', '#27272a'),
    secondary: v('--color-fg-secondary', '#52525b'),
    muted: v('--color-fg-muted', '#6f6f78'),
    hair: v('--color-hairline', '#e1e1e5'),
    strong: v('--color-line-strong', '#d4d4d8'),
    card: v('--color-card', '#ffffff'),
    surface2: v('--color-surface-2', '#eaeaec'),
    bg: v('--color-bg', '#f4f4f5'),
    popover: v('--color-popover', '#ffffff'),
    font: v('--font-sans', 'system-ui, sans-serif'),
    accent: v('--color-accent', '#0054cc'),
    /* 폴백이 **잉크**다 — 못 읽었을 때 초록·빨강을 지어내면 없는 판단이 화면에 선다. */
    good: v('--sr-good', cs.getPropertyValue('--color-fg').trim() || '#27272a'),
    bad: v('--sr-bad', cs.getPropertyValue('--color-fg').trim() || '#27272a'),
    series,
    /* ★ 이름을 **글자 그대로** 적는 것이 중요하다. Tailwind v4 는 `@theme` 변수를 «쓰이는
       것만» 내보내고, 엮어서 부르면 글자로 못 본다 — 계열색 다섯이 그렇게 사라진 적이 있다
       (이 파일 머리의 실측). 여기 적힌 세 이름이 그 변수들을 CSS 에 살려 둔다. */
    stroke: px('--chart-stroke', 2),
    strokeThin: px('--chart-stroke-thin', 1),
    dot: px('--chart-dot', 3),
    missing,
  }
}

/* ⛔ **ECharts 옵션을 짓던 조각들을 지웠다 — 2026-11-09.**
 *
 * `seriesStyle`(decal) · `axisLabel` · `categoryAxis` · `valueAxis` · `chartGrid` ·
 * `tooltipBox` · `zeroLine` · `timeAxis` · `localMidnight` 아홉이다. 전부 **ECharts 의
 * 옵션 객체 모양**이었고, 마지막 ECharts 그림(`Scatter`·`DivergingStack`·`Treemap`)이
 * 같은 날 visx 로 가거나 지워져 **부르는 곳이 0** 이 됐다.
 *
 * ★ **재서 나온 수는 한 자리도 안 버렸다.** 그 조각들이 들고 있던 것은 전부 아래에
 *   남아 있고 두 라이브러리가 같이 쓴다:
 *     격자 잉크 → `GRID_INK` · `gridInk(t)`   0 선 꼴 → `ZERO_DASH`
 *     축 글자    → `CHART_FONT` + `.sr-axis`   여백    → `axisGutter`
 *     눈금 자리  → `axisTicks` · `valueExtent` · `stackExtent` · `tickDigits`
 *     막대 폭    → `barBand`                   뜨는 글자 → `components/charts/ChartTip.tsx`
 * ⚠ `localMidnight`(ymd → 현지 자정)도 같이 갔다 — ECharts 시간축이 현지시각이라 필요했던
 *   변환이고, `lightweight-charts` 는 `YYYY-MM-DD` 글자를 그대로 받는다(`RangeTabs`).
 * 되살릴 일이 있으면 `git log` 에서 이 커밋을 꺼내라. */

export const seriesColor = (t: ChartTokens, i: number): string =>
  t.series[i % SERIES_COUNT] as string

/**
 * **농도 램프의 색** — 히트맵·트리맵이 「세기」를 말할 때 쓰는 단 하나의 색.
 *
 * 왜 계열색에서 고르나: 램프는 **수준**을 말하지 분류를 말하지 않으므로 색이 하나면 된다.
 * 강조색(`--color-accent`)은 **구조 전용**이라 쓸 수 없고(선택·포커스와 못 가른다),
 * 방향색은 좋/나쁨이라 쓸 수 없다. 남는 것이 계열색이고, 그중 **두 테마에서 다 밝은
 * 쪽으로 자라는** 파랑을 고른다 — 1번은 2026-11-03 부터 갈색이라 농도가 「진흙」이 된다.
 *
 * ⚠ 숫자가 아니라 **이름으로** 부른다. 「왜 하필 9번인가」가 코드에 적혀 있어야
 *   다음 사람이 아무 번호로나 바꾸지 않는다.
 * ⚠ 값을 여기 적지 않는다 — 정본은 `app/globals.css` 다. `theme.test.ts` 가 적힌 hex 를
 *   잡는다(실제로 이 주석에 값을 적었다가 빨개졌다).
 */
export const RAMP_INDEX = 8 // 0-based ⇒ `--color-series-9`
export const rampColor = (t: ChartTokens): string => seriesColor(t, RAMP_INDEX)

/* ── 축 ───────────────────────────────────────────────────────────────────── */

/**
 * 격자선의 **잉크** — 재서 정한 하나.
 *
 * ⛔ [OWNER 2026-11-04] 「격자선 없애고」. **재 보니 코이핀에 격자가 있다.** 저쪽 그림을
 *   화소로 훑었다(`scratchpad/gridruler.py` — 한 가로줄의 배경 대비 채널 평균 차를 1px 로
 *   환산):
 *
 *   | 그림 | 가로 | 세로 | 1px 환산 잉크 |
 *   |---|---|---|---|
 *   | 코이핀 `CURV`(082719) | **7줄** | **12줄** | **19.0/255 = 불투명도 0.074** |
 *   | 코이핀 `GM`(082443) | 16줄+0선 | 12줄 | 18.1/255 (0선만 **36.9**, 점선) |
 *   | 코이핀 `G`(082409) | 2줄 | 11줄 | 4.2/255 — 거의 0 |
 *   | 우리 `curve/curve` 앞판 | 7줄 | 12줄 | 21.6 / 26.2 |
 *
 *   ⇒ **「저쪽은 0」이 틀렸다.** 줄 수는 7↔7 · 12↔12 로 **같고**, 잉크도 19 ↔ 21.6 이라
 *     15% 차다. **격자는 「못생김」의 까닭이 아니었다.** 재서 남은 까닭은 셋이다:
 *     ① 가로가 **점선**이라 같은 잉크로도 어수선함 ② **마디 점이 선보다 작아**(4px 점이
 *     2px 선에 묻힘) 커브에 마디가 없어 보임 ③ 선 폭이 **램프 밖 1.25** 라 두꺼움.
 *     («캔버스라 번진다»도 의심했는데 재 보니 아니었다 — `render.ts` 머리에 수가 있다.)
 *
 * ★ 그래서 **끄지 않고 저쪽 잉크에 맞춘다.** 점선을 실선으로 바꾸면(코이핀은 실선) duty 가
 *   사라져 잉크가 `--color-hairline` 의 28.7(라이트, 흰 패널 위)로 **올라간다** ⇒ 그대로
 *   두면 더 진해진다. 19.0 ÷ 28.7 = 0.66 — 이 수는 취향이 아니라 **나눗셈**이다.
 * ⚠ 다크는 기준 그림이 없다(코이핀 12장이 전부 라이트). 토큰이 테마를 들고 있으므로 같은
 *   비율을 쓴다 — `#113566` ÷ `#00204d` 에서 21 × 0.66 ≈ 13.9 다. 재면 바꿀 자리다.
 */
export const GRID_INK = 0.66

/** 격자 **색** — 헤어라인 토큰에 `GRID_INK` 를 섞는다.
 *
 * ★ 한 벌로 둔다. `lightweight-charts` 는 ECharts 와 달리 `opacity` 를 따로 안 받아
 *   **색에 섞어** 줘야 하는데, 그 셈을 부품마다 적으면 어느 날 한쪽만 고쳐진다
 *   (앞판이 색 파서를 `Surface`·`Treemap` 에 베껴 뒀던 그 자리와 같은 병).
 *   ⇒ ECharts 쪽은 `opacity: GRID_INK` 를, LWC 쪽은 이 함수를 쓴다. **수는 하나다.** */
export function gridInk(t: ChartTokens): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(t.hair.trim())
  if (!m) return t.hair
  const [r, g, b] = [1, 2, 3].map((k) => Number.parseInt(m[k] as string, 16))
  return `rgba(${r}, ${g}, ${b}, ${GRID_INK})`
}

/** 0 선만 **점선**이다 — 코이핀 `GM`(082443) 에서 0 선 잉크가 36.9 로 격자의 두 배이고
 *  1px 점·1px 틈이다. 격자가 아니라 **기준**이라 눈에 걸려야 한다. */
export const ZERO_DASH: [number, number] = [1, 1]

/**
 * 눈금 라벨의 **소수 자리** — 자료의 폭이 정한다.
 *
 * ⛔ 실측 2026-11-03: 산점도의 x 눈금을 `toFixed(0)` 으로 박아 뒀는데, 호가 스프레드가
 *   0~2bp 라 눈금이 **`0 0 0 1 1 1`** 로 섰다. 여섯 칸 중 다섯이 같은 글자다 — 축이
 *   있으나 마나이고, 그림은 멀쩡해 보인다. 폭이 좁으면 자리를 늘려야 한다.
 * ⚠ 위로도 막는다 — 억원짜리 축에 소수 두 자리를 붙이면 라벨이 그림을 먹는다.
 */
export function tickDigits(span: number | null | undefined): number {
  if (span == null || !Number.isFinite(span) || span <= 0) return 2
  if (span < 1) return 2
  if (span < 10) return 1
  return 0
}

/* ── 막대 ─────────────────────────────────────────────────────────────────── */

/**
 * 막대 폭 — **칸 수가 정한다.**
 *
 * 앞판은 어디서나 `barMaxWidth: 28` 이었다. 칸이 11개면 띠가 110px 라 막대 28 에 빈
 * 자리가 82 다(오너: 「굵고 간격이 넓다」). 칸이 26개면 같은 28 이 거의 붙어 선다.
 * 즉 **고정값은 두 경우 다 틀린다.** 띠의 비율로 잡고 상한만 둔다.
 *
 *   칸이 적다(≤14) → 띠의 50% · **상한 25px** — 세로 격자가 자리를 말한다
 *   칸이 많다      → 띠의 78%             — 붙여 세워 면으로 읽는다
 *
 * ★ 25px 과 78% 는 **실측에서 왔다**(Valley 전수조사 2026-11-03: 막대 폭 25px · 그룹 내
 *   막대/피치 86% · 단일 계열 74%). 두 수가 어긋나 보이는데 아니다 — 저쪽은 띠가 29px 라
 *   74% 가 곧 21px 이다. **상한은 절대 치수로, 비율은 띠가 좁을 때로** 나눠 쓰면 둘이
 *   같은 그림을 가리킨다. 칸이 열하나면 띠가 104px 라 74% 는 77px 짜리 덩어리가 된다.
 *
 * ★ 2026-11-09 — **글자가 바뀌고 수는 그대로다.** ECharts 를 뗄 때 `barSizing`(ECharts 의
 *   `barCategoryGap`·`barMaxWidth`)을 `barBand`(visx `scaleBand` 의 `padding` + 상한)로
 *   옮겼다. 「띠의 50%」는 `scaleBand` 에서 `padding: 0.5` 와 **같은 말**이고(둘 다 피치
 *   대비 빈자리의 비율이다) 상한 25px 은 그대로다. 재서 나온 세 수(50·22·12 와 25)를
 *   한 글자도 안 바꿨다 — 바꾼 것은 그 수를 **누가 읽나**뿐이다.
 */
export function barBand(n: number): { padding: number; maxWidth: number | null } {
  if (n <= 14) return { padding: 0.5, maxWidth: 25 }
  if (n <= 40) return { padding: 0.22, maxWidth: null }
  return { padding: 0.12, maxWidth: null }
}

/* ── 값 범위 ──────────────────────────────────────────────────────────────── */

/**
 * 눈금 간격 하나를 고른다 — 「1 · 2 · 2.5 · 5 · 10」 자리.
 *
 * ⛔ 첫 판은 **양 끝을 따로** 「자릿수 올림」 했다. 그러면 3,330 이 4,000 으로 올라가고
 *   −1,540 이 −2,000 으로 내려가, 자료가 4,000 폭인데 축이 8,000 이 된다 — 오너가 지적한
 *   「빈 공간이 대부분」을 **고치려다 절반만 고친 꼴**이었다(실측: 수급 테너 판에서 축이
 *   −4,000~4,000 이고 자료는 −1,300~2,700 이었다).
 *   ⇒ 고침은 **간격을 먼저 고르고 그 배수로 끊는 것**이다. 축의 두 끝이 같은 자를 쓴다.
 */
function tickStep(span: number, target: number): number {
  if (!(span > 0)) return 1
  const raw = span / target
  const e = 10 ** Math.floor(Math.log10(raw))
  const m = raw / e
  /* 「1 · 1.5 · 2 · 2.5 · 5 · 10」만 쓴다 — 3·4·6 은 눈금 라벨이 3,000 / 6,000 / 9,000 처럼
   * 읽는 데 한 번 더 세게 만든다. */
  return (m <= 1 ? 1 : m <= 1.5 ? 1.5 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * e
}

/** 눈금 몇 칸을 목표로 하나. 176px 그림에 다섯이면 48px 에 한 줄이다(Koyfin 실측과 같은 밀도).
 *  ⚠ **이 수가 축의 헐거움을 정한다.** 두 끝을 간격의 배수로 끊으므로 축은 최악의 경우
 *  자료 폭의 `1 + 2/TICKS` 배다 — 다섯이면 1.4. 더 빡빡하게 하려면 눈금을 늘려야 하고,
 *  그러면 격자가 그림보다 촘촘해진다. 산수가 그렇지 고르기 나름이 아니다. */
export const AXIS_TICKS = 5

/** 자료 끝과 축 끝 사이에 두는 숨구멍. 가장 큰 막대가 천장에 닿아 있으면 「잘린 것」처럼 보인다. */
export const AXIS_PAD = 0.04

/** 축이 자료보다 넓어질 수 있는 **최대 배수.** 산수로 정해지는 수다 —
 *  양쪽에 `AXIS_PAD` 를 주고 두 끝을 간격(≈ 자료폭 / `AXIS_TICKS`)의 배수로 끊으므로
 *  최악이 `1 + 2·PAD + 2/TICKS` 다. 검사가 이 수를 단언한다. */
export const AXIS_SLACK_MAX = 1 + 2 * AXIS_PAD + 2 / AXIS_TICKS

/**
 * 값축 범위 — **자료가 그림을 채우게.**
 *
 * 오너 지적 ④ 「값 범위가 좁아 빈 공간이 대부분」. ECharts 기본은 0 을 끼우고 자리를
 * 넉넉히 잡아서, 연도별 수급처럼 아래쪽이 거의 비는 그림에서 막대가 윗동네에 몰린다.
 *
 * 규칙 둘:
 *   · 자료가 한쪽 부호뿐이면 **0 을 붙여 둔다**(막대는 0 에서 자란다).
 *   · 양쪽에 있으면 둘 다 4% 띄우고 **같은 눈금 간격의 배수**로 끊는다 — 0 이 가운데가
 *     아니어도 좋다. 억지로 대칭을 만들면 작은 쪽이 보이지 않는다.
 *
 * `null` 은 **못 잰 것**이라 세지 않는다(0 으로 치면 범위가 0 쪽으로 끌린다).
 *
 * ⛔⛔ **막대 전용이다. 선·수준 축에 쓰지 마라.**
 *   0 을 붙이는 규칙 때문에 3.35~4.02% 커브가 **0~4.5% 축**에 그려져 윗동네에 납작하게
 *   눕는다 — 이 파일이 두 군데서 경고하는 바로 그 「커브가 평평한 직선으로 보인다」를
 *   내가 **고치는 쪽에서 다시 만들었다**(2026-11-03 실측, 매크로 8개국 판에서 잡혔다).
 *   ⇒ 선·수준은 ECharts 의 `scale: true` 가 맞다. 거기는 ECharts 가 0 을 안 끼운다.
 *   ⇒ **「빈 공간」은 막대 축의 병이지 선 축의 병이 아니었다.** 고칠 자리를 넓게 잡으면
 *     안 아픈 데를 수술한다.
 */
export function valueExtent(
  values: readonly (number | null | undefined)[],
  opts: {
    /**
     * 0 을 축에 **끼울** 것인가.
     *   · `'auto'`(기본) — 자료가 한쪽 부호뿐이면 그쪽 끝을 0 에 붙인다. **막대**의 규칙이다
     *     (막대는 0 에서 자라므로 0 이 없으면 길이가 거짓말을 한다).
     *   · `'never'` — 자료 둘레만 잡는다. **선·수준**의 규칙이다. 3.35~4.02% 커브에
     *     0 을 끼우면 커브가 윗동네에 납작하게 눕는다.
     */
    zero?: 'auto' | 'never'
    target?: number
  } = {},
): { min: number; max: number; interval: number } | null {
  const target = opts.target ?? AXIS_TICKS
  const zero = opts.zero ?? 'auto'
  let lo = Number.POSITIVE_INFINITY
  let hi = Number.NEGATIVE_INFINITY
  for (const v of values) {
    if (v == null || !Number.isFinite(v)) continue
    if (v < lo) lo = v
    if (v > hi) hi = v
  }
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return null

  if (lo === hi) {
    /* 값이 하나뿐이면 폭이 0 이다 — 그 수를 가운데 두고 ±10% 를 준다.
     * ⚠ 여기서 자릿수 올림을 쓰면 **안 된다.** 양 끝이 같은 자리로 올라가 폭이 도로 0 이
     *   된다(`[7,7,7]` → `{min:8, max:8}`). `theme.test.ts` 가 잡은 자리다. */
    const pad = Math.abs(lo) * 0.1 || 1
    const step = tickStep(2 * pad, target)
    return { min: lo - pad, max: hi + pad, interval: step }
  }

  /* 막대는 0 에서 자란다 — 한쪽 부호뿐이면 그쪽 끝을 0 에 **붙여 둔다.**
   * 선은 그러면 안 된다(`zero: 'never'`). */
  const anchorLo = zero === 'auto' && lo >= 0
  const anchorHi = zero === 'auto' && hi <= 0
  const baseLo = anchorLo ? 0 : lo
  const baseHi = anchorHi ? 0 : hi
  const pad = (baseHi - baseLo) * AXIS_PAD
  const step = tickStep(baseHi - baseLo, target)
  /* 두 끝이 **같은 자**의 배수다 — 따로 올리면 축이 자료의 두 배가 된다. */
  const min = anchorLo ? 0 : Math.floor((baseLo - pad) / step) * step
  const max = anchorHi ? 0 : Math.ceil((baseHi + pad) / step) * step
  return { min, max, interval: step }
}

/**
 * 쌓은 막대의 위·아래 끝 — 발산 스택은 **같은 부호끼리** 쌓으므로 양수 합과 음수 합이
 * 칸의 두 끝이다. 합계 마커까지 같이 봐야 마커가 그림 밖으로 안 나간다.
 */
export function stackExtent(
  series: readonly { values: readonly (number | null)[] }[],
  totals?: readonly (number | null)[],
  n = 0,
): { min: number; max: number; interval: number } | null {
  const ends: (number | null)[] = []
  const count = n || Math.max(0, ...series.map((s) => s.values.length))
  for (let i = 0; i < count; i++) {
    let pos = 0
    let neg = 0
    let seen = false
    for (const s of series) {
      const v = s.values[i]
      if (v == null || !Number.isFinite(v)) continue
      seen = true
      if (v > 0) pos += v
      else neg += v
    }
    if (!seen) continue
    ends.push(pos, neg)
  }
  for (const t of totals ?? []) ends.push(t ?? null)
  return valueExtent(ends)
}

/**
 * 축 눈금의 **자리들** — `valueExtent`·`stackExtent` 가 돌려준 범위를 눈금 목록으로.
 *
 * ★ ECharts 는 `{min, max, interval}` 을 주면 눈금을 **제가** 깔았다. visx 는 그릴 자리를
 *   우리가 주므로 그 깔기를 여기 한 벌로 둔다 — 두 그림이 각자 깔면 같은 축이 화면마다
 *   다른 눈금을 갖는다.
 * ⚠ `interval` 의 배수만 찍는다(`tickStep` 이 고른 「1·1.5·2·2.5·5·10」 자리).
 * ⚠⚠ **부동소수를 눈금 라벨로 흘리지 않는다.** 더하기로 세면 0.1 을 열 번 더해 0.9999… 가
 *   되고, 곱셈도 `3 × 0.1 = 0.30000000000000004` 다. 둘 다 `0.30000000000000004` 라는
 *   눈금 글자를 만든다 — `toPrecision(12)` 로 **자리를 끊어** 수를 돌려준다(12자리는
 *   우리 축의 어느 값보다 길다: 억원 일곱 자리에 소수 둘이 최악이다).
 */
export function axisTicks(
  ext: { min: number; max: number; interval: number } | null | undefined,
): number[] {
  if (!ext || !(ext.interval > 0)) return []
  const out: number[] = []
  const k0 = Math.ceil(ext.min / ext.interval - 1e-9)
  const k1 = Math.floor(ext.max / ext.interval + 1e-9)
  /* 눈금이 수백 개가 되는 것은 범위나 간격이 망가진 것이다 — 그림을 먹기 전에 끊는다. */
  if (k1 - k0 > 200) return []
  for (let k = k0; k <= k1; k++) out.push(Number((k * ext.interval).toPrecision(12)))
  return out
}

/* ⚠ 축 글자 폭을 재는 `AXIS_UNIT_PX`·`axisGutter` 는 **이 파일 아래쪽**에 있다 —
   `textUnits`·`UNIT_PX` 가 거기 살고, 여기서 부르면 모듈 평가 때 TDZ 로 터진다. */

/** 글자 한 조각이 놓일 자리. `placeLabels` 가 이 상자들을 겹치지 않게 민다. */
export type LabelBox = { x: number; y: number; w: number; h: number }

/**
 * 산점의 **이름표 자리** — 2차원으로 흩어진 글자를 겹치지 않게 민다.
 *
 * ⛔ 왜 한 세로줄짜리 셈으로 안 되나: 그런 셈은 x 가 같은 글자(배지·점 라벨)만 푼다.
 *   산점은 x 도 자유라 x 가 다른 점의 이름표를 같은 줄로 묶으면 엉뚱하게 민다 —
 *   (그 세로줄 셈 `stackColumn` 은 LWC 가 제 손으로 끝 배지를 그리게 되어 소비자가 0 이
 *   됐고 2026-11-10 에 뗐다. `git log` 에서 꺼낼 수 있다.)
 *   `guards/chart-render.test.ts` 의 「겹침 원장」이 그 까닭으로 `Scatter` 를 **못 고친
 *   것**으로 적어 뒀다.
 * ★★★ 그 원장이 2026-11-09 에 닫혔다. ECharts 의 `labelLayout.moveOverlap` 은 밀 자리가
 *   없으면 **조용히 숨겼고**(3bp 차 배지 넷 중 셋만 보였다) 숨은 이름표는 「그 점이 없다」로
 *   읽힌다. 이제 우리가 그리므로 **하나도 안 숨긴다** — 밀 자리가 없는 날에도 겹쳐 둔다.
 *   겹친 글자는 읽기 어렵지만 「없는 점」은 **거짓**이다. 둘은 같은 등급이 아니다.
 *
 * 규칙 넷:
 *   ① 위에서부터 내려오며, **가로로 겹치는** 먼저 놓인 상자 아래로 민다
 *   ② 띠(`top`~`bottom`) 밖으로 나가면 띠 안으로 되민다
 *   ③ 밀기는 놓인 상자 수만큼만 돈다 — 원리상 멈춘다
 *   ④ **버리는 상자가 없다.** 돌려주는 배열의 길이가 받은 길이와 같다
 */
export function placeLabels(
  boxes: readonly LabelBox[],
  top: number,
  bottom: number,
): number[] {
  const dy = boxes.map(() => 0)
  const order = boxes
    .map((b, i) => ({ i, b }))
    .sort((a, z) => a.b.y - z.b.y || a.i - z.i)
  const placed: LabelBox[] = []
  for (const { i, b } of order) {
    let y = b.y
    for (let guard = 0; guard <= placed.length; guard++) {
      const hit = placed.find(
        (p) => p.x < b.x + b.w && b.x < p.x + p.w && p.y < y + b.h && y < p.y + p.h,
      )
      if (!hit) break
      y = hit.y + hit.h
    }
    if (y + b.h > bottom) y = Math.max(top, bottom - b.h)
    if (y < top) y = top
    placed.push({ x: b.x, y, w: b.w, h: b.h })
    dy[i] = y - b.y
  }
  return dy
}

/* ── 색 셈 — 읽히는 글자색 고르기 ─────────────────────────────────────────── */

export type Rgb = [number, number, number]

/** `#rgb`·`#rrggbb`·`rgb(r g b)`·`rgb(r, g, b)` → 숫자 셋. 못 읽으면 `null` —
 *  **검정으로 떨어지지 않는다**(검정 칸은 결함처럼 보이지 않아서 아무도 못 본다).
 *  ⚠ 앞판은 이 함수가 `Surface.tsx` 와 `Treemap.tsx` 에 **복사돼** 있었다. 베낀 코드는
 *  갈린다 — 한 벌로 둔다. */
export function parseRgb(raw: string): Rgb | null {
  const s = (raw ?? '').trim()
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s)
  if (hex) {
    const h = hex[1] as string
    const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h
    return [
      Number.parseInt(full.slice(0, 2), 16),
      Number.parseInt(full.slice(2, 4), 16),
      Number.parseInt(full.slice(4, 6), 16),
    ]
  }
  const rgb = /rgba?\(([^)]+)\)/i.exec(s)
  if (rgb) {
    const parts = (rgb[1] as string).split(/[,\s/]+/).filter(Boolean).slice(0, 3).map(Number)
    if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) return parts as Rgb
  }
  return null
}

const toLinear = (c: number): number => {
  const v = c / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}

export function relLuminance(c: Rgb): number {
  const [r, g, b] = c.map(toLinear) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relLuminance(a)
  const lb = relLuminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/**
 * 바탕 위에 **읽히는** 잉크를 고른다 — 후보 중 대비가 가장 큰 것.
 *
 * ⛔ 첫 판은 「농도가 0.55 를 넘으면 패널색」이라는 **자리로** 골랐다. 틀렸다 —
 *   라이트 테마의 램프는 흰색에서 하늘색으로 가는데 하늘색은 **끝까지 밝아서** 흰 글씨가
 *   안 읽힌다. 실측 2026-11-03: 조각 열 중 **넷이 4.5 미만**이었고 최악이 **1.87** 이었다.
 *   ⇒ 「어디쯤인가」가 아니라 **「실제로 읽히나」**를 물어야 한다. 그건 재면 되는 것이고,
 *     재는 쪽이 바탕색을 이미 들고 있다. 자리로 어림한 것이 애초에 이상한 일이었다.
 */
export function readableOn(background: string, candidates: readonly string[]): string {
  const bg = parseRgb(background)
  const first = candidates[0] ?? '#000000'
  if (!bg) return first
  let best = first
  let bestRatio = -1
  for (const c of candidates) {
    const rgb = parseRgb(c)
    if (!rgb) continue
    const r = contrastRatio(bg, rgb)
    if (r > bestRatio) {
      bestRatio = r
      best = c
    }
  }
  return best
}

/* ── 계열색 고르기 — **열하나 중 k개를 «가장 멀게»** ──────────────────────── */

/** CIE Lab. `theme.test.ts` 가 **제 복사본**으로 계열색 관문을 재는 것은 의도다(모듈이
 *  틀려도 검사는 틀리지 않아야 한다). 두 벌이 갈리지 않게 `theme.test.ts` 가 둘이 같은 값을
 *  내는지 한 줄로 대사한다. */
export function rgbToLab(rgb: Rgb): [number, number, number] {
  const [r, g, b] = rgb.map(toLinear) as Rgb
  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047
  const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b
  const z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883
  const f = (v: number) => (v > 216 / 24389 ? Math.cbrt(v) : (841 / 108) * v + 4 / 29)
  const [fx, fy, fz] = [f(x), f(y), f(z)]
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]
}

/** CIE76 ΔE — [OWNER] 「Lab 거리(CIE76 ΔE)로 재라」. */
export function deltaE76(a: string, b: string): number {
  const ra = parseRgb(a)
  const rb = parseRgb(b)
  if (!ra || !rb) return 0
  const [l1, a1, b1] = rgbToLab(ra)
  const [l2, a2, b2] = rgbToLab(rb)
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2)
}

/**
 * 색 `k` 개를 고르고 **순서까지 정한다.**
 *
 * [OWNER 2026-11-03] 「기본이 여덟이면 11색 중 여덟만 쓴다 — 고른 것끼리 ΔE 가 가장 먼
 * 조합으로 배정하라(지금처럼 1..n 순서로 주면 이웃이 붙어 선다)」.
 *
 * 왜 `1..k` 가 틀렸나: 열하나는 **열하나를 다 쓸 때** 최악 쌍이 ΔE 23 이 되도록 고른 벌이다
 * (`theme.test.ts` 의 관문). 그중 앞 여덟만 떼면 그 여덟 안에서 가장 가까운 쌍이 그대로
 * 남고, 안 쓰는 색 셋이 **벌려 줄 수 있었던 거리를 버린다.** 커브 화면이 등급 사다리를
 * 여덟 줄 겹쳐 그리는데, 그 중 둘이 붙어 보이면 등급 둘이 한 줄로 읽힌다.
 *
 * 어떻게: `C(11,k)` 를 **전수 탐색**해 최악 쌍 ΔE 가 가장 큰 조합을 고른다(k=5 에서
 * 462가지가 최대라 셈이 공짜다 — 어림할 까닭이 없다). 동점이면 쌍 거리의 합이 큰 쪽.
 * 고른 뒤 **이웃이 멀어지도록** 다시 늘어놓는다: 가장 먼 둘로 시작해, 다음은 **바로 앞
 * 색에서 가장 먼** 것을 붙인다(범례·배지가 그 순서로 서고, 스택은 그 순서로 맞닿는다).
 *
 * ⚠ 돌려주는 것은 **자리 번호**다(색 값이 아니다). 색을 못 읽은 테마에서도 번호는 쓸 수
 *   있어야 하고, 시험이 색 값을 넣어 이 함수만 따로 잴 수 있어야 한다.
 */
export function pickFarSubset(colors: readonly string[], k: number): number[] {
  const n = colors.length
  const want = Math.max(0, Math.min(Math.floor(k), n))
  if (want === 0) return []
  if (want === 1) return [0]
  if (want >= n) return order(colors, Array.from({ length: n }, (_, i) => i))

  const d: number[][] = colors.map((a) => colors.map((b) => deltaE76(a, b)))
  let best: number[] = []
  let bestWorst = -1
  let bestSum = -1
  const pick: number[] = []
  const walk = (start: number) => {
    if (pick.length === want) {
      let worst = Number.POSITIVE_INFINITY
      let sum = 0
      for (let i = 0; i < pick.length; i++) {
        for (let j = i + 1; j < pick.length; j++) {
          const v = d[pick[i] as number]?.[pick[j] as number] ?? 0
          sum += v
          if (v < worst) worst = v
        }
      }
      if (worst > bestWorst || (worst === bestWorst && sum > bestSum)) {
        bestWorst = worst
        bestSum = sum
        best = [...pick]
      }
      return
    }
    for (let i = start; i < n; i++) {
      pick.push(i)
      walk(i + 1)
      pick.pop()
    }
  }
  walk(0)
  return order(colors, best)
}

/** 고른 것들을 **이웃이 멀어지는** 순서로. 가장 먼 둘로 시작해 앞 색에서 가장 먼 것을 붙인다. */
function order(colors: readonly string[], idx: readonly number[]): number[] {
  if (idx.length <= 2) return [...idx]
  const d = (a: number, b: number) => deltaE76(colors[a] as string, colors[b] as string)
  let a = idx[0] as number
  let b = idx[1] as number
  let far = -1
  for (let i = 0; i < idx.length; i++) {
    for (let j = i + 1; j < idx.length; j++) {
      const v = d(idx[i] as number, idx[j] as number)
      if (v > far) {
        far = v
        a = idx[i] as number
        b = idx[j] as number
      }
    }
  }
  const out = [a, b]
  const left = idx.filter((x) => x !== a && x !== b)
  while (left.length > 0) {
    const prev = out[out.length - 1] as number
    let at = 0
    let bestD = -1
    for (let i = 0; i < left.length; i++) {
      const v = d(prev, left[i] as number)
      if (v > bestD) {
        bestD = v
        at = i
      }
    }
    out.push(left.splice(at, 1)[0] as number)
  }
  return out
}

/**
 * 계열 `n` 개에 줄 색 — **고른 것끼리 가장 먼 조합.**
 * `n` 이 색 수를 넘으면 **돌려 쓴다**(그 사실은 부르는 쪽이 글자로 적는다).
 */
export function seriesPalette(t: ChartTokens, n: number): string[] {
  const picked = pickFarSubset(t.series, n)
  if (picked.length === 0) return []
  if (n <= picked.length) return picked.slice(0, n).map((i) => t.series[i] as string)
  return Array.from({ length: n }, (_, i) => t.series[picked[i % picked.length] as number] as string)
}

/* ⛔ **칸 크기 셈(`sizeAreas`·`MAX_AREA_RATIO`·`SizeBasis`)을 지웠다 — 2026-11-09.**
 * 그것을 쓰는 그림은 `Treemap` 하나였고 그 부품을 지웠다(소비자 0 · 「트리맵은 우리
 * 여덟 개짜리 세계에서 빈 그림이 된다」는 캐논의 산수). 되살리려면 `git log` 에서
 * 이 자리를 꺼내라 — 셈과 시험이 한 커밋에 같이 들어 있다. */

/* ── 단위 ─────────────────────────────────────────────────────────────────── */

/**
 * **단위가 다른 계열을 한 축에 올리지 않는다.**
 *
 * 규약이 산문으로만 적혀 있었고, 그래서 두 번 깨졌다(국고 % 와 BSS bp 를 같이 그려
 * 커브가 평평한 직선이 됐다 — 2026-11-02 실측). 산문은 다음 사람이 안 읽는다.
 * **선별로 코드에 박는다** — 어기면 개발에서 던진다.
 */
/**
 * 계열 이름 끝의 `(…)` 를 **단위로 뗀다** — 화면들이 이미 그렇게 적고 있다
 * (`국고 2026-10-29 (%)` · `BSS (bp)` · `미국 (%)`). 없으면 단위가 빈 문자열이다.
 *
 * ★ 떼는 까닭은 **배지 때문**이다. 단위가 이제 값 뒤 꼬리(`3.74%`)로 붙으므로 이름에도
 *   `(%)` 가 남아 있으면 한 배지에 `국고 3Y (%) 3.74%` 처럼 같은 말이 두 번 선다.
 * ⚠ `CurveChart` 에 복사본(`unitOf`)이 있었다. 베낀 코드는 갈린다 — 한 벌로 둔다.
 */
export function splitUnit(name: string): { name: string; unit: string } {
  const m = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(name)
  if (!m) return { name: name.trim(), unit: '' }
  return { name: (m[1] ?? '').trim(), unit: (m[2] ?? '').trim() }
}

export function oneUnit(units: readonly string[], where: string): string {
  const uniq = [...new Set(units.filter((u) => u != null && u !== ''))]
  if (uniq.length > 1) {
    throw new Error(
      `${where}: 단위가 ${uniq.length}개 (${uniq.join(' · ')}) — 한 y축에 올릴 수 없다. 패널을 나눠라.`,
    )
  }
  return uniq[0] ?? ''
}

/** CJK 한 글자 = **1.75칸**(10px Paperlogy 어림). 한글은 라틴보다 넓다. */
const CJK = /[ᄀ-ᇿ⺀-鿿가-힯＀-￯]/
/** 한 칸의 화소. 배지 글자 10px 을 재서 나온 수다 — 지금 쓰는 곳은
 *  `AXIS_UNIT_PX` 하나다(배지 조각은 2026-11-10 에 뗐다). */
const UNIT_PX = 6.1

/** 글자의 **칸 수**. 한글은 라틴보다 넓어서 `length` 로 세면 「미국 4.912」가
 *  「USA 4.912」와 같은 폭이 되고, 좁게 잡은 쪽에서 글자가 그림 밖으로 잘린다 —
 *  잘림은 말줄임과 같은 등급의 읽기 결함이다. 그래서 CJK 한 글자를 **1.75칸**으로 센다.
 *  쓰는 곳은 `axisGutter`(홈통 폭) 와 `DivergingStack`·`Scatter` 의 축 자리셈이다. */
export function textUnits(s: string): number {
  let w = 0
  for (const ch of s) w += CJK.test(ch) ? 1.75 : 1
  return w
}

/** 축 글자 한 칸의 화소. `UNIT_PX`(10px 배지)를 축 글자 **11px** 로 늘린 값이다 —
 *  재서 나온 수는 6.1 하나이고 이것은 그 수의 `11/10` 이다. 새 수를 지어내지 않는다. */
export const AXIS_UNIT_PX = (UNIT_PX * CHART_FONT.axis) / CHART_FONT.badge

/**
 * 눈금 라벨이 먹는 **홈통 폭**(px).
 *
 * ⛔ ECharts 는 `outerBoundsContain: 'axisLabel'` 로 이 자리를 **제가** 비웠다. visx 는
 *   여백을 우리가 주므로, 안 세면 억원 일곱 자리(`-2,487,060`)가 그림 밖으로 잘린다 —
 *   잘림은 말줄임과 같은 등급의 읽기 결함이다(ECharts 쪽 `chartGrid` 머리에 그 경고가 있다).
 * 안쪽 여백 4 + 축선에서 띄우는 4 ⇒ +8. 상한은 배지 홈통과 같은 190 이다.
 */
export function axisGutter(texts: readonly string[]): number {
  const widest = texts.reduce((a, s) => Math.max(a, textUnits(s)), 0)
  return Math.min(190, Math.max(24, Math.ceil(widest * AXIS_UNIT_PX) + 8))
}

/**
 * 아래 축(`AxisBottom`)이 먹는 **세로 홈통** — 눈금 라벨 한 줄이 SVG 안에 다 들어오는 높이.
 *
 * ★★★ 왜 상수를 두나 — 2026-11-11 글자 가드 실측: visx 그림 둘(`DivergingStack` 20px ·
 *   `Scatter` 22px)이 바닥 여백을 **손으로** 적어 뒀고 **219건**의 축 라벨이 SVG 바닥 밖으로
 *   2~4px 나가 있었다(`clip-y`). SVG 뿌리는 UA 기본이 `overflow: hidden` 이라 **잘린다** —
 *   라벨의 글자 상자 아래 2px 는 받침(ㄹ·ㅂ)과 꼬리(g·p·y)가 사는 자리다.
 *   두 그림이 각자 수를 적으면 한쪽만 고쳐진다 ⇒ 한 자리에서 **식으로** 낸다.
 *
 * 식: visx 가 라벨을 `y = tickLength`(기본 8 · `hideTicks` 여도 그대로)에 `dy: 0.25em` 으로
 * 내려 세우고, 글자 상자 높이는 글꼴의 약 1.3배다 ⇒ 8 + 0.25·11 + 1.3·11 ≈ 25 → **26**.
 * ⚠ 값이 아니라 식이 정본이다 — `CHART_FONT.axis` 가 바뀌면 같이 움직인다.
 */
export const AXIS_BOTTOM_GUTTER = 8 + Math.ceil(CHART_FONT.axis * (0.25 + 1.3))

/**
 * `--chart-h-tight`(`app/globals.css`)의 **거울** — 브리핑 그림(`FitChart`)의 플롯 최소 높이.
 *
 * ⚠ 값은 CSS 가 정본이고 여기는 **베낀 수**다. 두 자리에 적으면 한 자리는 낡으므로
 *   `theme.test.ts` 가 CSS 를 읽어 **같은지 센다** — 어긋나면 빨갛다. 서버 부품이라 CSS 변수를
 *   렌더 때 못 읽어서 거울이 필요하다(`FitChart` 는 % 좌표이고 픽셀을 모른다).
 */
export const CHART_H_TIGHT_PX = 88

/**
 * 끝값 배지를 벌리는 **최소 틈(%)** — 배지 한 줄 높이를 플롯 **최소** 높이로 나눈 것.
 *
 * ★★★ 2026-11-11: `spreadLabels` 의 기본 8%(= 14px / 176px)는 **8px 글자 · 176px 패널** 가정
 *   이었다. 배지가 11px 로 오르고(오너 명세 「끝 배지 11」) 플롯 최소가 88px 라 8% = 7px 이
 *   돼 배지끼리 **8~10px 겹쳤다**(`today/home` 12건). 글자 줄(1.4em ≈ 15px)을 **가장 작을
 *   때의 플롯**으로 나누면 그보다 큰 플롯에서는 틈이 더 벌어질 뿐 좁아지지 않는다.
 */
export const END_BADGE_GAP_PCT = Math.ceil((100 * CHART_FONT.axis * 1.4) / CHART_H_TIGHT_PX)

/**
 * 마디 점의 **지름**. 코이핀 `CURV`(082719) 실측 **5px**(세로 run 분포의 봉우리;
 * 선은 2px 라 점이 선보다 커야 「마디」로 보인다 — 앞판은 4px 라 2px 선에 묻혔다).
 *
 * 램프에 5 가 없다. `--chart-dot`(3px) 을 **반지름**으로 읽어 지름 6 을 쓴다 — 램프 밖
 * 수를 지어내지 않으려는 선택이고 저쪽과 1px 차다. 5 를 쓰려면 램프부터 고쳐야 한다.
 */
export const markerSize = (t: ChartTokens): number => t.dot * 2

/**
 * 선 폭 토큰(px 수) → LWC 의 **`LineWidth`**(`1 | 2 | 3 | 4` 합집합).
 *
 * ★ 왜 함수가 필요한가: 우리 토큰은 `app/globals.css` 의 그림 치수 램프에서 읽은
 *   **수**이고, 라이브러리는 **합집합**을 받는다. 두 그림이 각자 `as LineWidth` 로
 *   누르면 어느 날 한쪽만 고쳐진다 ⇒ 좁히는 자리를 **한 곳**에 둔다.
 * ⛔ `as` 로 그냥 누르지 않는다 — 램프가 5 로 바뀌는 날 **조용히 잘못된 값**이
 *   라이브러리로 들어가고, 그림은 그려지는데 선이 안 보이는 식으로 어긋난다.
 *   1~4 밖이면 **개발에서 던진다**(램프를 고치면 여기도 고치라는 신호다).
 */
export function strokeWidth(px: number): 1 | 2 | 3 | 4 {
  const n = Math.round(px)
  if (n < 1 || n > 4) {
    const msg = `선 폭 ${px}px 는 lightweight-charts 의 LineWidth(1~4) 밖이다 — 램프(--chart-stroke*)를 고쳤으면 theme.ts::strokeWidth 도 같이 보라`
    if (process.env.NODE_ENV !== 'production') throw new Error(msg)
    console.error(msg)
  }
  return Math.min(4, Math.max(1, n)) as 1 | 2 | 3 | 4
}

/* ── 시간축 ───────────────────────────────────────────────────────────────── */

/**
 * x축 날짜 자 — **우리가 정한다.**
 *
 * ⛔ 기본값을 그대로 쓰면 한국어 로캘에서 `일 / 2026년 / 3월 / … / 11` 처럼 **자가 섞인다**
 *   (2026-11-03 실측, LWC 판). 코이핀은 `Dec 1 · Jan 2 · Feb 2` 로 **한 자**를 쓰고
 *   해가 바뀌는 칸만 도드라진다. 우리 자:
 *     해 바뀜(1월 1일) → `2026`   ·   달 첫날 → `3월`   ·   그 밖 → `11.03`
 */
export function timeTickLabel(ts: number | Date): string {
  const d = ts instanceof Date ? ts : new Date(ts)
  if (Number.isNaN(d.getTime())) return ''
  const m = d.getMonth() + 1
  const day = d.getDate()
  if (m === 1 && day === 1) return String(d.getFullYear())
  if (day === 1) return `${m}월`
  return `${m}.${String(day).padStart(2, '0')}`
}

/* ── 수 서식 — 단위가 고른다 ──────────────────────────────────────────────── */

/**
 * 축 눈금·배지의 수 서식. **`lib/format.ts` 한 곳**에서 온다.
 *
 * [OWNER 2026-11-03] 「금리는 필요없으면 안 띄우고 띄워야 하면 **3자리**까지 · bp 는
 * 필요없어도 **1자리**까지」. 그림이 `toFixed(digits)` 로 따로 세면 같은 수가 표와 그림에
 * 다르게 찍힌다 — 2026-11-03 에 `CurveChart`·`TimeSeries` 둘 다 그랬다.
 *
 *   `bp`      → `bp()`            3 → `3.0` · −12.5 → `(12.5)`
 *   `%`·빈칸  → `rate()`          3.740 → `3.74` · 4.000 → `4`
 *   그 밖     → `level(digits)`   원/달러·지수는 **자리를 고정**해야 눈금이 안 뜬다
 */
export function unitFormatter(
  unit: string | null | undefined,
  fallbackDigits?: number | null,
): (v: number) => string {
  const u = (unit ?? '').trim()
  if (/^bp$/i.test(u)) return (v: number) => axisMinus(bp(v))
  if (u === '' || u === '%') return (v: number) => axisMinus(rate(v))
  return fallbackDigits != null
    ? (v: number) => axisMinus(level(v, fallbackDigits))
    : (v: number) => axisMinus(rate(v))
}

/* 괄호를 빼기표로 되돌린다 — **지금은 아무것도 안 하는 그물**이다.
 *
 * ⚠⚠ **이 자리의 앞 판 주석은 거짓이었다**(2026-11-11 대사). 그 글은 「`bp()`·`rate()` 는
 *   표 셀의 자이고 **거기는 괄호가 맞다**」였는데, 괄호는 [OWNER 2026-11-05] 「어디서나
 *   마이너스」로 **리포에서 없어졌다**(2026-11-06 `accounting()`→`signed()`). 그 글을
 *   믿은 다음 사람은 표 셀에 괄호를 되살렸을 것이다 — 이 리포가 이름 붙인 결함
 *   (「글이 코드보다 낡으면 다음 사람이 글을 믿고 되돌린다」)이 **주석 넷에 있었다.**
 *
 * ★ 그래서 **함수는 남긴다.** 지금 입력에는 괄호가 없으니 정규식이 안 맞고 그대로
 *   돌려주는 **무동작**이지만, 누가 셀 서식기에 괄호를 되살리면 축은 여기서 막힌다.
 *   ⇒ 되살릴 수 없다는 것은 `lib/paren-probe.test.ts` 가 **출력으로** 지킨다(글이 아니라).
 *   ⛔ 지우지 않은 까닭이 그것이다 — 지우면 그물이 없어지고, 남겨 두는 값이 한 줄이다. */
function axisMinus(formatted: string): string {
  const m = /^\((.+)\)(.*)$/.exec(formatted)
  return m ? `-${m[1]}${m[2]}` : formatted
}

/** 축 눈금에 붙일 **짧은 기호**의 길이 한도. */
export const TICK_SUFFIX_MAX = 3

/**
 * 눈금·배지 뒤에 붙일 꼬리. **짧은 기호만**(`%`·`bp`).
 *
 * ⛔ 실측 2026-11-03: 긴 단위(`달러당 현지통화`)를 꼬리로 붙였더니 눈금 여덟 줄이 전부
 *   같은 말을 되풀이하고 폭 **160px** 를 먹고 값 배지와 겹쳤다. 코이핀 축은 `4.500%` 처럼
 *   짧은 기호뿐이고 긴 이름은 **아예 안 적는다**(패널 머리의 출처 한 줄이 그 일을 한다).
 */
export function tickSuffix(unit: string | null | undefined, override?: string | null): string {
  const s = (override ?? unit ?? '').trim()
  return s.length > 0 && s.length <= TICK_SUFFIX_MAX ? s : ''
}
