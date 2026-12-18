import * as stylex from '@stylexjs/stylex'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {NA, cellText, fitSeAt} from '@/lib/calfmt'
import type {FitPoint, ReactFit} from '@/lib/data'

/* **서프라이즈 × 반응 산점도** — 「1σ 세게 나오면 몇 bp 움직이나, 얼마나 믿을 만한가」.
 *
 * [OWNER 2026-11-23] 「Axes labelled in bp and σ with a zero tick on both … regression
 * line and a ±1 SE band … recent 12 months dark, older grey … tooltip per point … no
 * usage sentence, no blue」.
 *
 * ── 왜 상자그림을 버렸나 ────────────────────────────────────────────────────
 * 옛 판은 **회차마다 기대 띠**를 그렸다. 그 그림은 「이번에 얼마가 나올까」를 말하는데,
 * 트레이더가 묻는 것은 **「세게 나오면 얼마나 움직이나, 믿을 만한가」**다. 그 둘은 축이
 * 다르다 — 앞은 시간축, 뒤는 **서프라이즈축**이다.
 *
 * ── 띠가 바뀌었다 (2026-11-23 둘째 판) ──────────────────────────────────────
 * ★★★ 앞 판의 띠는 **잔차의 5~95 분위**(예측 구간)였다 — 「회차 하나가 어디 떨어지나」.
 *   이 판은 **직선의 ±1 표준오차**(평균의 구간) — 「선 자체가 어디 있나」다. 오너가 댄
 *   것이 뒤쪽이고, 둘은 폭이 몇 배 다르다. 잔차 띠를 「선을 못 믿는 폭」으로 읽으면
 *   관계가 실제보다 **훨씬 불확실해 보인다.**
 * ★ 띠가 **가운데서 좁고 끝에서 벌어진다**(쌍곡선). 평행한 띠로 그리면 「자료가 가운데
 *   몰려 있어 ±3σ 에서는 선을 거의 못 믿는다」는 사실이 사라진다.
 *
 * ── 손으로 그리는 까닭 ──────────────────────────────────────────────────────
 * `lightweight-charts` 에 산점 계열이 **없다**(`rules/frontend.md` §그림의 그 목록).
 * 축 글자는 **SVG 안**이다 — `meet` 로 통째로 줄어 비율이 안 깨진다.
 *
 * ★ 셈은 **하나도 여기서 안 한다** — `lib/calreact::reactFit`·`fitSeAt` 이 서버에서
 *   끝낸다. 여기 있는 것은 자리계산(스케일)과 그리기뿐이다.
 */
const W = 600
const H = 270
const PAD = {l: 60, r: 20, t: 10, b: 30}
/** viewBox 단위 글자. 상자에 맞춰 같이 줄어든다. */
const FONT = 11
/** **진한 점**으로 그리는 창 — [OWNER] 「the most recent 12 months」.
 *  ⚠ 12 를 바꾸면 아래 `cut`(해를 1 뺀다)도 같이 고쳐야 한다. */
const RECENT_MONTHS = 12
/** 띠를 그릴 때 쌍곡선을 몇 조각으로 나누나. 24 면 눈으로 곡선이다. */
const BAND_STEPS = 24

const s = stylex.create({
  svg: {display: 'block', width: '100%', flexGrow: 1, minHeight: 0},
  dot: {cursor: 'default', ':focus-visible': {outline: 'none'}},
})

/** 눈금 걸음 — bp 축은 읽을 수 있는 수로 떨어뜨린다(1·2·5·10·20·50…). */
function stepOf(span: number): number {
  const raw = span / 4
  const mag = 10 ** Math.floor(Math.log10(Math.max(raw, 1e-9)))
  for (const m of [1, 2, 5, 10]) if (raw <= m * mag) return m * mag
  return 10 * mag
}

