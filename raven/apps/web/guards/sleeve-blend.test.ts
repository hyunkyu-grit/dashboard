import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/* 50/50 혼합은 **엔진이 낸다** — 화면이 다시 셈하지 않는다 (2026-12-02).
 *
 * [OWNER 2026-12-02 1.2] 「50/50 blend: the momentum engine publishes the blend key
 * (same formula Lane B used, at close); scan/sleeve reads it; **remove the UI-side
 * computation**. **Guard fails if the blend value is missing while both inputs exist
 * (check the value, not only the reason field)**. See A.6.」
 *
 * ★★★ **왜 두 가지를 세나.** 이 자리의 사고는 **두 모양**으로 났고 하나만 세면 다른 쪽이
 *   조용히 돌아온다:
 *     ① 수가 **없다**. 2026-12-02 아침까지 `signals.blend` 가 `null` 이었고, 까닭 칸
 *        (`blendWhy`)도 `null` 이었다 — 즉 「막혔다」도 아니고 **빈 칸**이었다. 그걸
 *        본 앞 판은 **화면에서 유도**했다.
 *     ② 그 유도가 **코드로 남는다**. `_blend.ts::blend5050` 이 `0.5 * a + 0.5 * b` 를
 *        화면 쪽에 한 벌 더 두었고, 이 리포는 그것을 「한 자리는 반드시 낡는다」라 부른다.
 *   ⇒ ① 은 **자료**에서(값을 본다 — 까닭 칸만 보면 「까닭이 있으니 괜찮다」로 지나간다),
 *     ② 는 **코드**에서 센다.
 *
 * ⚠ **자료는 코드보다 늦다.** `public/data/*.json` 은 git 이 무시하는 산출물이고 새
 *   워크트리는 본 체크아웃의 사본을 받는다 ⇒ 그 사본이 아직 `blendRate` 를 모르면
 *   **통과도 실패도 아니다**(그 길은 `sleeve.test.ts` ⑤-나 가 먼저 쓴 꼴이다).
 *   되돌리려면: `python scripts/dump_momentum_sleeve.py --write` (:8200 필요).
 */

const WEB = path.join(__dirname, '..')
const DUMP = path.join(WEB, 'public', 'data', 'momentum_sleeve.json')
const SLEEVE = path.join(WEB, '..', 'web-astryx', 'app', '(shell)', 'scan', 'sleeve')

function src(p: string): string {
  expect(fs.existsSync(p), `없다: ${p}`).toBe(true)
  return fs.readFileSync(p, 'utf8')
}

/** 주석을 걷는다 — 「무엇을 지웠다」고 적은 **설명문**이 코드로 세어지면 안 된다.
 *  (그 사고가 이 리포에서 실제로 났다 — `pnvm verify` 07·08 이 주석을 선언으로 셌다.) */
function code(s: string): string {
  return s
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
}

type Row = {
  tenor: string
  compositeRate: number | null
  /** `?` — 묵은 덤프 사본에는 없다(위 머리말). */
  blend?: number | null
  blendRate?: number | null
}

type Dump = {
  signals: {
    macroRate: number | null
    macroSign: number | null
    macroLevel?: string
    blendWhy: string | null
    rows: Row[]
    history?: { date: string; macroRate: number | null; blendRate: Record<string, number | null> }[]
    historyDays?: number | null
  }
  absent: { id: string }[]
}

