import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { readMrPlan, type MrPlanRow } from '../lib/mrplan'
import {
  FAMILY,
  type BoardRow,
  groupRows,
} from '../../web-astryx/app/(shell)/scan/mr/_rows'

/* MR 계획면 — **조용히 틀어질 자리 넷** (2026-11-10).
 *
 * 이 화면은 돈(만원)과 금리(bp)가 **한 표에 섞여** 있고, 기준일이 **셋**이다.
 * 둘 다 틀려도 그럴듯해 보이는 자리라 수로 센다.
 */

const WEB = path.join(__dirname, '..')
/*  ★ 2026-11-12 [OWNER §0 ③] MR 계획은 MR 탭의 안쪽 보기(`scan/mr/_Plan.tsx`)가 됐다 — 몸통은 그대로. */
const PAGE = path.join(WEB, 'app', '(shell)', 'scan', 'mr', '_Plan.tsx')
const DUMP = path.join(WEB, 'public', 'data', 'mr_plan.json')

function src(p: string): string {
  expect(fs.existsSync(p), `없다: ${p}`).toBe(true)
  return fs.readFileSync(p, 'utf8')
}

/** 주석을 걷는다 — 설명문이 코드로 세어지면 안 된다. */
function code(s: string): string {
  return s
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
}

type Row = {
  id: string
  rank: number | null
  unit: string
  perf1y: { totalPnl: number | null; split: Record<string, number | null> } | null
}
type Dump = {
  unitMoney: string
  asof: { bss?: string; fut?: string; irs?: string }
  params: { notionalManPerBp: number | null }
  rows: Row[]
}

