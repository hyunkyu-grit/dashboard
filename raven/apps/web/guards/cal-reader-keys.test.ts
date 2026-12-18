import { describe, expect, it } from 'vitest'
import { DUMP_KEYS, REDEMPTION_KEYS } from '@/lib/calendar'
import { missingKey } from '@/lib/calfmt'
import { ISSUANCE_KEYS } from '@/lib/issuance'

/* **리더가 늙은 덤프에 안 터지나** — 열쇠를 하나씩 빼 먹여 본다.
 *
 * ★★★ 까닭은 실제로 난 사고다. 2026-11-24 에 머지 직후 본 체크아웃의 `cal/moef` 가
 *   **500** 이었다. 파일은 있었고 읽혔는데 **예약 덤프가 깐 것이 옛 판**이라 화면이 쓰는
 *   칸이 없었고, 읽는 쪽이 칸 **하나만** 보고 통과시켜 `undefined.toLocaleString()` 에서
 *   터졌다. 「없음」으로 돌렸으면 화면은 「n/a + 뜨는 법」을 그렸을 것이다.
 *
 * ⚠ 이 자는 **파일을 안 읽는다** — `missingKey` 가 리더의 판정부이고, 그것만 때린다.
 *   파일을 읽으면 그 PC 의 덤프 상태가 시험 결과를 바꾼다(그 자체가 이 레인의 병이었다).
 * ⚠ 「값이 `null`」은 **있는 것**이다 — 「아직 못 잰다」는 답이고 화면이 `n/a` 로 그린다.
 *   없는 것은 열쇠 자체가 빠진 때뿐이고, 아래 ③ 이 그 둘을 갈라 센다.
 */

/** 길(`total.netEok`·`byTenor.[].netEok`)을 따라 **그 열쇠만** 지운 사본. */
function without(seed: unknown, path: string): unknown {
  const parts = path.split('.')
  const cut = (v: unknown, i: number): unknown => {
    if (Array.isArray(v)) return v.map((x) => cut(x, i))
    if (v == null || typeof v !== 'object') return v
    const o = { ...(v as Record<string, unknown>) }
    const head = parts[i] as string
    if (head === '[]') return cut(o, i + 1)
    if (i === parts.length - 1) {
      delete o[head]
      return o
    }
    o[head] = cut(o[head], i + 1)
    return o
  }
  return cut(seed, 0)
}

/** 열쇠 목록대로 **다 채운** 본보기. 값은 아무거나 — 모양만 센다. */
function seedFor(keys: readonly string[]): unknown {
  const root: Record<string, unknown> = {}
  for (const k of keys) {
    const parts = k.split('.')
    let cur = root
    for (let i = 0; i < parts.length; i += 1) {
      const p = parts[i] as string
      const last = i === parts.length - 1
      if (p === '[]') continue
      const nextIsArray = parts[i + 1] === '[]'
      if (last) {
        cur[p] = 1
      } else if (nextIsArray) {
        //  배열 칸 **둘** — 하나만 두면 「모든 칸을 본다」를 안 센다.
        const arr = (cur[p] as Record<string, unknown>[]) ?? [{}, {}]
        cur[p] = arr
        cur = arr[0] as Record<string, unknown>
        //  둘째 칸도 같이 채운다.
        const twin = arr[1] as Record<string, unknown>
        const rest = parts.slice(i + 2)
        let t: Record<string, unknown> = twin
        for (let j = 0; j < rest.length; j += 1) {
          const q = rest[j] as string
          if (j === rest.length - 1) t[q] = 1
          else t = (t[q] as Record<string, unknown>) ?? (t[q] = {})
        }
        i += 1
      } else {
        cur = (cur[p] as Record<string, unknown>) ?? (cur[p] = {})
      }
    }
  }
  return root
}

const READERS = [
  { name: 'readRedemption', keys: REDEMPTION_KEYS },
  { name: 'readDump', keys: DUMP_KEYS },
  { name: 'readIssuance', keys: ISSUANCE_KEYS },
] as const

describe('예약 덤프를 읽는 자리 — 열쇠가 빠지면 「없음」이고, 터지지 않는다', () => {
  for (const r of READERS) {
    it(`${r.name} — 열쇠 ${r.keys.length}개를 하나씩 빼도 안 터진다`, () => {
      const seed = seedFor(r.keys)
      //  ① 다 있으면 통과다 — 「늘 없음」으로 통과하는 자를 안 믿는다.
      expect(missingKey(seed, r.keys), `${r.name}: 다 채운 본보기가 걸렸다`).toBeNull()
      for (const k of r.keys) {
        //  ② 하나를 빼면 **그 열쇠 이름**이 나온다. 던지지 않는다.
        let got: string | null = null
        expect(() => {
          got = missingKey(without(seed, k), r.keys)
        }, `${r.name}: ${k} 를 뺐더니 던졌다`).not.toThrow()
        expect(got, `${r.name}: ${k} 가 없는데 통과했다`).toBe(k)
      }
    })
  }

  it('값이 `null` 인 것은 **있는 것**이다 — 「아직 못 잰다」는 답이다', () => {
    const d = { total: { netEok: null }, byTenor: [{ netEok: null }] }
    expect(missingKey(d, ['total.netEok', 'byTenor.[].netEok'])).toBeNull()
  })

  it('배열의 **한 칸만** 빠져도 잡는다 — 첫 칸만 보면 놓친다', () => {
    const d = { byTenor: [{ netEok: 1 }, {}] }
    expect(missingKey(d, ['byTenor.[].netEok'])).toBe('byTenor.[].netEok')
  })

  it('아무것도 아닌 것(`null`·글자)도 **던지지 않고** 「없음」이다', () => {
    for (const bad of [null, undefined, 0, 'x', []]) {
      expect(() => missingKey(bad, REDEMPTION_KEYS)).not.toThrow()
      expect(missingKey(bad, REDEMPTION_KEYS)).not.toBeNull()
    }
  })
})
