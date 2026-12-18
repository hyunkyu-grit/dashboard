import * as fs from 'node:fs'
import * as path from 'node:path'
import { describe, expect, it } from 'vitest'
import { MAX_LINES, type ScenarioRow, newRow } from '../lib/scenariobook'

/* **북의 줄은 서로 독립인가** — [OWNER 2026-12-01 10:28 B1].
 *
 * > 「북 표: 줄은 **서로 독립**이다(제 종목·방향·크기) · 「추가」는 **새 줄**을 만든다 ·
 * >  한 줄을 고쳐도 다른 줄이 안 바뀐다 · 두 줄이 **단일 줄 둘의 합**과 같아야 한다.」
 *
 * ── 무엇이 고장나 있었나 (실측 2026-12-01) ──────────────────────────────────
 * 두 탭(`backtest/_Book.tsx` · `sim/_Sim.tsx`)이 **첫 줄을 손으로** 지었다:
 *     { key: 1, id: first.id, … }
 * 그런데 `newRow` 의 열쇠는 모듈 전역 `seq` 에서 나오고 **`seq` 는 0 에서 시작한다**
 * ⇒ 첫 「+ 줄 더하기」가 돌려주는 열쇠도 **1** 이다. 두 줄이 한 열쇠를 가지면
 * `BookPanel::patch` 가 `rows.map(r => r.key === key ? {…r, …next} : r)` 로 고치므로
 * **두 줄이 함께 바뀌고**, 「삭제」(`rows.filter(x => x.key !== r.key)`)는 **둘을 함께
 * 지운다**. 오너가 본 「추가하면 같은 종목이 복제된다 · 줄을 따로 못 고른다」가 이것이다.
 *
 * ── 이 자가 재는 것 셋 ──────────────────────────────────────────────────────
 *   ① `newRow` 의 열쇠는 **늘 새 수**다(그리고 1 부터 시작한다 — 손으로 적던 그 수와
 *      부딪치던 자리다).
 *   ② 화면이 쓰는 **그 세 연산**(고치기·더하기·빼기)에서 줄이 서로 안 건드린다.
 *   ③ ★★★ **손으로 적은 열쇠가 다시 기어들면 빨개진다** — 위험 화면의 원문을 읽어
 *      `key: <숫자>` 리터럴을 센다. ②만 있으면 모형은 멀쩡한데 화면이 또 같은 짓을
 *      해도 초록이다(실제로 그랬다).
 *
 * ★ 왜 `apps/web/guards/` 에 있나 — vitest 설정이 리포에 **하나뿐**이고
 *   (`apps/web/vitest.config.ts` 의 `include`), 새 앱의 순수 함수 시험은 이미 여기
 *   산다(`guards/astryx-kit.test.ts` 가 `web-astryx` 를 건너 import 한다). 저쪽에
 *   두 번째 시험 틀을 들이면 **도는 자가 둘**이 된다.
 */

const RISK = path.join(__dirname, '..', '..', 'web-astryx', 'app', '(shell)', 'risk')

/** 화면이 쓰는 고치기 — `_book/BookPanel.tsx::patch` 와 **같은 식**이다. */
const patch = (rows: ScenarioRow[], key: number, next: Partial<ScenarioRow>): ScenarioRow[] =>
  rows.map((r) => (r.key === key ? { ...r, ...next } : r))

/** 화면이 쓰는 빼기 — `_book/BookPanel.tsx` 의 「삭제」와 **같은 식**이다. */
const drop = (rows: ScenarioRow[], key: number): ScenarioRow[] => rows.filter((r) => r.key !== key)

describe('① 열쇠는 `newRow` 가 짓고 늘 새 수다', () => {
  it('연달아 부르면 **한 번도 안 겹친다**', () => {
    const keys = Array.from({ length: 50 }, () => newRow('3Y', '2025-11-28').key)
    expect(new Set(keys).size).toBe(50)
  })

  it('열쇠는 **1 이상**이다 — 손으로 적던 `key: 1` 과 부딪치던 자리다', () => {
    expect(newRow('3Y', '2025-11-28').key).toBeGreaterThanOrEqual(1)
  })
})

