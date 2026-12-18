import {describe, expect, it} from 'vitest'
import {type ReactRow, pickReactRow} from '../../web-astryx/app/(shell)/cal/_buckets'

/**
 * **「Surprise Reaction」 말풍선은 «그린 줄»을 읽는다.** [OWNER 2026-12-02 3.4]
 *
 * ── 무엇이 틀렸었나 (실측 2026-12-02) ─────────────────────────────────────────
 * 그림 하나에 `Scatter` 가 **셋**이다 — ① 중앙값 ② 직전 점 ③ 이름표 닻. recharts 의
 * `Tooltip` 은 **하나**이고 `payload[0]` 은 **커서가 걸린 계열**의 레코드다. ②③ 의
 * 레코드에는 `n`·`iqrLo`·`iqrHi` 가 **없다** ⇒ 화면에
 *     「`≥ +1σ` 서프라이즈 **undefined회** · 중앙값 **0**bp · 사분위 범위 **-**」
 * 가 떴는데 **같은 줄의 그림은 +1.3 과 범위를 멀쩡히 그리고** 있었다. 말이 그림과
 * 다른 것은 「조용한 거짓」이고 이 리포가 가장 경계하는 모양이다.
 *
 * ── 이 가드가 재는 것 ────────────────────────────────────────────────────────
 * 잰다 — 세 계열의 payload 를 **하나씩** 넣어 보고, 구간마다 `pickReactRow` 가 **그린
 *        줄 그대로**(중앙값·회차·사분위)를 돌려주는가. **함수를 실제로 부른다.**
 * 잰다 — 돌려준 줄에 `undefined` 가 **한 자리도** 없는가.
 * ⛔ 못 잰다 — recharts 가 실제로 어느 계열을 `payload[0]` 에 넣는가(저쪽 구현이다).
 *    그래서 **셋 다** 넣어 보고 **어느 것이 와도 같은 답**임을 센다 — 구현이 바뀌어도 참이다.
 * ⛔ 못 잰다 — 말풍선이 그 줄을 **어떤 글자로 적는가**(`cellText` 의 자리). 그 자는
 *    `lib/format` 쪽 가드가 본다. 여기서 센 것은 **어느 레코드를 읽는가** 하나다.
 *
 * ★ `pickReactRow` 가 그림 파일이 아니라 `_buckets.ts`(순수 모듈)에 있는 까닭은 그 파일
 *   머리말에 있다 — `_ReactDots.tsx` 는 `use client` + recharts 라 노드에서 못 들인다.
 */

/** 실측값으로 지은 네 구간(2026-12-02 `cal/events` 국고 3Y 스샷의 수). */
const ROWS: ReactRow[] = [
  {id: 'b4', label: '≤ -1σ', x: 4.2, err: [4.0, 2.3], text: '+4.2', n: 7,
   prior: 3.9, priorDate: '11월', iqrLo: 0.2, iqrHi: 6.5},
  {id: 'b3', label: '-1σ ~ 0', x: 0.5, err: [0.9, 1.2], text: '+0.5', n: 9,
   prior: 3.0, priorDate: '10월', iqrLo: -0.4, iqrHi: 1.7},
  {id: 'b2', label: '0 ~ +1σ', x: 1.5, err: [2.0, 1.2], text: '+1.5', n: 6,
   prior: 1.3, priorDate: '09월', iqrLo: -0.5, iqrHi: 2.7},
  {id: 'b1', label: '≥ +1σ', x: 1.3, err: [1.0, 5.4], text: '+1.3', n: 4,
   prior: 0.0, priorDate: '08월', iqrLo: 0.3, iqrHi: 6.7},
]

describe('Surprise Reaction 말풍선 — 그린 줄과 **같은 수**를 적는다', () => {
  it.each(ROWS.map((r) => [r.label, r] as const))(
    '%s — 세 계열 가운데 **어느 것이 와도** 같은 줄을 돌려준다',
    (_label, row) => {
      //   ① 중앙값 계열(그린 줄 그대로) ② 직전 점(label + x 만) ③ 이름표 닻(label + text)
      const feeds = [
        [{payload: row}],
        [{payload: {id: row.id, label: row.label, x: row.prior}}],
        [{payload: {id: row.id, label: row.label, x: 8, text: row.text}}],
      ]
      for (const payload of feeds) {
        const got = pickReactRow(ROWS, payload)
        expect(got).not.toBeNull()
        expect(got?.x).toBe(row.x)
        expect(got?.n).toBe(row.n)
        expect(got?.iqrLo).toBe(row.iqrLo)
        expect(got?.iqrHi).toBe(row.iqrHi)
        expect(got?.prior).toBe(row.prior)
      }
    },
  )

  it('돌려준 줄에 `undefined` 가 **한 자리도** 없다', () => {
    for (const row of ROWS) {
      const got = pickReactRow(ROWS, [{payload: {label: row.label, x: row.prior ?? 0}}])
      expect(JSON.stringify(got ?? {})).not.toContain('undefined')
      //   화면에 적히는 셋이 **다 있다** — 비면 「undefined회 · 0bp · -」가 뜬다.
      expect(typeof got?.n).toBe('number')
      expect(typeof got?.x).toBe('number')
      expect(got?.iqrLo).not.toBeUndefined()
      expect(got?.iqrHi).not.toBeUndefined()
    }
  })

  it('모르는 구간이면 **null** 이다 — 없는 줄을 지어내지 않는다', () => {
    expect(pickReactRow(ROWS, [{payload: {label: '없는 구간'}}])).toBeNull()
    expect(pickReactRow(ROWS, undefined)).toBeNull()
    expect(pickReactRow(ROWS, [{payload: {}}])).toBeNull()
    expect(pickReactRow([], [{payload: {label: '≥ +1σ'}}])).toBeNull()
  })
})
