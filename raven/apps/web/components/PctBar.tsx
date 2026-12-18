/* 1년 레인지 안의 자리 — 주간 리포트 [A][RV] 의 「백분위」 칸.
 *
 * 수를 막대로 **같이** 보인다. 수만 있으면 「75.3%」가 높은 건지 보통인지 읽는 데 한 박자가 걸리고,
 * 막대만 있으면 정확한 값을 못 읽는다. 리포트가 둘을 같이 두는 까닭이 그것이다.
 *
 * ★ 방향색을 쓰지 않는다. 백분위는 **「싸냐 비싸냐」**이지 「올랐나 내렸나」가 아니다.
 *   캐논 「방향색은 변화분에만」. 같은 색을 쓰면 90분위가 「올랐다」로 읽힌다.
 */
import { MISSING } from '@/lib/format'

export function PctBar({
  pct,
  digits = 1,
}: {
  /** 0~100. 못 잰 것은 `null` — 0 이 아니다. */
  pct: number | null | undefined
  digits?: number
}) {
  if (pct == null || Number.isNaN(pct)) {
    /* 못 잰 칸의 글자는 `lib/format.ts` 의 `MISSING` 하나다(2026-11-03 · 코이핀 복제).
       여기 가운뎃점을 리터럴로 두면 같은 행의 잉크 칸(`-`)과 글리프가 갈린다. */
    return <span className="sr-tnum text-[var(--color-fg-muted)]">{MISSING}</span>
  }
  const w = Math.max(0, Math.min(100, pct))
  return (
    <span className="inline-flex items-center justify-end gap-1.5">
      <span className="sr-tnum">{pct.toFixed(digits)}%</span>
      <span
        aria-hidden
        className="relative inline-block h-1 overflow-hidden"
        /* 트랙은 **면이 아니라 선**이다. `--color-surface-2` 를 쓰면 라이트에서 #eee on #fff
           (대비 1.1)이라 안 보이고, 트랙이 안 보이면 끝이 어디인지 몰라 채움 길이를 비교할
           기준이 사라진다 — 65.8% 와 83.8% 가 눈으로 같아 보이던 까닭이 이것이었다. */
        style={{
          width: 'var(--chart-bar-w)',
          background: 'var(--color-hairline)',
          borderRadius: 'var(--radius-control)',
        }}
      >
        <span
          className="absolute inset-y-0 left-0 block"
          style={{ width: `${w}%`, background: 'var(--color-accent)' }}
        />
      </span>
    </span>
  )
}
