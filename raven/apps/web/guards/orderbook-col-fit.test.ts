import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ROOT, stripComments } from './_source'

/* ORDERBOOK 격자 — **열이 제 글자를 담나.**
 *
 * ★★★ 2026-12-02 (레인 F). `BM`/`Prev` 배지가 종목 코드 옆에서 **5~29px 잘려** 있었고
 *   (`_Grid.tsx` 의 칸이 `overflow:hidden` 이라 조용했다) 딜러 이름도 같이 잘렸다.
 *   말줄임은 이 리포에서 **금지**다(`CLAUDE.md`).
 *
 * ── 뿌리는 폭이 아니라 **배분**이었다 ───────────────────────────────────────
 * 띄워 놓고 열마다 글자 상자(ink)를 쟀더니(1920×911) **아홉 열이 들어갔다**:
 *   `ob-consensus` need 473.5 + 틈 48 = 521.5 ≤ bodyW 528 · `ob-cheap` 573 ≤ 658.
 * 모자란 셋이 53.5 를 못 받고 여유 다섯에 60 이 놀고 있었다 ⇒ 걷어서 줬다.
 *
 * ── 이 자가 지키는 것 ───────────────────────────────────────────────────────
 * ① 열마다 **폭 ≥ 실측 need** (아래 `INK` 는 그날의 실측이다 — 눈이 아니라 수다)
 * ② 트랙 합이 **몸통 예산**을 안 넘는다(넘으면 가로 내부 스크롤이 생긴다)
 * ③ 수를 **한 자리**(`CW`)에 모아 둔 것이 흩어지지 않았다
 *
 * ⚠ `INK` 는 **그날의 측정**이지 영원한 진실이 아니다. 서체·이름표·자료가 바뀌면
 *   `probe` 를 다시 돌려 이 표를 **갈아 끼운다** — 그때 이 시험이 빨개지는 것이 목적이다
 *   (「조용히 다시 잘리는 일」을 막는다).
 * ⚠ 자료의 최악은 **오늘 그려진 줄**이 아니다 — `딜러` 는 덤프에서 가장 긴 한글 이름
 *   (`코리아에셋증권/채권금융본부` ≈ 142px)으로 잡았다. 보이는 것만 재면 스크롤 뒤에서 또 잘린다.
 *
 * ★ **심은 결함 5/5 에 빨개진다** — `python tools/prove_orderbook_col_fit.py`.
 */

const OB = path.join(ROOT, '..', 'web-astryx', 'app', '(shell)', 'orderbook')

function src(file: string): string {
  return stripComments(fs.readFileSync(path.join(OB, file), 'utf8'))
}

/** `const CW = { key: 123, ... }` 를 읽는다. */
function widths(file: string): Record<string, number> {
  const s = src(file)
  const m = /const CW = \{([\s\S]*?)\} as const/.exec(s)
  expect(m, `${file} 에 CW 묶음이 없다 — 폭을 다시 흩어 적었나?`).not.toBeNull()
  const out: Record<string, number> = {}
  for (const line of (m as RegExpExecArray)[1].split('\n')) {
    const k = /^\s*([a-z]+):\s*(\d+),/.exec(line)
    if (k) out[k[1]] = Number(k[2])
  }
  return out
}

/** 실측 need(px) — 1920×911 · 2026-12-02 · Range 로 잰 글자 상자. 올림해서 적는다. */
const INK = {
  _Col1: {
    tenor: 42, mp: 38, move: 58, cons: 43, disp: 30, dlr: 22, bid: 80,
    //   ⬜ `axe` 는 **머리**(75.3)가 넘친다 — 칸은 40.3 뿐이다. 폭 배분으로 못 닫고
    //     이름표·머리 키·판 폭 중 하나를 바꿔야 한다(오너 결정) ⇒ **칸** 기준으로 센다.
    axe: 41,
  },
  _Col2: {
    mat: 82, y: 38, vsmp: 46, vscons: 78, z: 38,
    //   자료의 최악(한글 13글자 + `/`) ≈ 142. 오늘 그려진 최악(122.7)이 아니다.
    dealer: 142,
    size: 37, age: 30,
  },
} as const

/** 몸통 폭과 틈 — 실측(`[data-panel-body].clientWidth` · `column-gap`). */
const BODY = {_Col1: {w: 528, gap: 6, cols: 9}, _Col2: {w: 658, gap: 6, cols: 9}} as const

/** `1fr` 열이 받는 폭 = 예산 − 고정 합. 그 열의 **칸** 실측 need. */
const FLEX_NEED = {_Col1: 89, _Col2: 58} as const

describe('ORDERBOOK 격자 — 열이 제 글자를 담나', () => {
  for (const file of ['_Col1', '_Col2'] as const) {
    it(`① ${file}: 열마다 폭 ≥ 실측 need`, () => {
      const w = widths(`${file}.tsx`)
      for (const [k, need] of Object.entries(INK[file])) {
        expect(w[k], `${file}.CW.${k} 가 없다`).toBeTypeOf('number')
        expect(w[k], `${file}.CW.${k} = ${w[k]} 인데 글자는 ${need}px 다 — 잘린다`)
          .toBeGreaterThanOrEqual(need)
      }
    })

    it(`② ${file}: 트랙 합 + 틈 ≤ 몸통 폭 · 남는 폭이 1fr 열의 글자를 담는다`, () => {
      const w = widths(`${file}.tsx`)
      const b = BODY[file]
      const fixed = Object.values(w).reduce((a, x) => a + x, 0)
      const gaps = b.gap * (b.cols - 1)
      const flex = b.w - gaps - fixed
      expect(fixed + gaps, `${file} 고정 합 ${fixed} + 틈 ${gaps}`).toBeLessThan(b.w)
      expect(flex, `${file} 의 1fr 열이 ${flex}px 인데 글자는 ${FLEX_NEED[file]}px 다`)
        .toBeGreaterThanOrEqual(FLEX_NEED[file])
    })

    it(`③ ${file}: 열 폭을 **CW 밖에** 날 수로 적지 않았다`, () => {
      const s = src(`${file}.tsx`)
      const bare = [...s.matchAll(/\bw:\s*(\d+)\b/g)].map((m) => m[1])
      //   ⚠ **0 이다.** 처음엔 2 로 뒀는데 그러면 심은 결함(`w: CW.tenor` → `w: 46`)이
      //     **초록으로 지나갔다** — 좁은 창의 대체값(`wide ? CW.x : 44`)은 `w:` 뒤가
      //     숫자가 아니라 **삼항식**이라 애초에 안 걸린다. 천장을 「혹시 모르니」로 두면
      //     그 여유만큼 결함이 들어온다.
      expect(bare.length, `${file} 에 CW 밖의 날 폭 ${bare.join(',')}`).toBe(0)
    })
  }
})
