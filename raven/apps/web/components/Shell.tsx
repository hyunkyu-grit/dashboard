'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import * as Icons from 'lucide-react'
import { IA } from '@/lib/ia'
import { Unit } from './prim/Unit'

/* 셸 — 레일 + 상단 + 하위탭. 21화면이 전부 여기 걸린다.
 *
 * 레일이 세로로 선 까닭: 상위가 아홉이라 가로 탭이면 1152px 에서 글자가 줄고, 줄면 누군가
 * 말줄임을 켠다. 세로는 아홉이 스무 개가 돼도 안 줄어든다.
 *
 * 아이콘은 **Lucide 선 아이콘**이다. 이모지는 폰트마다 모양·색이 달라 내가 고른 색이 안 선다.
 *
 * ── 셸은 «문서»가 아니라 «뷰포트»다 (2026-11-03) ─────────────────────────────
 * [OWNER] 「정말 대부분의 경우에는 **창 자체가 스크롤 되는 경우는 없었음**」.
 *
 * 실측: 우리 39화면 중 **29화면이 창을 굴렸다**(1440×1000, 최대 3.93배 — `news/archive`
 * 3,934px). 코이핀 `gyld`·`sprd`·`corp`·`myd` 는 넷 다 `document.body.scrollHeight = 0`
 * 이고 창 스크롤 가능량이 `0` 이다. 저쪽 바깥 셸이 `position:absolute; height:100vh;
 * overflow:hidden` 이라 문서가 흐름 밖에 있고, 그 안에서 flex 가 높이를 나눈 뒤
 * **본문 영역**(`naviPanelLayout__content`, `height:793px; overflow-y:auto`)이 구른다.
 *
 * ⇒ 우리도 같은 모양으로 바꿨다. 셋만 바뀌었고 **새 수가 하나도 안 들었다** — 높이는
 *   전부 flex 가 낸다(그래서 하위탭이 있는 화면과 없는 화면을 따로 계산하지 않아도 된다):
 *     ① 바깥이 `h-dvh overflow-hidden` — 창이 굴러갈 자리가 없다(`min-h-screen` 이었다)
 *     ② 오른쪽 칸이 `min-h-0` — 없으면 flex 자식이 내용만큼 자라 ①을 뚫는다
 *     ③ `<main>` 이 `flex-1 min-h-0 overflow-y-auto` — 구르는 자리가 **본문 영역**이다
 *
 * `sticky` 를 상단바·하위탭에서 뺐다. 창이 안 구르므로 할 일이 없는데, 남겨 두면 다음
 * 사람이 「붙어 있으니 창이 구르는 화면이구나」로 읽는다 — 거짓 단서다.
 * 레일은 `overflow-y-auto` 를 받는다: 짧은 창에서 아홉 칸이 넘치면 **레일이** 구른다
 * (코이핀도 나브 영역을 따로 굴린다 — `1,137px / 793px`).
 */

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const C = (Icons as unknown as Record<string, React.ComponentType<{ size?: number; strokeWidth?: number }>>)[name]
  if (!C) return null
  return <C size={size} strokeWidth={1.75} />
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname()
  const [, top = '', sub = ''] = path.split('/')
  const tab = IA.find((t) => t.id === top) ?? IA[0]

  return (
    /* ① 바깥이 뷰포트다 — `overflow-hidden` 이라 창이 굴러갈 자리가 없다. */
    <div className="flex h-dvh overflow-hidden">
      {/* 레일 */}
      <nav
        aria-label="주요 화면"
        className="flex h-full shrink-0 flex-col gap-0.5 overflow-y-auto bg-[var(--color-rail)] p-2"
        style={{ width: 'var(--rail-width)' }}
      >
        {/* 마크는 **컨트롤 눈금**(32)을 쓴다. 램프에 「로고 크기」가 따로 없어서 하나 지어내면
            그 수가 어디서 왔는지 아무도 모른다 — 까닭 없는 수는 결함이다. */}
        <Link
          href="/today/home"
          aria-label="Argus 홈"
          className="rounded-panel mb-2 flex items-center gap-2 px-1"
          style={{ height: 'var(--row-control)' }}
        >
          <span className="text-stat-lg text-[var(--color-rail-accent)]">A</span>
          <span className="text-strong text-[var(--color-rail-fg)]">ARGUS</span>
        </Link>

        {IA.map((t) => {
          const on = t.id === tab?.id
          return (
            <Link
              key={t.id}
              href={`/${t.id}/${t.subs[0]?.id}`}
              aria-current={on ? 'page' : undefined}
              className={[
                /* 아이콘과 글자를 **한 줄로** 눕힌다(Koyfin 레일과 같은 모양).
                   세로로 쌓으면 88px 에서 긴 이름이 줄바꿈되고, 넓혀도 공간이 남는다. */
                /* 높이는 컨트롤 눈금(32). 앞 판은 패딩만 줘서 16px 이 됐는데
                   캐논의 «누를 수 있는» 눈금(26·32) 아래였다 — 과녁이 작으면 못 누른다. */
                'rounded-control flex w-full items-center gap-2 px-2 h-(--row-control)',
                /* ★ `text-white` 를 쓰면 **안 먹는다** — `@theme` 가 `--color-*: initial` 로
                   Tailwind 기본 색을 지워서 그 클래스가 아예 안 만들어진다. 오류도 안 나고
                   글자가 상속색(`--color-fg`)을 쓴다. 다크 기본일 땐 그게 마침 흰색이라
                   맞아 보였고, 라이트로 돌리자 어두운 레일에 어두운 글자가 되어 「오늘」이
                   사라졌다. 레일은 두 테마 다 어두우므로 제 잉크 토큰을 쓴다.
                   (왼쪽 강조 막대는 app.koyfin.com 레일이 쓰는 것과 같은 모양이다.) */
                on
                  ? 'bg-[rgb(255_255_255/0.10)] text-[var(--color-rail-fg)] shadow-[inset_3px_0_0_var(--color-accent)]'
                  : 'text-[var(--color-rail-fg-muted)] hover:text-[var(--color-rail-fg)]',
              ].join(' ')}
            >
              <Icon name={t.icon} size={16} />
              {/* 이름은 안 자른다 — 말줄임 금지. 레일이 176px 라 가장 긴 이름도 한 줄에 선다. */}
              <span className="text-body whitespace-nowrap">{t.label}</span>
            </Link>
          )
        })}
      </nav>

      {/* ② `min-h-0` — 없으면 이 칸이 내용만큼 자라 바깥의 `h-dvh` 를 뚫는다. */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* 상단 */}
        <header
          className="flex shrink-0 items-center gap-3 border-b border-[var(--color-hairline)] bg-card px-3"
          style={{ height: 'var(--topbar-height)' }}
        >
          <span className="text-title text-[var(--color-accent)]">ARGUS</span>
          <span className="text-label text-[var(--color-fg-muted)]">원화 FICC 데스크</span>
          <SearchHint />
        </header>

        {/* 하위탭 — 하나뿐이면 띠를 두지 않는다. 고를 것이 없는 자리에 고르는 줄을 두지 않는다. */}
        {tab && tab.subs.length > 1 && (
          <div
            role="tablist"
            aria-label={`${tab.label} 하위 화면`}
            className="flex shrink-0 items-stretch gap-0 overflow-x-auto border-b border-[var(--color-hairline)] bg-card px-3"
            style={{ height: 'var(--row-control)' }}
          >
            {tab.subs.map((s) => {
              const on = s.id === sub
              return (
                <Link
                  key={s.id}
                  role="tab"
                  aria-selected={on}
                  href={`/${tab.id}/${s.id}`}
                  className={[
                    'text-strong flex items-center whitespace-nowrap px-3',
                    on
                      ? 'border-b-2 border-[var(--color-accent)] text-[var(--color-fg)]'
                      : 'text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]',
                  ].join(' ')}
                >
                  {s.label}
                </Link>
              )
            })}
          </div>
        )}

        {/* ③ 구르는 자리는 **여기**다 — 창이 아니라 본문 영역. 코이핀의
            `naviPanelLayout__content`(`height:793px; overflow-y:auto`) 와 같은 자리다.
            `PanelGrid rows` 를 적은 화면은 이 안에 딱 들어가서 여기도 안 구른다. */}
        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto p-3">{children}</main>
      </div>
    </div>
  )
}

/* 명령창 자리. 지금은 **있다고만** 말한다 — 안 되는 단축키를 적어 두면 「소스 주석에만 있는
 * 단축키는 없는 기능이다」가 된다. cmdk 를 붙일 때 이 자리를 진짜로 만든다. */
function SearchHint() {
  return (
    <span
      className="rounded-control text-label ml-auto flex items-center gap-2 border border-[var(--color-line-strong)] bg-[var(--color-control)] px-2 text-[var(--color-fg-muted)]"
      style={{ height: 'var(--row-control)' }}
    >
      <Icons.Search size={13} strokeWidth={1.75} />
      종목·테너·지표 검색
      {/*  8px 은 **선언된** 라틴 코드 배지만 쓸 수 있다(명세 §7) — `Unit role="code"` 가
           `data-code` 를 달아 그 선언을 한다. 앞 판은 선언이 없어서 글자 자가 35화면
           전부에서 `size-min 8 >= 11` 로 이 하나를 가리켰다(105건). */}
      <Unit role="code" className="sr-mono rounded-control border border-[var(--color-line-strong)] px-1">
        Ctrl K
      </Unit>
    </span>
  )
}
