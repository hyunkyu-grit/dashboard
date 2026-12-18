import {
  Layout,
  LayoutContent,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Stack'

/* 판 하나짜리 화면의 **틀 한 벌** — `analytics-dashboard` 계열 템플릿의 뼈대.
 *
 * [OWNER 2026-11-17] 「최대한 템플릿을 따르면서 갈 수 있게 구조 설정」.
 *
 * ── 왜 틀을 하나 둬야 했나 (실측) ───────────────────────────────────────────
 * 화면마다 `VStack height="100%"` + `StackItem size="fill"` + `HStack` + 곁칸
 * `VStack width={...}` 를 손으로 다시 짰다. 그러다 **같은 함정을 네 번** 밟았다:
 *   ① `StackItem size="fill"` 은 **`flex-grow` 뿐**이다(basis auto) — 형제 여럿을 다
 *      `fill` 로 두면 반씩 나뉘는 게 아니라 **내용이 큰 쪽이 다 먹는다**.
 *   ② 그래서 줄 높이를 수로 박게 되고, 그 수가 화면마다 다르게 굳었다.
 *   ③ 머리줄(기준일·단위)을 화면마다 `HStack` 으로 다시 짰다 — 템플릿은 그 자리가
 *      `LayoutHeader` 다.
 *   ④ 곁칸 폭이 420·460·480·520·560 으로 흩어졌다.
 * ⇒ 자리는 **여기 한 곳**이다. 화면은 「무엇을 어느 칸에」만 말한다.
 *
 * ── 규칙 ────────────────────────────────────────────────────────────────────
 * · 줄은 `main` 과 (있으면) `side` 둘이다. **셋은 안 받는다** — 1440 에서 세 칸은
 *   어느 칸도 표 하나를 못 담는다(이 리포가 세 번 겪었다).
 * · 줄 높이를 **안 주면 남는 높이를 나눠 받는다**(`grow`). 수로 주면 그만큼만 쓴다.
 *   한 화면에서 **높이를 안 준 줄은 하나**여야 한다 — 위 ①의 까닭.
 * · 넘치는 것은 **패널 몸통**이 구른다(창은 안 구른다 · 2026-11-03 결정).
 */
export type BoardRow = {
  key: string
  /** 넓은 쪽. 이 줄이 답하는 것이 여기 선다. */
  main: React.ReactNode
  /** 좁은 쪽(오른쪽). 없으면 `main` 이 폭을 다 쓴다. */
  side?: React.ReactNode
  /** 줄 높이. **안 주면 남는 높이를 받는다** — 한 화면에 그런 줄은 하나만. */
  height?: number
  /** 곁칸 폭. 기본은 `SIDE_W` — 화면마다 다른 수를 쓰지 않는다. */
  sideWidth?: number
}

/** 곁칸의 기본 폭 — 표 대여섯 열이나 큰 수 넷이 안 잘리는 폭. */
export const SIDE_W = 460

export function Board({
  rows,
  meta,
  aside,
  asideLabel,
}: {
  rows: readonly BoardRow[]
  /** 머리줄 — 기준일·엔진·단위 따위. 글자 조각들로 준다(템플릿의 머리 칸). */
  meta?: React.ReactNode
  /** 오른쪽 붙박이 칸(설명·알림). 본문과 **따로 구른다**. */
  aside?: React.ReactNode
  asideLabel?: string
}) {
  return (
    <Layout
      height="fill"
      /* 네 칸이 다 이 한 수에서 여백을 뽑는다 — 칸 사이 솔기의 기본값과 같은 4 다. */
      padding={4}
      header={meta ? <LayoutHeader hasDivider>{headerRow(meta)}</LayoutHeader> : undefined}
      end={
        aside ? (
          <LayoutPanel width={SIDE_W} role="complementary" label={asideLabel ?? '곁 설명'}>
            {aside}
          </LayoutPanel>
        ) : undefined
      }
      content={
        <LayoutContent>
          <VStack gap={3} height="100%">
            {rows.map((r) => {
              const body = r.side ? (
                <HStack gap={3} height="100%" vAlign="stretch">
                  <StackItem size="fill">{r.main}</StackItem>
                  <StackItem>
                    <VStack width={r.sideWidth ?? SIDE_W} height="100%">
                      {r.side}
                    </VStack>
                  </StackItem>
                </HStack>
              ) : (
                r.main
              )
              return r.height == null ? (
                /* 높이를 안 준 줄 — 남는 높이를 받는다. */
                <StackItem key={r.key} size="fill">
                  {body}
                </StackItem>
              ) : (
                <StackItem key={r.key}>
                  <VStack height={r.height}>{body}</VStack>
                </StackItem>
              )
            })}
          </VStack>
        </LayoutContent>
      }
    />
  )
}

function headerRow(meta: React.ReactNode) {
  return (
    <HStack gap={3} wrap="wrap" vAlign="center">
      {meta}
    </HStack>
  )
}