describe('MR 계획 — 조용히 틀어질 자리', () => {
  it('① 화면이 **단위를 또 바꾸지 않는다** — 환산은 덤프가 한 번만 했다', () => {
    /* 원 → 만원은 `dump_mr_plan.py` 가 한다. 화면이 또 나누면 1만분의 1 이 되는데
       「1,624」가 「0」이 되는 식이라 **빈 칸처럼 보여서** 아무도 못 알아챈다. */
    const body = code(src(PAGE))
    expect(body, '화면에 돈 환산이 있다 — 덤프가 이미 했다').not.toMatch(
      /10_000|10000(?!\d)|1e4|1e8/,
    )
  })

  it('② 기준일을 **하나로 묶지 않는다** — 원천이 셋이다', () => {
    /* `asof` 는 {bss, fut, irs} 다. 화면이 하나만 집어 적으면 나머지 둘이 거짓말이 된다
       (`CLAUDE.md` §덤프는 같은 날이 아니다). 그 가름은 `asofText` 한 곳에 있다. */
    const body = code(src(PAGE))
    expect(body, '`asofText` 를 안 쓴다 — 날짜 하나를 집어 쓰고 있나?').toMatch(/asofText\(/)
    expect(body, '기준일 하나를 직접 집었다').not.toMatch(/asof\.(bss|fut|irs)\b/)
  })

  it('③ **스프레드 손익을 다시 셈하지 않는다** — 정본은 저쪽 `_mr_leg` 다', () => {
    /* `/strategy`·`/book`·`/optimize`·`/plan` 넷이 같은 엔진을 쓴다. 화면이 split 을
       더하거나 calmar 를 다시 내면 같은 전략의 성적이 두 자리에서 갈린다. */
    const body = code(src(PAGE))
    expect(body, '화면이 손익을 더하고 있다').not.toMatch(/\.reduce\(|totalPnl\s*[+\-*/]/)
    expect(body, '화면이 calmar 를 셈한다').not.toMatch(/maxDrawdown\s*\)?\s*\//)
  })

  it('④ 덤프 계약 — 순위가 빠짐없고 돈 단위가 만원이다', () => {
    expect(fs.existsSync(DUMP), `덤프 없음 — python scripts/dump_mr_plan.py --write`).toBe(true)
    const d = JSON.parse(fs.readFileSync(DUMP, 'utf8')) as Dump

    expect(d.unitMoney, '돈 단위가 만원이 아니다').toBe('만원')
    expect(d.rows.length, '줄이 없다').toBeGreaterThan(0)

    /* 순위는 **1..N 이 빠짐없이** 있어야 한다 — 구멍이 있으면 「몇 위인가」가 거짓이 된다. */
    const ranks = d.rows.map((r) => r.rank).filter((x): x is number => x != null)
    expect(ranks.length, '순위 없는 줄이 있다').toBe(d.rows.length)
    expect([...ranks].sort((a, b) => a - b), '순위에 구멍이 있다').toEqual(
      Array.from({ length: d.rows.length }, (_, i) => i + 1),
    )

    /* ★ **만원인지 원인지**를 수로 가린다. 원이면 1,000만을 넘는 줄이 수두룩하다 —
       만원으로 바꿨으면 그 자리가 1만 배 작아진다. 이 검사가 그 환산을 지킨다. */
    const pnls = d.rows
      .map((r) => r.perf1y?.totalPnl)
      .filter((x): x is number => x != null)
      .map(Math.abs)
    expect(pnls.length, '1년 손익이 하나도 없다').toBeGreaterThan(0)
    expect(
      Math.max(...pnls),
      '손익이 너무 크다 — 원 단위가 그대로 실린 것 같다(만원으로 바꿨어야 한다)',
    ).toBeLessThan(1_000_000)

    /* 명목도 같은 자다 — v2 가 `notional / 10_000` 을 「만원/bp」로 적는다. */
    expect(d.params.notionalManPerBp, '명목이 만원/bp 가 아니다').toBeLessThan(1_000_000)
  })
})

/** 덤프 줄 → 보드 줄. 화면이 하는 것과 **같은 꼴**로 옮긴다(`mr/_Board.tsx`). */
function toBoardRow(r: MrPlanRow): BoardRow {
  return {
    id: r.id,
    label: r.label,
    kind: r.kind,
    defn: r.defn,
    unit: r.unit,
    v: r.v,
    d1: r.d1,
    z: r.z,
    state: {kind: r.state?.kind ?? '', days: r.state?.days ?? null},
    zy: null,
    zMin: null,
    zMax: null,
    halfLife: null,
    //   ★ 이 시험은 **계획 표**를 보는 자라 레벨 베타를 안 쓴다. `BoardRow` 에 그 칸이
    //     생겼을 때 여기가 안 따라와서 `tsc` 가 빨갰다(`pnpm test` 는 타입을 안 봐서
    //     초록이었다) — 「시험이 초록」과 「타입이 맞다」는 다른 말이다.
    levelBeta: null,
    family: '',
  }
}

/* ── MR 한 화면 — 가족 묶기 (2026-11-23) ─────────────────────────────────────
 *
 * 보드가 25줄을 **가족 다섯**으로 묶고 가족 안에서 |z| 순으로 세운다. 가족은 `kind` 가
 * 정한다 — 이름표를 뜯지 않는다. 그 둘이 어긋나면 줄이 **사라지거나 겹친다**.
 */
describe('MR 보드 — 가족 다섯이 25줄을 빠짐없이 덮는다', () => {
  const d = readMrPlan()

  it('가족 열쇠가 다섯이고 이름이 다 있다', () => {
    expect(Object.keys(FAMILY).sort()).toEqual(['bss', 'fsw', 'fut', 'irc', 'irf'])
    for (const [k, v] of Object.entries(FAMILY)) expect(v.length, k).toBeGreaterThan(1)
  })

  it('덤프 25줄이 **전부** 가족 하나에 들어간다 — 남는 줄이 없다', () => {
    if (!d) return
    const rows = d.rows.map(toBoardRow)
    expect(rows.length).toBe(25)
    for (const r of rows) {
      expect(Object.keys(FAMILY), `${r.id} 의 kind=${r.kind} 가 가족에 없다`).toContain(r.kind)
    }
    //   묶은 뒤의 줄 수가 그대로다 — 하나라도 흘리면 화면에서 조용히 사라진다.
    expect(groupRows(rows, false)).toHaveLength(25)
  })

  it('가족 머리줄을 켜면 **딱 가족 수만큼** 늘어난다', () => {
    if (!d) return
    const rows = d.rows.map(toBoardRow)
    const fams = new Set(rows.map((r) => r.kind)).size
    expect(groupRows(rows, true)).toHaveLength(25 + fams)
    expect(fams).toBe(5)
  })

  it('가족 안에서 |z| 내림차순이다', () => {
    if (!d) return
    const out = groupRows(d.rows.map(toBoardRow), false)
    let prevKind = ''
    let prev = Number.POSITIVE_INFINITY
    for (const r of out) {
      if (r.kind !== prevKind) {
        prevKind = r.kind
        prev = Number.POSITIVE_INFINITY
      }
      const a = Math.abs(r.z ?? 0)
      expect(a, `${r.id} 가 |z| 순서를 깬다`).toBeLessThanOrEqual(prev + 1e-9)
      prev = a
    }
  })

  it('가족 이름은 **첫 줄에만** — 줄마다 찍으면 열쇠가 뭉친다', () => {
    if (!d) return
    const out = groupRows(d.rows.map(toBoardRow), false)
    const named = out.filter((r) => r.family !== '')
    expect(named).toHaveLength(5)
    expect(new Set(named.map((r) => r.kind)).size).toBe(5)
  })
})