export function Scatter({fit, unit}: {fit: ReactFit; unit: string}) {
  const pts = fit.points
  const zAbs = Math.max(1, ...pts.map((p) => Math.abs(p.z)))
  const yAbs = Math.max(1, ...pts.map((p) => Math.abs(p.reactBp)))
  //   σ 축은 **0.5 걸음**으로 올린다 — 「3σ」가 「2.85σ」보다 읽힌다.
  const zMax = Math.ceil(zAbs * 2) / 2
  const yStep = stepOf(yAbs * 2)
  const yMax = Math.ceil(yAbs / yStep) * yStep

  const x = (z: number) => PAD.l + ((z + zMax) / (2 * zMax)) * (W - PAD.l - PAD.r)
  const y = (bp: number) => PAD.t + ((yMax - bp) / (2 * yMax)) * (H - PAD.t - PAD.b - FONT * 2)
  const line = (z: number) => (fit.alpha ?? 0) + (fit.beta ?? 0) * z
  const yBase = y(-yMax)

  /*  최근 열두 달 — **마지막 발표일로부터** 센다. 「오늘」로 재면 덤프가 하루 묵은 날
      점이 조용히 흐려진다(같은 자료에 두 그림이 나온다). */
  const last = pts.reduce((a, p) => (p.date > a ? p.date : a), '')
  const cut = last === '' ? '' : `${Number(last.slice(0, 4)) - 1}${last.slice(4)}`
  const isRecent = (d: string) => cut === '' || d > cut

  const zTicks: number[] = []
  for (let t = -zMax; t <= zMax + 1e-9; t += zMax / 2) zTicks.push(Number(t.toFixed(2)))
  const yTicks: number[] = []
  for (let t = -yMax; t <= yMax + 1e-9; t += yStep) yTicks.push(t)

  /*  ±1 표준오차 띠 — 위 가장자리를 왼쪽에서 오른쪽으로, 아래 가장자리를 되돌아온다. */
  const band: string[] = []
  if (fit.beta != null) {
    const zs: number[] = []
    for (let i = 0; i <= BAND_STEPS; i++) zs.push(-zMax + (2 * zMax * i) / BAND_STEPS)
    for (const z of zs) {
      const se = fitSeAt(fit, z)
      if (se == null) break
      band.push(`${x(z).toFixed(1)},${y(line(z) + se).toFixed(1)}`)
    }
    for (const z of [...zs].reverse()) {
      const se = fitSeAt(fit, z)
      if (se == null) break
      band.push(`${x(z).toFixed(1)},${y(line(z) - se).toFixed(1)}`)
    }
  }

  return (
    <VStack gap={1} height="100%">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid meet"
        role="group"
        aria-label={`서프라이즈 대 반응 산점도 - 표본 ${fit.n}`}
        {...stylex.props(s.svg)}
      >
        {/*  눈금 — σ 는 0.5·1.5·3, bp 는 읽을 수 있는 걸음마다. **0 은 진하다.** */}
        {yTicks.map((t) => (
          <g key={`y${t}`}>
            <line
              x1={PAD.l}
              x2={W - PAD.r}
              y1={y(t)}
              y2={y(t)}
              stroke={t === 0 ? 'var(--color-border-emphasized)' : 'var(--color-border)'}
            />
            <text
              x={PAD.l - 8}
              y={y(t) + FONT / 3}
              textAnchor="end"
              fontSize={FONT}
              fill="var(--color-text-secondary)"
            >
              {/*  단위는 **0 과 양 끝**에만 — 모든 눈금에 붙이면 축이 글자 벽이 된다. */}
              {t === 0 ? `0${unit}` : cellText(t, 0, true, Math.abs(t) === yMax ? unit : '')}
            </text>
          </g>
        ))}
        {zTicks.map((t) => (
          <g key={`z${t}`}>
            <line
              x1={x(t)}
              x2={x(t)}
              y1={PAD.t}
              y2={yBase}
              stroke={t === 0 ? 'var(--color-border-emphasized)' : 'var(--color-border)'}
            />
            <text
              x={x(t)}
              y={yBase + FONT + 6}
              textAnchor="middle"
              fontSize={FONT}
              fill="var(--color-text-secondary)"
            >
              {t === 0 ? '0σ' : `${t > 0 ? '+' : ''}${t}σ`}
            </text>
          </g>
        ))}

        {band.length > 0 ? (
          <polygon points={band.join(' ')} fill="var(--color-background-muted)" opacity={0.75} />
        ) : null}
        {fit.beta != null ? (
          <line
            x1={x(-zMax)}
            x2={x(zMax)}
            y1={y(line(-zMax))}
            y2={y(line(zMax))}
            stroke="var(--color-text-primary)"
            strokeWidth={1.5}
          />
        ) : null}

        {/*  점 — 최근 열두 달은 진하게. **키보드로도 닿고 말풍선이 붙는다**. */}
        {pts.map((p) => (
          <circle
            key={`${p.date}-${p.monthIdx}`}
            cx={x(p.z)}
            cy={y(p.reactBp)}
            r={isRecent(p.date) ? 4.5 : 3.5}
            fill={isRecent(p.date) ? 'var(--color-text-primary)' : 'var(--color-text-disabled)'}
            tabIndex={0}
            role="img"
            aria-label={label(p, unit)}
            {...stylex.props(s.dot)}
          >
            <title>{label(p, unit)}</title>
          </circle>
        ))}
      </svg>

      {/*  범례 — **이름표와 축 설명뿐**이다. 「이 선이 서면 …」 같은 쓰임 문장을 안 적는다
           [OWNER 2026-11-23 「no usage sentence」]. */}
      <StackItem>
        <HStack gap={3} vAlign="center" wrap="wrap">
          <Text type="supporting" color="secondary" textWrap="nowrap">
            {`진한 점 = 최근 ${RECENT_MONTHS}개월 - 흐린 점 = 이전`}
          </Text>
          <Text type="supporting" color="secondary" textWrap="nowrap">
            {`가로 = 서프라이즈 (σ) - 세로 = 반응 (${unit}) - 띠 = 회귀 ±1 표준오차`}
          </Text>
        </HStack>
      </StackItem>
    </VStack>
  )
}

/** 말풍선 한 줄 — 발표일 · 그 달 몇 번째 · 실제 · 예상 · 서프라이즈 · 반응. */
function label(p: FitPoint, unit: string): string {
  const nth = p.monthOf > 1 ? ` (그 달 ${p.monthIdx}/${p.monthOf}번째)` : ''
  return (
    `${p.date}${nth} - 실제 ${p.actual ?? NA} - 예상 ${p.consensus ?? NA} - ` +
    `서프라이즈 ${cellText(p.z, 2, true)}σ - 반응 ${cellText(p.reactBp, 1, true)}${unit}`
  )
}

/**
 * 머리 오른쪽에 서는 **결론 한 줄** — 글이 아니라 수 넷과 고정 어휘 하나.
 *
 * [OWNER 2026-11-23] 「The caption reads exactly: `+1σ = +0.6bp - R² 0.02 - 방향 일치
 * 50% - 표본 42 - 관계 약함`」 ⇒ 구분자는 **`-` 하나**다(가운뎃점·화살표를 안 쓴다).
 */
export function fitCaption(fit: ReactFit | null, verdict: string | null): string {
  if (fit == null) return NA
  const beta = cellText(fit.beta, 1, true, 'bp')
  const r2 = cellText(fit.r2, 2)
  const agree = cellText(fit.agreePct, 0, false, '%')
  return `+1σ = ${beta} - R² ${r2} - 방향 일치 ${agree} - 표본 ${fit.n} - ${verdict ?? NA}`
}
