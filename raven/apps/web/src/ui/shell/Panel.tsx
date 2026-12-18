/* 패널 — **Astryx `Card` 판.** 옛 `components/Panel.tsx`(248줄)를 대신한다.
 *
 * ── 머리는 제목 하나 + 오른쪽 끝 한 줄 (축 A: 뜻 · 축 B: 모양) ────────────────
 * [OWNER 2026-11-04 실측] 코이핀 `082311` 의 패널 15개가 전부 「제목 글자 + 오른쪽 끝 작은
 * 회색 아이콘」뿐이다. 상태(「일부」·「SOON」)는 **지우지 말고** 출처 줄 앞 낱말로 옮긴다 —
 * 저쪽에 없는 것은 「칸」이지 「사실」이 아니다(`guards/panel-head.test.ts` 의 뜻).
 *
 * ── ★★★ 재는 자의 **손잡이**를 지킨다 ───────────────────────────────────────
 * 값 명세(`measure/manifest.py`)와 글자 자가 패널을 **`.sr-panel` 로 집는다.** 옛 판의
 * 주석이 「`sr-panel` 은 자가 잡을 손잡이다 — 그림도 안 그린다」라고 적었고, 실제로
 * `globals.css` 에 `.sr-panel` 규칙이 **하나도 없다**(`.sr-panel-body` 만 있다).
 * ⇒ 그 글자를 그대로 들고 간다. **CSS 가 0줄이라 Astryx 와 안 싸우고**, 안 들고 가면
 *   옮긴 화면의 패널이 **값 명세에서 통째로 사라져** 축 A 위반으로 찍힌다.
 *
 * 나머지 손잡이는 `data-*` 다 — Astryx 부품이 **rest props 를 뿌리 DOM 에 그대로 흘린다**
 * (`astryx docs styling/styling-basics` → `rest-props-prop-drilling`). 클래스보다 안전하다:
 * 옛 CSS 가 그 이름을 집을 길이 원리상 없다.
 */

import type { ScreenStatus } from '@/lib/ia'
import { DEV_SOURCE, stripDevSource } from '@/components/Panel'
import { Card } from '@astryxdesign/core/Card'
import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout'
import { Heading, Text } from '@astryxdesign/core/Text'
import { Tooltip } from '@astryxdesign/core/Tooltip'

/** 상태 → 출처 줄 **맨 앞 낱말**. 옛 `components/Panel.tsx` 의 `STATUS` 와 **같은 글자**다 —
 *  다르게 적으면 값 명세가 「이름표가 바뀌었다」로 잡는다. `live` 는 말하지 않는다
 *  (모든 패널에 초록 배지를 달면 아무 뜻이 없다). */
const STATUS_WORD: Record<ScreenStatus, string | null> = {
  live: null,
  partial: '일부',
  empty: '빈칸',
  soon: 'SOON',
}

export function Panel({
  title,
  source,
  info,
  badge,
  status,
  actions,
  fill,
  children,
}: {
  title: string
  /** 기준일·단위 한 줄. **원천 식별자는 적지 않는다** — 그건 `info` 뒤로 간다(감사 M12). */
  source?: string
  /** ⓘ 뒤에 서는 한 줄. 정의·원천 식별자. */
  info?: string
  /** 「일부」·「SOON」 — 출처 줄 **맨 앞 낱말**이다. 테두리 알약이 아니다. */
  badge?: string
  /** 화면 상태 — `badge` 를 손으로 적는 대신 이쪽을 준다(글자는 `STATUS_WORD` 한 곳). */
  status?: ScreenStatus
  actions?: React.ReactNode
  /** 몸통이 남는 높이를 다 쓰나(표·그림). 끄면 내용 높이다. */
  fill?: boolean
  children: React.ReactNode
}) {
  /*  ★★★ **원천 식별자는 화면에 안 적는다 — ⓘ 뒤로 간다**(감사 2026-11-12 M12 · 86건·33화면).
      `public/data/risk.json` 같은 토막이 출처 줄에 서면 트레이더가 읽을 것이 아니다.
      가르는 자(`DEV_SOURCE`·`stripDevSource`)는 **옛 `components/Panel.tsx` 한 곳**에
      있고 거기서 가져온다 — 두 번째 판본을 만들면 한쪽이 반드시 낡는다.
      ⚠ 3단계에 옛 `Panel.tsx` 를 지울 때 이 둘만 `src/ui/shell/` 로 옮긴다. */
  const devSource = source != null && DEV_SOURCE.test(source)
  const shown = devSource ? stripDevSource(source) : source
  const tip = devSource ? [info, source].filter(Boolean).join('\n출처: ') : info
  const word = badge ?? (status ? STATUS_WORD[status] : null)

  return (
    <Card
      className="sr-panel"
      data-panel=""
      padding={0}
      height={fill ? '100%' : undefined}
      variant="default"
    >
      <VStack gap={0} height={fill ? '100%' : undefined}>
        <HStack gap={2} vAlign="center" padding={3} data-panel-head="">
          <Heading level={2}>{title}</Heading>
          {tip && (
            <Tooltip content={tip}>
              {/*  얹으면 뜬다 — 누르는 것이 아니다. `aria-label` 로 자가 읽을 수 있게 둔다
                  (옛 판의 `title=`+`aria-label` 과 같은 뜻). */}
              <Text type="supporting" color="secondary" aria-label={tip} data-panel-info="">
                i
              </Text>
            </Tooltip>
          )}
          <StackItem size="fill">
            <Text type="supporting" color="secondary"> </Text>
          </StackItem>
          {word && (
            <Text type="supporting" color="secondary" data-panel-badge="">
              {word}
            </Text>
          )}
          {shown && (
            <Text type="supporting" color="secondary" data-panel-source="">
              {shown}
            </Text>
          )}
          {actions}
        </HStack>
        {/*  넘치면 **여기가** 구른다 — 패널은 안 자란다. [OWNER 2026-11-09]
            「창에서 스크롤하는거 싫은데」 · 상자 안 스크롤은 2026-11-03 결정대로 살아 있다. */}
        <StackItem size="fill" isScrollable>
          {/*  몸통은 **세로 흐름**이다 — 그림이 `flex:1` 로 남는 높이를 가져가려면
               부모가 flex column 이어야 한다(`SeriesChart height="fill"`). */}
          {/*  ★ **몸통에 손잡이를 단다.** 값 명세는 「패널 몸통의 잎」을 세는데, 손잡이가
               없으면 패널 전체를 몸통으로 보고 **머리 글자(제목·출처)까지 잎으로** 센다
               (실측 2026-11-16: `curve/vol` 에서 제목 둘이 새 글자로 찍혔다).
               옛 판의 `.sr-panel-body` 와 같은 일이고, 그 클래스는 CSS 가 붙어 있어
               안 쓴다(`container-type` 과 표 규칙) — `data-*` 로 둔다. */}
          <VStack gap={2} padding={3} height="100%" data-panel-body="">
            {children}
          </VStack>
        </StackItem>
      </VStack>
    </Card>
  )
}
