import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { curveAxis, logPos, monthsTenor, tenorMonths } from '../components/charts/curveAxis'
import { sources } from './_source'

/* 커브의 **가로축 = 만기** — 테너 글자를 개월로 읽는 자리를 지킨다. 2026-11-09.
 *
 * ★★★ **왜 생겼나 — 실제로 빈 화면이 떴다.** 커브를 `lightweight-charts` 의
 *   `createYieldCurveChart` 로 옮기면서 가로축이 **개월**이 됐고, 테너 글자를 개월로
 *   바꾸는 파서를 처음엔 `1Y`·`3M` 만 읽게 지었다. 그런데 `fx/basis` 는 테너를 **`1년`·
 *   `10년`** 으로 적는다 ⇒ 모든 점이 걸러져 **패널 둘이 축만 남은 채로 떴다.**
 *   ⚠ 더 나쁜 것은 그것이 **「자료가 없다」와 구별이 안 됐다**는 점이다 — 오류도 경고도
 *     없었다. 그래서 둘을 같이 둔다: 파서가 두 말을 다 읽는 시험 + 하나도 못 읽으면
 *     **던지는** 코드.
 *
 * ⚠ 이 시험은 「지금 쓰는 글자」를 **덤프에서 떠서** 센다 — 손으로 적은 목록이 아니다.
 *   새 화면이 새 말로 테너를 적으면 여기서 걸린다.
 */

const ROOT = path.join(__dirname, '..')

