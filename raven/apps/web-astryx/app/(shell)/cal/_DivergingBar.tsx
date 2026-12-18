import * as stylex from '@stylexjs/stylex'
import {Text} from '@astryxdesign/core/Text'
import type {Good} from '@/lib/format'
import {NA, barPct} from '@/lib/calfmt'
import {TONE_TEXT, toneOf} from '@/src/ui/finance/semantics'

/* **0 을 가운데 둔 막대** 한 칸 — 「또래보다 얼마나」를 그림으로.
 *
 * ★★★ 색은 [OWNER 2026-11-23] 의 축을 따른다: **금리에 주는 압력**이다. 공급이 늘면 빨강,
 *   응찰이 세면 초록, 민평보다 높게 낙찰되면 빨강. 어느 쪽이 좋은지는 부르는 쪽이
 *   `good` 으로 **반드시** 적는다 — 기본값에 기대면 안 물들어야 할 칸이 조용히 물든다
 *   (`docs/RULE_CHANGES.md` 2026-11-23 의 ⚠ 둘째 줄).
 * ★ 판정은 `lib/format.ts::toneOf` 하나다. 두 번째 판본을 짓지 않는다.
 *
 * ★ **수를 같이 담지 않는다.** 띠에 글자를 넣으면 그 칸이 더는 「수 하나」가 아니고 값 관문이
 *   `56.1%구리…` 처럼 읽는다(`src/ui/data/PosBar.tsx` 의 ★★★ 그 사고). 수는 옆 칸의
 *   `PrevDelta` 가 적고 여기는 **그림과 이름표**만이다.
 *
 * ★ 점선(`isDashed`)은 **발표 안 된 값·가정값**이다. 그때는 좋/나쁨 색을 쓰지 않는다 —
 *   모르는 것에 색을 입히면 거짓말이다.
 */
/*  ★ 띠 폭 **48** — 칸에 적은 폭(`pixel(72)`)에서 좌우 여백 16 을 뺀 자리에 들어가야 한다.
    72 로 두니 `td` 가 8~12px 넘쳐 **띠 끝이 잘렸다**(실측 2026-11-23 · `scrollWidth`
    88 ↔ `clientWidth` 80). 잘린 그림은 「값이 더 있다」로 읽힌다 — 말줄임과 같은 등급이다. */
export const BAR_W = 48
export const BAR_H = 14

const s = stylex.create({
  svg: {display: 'block'},
})

export function DivergingBar({
  value,
  max,
  good,
  label,
  isDashed,
  width,
  isDecorative,
}: {
  /** 가운데(0)에서 얼마나. 못 잰 것은 `null` — 0 이 아니다. */
  value: number | null | undefined
  /** 띠 한쪽 끝이 뜻하는 크기. 0 이나 음수면 띠를 안 그린다. */
  max: number
  /** 어느 쪽이 **금리에 좋은가**. 안 주면 색이 없다. */
  good?: Good
  /** 그림만 있는 칸은 읽어 줄 글자가 없다 — 이름을 받는다. */
  label: string
  isDashed?: boolean
  /** 띠 폭. 수를 **옆에 같이** 적는 칸은 좁게 준다(기본 48). */
  width?: number
  /**
   * 옆에 **같은 수가 글자로** 서 있을 때 참 — 띠를 `aria-hidden` 으로 돌리고 이름을 안 단다.
   *
   * ★★★ 접근성만이 아니다 — 이름을 DOM 에 남기면 값 관문이 칸의 `textContent` 를 읽어
   *   「+0.31국고 3년물 응찰배수…」를 **한 수로** 읽는다(`src/ui/data/PosBar.tsx` 의 실측).
   */
  isDecorative?: boolean
}) {
  if (value == null || Number.isNaN(value) || !(max > 0)) {
    /*  ★ 꾸밈이면 **아무것도 안 그린다** — 옆 칸이 이미 `n/a` 를 적었고, 한 칸에
        글리프가 둘이면 「못 잼」이 두 번 적힌다 [OWNER 2026-11-23 「one per cell」]. */
    return isDecorative ? null : (
      <Text color="secondary" hasTabularNumbers>
        {NA}
      </Text>
    )
  }
  const w = width ?? BAR_W
  const half = w / 2
  //   띠 밖으로 나가는 값은 **끝에서 멈춘다** — 늘리면 옆 칸을 먹는다.
  const span = Math.min(Math.abs(value) / max, 1) * half
  const tone = isDashed ? null : good == null ? null : toneOf(value, good)
  const ink = tone ? TONE_TEXT[tone] : 'var(--color-text-secondary)'
  const x = value >= 0 ? half : half - span
  return (
    <svg
      width={w}
      height={BAR_H}
      viewBox={`0 0 ${w} ${BAR_H}`}
      role={isDecorative ? undefined : 'img'}
      aria-hidden={isDecorative || undefined}
      aria-label={isDecorative ? undefined : label}
      {...stylex.props(s.svg)}
    >
      {/*  0 선 — 띠가 어디서 출발했는지 보여야 길이가 뜻을 가진다. */}
      <line x1={half} x2={half} y1={1} y2={BAR_H - 1} stroke="var(--color-border-emphasized)" />
      <rect
        x={x}
        y={3}
        width={Math.max(span, 1)}
        height={BAR_H - 6}
        fill={isDashed ? 'none' : ink}
        stroke={isDashed ? ink : 'none'}
        strokeDasharray={isDashed ? '2 2' : undefined}
      />
    </svg>
  )
}

