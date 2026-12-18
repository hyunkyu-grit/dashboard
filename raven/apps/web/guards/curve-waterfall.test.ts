import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ROOT } from './_source'
import { type WaterfallPart, closeEpsBp, waterfallBars } from '@/lib/scenariopnl'

/* `curve/curve` 아래 오른쪽의 **요인 워터폴** — 등식 하나를 **그날 덤프로** 지킨다.
 *
 * ★★★ 왜 이 자가 있나. 2026-11-23 에 같은 그림이 **정확히 이 등식을 어겨서** 걷혔다:
 *   그리는 자가 부호별로 따로 쌓아 막대 끝이 합계 선과 안 만났다(6M: 음수 −5.37 ·
 *   양수 +3.86 · 합계 −1.50).
 *
 * ★★★ **그 사고는 이제 «그림»에서 안 난다** — 화면이 집의 자(`waterfallBars`)를 쓰고
 *   그 자는 합계를 **누적기에서 짓는다**(입력이 아니다) ⇒ 걸음의 합과 합계 막대는
 *   원리상 같다. 그러니 이 자가 물을 것은 **다른 것**이다:
 *     「덤프의 `decomposition.total[i]` 가 그 테너의 걸음 합과 같은가」
 *   어긋나면 그림은 멀쩡히 닫히는데 **덤프가 거짓**인 것이고, 화면도 그 사실을 적는다
 *   (`_Waterfall.tsx` 의 ⚠ 줄 · **같은 함수** `closeEpsBp`).
 *
 * ⛔⛔ **앞 판은 박아 둔 수(`TEN_Y` 리터럴)를 재고 「덤프를 지킨다」고 적었다.** 그것은
 *   그날의 수를 그날의 수와 비교하는 것이라 **덤프가 바뀌어도 영원히 초록**이다.
 *   ⇒ 파일을 읽는다. 덤프가 없으면 **건너뛰지 않고 실패**한다 — 「못 쟀다」는 「통과」가 아니다.
 *
 * ⚠ 「초록은 아무것도 증명하지 않는다」 — 그래서 **심은 결함**(마지막)이 같이 있다.
 */

/*  ★ 문턱은 **그림과 같은 함수**에서 온다(`lib/scenariopnl.ts::closeEpsBp` — 유도가 거기
    적혀 있다). 첫 판은 같은 식을 **두 자리에** 적었다: 그림에 두면 가드가 recharts 를
    vitest 로 끌고 오니까. 순수 모듈로 올려서 **짝을 import 가 지키게** 했다. */

type Factor = {
  full: { tenors: string[] }
  decomposition: {
    total: (number | null)[] | null
    parts: { name: string; bp: (number | null)[] }[]
    residual: (number | null)[] | null
  }
}

const d = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'public', 'data', 'risk_factor.json'), 'utf8'),
) as Factor

/** 화면이 넘기는 것과 **같은 모양** — 합계 걸음은 안 넣는다(`waterfallBars` 가 짓는다). */
function partsOf(i: number): WaterfallPart[] {
  return [
    ...d.decomposition.parts.map((p, k) => ({ key: `pc${k + 1}`, label: p.name, u: p.bp[i] ?? null })),
    { key: 'resid', label: '잔차', u: d.decomposition.residual?.[i] ?? null },
  ]
}

describe('curve 워터폴 — 덤프의 분해가 닫히나', () => {
  it('덤프가 있고 테너와 분해의 길이가 맞는다', () => {
    expect(d.full.tenors.length).toBeGreaterThan(0)
    expect(d.decomposition.total?.length).toBe(d.full.tenors.length)
    expect(d.decomposition.parts.length).toBeGreaterThan(0)
    for (const p of d.decomposition.parts) expect(p.bp.length).toBe(d.full.tenors.length)
  })

  it('테너마다 걸음의 합 == 덤프의 총 (그날 파일)', () => {
    d.full.tenors.forEach((tenor, i) => {
      const { total } = waterfallBars(partsOf(i))
      const reported = d.decomposition.total?.[i]
      expect(reported, `${tenor} 의 총이 없다`).not.toBeNull()
      expect(Math.abs(total - (reported as number)), `${tenor}: 합 ${total} ↔ 총 ${reported}`)
        .toBeLessThan(closeEpsBp(partsOf(i).length))
    })
  })

  it('누적이 이어 붙는다 — 한 걸음의 끝이 다음 걸음의 시작이고, 합계만 0 에서 선다', () => {
    const { bars } = waterfallBars(partsOf(0))
    const steps = bars.filter((b) => !b.total)
    expect(steps.length).toBeGreaterThan(1)
    for (let k = 1; k < steps.length; k++) {
      expect(steps[k].from).toBeCloseTo(steps[k - 1].to, 10)
    }
    const total = bars.find((b) => b.total)
    expect(total?.from).toBe(0)
    expect(total?.to).toBeCloseTo(steps[steps.length - 1].to, 10)
  })

  it('못 잰 걸음은 **막대를 안 만든다** — 0 으로 그리면 거짓이다', () => {
    const { bars } = waterfallBars([
      { key: 'a', label: '레벨', u: null },
      { key: 'b', label: '스팁', u: 2 },
    ])
    expect(bars.filter((b) => !b.total).map((b) => b.label)).toEqual(['스팁'])
  })

  it('심은 결함 — 한 걸음을 흔들면 덤프와 **어긋난다**', () => {
    const bad = partsOf(0).map((p) => (p.key === 'pc3' ? { ...p, u: (p.u ?? 0) + 0.1 } : p))
    const { total } = waterfallBars(bad)
    expect(Math.abs(total - (d.decomposition.total?.[0] as number)))
      .toBeGreaterThan(closeEpsBp(bad.length))
  })
})
