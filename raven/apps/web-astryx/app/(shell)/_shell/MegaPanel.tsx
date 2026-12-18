'use client'

import {Card} from '@astryxdesign/core/Card'
import {Grid} from '@astryxdesign/core/Grid'
import {Icon} from '@astryxdesign/core/Icon'
import {Link} from '@astryxdesign/core/Link'
import {Stack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Heading, Text} from '@astryxdesign/core/Text'
import {TopNavMegaMenuItem} from '@astryxdesign/core/TopNav'
import * as stylex from '@stylexjs/stylex'
import {MENU_COPY, MENU_DOORS, SECTION_META} from './meta'
import type {NavSection} from './Shell'

/* 메가 메뉴 **안쪽 두 칸** — 왼쪽 항목 격자, 오른쪽 표지 카드.
 *
 * ── 템플릿에서 그대로 ────────────────────────────────────────────────────────
 * `shell-top-nav` 의 `MegaItems`/`MegaFeatured` 꼴을 그대로 쓴다: 항목은
 * `TopNavMegaMenuItem`(아이콘 타일 + 제목 + 한 줄) 을 **2열 `Grid`** 에 담고, 두 칸의
 * **폭을 StyleX 로 못 박는다.** 못 박는 까닭이 템플릿 주석에 적혀 있다 — 패널이 제 내용에
 * 맞춰 커지면 탭을 옮길 때마다 패널이 **크기가 바뀌며 깜빡인다.**
 *
 * ── 표지 카드만 **직접 짓는다**(그리고 그 까닭) ──────────────────────────────
 * 템플릿의 `TopNavMegaMenuFeaturedCard` 가 **안쪽에서** 정하는 네 가지를 오너가 못 박았고,
 * 그것들은 부품 밖에서 못 고친다:
 *   · 그림이 카드 **안쪽 폭을 꽉** 채운다(오른쪽에 회색 틈이 없다)
 *   · 카드 높이가 **왼쪽 격자 높이와 같다**
 *   · 눈썹 글(대문자 · 자간)
 *   · 링크가 **카드 바닥에** 붙는다
 * ⇒ 바깥 두 부품(`TopNavMegaMenu`·`TopNavMegaMenuItem`)은 디자인 시스템 것을 쓰고
 *   이 카드 한 장만 Astryx **기본 부품으로** 짓는다. 새 색·새 치수는 없다.
 */
const ITEMS_W = 620
const FEATURED_W = 280

const mega = stylex.create({
  //   항목 칸 — 템플릿처럼 패널의 한 줄을 다 차지하고 폭을 못 박는다.
  items: {gridColumn: '1 / -1', width: ITEMS_W},
  featured: {width: FEATURED_W},
})

const fc = stylex.create({
  /*  카드 — 그림이 둥근 모서리를 따라 **잘리게** 한다. 그래서 `overflow:hidden` 이고
      안쪽 물받이는 0 이다(물받이가 있으면 그림 옆에 틈이 생긴다 — 오너가 본 그 회색 틈).
      높이는 `Card height` **프롭**으로 — 2026-11-20 `xstyle-dup-prop` 이 잡았다(프롭이 있는 건 프롭으로). */
  card: {overflow: 'hidden'},
  /*  그림 자리 — **4:3 고정**. 모든 패널이 같은 비율이라 한 식구로 보인다.
      ⚠ 받은 그림은 336x240(= 1.4:1)이라 비율이 조금 다르다 ⇒ `cover` 로 **채우고 넘치는
        쪽을 자른다**(늘리지 않는다 — 늘리면 선 굵기가 틀어진다). */
  /*  그림 자리 — 받은 그림의 **제 비율**(336x240 = 1.4:1)로 폭을 꽉 채운다.
      ⚠ 4:3 을 **강제하지 않는다**: `cover` 로 맞추면 오너가 그린 그림의 좌우가 잘린다.
        폭이 모든 카드에서 같으므로 높이도 같다 ⇒ 한 식구로 보이는 조건은 그대로다.
      ⚠ 실측 2026-11-18 에 두 길이 막혔다 — 그림에 `height:100%` 만 주면 높이가 `auto` 로
        풀리고, 그림에 `aspect-ratio` 를 걸면 **교체 원소라 계산값이 `auto` 로 남는다**.
        상자에 비율을 걸고 그림을 절대 자리로 붙이면 이번엔 상자 높이가 0 이 됐다. */
  art: {flexShrink: 0, overflow: 'hidden'},
  img: {width: '100%', height: 'auto', objectFit: 'cover', display: 'block'},
  //   눈썹 — 섹션 이름. 글자는 이미 대문자지만 자간을 벌려 「이름표」로 읽히게 한다.
  eyebrow: {letterSpacing: '0.08em'},
})