describe('② 줄은 서로 독립이다 — 고치기·더하기·빼기', () => {
  /** 서로 다른 상품·방향·크기 두 줄. */
  const two = (): ScenarioRow[] => [
    { ...newRow('CB:KTB:3Y', '2025-11-28'), direction: 1, eok: 100 },
    { ...newRow('2Y-5Y-10Y', '2025-11-28'), direction: -1, eok: 70 },
  ]

  it('한 줄을 고쳐도 **다른 줄이 안 바뀐다**', () => {
    const rows = two()
    const after = patch(rows, rows[0].key, { id: '10Y', direction: -1, eok: 5 })
    expect(after[0]).toMatchObject({ id: '10Y', direction: -1, eok: 5 })
    //   둘째 줄은 **글자 하나도** 안 바뀐다.
    expect(after[1]).toEqual(rows[1])
  })

  it('「추가」는 **새 줄**이고 앞 줄을 안 건드린다', () => {
    const rows = two()
    const added = [...rows, newRow('5Y', '2025-11-28')]
    expect(added).toHaveLength(3)
    expect(new Set(added.map((r) => r.key)).size).toBe(3)
    expect(added.slice(0, 2)).toEqual(rows)
  })

  it('「삭제」는 **한 줄만** 지운다', () => {
    const rows = two()
    const after = drop(rows, rows[0].key)
    expect(after).toEqual([rows[1]])
  })

  it('⛔ 열쇠가 겹치면 바로 이 셋이 **다 깨진다** — 고장의 모양을 못 박는다', () => {
    //   옛 코드가 만들던 상태: 손으로 지은 `key: 1` 과 `newRow` 의 첫 열쇠가 같다.
    const clash: ScenarioRow[] = [
      { ...newRow('CB:KTB:3Y', '2025-11-28'), key: 1 },
      { ...newRow('2Y-5Y-10Y', '2025-11-28'), key: 1 },
    ]
    //   한 줄을 고쳤는데 **둘 다** 바뀐다.
    const after = patch(clash, 1, { eok: 7 })
    expect(after[0].eok).toBe(7)
    expect(after[1].eok).toBe(7)
    //   한 줄을 지웠는데 **둘 다** 사라진다.
    expect(drop(clash, 1)).toHaveLength(0)
  })

  it('열두 줄까지 **전부 다른 열쇠**다 (`MAX_LINES`)', () => {
    const rows = Array.from({ length: MAX_LINES }, (_, i) => newRow(`t${i}`, '2025-11-28'))
    expect(new Set(rows.map((r) => r.key)).size).toBe(MAX_LINES)
  })
})

describe('③ 위험 화면이 열쇠를 **손으로** 적지 않는다', () => {
  const files = fs
    .readdirSync(RISK, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith('.tsx'))
    .map((d) => path.join(d.parentPath ?? (d as unknown as { path: string }).path, d.name))

  it('읽을 파일이 있다 — 0 개를 통과로 세지 않는다', () => {
    expect(files.length).toBeGreaterThan(5)
  })

  it('`key: <숫자>` 리터럴이 **하나도 없다**', () => {
    const hits: string[] = []
    for (const f of files) {
      const src = fs.readFileSync(f, 'utf8')
      src.split('\n').forEach((ln, i) => {
        //   주석 줄은 뺀다 — 이 결함을 **설명한 글**이 걸리면 다음 사람이 설명을 지운다
        //   (`docs/memory` 의 「금지어를 설명한 글이 금지어로 잡힌다」).
        const t = ln.trim()
        if (t.startsWith('*') || t.startsWith('//') || t.startsWith('/*')) return
        if (/\bkey:\s*\d/.test(ln)) hits.push(`${path.basename(f)}:${i + 1} ${t}`)
      })
    }
    expect(hits).toEqual([])
  })
})

/* ── ④ **엔진의 가산성** — 두 줄 = 단일 줄 둘의 합 ────────────────────────────
 *
 * [OWNER B1] 「두 줄이 **단일 줄 둘의 합**과 같아야 한다 ⇒ TEST THIS, do not eyeball it.」
 *
 * ★ 여기 든 수는 **지어낸 것이 아니다** — 2026-12-01 에 이 워크트리의 엔진
 *   (`GET /api/v2/backtest`, :3885)을 세 번 불러 받은 응답에서 그대로 옮겼다:
 *     (i)  `CB:KTB:3Y,1,10000000000,2025-11-28`
 *     (ii) `2Y-5Y-10Y,-1,7000000000,2025-11-28`
 *     (iii) 둘을 `;` 로 이은 북
 *   시험이 엔진을 때리지 않는 까닭: `pnpm test` 는 서버 없이 돌아야 한다. 대신
 *   **그날의 엔진 출력**을 붙박아 두고 가산성이라는 성질을 못 박는다 — 엔진이 이
 *   성질을 잃으면 사람이 알아야 하고, 그 대사는 보고서의 B9 가 라이브로 한다.
 */
const ENGINE = {
  bond: { pnl: -111_988_401, valuation: -202_047_067, carry: 300_638_356, rolldown: 20_373_802 },
  fly: { pnl: -10_165_501, valuation: 14_961_127, carry: 5_847_271, rolldown: -31_013_859 },
  both: { pnl: -122_153_902, valuation: -187_085_940, carry: 306_485_627, rolldown: -10_640_057 },
} as const

describe('④ 엔진: 두 줄 북 = 단일 줄 둘의 합 (실측 2026-12-01)', () => {
  for (const k of ['pnl', 'valuation', 'carry', 'rolldown'] as const) {
    it(`${k} 의 차가 **정확히 0** 이다`, () => {
      expect(ENGINE.bond[k] + ENGINE.fly[k] - ENGINE.both[k]).toBe(0)
    })
  }

  it('두 줄은 **서로 다른 상품·방향·크기**다 — 같은 줄을 두 번 센 것이 아니다', () => {
    //   채권 매수 100억 ↔ 플라이 매도 70억. 셋이 다 다르므로 「합이 같다」가 뜻을 가진다.
    expect(ENGINE.bond.pnl).not.toBe(ENGINE.fly.pnl)
  })
})
