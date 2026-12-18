import * as stylex from '@stylexjs/stylex'
import {Text} from '@astryxdesign/core/Text'
import {NA, cellText} from '@/lib/calfmt'
import {toneOf} from '@/src/ui/finance/semantics'
import type {NetWeek} from '@/app/(shell)/cal/_data'

/* **주간 순흡수** — 0 을 가운데 둔 막대 여덟.
 *
 * [OWNER 2026-11-23] 「8 weekly bars around a strong 0 line, y-axis 4-5 nice ticks in
 * 억원, labels centred, the value above or below each bar, the current week outlined and
 * marked 진행 중, tooltip breaking the week down by instrument. This replaces the gross
 * stacked chart and the bridge」.
 *
 * ── 총액 쌓은 막대를 버린 까닭 ──────────────────────────────────────────────
 * ★★★ 앞 판은 **상품별 낙찰액을 쌓았다**. 그 그림은 「이번 주에 얼마를 «했나»」를 말하는데,
 *   유동성에 실제로 걸리는 것은 **「얼마가 빠져나갔나」**다 — 낙찰 5,000 을 한 주에 만기가
 *   8,000 이면 그 주는 **풀었다**. 총액 막대는 그 주를 **흡수로** 그린다. 부호가 반대다.
 *   ⇒ `낙찰 − 만기 − 중도환매` 한 수로 세우고, 그 셋은 **말풍선**에서 갈라 보인다.
 * ★ 0 선이 **진하다** — 막대의 뜻이 전부 「0 의 어느 쪽이냐」에 있다.
 * ★ 이번 주는 **테두리만**이고 수를 안 적는다 — 아직 안 끝난 주의 수를 적으면 끝난 주의
 *   수와 같은 무게로 읽힌다.
 *
 * ★ 셈은 `lib/calendar::weeklyNetAbsorb` 가 끝낸다. 여기 있는 것은 자리계산과 그리기뿐이다.
 */
const W = 720
const H = 196
const PAD = {l: 64, r: 0, t: 20, b: 16}
const FONT = 11
/** 막대 폭 — 목업의 그 수. 칸 폭(= 남는 폭 ÷ 주 수)보다 좁아야 사이가 벌어진다. */
const BAR_W = 52

const s = stylex.create({
  svg: {display: 'block', width: '100%', height: '100%'},
})

/** y 눈금 걸음 — 4~5 칸으로 떨어지는 **읽을 수 있는 수**(1·2·5 × 10ⁿ). */
function stepOf(span: number): number {
  const raw = Math.max(span, 1) / 2
  const mag = 10 ** Math.floor(Math.log10(raw))
  for (const m of [1, 2, 5, 10]) if (raw <= m * mag) return m * mag
  return 10 * mag
}

export function NetWeeks({weeks}: {weeks: readonly NetWeek[]}) {
  if (weeks.length === 0) {
    return (
      <Text type="supporting" color="secondary">
        {NA}
      </Text>
    )
  }
  const abs = Math.max(1, ...weeks.map((w) => Math.abs(w.netEok)))
  const step = stepOf(abs)
  const max = Math.ceil(abs / step) * step
  const zero = PAD.t + ((H - PAD.t - PAD.b) * max) / (2 * max)
  const y = (v: number) => zero - (v / max) * (H - PAD.t - PAD.b) / 2
  const slot = (W - PAD.l - PAD.r) / weeks.length
  const cx = (i: number) => PAD.l + slot * (i + 0.5)

  const ticks: number[] = []
  for (let t = -max; t <= max + 1e-9; t += step) ticks.push(t)

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid meet"
      role="group"
      aria-label={`주간 순흡수 - 최근 ${weeks.length}주`}
      {...stylex.props(s.svg)}
    >
      {ticks.map((t) => (
        <g key={`t${t}`}>
          {t === 0 ? null : (
            <line x1={PAD.l} x2={W} y1={y(t)} y2={y(t)} stroke="var(--color-border)" />
          )}
          <text
            x={PAD.l - 8}
            y={y(t) + FONT / 3}
            textAnchor="end"
            fontSize={FONT}
            fill="var(--color-text-secondary)"
          >
            {cellText(t, 0, t !== 0)}
          </text>
        </g>
      ))}

      {weeks.map((w, i) => {
        const h = Math.abs(y(w.netEok) - zero)
        const tone = toneOf(w.netEok, 'down')
        //   흡수가 늘면(+) 빨강, 풀면(−) 초록 — `liquidityGood(false)` 와 같은 자다.
        const ink =
          tone === 'good'
            ? 'var(--color-text-success)'
            : tone === 'bad'
              ? 'var(--color-text-error)'
              : 'var(--color-text-secondary)'
        const tip =
          `${w.label} 주 순흡수 ${cellText(w.netEok, 0, true)} 억원` +
          ` - 낙찰 ${cellText(w.awardEok)} - 만기 ${cellText(-w.maturedEok, 0, true)}` +
          ` - 중도환매 ${cellText(-w.redeemedEok, 0, true)}` +
          (w.isCurrent ? ' - 진행 중' : '')
        return (
          <g key={w.week}>
            <title>{tip}</title>
            <rect
              x={cx(i) - BAR_W / 2}
              y={w.netEok >= 0 ? zero - h : zero}
              width={BAR_W}
              height={Math.max(h, w.isCurrent ? 2 : 1)}
              fill={w.isCurrent ? 'none' : ink}
              stroke={w.isCurrent ? 'var(--color-text-secondary)' : 'none'}
              strokeDasharray={w.isCurrent ? '3 2' : undefined}
            />
            {/*  수는 **막대 밖**이다 — 안에 넣으면 짧은 막대에서 글자가 막대보다 크다. */}
            {w.isCurrent ? null : (
              <text
                x={cx(i)}
                y={w.netEok >= 0 ? zero - h - 5 : zero + h + FONT + 2}
                textAnchor="middle"
                fontSize={FONT}
                fontWeight={700}
                /*  ★★★ **수에 색을 안 입힌다** [OWNER 2026-11-30 「no coloured text —
                    colour lives in the cell tint and the glyph」]. 뜻은 **막대**(`rect` 의
                    `fill={ink}`)와 **부호**가 진다. 2026-11-30 까지 이 글자가 토큰
                    초록·빨강이었고(`+2,900` 빨강 · `-11,000` 초록) 화면에 보였는데
                    `check_cal_tabs` 가 **0 이라 적었다** — SVG 는 색을 `color` 가 아니라
                    `fill` 로 받아서 그 자가 못 봤다. 자도 같이 고쳤다. */
                fill="var(--color-text-primary)"
              >
                {cellText(w.netEok, 0, true)}
              </text>
            )}
            {/*  ★ `H - 2` 였다 — 글자 상자가 viewBox 를 **1px 넘어** 판이 높아지자
                 `text_guard` 가 clip-y 여덟 건을 잡았다(실측 1920×1080). 기준선을
                 3px 올리면 상자가 안으로 든다. */}
            <text
              x={cx(i)}
              y={H - 5}
              textAnchor="middle"
              fontSize={FONT}
              fill="var(--color-text-secondary)"
            >
              {w.isCurrent ? `${w.label} 진행 중` : w.label}
            </text>
          </g>
        )
      })}

      {/*  0 선 — **맨 위에 그린다**. 막대 아래 두면 막대가 선을 덮어 「0 이 어디인지」가 흐려진다. */}
      <line x1={PAD.l} x2={W} y1={zero} y2={zero} stroke="var(--color-text-primary)" strokeWidth={1.5} />
    </svg>
  )
}