describe('테너 글자 → 개월', () => {
  it('두 말을 다 읽는다 — 라틴과 한글', () => {
    expect(tenorMonths('1Y')).toBe(12)
    expect(tenorMonths('10Y')).toBe(120)
    expect(tenorMonths('3M')).toBe(3)
    expect(tenorMonths('1년')).toBe(12)
    expect(tenorMonths('10년')).toBe(120)
    expect(tenorMonths('3개월')).toBe(3)
  })

  it('모르는 글자는 **0 이 아니라 null** 이다', () => {
    /* 0 을 주면 그 점이 만기 0 에 서서 커브가 왼쪽으로 꺾인다 — 「모른다」를 수로 메우지 않는다. */
    expect(tenorMonths('bad')).toBeNull()
    expect(tenorMonths('')).toBeNull()
  })

  it('되돌리기가 맞는다 — 축 글자를 우리 말로 적을 때 쓴다', () => {
    expect(monthsTenor(12)).toBe('1Y')
    expect(monthsTenor(3)).toBe('3M')
    expect(monthsTenor(120)).toBe('10Y')
  })

  it('★ 덤프에 실제로 적힌 테너를 **전부** 읽는다', () => {
    /* 손으로 목록을 적지 않는다 — 자료에서 뜬다. 새 말이 들어오면 여기서 빨개진다. */
    const dir = path.join(ROOT, 'public', 'data')
    const seen = new Set<string>()
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
      const text = fs.readFileSync(path.join(dir, f), 'utf8')
      for (const m of text.matchAll(/"(\d{1,2}(?:년|개월|[MY]))"/g)) seen.add(m[1] as string)
    }
    expect(seen.size, '덤프에서 테너 글자를 하나도 못 떴다 — 세는 쪽이 깨졌다').toBeGreaterThan(5)
    const bad = [...seen].filter((t) => tenorMonths(t) == null)
    expect(bad, `파서가 못 읽는 테너가 있다 — 그 화면은 **빈 커브**가 뜬다: ${bad.join(' · ')}`).toEqual(
      [],
    )
  })

  it('★ 자리는 **로그**다 — 두 배가 같은 간격', () => {
    /* [OWNER 2026-11-09] 「로그스케일 사용하는 방향성으로」. 두 배가 같은 간격이라
       6M→1Y 와 1Y→2Y 가 **정확히 같다** — 그게 이 규칙의 전부이고, 깨지면 축이
       다른 규칙으로 바뀐 것이다. */
    const g = (a: number, b: number) => (logPos(b) as number) - (logPos(a) as number)
    expect(g(6, 12)).toBeCloseTo(g(12, 24), 10)
    expect(g(12, 24)).toBeCloseTo(g(60, 120), 10)
    /* 단기가 뭉치지 않는다 — 1M~3Y 가 1M~50Y 폭의 절반을 넘는다(실측 56%). */
    const lo = logPos(1) as number
    const hi = logPos(600) as number
    const y3 = logPos(36) as number
    expect((y3 - lo) / (hi - lo)).toBeGreaterThan(0.5)
  })

  it('자리와 글자를 **한 곳에서** 낸다 — 길이가 같다', () => {
    const { pos, label } = curveAxis(['6M', '1Y', 'bad', '10Y'])
    expect(pos).toHaveLength(4)
    expect(label).toHaveLength(4)
    expect(pos[2], '못 읽은 테너는 자리가 null').toBeNull()
    expect(label[2]).toBeNull()
    expect(label[3]).toBe('10Y')
  })

  /* ★★★ **축에 서는 글자가 두 가족이라는 것을 2026-11-09 에 알았다.**
   *
   * `macro/mpc` 가 FF 선물 **계약월**(`2026-11`)을 `CurveChart` 에 넘긴다. ECharts 시절엔
   * 범주축이라 고르게 섰고, 같은 날 LWC 만기축으로 옮기면서 **안 읽혔다** — 축만 남은
   * 빈 그림이었고 아무 검사도 안 울렸다. 같은 날 넣은 `throw` 가 그걸 **화면 crash** 로
   * 바꿔 드러냈다(그래서 `tools/check_scroll.py` 가 `<main>` 없음으로 찾았다).
   *
   * ⛔ **달력 월에 로그를 씌우지 않는다.** 연속한 다섯 달에 씌우면 11월→12월이 2월→3월보다
   *   **세 배 넓어진다**. 오너의 로그 결정은 1M~30Y 를 한 축에 세울 때(「단기가 폭의 6%」)의
   *   것이고, 뭉칠 단기가 없는 축에 같은 약을 쓰지 않는다. */
  it('★ 달력 월(`2026-11`)은 **선형**이다 — 로그를 씌우면 거짓이 된다', () => {
    const months = ['2026-11', '2026-12', '2027-01', '2027-02', '2027-03']
    const { pos, label, kind } = curveAxis(months)
    expect(kind, '달력 월을 테너로 읽었다').toBe('month')
    expect(pos).toEqual([0, 1, 2, 3, 4])
    /* 눈금 글자는 **온 글자 그대로**다 — `2026-11` 을 `11M` 로 적으면 계약월이
       「만기 11개월」로 읽힌다. 다른 뜻이다. */
    expect(label).toEqual(months)
    /* 연말을 건너뛰어도 간격이 참이어야 한다(해가 바뀌는 자리). */
    expect(curveAxis(['2026-11', '2027-11']).pos).toEqual([0, 12])
  })

  it('★ 테너 축은 그대로 **로그**다 — 두 가족이 섞이지 않는다', () => {
    expect(curveAxis(['6M', '1Y', '10Y']).kind).toBe('tenor')
    expect(curveAxis(['bad', 'worse']).kind).toBe('none')
  })

  it('하나도 못 읽으면 **던진다** — 빈 그림을 조용히 그리지 않는다', () => {
    const f = sources(['.tsx']).find((s) => s.rel === 'components/charts/CurveChart.tsx')
    expect(f, 'CurveChart 를 못 찾음 — 옮겼으면 이 가드가 조용히 빈다').toBeTruthy()
    const code = (f as { code: string }).code
    /* ★ 글자가 `months` → `pos` 로 바뀌었다(자리 셈을 `curveAxis.ts` 로 떼면서).
       지키는 사실은 같다: **하나도 못 읽으면 조용히 빈 축을 그리지 않는다.** */
    expect(code, '테너를 하나도 못 읽을 때 던지지 않는다').toMatch(
      /pos\.every\(\(x\) => x == null\)/,
    )
  })
})
