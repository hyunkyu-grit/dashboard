import { MISSING } from '@/lib/format'
import { sparkPath } from './_data'

/* 표 셀 안 스파크라인 — **매크로 탭 한 벌**.
 *
 * ── 왜 여기로 올라왔나 (2026-11-09) ───────────────────────────────────────────
 * 2026-11-04 에 `macro/global`(72×14)과 `macro/transmission`(96×16)이 같은 그림을 두 번
 * 들고 있던 것을 `macro/global/Spark.tsx` 하나로 모았는데, **`macro/dash` 에 세 번째
 * 사삿본이 남아 있었다**(56×14, 페이지 안에 인라인). 2026-11-09 에 창 스크롤 레인이
 * `dash`·`global` 을 여덟 화면으로 가르면서 그 둘이 **같은 탭의 형제 화면**이 됐고,
 * 형제가 다른 크기의 추이 칸을 그리면 탭을 옮길 때마다 그림이 커졌다 작아진다.
 * ⇒ `macro/global/Spark.tsx` 를 지우고 이 자리로 올렸다. 크기는 **72×14 한 벌**이다
 *   (`dash` 의 56 은 사삿본의 수이고 어디서 왔는지 적혀 있지 않았다).
 *
 * ⚠ `components/` 로 안 올린 까닭은 `macro/_parts.tsx` 머리말과 같다 — 쓰는 탭이 아직
 *   하나다. 그리고 `_parts.tsx` 는 `'use client'` 라 거기 둘 수 없다: `sparkPath` 는
 *   `lib/macro.ts` 에 있고 그 파일은 `node:fs` 를 들고 있어 **클라이언트로 못 넘어간다**
 *   (그 파일이 「타입만 가져온다」고 적어 둔 까닭이 그것이다).
 *
 * ⚠ 라이브러리 인스턴스를 셀마다 만들지 않는다 — 규약 「표 셀 안 스파크라인은 inline SVG
 *   `<path>`」(`rules/frontend.md` 「그림」).
 * ⚠ SVG 의 `font-size` 속성은 안 먹지만 여기는 글자가 없다. 못 그릴 때는 `MISSING` 한 글자다
 *   (「0」과 「아직 못 잰다」를 섞지 않는다).
 */

const W = 72
const H = 14

export function Spark({
  points,
  label,
}: {
  points: { t: string; v: number | null }[]
  label: string
}) {
  const d = sparkPath(points, W, H)
  if (!d) return <span className="sr-tnum text-[var(--color-fg-muted)]">{MISSING}</span>
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <path
        d={d}
        fill="none"
        stroke="var(--color-series-1)"
        strokeWidth="var(--chart-stroke-thin)"
      />
    </svg>
  )
}
