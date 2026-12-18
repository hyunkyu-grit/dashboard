'use client'

import {AppShell} from '@astryxdesign/core/AppShell'
import {Icon} from '@astryxdesign/core/Icon'
import {LinkProvider} from '@astryxdesign/core/Link'
import {Tab, TabList} from '@astryxdesign/core/TabList'
import {
  TopNav,
  TopNavHeading,
  TopNavItem,
  TopNavMegaMenu,
} from '@astryxdesign/core/TopNav'
import {StackItem, VStack} from '@astryxdesign/core/Layout'
import Link from 'next/link'
import {usePathname} from 'next/navigation'
import {MegaFeatured, MegaItems} from './MegaPanel'
import {SECTION_META} from './meta'

/* 셸 — **`shell-top-nav` 템플릿**(`astryx template shell-top-nav`).
 *
 * 템플릿의 **네** 자리를 그대로 쓴다: `AppShell variant="surface" contentPadding={6}` 틀 ·
 * `TopNav` 의 `heading`(= `TopNavHeading` + 마크 로고) · `centerContent`(= `TopNavItem`
 * 들, 각자 `icon` 을 단다) · `endContent`(= HUGINN 꼬리표) · 본문 `VStack`.
 *
 * ★★★ **메가 메뉴** [OWNER 2026-11-17] 「커서가 탭에 머물면 내비 **바로 아래로** 패널이
 *   열린다」 — 템플릿의 `TopNavMegaMenu` 가 **그 자다.** 그래서 새 라이브러리를 안 들였고
 *   (Radix 도 없다) 손으로 열고 닫는 코드도 안 썼다. 그 부품이 이미 하는 일:
 *     · 머무름 의도(열기·닫기 지연) — 우리는 지연만 80/150 으로 맞춘다(기본 150/250).
 *     · 방아쇠 → 패널로 커서를 옮길 때 **안 닫힌다**(둘이 한 머무름 울 안에 있다).
 *     · 방아쇠끼리 옮기면 내용만 **즉시 바뀐다**.
 *     · 글쇠(Tab·Enter·Esc)와 `aria-expanded`, 열렸을 때의 알약 바탕과 뒤집히는 꺾쇠.
 *     · 열림·닫힘 움직임과 `prefers-reduced-motion`.
 *   ⇒ 우리가 더하는 것은 **내용**뿐이다(항목 격자 + 표지 카드 = `MegaPanel.tsx`).
 *
 * 걷어낸 것과 **까닭**:
 *   · `stylex` 로 폭을 1,100px 로 가둔 것 — 조밀한 데스크 화면은 **폭을 다 쓴다.**
 *   · `NavIcon` — 로고를 **원형 강조색 바탕**에 두르는 부품이다. 오너가 준 마크는
 *     제 바탕(`#16181B` 둥근 네모)을 이미 들고 있어 타일이 두 겹이 된다 ⇒ `<img>` 직결.
 *
 * ★★★ **되살린 것 — `endContent`** [OWNER 2026-11-24]. 2026-11-17 에는 「그 자리에 둘 것이
 *   아직 없다」며 비워 뒀는데(안 눌리는 돋보기보다 비는 쪽이 낫다) 이제 **HUGINN** 이 생겼다.
 *   구분선은 **슬롯이 달라서 부품이 그린다** — 손으로 넣지 않는다.
 *
 * ★ 하위 탭은 **두 곳에** 선다 — 메가 메뉴 안(설명과 함께 · 들어가기 전에 고른다)과
 *   화면 위 `TabList`(들어간 뒤 옮긴다). 둘은 다른 일을 한다.
 * ★ 아이콘·표지 그림·표지 글은 **`meta.ts` 한 표**다. 메뉴를 더하려면 거기 한 줄이다.
 *   ⚠ 서버에서 못 넘긴다 — 부품과 함수는 직렬화가 안 된다. 그래서 자료(`sections`)는
 *     서버가, 모양(`meta.ts`)은 이 쪽이 든다.
 */

/** 상단 내비의 마크 — **오너가 준 SVG 다섯**(`public/brand/`)이고 다시 그리지 않는다.
 *
 * ★★★ **`width`/`height` 를 꼭 적는다.** 다섯 파일 전부 `width="512" height="512"` 가
 *   박혀 있어서 안 적으면 512px 로 선다(실측).
 * ★★★ **32px 이하는 `-small`**. 큰 판은 하프톤 점이 250개라 20px 에서 점 하나가
 *   0.14px 이 되어 회색 뭉치로 보인다. 작은 판은 49개다. 그래서 `size` 를 받고
 *   **파일 이름을 여기서 고른다** — 부르는 쪽이 고르게 하면 한 자리는 반드시 틀린다.
 *   (`raven` 은 꺾쇠 둘이라 작은 판이 **없다** — 크기만 줄인다.)
 * ⚠ `NavIcon` 으로 감싸지 **않는다**. 그 부품은 **원형 강조색 바탕**을 두르는데
 *   우리 마크는 제 바탕(`#16181B` 둥근 네모)을 이미 들고 있어 타일이 두 겹이 된다.
 * ⚠ `alt=""` 다 — 이름표 글자(`RAVEN`·`MUNINN`·`HUGINN`)가 옆에 서므로 마크가
 *   같은 말을 또 하면 읽는 자가 두 번 듣는다.
 */
