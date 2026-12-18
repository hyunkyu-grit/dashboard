'use client'

/* ORDERBOOK 전용 서식·막대. **글자에 색을 쓰지 않는다** — 색은 막대·점·칸 틴트에만 있다
 * [목업 2026-11-24]. 그래서 수는 `Text` 기본 잉크로 서고, 「싸다/비싸다」는 옆의 막대가 말한다.
 *
 * ★★★ 나이 잉크의 **눈금은 책이 준다**(`book.ageSteps`) — 2026-11-25.
 *   그 전까지 이 파일에 `60`·`300` 이 **손으로 박혀** 있었고 주석이 「책의 `ageSteps` 와
 *   같은 값」이라 적고 있었다. 같은 수를 두 자리에 적으면 한 자리는 반드시 낡는다 —
 *   덤프가 눈금을 바꾸면 화면은 **옛 눈금으로 칠하면서 아무 말도 안 한다**.
 *   근거는 1분 벼랑이다(최우선 호가 나이별 체결률 ~1분 90.6% → 1~5분 61.2%).
 */
import type React from 'react'
import {Text} from '@astryxdesign/core/Text'

export const NA = '·'

/** 수 한 칸. 못 쟀으면 가운뎃점이고 **0 을 쓰지 않는다**. */
export function num(v: number | null | undefined, nd = 1, signed = false): string {
  if (v == null || !Number.isFinite(v)) return NA
  const s = v.toFixed(nd)
  return signed && v > 0 ? `+${s}` : s
}

export function ageText(sec: number | null | undefined): string {
  if (sec == null || !Number.isFinite(sec)) return NA
  if (sec < 60) return `${Math.round(sec)}s`
  if (sec < 3600) return `${Math.round(sec / 60)}m`
  return `${(sec / 3600).toFixed(1)}h`
}

/** 나이 → 잉크 불투명도. 눈금 둘은 **책이 준다**(`Book.ageSteps`). */
export function ageInk(sec: number | null | undefined, steps: readonly [number, number]): number {
  if (sec == null) return 0.45
  if (sec <= steps[0]) return 1
  return sec <= steps[1] ? 0.72 : 0.45
}

export function Cell({
  children,
  ink = 1,
  mono = true,
}: {
  children: React.ReactNode
  ink?: number
  mono?: boolean
}) {
  return (
    // astryx-ok(data-driven): 흐림은 호가가 **얼마나 묵었나**(ink) — 토큰 계단이 아니다
    <span style={{opacity: ink, display: 'inline-block'}}>
      <Text hasTabularNumbers={mono} textWrap="nowrap">
        {children}
      </Text>
    </span>
  )
}

/* ── 막대 ──────────────────────────────────────────────────────────────────── */

/** 가운데가 0 인 막대. 양수 = 매수자에게 싸다 ⇒ 초록, 음수 ⇒ 빨강, 중립은 회색.
 *  `neutral` 은 비드 쪽에서 쓴다 — 비드의 «공격적»은 좋/나쁨 축이 아니다.
 *
 * ★★★ `outlined` = **자가 대체값**이다(보간·커브·붙든 값). 길이는 그대로 두고 **속을 비운다**
 *   — 실측 오차가 제 칸 호가 **0.76bp** 대 그 밖(보간 `<1Y` 에서 5.28bp 까지)이라 같은
 *   3bp 가 같은 믿음이 아니다. 길이를 줄이거나 색을 바꾸면 **값을 고친 것처럼** 읽히므로
 *   값은 그대로 두고 **채움만** 뺀다(색맹에도 테두리/채움은 갈린다 · WCAG 1.4.1).
 */
