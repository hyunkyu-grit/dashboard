'use client'

import * as stylex from '@stylexjs/stylex'
import {HStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {MISSING} from '@/lib/format'
/*  ⚠ `Good`·`TONE_TEXT`·`toneOf` 를 더 안 들여온다 — 셋을 쓰던 자리가 **`toneInk` 하나**
    였고 그것이 공유 층으로 갔다(아래 ★). 안 지우면 biome 이 `--error-on-warnings` 로
    관문을 멈춘다. 이 파일의 `good?: 'up'|'down'|'none'` 프롭은 글자로 적혀 있어 `Good`
    타입이 필요 없다(그 자리는 FLOW 재건이 공유 타입으로 맞출 자리다). */
import {toneInk} from '@/src/ui/finance/semantics'

/* FLOW 모니터의 **작은 그림 넷** — 전부 인라인 SVG 한 조각이다.
 *
 * 왜 탭 안에 두나: [OWNER 2026-11-23] 「공유 키트는 이 판에서 안 건드린다」. 이웃 탭
 * (`cal/_DivergingBar.tsx`)에 비슷한 것이 있지만 **가로질러 import 하지 않는다** — 그쪽은
 * 「금리에 주는 압력」 축이고 여기는 「원화 채권 롱에 좋은가」 축이라 색의 뜻이 다르고,
 * 공유 키트로 올리는 일은 **공유 단계의 몫**이다(`docs/RULE_CHANGES.md` 2026-11-23 예고 ①).
 *
 * ★ 화면 규칙(`scripts/astryx-check.mjs`)이 막는 것은 `div·span·table…` 과 날 `style={{`·
 *   hex·px 다. SVG 도형은 그 목록에 없고, 치수는 **상수**이지 CSS 치수가 아니다
 *   (`app/(shell)/cal/_Spark.tsx` 가 같은 길을 쓴다 — 표 칸 안의 인라인 SVG).
 * ★★★ **그림만 있는 칸은 읽어 줄 글자가 없다** ⇒ 모두 `label` 을 받아 `aria-label` 로 달고,
 *   눈으로 읽을 수는 **옆 칸**이 적는다(그림 안에 수를 넣으면 값 관문이 「56.1%구리…」처럼
 *   읽는다 — `src/ui/data/PosBar.tsx` 의 그 사고).
 * ★ 색은 **좋/나쁨** 하나다(`toneOf`). 순매수는 초록 · 순매도는 빨강 · 대차 증가는 빨강
 *   (숏이 쌓인다) · 감소는 초록. 한 색의 농담으로 갈래를 가르지 않는다.
 */

const s = stylex.create({
  svg: {display: 'block'},
  cell: {minWidth: 0},
})

const INK = 'var(--color-border-emphasized)'
const FAINT = 'var(--color-border)'
const MUTED = 'var(--color-text-secondary)'


/* ── ① 발산 미니막대 — 창 하나 ───────────────────────────────────────────── */

export const BAR_W = 40
export const BAR_H = 16

/**
 * 0 을 가운데 둔 막대 하나. `fill` 은 **−1 … +1**(3σ 에서 끝)이고 셈은 `lib` 에 있다.
 * 끝을 넘는 값은 **끝에서 멈춘다** — 늘리면 옆 칸을 먹는다.
 */
export function MiniBar({
  fill,
  label,
  good = 'up',
}: {
  fill: number | null | undefined
  label: string
  good?: 'up' | 'down' | 'none'
}) {
  const half = BAR_W / 2
  if (fill == null || Number.isNaN(fill)) {
    return (
      <svg
        width={BAR_W}
        height={BAR_H}
        viewBox={`0 0 ${BAR_W} ${BAR_H}`}
        role="img"
        aria-label={`${label} ${MISSING}`}
        {...stylex.props(s.svg)}
      >
        <line x1={half} x2={half} y1={2} y2={BAR_H - 2} stroke={FAINT} />
      </svg>
    )
  }
  const span = Math.min(Math.abs(fill), 1) * half
  const ink = toneInk(fill, good)
  return (
    <svg
      width={BAR_W}
      height={BAR_H}
      viewBox={`0 0 ${BAR_W} ${BAR_H}`}
      role="img"
      aria-label={label}
      {...stylex.props(s.svg)}
    >
      <line x1={half} x2={half} y1={2} y2={BAR_H - 2} stroke={INK} />
      <rect
        x={fill >= 0 ? half : half - span}
        y={4}
        width={Math.max(span, 1)}
        height={BAR_H - 8}
        fill={ink}
      />
    </svg>
  )
}

/**
 * 창 셋을 한 칸에 — 막대 + 그 옆 수. 말풍선이 창 이름과 점수를 글자로 적는다.
 * ⚠ 수는 **SVG 밖**이다(값 관문이 읽는 글자라 그림 안에 넣으면 안 읽힌다).
 */
export function ScoreCell({
  fill,
  text,
  tip,
  good = 'up',
}: {
  fill: number | null | undefined
  text: string
  tip: string
  good?: 'up' | 'down' | 'none'
}) {
  return (
    <Tooltip content={tip}>
      <HStack gap={1} vAlign="center" hAlign="end" xstyle={s.cell}>
        <MiniBar fill={fill} label={tip} good={good} />
        <Text type="supporting" hasTabularNumbers>
          {text}
        </Text>
      </HStack>
    </Tooltip>
  )
}

/* ── ② 포지션 자 — −10 … +10, 점 둘 ──────────────────────────────────────── */

export const RULER_W = 108
export const RULER_H = 16

/**
 * 가운데가 0 인 고정 자. **찬 점 = 오늘 · 빈 점 = 일주일 전.**
 *
 * ⚠ 줄마다 제 1년 최대로 정규화한 수라 **두 줄의 +4.5 와 +3.4 는 계약 수로 못 견준다** —
 *   패널 ⓘ 가 그 말을 적는다.
 */
export function PosRuler({
  now,
  prev,
  scale = 10,
  label,
  tip,
}: {
  now: number | null | undefined
  prev: number | null | undefined
  scale?: number
  label: string
  tip: string
}) {
  const mid = RULER_W / 2
  const at = (v: number) => mid + (Math.max(-scale, Math.min(scale, v)) / scale) * (mid - 4)
  const y = RULER_H / 2
  return (
    <Tooltip content={tip}>
      <HStack gap={1} vAlign="center" hAlign="end" xstyle={s.cell}>
        <svg
          width={RULER_W}
          height={RULER_H}
          viewBox={`0 0 ${RULER_W} ${RULER_H}`}
          role="img"
          aria-label={label}
          {...stylex.props(s.svg)}
        >
          <line x1={2} x2={RULER_W - 2} y1={y} y2={y} stroke={FAINT} />
          <line x1={mid} x2={mid} y1={2} y2={RULER_H - 2} stroke={INK} />
          {prev == null || Number.isNaN(prev) ? null : (
            <circle cx={at(prev)} cy={y} r={3} fill="none" stroke={MUTED} />
          )}
          {now == null || Number.isNaN(now) ? null : (
            <circle
              cx={at(now)}
              cy={y}
              r={3.5}
              fill={toneInk(now)}
            />
          )}
        </svg>
        <Text type="supporting" hasTabularNumbers>
          {now == null || Number.isNaN(now) ? MISSING : (now >= 0 ? '+' : '-') + Math.abs(now).toFixed(1)}
        </Text>
      </HStack>
    </Tooltip>
  )
}

/* ── ③ 비율 자 — 0 … max, 1년 범위 띠 ────────────────────────────────────── */

/**
 * 왼쪽이 0 인 자. **회색 띠 = 1년 최저~최고 · 찬 점 = 오늘 · 빈 점 = 일주일 전.**
 * 띠를 못 그리면(관측 250 미만) 띠만 빠지고 점은 선다 — 수준은 아는 사실이다.
 */
export function RatioRuler({
  now,
  prev,
  band,
  max,
  label,
  tip,
  good = 'down',
}: {
  now: number | null | undefined
  prev: number | null | undefined
  band: {lo: number; hi: number} | null
  max: number
  label: string
  tip: string
  good?: 'up' | 'down' | 'none'
}) {
  const at = (v: number) => 2 + (Math.max(0, Math.min(max, v)) / max) * (RULER_W - 4)
  const y = RULER_H / 2
  return (
    <Tooltip content={tip}>
      <HStack gap={1} vAlign="center" hAlign="end" xstyle={s.cell}>
        <svg
          width={RULER_W}
          height={RULER_H}
          viewBox={`0 0 ${RULER_W} ${RULER_H}`}
          role="img"
          aria-label={label}
          {...stylex.props(s.svg)}
        >
          <line x1={2} x2={RULER_W - 2} y1={y} y2={y} stroke={FAINT} />
          {band == null ? null : (
            <rect
              x={at(band.lo)}
              y={y - 4}
              width={Math.max(at(band.hi) - at(band.lo), 1)}
              height={8}
              /*  ⚠ **`--color-background-secondary` 는 이 테마에 없다**(실측 2026-12-01)
                  — 없는 var 를 색으로 쓰면 `rgb(0,0,0)` 으로 풀려 띠가 **까맣게** 칠해진다
                  (`SeriesChart.tsx` 머리말의 그 덫 · 같은 날 `scan/mr` 에서 실제로 검은
                  점을 쟀다). 기준 띠는 회색이어야 하므로(§2.3) **있는 중립**으로 바꾼다
                  — `--color-background-muted` = `#f1f1f1`(실측). */
              fill="var(--color-background-muted)"
              stroke={FAINT}
            />
          )}
          {prev == null || Number.isNaN(prev) ? null : (
            <circle cx={at(prev)} cy={y} r={3} fill="none" stroke={MUTED} />
          )}
          {now == null || Number.isNaN(now) ? null : (
            <circle
              cx={at(now)}
              cy={y}
              r={3.5}
              fill={toneInk(prev == null ? null : now - prev, good)}
            />
          )}
        </svg>
        <Text type="supporting" hasTabularNumbers>
          {now == null || Number.isNaN(now) ? MISSING : `${now.toFixed(1)}%`}
        </Text>
      </HStack>
    </Tooltip>
  )
}

/* ── ④ **1년 자리** — 백분위를 점으로 [lane-c · 2026-12-02] ───────────────── */

/**
 * `1년 자리`(백분위)를 **수급과 같은 꼴**로 그린다 — 회색 띠 = 1년 **최저~최고** ·
 * 찬 점 = 오늘의 자리 · 수는 SVG 밖.
 *
 * ★★★ 왜 생겼나: 보유·대차는 이 값을 **맨 「40%」 글자**로 적고 수급은 같은 성격의 값
 *   (포지션)을 **띠 위의 점**으로 그렸다 — 한 쌍의 화면이 같은 물음(「1년 안에서 어디
 *   쯤인가」)에 **두 가지 꼴**로 답하고 있었다. 꼴을 하나로 모은다.
 * ★ 새 SVG 를 안 그린다 — `RatioRuler` 를 **0~100 자**로 부를 뿐이다. 점 종(種)이 또
 *   늘어나면 안 된다([OWNER] 「점 그림은 한 가지뿐」).
 * ⚠ 띠는 **늘 0~100 전폭**이다. 백분위의 정의역이 그것이기 때문이고, 「1년 최저~최고」가
 *   **몇 억원인가**는 띠가 아니라 **말풍선**이 적는다(그 수는 줄마다 단위가 다르다).
 * ⚠ 못 잰 자리(`null`)는 점을 **안 찍는다** — 0 으로 찍으면 「최저였다」가 되고 그것은
 *   거짓이다(「0 과 아직 못 잰다를 섞지 않는다」).
 */
export function RangeRuler({
  pct,
  label,
  tip,
}: {
  pct: number | null | undefined
  label: string
  tip: string
}) {
  return (
    <RatioRuler
      now={pct}
      prev={null}
      band={{lo: 0, hi: 100}}
      max={100}
      label={label}
      tip={tip}
      good="none"
    />
  )
}

/*  ⚠ **④ 순위 막대 · ⑤ 범위 띠는 지웠다** [S5 · 2026-11-30]. 둘 다 **그림**이었지
 *  표 칸 안의 글리프가 아니었고([OWNER 2026-11-25] 「No hand-drawn SVG charts」), 그 자리는
 *  **점 플롯**(`src/ui/chart/DotPlot.tsx`)과 **시계열**(`SeriesChart`)이 받았다.
 *  남은 넷(미니막대·점수칸·포지션 자·비율 자)은 **줄 하나에 갇힌 글리프**라 그림이 아니다 —
 *  축도 범례도 없고 수는 **SVG 밖**에 있다(JPM 의 표 안 범위+현재점 칼럼과 같은 자리). */