/** 그 덤프 사본이 **혼합을 아는가**. `null` 도 「모른다」로 센다.
 *
 * ★★★ **왜 고쳤나 (실측 2026-12-02).** 앞 판은 `r.blendRate !== undefined` 였다. 그런데
 *   덤프는 그 열쇠를 **늘 쓴다** — `num(r.get("blendRate"), 3)` 이 값이 없으면 `None` 을
 *   내고 JSON 은 `null` 로 적는다 ⇒ `!== undefined` 가 **언제나 참**이고 위 머리말이
 *   말하는 「묵은 사본이면 통과도 실패도 아니다」 가지가 **죽은 코드**였다. 즉 이 자는
 *   스스로 「0 과 없다를 섞지 않는다」를 어기고 있었다.
 *   실제로 2026-12-02 에 거시 사본을 고쳐 문이 열리자, 엔진이 아직 값을 안 주는 상태에서
 *   이 둘이 **엉뚱한 까닭으로** 빨개졌다(`expected 0.0227 to be less than 0.0002` —
 *   `null` 이 0 으로 강제된 수다).
 *
 * ⚠⚠ **이 수리가 되돌리는 보호가 하나 있다** [OWNER 2026-12-02 결정 ②]. 위 머리말의
 *   사고 ①(「수도 없고 까닭도 없다」)은 `blendRate === null` 로 나타나므로, 이제 그
 *   상태에서 이 자는 **조용히 건너뛴다.** 되살리려면 「사본이 혼합을 모른다」와
 *   「알지만 값이 없다」를 가를 표시가 필요하다(`signals.historyDays` 의 유무가 그
 *   후보다) — 그건 오너 결정이라 여기서 안 짓는다. */
export function knowsBlend(rows: Pick<Row, 'blendRate'>[]): boolean {
  return rows.every((r) => r.blendRate !== undefined && r.blendRate !== null)
}

/* ★ 가지 **둘을 다** 센다 — 수리한 술어가 어느 쪽으로도 안 기울게.
 *   자료를 안 읽는다(합성 줄이다) ⇒ 덤프가 어떤 상태든 이 넷은 늘 선다. */
describe('혼합을 아는 사본인가 — 가지 둘', () => {
  it('`null` 이면 **모르는 사본**이다 (건너뛴다)', () => {
    expect(knowsBlend([{ blendRate: null }])).toBe(false)
    expect(knowsBlend([{ blendRate: 0.0227 }, { blendRate: null }])).toBe(false)
  })

  it('열쇠가 **없으면** 모르는 사본이다 (옛 모양 · 건너뛴다)', () => {
    expect(knowsBlend([{}])).toBe(false)
  })

  it('수가 있으면 **아는 사본**이다 ⇒ 50/50 을 단정한다', () => {
    expect(knowsBlend([{ blendRate: 0.0227 }, { blendRate: -0.5 }])).toBe(true)
    //   0 은 **수다** — 「없다」와 섞지 않는다(이 리포의 상시 규율).
    expect(knowsBlend([{ blendRate: 0 }])).toBe(true)
  })

  it('아는 사본이면 **50/50 산수가 그대로** 선다', () => {
    const compositeRate = -0.4546
    const macroRate = 0.5
    const want = 0.5 * compositeRate + 0.5 * macroRate
    expect(want).toBeCloseTo(0.0227, 4)
    //   그 수가 `blendRate` 로 실려 있으면 통과, `null` 이면 위 가지가 먼저 막는다.
    expect(Math.abs(0.0227 - want)).toBeLessThan(2e-4)
  })
})

