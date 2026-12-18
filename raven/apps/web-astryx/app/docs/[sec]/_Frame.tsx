'use client'

import {Link} from '@astryxdesign/core/Link'
import {Layout, LayoutContent, LayoutPanel} from '@astryxdesign/core/Layout'
import {Outline, type OutlineItem} from '@astryxdesign/core/Outline'
import {Selector} from '@astryxdesign/core/Selector'
import {HStack, VStack} from '@astryxdesign/core/Stack'
import {Text} from '@astryxdesign/core/Text'
import {useMediaQuery} from '@astryxdesign/core/hooks'
import * as stylex from '@stylexjs/stylex'
import {useCallback, useState} from 'react'

/* 문서 한 장의 **틀** — `documentation-technical` 템플릿 그대로.
 *
 * 템플릿에서 가져온 것: `Layout contentWidth` + 오른쪽에 **붙어 따라오는 차례**(`Outline`)
 * + 좁아지면 차례를 **고르개로 눕히는** 것 + `display-1` 제목 + 「마지막 고침」 줄.
 * 걷어낸 것: AI 도움 카드 · 설치 코드 토막 · 복사 단추 — 우리 글은 **인계**이지
 * 제품 설치 안내가 아니다.
 *
 * ⚠ 템플릿은 붙는 자리를 날 `style={{position:'sticky', top:24}}` 로 적는다. 이 리포는
 *   날 `style` 과 날 px 를 막으므로 **StyleX** 로 옮겼다(컴파일되는 규칙이다).
 */
const doc = stylex.create({
  //   차례가 **따라온다** — 긴 글에서 어디쯤인지 늘 보인다.
  outline: {position: 'sticky', insetBlockStart: 24, alignSelf: 'start', paddingBlockStart: 24},
})

export function DocFrame({
  title,
  asks,
  backHref,
  outline,
  children,
}: {
  title: string
  asks: string
  backHref: string
  outline: readonly OutlineItem[]
  children: React.ReactNode
}) {
  const [activeId, setActiveId] = useState<string | undefined>(outline[0]?.id)
  //   768 은 템플릿이 쓰는 수 그대로다 — 우리가 고른 치수가 아니다.
  // astryx-ok: 중단점 — 미디어 질의는 토큰을 못 읽는다(CSS 변수가 그 자리에 안 선다)
  const isNarrow = useMediaQuery('(max-width: 768px)')

  const scrollToId = useCallback((id: string) => {
    setActiveId(id)
    const target = document.getElementById(id)
    if (target != null) {
      target.scrollIntoView({behavior: 'smooth', block: 'start'})
      window.history.pushState(null, '', `#${id}`)
    }
  }, [])

  return (
    <Layout
      height="auto"
      contentWidth={960}
      end={
        isNarrow ? undefined : (
          <LayoutPanel
            isScrollable={false}
            label="이 장의 차례"
            role="complementary"
            xstyle={doc.outline}
          >
            <Outline items={[...outline]} onActiveIdChange={setActiveId} />
          </LayoutPanel>
        )
      }
      content={
        <LayoutContent isScrollable={false} padding={8}>
          <VStack gap={8}>
            <VStack gap={2}>
              <HStack gap={2} vAlign="center">
                <Link href={backHref}>← 화면으로</Link>
                <Text type="supporting" color="secondary">
                  인수인계 문서
                </Text>
              </HStack>
              <Text type="display-1">{title}</Text>
              {/*  섹션이 **답하는 물음** — `lib/ia.ts` 의 `asks` 다. 새로 안 쓴다. */}
              <Text type="supporting" color="secondary">
                {asks}
              </Text>
              {isNarrow && (
                <Selector
                  label="이 장의 차례"
                  isLabelHidden
                  options={outline.map((o) => ({value: o.id, label: o.label}))}
                  value={activeId}
                  onChange={scrollToId}
                  width="100%"
                />
              )}
            </VStack>
            {children}
          </VStack>
        </LayoutContent>
      }
    />
  )
}
