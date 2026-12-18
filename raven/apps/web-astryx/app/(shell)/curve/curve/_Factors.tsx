'use client'

import {Button} from '@astryxdesign/core/Button'
import {HStack, VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import * as stylex from '@stylexjs/stylex'
import {useCallback, useEffect, useRef, useState} from 'react'
import type {CurvePcaModel} from '@/lib/curvePcaModel'
import {MISSING, level, signed} from '@/lib/format'
import {ChgCell} from '@/src/ui/data/ChgCell'
import {TONE_TEXT} from '@/src/ui/finance/semantics'
import {deltaText} from '../../home/now/_fmt'
import {ZStrip} from './_ZStrip'

/* 오른쪽 상자 — **팩터 움직임 · 테너 위치.**
 *
 * ★★★ **왜 세로 점 그림을 손으로 그리나** (공유 `DotPlot` 의 네 가지가 안 맞는다 ·
 *   `_ZStrip.tsx` 머리말에 같은 목록이 있다): 가로/세로가 **거꾸로**이고 · **σ 띠가 없고**
 *   · 점 색이 **부호**를 따르는데 명세는 **±1.5 문턱**이고 · **모든 점에 이름표**를 단다.
 *   [OWNER 2026-12-01 13:30] 이 네 가지를 **하나하나 적어** 주문했고 13:28 목업이 그대로
 *   그린다 ⇒ §0① 늦은 결정이 [OWNER 2026-11-25] 「no hand-drawn SVG」를 이긴다.
 *   ⬜ **오너가 다시 그을 자리라 보고에 올렸다** — 공유 부품에 세로 판과 띠를 넣는 것이
 *     답이면 이 파일의 그림 둘이 그리로 옮겨 간다(내 범위 밖이라 안 건드렸다).
 * ★ 기준 표시(띠·영선·눈금)는 **회색뿐**이고 **잰 토큰만** 쓴다(§2.3).
 */

const PLOT = {h: 128, padL: 30, padR: 10, padB: 20, zMax: 3, r: 6} as const

const ink = stylex.create({
  v: (c: string | null) => ({color: c}),
  bold: {fontWeight: 600},
})

/** 요인 이름 → 그 요인이 **오르면** 커브에 무슨 일인지. 문장이 이 지도를 쓴다. */
const UP_WORD = ['금리 상승', '스티프닝', '벨리 약세'] as const
const DOWN_WORD = ['금리 하락', '플래트닝', '벨리 강세'] as const

/* 조사 **이/가** — 받침이 있으면 「이」, 없으면 「가」.
 * ⚠ 실측 2026-12-01: 「이」로 박아 두니 **「벨리 강세이 평소보다 셈」**이 화면에 섰다.
 *   한글 음절의 종성은 `(코드 − 0xAC00) % 28` 이고 0 이면 받침이 없다. 지어낸 문장은
 *   **사람이 읽는 문장**이라 조사가 틀리면 그 줄 전체가 기계가 쓴 티를 낸다. */
function subjectParticle(word: string): string {
  const ch = word.codePointAt(word.length - 1) ?? 0
  if (ch < 0xac00 || ch > 0xd7a3) return '가'
  return (ch - 0xac00) % 28 === 0 ? '가' : '이'
}

/** 한 줄 문장 — **|z| 가 가장 큰 요인**을 이름으로 부른다. */
function headline(m: CurvePcaModel): string {
  const scored = m.factors.filter((f) => f.z != null)
  if (scored.length === 0) return '이번 주 움직임을 셈할 자료가 모자라다'
  let best = 0
  for (let i = 1; i < m.factors.length; i++) {
    const a = Math.abs(m.factors[i]?.z ?? 0)
    if (a > Math.abs(m.factors[best]?.z ?? 0)) best = i
  }
  const f = m.factors[best]
  const z = f?.z ?? 0
  const word = (z >= 0 ? UP_WORD[best] : DOWN_WORD[best]) ?? f?.name ?? ''
  //   ★ 「평소보다 셈」은 **|z| ≥ 1.5 일 때만** [OWNER] — 아니면 평소 범위라 적는다.
  return `평소 1주 변동 대비 - 이번 주는 ${word}${subjectParticle(word)} ${
    Math.abs(z) >= 1.5 ? '평소보다 셈' : '평소 범위'
  }`
}

/** 세로 점 그림 하나 — x 가 범주(테너), y 가 수. 띠는 부르는 쪽이 켠다. */
function DotField({
  width,
  cats,
  values,
  prior,
  lo,
  hi,
  bands,
  colorOf,
  labelOf,
  title,
  height = PLOT.h,
}: {
  width: number
  cats: readonly string[]
  values: readonly (number | null)[]
  /** 비어 있는 회색 점(1년 전) — 없으면 안 그린다. */
  prior?: readonly (number | null)[]
  lo: number
  hi: number
  /** 회색 ±1σ·±2σ 띠를 그릴까(잔차 z 판만 켠다). */
  bands?: boolean
  colorOf?: (v: number) => string
  labelOf?: (v: number) => string | null
  title: string
  height?: number
}) {
  const x0 = PLOT.padL
  const x1 = width - PLOT.padR
  const yTop = 8
  const yBot = height - PLOT.padB
  const yOf = (v: number) => yBot - ((v - lo) / (hi - lo)) * (yBot - yTop)
  const xOf = (i: number) =>
    cats.length === 1 ? (x0 + x1) / 2 : x0 + PLOT.r + (i * (x1 - x0 - 2 * PLOT.r)) / (cats.length - 1)
  const ticks = bands ? [hi, 0, lo] : [hi, 0, lo]
  return (
    <svg role="img" aria-label={title} viewBox={`0 0 ${width} ${height}`} width={width} height={height}>
      {/*  회색 두 틴트 — 바깥이 ±2σ, 안이 ±1σ. **색이 하나도 없다**(§2.3). */}
      {bands ? (
        <>
          <rect x={x0} y={yOf(2)} width={x1 - x0} height={yOf(-2) - yOf(2)} fill="var(--color-background-muted)" />
          <rect
            x={x0}
            y={yOf(1)}
            width={x1 - x0}
            height={yOf(-1) - yOf(1)}
            fill="var(--color-border-emphasized)"
          />
        </>
      ) : null}
      <line x1={x0} x2={x1} y1={yOf(0)} y2={yOf(0)} stroke="var(--color-text-disabled)" />
      {ticks.map((t) => (
        <text
          key={`tk${t}`}
          x={x0 - 6}
          y={yOf(t) + 4}
          fontSize={10}
          fill="var(--color-text-secondary)"
          textAnchor="end"
        >
          {level(t, bands ? 0 : 2)}
        </text>
      ))}
      {cats.map((c, i) => {
        const v = values[i] ?? null
        const p = prior?.[i] ?? null
        const lab = v == null || labelOf == null ? null : labelOf(v)
        return (
          <g key={c}>
            {/*  1년 전은 **빈 회색 동그라미** — 지금 점과 안 헷갈리게 테두리만 준다. */}
            {p == null ? null : (
              <circle
                cx={xOf(i)}
                cy={yOf(p)}
                r={PLOT.r - 1}
                fill="none"
                stroke="var(--color-text-disabled)"
              />
            )}
            {/*  못 센 값은 **안 그린다** — 0 에 찍으면 「0 이다」가 되고 거짓이다. */}
            {v == null ? null : (
              <circle cx={xOf(i)} cy={yOf(v)} r={PLOT.r} fill={colorOf ? colorOf(v) : 'var(--color-text-secondary)'} />
            )}
            {lab == null ? null : (
              <text
                x={xOf(i) + PLOT.r + 4}
                y={yOf(v as number) + 4}
                fontSize={11}
                fontWeight={600}
                fill={colorOf ? colorOf(v as number) : 'var(--color-text-secondary)'}
              >
                {lab}
              </text>
            )}
            <text
              x={xOf(i)}
              y={height - 4}
              fontSize={11}
              fill="var(--color-text-secondary)"
              textAnchor="middle"
            >
              {c}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/* 테너 잔차 z 의 점 색 — **문턱**이다(부호가 아니다).
 * [OWNER 2026-12-01] 「Cheap = green, Rich = red, neither = gray」 — 위 범례(「초록 = 싸다,
 * 빨강 = 비싸다」)가 약속하는 그 색이고 ±1.5 가 그 약속의 문턱이다. */
function zInk(z: number): string {
  if (z >= 1.5) return TONE_TEXT.good
  if (z <= -1.5) return TONE_TEXT.bad
  return 'var(--color-text-secondary)'
}

/* 팩터 **1주 변화** 점의 색 — 싸냐 비싸냐가 **아니다** [OWNER 2026-12-01] 「Change values:
 * green/red TEXT. Rates, spreads, flies rising = red, falling = green」.
 *
 * ★★★ **같은 띠 부품인데 색의 뜻이 트레이드 표와 다르다.** 저쪽 점은 「싸다/비싸다」이고
 *   이쪽 점은 「올랐다/내렸다」다 ⇒ 그래서 `_ZStrip` 이 색을 **안 정하고 받는다**.
 *   둘을 한 부품 안에서 분기시키면 「어느 뜻으로 칠한 초록인가」를 읽는 사람이 못 가른다.
 * ⚠ 색의 잣대는 **변화량(bp)**이고 자리(z)가 아니다 — 같은 칸의 `ChgCell` 이 그 수로
 *   칠하므로, z 로 칠하면 **한 줄에서 화살표와 점의 색이 어긋나는 날**이 온다(변화가
 *   +0.1bp 인데 z 가 −0.3 인 자리). 한 줄의 두 표시가 같은 사실을 말해야 한다.
 * ⚠ 변화가 **0 이거나 못 셌으면** 색이 없다. */
function moveInk(chgBp: number | null): string | null {
  if (chgBp == null || chgBp === 0) return null
  return chgBp > 0 ? TONE_TEXT.bad : TONE_TEXT.good
}


/* 제 폭을 **스스로 잰다** — 오른쪽 열은 남는 폭을 받으므로 부르는 쪽도 그 수를 모른다.
 * ★ `useFreeHeight` 와 같은 손이다(그 파일 머리말의 되먹임 논의가 그대로 적용된다):
 *   폭은 **부모가 주는 것**이라 그림 폭에 안 달렸다 ⇒ 한 번 재고 끝난다.
 * ⚠ 첫 그림은 `null` 이라 **최소 폭으로** 그린다 — 0 으로 그리면 수화 전 스냅샷에
 *   「그림이 없다」가 찍힌다(그 사고가 이 리포에 이미 적혀 있다). */
function useWidth(): {ref: (el: HTMLElement | null) => void; w: number | null} {
  const node = useRef<HTMLElement | null>(null)
  const [w, setW] = useState<number | null>(null)
  const measure = useCallback(() => {
    const el = node.current
    if (el == null) return
    const next = Math.floor(el.getBoundingClientRect().width)
    setW((prev) => (prev != null && Math.abs(prev - next) < 2 ? prev : next))
  }, [])
  useEffect(() => {
    const el = node.current
    if (el == null || typeof ResizeObserver === 'undefined') return
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [measure])
  const ref = useCallback(
    (el: HTMLElement | null) => {
      node.current = el
      if (el != null) measure()
    },
    [measure],
  )
  return {ref, w}
}

/** 재기 전에 쓰는 최소 폭 — 1920 에서 오른쪽 열이 이보다 좁아질 수 없다. */
const MIN_W = 560

export function Factors({m}: {m: CurvePcaModel}) {
  //   [OWNER] 로딩은 **기본 접힘**이다.
  const [open, setOpen] = useState(false)
  const {ref, w} = useWidth()
  const width = w ?? MIN_W
  const stripW = Math.max(120, width - 80 - 64 - 50 - 40)
  return (
    <VStack gap={2} height="100%" ref={ref}>
      <Text type="supporting" xstyle={ink.bold}>
        이번 주 무엇이 움직였나
      </Text>
      {m.factors.map((f) => (
        <HStack key={f.name} gap={2} vAlign="center">
          {/*  PC 색은 **이름표의 점**에만 — 수와 띠는 그 색을 안 쓴다. */}
          <svg role="img" aria-label={f.name} width={8} height={8} viewBox="0 0 8 8">
            <rect width="8" height="8" rx="2" fill={f.color} />
          </svg>
          <Text>{f.name}</Text>
          <Tooltip content="영업일 다섯 동안 그 요인 점수가 움직인 bp 다.">
            <ChgCell abs={f.chg1wBp} absText={deltaText(f.chg1wBp, 1)} good="down" split="abs" />
          </Tooltip>
          <Tooltip content="지난 1년 1주 변화 분포 위의 이번 주 자리다. 회색 띠가 ±1σ·±2σ 다.">
            <ZStrip
              z={f.z}
              width={stripW}
              label={`${f.name} 1주 변화 자리`}
              ink={moveInk(f.chg1wBp)}
            />
          </Tooltip>
          <Tooltip content="이번 주 변화를 지난 1년 1주 변화의 σ 로 나눈 수다.">
            <Text hasTabularNumbers>{f.z == null ? MISSING : `${signed(f.z, 1)}σ`}</Text>
          </Tooltip>
        </HStack>
      ))}
      <Text type="supporting" color="secondary">
        {headline(m)}
      </Text>

      <HStack gap={2} vAlign="center">
        <Text type="supporting" xstyle={ink.bold}>
          테너별 적정가 대비 (아웃라이트 실행 테너 고르기)
        </Text>
        {/*  ★★★ **범례가 문턱을 적는다 — 2026-12-02.** [OWNER 4.1] 「caption says 초록 =
             싸다, 빨강 = 비싸다 **but dots are black**」.
             실측 2026-12-02: 테너 열넷의 잔차 |z| 최대가 **1.18** 이고 ±1.5 를 넘는 테너가
             **0개**다 ⇒ 점이 검은 것은 고장이 아니라 **「둘 다 아니다」**였다(색 규약의
             「neither = gray」). 그런데 범례가 **문턱을 안 적어서** 「색이 안 나온다」로
             읽혔다 — 약속만 적고 조건을 안 적은 글이다.
             ⇒ 문턱을 글자에 넣는다. 수를 적는 것이 아니라 **색의 조건**을 적는 것이다. */}
        <Text type="supporting" color="secondary">
          초록 = 싸다 (리시브 유리, z ≥ +1.5), 빨강 = 비싸다 (z ≤ −1.5), 회색 = 평소 범위
        </Text>
      </HStack>
      <DotField
        width={width}
        cats={m.tenorRows.map((r) => r.tenor)}
        values={m.tenorRows.map((r) => r.z)}
        lo={-PLOT.zMax}
        hi={PLOT.zMax}
        bands
        colorOf={zInk}
        /*  ★ 이름표는 **색 있는 점에만** [OWNER] — 중립 점까지 적으면 글자가 여덟이다. */
        labelOf={(v) => (v >= 1.5 || v <= -1.5 ? `${signed(v, 1)}σ` : null)}
        title={`테너별 잔차 z · 테너 ${m.tenorRows.length}`}
      />
      {m.missingTenors.length > 0 ? (
        <Text type="supporting" color="secondary">
          {`${m.missingTenors.join(' · ')} 는 일별 이력이 없어 이 그림에 표시되지 않는다`}
        </Text>
      ) : null}

      {/*  바닥 줄 — 모델 신뢰도. `margin-top:auto` 자리를 `StackItem` 없이 쓰므로
           부르는 쪽(Panel 몸통)이 남는 높이를 준다. */}
      <HStack gap={3} vAlign="center">
        <Text type="supporting" xstyle={ink.bold}>
          모델 신뢰도
        </Text>
        <Tooltip content="주성분 셋이 일간 변화의 분산을 각각 몇 % 설명하나.">
          <Text type="supporting" color="secondary" hasTabularNumbers>
            {`설명력 ${m.explained.map((x) => (x == null ? MISSING : level(x, 0))).join(' / ')}%`}
          </Text>
        </Tooltip>
        <Tooltip content="지금 로딩과 1년 전에 추정한 로딩 사이의 |코사인| 이다. 1 에 가까우면 요인 모양이 안 바뀌었다.">
          <Text type="supporting" color="secondary" hasTabularNumbers>
            {/*  ⚠ **소수 셋이다** — 둘로 적으면 실측 0.9986/0.9977/0.9964 가 전부
                 「1.00 / 1.00 / 1.00」으로 뭉개져 **셋이 다 같아 보인다**(실측 2026-12-01).
                 정의역이 [0,1] 이고 쓸모 있는 차이가 소수 셋째 자리에 있다(§1 「정의역이
                 폭을 정한다」의 같은 물음). */}
            {`로딩 유사도 vs 1년 전 ${m.similarity.map((x) => (x == null ? MISSING : level(x, 3))).join(' / ')}`}
          </Text>
        </Tooltip>
        <Tooltip content="로딩과 평균을 이 날짜에 얼렸다. 주 1회 다시 추정한다.">
          <Text type="supporting" color="secondary" hasTabularNumbers>
            {`재추정 ${m.refitDate || MISSING}`}
          </Text>
        </Tooltip>
        {/*  [OWNER] **기본 접힘** — 누르면 로딩 점 그림 셋이 아래에 선다. */}
        <Button
          label={open ? '로딩 접기' : '로딩 보기'}
          tooltip="주성분 셋의 로딩을 테너별 점으로 · 찬 점이 지금, 빈 회색 점이 1년 전이다"
          variant="secondary"
          size="sm"
          onClick={() => setOpen(!open)}
        >
          <Text type="supporting">{open ? '로딩 접기' : '로딩 보기'}</Text>
        </Button>
      </HStack>
      {open ? (
        <HStack gap={2}>
          {m.loadings.map((pc) => (
            <VStack key={pc.name} gap={0}>
              <Text type="supporting" color="secondary">
                {pc.name}
              </Text>
              <DotField
                width={Math.floor((width - 16) / 3)}
                height={104}
                cats={pc.points.map((p) => p.tenor)}
                values={pc.points.map((p) => p.now)}
                prior={pc.points.map((p) => p.prior)}
                lo={-1}
                hi={1}
                colorOf={() => pc.color}
                title={`${pc.name} 로딩 · 지금은 찬 점 · 1년 전은 빈 회색 점`}
              />
            </VStack>
          ))}
        </HStack>
      ) : null}
    </VStack>
  )
}