/* **0 에서 자라는 막대** 한 칸 — 「표 안에서 얼마나 큰가」.
 *
 * [OWNER 2026-11-23] 「Bars scale to the column (or table) maximum, never to their own
 * value … a shared scale for comparable things … the number always printed next to the
 * bar … 응찰배수 bar 0-4x shared, tick = 6-auction average」.
 *
 * ★★★ **자를 받는다**(`scale`). 제 값을 자로 쓰면 길이가 늘 100% 다 — 실측 2026-11-23 에
 *   「다음 입찰」 카드 셋의 23,000·7,000·18,000 이 **같은 길이**로 섰다.
 * ★ 눈금(`tick`)은 **견줄 자리**다 — 응찰배수의 6회 평균. 막대와 눈금이 **같은 자**를
 *   쓰므로 「평균보다 왼쪽/오른쪽」이 길이로 읽힌다.
 * ★ `lib/calfmt::barPct` 가 길이를 센다(화면이 아니다). 자를 넘으면 **끝에서 멈춘다**.
 * ⚠ Astryx `ProgressBar` 를 안 쓴다 — 표 밖(플렉스 줄)에서 **카드 밖으로 60~134px
 *   삐져나갔다**(실측 2026-11-23 · `tools/check_cal_tabs.py` 가 잡았다). 폭을 우리가 쥔다.
 */
export function LevelBar({
  value,
  scale,
  tick,
  label,
  isDashed,
  width,
  isDecorative,
}: {
  value: number | null | undefined
  /** 막대 끝이 뜻하는 크기. `barScale()` 이 열(또는 표)에서 센 수다. */
  scale: number | null
  /** 견줄 자리 — 같은 자 위의 세로 눈금. */
  tick?: number | null
  label: string
  /** 발표 안 된 값·가정값. 테두리만 그리고 색을 안 쓴다. */
  isDashed?: boolean
  width?: number
  isDecorative?: boolean
}) {
  const w = width ?? BAR_W
  const pct = barPct(value, scale)
  if (pct == null) {
    return isDecorative ? null : (
      <Text color="secondary" hasTabularNumbers>
        {NA}
      </Text>
    )
  }
  const tickPct = barPct(tick, scale)
  const ink = isDashed ? 'var(--color-text-secondary)' : 'var(--color-text-primary)'
  return (
    <svg
      width={w}
      height={BAR_H}
      viewBox={`0 0 ${w} ${BAR_H}`}
      role={isDecorative ? undefined : 'img'}
      aria-hidden={isDecorative || undefined}
      aria-label={isDecorative ? undefined : label}
      {...stylex.props(s.svg)}
    >
      <rect x={0} y={3} width={w} height={BAR_H - 6} fill="var(--color-background-muted)" />
      <rect
        x={0}
        y={3}
        width={Math.max((pct / 100) * w, 1)}
        height={BAR_H - 6}
        fill={isDashed ? 'none' : ink}
        stroke={isDashed ? ink : 'none'}
        strokeDasharray={isDashed ? '2 2' : undefined}
      />
      {/*  눈금 — 막대보다 **위아래로 더 길다**. 안 그러면 막대 안에 묻혀 안 보인다. */}
      {tickPct == null ? null : (
        <line
          x1={(tickPct / 100) * w}
          x2={(tickPct / 100) * w}
          y1={0}
          y2={BAR_H}
          stroke="var(--color-border-emphasized)"
          strokeWidth={2}
        />
      )}
    </svg>
  )
}
