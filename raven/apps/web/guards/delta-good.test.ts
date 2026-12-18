import { describe, expect, it } from 'vitest'
import { sources } from './_source'

/**
 * `DeltaCell` 은 **`good` 을 반드시 적는다** — 기본값에 기대지 않는다.
 *
 * 왜 이 가드가 필요한가. `direction-color` 가드가 제 한계를 이렇게 적어 뒀다:
 *
 *   「⚠ **못 잰다 — `good` 이 맞게 적혔는가.** 가격 칸에 `good` 을 안 적으면 기본값
 *     `'down'` 이 먹어 거꾸로 칠해지는데, 이름만 봐서는 그게 가격인지 금리인지 모른다.」
 *
 * 그 구멍을 「맞게 적혔나」로는 못 막는다(기계가 칸의 뜻을 모른다). 대신 **「적었나」**로
 * 막는다. 적는 순간 사람이 한 번 생각하게 되고, 안 적은 자리는 **생각한 적이 없는 자리**다.
 *
 * 실제로 이 가드를 켜기 전에 열세 자리가 기본값에 기대고 있었고, 그중
 *   · `today` 의 3s10s — 기울기라 좋/나쁨이 없는데 **초록으로 칠해지고 있었다**
 *   · `quotes` 의 민평 대비 — 「싸냐 비싸냐」인데 금리처럼 칠해지고 있었다
 * 둘 다 **화면은 멀쩡해 보였다.** 색이 틀리면 오류가 안 난다.
 *
 * 캐논 「까닭 없는 수는 결함이다」의 색판이다 — 까닭 없는 **색**도 결함이다.
 */

/** 여러 줄에 걸친 `<DeltaCell … />` 를 통째로 집는다.
 *  ★ 줄 단위로 찾으면 안 된다 — 실제로 `macro/transmission` 의 호출이 네 줄이라
 *  줄 기반 grep 이 「`good` 이 없다」고 **거짓 신고**했다(처음 셀 때 14 로 셌고 참값은 13). */
const CALL = /<DeltaCell\b[\s\S]*?\/>/g

/** 정의처 자신은 뺀다 — 거기서는 `good` 이 인자이지 사용이 아니다. */
const DEFINITION = 'components/DeltaCell.tsx'

/** 시험 파일도 뺀다 — **제품 코드**를 보는 가드다.
 *  ★ 안 빼면 거짓 양성이 난다: `lib/kbond.test.ts` 가 같은 정규식을 «글자로» 들고 있어서
 *  걸렸다. 이 리포에서 오늘만 여섯 번 난 뿌리다 — **설명이나 패턴을 사용으로 센다.**
 *  처방은 늘 같다: 「쓰일 때의 모양」만 집고, 자료로 든 글자는 범위에서 뺀다. */
const isTest = (rel: string) => /\.test\.tsx?$/.test(rel)

describe('변화 셀의 good', () => {
  const srcs = sources()

  it('모든 DeltaCell 이 good 을 «적는다» — 기본값에 기대지 않는다', () => {
    const hits: string[] = []
    for (const s of srcs) {
      if (s.rel === DEFINITION || isTest(s.rel)) continue
      for (const m of s.code.matchAll(CALL)) {
        if (/\bgood\s*=/.test(m[0])) continue
        // 몇 번째 줄인지 — 고치러 갈 자리를 말해 준다
        const line = s.code.slice(0, m.index).split('\n').length
        const one = m[0].replace(/\s+/g, ' ').slice(0, 70)
        hits.push(`${s.rel}:${line} — ${one}`)
      }
    }
    expect(
      hits,
      `good 을 안 적은 DeltaCell ${hits.length}곳. 이 수가 어느 쪽으로 가면 우리에게 좋은지 적어라:\n` +
        `  금리·수익률 → good="down"\n` +
        `  가격·순매수 → good="up"\n` +
        `  z·백분위·저평가·기울기 → good="none" (좋/나쁨이 없다)\n` +
        hits.join('\n'),
    ).toEqual([])
  })

  it('이 가드가 셀 대상이 실제로 있다 — 0 으로 통과하지 않는다', () => {
    /* ★ 「0 이다」로 통과하는 시험을 믿지 않는다(캐논). `CALL` 정규식이 깨지면 위 시험은
     * 「위반 0」으로 **영영 초록**이 된다 — 아무것도 안 세면서. 그래서 셀 것이 있는지 센다. */
    const n = srcs
      .filter((s) => s.rel !== DEFINITION && !isTest(s.rel))
      .reduce((acc, s) => acc + [...s.code.matchAll(CALL)].length, 0)
    expect(n, 'DeltaCell 호출을 하나도 못 찾았다 — 세는 쪽이 깨졌다').toBeGreaterThan(20)
  })
})