export function CenterBar({
  v,
  cap,
  w = 56,
  neutral = false,
  outlined = false,
}: {
  v: number | null | undefined
  cap: number
  w?: number
  neutral?: boolean
  outlined?: boolean
}) {
  const half = w / 2
  if (v == null || !Number.isFinite(v) || cap <= 0) {
    // astryx-ok(data-driven): 값이 없을 때의 **빈 자리** — 폭이 부르는 쪽 치수(w)라 토큰이 아니다
    return <span style={{display: 'inline-block', width: w, height: 8}} />
  }
  const f = Math.max(-1, Math.min(1, v / cap))
  const len = Math.max(1, Math.abs(f) * half)
  const col = neutral
    ? 'var(--color-text-secondary)'
    : f >= 0
      ? 'var(--color-success)'
      : 'var(--color-error)'
  return (
    <span
      // astryx-ok(data-driven): 막대 그릇 — 폭이 프롭(w)이고 바탕이 `color-mix` 다
      style={{
        position: 'relative',
        display: 'inline-block',
        width: w,
        height: 8,
        background: 'color-mix(in srgb, currentColor 7%, transparent)',
        borderRadius: 2,
      }}
    >
      {/* astryx-ok(data-driven): 0 선 자리가 막대 폭의 절반(half) — 폭이 프롭이라 상수로 못 적는다 */}
      <span style={{position: 'absolute', left: half - 0.5, top: 0, width: 1, height: 8, background: 'color-mix(in srgb, currentColor 30%, transparent)'}} />
      <span
        // astryx-ok(data-driven): 막대 몸통의 **자리와 길이가 값**(f·len)이다
        style={{
          position: 'absolute',
          top: 1,
          height: 6,
          left: f >= 0 ? half : half - len,
          width: len,
          background: outlined ? 'transparent' : col,
          border: outlined ? `var(--border-width) solid ${col}` : undefined,
          boxSizing: 'border-box',
          borderRadius: 1,
        }}
      />
    </span>
  )
}

/** 두 조각 막대 — 비드 비중(파랑) 위에 오퍼(주황). */
export function ShareBar({v, w = 54}: {v: number | null | undefined; w?: number}) {
  if (v == null || !Number.isFinite(v)) {
    // astryx-ok(data-driven): 값이 없을 때의 **빈 자리** — 폭이 부르는 쪽 치수(w)라 토큰이 아니다
    return <span style={{display: 'inline-block', width: w, height: 8}} />
  }
  const f = Math.max(0, Math.min(1, v))
  return (
    // astryx-ok(data-driven): 두 조각 막대의 **그릇** — 폭이 프롭(w)이다
    <span style={{display: 'inline-block', width: w, height: 8, borderRadius: 2, overflow: 'hidden', background: 'var(--color-data-categorical-orange)'}}>
      {/* astryx-ok(data-driven): 비드 비중 조각의 폭이 **값**(f·w)이다 */}
      <span style={{display: 'block', width: f * w, height: 8, background: 'var(--color-data-categorical-blue)'}} />
    </span>
  )
}

/** 한쪽으로만 자라는 막대 — 사다리의 건수. */
export function SideBar({
  v,
  max,
  side,
  w = 48,
}: {
  v: number | null | undefined
  max: number
  side: 'bid' | 'offer'
  w?: number
}) {
  if (v == null || !v || max <= 0) {
    // astryx-ok(data-driven): 값이 없을 때의 **빈 자리** — 폭이 부르는 쪽 치수(w)라 토큰이 아니다
    return <span style={{display: 'inline-block', width: w, height: 8}} />
  }
  const len = Math.max(2, (v / max) * w)
  return (
    // astryx-ok(data-driven): 깊이 막대가 **방향에 따라** 좌/우로 자란다(side) — 정렬이 자료다
    <span style={{display: 'inline-block', width: w, height: 8, textAlign: side === 'bid' ? 'right' : 'left'}}>
      <span
        // astryx-ok(data-driven): 깊이 막대의 **길이가 값**(len)이다
        style={{
          display: 'inline-block',
          width: len,
          height: 8,
          borderRadius: 2,
          background: side === 'bid' ? 'var(--color-data-categorical-blue)' : 'var(--color-data-categorical-orange)',
        }}
      />
    </span>
  )
}

