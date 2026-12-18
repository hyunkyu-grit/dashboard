'use client'

import * as stylex from '@stylexjs/stylex'
import {HStack, StackItem} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import type {ReactNode} from 'react'

/* **칸 너비의 색 띠 소제목** — 한 줄짜리 묶음 머리 [대기줄 #13 · OWNER 2026-11-25 #12].
 *
 * ── 왜 집 부품이 아닌가 ────────────────────────────────────────────────────
 * Astryx 에 **없다**: `Banner` 는 알림(아이콘·닫기·역할)이고, `Divider` 는 글자를 안 받고,
 * `Badge` 는 **알약**이다. `today/home` 의 READ 가 그 `Badge` 로 칠하고 있었는데
 * 「칠해진 소제목」이라는 일은 하지만 **띠가 아니다** — 목업의 TODAY 는 칸 너비를 꽉 채운
 * 색 띠다. 날 `style={{}}` 로 그리는 길은 `astryx-check` 의 `inline-style` 이 막고, 막는
 * 것이 맞다 ⇒ 공유 키트에 **한 벌**.
 *
 * ── 규칙을 어떻게 지켰나 ───────────────────────────────────────────────────
 * ★★★ **배치는 `HStack`, 글자는 `Text`, StyleX 는 «바탕 색 한 줄»만** 든다.
 *   첫 판은 `div`+`span` 에 StyleX 로 다 그렸고 `astryx-check` 가 **아홉 건**을 집었다
 *   (`raw-layout` 다섯 · `raw-px` 둘 …). 면제를 더하는 길은 **막혀 있다** — 그 자의
 *   면제 수는 **줄기만 한다**(톱니). ⇒ 규칙을 **지키는 쪽**으로 다시 짰다:
 *     · 높이는 `HStack` 의 `padding` 이 만든다(`26px` 을 글자로 적지 않는다).
 *     · 글자 치수는 `Text` 의 `type` 이 든다(`label` = 묶음 머리 · `supporting` = 메타).
 *     · 남는 StyleX 는 **바탕 토큰과 역상 글자색** 뿐이고 **px·hex 가 0** 이다.
 * ⚠ 역상 글자는 `Text` 의 이름 붙은 색 갈래에 **없다**(primary·secondary·success…) ⇒
 *   그 한 자리만 `xstyle` 로 색을 건다. 그 갈래가 생기면 이 파일에서 그 줄이 빠진다.
 *
 * ── 쓰는 규약 ──────────────────────────────────────────────────────────────
 * · **칸 너비**다 — 알약이 아니다. 묶음이 어디서 시작하는지가 줄 전체로 보인다.
 * · 갈래 이름은 **뜻**이고 색이 아니다(`neutral`·`accent`·`good`·`bad`). 색을 바꾸려면
 *   이 파일의 네 줄이다.
 * · 오른쪽 메타는 **한 토막**(건수·기준일)이다. 문장을 넣지 않는다 — 소제목이다.
 */

const band = stylex.create({
  //   바탕 — 갈래 넷. ⚠ **낱개 속성**으로 적는다(줄임 `background` 는 동적 StyleX 에서
  //   조용히 죽는 자리이고, 정적이어도 그 규율을 지킨다 — `swatch.tsx` 머리말).
  neutral: {backgroundColor: 'var(--color-background-muted)'},
  accent: {backgroundColor: 'var(--color-accent)'},
  good: {backgroundColor: 'var(--color-success)'},
  bad: {backgroundColor: 'var(--color-error)'},
  //   짙은 띠 위의 **역상** 글자. `Text` 의 색 갈래에 없는 한 자리다.
  inkOn: {color: 'var(--color-background-card)'},
})

export type BandTone = 'neutral' | 'accent' | 'good' | 'bad'

/** 짙은 띠인가 — `neutral` 만 연해서 글자가 검다. */
const reversed = (tone: BandTone) => tone !== 'neutral'

export function BandHead({
  label,
  meta,
  tone = 'neutral',
}: {
  /** 묶음 이름 — **한 줄의 이름씨**다. 문장이 아니다. */
  label: string
  /** 오른쪽 끝의 메타 한 토막(건수·기준일). 없으면 안 선다. */
  meta?: string
  tone?: BandTone
}) {
  return (
    <HStack
      xstyle={band[tone]}
      hAlign="between"
      vAlign="center"
      padding={1}
      gap={2}
      width="100%"
    >
      <Text type="label" xstyle={reversed(tone) ? band.inkOn : undefined}>
        {label}
      </Text>
      {meta ? (
        <Text type="supporting" xstyle={reversed(tone) ? band.inkOn : undefined}>
          {meta}
        </Text>
      ) : null}
    </HStack>
  )
}

/** 오른쪽이 **부품**인 판 — 조작부가 띠 안에 서는 자리. */
export function BandHeadRow({
  label,
  tone = 'neutral',
  children,
}: {
  label: string
  tone?: BandTone
  children?: ReactNode
}) {
  return (
    <HStack
      xstyle={band[tone]}
      hAlign="between"
      vAlign="center"
      padding={1}
      gap={2}
      width="100%"
    >
      <Text type="label" xstyle={reversed(tone) ? band.inkOn : undefined}>
        {label}
      </Text>
      <StackItem>{children}</StackItem>
    </HStack>
  )
}
