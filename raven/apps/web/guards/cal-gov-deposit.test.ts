import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { govDepositOf } from '@/lib/calendar'
import { ROOT, stripComments } from './_source'

/* CALENDAR › 기재부 — **정부예금(TGA 유사)이 지어내지 않나.**
 *
 * 원천은 ECOS `103Y002`/`BCAA213`「중앙정부예금」이고 **월간 말잔**이다(실측 2026-12-02:
 * `cycle='M'` · 201행 · 십억원 · 201001~202609 · 빈 값 0). 승인 목업은 「weekly, about
 * 2 years」 선을 그렸는데 원천에는 **월말 점 하나**뿐이다.
 *
 * ★★★ 이 자가 지키는 **거짓 셋**:
 *   ① **보간** — 월간을 주간으로 펴면 「그 주에 그만큼이었다」로 읽힌다. 점 수가 늘면 빨강.
 *   ② **0** — 블록이 없을 때 0 을 그리면 「정부예금이 0 이다」라는 거짓이 된다.
 *      「0」과 「아직 못 잰다」를 섞지 않는다 ⇒ `null` 이어야 하고 화면은 빈 상태로 선다.
 *   ③ **단위** — 원천 단위가 바뀌면 1,000 으로 나누는 것이 **조용히 1,000배 틀린 수**를
 *      그린다. 「십억원」이 아니면 블록을 **버려야** 한다(빈 판이 틀린 수보다 낫다).
 *
 * ★ **심은 결함 4/4 에 빨개지는 것을 보고 썼다**(`CLAUDE.md` 「초록은 아무것도 증명하지
 *   않는다」). 심어 본 것:
 *     ① `govDepositOf` 의 단위 검사(`g.unit !== '십억원'`)를 지우기 ⇒ ③ 빨강
 *     ② 같은 함수가 `null` 대신 `{yms: [], jo: []}` 를 내게 하기 ⇒ ② 빨강
 *     ③ `jo` 를 `m.bn ?? 0` 으로 하기 ⇒ ② 빨강(못 잰 달이 0 이 된다)
 *     ④ `_Panels.tsx` 의 `govDeposit == null ? <Absent …>` 를 지우기 ⇒ ④ 빨강
 */

const BN_PER_JO = 1_000

/** 원천 꼴 그대로의 세 점 — 십억원. */
const THREE = [
  { ym: '202607', bn: 2551.6 },
  { ym: '202608', bn: 3509.8 },
  { ym: '202609', bn: 3123.2 },
]

function block(over: Record<string, unknown> = {}) {
  return {
    table: 'ecos.series 103Y002/BCAA213 중앙정부예금',
    cadence: 'monthly',
    unit: '십억원',
    asof: '2026-09',
    monthly: THREE,
    ...over,
  } as Parameters<typeof govDepositOf>[0]
}

describe('정부예금 — 월말잔을 지어내지 않는다', () => {
  it('① 점 수가 **원천과 같다** — 주간으로 보간하지 않는다', () => {
    const g = govDepositOf(block())
    expect(g).not.toBeNull()
    expect(g?.yms.length, '월말 점 수').toBe(THREE.length)
    expect(g?.jo.length, '값 수').toBe(THREE.length)
    //   꼬리표가 **달**이다 — 주가 아니다. 주로 펴면 이 글자가 날짜가 된다.
    expect(g?.yms).toEqual(['2026-07', '2026-08', '2026-09'])
  })

  it('① 조원 환산 — 원천 십억원을 1,000 으로 나눈다', () => {
    const g = govDepositOf(block())
    expect(g?.jo).toEqual(THREE.map((m) => m.bn / BN_PER_JO))
    //   실측 최신: 3,123.2십억원 = 3.1232조
    expect(g?.jo.at(-1)).toBeCloseTo(3.1232, 6)
  })

  it('② 블록이 없으면 `null` — **0 이 아니다**', () => {
    expect(govDepositOf(null)).toBeNull()
    expect(govDepositOf(undefined)).toBeNull()
    expect(govDepositOf(block({ monthly: [] }))).toBeNull()
  })

  it('② 못 잰 달은 `null` 로 남는다 — 0 으로 메우지 않는다', () => {
    const g = govDepositOf(block({ monthly: [{ ym: '202608', bn: null }, THREE[2]] }))
    expect(g?.jo[0], '못 잰 달').toBeNull()
    expect(g?.jo[1]).toBeCloseTo(3.1232, 6)
  })

  it('③ 단위가 「십억원」이 아니면 블록을 **버린다** — 1,000배 틀린 수보다 빈 판이 낫다', () => {
    expect(govDepositOf(block({ unit: '억원' }))).toBeNull()
    expect(govDepositOf(block({ unit: null }))).toBeNull()
  })

  it('③ `YYYYMM` 이 아닌 꼬리표는 버린다 — 원천 `time` 이 꼴을 바꾸면 조용히 안 지나간다', () => {
    expect(govDepositOf(block({ monthly: [{ ym: '2026-09', bn: 1 }] }))).toBeNull()
  })

  /*  ④ **화면이 `null` 을 빈 상태로 세우나.** 순수 함수로는 못 센다 — 소스를 훑는다.
      ⚠ `stripComments` 를 지난 글을 본다: 이 파일의 까닭글이 제 검사를 통과시키면 안 된다. */
  it('④ `cal/moef` 가 `null` 일 때 **빈 상태**를 세운다 · 그림은 블록이 있을 때만', () => {
    const src = stripComments(
      fs.readFileSync(
        path.join(ROOT, '..', 'web-astryx', 'app', '(shell)', 'cal', 'moef', '_Panels.tsx'),
        'utf8',
      ),
    )
    expect(src, '빈 상태 분기').toContain('govDeposit == null ? (')
    expect(src, '빈 상태 부품').toContain('<Absent')
    expect(src, '그림').toContain('<SeriesChart')
    //   **보간의 글자**가 없나 — 점을 늘리는 코드가 이 자리에 생기면 사람이 적게 한다.
    for (const bad of ['interpolat', 'weekly', 'fillMonth', 'resample']) {
      expect(src.toLowerCase(), `보간 흔적 ${bad}`).not.toContain(bad)
    }
  })

  it('④ 덤프가 **월간임을 적는다** — 박자를 안 적으면 다음 사람이 주간으로 읽는다', () => {
    const src = stripComments(
      fs.readFileSync(path.join(ROOT, 'scripts', 'dump_cal_mof.py'), 'utf8'),
    )
    expect(src, '통계표·항목').toContain('103Y002')
    expect(src, '항목').toContain('BCAA213')
    expect(src, '월간만 긁는다').toContain("cycle = 'M'")
    expect(src, '박자를 적는다').toContain('"cadence": "monthly"')
    //   단위를 **읽어서** 넘긴다 — 글자로 박으면 원천이 바뀔 때 조용히 틀어진다.
    expect(src, '단위를 박지 않는다').not.toContain('"unit": "십억원"')
  })
})