/** 칸 틴트 — 트리맵에서만. 값이 없거나 **잡음 띠 안이면 칠하지 않는다**.
 *  까닭: 자의 오차가 0.92bp 이므로 1bp 안쪽을 칠하면 자기 오차를 신호로 칠하는 것이 된다. */
export function tint(
  v: number | null | undefined,
  cap = 3,
  noise = 1.0,
): string | undefined {
  if (v == null || !Number.isFinite(v) || cap <= 0) return undefined
  if (Math.abs(v) < noise) return undefined
  const f = Math.max(-1, Math.min(1, v / cap))
  if (Math.abs(f) < 0.08) return undefined
  const hue = f > 0 ? 'var(--color-success)' : 'var(--color-error)'
  return `color-mix(in srgb, ${hue} ${Math.round(Math.abs(f) * 26)}%, transparent)`
}

/** 방향 네모 — 글자와 **같이** 선다(색만으로 말하지 않는다 · WCAG 1.4.1). */
export function SideDot({side}: {side: 'BID' | 'OFFER' | 'SWAP' | null | undefined}) {
  const col =
    side === 'BID' ? 'var(--color-data-categorical-blue)' : side === 'OFFER' ? 'var(--color-data-categorical-orange)' : 'var(--color-text-secondary)'
  // astryx-ok(data-driven): 방향 네모의 색이 **값**(BID/OFFER/SWAP)이다 — Astryx 에 임의 토큰 색 점이 없다
  return <span style={{display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: col, marginInlineEnd: 6}} />
}

/** 한 호가를 문장 하나로 — 모든 줄·칸의 말풍선이 이것을 쓴다. */
/** 자의 출처를 **문장으로**. 대체값일 때만 말한다 — 제 칸 호가로 낸 것이 기본이다. */
export function consNote(
  src: string | null | undefined,
  vsCons: number | null | undefined,
): string {
  if (vsCons == null || src == null || src === 'bucket') return ''
  const how =
    src === 'interp'
      ? 'interpolated between the neighbouring maturity buckets'
      : src === 'curve'
        ? 'the one value the whole curve could give, because only one bucket had enough quotes'
        : 'held from an earlier quiet period, not from quotes inside the window'
  return ` The consensus it is measured against is ${how}, so the bar is outlined rather than filled and this figure is less certain than one from the bucket's own quotes.`
}

export function quoteTip(q: {
  t: string
  kind: string
  side?: string | null
  code?: string | null
  y?: number | null
  vsMpBp?: number | null
  vsConsBp?: number | null
  dealer?: string | null
  sizeEok?: number | null
  sizeSource?: string | null
  ageSec: number
  consSource?: string | null
}): string {
  const side = q.side === 'BID' ? 'bid' : q.side === 'OFFER' ? 'offer' : 'quote'
  const lvl =
    q.kind === 'atMp'
      ? 'at MP, no level of its own'
      : q.kind === 'noLevel'
        ? 'no level given'
        : q.y == null
          ? 'no level'
          : `at ${q.y.toFixed(3)}%`
  const vm = q.vsMpBp == null ? '' : `, ${num(q.vsMpBp, 1, true)} bp versus MP`
  const vc = q.vsConsBp == null ? '' : ` and ${num(q.vsConsBp, 1, true)} bp versus consensus`
  const sz =
    q.sizeEok == null
      ? ', size not stated'
      : `, size ${q.sizeEok} 억 (${q.sizeSource})`
  return `${q.dealer ?? 'A dealer'} showed this ${side} on ${q.code ?? 'an unidentified issue'} ${lvl}${vm}${vc} at ${q.t}${sz}; it is ${ageText(q.ageSec)} old.${consNote(q.consSource, q.vsConsBp)}`
}
