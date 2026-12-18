import {describe, expect, it} from 'vitest'
import {
  REACT_BUCKETS,
  quantile,
  reactBuckets,
} from '../../../../apps/web-astryx/app/(shell)/cal/_buckets'
import type {FitPoint} from '@/lib/calreact'

/*  ⚠⚠ **이 시험이 리포 안의 어느 자리에도 못 앉았다 — 두 자가 서로를 막는다.**
 *   ① `pnpm test` 는 `apps/web` 의 `guards` · `lib` · `components` 셋만 돈다
 *      (`apps/web/vitest.config.ts::include`) — 그 파일은 이 일꾼의 것이 아니다.
 *   ② 시험을 `apps/web-astryx/app/(shell)/cal/` 에 두면 **`npx tsc --noEmit` 이 깨진다**:
 *      그 앱의 `tsconfig.json::include` 가 모든 `.ts` 를 훑는데 그 앱에는
 *      `vitest` 가 없다(devDependency 가 아니다) ⇒ `TS2307 Cannot find module 'vitest'`.
 *      그 둘(`tsconfig.json`·`package.json`)도 이 일꾼의 파일이 아니다.
 *   ⇒ 셈(`_buckets.ts`)은 제자리에 두고 **시험만** 여기 둔다. 돌리는 법:
 *        npx vitest run --config <이 시험을 include 하는 설정>
 *      통합자에게 **제 집으로 옮기는 일을 큐에 넣었다**(글로브 한 줄 + 위치).
 *   ★ 「돌지 않는 시험」을 「통과」로 적지 않는다 — 보고서에 **손수 돌린 수**를 적는다. */

const p = (date: string, z: number, reactBp: number): FitPoint => ({
  date,
  z,
  reactBp,
  actual: null,
  consensus: null,
  monthIdx: 1,
  monthOf: 1,
})

describe('quantile', () => {
  it('빈 표본은 null — 0 이 아니다', () => {
    expect(quantile([], 0.5)).toBeNull()
  })
  it('하나면 그 값', () => {
    expect(quantile([3], 0.25)).toBe(3)
  })
  it('선형보간', () => {
    expect(quantile([0, 10], 0.5)).toBe(5)
    expect(quantile([0, 10, 20, 30], 0.5)).toBe(15)
    expect(quantile([0, 10, 20, 30], 0.25)).toBeCloseTo(7.5, 10)
  })
})

describe('reactBuckets', () => {
  it('네 구간이 늘 선다 — 비어도 줄이 사라지지 않는다', () => {
    const out = reactBuckets([])
    expect(out).toHaveLength(4)
    expect(out.map((b) => b.label)).toEqual(REACT_BUCKETS.map((b) => b.label))
    expect(out.every((b) => b.n === 0 && b.median === null && b.prior === null)).toBe(true)
  })

  it('경계는 왼쪽 열림·오른쪽 닫힘 — z=-1 은 「≤ -1σ」, z=0 은 「-1σ ~ 0」', () => {
    const out = reactBuckets([p('2026-01-01', -1, 5), p('2026-01-02', 0, 7)])
    expect(out[0].n).toBe(1)
    expect(out[0].median).toBe(5)
    expect(out[1].n).toBe(1)
    expect(out[1].median).toBe(7)
    expect(out[2].n).toBe(0)
    expect(out[3].n).toBe(0)
  })

  it('중앙값과 IQR — 꼬리 한 회차가 중앙값을 끌고 가지 않는다', () => {
    const pts = [
      p('2026-01-01', 2, 1),
      p('2026-01-02', 2, 2),
      p('2026-01-03', 2, 3),
      p('2026-01-04', 2, 200),
    ]
    const b = reactBuckets(pts)[3]
    expect(b.n).toBe(4)
    expect(b.median).toBe(2.5)
    expect(b.iqrLo).toBeCloseTo(1.75, 10)
    expect(b.iqrHi).toBeCloseTo(52.25, 10)
  })

  it('직전 발표는 **날짜가 가장 늦은** 회차다 — 값이 가장 큰 회차가 아니다', () => {
    const pts = [p('2026-03-01', 2, 9), p('2026-07-01', 2, -4), p('2026-05-01', 2, 40)]
    const b = reactBuckets(pts)[3]
    expect(b.priorDate).toBe('2026-07-01')
    expect(b.prior).toBe(-4)
    //   중앙값은 9 이고 직전은 −4 다 — 둘이 다른 수라는 것이 이 그림의 요점이다.
    expect(b.median).toBe(9)
  })
})
