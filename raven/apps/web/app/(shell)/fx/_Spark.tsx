import { MISSING } from '@/lib/format'
import { type Point, sparkPath } from '@/lib/data'

/* 표 칸 안의 **250일 추이** 하나 — FX·원자재 화면 여섯이 같이 쓴다.
 *
 * ★ 2026-11-09 — 앞 판은 `fx/fx/page.tsx` 와 `fx/commodity/page.tsx` 에 **같은 함수가 두
 *   벌** 있었다(글자까지 같았다). 화면을 탭으로 쪼개면서 쓰는 자리가 둘에서 여섯이 되므로
 *   한 벌로 모은다 — 「두 벌을 두면 한 벌이 반드시 낡는다」.
 *
 * 라이브러리 인스턴스를 셀마다 만들지 않는다(규약 §그림) — 인라인 SVG `<path>` 하나다.
 */

const W = 72
const H = 14

export function Spark({ points, label }: { points: Point[]; label: string }) {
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
