import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  HOLD_COLUMNS,
  LEND_COLUMNS,
  MONITOR_COLUMNS,
  maxTableW,
  srcColumns,
} from '../../web-astryx/app/(shell)/flow/_columns'

/* **FLOW 두 화면은 한 쌍이다** — `flow/recap`(수급)과 `flow/holdings`(보유 · 대차).
 *
 * [SUMMARY.md 2026-11-24] 「FLOW.dc.html and FLOW_Holdings.dc.html are **near-identical
 * skeletons**」 · [OWNER 아침 브리프] 「같은 종류의 요소는 모든 화면에서 **같은 부품과 같은
 * 스타일**을 쓴다」.
 *
 * ── 이 자가 왜 생겼나 (실측 2026-12-01 · `ebb9fbe7` 이 남긴 1920×911 스샷 둘) ──────
 * 두 화면은 **같은 날 같은 커밋**에서 틀을 받았는데 그 안에서 넷이 갈렸다:
 *   · 고르개 — 수급 `ToggleButtonGroup`(알약) ↔ 보유 `SegmentedControl`(회색 통) **셋**
 *   · 왼쪽 레일 폭 — **914 ↔ 658**(각자 제 표에서 `denseWidth + RAIL_PAD` 를 냈다)
 *   · 왼쪽 판 키 — 수급은 줄 수로 못박혀 **화면 절반에서 끝났고** 보유는 거의 다 찼다
 *   · 줄 키 — **30 ↔ 49**(보유의 변화 칸이 한 칸 두 줄이었다)
 * 넷 다 **사람이 두 사진을 나란히 놓아야** 보이는 것이고, 값 관문도 스크롤 자도 못 봤다.
 * ⇒ 이 자는 「보기 좋은가」가 아니라 **「두 화면이 같은 것을 쓰나」**를 묻는다.
 *
 * ★★★ **심은 결함으로 먼저 빨개지는 것을 봤다** — 머리 `05b5e8fd` 의 소스 그대로 돌리면
 *   아래 넷이 **전부 실패한다**(고르개 · 레일 폭 · 판 키 · 줄 키). 초록은 아무것도
 *   증명하지 않으므로, 이 자가 처음 빨갰던 자리를 여기 적어 둔다.
 */

const FLOW = path.resolve(import.meta.dirname, '../../web-astryx/app/(shell)/flow')
const RECAP = fs.readFileSync(path.join(FLOW, 'recap/FlowBoard.tsx'), 'utf8')
const HOLD = fs.readFileSync(path.join(FLOW, 'holdings/_Holdings.tsx'), 'utf8')
const FIT = fs.readFileSync(path.join(FLOW, '_fit.tsx'), 'utf8')

/** 주석을 걷은 코드 — **글이 아니라 코드의 모양**을 본다.
 *  (`guards/flow-axis.test.ts` 가 같은 손을 쓴다: 주석에 적힌 낱말이 검사를 통과시키면
 *   그 검사는 글을 읽은 것이지 코드를 읽은 것이 아니다.) */
function code(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ')
}

const BOARDS: readonly [string, string][] = [
  ['flow/recap (수급)', code(RECAP)],
  ['flow/holdings (보유 · 대차)', code(HOLD)],
]

describe('FLOW 한 쌍 — 고르개는 **한 부품**이다', () => {
  it.each(BOARDS)('%s 는 `ToggleButtonGroup` 을 쓴다', (_name, src) => {
    expect(src).toContain('ToggleButtonGroup')
  })

  it.each(BOARDS)('%s 에 `SegmentedControl` 이 **없다**', (_name, src) => {
    //   둘 중 하나만 쓰면 탭을 오갈 때 고르개의 키와 생김새가 바뀐다. 승인 목업은
    //   두 화면 다 **알약 칩**이다(SUMMARY.md 두 절의 ①).
    expect(src).not.toContain('SegmentedControl')
  })

  it('고르개의 크기가 **두 화면에서 같다** (`size="sm"`)', () => {
    for (const [, src] of BOARDS) {
      const groups = src.match(/<ToggleButtonGroup/g) ?? []
      const small = src.match(/size="sm"/g) ?? []
      expect(groups.length).toBeGreaterThan(0)
      //   고르개마다 크기를 적는다 — 하나라도 빠지면 그 띠만 `md` 로 서서 줄이 어긋난다.
      expect(small.length).toBeGreaterThanOrEqual(groups.length)
    }
  })
})

