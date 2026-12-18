/* 패널 — **대시보드 경로 전용** 틀. `Card` + `Layout`(머리 · 구르는 몸통).
 *
 * ── 이 래퍼가 더하는 것 (앱 전용) ──────────────────────────────────────────
 * · 제목 `Heading` + ⓘ `Tooltip` · 상태 낱말(일부/빈칸/SOON) · `actions` 슬롯
 * · 출처 줄에서 **원천 식별자를 걷는다**(감사 M12 · `devSource.ts`) — 걷은 글자는 ⓘ 로 간다
 * · `fill` — 패널이 남는 높이를 받고 **몸통만 구른다**([OWNER 2026-11-03] 「상자 안 스크롤 유지」 ·
 *   [OWNER 2026-11-09] 「창에서 스크롤하는거 싫은데」)
 * · 값 관문의 **손잡이**: `className="sr-panel"` · `data-panel-id` · `data-panel-head/body/source/badge/info`
 *   (`apps/web/measure/manifest.py` 가 이 글자로 패널·몸통·출처를 집는다 — 꾸밈이 아니라 측정 계약.
 *   `globals.css` 에 `.sr-panel` 규칙은 0줄이라 Astryx 와 안 싸운다)
 *
 * ── 2026-11-20 에 뺀 것 — Astryx 가 이미 주는 것을 손으로 다시 짰던 자리 ───
 * ① `Card padding={0}` 을 끄고 머리 `HStack padding={3}` · 몸통 `VStack padding={3}` 으로 **다시
 *    넣던 것** → Card 문서의 패턴 그대로 **`Card` + `Layout padding`** 으로. 머리는 `LayoutHeader`,
 *    몸통은 `LayoutContent isScrollable`(기본값) — 구르는 영역·여백·머리 분리를 **부품이** 한다.
 *    `astryx component Card` 「Pair a card w/ Layout when you need a structured header, scrollable content」.
 * ② 출처 줄을 오른쪽으로 밀던 **빈 `StackItem fill` + 공백 `Text`** → `HStack hAlign="between"`.
 * ③ `variant="default"`(기본값) 삭제.
 * ④ `DEV_SOURCE` 를 옛 앱 `@/components/Panel.tsx` 에서 수입하던 것 → `./devSource`.
 * ⚠ 템플릿 경로(`today/*`)는 템플릿의 제 구조를 쓴다 — 거기서 이 Panel 은 덤프가 없을 때의
 *   **빈 상태 한 장**에만 선다(`.claude/CLAUDE.md`).
 */

import type {ScreenStatus} from '@/lib/ia'
import {Card} from '@astryxdesign/core/Card'
import {HStack, Layout, LayoutContent, LayoutHeader, VStack} from '@astryxdesign/core/Layout'
import {Heading, Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {DEV_SOURCE, stripDevSource} from './devSource'

/** 상태 → 출처 줄 **맨 앞 낱말**. 옛 `components/Panel.tsx` 의 `STATUS` 와 **같은 글자**다 —
 *  다르게 적으면 값 명세가 「이름표가 바뀌었다」로 잡는다. `live` 는 말하지 않는다. */
const STATUS_WORD: Record<ScreenStatus, string | null> = {
  live: null,
  partial: '일부',
  empty: '빈칸',
  soon: 'SOON',
}

export function Panel({
  id,
  title,
  value,
  source,
  info,
  badge,
  status,
  actions,
  fill,
  rowsAll,
  children,
}: {
  /** 흔들리지 않는 자 — 값 관문이 줄을 가리는 열쇠. 없으면 제목으로 떨어진다. */
  id?: string
  title: string
  /**
   * **대표값** — 제목과 **같은 줄**에 서는 한 수 [OWNER · 2.7].
   *
   * ★ 판이 말하는 것이 한 수로 요약되는 자리에만 쓴다 — **명세가 그 값을 댄 판**에만.
   *   아무 판에나 붙이면 「제목 옆의 수」가 무슨 수인지 읽는 사람이 매번 추측해야 한다.
   * ⚠ **단위를 같이 넘겨라**(`3.754%` · `-6.3bp`). 슬롯은 글자를 그대로 세운다 —
   *   여기서 서식을 짓지 않는다(서식은 `lib/format` 한 곳이다).
   * ⚠ 제목과 **한 줄**이므로 길면 머리가 접힌다(`wrap`). 한 수 말고 문장을 넣지 마라.
   */
  value?: string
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
  /** **줄이 하나도 안 잘려야 하는 칸** — `RowSnap` 이 몸통을 내용만큼 키운다.
   *  [OWNER 2026-11-20] 「Fixed Income must show all KTB tenors it lists without scrolling」.
   *  ⚠ 그만큼 **같은 열의 다른 칸이 줄어든다** — 열이 모자라면 누군가는 구른다. */
  rowsAll?: boolean
  children: React.ReactNode
}) {
  const devSource = source != null && DEV_SOURCE.test(source)
  const shown = devSource ? stripDevSource(source) : source
  const tip = devSource ? [info, source].filter(Boolean).join('\n출처: ') : info
  const word = badge ?? (status ? STATUS_WORD[status] : null)

  return (
    <Card
      className="sr-panel"
      data-panel=""
      data-panel-id={id}
      padding={0}
      height={fill ? '100%' : undefined}
    >
      {/*  여백은 `Layout padding` 한 수(3)가 머리·몸통에 같이 준다 — 「한 패딩 토큰을 머리·몸통·
           바닥에 같이」(`astryx docs layout/layout-spacing`). `fill` 이 아니면 내용만큼 자란다. */}
      <Layout
        height={fill ? 'fill' : 'auto'}
        padding={3}
        header={
          <LayoutHeader>
            {/*  머리는 **접힌다(`wrap`)** — 좁은 열에서 조작부가 말줄임으로 잘렸다(이 리포는 말줄임 금지).
                 왼쪽 제목·ⓘ, 오른쪽 상태·출처·조작부 — 둘 사이는 `hAlign="between"` 이 민다. */}
            <HStack gap={2} vAlign="center" hAlign="between" wrap="wrap" data-panel-head="">
              <HStack gap={2} vAlign="center">
                <Heading level={2}>{title}</Heading>
                {/*  ★ 대표값 — 제목 **바로 옆**, ⓘ **앞**이다. ⓘ 뒤에 두면 제목과 수
                     사이에 아이콘이 끼어 「제목 · ⓘ · 수」로 읽힌다. */}
                {value && <Text hasTabularNumbers data-panel-value="">{value}</Text>}
                {tip && (
                  <Tooltip content={tip}>
                    {/*  얹으면 뜬다 — 누르는 것이 아니다. `aria-label` 로 자가 읽을 수 있게 둔다. */}
                    <Text type="supporting" color="secondary" aria-label={tip} data-panel-info="">
                      i
                    </Text>
                  </Tooltip>
                )}
              </HStack>
              <HStack gap={2} vAlign="center" wrap="wrap">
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
            </HStack>
          </LayoutHeader>
        }
        content={
          /*  넘치면 **여기가** 구른다(`isScrollable` 기본값) — 패널은 안 자란다.
              ★ 몸통 손잡이 `data-panel-body` — 값 명세가 「패널 몸통의 잎」을 센다. 없으면 머리
                글자(제목·출처)까지 잎으로 센다(실측 2026-11-16). */
          <LayoutContent label={title}>
            <VStack gap={2} height="100%" data-panel-body="" data-panel-rows={rowsAll ? 'all' : undefined}>
              {children}
            </VStack>
          </LayoutContent>
        }
      />
    </Card>
  )
}
