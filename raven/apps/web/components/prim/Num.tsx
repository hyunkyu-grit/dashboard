/* ── 부품 ② 수 ────────────────────────────────────────────────────────────────
 *
 * **읽은 것(`Reading`)을 받아** 그린다. 숫자와 소수 자리를 **props 로 안 받는다** —
 * 받으면 부르는 쪽마다 소수가 갈리고, 그게 UST 10Y 가 한 화면에서 `4.12` 와 `4.1` 로
 * 같이 찍힌 까닭이었다. 소수는 **레지스트리의 선언**이고 `lib/data.ts::resolve` 가
 * 그걸 `Reading` 에 실어 준다 ⇒ 이 부품은 **그 자리를 고를 수 없다**.
 *
 * 네 상태를 **섞지 않는다** [OWNER A1④]:
 *   `ok`      값
 *   `stale`   값 + 묵은 표시(`asof` 를 제목에)
 *   `missing` **`-`** — 「어느 원천도 값을 안 준다」. 0 이 아니다.
 *   `pending` **`…`** — 「아직 안 셌다」. 「없다」가 아니다.
 *
 * ★ 이름이 `Number` 가 아니라 `Num` 이다 — 전역 `Number` 를 가리면 같은 파일에서
 *   `Number.parseFloat` 가 조용히 컴포넌트를 부르게 된다.
 */
import type { Reading } from '@/lib/data'
import { MISSING } from '@/lib/format'
import { Unit } from './Unit'

/** 아직 안 센 값의 글리프 — 「없다(`-`)」와 **다른 글자**여야 한다. */
export const PENDING = '…'

/** `Reading` 의 값을 **그 계열의 소수로** 글자로. 부호는 안 단다(수준이다). */
export function numText(r: Reading): string {
  if (r.status === 'pending') return PENDING
  if (r.status === 'missing' || r.value === null) return MISSING
  return r.value.toLocaleString('ko-KR', {
    minimumFractionDigits: r.decimals,
    maximumFractionDigits: r.decimals,
  })
}

/*  ⚠ 수에 `.sr-mono` 를 쓰지 않는다 — 모노는 **기계 식별자**(코드·ISIN·해시) 전용이고
    수는 `.sr-tnum`(tabular) 이다(`.claude/rules/frontend.md` 「글자」). 오른쪽 정렬은
    표의 열이 정하므로(`.sr-num`) 이 부품이 안 정한다 — 머리와 칸이 같은 쪽에 서야 한다. */
export function Num({
  r,
  unit = true,
  className = '',
}: {
  r: Reading
  /** 단위 꼬리를 같이 그리나. 열 머리가 단위를 이미 들었으면 끈다. */
  unit?: boolean
  className?: string
}) {
  const text = numText(r)
  const none =
    r.status === 'missing' || r.status === 'pending' || r.value === null
  return (
    <span
      className={`sr-tnum ${none ? 'text-[var(--color-fg-muted)]' : ''} ${className}`.trim()}
      //  묵은 값은 **값이 있다** — 숨기지 않고 언제 것인지 말한다.
      title={
        r.status === 'stale' && r.asof ? `${r.asof} 자료 — 묵었다` : undefined
      }
      data-status={r.status}
    >
      {text}
      {unit && !none && r.unit ? <Unit>{r.unit}</Unit> : null}
    </span>
  )
}
