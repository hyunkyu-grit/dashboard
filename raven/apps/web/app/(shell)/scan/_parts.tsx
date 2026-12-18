import Link from 'next/link'

/* 탐색 탭의 **안쪽 전환** — [OWNER 2026-11-12 §0 ③] 「상단 4 × 안쪽 패널 전환 · 창 스크롤 0」.
 *
 * ★ 새 부품이 아니다 — **링크 줄**이다. 안쪽 보기는 주소 쿼리(`?v=`)가 들고 있어 서버
 *   페이지가 그대로 고른다(클라이언트 상태 없음 · 북마크 됨 · `check_routes` 가 한 주소로 센다).
 * ★ 옛 화면 여섯(`carry`·`plan`·`factor`·`decomp`·`bars`·`intraday`)은 이 줄의 한 칸이
 *   됐고 옛 주소는 그 칸으로 **307** 된다(`docs/DECISIONS.md` 「내용이 옮겨 갔으면 307」).
 */
export type InnerView = { id: string; label: string }

export function InnerTabs({
  base,
  views,
  current,
}: {
  base: string
  views: readonly InnerView[]
  current: string
}) {
  return (
    <nav aria-label="안쪽 보기" className="text-label flex flex-wrap items-center gap-1 px-4">
      {views.map((v) => {
        const on = v.id === current
        return (
          <Link
            key={v.id}
            href={on ? base : `${base}?v=${v.id}`}
            aria-current={on ? 'page' : undefined}
            className={`rounded-control px-2 py-0.5 ${on ? 'bg-[var(--color-surface-2)] text-[var(--color-fg)]' : 'text-[var(--color-fg-muted)]'}`}
          >
            {v.label}
          </Link>
        )
      })}
    </nav>
  )
}

/** 주소의 `v` — 없거나 모르는 값이면 첫 보기. */
export function pickView(views: readonly InnerView[], v: string | string[] | undefined): string {
  const want = Array.isArray(v) ? v[0] : v
  return views.some((x) => x.id === want) ? (want as string) : (views[0]?.id ?? '')
}
