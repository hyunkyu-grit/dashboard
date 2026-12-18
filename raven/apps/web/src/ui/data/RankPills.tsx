'use client'

/* 변화 순위 알약 — **Astryx 판.** 옛 `components/curve/RankingTiles.tsx` 를 대신한다.
 *
 * 코이핀 `corp`·`fi`·`wei`·`fact` 의 Performance Rankings 를 복제한 자리다:
 * 묶음을 **옆으로 늘어놓고** 묶음마다 세로 알약 더미 · **0 선 위는 좁힘, 아래는 벌어짐** ·
 * 묶음 이름이 **0 선 자리**에 선다.
 *
 * ── 그대로 옮긴 규율 (축 A) ─────────────────────────────────────────────────
 *   · 정렬은 **값**으로 한다(`sortTiles`) — 못 잰 것은 **맨 뒤**. 글자로 정렬하면
 *     「가장 많이 좁혀졌다」 자리에 빈 칸이 선다.
 *   · 틴트 **4단(분위)** — 색은 좋/나쁨, 단은 크기. 셈은 `heat.ts` 그대로.
 *   · 누를 수 있는 알약만 누른다(`seriesId`). 아니면 **단추가 아니다**.
 *
 * ⛔ Recharts 를 쓰지 않는다 — 이것은 **그림이 아니라 이름표 붙은 알약 목록**이다.
 *   막대 축도 눈금도 없고, 축이 생기면 그때 다시 본다.
 */

import { Button } from '@astryxdesign/core/Button'
import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout'
import { Text } from '@astryxdesign/core/Text'
import { type Good, quartileCuts, quartileStep, stepTint } from '@/components/curve/heat'
import { Panel } from '../shell/Panel'

export type Pill = {
  id: string
  label: string
  value: number | null
  text: string
  /** 누르면 켜질 계열. 없으면 **안 눌린다**. */
  seriesId?: string
}

export type PillColumn = {
  id: string
  label: string
  pills: readonly Pill[]
}

/** 변화 오름차순 · 못 잰 것은 뒤로. **순수 함수라 시험이 읽는다.** */
export function sortPills<T extends Pill>(pills: readonly T[]): T[] {
  return [...pills].sort((a, b) => {
    const av = a.value
    const bv = b.value
    const aNull = av == null || !Number.isFinite(av)
    const bNull = bv == null || !Number.isFinite(bv)
    if (aNull && bNull) return 0
    if (aNull) return 1
    if (bNull) return -1
    return (av as number) - (bv as number)
  })
}

const GOOD_TOKEN = '--color-success'
const BAD_TOKEN = '--color-error'

export function RankPills({
  title,
  source,
  info,
  columns,
  good = 'down',
  onPick,
}: {
  title: string
  source?: string
  info?: string
  columns: readonly PillColumn[]
  good?: Good
  onPick?: (seriesId: string) => void
}) {
  const cuts = quartileCuts(columns.flatMap((c) => c.pills.map((p) => p.value)))
  const tint = (v: number | null): string | undefined => {
    if (good === 'none' || v == null || !Number.isFinite(v) || v === 0) return undefined
    const isGood = good === 'up' ? v > 0 : v < 0
    return stepTint(quartileStep(v, cuts), isGood ? GOOD_TOKEN : BAD_TOKEN)
  }

  return (
    <Panel title={title} source={source} info={info} fill>
      <HStack gap={3} vAlign="start">
        {columns.map((col) => {
          const ts = sortPills(col.pills)
          const live = ts.filter((t) => t.value != null && Number.isFinite(t.value))
          const tightened = live.filter((t) => (t.value as number) < 0)
          const widened = live.filter((t) => (t.value as number) >= 0)
          const pill = (t: Pill) =>
            t.seriesId && onPick ? (
              <Button
                key={t.id}
                /*  ⚠ 이름표를 **옛 판과 같은 글자**로 둔다(`특은채 1Y-11.4`). 옛 알약은
                    `aria-label` 이 없어 접근 이름이 **글자 그대로의 이어붙임**이었고,
                    사이에 빈칸을 넣으면 값 명세가 「조작부 이름이 바뀌었다」로 잡는다. */
                label={`${t.label}${t.text}`}
                variant="ghost"
                size="sm"
                width="100%"
                style={{ background: tint(t.value), justifyContent: 'space-between' }}
                onClick={() => onPick(t.seriesId as string)}
              >
                <HStack gap={2} vAlign="center" width="100%">
                  <Text type="supporting">{t.label}</Text>
                  <StackItem size="fill" />
                  <Text type="supporting" hasTabularNumbers>
                    {t.text}
                  </Text>
                </HStack>
              </Button>
            ) : (
              <StackItem key={t.id} style={{ background: tint(t.value), width: '100%' }}>
                <HStack gap={2} vAlign="center" paddingInline={2}>
                  <Text type="supporting">{t.label}</Text>
                  <StackItem size="fill" />
                  <Text type="supporting" hasTabularNumbers>
                    {t.text}
                  </Text>
                </HStack>
              </StackItem>
            )
          return (
            <StackItem key={col.id} size="fill">
              <VStack gap={0.5}>
                {tightened.map(pill)}
                {/*  0 선 — 묶음 이름이 **그 자리**에 선다(코이핀 실측). */}
                <StackItem style={{ background: 'var(--color-background-muted)', width: '100%' }}>
                  <HStack gap={1} hAlign="center" paddingInline={2}>
                    <Text type="supporting" color="secondary">
                      {col.label}
                    </Text>
                  </HStack>
                </StackItem>
                {widened.map(pill)}
              </VStack>
            </StackItem>
          )
        })}
      </HStack>
    </Panel>
  )
}