function Mark({name, size}: {name: 'raven' | 'muninn' | 'huginn'; size: number}) {
  const small = name !== 'raven' && size <= 32
  return (
    <img
      src={`/brand/${name}${small ? '-small' : ''}.svg`}
      width={size}
      height={size}
      alt=""
    />
  )
}

/** 머무름 의도 — 스쳐 지나갈 때 깜빡이지 않을 만큼만 기다린다 [OWNER 2026-11-17]. */
const OPEN_MS = 80
/** 떠난 뒤 닫기까지 — 방아쇠와 패널 사이를 건너갈 틈이다. */
const CLOSE_MS = 150

export type NavSub = {
  id: string
  label: string
  href: string
  /** 그 화면이 **무엇인가** 한 줄 — `lib/ia.ts` 의 `what` 이다. 메가 메뉴의 부제. */
  what?: string
}
export type NavSection = {
  id: string
  label: string
  href: string
  /** 그 섹션이 **답하는 물음** — `lib/ia.ts` 의 `asks` 다. 표지 카드의 제목. */
  asks?: string
  subs: NavSub[]
}

export function Shell({
  sections,
  children,
}: {
  sections: NavSection[]
  children: React.ReactNode
}) {
  const path = usePathname()
  const top = path.split('/')[1] ?? ''
  const sub = path.split('/')[2] ?? ''
  const here = sections.find((s) => s.id === top)

  return (
    <LinkProvider component={Link}>
      <AppShell
        variant="surface"
        contentPadding={6}
        topNav={
          <TopNav
            label="Raven 섹션"
            heading={
              <TopNavHeading
                heading="RAVEN"
                logo={<Mark name="raven" size={28} />}
                headingHref="/home/now"
              />
            }
            centerContent={[
              /*  ★★★ **MUNINN 꼬리표** [OWNER 2026-11-24] — 「오늘 있는 것 전부」의 이름이다.
                  탭이 아니라 **묶음 이름표**라서 `isSelected` 가 「HUGINN 이 아니면 켜짐」이다
                  ⇒ MUNINN 안에 있는 동안 알약이 **둘** 켜진다(묶음 + 그 안의 탭). 그게 설계다 —
                  하나만 켜면 「지금 어느 쪽에 있나」를 꼬리표가 못 말한다.
                  ⚠ `href` 는 홈이다. 꼬리표를 눌러 갈 곳은 「MUNINN 의 처음」이고 그건 홈이다. */
              <TopNavItem
                key="__muninn"
                label="MUNINN"
                href="/home/now"
                icon={<Mark name="muninn" size={20} />}
                isSelected={top !== 'huginn'}
              />,
              ...sections.map((s) => {
              const meta = SECTION_META[s.id]
              const icon = meta ? <Icon icon={meta.icon} size="sm" /> : undefined
              /*  하위가 **하나뿐이면** 패널을 안 띄운다 — 패널에 줄 하나를 담으면 머무름
                  지연만 생기고 고를 것이 없다(오너: 「자식 없는 항목은 그냥 링크」). */
              if (s.subs.length < 2) {
                return (
                  <TopNavItem
                    key={s.id}
                    label={s.label}
                    href={s.href}
                    icon={icon}
                    isSelected={s.id === top}
                  />
                )
              }
              return (
                <TopNavMegaMenu
                  key={s.id}
                  label={s.label}
                  /*  [OWNER] 「~80ms 뒤 열기 · 둘 다 떠나면 ~150ms 뒤 닫기」. 부품 기본값은
                      150/250 이다. */
                  delay={OPEN_MS}
                  hideDelay={CLOSE_MS}
                  items={<MegaItems section={s} />}
                  featured={<MegaFeatured section={s} />}
                />
              )
              }),
            ]}
            /*  ★★★ **HUGINN 꼬리표** [OWNER 2026-11-24] — `endContent` 는 템플릿이
                검색·로그인에 쓰던 자리이고 이 리포는 「둘 것이 아직 없다」며 비워 뒀다.
                이제 둘 것이 생겼다. 구분선은 **슬롯이 달라서 Astryx 가 그린다** —
                손으로 `<Divider>` 를 넣지 않는다.
                ⚠ `/huginn` 은 이번 판에서 **빈 화면**이다(404 가 아니다). */
            endContent={
              <TopNavItem
                label="HUGINN"
                href="/huginn"
                icon={<Mark name="huginn" size={20} />}
                isSelected={top === 'huginn'}
              />
            }
          />
        }
      >
        {/*  ★★★ **본문에 높이를 준다.** `AppShell height='fill'`(기본)이 `<main>` 을 100dvh
             안에 가두고 제 스크롤을 다는데, 그 안의 이 칸이 자동 높이면 화면의
             `height="100%"` 가 **아무것도 안 가둔다** — 패널은 안 구르고 그냥 자라서
             아래 패널이 본문 스크롤 뒤로 숨는다(실측 2026-11-16: 계획면 둘째 줄이
             `top=1070` 에 있었다). 여기서 한 번 가두면 화면들은 가진 규칙
             (「창=금지 · 상자 안=허용」)대로 **제 몸통에서** 구른다. */}
        <VStack gap={6} height="100%">
          {here && here.subs.length > 1 && (
            <TabList value={sub} onChange={() => {}} hasDivider>
              {here.subs.map((t) => (
                <Tab key={t.id} value={t.id} label={t.label} href={t.href} />
              ))}
            </TabList>
          )}
          <StackItem size="fill">{children}</StackItem>
        </VStack>
      </AppShell>
    </LinkProvider>
  )
}