export function MegaItems({section}: {section: NavSection}) {
  const meta = SECTION_META[section.id]
  const icon = meta ? <Icon icon={meta.icon} size="md" color="secondary" /> : undefined
  /*  ★ 항목이 많은 섹션은 **문**만 연다(`MENU_DOORS`). 나머지 화면은 사라지는 것이 아니라
      섹션에 들어가면 **탭 줄에 그대로** 있다 — 메가 메뉴는 색인이 아니라 들머리다.
      ⚠ 문의 주소는 `subs` 에서 **찾아서** 쓴다 — 주소를 여기 다시 적으면 `ia.ts` 가
        바뀔 때 죽은 링크가 된다. 못 찾은 문은 **안 세운다**(죽은 문을 세우지 않는다). */
  const doors = MENU_DOORS[section.id]
  const items = doors
    ? doors.flatMap((d) => {
        const target = section.subs.find((s) => s.id === d.to)
        return target ? [{key: d.to, title: d.label, desc: d.desc, href: target.href}] : []
      })
    : section.subs.map((s) => ({
        key: s.id,
        title: s.label,
        /*  설명은 **메뉴용 짧은 글**(`MENU_COPY`)이다 — 한 줄에 서야 해서 `ia.ts` 의
            `what`(문서용 긴 글)과 **다른 글**을 쓴다. 표에 없으면 `what` 이 선다. */
        desc: MENU_COPY[`${section.id}/${s.label}`] ?? s.what,
        href: s.href,
      }))

  return (
    <Stack xstyle={mega.items}>
      <Grid columns={2} gap={2}>
        {items.map((it) => (
          <TopNavMegaMenuItem
            key={it.key}
            title={it.title}
            description={it.desc}
            icon={icon}
            href={it.href}
          />
        ))}
      </Grid>
    </Stack>
  )
}

export function MegaFeatured({section}: {section: NavSection}) {
  const meta = SECTION_META[section.id]
  if (!meta) return null
  return (
    <Stack xstyle={mega.featured}>
      <Card variant="muted" padding={0} height="100%" xstyle={fc.card}>
        <VStack height="100%">
          <VStack xstyle={fc.art}>
            {/*  ★ 그림은 **오너가 그려 준 파일**이다(`public/menu-art/`, 336x240, 바탕이
                 구워져 있다). 짝은 `meta.ts` 가 **이름표로** 짓는다 — 배열 순서가 아니다.
                 ⚠ Astryx 에 그림 부품이 없다 ⇒ 날 `img` 다. 배치 부품이 아니라서 화면
                   규칙(`raw-layout`)에도 안 걸린다.
                 ⚠ `cover` 라 카드 폭에 **꽉 찬다** — 레터박스(위아래 빈 띠)가 안 생긴다. */}
            {meta.art ? (
              <img
                src={`/menu-art/${meta.art}`}
                alt={`${section.label} illustration`}
                {...stylex.props(fc.img)}
              />
            ) : null}
          </VStack>
          <VStack gap={1} padding={3} height="100%">
            <Text type="supporting" color="secondary" xstyle={fc.eyebrow}>
              {section.label}
            </Text>
            <Heading level={4}>{section.asks ?? section.label}</Heading>
            <Text type="supporting" color="secondary">
              {meta.blurb}
            </Text>
            {/*  링크를 **바닥으로** 민다 — 빈 칸이 글 아래가 아니라 글과 링크 **사이**에 선다. */}
            <StackItem size="fill" />
            {/*  ★ [OWNER 2026-11-18] 「그림 밑에 "OPEN" 부분에는 **인수인계를 위한 문서**를
                 적어줄거임」 ⇒ 화면이 아니라 **그 섹션의 문서**로 간다. 화면으로 가는 길은
                 왼쪽 항목 격자가 이미 열 몇 개를 들고 있다 — 이 자리는 「먼저 읽을 것」이다. */}
            <Link href={`/docs/${section.id}`}>Open →</Link>
          </VStack>
        </VStack>
      </Card>
    </Stack>
  )
}
