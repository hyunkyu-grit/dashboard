import { describe, expect, it } from 'vitest'
import { curveDelta } from '../components/curve/delta'
import { MAX_CHECKED } from '../components/curve/DenseList'
import { sortTiles, type Tile } from '../components/curve/RankingTiles'
import { sources } from './_source'

/** 한 파일의 **주석 걷은** 본문. 없으면 던진다 — 파일이 사라졌는데 초록이면 안 된다.
 *  `curve-section.test.ts` 에 같은 손잡이가 있다. 거기서 뽑아 쓰지 않은 까닭은 그 파일이
 *  **내보내지 않기** 때문이고, 내보내게 고치는 것은 그 가드의 일이다(두 줄짜리 중복을
 *  없애려고 남의 가드 모양을 바꾸지 않는다). */
function code(rel: string): string {
  const hit = sources(['.ts', '.tsx']).find((s) => s.rel === rel)
  if (!hit) throw new Error(`가드가 볼 파일이 없다: ${rel}`)
  return hit.code
}

/* 커브 명세 Verify — **아직 자가 없던 조항 셋.**
 *
 * ★★★ 이 파일이 생기며 알게 된 것: `CURVE_SECTION_DIAG.md` §6.6 은 「새 시험 **열다섯**이
 *   아직 없다」고 적는데, 세어 보니 **열은 이미 있다**(`curve-section`·`curve-koyfin`·
 *   `curve-tenor`·`theme.test` 가 토큰·대비·서식기·계열색·기간 고르개·묵은 칩·한 탭 한 번·
 *   되보내기·100억 위험·끝 배지를 덮는다). 한 조항(**호가 두께**)은 `:8301` 이 은퇴해
 *   **잴 대상이 없다**(`docs/DECISIONS.md:304`).
 *   ⇒ 글이 코드보다 낡으면 다음 사람이 **이미 있는 것을 다시 짓는다** — 그 문서를 고쳤다.
 *
 * 남은 셋을 여기서 센다. 셋 다 **순수 함수**라 화면을 안 띄우고 수로 잡는다 —
 * 그러려고 `delta.ts` 가 부품 밖에 있다(그 파일 머리말).
 */

describe('Δ 행 = 오늘 − 비교 [커브 명세 Verify]', () => {
  const L = ['3M', '1Y', '10Y']

  it('bp 로 낸다 — 수준이 %라 100을 곱한다', () => {
    const d = curveDelta(L, [3.5, 3.6, 3.7], [3.45, 3.6, 3.75])
    expect(d.map((x) => x.value)).toEqual([
      expect.closeTo(5, 9),
      expect.closeTo(0, 9),
      expect.closeTo(-5, 9),
    ])
  })

  it('★ 한쪽이라도 없으면 **없다** — 0 이 아니다', () => {
    const d = curveDelta(L, [3.5, null, 3.7], [3.45, 3.6, null])
    expect(d.map((x) => x.value)).toEqual([expect.closeTo(5, 9), null, null])
    /* 0 으로 채우면 「안 움직였다」가 되고 그건 거짓이다. */
    expect(d[1]?.value).not.toBe(0)
  })

  it('★★★ 색은 **좋/나쁨**이다 — 금리가 내리면 음수이고 그게 **초록**이다', () => {
    const d = curveDelta(['내림', '오름'], [3.4, 3.8], [3.5, 3.7])
    expect(d[0]?.good, '내린 칸이 초록이 아니다 — 좋/나쁨 축이 뒤집혔다').toBe('up')
    expect(d[1]?.good, '오른 칸이 빨강이 아니다').toBe('down')
  })

  it('0 과 못 잼은 **판정이 없다** — 「안 움직인 것이 좋다」고 말하지 않는다', () => {
    const d = curveDelta(['같음', '없음'], [3.5, null], [3.5, 3.5])
    expect(d.map((x) => x.good)).toEqual(['none', 'none'])
  })

  it('이름이 들어온 순서를 지킨다 — 그림의 x 가 목록과 같아야 한다', () => {
    expect(curveDelta(L, [1, 2, 3], [0, 0, 0]).map((x) => x.label)).toEqual(L)
  })
})

describe('순위 정렬 [커브 명세 Verify]', () => {
  const t = (id: string, value: number | null): Tile => ({ id, label: id, value, text: String(value) })

  it('변화 **오름차순** — 가장 많이 내린 것이 먼저', () => {
    const got = sortTiles([t('a', 5), t('b', -3), t('c', 0)]).map((x) => x.id)
    expect(got).toEqual(['b', 'c', 'a'])
  })

  it('★ 못 잰 것은 **뒤로** — 0 으로 세면 가운데 끼어 「안 움직였다」로 읽힌다', () => {
    const got = sortTiles([t('a', null), t('b', 2), t('c', -1)]).map((x) => x.id)
    expect(got).toEqual(['c', 'b', 'a'])
  })

  it('NaN·Infinity 도 **못 잰 것**이다 — 수처럼 생겼다고 줄을 세우지 않는다', () => {
    const got = sortTiles([t('x', Number.NaN), t('y', 1), t('z', Number.POSITIVE_INFINITY)])
    expect(got.map((v) => v.id).slice(0, 1)).toEqual(['y'])
    expect(got.slice(1).map((v) => v.id).sort()).toEqual(['x', 'z'])
  })

  it('받은 배열을 **안 건드린다** — 부품이 제 입력을 뒤집으면 다시 그릴 때 순서가 또 바뀐다', () => {
    const src = [t('a', 5), t('b', -3)]
    sortTiles(src)
    expect(src.map((x) => x.id)).toEqual(['a', 'b'])
  })
})

describe('여덟 상한 [커브 명세 Verify]', () => {
  it('상한이 **여덟**이다 — 그림에 선이 아홉 개 서면 색이 모자란다', () => {
    expect(MAX_CHECKED).toBe(8)
  })

  it('★ 상한에 닿으면 **못 켠다고 말한다** — 조용히 안 그리지 않는다', () => {
    const src = code('components/curve/DenseList.tsx')
    /*  「켜져 있지 않고 + 가득 참」이 막는 조건이다. 둘 중 하나만 보면 **켜진 것까지
        못 끄게** 되고(상한에서 영영 못 빠져나온다) 화면이 멈춘 것처럼 보인다. */
    expect(src, '가득 찼을 때 막는 자리가 없다').toMatch(/!\w+\s*&&\s*full/)
    expect(src, '상한을 수로 박았다 — 상수에서 읽어야 한 자리에서 바뀐다').toMatch(
      /checked\.length\s*>=\s*MAX_CHECKED/,
    )
  })
})
