/* **FOMC 회의별 사슬** — `web-astryx` 의 `_fedPath.ts` 가 덤프와 같은 수를 내나.
 *
 * ★★★ **초록은 아무것도 증명하지 않는다** — 그래서 이 파일은 셋을 묻는다:
 *   ① 덤프가 **제 손으로 푼** 한 회의(`fed.next`)에서 같은 수가 나오나(대사)
 *   ② 회의가 **없는** 달에서 사슬 수준과 그 달 계약의 잔차가 0 인가(검산)
 *   ③ **심은 결함에 빨개지나** — 회의 하나를 지우면 ①이나 ②가 울려야 한다.
 *     ③ 이 없으면 ①②가 「덤프가 비어서 통과」하는 날을 아무도 모른다.
 */
import {readFileSync} from 'node:fs'
import path from 'node:path'
import {describe, expect, it} from 'vitest'
import {
  FOMC_DECISIONS,
  fedMeetingRows,
  fedPathSelfCheck,
  noMeetingChecks,
  stepProbs,
} from '../../web-astryx/app/(shell)/macro/policy/_fedPath'

type Dump = {
  fed: {
    effr: number
    strip: {month: string; implied: number | null; d1w: number | null}[]
    next: {meeting: string; after: number; deltaBp: number} | null
  }
}
const dump = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, '../public/data/macro_bbg.json'), 'utf-8'),
) as Dump
const strip = dump.fed.strip.map((s) => ({month: s.month, implied: s.implied, d1w: s.d1w ?? null}))
const effr = dump.fed.effr

describe('fed path chain', () => {
  it('덤프가 푼 회의와 같은 수를 낸다', () => {
    const c = fedPathSelfCheck(strip, effr, dump.fed.next)
    expect(c.ok, c.why).toBe(true)
  })

  it('회의 없는 달의 잔차가 1bp 안이다', () => {
    const checks = noMeetingChecks(strip, effr)
    expect(checks.length).toBeGreaterThan(0)
    for (const c of checks) {
      expect(Math.abs(c.residBp), `${c.month} ${c.residBp}bp`).toBeLessThan(1)
    }
  })

  it('스트립 밖 회의는 수를 하나도 안 적는다', () => {
    const rows = fedMeetingRows(strip, effr)
    expect(rows.length).toBe(FOMC_DECISIONS.length)
    for (const r of rows.filter((x) => !x.inStrip)) {
      expect([r.post, r.bp, r.cumBp, r.d1wBp, r.steps]).toEqual([null, null, null, null, null])
    }
    //   사슬이 끊기지 않는다 — 회의 n 의 회의전 = 회의 n−1 의 회의후.
    const inStrip = rows.filter((x) => x.inStrip)
    inStrip.forEach((r, i) => {
      if (i === 0) return
      const prev = inStrip[i - 1]
      if (!prev) return
      expect(r.pre).toBeCloseTo(prev.post as number, 10)
    })
  })

  it('계단 확률은 둘이고 합이 100 이다', () => {
    for (const bp of [0, 12.5, 26.8, -0.6, 49.9]) {
      const [lo, hi] = stepProbs(bp)
      expect(lo && hi).toBeTruthy()
      if (!lo || !hi) return
      expect(lo[1] + hi[1]).toBeCloseTo(100, 9)
      //   아래 계단 x 1 + 위 계단 x 0 = 기대 변화폭. 「확률」이 실제로 그 수를 설명한다.
      expect((lo[0] * lo[1] + hi[0] * hi[1]) / 100).toBeCloseTo(bp, 9)
    }
  })

  /*  ★★★ **심은 결함** — 2027-01-27 회의를 지우면 그 달 계약(2027-01)이 「회의 없는 달」로
      읽혀 사슬 수준과 어긋나야 한다. 이 시험이 초록이면 ②는 아무것도 안 세고 있는 것이다. */
  it('회의 하나를 지우면 잔차 검산이 울린다', () => {
    const planted = FOMC_DECISIONS.filter((d) => d !== '2027-01-27')
    const checks = noMeetingChecks(strip, effr, planted)
    const hit = checks.filter((c) => Math.abs(c.residBp) >= 1)
    expect(hit.length, JSON.stringify(checks)).toBeGreaterThan(0)
  })
})