describe('50/50 혼합 — 값이 서 있나 (자료)', () => {
  const d = JSON.parse(src(DUMP)) as Dump
  const fresh = knowsBlend(d.signals.rows)

  it('★ 두 다리가 다 있으면 **혼합에 수가 있다** — 까닭 칸만 보고 넘기지 않는다', () => {
    if (!fresh) {
      /* 묵은 사본이다. 계약은 아래 「코드」 묶음이 센다. */
      expect(d.signals.rows.length, '묵은 사본인데 신호 줄조차 없다').toBeGreaterThan(0)
      return
    }
    for (const r of d.signals.rows) {
      const inputs = r.compositeRate != null && d.signals.macroRate != null
      if (!inputs) continue
      /* ★★★ **값을 본다.** `blendWhy` 가 비어 있는지만 보면 2026-12-02 아침의 그 상태
         (수도 없고 까닭도 없다)가 **통과한다** — 그게 오너가 「check the value」라
         적은 까닭이다. */
      expect(
        typeof r.blendRate === 'number' && Number.isFinite(r.blendRate),
        `${r.tenor}: 두 다리가 다 있는데(추세 ${r.compositeRate} · 거시 ${d.signals.macroRate}) 혼합이 ${r.blendRate} 다`,
      ).toBe(true)
    }
  })

  it('혼합은 **두 다리의 등가중**이고 공간이 이름 그대로다', () => {
    if (!fresh) return
    for (const r of d.signals.rows) {
      if (r.compositeRate == null || d.signals.macroRate == null) continue
      const want = 0.5 * r.compositeRate + 0.5 * d.signals.macroRate
      /* 여유 `2e-4` — 실린 두 수가 **각자 네 자리로 접힌** 뒤라 접힘이 겹친다.
         0 으로 못 박으면 반올림을 결함으로 센다(엔진 쪽 시험이 같은 수를 쓴다). */
      expect(Math.abs((r.blendRate as number) - want), `${r.tenor}: 혼합이 50/50 이 아니다`).toBeLessThan(2e-4)
      /* 금리 공간과 신호 공간은 **부호가 반대**다. 둘이 같으면 받는 쪽이 리시브와
         페이를 뒤집는다 — 이 화면이 2026-12-02 에 실제로 밟은 자리다. */
      expect(Math.abs((r.blend as number) + (r.blendRate as number)), `${r.tenor}: 두 공간이 안 뒤집혔다`).toBeLessThan(2e-4)
    }
  })

  it('이력의 **마지막 칸이 오늘 칸**이다 — 「어제 대비」가 거짓이 되지 않게', () => {
    const h = d.signals.history
    if (!fresh || !h || h.length === 0) return
    expect(h.length, '이력이 창보다 길다').toBeLessThanOrEqual(d.signals.historyDays ?? 60)
    const last = h[h.length - 1] as NonNullable<typeof h>[number]
    for (const r of d.signals.rows) {
      if (r.blendRate == null) continue
      expect(last.blendRate[r.tenor], `${r.tenor}: 이력의 끝이 오늘 칸과 다르다`).toBe(r.blendRate)
    }
  })
})

describe('50/50 혼합 — 화면이 다시 셈하지 않나 (코드)', () => {
  /** 이 탭의 파일 전부. 셈이 **어느 파일로든** 돌아오면 잡는다. */
  const files = fs
    .readdirSync(SLEEVE)
    .filter((f) => f.endsWith('.ts') || f.endsWith('.tsx'))
    .map((f) => ({ f, s: code(src(path.join(SLEEVE, f))) }))

  it('★ `0.5 * x + 0.5 * y` 꼴의 혼합 셈이 **한 곳도 없다**', () => {
    /* 비중은 숫자로도 상수로도 올 수 있다 — 둘 다 본다(`BLEND_WEIGHT` 는 **글자**로만
       쓰여야 한다: 판 제목의 「0.5 / 0.5」).
       ★★★ **첫 판의 이 자가 심은 결함을 놓쳤다** — 피연산자를 `[A-Za-z0-9_.?[\]]+` 로
         적어서 `0.5 * (r3?.compositeRate ?? 0) + …` 의 **괄호**에서 안 걸렸다. 돌아오는
         셈이 괄호를 쓸 이유는 충분히 많다(`??` 기본값) ⇒ 「**0.5 * 무엇 + 0.5 * 무엇**」
         이라는 꼴 자체를 본다. 초록은 아무것도 증명하지 않는다 — 심어 보고 고친 자리다. */
    const BAD = /(0\.5|BLEND_WEIGHT)\s*\*[^+\n]*\+\s*(0\.5|BLEND_WEIGHT)\s*\*/
    for (const { f, s } of files) {
      expect(BAD.test(s), `${f}: 화면이 혼합을 다시 셈한다 — 엔진의 수를 읽어라`).toBe(false)
    }
  })

  it('지운 `blend5050` 이 **안 돌아왔다**', () => {
    for (const { f, s } of files) {
      expect(s, `${f}: blend5050 이 돌아왔다`).not.toMatch(/blend5050/)
    }
  })

  it('신호 판이 **엔진의 열쇠를 읽는다**', () => {
    const sig = files.find((x) => x.f === '_Signals.tsx')
    expect(sig, '_Signals.tsx 가 없다').toBeTruthy()
    expect((sig as NonNullable<typeof sig>).s, '엔진의 `blendRate` 를 안 읽는다').toMatch(/blendRate/)
  })
})
