import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { alignTo } from '../../web-astryx/app/(shell)/flow/_align'
import { ROOT, stripComments } from './_source'

/**
 * **FLOW 수급 그림 — 두 축을 한 수로 더하지 않는다.**
 *
 * ── 왜 생겼나 (실측 2026-11-30 · 리뷰) ──────────────────────────────────────
 * 머리말에는 「축이 다른 것끼리는 금지한다 — 그때는 묶음이 둘이고 막대도 둘이다」가
 * 적혀 있었는데 **코드에 그 갈래가 없었다**: `sum()` 이 `picks` 전체를 돌아 막대 하나와
 * 음영 하나를 냈고, 현물 토글을 켜고 현물 줄을 체크하면 **국채선물 계약과 국고 현물
 * 억원이 한 수**가 됐다. 기본 자리에서 현물이 꺼져 있어 눈으로는 안 보였다.
 * ⇒ 글로 적은 금지는 금지가 아니다. **자가 센다.**
 *
 * 여기서 재는 것 둘:
 *  ① `alignTo` — 두 원천의 **거래일 달력이 다르다**(실측: 뒤 250일에서 28일 어긋난다).
 *     없는 날은 `null` 이어야 하고 **0 이면 안 된다**(「0」과 「못 잰다」를 섞지 않는다).
 *  ② 합이 **축 안에서만** 나는가 — 글자로 센다. `sum(` 을 부르는 자리가 `blocks` 를 짓는
 *     per-axis 람다 **안**이어야 하고, `picks` 전체를 넘기면 빨갛다.
 */

describe('alignTo — 날짜로 맞춘다', () => {
  it('없는 날은 null 이고 0 이 아니다', () => {
    const axis = ['2026-11-25', '2026-11-26', '2026-11-27']
    //   원천이 26일을 안 들고 있다 — 그날은 **모르는 것**이다.
    expect(alignTo(axis, ['2026-11-25', '2026-11-27'], [10, 30])).toEqual([10, null, 30])
  })

  it('원천에만 있는 날은 버린다 (축이 이긴다)', () => {
    expect(alignTo(['2026-11-27'], ['2026-11-26', '2026-11-27'], [1, 2])).toEqual([2])
  })

  it('원천의 null 은 null 로 남는다', () => {
    expect(alignTo(['2026-11-27'], ['2026-11-27'], [null])).toEqual([null])
  })
})

/**
 * ⚠ **이 절이 지키는 것은 «되돌림»이지 «불가능»이 아니다**(리뷰 2026-12-01).
 *   적대적으로 읽으면 아래 셋은 `sum(all.map((p) => alignTo(…)))` 도,
 *   `sum(chart.blocks.flatMap((b) => b.cum))` 도, `b.flowSum` 을 블록끼리 칸마다 더하는
 *   것도 **다 통과한다**. 글자 자라서 그렇다 — 옛 줄이 그대로 돌아오는 것만 막는다.
 *   ★ 진짜로 막는 것은 **타입과 쪼개기**다(`Pick.axis` · `blocks`) — 축을 가로지르는 합을
 *     쓰려면 **눈에 띄게** 써야 하고 그게 리뷰에서 걸린다.
 *   ⬜ 싸게 올리는 길: 계열에 **`unit` 을 달고** 「한 막대 계열이 두 `unit` 을 섞지 않는다」를
 *     건다(`docs/SHARED_QUEUE.md` #34). 그러면 글자가 아니라 **값**이 센다.
 */
describe('수급 그림 — 축을 가로지르는 합이 없다', () => {
  //   ★ **주석을 걷고** 본다 — 설명문에 적힌 꼴을 선언으로 세면 거짓 빨강이 난다
  //     (`pnpm verify` 07·08 이 그 병을 앓았다).
  const src = stripComments(
    fs.readFileSync(path.join(ROOT, '../web-astryx/app/(shell)/flow/recap/FlowBoard.tsx'), 'utf8'),
  )

  it('`sum(` 에 `picks` 를 통째로 넘기지 않는다', () => {
    //   ⚠ 글자 자다 — 되살아나는 꼴(`sum(cum)` · `sum(flows)` with cum/flows = picks.map)을
    //     막는다. 축마다 짓는 람다 안에서는 이름이 `ps` 다.
    expect(src).not.toMatch(/\bsum\(\s*picks/)
    expect(src).not.toMatch(/=\s*picks\.map\([^)]*alignTo/)
  })

  it('계열과 막대가 **축 묶음**에서 나온다', () => {
    //   `blocks` 가 축마다 제 `cum`·`flowSum` 을 들고, 그림은 그것만 그린다.
    expect(src).toMatch(/const blocks = /)
    expect(src).toMatch(/chart\.blocks\.flatMap/)
  })

  it('축이 둘이면 음영을 안 칠한다', () => {
    //   면이 한 장뿐이라 한쪽만 칠하면 다른 축이 「우위가 없다」로 읽힌다.
    expect(src).toMatch(/chart\.blocks\.length !== 1\) return null/)
  })
})
