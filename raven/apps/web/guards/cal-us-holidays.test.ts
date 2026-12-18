import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { US_HOLIDAYS, isUnconfirmed } from '@/lib/calendar'
import { ROOT } from './_source'

/* **미확인 일정이 조용히 확인된 것으로 바뀌지 않나.**
 *
 * [OWNER 2026-11-24] 「Mark them "unconfirmed" … driven by a flag in the data, not by a
 * hard-coded date list in the component」 ⇒ 날짜는 **CSV 에만** 있고, 코드에는 `확인` 칸을
 * 읽는 자(`isUnconfirmed`) 하나뿐이다. 이 자는 그 둘을 같이 지킨다:
 *   ① CSV 의 2027 조기폐장 **넷**이 `미확인` 을 들고 있다 — 공식 표를 못 받았다.
 *   ② 화면 코드 어디에도 **날짜가 박혀 있지 않다**.
 *
 * ★★★ ① 이 핵심이다. 공식 표가 올라오면 **CSV 한 칸만** 고치면 되고, 그때 이 수(넷)도
 *   같이 줄어든다 — 그 줄이 이 시험을 빨갛게 만들어 **사람이 왜 줄었는지 적게** 한다.
 * ⚠ 수를 못 박는 것이 목적이 아니다. 목적은 **「미확인이 사라지는 일이 조용히 일어나지
 *   않는 것」** 이다. 확인되면 이 수를 고치면서 출처를 커밋 글에 적는다.
 */
describe('미국 휴장표 — 미확인 플래그', () => {
  const text = fs.readFileSync(path.join(ROOT, US_HOLIDAYS), 'utf8')
  const rows = text
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((l) => l.split(','))

  it('2027 **채권** 조기폐장 넷이 `미확인` 이다 — SIFMA 2027 표를 아직 못 받았다', () => {
    const bond = rows.filter(
      (r) => r[0]?.startsWith('2027') && r[3] === '조기폐장' && r[2] === '채권',
    )
    expect(bond.length, '2027 채권 조기폐장 줄 수').toBe(4)
    for (const r of bond) expect(r[5], `${r[0]} ${r[1]}`).toBe('미확인')
  })

  /*  ⚠ 주식 쪽 2027 조기폐장(11-26)은 **NYSE 표에서 받았다** — 그 한 줄은 `공식` 이다.
      「2027 은 다 미확인」으로 뭉뚱그리면 받은 것까지 못 믿는 것으로 적힌다. */
  it('2027 주식 조기폐장은 NYSE 에서 받았다 — `공식`', () => {
    const eq = rows.filter(
      (r) => r[0]?.startsWith('2027') && r[3] === '조기폐장' && r[2] === '주식',
    )
    expect(eq.length).toBe(1)
    expect(eq[0]?.[5]).toBe('공식')
  })
  it('2026 줄은 전부 `공식` 이다 — 그 해 표는 받았다', () => {
    const y2026 = rows.filter((r) => r[0]?.startsWith('2026'))
    expect(y2026.length).toBeGreaterThan(0)
    for (const r of y2026) expect(r[5], `${r[0]} ${r[1]}`).toBe('공식')
  })

  it('판정은 `확인` 칸이 한다 — 한쪽만 미확인이어도 미확인이다', () => {
    expect(isUnconfirmed({ checked: '미확인' })).toBe(true)
    expect(isUnconfirmed({ checked: '공식|미확인' })).toBe(true)
    expect(isUnconfirmed({ checked: '공식' })).toBe(false)
    expect(isUnconfirmed({ checked: '규칙' })).toBe(false)
    expect(isUnconfirmed({})).toBe(false)
  })

  it('화면 코드에 **날짜 목록이 박혀 있지 않다**', () => {
    /*  ⚠ 주석은 걷는다 — 「2027 넷이 미확인이다」라고 **적어 둔 설명**이 선언으로
        세어지면, 다음 사람은 설명을 지워 초록을 얻는다(`ban-list-read-as-code`). */
    const strip = (s: string) =>
      s.replace(new RegExp('\\/\\*[\\s\\S]*?\\*\\/', 'g'), '').replace(new RegExp('\\/\\/[^\\n]*', 'g'), '')
    const cal = path.join(ROOT, '..', 'web-astryx', 'app', '(shell)', 'cal')
    const walk = (d: string): string[] =>
      fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
        const p = path.join(d, e.name)
        return e.isDirectory() ? walk(p) : p.endsWith('.tsx') || p.endsWith('.ts') ? [p] : []
      })
    for (const f of walk(cal)) {
      const src = strip(fs.readFileSync(f, 'utf8'))
      expect(src, `${path.basename(f)} 에 2027 날짜가 박혀 있다`).not.toMatch(/'2027-\d\d-\d\d'/)
    }
  })
})
