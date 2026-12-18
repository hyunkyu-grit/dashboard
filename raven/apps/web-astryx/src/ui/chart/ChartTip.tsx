'use client'

import {Card} from '@astryxdesign/core/Card'
import {Icon} from '@astryxdesign/core/Icon'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {MISSING} from '@/lib/format'

/* 말풍선 **한 벌** — 이 앱의 모든 그림이 같은 상자를 쓴다 [OWNER 2026-11-18 「말풍선 명세는
 * 다 통일하기」].
 *
 * ── 명세 ─────────────────────────────────────────────────────────────────────
 *  ① 상자는 `Card padding={1.5}` — **밝은 바탕**이다(어두운 반전 상자를 쓰지 않는다).
 *  ② 머리 한 줄 = **그 점의 가로 좌표**(날짜 · 구간 · 이름). 보조 글씨 · 흐린 색 · 표 숫자.
 *  ③ 줄마다 `[색 점] 이름 …… 값` — 이름과 값 사이가 **벌어져** 값이 오른쪽에 모인다.
 *     여러 줄일 때 수가 세로로 정렬돼야 눈이 크기를 비교할 수 있다.
 *  ④ 색 점은 **그 계열의 색**이다. 색이 없는 계열은 점을 안 찍는다(빈 자리를 안 만든다).
 *     ⚠ 그 색은 **계열 구분**이지 좋/나쁨이 아니다 — 방향색(초록·빨강)을 여기 쓰지 않는다.
 *  ⑤ 값이 없으면 **`-` 한 글자**. 「아직 못 쟀다」를 문장으로 쓰지 않는다.
 *  ⑥ 꼬리 설명이 필요하면 `TipNote` 한 줄 — 보조 글씨 · 흐린 색.
 *
 * ── 왜 한 벌인가 ─────────────────────────────────────────────────────────────
 * 2026-11-18 전에는 일곱 자리가 제각각이었다(물받이 3 ↔ 1.5 · 머리가 x 이기도 이름이기도 ·
 * 색 점이 있기도 없기도). 같은 제품에서 **같은 동작에 다른 모양**이 나오면 읽는 사람이
 * 매번 다시 읽는다. 바꿀 일이 생기면 **이 파일 하나**다.
 *
 * ⚠ 이 조각은 recharts `Tooltip content={…}` 와 `SeriesChart` 의 십자선 **둘 다** 쓴다.
 *   recharts 쪽은 자리를 recharts 가 잡고, 십자선 쪽은 우리가 잡는다(거기만 다르다).
 */
export function TipBox({
  head,
  children,
  isBare,
}: {
  head?: React.ReactNode
  children: React.ReactNode
  /**
   * **상자를 안 두른다** — 둘레를 이미 누가 댔을 때.
   *
   * ★ Astryx `Tooltip` 은 제 층에 테두리·그림자·물받이를 두른 상자를 세운다. 거기에
   *   `Card` 를 또 넣으면 상자가 **두 겹**이 된다. 그림 위 십자선 말풍선은 둘레가 없어
   *   `Card` 가 필요하고(기본), 칸 말풍선은 `Tooltip` 이 둘레를 대니 맨몸이다.
   *   ⇒ **줄 부품은 같다** — 두 자리의 모양이 갈리지 않는다(이 파일의 「왜 한 벌인가」).
   */
  isBare?: boolean
}) {
  const body = (
    <VStack gap={1}>
      {head == null ? null : (
        <Text type="supporting" color="secondary" hasTabularNumbers>
          {head}
        </Text>
      )}
      {children}
    </VStack>
  )
  return isBare ? body : <Card padding={1.5}>{body}</Card>
}

/** 칸 말풍선 하나의 **속** — 그림만 있는 칸이 수를 넘기는 꼴.
 *
 * ★★★ 그림 칸은 **칸 안에 수를 안 남긴다.** 값 관문이 칸의 `textContent` 를 읽으므로
 *   「그림 옆에 작은 글씨로 수」를 두면 그 칸은 더는 「수 하나」가 아니다(실측 2026-11-18 ·
 *   `PosBar` 머리말). `Tooltip` 의 속은 **열렸을 때만** 층에 서고 칸의 글자에 안 든다
 *   (실측 2026-11-26: SSR 에 말풍선 글자 0건) ⇒ 수를 **말풍선으로** 준다.
 * ★ 명세[OWNER 2026-11-25 2.3]: **이름 · 날짜나 구간 · 단위 붙은 값**. `head` 가 가로
 *   좌표(이름·구간·날짜)이고 `rows` 가 값이다 — 십자선 말풍선과 같은 차례다.
 */
export type CellTip = {
  /** 머리 한 줄 — 그 칸의 **가로 좌표**(계열 이름 · 구간 · 날짜). */
  head?: string
  /** 줄마다 `이름 … 값`. 값은 **이미 글자로 만든 것**이고 단위가 붙어 있다. */
  rows: readonly {name: string; value: string | null; tone?: TipTone}[]
  /** 꼬리 한 줄 — **읽는 법**이다. 수를 여기 적지 않는다. */
  note?: string
}

/** 칸 말풍선의 속을 세운다 — `<Tooltip content={<CellTipBody tip={…} />}>` 로 쓴다. */
export function CellTipBody({tip}: {tip: CellTip}) {
  return (
    <TipBox isBare head={tip.head}>
      {tip.rows.map((r) => (
        <TipRow key={r.name} name={r.name} value={r.value} tone={r.tone} />
      ))}
      {tip.note == null ? null : <TipNote>{tip.note}</TipNote>}
    </TipBox>
  )
}

/** 말풍선의 한 줄. `tone` 은 **계열 색**이고 없으면 점을 안 찍는다. */
export function TipRow({
  name,
  value,
  tone,
}: {
  name: string
  /** 이미 **글자로 만든** 값(단위 포함). `null` 이면 `-` 가 선다. */
  value: string | null
  tone?: TipTone
}) {
  return (
    <HStack gap={1} vAlign="center">
      {tone == null ? null : <Icon icon="stop" size="xsm" color={tone} />}
      <Text type="supporting">{name}</Text>
      {/*  이름과 값을 **벌린다** — 여러 줄일 때 수가 오른쪽에 세로로 모인다. */}
      <StackItem size="fill">
        <Text type="supporting"> </Text>
      </StackItem>
      <Text type="supporting" hasTabularNumbers>
        {value ?? MISSING}
      </Text>
    </HStack>
  )
}

/** 꼬리 설명 한 줄 — 수가 아니라 **읽는 법**을 적는 자리다. */
export function TipNote({children}: {children: React.ReactNode}) {
  return (
    <Text type="supporting" color="secondary">
      {children}
    </Text>
  )
}

/** 점에 쓸 수 있는 색 — Astryx `Icon` 의 비의미 색조(계열 구분용). */
export type TipTone =
  | 'blue'
  | 'red'
  | 'green'
  | 'gray'
  | 'cyan'
  | 'teal'
  | 'yellow'
  | 'orange'
  | 'pink'
  | 'purple'
  | 'primary'
  | 'secondary'
