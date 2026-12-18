'use client'

/* ★ **`apps/web/src/ui` 에서 가져온 사본 (2026-11-16).** 새 앱이 제 키트를 가진다 —
 *   옛 앱은 `:3177` 로 돌고 있어서 거기서 고치면 쓰는 사람 화면이 같이 바뀐다.
 *   가져온 뒤의 수정은 **여기서만** 한다(옛 사본은 그날로 얼어붙는다). */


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
import { Tooltip } from '@astryxdesign/core/Tooltip'
import { CellTipBody } from '../chart/ChartTip'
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

/** 고른 방향으로 세운다 — 못 잰 것은 **언제나 뒤**다(뒤집어도 앞으로 오지 않는다). */
export function ordered<T extends Pill>(pills: readonly T[], order: 'asc' | 'desc'): T[] {
  const up = sortPills(pills)
  if (order === 'asc') return up
  const has = up.filter((p) => p.value != null && Number.isFinite(p.value))
  const none = up.filter((p) => !(p.value != null && Number.isFinite(p.value)))
  return [...has.reverse(), ...none]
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
/*  좋/나쁨이 **없는** 수를 칠하는 색 — 한 가지 색의 농도 계단이다.
    방향색(초록·빨강)을 쓰면 없는 판단을 지어낸다(캐논 「좋/나쁨 색은 변화분에만」). */
const LEVEL_TOKEN = '--color-data-categorical-blue'

export function RankPills({
  id,
  title,
  source,
  info,
  columns,
  good = 'down',
  unit,
  tint: tintMode = 'good-bad',
  order = 'asc',
  onPick,
  actions,
}: {
  /** 흔들리지 않는 자 — `Panel` 로 그대로 흘린다. */
  id?: string
  title: string
  source?: string
  info?: string
  columns: readonly PillColumn[]
  /** 말풍선에 붙는 단위(`bp`·`%`) — 알약 **글자는 안 바뀐다**. 없으면 맨수로 적는다. */
  unit?: string
  good?: Good
  /**
   * 칠하는 법. 기본 `good-bad` 는 **부호로 갈라** 초록·빨강을 쓴다(크레딧 — 좁혀짐/벌어짐).
   * `level` 은 **크기 하나로** 한 가지 색의 계단을 쓴다 — 좋/나쁨이 없는 수(σ 의 분포 자리)에
   * 쓴다. 계단은 둘 다 **같은 사분위**라 부품이 하나다.
   */
  tint?: 'good-bad' | 'level'
  /**
   * 위에 오는 쪽. 기본은 **작은 것이 위**(크레딧 — 많이 좁혀진 것이 위라 음수가 먼저다).
   * `desc` 는 **큰 것이 위**(변동성 — 분포 자리가 높은 것이 먼저다).
   * ⚠ 값을 뒤집어(−v) 넣는 길은 **안 쓴다** — 농도(사분위)가 같이 뒤집힌다.
   */
  order?: 'asc' | 'desc'
  onPick?: (seriesId: string) => void
  /** 머리 오른쪽 — 보기 토글. `DenseTable`·`Panel` 과 같은 자리다. */
  actions?: React.ReactNode
}) {
  const cuts = quartileCuts(columns.flatMap((c) => c.pills.map((p) => p.value)))
  const tint = (v: number | null): string | undefined => {
    if (v == null || !Number.isFinite(v)) return undefined
    //   크기 농도 — 부호로 안 가른다. 0 도 **칠한다**(0 이 「못 잼」이 아니라 값이다).
    if (tintMode === 'level') return stepTint(quartileStep(v, cuts), LEVEL_TOKEN)
    if (good === 'none' || v === 0) return undefined
    const isGood = good === 'up' ? v > 0 : v < 0
    return stepTint(quartileStep(v, cuts), isGood ? GOOD_TOKEN : BAD_TOKEN)
  }

  /** 음수(좁혀진) 알약이 가장 많은 열의 수 — 0 선을 그 아래 한 줄에 세운다. */
  const topRows = Math.max(
    0,
    ...columns.map(
      (c) =>
        ordered(c.pills, order).filter(
          (t) => t.value != null && Number.isFinite(t.value) && (t.value as number) < 0,
        ).length,
    ),
  )

  return (
    <Panel id={id} title={title} source={source} info={info} actions={actions} fill>
      <HStack gap={3} vAlign="start">
        {columns.map((col) => {
          /*  0 선을 **열끼리 나란히** 맞춘다 — 음수 알약이 적은 열은 위를 빈 줄로 채운다.
              [OWNER 2026-11-16] 「공공/금융/회사채를 평행하게」 */
          const ts = ordered(col.pills, order)
          const live = ts.filter((t) => t.value != null && Number.isFinite(t.value))
          const tightened = live.filter((t) => (t.value as number) < 0)
          const widened = live.filter((t) => (t.value as number) >= 0)
          /*  ★ **커서 아래에 열 이름과 단위 붙은 값** [OWNER 2026-11-25 2.3]. 알약 안에는
              이름과 맨수뿐이라 「어느 열의 것인가」와 「무슨 단위인가」가 빠져 있었다. */
          const pill = (t: Pill) => (
            <Tooltip
              key={t.id}
              content={
                <CellTipBody
                  tip={{
                    head: col.label,
                    rows: [{ name: t.label, value: `${t.text}${unit ?? ''}` }],
                  }}
                />
              }
            >
              {t.seriesId && onPick ? (
              <Button
                /*  ⚠ 이름표를 **옛 판과 같은 글자**로 둔다(`특은채 1Y-11.4`). 옛 알약은
                    `aria-label` 이 없어 접근 이름이 **글자 그대로의 이어붙임**이었고,
                    사이에 빈칸을 넣으면 값 명세가 「조작부 이름이 바뀌었다」로 잡는다. */
                label={`${t.label}${t.text}`}
                variant="ghost"
                size="sm"
                width="100%"
                // astryx-ok: 알약 연속 농도 — 같은 까닭 (GAPS G2b)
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
              ) : ( // astryx-ok: 알약 연속 농도 — 같은 까닭 (GAPS G2b)
                <StackItem style={{ background: tint(t.value), width: '100%' }}>
                  <HStack gap={2} vAlign="center" paddingInline={2} paddingBlock={1}>
                    <Text type="supporting">{t.label}</Text>
                    <StackItem size="fill" />
                    <Text type="supporting" hasTabularNumbers>
                      {t.text}
                    </Text>
                  </HStack>
                </StackItem>
              )}
            </Tooltip>
          )
          return (
            <StackItem key={col.id} size="fill">
              <VStack gap={0.5}>
                {/*  빈 줄 — 글자가 없다. 자리만 차지해서 0 선을 맞춘다. */}
                {Array.from({length: topRows - tightened.length}, (_, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: 2026-11-26 — 이 줄들은 **서로 구별되지 않는 빈 자리**다(글자 없음·`aria-hidden`). 자리말고는 신원이 없어서 자리를 열쇠로 쓰는 것이 맞다. 값이 든 줄은 바로 아래 `tightened.map(pill)` 이고 그쪽은 제 `id` 로 열쇠를 짓는다.
                  <HStack key={`pad-${col.id}-${i}`} paddingBlock={1} paddingInline={2} aria-hidden>
                    {/*  ★ JSX 는 **빈칸만 있는 자식을 지운다** — 그러면 빈 줄이 여백 높이로
                        쪼그라들어 0 선이 여전히 어긋난다(실측). 줄바꿈 없는 빈칸을 쓴다. */}
                    <Text type="supporting">{' '}</Text>
                  </HStack>
                ))}
                {tightened.map(pill)}
                {/*  0 선 — 묶음 이름이 **그 자리**에 선다(코이핀 실측). */}
                {/* astryx-ok: 알약 연속 농도 — 같은 까닭 (GAPS G2b) */}
                <StackItem style={{ background: 'var(--color-background-muted)', width: '100%' }}>
                  <HStack gap={1} hAlign="center" paddingInline={2} paddingBlock={1}>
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
