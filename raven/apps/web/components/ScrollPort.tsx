'use client'

import { useEffect, useRef, useState } from 'react'

/* 스크롤 상자 — **넘치는 내용이 «안에서» 구르는 자리 하나.**
 *
 * ── 왜 하나인가 ──────────────────────────────────────────────────────────────
 * 둘이었다. `PanelGrid.ScrollRows`(표를 N 행으로 가두기)와 패널 몸통의 `overflow-x-auto`
 * 가 같은 일을 반쪽씩 하고 있었고, 그래서 **키보드 규약이 한쪽에만** 들어갔다(둘 다 안
 * 들어갔다 — `tabindex` 가 없어서 어느 상자도 키보드로 굴러가지 않았다). 같은 일을 하는
 * 부품이 둘이면 규약이 갈린다. 하나로 합치고 `ScrollRows` 는 이 부품의 **행 모드**가 됐다.
 *
 * ── 코이핀 실측 (2026-11-03, 로그인 뒤) ──────────────────────────────────────
 * `app.koyfin.com` 의 `gyld`·`sprd`·`corp`·`myd` 넷 다 **`document.body.scrollHeight = 0`
 * 이고 창 스크롤 가능량이 `0`** 이다. 바깥 셸이 `position:absolute; height:100vh;
 * overflow:hidden` 이라 문서가 아예 흐름 밖에 있다. 그런데 내용은 짧지 않다 —
 * `gyld` 의 표 상자가 **`scrollHeight 6,896px` / `clientHeight 677px`** 다.
 * ⇒ 저쪽은 내용을 **자르지도 창을 늘리지도** 않고 **상자 안에서** 굴린다. 이 부품이 그 상자다.
 *
 * ── 두 모드 ──────────────────────────────────────────────────────────────────
 * · `rows` 를 주면 **행 천장**: 표 머리 + 읽는 행 N + 틈 하나. 패널에 다른 내용(설명·Facts)이
 *   같이 있고 그중 **표 하나만** 가두고 싶을 때. 천장이 램프에서 나온다 — 날 수가 아니다.
 * · `rows` 가 없으면 **채우기**: `flex-1 min-h-0` 로 부모가 준 높이를 다 먹고 넘치면 구른다.
 *   패널 몸통이 이 모드다. 높이를 «격자가» 정하므로 여기에는 수가 하나도 없다.
 *
 * ── 키보드 ───────────────────────────────────────────────────────────────────
 * 크롬은 `tabindex` 없는 스크롤 div 에 포커스를 안 준다 ⇒ **키보드로 못 구른다.**
 * 그래서 `tabindex` 를 붙이는데, **실제로 넘칠 때만** 붙인다. 늘 붙이면 패널 열 개짜리
 * 화면에 구르지도 않는 탭 정지가 열 개 생기고, 그러면 다음 사람이 탭 순서가 시끄럽다고
 * **규약을 끈다.** 그래서 재서 붙인다(`ResizeObserver` 로 내용·상자 둘 다 본다).
 *
 * ⚠ 첫 렌더는 서버와 **같아야** 하므로 `scrollable` 의 초기값이 `false` 다. 붙는 것은
 *   마운트 뒤다 — 서버가 `tabindex` 를 찍으면 하이드레이션이 어긋난다.
 */
export function ScrollPort({
  rows,
  label,
  className = '',
  children,
}: {
  /** 행 천장. 주면 「표 머리 + 읽는 행 N + 틈」, 안 주면 부모 높이를 채운다. */
  rows?: number
  /** 굴러갈 때만 읽히는 이름. 패널이면 패널 제목을 넘긴다. */
  label?: string
  className?: string
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [scrollable, setScrollable] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      /* 세로로 넘치나. 1px 은 소수 픽셀 반올림이지 내용이 아니다. */
      setScrollable(el.scrollHeight - el.clientHeight > 1)
    }
    measure()
    /* 상자가 커지거나(격자 재배치) 내용이 늘어나면(자료 도착) 다시 잰다.
       둘을 따로 보는 까닭: 상자만 보면 내용이 늘 때를 놓치고, 내용만 보면 창을 줄일 때를 놓친다. */
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    for (const c of el.children) ro.observe(c)
    return () => ro.disconnect()
  }, [children])

  const style = rows
    ? {
        /* 램프에서 나온 식 — 표 머리 한 줄 + 읽는 행 N + 아래 틈 하나. */
        maxHeight: `calc(var(--row-colhead) + var(--row-body) * ${rows} + var(--spacing-2))`,
      }
    : undefined

  return (
    <div
      ref={ref}
      style={style}
      /* `rows` 모드는 제 천장을 들고 서고, 채우기 모드는 부모가 준 높이를 먹는다.
         `min-h-0` 이 없으면 flex 자식의 기본 최소높이가 내용이라 **안 줄어들고** 밖으로 넘친다. */
      className={`overflow-auto ${rows ? '' : 'min-h-0 flex-1'} ${className}`}
      /* 재서 붙인다 — 안 넘치는 상자에는 탭 정지를 두지 않는다. */
      tabIndex={scrollable ? 0 : undefined}
      role={scrollable ? 'group' : undefined}
      aria-label={scrollable && label ? `${label} — 스크롤` : undefined}
      /* 측정 하네스와 가드가 집는 자리. 「구르는 상자가 몇 개인가」를 수로 셀 수 있어야
         「패널이 커지지 않고 안에서 구른다」가 주장이 아니라 측정이 된다. */
      data-scrollport={scrollable ? 'y' : 'n'}
    >
      {children}
    </div>
  )
}
