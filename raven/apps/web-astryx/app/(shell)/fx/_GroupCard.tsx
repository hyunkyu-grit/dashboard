'use client'

import {Card} from '@astryxdesign/core/Card'
import {Collapsible} from '@astryxdesign/core/Collapsible'
import {HStack, VStack} from '@astryxdesign/core/Layout'
import {Icon} from '@astryxdesign/core/Icon'
import {
  ArrowPathRoundedSquareIcon,
  ArrowTrendingUpIcon,
  ChartBarSquareIcon,
  CubeIcon,
  FireIcon,
  ScaleIcon,
  SparklesIcon,
  TruckIcon,
} from '@heroicons/react/24/outline'
import {Heading, Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {DEV_SOURCE, stripDevSource} from '@/src/ui/shell/devSource'
import {colorVars, radiusVars} from '@astryxdesign/core/theme/tokens.stylex'
import * as stylex from '@stylexjs/stylex'
import {useState} from 'react'

/* 묶음 한 칸 — **`table-collapsible` 템플릿 그대로**.
 *
 * `pnpm exec astryx template table-collapsible --type page` 를 떠서 그 안의
 * `AccountGroupCard` 를 받았다. 템플릿이 푸는 문제가 우리 문제와 같다:
 *   「Several tables on one page, each in a collapsible card with its own columns —
 *    for groups that do not share a schema, where one table would stand full of empty cells」
 * 원자재가 꼭 그렇다 — 귀금속(달러/트로이온스) · 산업금속(달러/톤 · 센트/파운드) ·
 * 지수와 운임(지수)은 **단위가 달라** 한 표에 못 합친다.
 *
 * 템플릿에서 **그대로** 가져온 것:
 *   · `Card padding={2}` + `Collapsible` · 여는 손잡이가 묶음 이름을 든다
 *   · 이름 왼쪽의 **네모 아이콘 타일**(24px · `--radius-inner` · `--color-background-muted`)
 *   · 손잡이에 `paddingBlock={2} paddingInline={2}` — 손잡이 자체에는 물받이가 없다
 *   · 표 위 `paddingBlockStart={3}` — 없으면 손잡이 글줄과 표 머리가 한 덩이로 읽힌다
 * 우리 사정으로 **다르게 한 것**:
 *   · 오른쪽 요약을 **수가 아니라 원천 줄**로 둔다. 접힌 묶음이 수 하나를 보이는 것이
 *     템플릿의 뜻인데, 우리 수는 묶음 안에서 **단위가 달라 합이 없다**(합을 지어내면 거짓).
 *     대신 「언제 자료인가」가 접힌 채로도 늘 보여야 하는 한 줄이다.
 *   · 이름은 **옛 화면의 글자 그대로**(`산업금속 — 7계열`) 한 덩이로 둔다. 템플릿처럼
 *     이름과 수를 쪼개면 값 관문이 「사라진 글자」로 센다.
 */
/*  ★★★ 아이콘 표는 **여기(클라이언트)** 에 둔다. 부품은 함수라 서버에서 못 넘긴다 —
    서버 쪽 `page.tsx` 에서 `icon={ScaleIcon}` 로 주자 「Functions cannot be passed to
    Client Components」로 500 이 났다(이 리포에서 **다섯 번째** 같은 자리다).
    ⇒ 서버는 **글자 열쇠**만 넘기고 그림은 이 쪽이 고른다. */
const ICONS = {
  precious: ScaleIcon,
  base: CubeIcon,
  index: TruckIcon,
  ags: SparklesIcon,
  energy: FireIcon,
  curve: ArrowTrendingUpIcon,
  //   상관은 **두 계열을 맞대 보는** 칸이다.
  corr: ChartBarSquareIcon,
  //   계보는 **답이 아니다** — 되짚어 보는 칸이라 돌아가는 화살표다.
  lineage: ArrowPathRoundedSquareIcon,
} as const

export type GroupIcon = keyof typeof ICONS

const TILE_SIZE = 24

const styles = stylex.create({
  tile: {
    display: 'grid',
    placeItems: 'center',
    width: TILE_SIZE,
    height: TILE_SIZE,
    flexShrink: 0,
    borderRadius: radiusVars['--radius-inner'],
    backgroundColor: colorVars['--color-background-muted'],
  },
})

export function GroupCard({
  id,
  title,
  icon,
  summary,
  defaultOpen = true,
  children,
}: {
  /** 흔들리지 않는 자 — 제목을 고쳐도 값 관문이 안 빨개진다. */
  id?: string
  title: string
  icon: GroupIcon
  /** 접힌 채로도 보여야 하는 한 줄 — 우리에겐 **기준일과 창**이다. */
  summary: string
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  const [isOpen, setOpen] = useState(defaultOpen)
  /*  ★★★ **원천 식별자는 화면에 안 적는다 — ⓘ 뒤로 간다** (감사 M12 · 2026-11-12).
      `Panel` 은 이 자를 쓰는데 **여기는 안 썼다** ⇒ `bbg_data.timeseries (MariaDB · dbro
      읽기 전용)` 같은 토막이 **25패널**의 출처 줄에 글자로 서 있었다(실측 2026-11-20 ·
      50화면 글자 전수). 걷은 글자는 사라지는 것이 아니라 ⓘ 뒤로 옮겨 간다.
      ⚠ 값 관문은 「없어진 글자(출처)」로 찍는다 — `docs/RULE_CHANGES.md` 에 등록했다. */
  const devSource = DEV_SOURCE.test(summary)
  const shown = devSource ? stripDevSource(summary) : summary
  return (
    /*  ★★★ `.sr-panel` 과 `data-panel-*` 는 **꾸밈이 아니라 측정 계약**이다 —
        `apps/web/measure/manifest.py` 가 그 글자로 패널을 찾는다. 템플릿 구조(`Card` +
        `Collapsible`)는 그대로 두고 표식만 같이 낸다.
        ⚠ 안 달면 값 관문이 **패널 0개**를 보고 줄 전부를 「없어짐」으로 찍는다
          (실측 2026-11-18: 다섯 줄이 통째로 사라진 것처럼 나왔다). */
    <Card className="sr-panel" data-panel="" data-panel-id={id} padding={2}>
      <Collapsible
        isOpen={isOpen}
        onOpenChange={setOpen}
        trigger={
          <HStack
            gap={2}
            vAlign="center"
            hAlign="between"
            paddingBlock={2}
            paddingInline={2}
            data-panel-head=""
          >
            <HStack gap={2} vAlign="center">
              <HStack xstyle={styles.tile}>
                <Icon icon={ICONS[icon]} size="sm" />
              </HStack>
              {/*  이름은 **머리**다 — 측정기가 `h2` 를 찾으므로 `Heading` 으로 세운다.
                   글자는 옛 화면 그대로(`산업금속 — 7계열`). */}
              <Heading level={2}>{title}</Heading>
            </HStack>
            <HStack gap={2} vAlign="center">
              {devSource && (
                <Tooltip content={summary}>
                  <Text
                    type="supporting"
                    color="secondary"
                    aria-label={summary}
                    data-panel-info=""
                  >
                    i
                  </Text>
                </Tooltip>
              )}
              {shown && (
                <Text color="secondary" data-panel-source="">
                  {shown}
                </Text>
              )}
            </HStack>
          </HStack>
        }
      >
        <VStack paddingBlockStart={3}>{children}</VStack>
      </Collapsible>
    </Card>
  )
}