describe('FLOW 한 쌍 — 격자가 **같다**', () => {
  it('두 화면의 왼쪽 열이 **같은 상수 폭**(`RAIL_W`)으로 선다', () => {
    for (const [, src] of BOARDS) {
      expect(src).toMatch(/w:\s*RAIL_W/)
    }
  })

  it('어느 화면도 **제 레일 폭을 따로 셈하지 않는다**', () => {
    //   앞 판이 바로 이렇게 갈렸다 — 각자 `denseWidth(...) + RAIL_PAD`.
    for (const [, src] of BOARDS) {
      expect(src).not.toMatch(/RAIL_PAD/)
      expect(src).not.toMatch(/const\s+railW\s*=/)
    }
  })

  it('왼쪽 판이 두 화면 다 **바닥까지** 선다 (`StackItem size="fill"`)', () => {
    for (const [, src] of BOARDS) {
      //   표가 든 칸 바로 앞이 `size="fill"` 이어야 한다. `size="static"` + 못박은 키면
      //   줄이 적은 날 판이 화면 중간에서 끝난다(수급이 그랬다).
      const at = src.indexOf('<DenseTable')
      expect(at).toBeGreaterThan(0)
      const before = src.slice(0, at)
      const lastItem = before.lastIndexOf('<StackItem')
      expect(before.slice(lastItem)).toContain('size="fill"')
      //   그 사이에 **못박은 키**가 없어야 한다(`height={420}` 같은 수).
      expect(before.slice(lastItem)).not.toMatch(/height=\{\d+\}/)
    }
  })

  it('점 플롯 판의 키는 두 화면 다 **같은 식**(`dotPanelH`)에서 나온다', () => {
    for (const [, src] of BOARDS) {
      expect(src).toMatch(/height=\{dotPanelH\(/)
    }
    //   식 자체: 줄이 적으면 줄고(점이 안 뜬다) 많으면 천장에서 멈춘다(이름표를 안 잃는다).
    expect(FIT).toMatch(/export function dotPanelH/)
  })

  it('줄 키가 **한 가지**다 — 보유·대차의 `HOLD_ROW_H` 가 없다', () => {
    //   변화 칸을 두 열로 가르기 전에는 보유 줄이 49 였고 수급은 30 이었다.
    expect(code(HOLD)).not.toContain('HOLD_ROW_H')
    expect(code(HOLD)).toMatch(/rowH\s*=\s*ROW_H/)
  })
})

describe('FLOW 한 쌍 — 레일이 **모든 표를 덮는다**', () => {
  //   `RAIL_W` 를 소스에서 읽는다 — 상수를 들이려면 `_fit.tsx` 가 React 훅을 끌고 온다.
  const railW = Number(/export const RAIL_W = (\d+)/.exec(FIT)?.[1])

  it('`RAIL_W` 를 읽을 수 있다', () => {
    expect(Number.isFinite(railW)).toBe(true)
  })

  /*  ★★★ **이것이 「가로 스크롤 금지」를 코드로 만든 자리다.** 폭을 상수로 못박은 순간
      「표가 그보다 넓어지면 구른다」가 사람의 주의에 걸리게 되는데, 사람은 열을 한 줄
      고칠 때 그 생각을 안 한다 ⇒ 자가 대신 센다.
      ⚠ 이름 열은 **천장**으로 잡는다(`maxTableW`) — 오늘 이름이 짧다고 통과하는 자는
        내일 종목이 늘면 빨개진다. 「정의역이 열 폭을 정한다」(`OWNER_RULES` §1). */
  const TABLES: readonly [string, number][] = [
    ['수급 Investor Monitor', maxTableW(MONITOR_COLUMNS)],
    ['보유 — 보유자', maxTableW(HOLD_COLUMNS)],
    ['보유 — 대차', maxTableW(LEND_COLUMNS)],
    ['보유 — 잔고', maxTableW(srcColumns('hold', '외국인'))],
    ['보유 — 순매수', maxTableW(srcColumns('net', '외국인'))],
  ]

  it.each(TABLES)('%s 가 레일 안에 든다 (표 %i px)', (_name, w) => {
    expect(w).toBeLessThanOrEqual(railW)
  })

  it('레일이 **헛되이 넓지도 않다** — 가장 넓은 표 + 여유 96px 안', () => {
    //   셈한 폭과 그려진 폭이 10px 어긋난 실측(2026-11-30)이 있어 여유는 필요하다.
    //   필요 없이 더 넓히면 오른쪽 그림이 그만큼 줄어든다 ⇒ 천장을 둔다.
    const widest = Math.max(...TABLES.map(([, w]) => w))
    expect(railW - widest).toBeLessThanOrEqual(96)
  })
})
