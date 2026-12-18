import {HStack} from '@astryxdesign/core/HStack'
import {Icon} from '@astryxdesign/core/Icon'
import {Text} from '@astryxdesign/core/Text'
import {MISSING, type Good, bp, level, rate, toneOf, unsignedDelta} from '@/lib/format'

/* 찍히는 **글자**는 전부 `apps/web/lib/format.ts` 가 낸다 — 두 번째 서식기를 안 짓는다.
 * 두 판본은 반올림 경계에서 **반드시** 갈리고, 그 차이는 눈에 안 띈다.
 * 여기 있는 것은 「어느 함수를 부르나」와 「Astryx 부품으로 어떻게 세우나」뿐이다.
 */

/** 수준 한 칸의 글자 — 옛 `FiccTable::Level` 과 **같은 분기**다. */
export function levelText(
  now: number | null,
  kind: 'rate' | 'bp' | 'px',
  digits: number,
): string {
  if (now == null) return MISSING
  return kind === 'rate' ? rate(now) : kind === 'bp' ? bp(now) : level(now, digits)
}

/** 변화 글자 — 옛 `components/DeltaCell` 의 부호 규칙 그대로(0 은 `+0.0`). */
export function deltaText(d: number | null | undefined, digits: number): string {
  const body = unsignedDelta(d, digits)
  if (!body) return MISSING
  const neg = d != null && d < 0 && Number(body.replace(/,/g, '')) !== 0
  return `${neg ? '-' : '+'}${body}`
}

/**
 * 변화 칸 — **오르내림 색은 템플릿의 방식**이다(`dashboard` 템플릿 `MetricCard`):
 * 방향을 **화살표 아이콘의 success/error 색**이 말하고 수는 기본 잉크로 둔다.
 *
 * ⚠ 색이 말하는 것은 「올랐나」가 아니라 **「우리에게 좋은가」**다(`toneOf(delta, good)`).
 *   금리 −3bp 는 **↓ 가 초록**이다 — 수는 내렸고 채권은 강세라 좋다.
 * ⬜ 옛 Argus 의 `--sr-good/--sr-bad` 와 「글리프 없음」 규율은 이 판에서 **보류**다(브리프).
 *   쓴 자리는 `reports/phase3.md` 의 오르내림 표에 전부 적혀 있다 — 한 번에 갈아끼운다.
 */
export function Delta({
  value,
  good,
  digits,
  text: override,
}: {
  value: number | null | undefined
  good: Good
  digits: number
  /**
   * 글자를 **부르는 쪽이** 짓는다 — 화면마다 부호 규약이 다르다. 옛 `scan/plan` 의 `Chg`
   * 는 `signed()`(음수에만 빼기표)였고 옛 `DeltaCell` 은 늘 부호를 달았다. 둘을 한 꼴로
   * 밀면 그 화면의 수가 옛 판과 달라진다 ⇒ 서식은 받고 **색·화살표만** 여기서 짓는다.
   */
  text?: string
}) {
  const text = override ?? deltaText(value, digits)
  if (text === MISSING) {
    return (
      <Text color="secondary" hasTabularNumbers>
        {MISSING}
      </Text>
    )
  }
  const tone = toneOf(value, good)
  return (
    <HStack gap={1} vAlign="center" hAlign="end">
      {tone === 'good' || tone === 'bad' ? (
        <Icon
          icon={(value ?? 0) >= 0 ? 'arrowUp' : 'arrowDown'}
          size="xsm"
          color={tone === 'good' ? 'success' : 'error'}
        />
      ) : null}
      <Text hasTabularNumbers>{text}</Text>
    </HStack>
  )
}

/** 수 뒤 작은 꼬리(`4.406%` 의 `%`). 꼬리는 좋/나쁨 색을 **안 물려받는다**. */
export function Num({value, unit}: {value: string; unit?: string}) {
  return (
    <HStack gap={0.5} vAlign="end" hAlign="end">
      <Text hasTabularNumbers>{value}</Text>
      {unit ? (
        <Text type="supporting" color="secondary">
          {unit}
        </Text>
      ) : null}
    </HStack>
  )
}
