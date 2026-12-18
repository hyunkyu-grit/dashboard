import {Heading} from '@astryxdesign/core/Heading'
import {HStack} from '@astryxdesign/core/HStack'
import {Text} from '@astryxdesign/core/Text'
import {VStack} from '@astryxdesign/core/VStack'
import {MISSING, type Good, level as fmtLevel} from '@/lib/format'
import {Delta} from '../../../app/(shell)/home/now/_fmt'

/* 화면 머리의 큰 수 — 한 패널이 답하는 물음을 칸 서넛으로(옛 `components/HeadlineStrip`).
 *
 * ★ **수준에는 색이 없다.** 색은 변화의 것이다.
 * ★ 단위는 숫자에 안 붙이고 옆에 둔다 — 칸이 열로 설 때 숫자만 정렬되어야 한다.
 * ★ 「0」과 「아직 못 잰다」는 다르다 — `null` 이면 `-` 한 글자이고 `0` 이 아니다.
 *
 * ★ 변화 칸(`d1`)은 **옵션**이다 — 2026-11-18 에 GLOBAL › 커브가 그 줄을 쓴다(옛
 *   `components/HeadlineStrip` 이 수준 아래에 `DeltaCell` 을 한 줄 세웠다). 두 번째 변화
 *   부품을 짓지 않고 **`Delta` 를 부른다**(색·화살표 규칙이 거기 한 곳에 있다).
 * ⚠ 자리 수를 **반드시** 넘긴다 — 옛 판의 기본값은 `dDigits ?? (digits === 0 ? 0 : 1)` 이고
 *   그 기본을 안 베끼면 계약 수가 `7,992.0` 으로 찍힌다.
 */
export type HeadlineItem = {
  key: string
  /** 이 수가 무엇인지 — 작게 위에 선다. */
  eyebrow: string
  level: number | null
  unit: string
  digits: number
  /**
   * 글자를 **부르는 쪽이** 지을 수 있다. 기본은 `level(level, digits)` 인데, 옛 판이
   * 그 자리에서 `signed`(천 단위 구분)를 쓴 칸이 있다 — 서식을 여기서 통일하면 그 화면의
   * 수가 옛 판과 달라진다(`Delta` 의 `text` 와 같은 까닭).
   */
  text?: string
  /** 변화 — 주면 수준 아래에 한 줄이 선다. 안 주면 그 줄이 없다(옛 캘린더 둘). */
  d1?: number | null
  good?: Good
  /** 변화의 자리 수. 기본은 옛 판 그대로 `digits === 0 ? 0 : 1`. */
  dDigits?: number
}

export function HeadlineStrip({items}: {items: readonly HeadlineItem[]}) {
  return (
    <HStack gap={6} wrap="wrap" vAlign="start">
      {items.map((h) => (
        <VStack key={h.key} gap={0.5}>
          <Text type="supporting" color="secondary">
            {h.eyebrow}
          </Text>
          <HStack gap={1} vAlign="end">
            <Heading level={3}>
              {h.text ?? (h.level == null ? MISSING : fmtLevel(h.level, h.digits))}
            </Heading>
            <Text type="supporting" color="secondary">
              {h.unit}
            </Text>
          </HStack>
          {h.good != null && (
            <Delta value={h.d1} good={h.good} digits={h.dDigits ?? (h.digits === 0 ? 0 : 1)} />
          )}
        </VStack>
      ))}
    </HStack>
  )
}
