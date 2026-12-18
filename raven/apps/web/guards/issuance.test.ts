import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/* 발행 통계 — **구분마다 실리는 열이 다르다**는 사실을 지킨다 (2026-11-10).
 *
 * [OWNER 2026-11-10] 「국고채 발행 통계도 캘린더로 가야하고」.
 *
 * ★ 이 표의 함정은 **한 표처럼 생겼는데 한 표가 아니라는 것**이다. 경쟁입찰만 응찰
 *   강도가 있고 비경쟁은 금액·기관수만 온다. 섞어 세우고 빈 칸을 0 으로 채우면
 *   **「응찰률 0배」** 같은 거짓이 생긴다 — 0 과 못 잼을 섞지 않는다는 그 규율이다.
 */

const WEB = path.join(__dirname, '..')
const PAGE = path.join(WEB, 'app', '(shell)', 'cal', 'issuance', 'page.tsx')
const DUMP = path.join(WEB, 'public', 'data', 'issuance.json')

type Row = {
  date: string
  name: string
  bidToCover: number | null
  stopYield: number | null
  partial: number | null
}
type Dump = {
  unit: string
  year: string
  recent: Row[]
  byTenor: { tenor: string; amount: number | null; times: number }[]
  byKind: { kind: string; times: number; amount: number | null }[]
  absent: { id: string }[]
}

function dump(): Dump {
  expect(fs.existsSync(DUMP), `덤프 없음 — python scripts/dump_issuance.py --write`).toBe(true)
  return JSON.parse(fs.readFileSync(DUMP, 'utf8')) as Dump
}

describe('발행 통계 — 섞으면 거짓이 되는 자리', () => {
  it('① 응찰 강도 표는 **경쟁입찰만** — 빈 칸을 0 으로 안 메웠다', () => {
    const d = dump()
    expect(d.recent.length, '최근 입찰이 없다').toBeGreaterThan(0)
    /* 경쟁입찰이면 응찰률·낙찰금리가 **있어야** 한다. 비경쟁이 섞여 들어오면
       그 줄들이 `null` 로 서고 여기서 걸린다. */
    const blind = d.recent.filter((r) => r.bidToCover == null || r.stopYield == null)
    expect(blind.map((r) => `${r.date} ${r.name}`), '응찰 강도가 없는 줄이 섞였다').toEqual([])
  })

  it('② 응찰률은 **%** 로 둔다 — 배수로 바꾸면 v2 와 갈린다', () => {
    const d = dump()
    const vals = d.recent.map((r) => r.bidToCover).filter((x): x is number => x != null)
    expect(vals.length).toBeGreaterThan(0)
    /* 원천이 303.0 (= 3.03배) 꼴로 준다. 중앙값이 10 보다 작으면 누가 배수로 바꾼 것이다. */
    const sorted = [...vals].sort((a, b) => a - b)
    const mid = sorted[Math.floor(sorted.length / 2)] as number
    expect(mid, '응찰률이 배수로 바뀌었다 — 원천은 %다').toBeGreaterThan(10)
  })

  it('③ 공급은 **경쟁 + 비경쟁Ⅱ·Ⅲ** 다 — 매입·교환·일반인을 안 센다', () => {
    const d = dump()
    const supply = d.byTenor.reduce((a, t) => a + (t.amount ?? 0), 0)
    const comp = d.byKind.find((k) => k.kind === '경쟁')?.amount ?? 0
    const non2 = d.byKind.find((k) => k.kind === '비경쟁Ⅱ')?.amount ?? 0
    const non3 = d.byKind.find((k) => k.kind === '비경쟁Ⅲ(스트립)')?.amount ?? 0
    expect(supply, '만기물 합이 세 구분의 합과 다르다').toBeCloseTo(comp + non2 + non3, 0)
    /* 매입은 **빼는** 것이고 교환은 상쇄라 공급에 안 들어간다 — 들어가면 위가 깨진다. */
  })

  it('④ **무엇이 비는지**를 덤프가 이름으로 적는다', () => {
    const d = dump()
    const ids = d.absent.map((a) => a.id)
    expect(ids, '비경쟁의 빈 응찰 강도를 안 적었다').toContain('issuance.noncomp.strength')
    expect(ids, '교환의 빈 만기물을 안 적었다').toContain('issuance.exchange.tenor')
  })

  it('⑤ 화면이 **색을 안 입힌다** — 셌다가 좋은지는 포지션을 알아야 한다', () => {
    /* 응찰률·부분낙찰률은 「우리에게 좋은가」가 아니다. `DeltaCell`·`toneClass` 로
       칠하면 화면이 없는 판단을 지어낸다(캐논: `good='none'` 자리). */
    const body = fs
      .readFileSync(PAGE, 'utf8')
      .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
    expect(body, '발행 통계에 좋/나쁨 색을 입혔다').not.toMatch(/toneClass|<DeltaCell|tintClass/)
  })
})
