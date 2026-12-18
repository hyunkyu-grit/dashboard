import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/* 모멘텀 슬리브 — **조용히 틀어질 자리 넷** (2026-11-10).
 *
 * 이 화면은 수가 작고(명목 2.40억 · 증거금 0.12억) 부호 규약이 뒤집혀 있어서,
 * 틀려도 **그럴듯해 보인다.** 그래서 네 가지를 센다.
 */

const WEB = path.join(__dirname, '..')
const PAGE = path.join(WEB, 'app', '(shell)', 'scan', 'sleeve', 'page.tsx')
const DUMP = path.join(WEB, 'public', 'data', 'momentum_sleeve.json')

function src(p: string): string {
  expect(fs.existsSync(p), `없다: ${p}`).toBe(true)
  return fs.readFileSync(p, 'utf8')
}

/** 주석을 걷는다 — 「무엇을 금지했다」고 적은 **설명문**이 코드로 세어지면 안 된다. */
function code(s: string): string {
  return s
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
}

type Dump = {
  unit: string
  legs: { tenor: string; order: number | null; trade: boolean; delta: number | null }[]
  signals: {
    lookbacks: number[]
    rows: { tenor: string; cells: { lookback: number; signal: number | null; rate: number | null }[] }[]
    themes: { theme: string; asof: string | null; asofUpstream: string | null }[]
    blend: number | null
    blendWhy: string | null
    /* `?` 다 — 옛 판 사본에는 이 칸이 없다(⑤-나 가 그걸로 새 판을 가른다). */
    macroAsOf?: string | null
    macroLevel?: string
    macroFrozen?: boolean
    macroVerdictFrom?: string
  }
  perf: {
    rows: { leg: string }[]
    window?: { start?: string; end?: string }
  }
  minTicket: number | null
  absent: { id: string; label: string; reason: string }[]
}

describe('모멘텀 슬리브 — 조용히 틀어질 자리', () => {
  it('① 화면이 **단위를 또 바꾸지 않는다** — 환산은 덤프가 한다', () => {
    /* ⛔ 원 → 억원은 `dump_momentum_sleeve.py` 가 한 번만 한다. 화면이 또 나누면
       수가 1억분의 1 이 되는데, 작은 수라 **그럴듯해 보여서** 아무도 못 알아챈다. */
    const body = code(src(PAGE))
    expect(body, '화면에 1e8 환산이 있다 — 덤프가 이미 했다').not.toMatch(/1e8|100_000_000|100000000/)
  })

  it('② 화면이 **부호를 뒤집지 않는다** — 저쪽이 두 수를 다 준다', () => {
    /* v2 계열은 −bp 라 `signal:+1` 이 리시브다. 「금리 방향」은 `rate`(= −signal)이고
       저쪽이 **둘 다** 싣는다. 화면이 제 손으로 뒤집으면 저쪽 규약이 바뀌는 날 갈린다. */
    const body = code(src(PAGE))
    /* ⚠ **괄호를 빼먹으면 못 잡는다** — 2026-11-10 에 실제로 그랬다. 첫 판은
       `/-\s*(c|r|t)\.(signal|sign)\b/` 였고 심은 결함 `-(c.signal ?? 0)` 을 **놓쳤다**
       (펄은 심겼는데 초록이었다). 뒤집기는 `-x.signal` · `-(x.signal …)` ·
       `x.signal * -1` 셋으로 쓸 수 있다 ⇒ 셋을 다 본다.
       ★ 가드가 빨개지지 **않는** 것도 결함이다 — 그걸 심어서만 알 수 있다. */
    expect(body, '화면이 신호를 직접 뒤집는다 — `rate` 를 써라').not.toMatch(
      /-\s*\(?\s*\w+\.(signal|sign)\b|\.(signal|sign)\b[^)\n]*\*\s*-\s*1/,
    )
    expect(body, '`rate` 를 안 읽는다 — 뒤집힌 수를 그리고 있나?').toMatch(/\.(rate|compositeRate)\b/)
  })

  it('③ **내려간 북을 그리지 않는다** — `/momentum/board` 가 아니라 슬리브다', () => {
    /* `/api/momentum/board` 는 2026-09-08 등록(선물·합성)이고 그 면은 09-21 에 내려갔다.
       아직 200 을 주고 오늘 날짜도 찍혀서 **죽은 줄 모른다**. */
    const body = code(src(PAGE))
    expect(body, '내려간 북(`momentumBoard`)을 쓰고 있다').not.toMatch(/momentumBoard/)
    expect(body, '슬리브 리더를 안 쓴다').toMatch(/readMomentumSleeve/)
  })

  it('④ 덤프 계약 — 격자가 채워지고 「친다」가 최소 티켓과 맞는다', () => {
    expect(fs.existsSync(DUMP), `덤프 없음 — python scripts/dump_momentum_sleeve.py --write`).toBe(
      true,
    )
    const d = JSON.parse(fs.readFileSync(DUMP, 'utf8')) as Dump

    expect(d.unit, '단위가 억원이 아니다').toBe('억원')
    expect(d.legs.length, '주문 줄이 없다').toBeGreaterThan(0)
    expect(d.signals.rows.length, '신호 줄이 없다').toBeGreaterThan(0)
    expect(d.perf.rows.length, '성과 줄이 없다').toBeGreaterThan(0)

    /* 격자에 **구멍이 없어야** 한다 — 테너마다 룩백 전부가 있어야 표가 안 어긋난다. */
    for (const r of d.signals.rows) {
      expect(
        r.cells.map((c) => c.lookback).sort((a, b) => a - b),
        `${r.tenor} 의 룩백 칸이 모자라다`,
      ).toEqual([...d.signals.lookbacks].sort((a, b) => a - b))
    }

    /* 「친다/안 친다」는 **최소 티켓**이 가른다(v2: 1억 미만은 호가 단위·수수료를 못 이김).
       그 둘이 어긋나면 화면이 「친다」라 적고 실제로는 안 치는 수를 보여 준다. */
    const min = d.minTicket
    expect(min, '최소 티켓이 없다').not.toBeNull()
    for (const l of d.legs) {
      if (l.order == null) continue
      expect(l.trade, `${l.tenor}: 주문 ${l.order} 인데 trade=${l.trade} (최소 ${min})`).toBe(
        Math.abs(l.order) >= (min as number),
      )
    }
  })

  /* ⑤ **동결 뒤의 「오늘의 혼합」과 동결일에 끝난 「표본내 성적」은 다른 것이다.**
   *
   * ★★★ 이 시험이 있는 까닭은 내가 그 둘을 한 번 섞었기 때문이다(2026-11-25).
   *   D2 를 읽고 `perf.rows` 의 `blend` 줄을 뺐는데, 그 표는 창이 **2026-09-08** 에
   *   끝나는 표본내 성적이고 그 수는 `PREREG.md` 가 등록한 수다 — 가리는 것이 오히려
   *   사전등록을 숨기는 쪽이었다 [OWNER 2026-11-25 정정 · 2026-11-20 결정].
   *   금지는 **살아 있는 신호**(`signals.blend`)에만 걸린다.
   * ⇒ 이름(`blend`)이 같다고 같은 것이 아니다. **날짜 축**이 가른다.
   */
  it('⑤-가 **덤프 스크립트가** 성적표를 안 자르고 오늘의 혼합만 막는다 (늘 돈다)', () => {
    /* ★ 왜 자료가 아니라 **코드**를 보나. `public/data/*.json` 은 git 이 무시하는
     *   산출물이라 **코드보다 늦다**(새 워크트리에선 본 체크아웃의 사본을 가져온다).
     *   그 사본으로 새 칸을 요구하면 「아직 안 돌았다」가 「틀렸다」로 보고된다 —
     *   이 리포가 64개 실패로 한 번 밟은 자리다. ⇒ 계약은 **코드에서** 센다.
     *   자료 쪽 확인은 아래 ⑤-나 가 덤프가 새 판일 때만 한다. */
    const s = code(src(path.join(WEB, 'scripts', 'dump_momentum_sleeve.py')))

    /* ⛔ **읽는 쪽 없는 칸을 되살리지 못하게** 못을 박는다 [OWNER 2026-11-25].
     *   `perf.asOf`·`perf.inSample` 은 내가 더했다가 뺐다 — 제품
     *   (`apps/web-astryx/app/(shell)/scan/sleeve/_Sleeve.tsx:59-69`)이 같은 줄을
     *   `perf.window.start ~ end` 로 **제 손으로 짓는다.** 두 자리에 두면 어느 쪽이
     *   정본인지 묻게 된다. 되살리려면 제품이 **읽는 쪽부터** 바꿔야 한다. */
    expect(s, 'perf.inSample 을 되살렸다 — 제품이 안 읽는다').not.toContain('"inSample"')
    expect(s, 'perf.asOf 를 되살렸다 — 제품이 안 읽는다').not.toContain('"asOf"')

    expect(s, 'signals.blend 를 null 로 안 둔다').toContain('"blend": None')
    expect(s, '막은 까닭을 안 싣는다').toContain('"blendWhy"')
    expect(s, '거시 내용 기준일을 안 싣는다').toContain('"macroAsOf"')
    expect(s, '판정일을 안 싣는다').toContain('"macroVerdictFrom"')
    expect(s, '저쪽 테마 날짜를 안 남긴다').toContain('"asofUpstream"')

    /* ★★★ 성적표를 **다시 자르지 못하게** 못을 박는다. 내가 한 번 잘랐고
     *   [OWNER 2026-11-25] 가 되돌렸다 — 그 표는 동결일에 끝나는 표본내 수이고
     *   `PREREG.md` 에 적힌 수다. 다음 사람이 D2 를 같은 식으로 넓게 읽는 것을 막는다. */
    expect(s, 'perf.rows 에서 blend 를 다시 걸러 내고 있다').not.toContain('legsDropped')
    expect(s, 'perf.rows 를 leg 로 거르고 있다').not.toMatch(
      /for r in perf\.get\("rows", \[\]\)\s*\n\s*if /,
    )
  })

  it('⑤-나 덤프가 새 판이면 자료도 계약을 지킨다', () => {
    const d = JSON.parse(fs.readFileSync(DUMP, 'utf8')) as Dump
    if (d.signals.macroAsOf === undefined) {
      /* 아직 옛 판 사본이다. **통과도 실패도 아니고**, 계약은 ⑤-가 가 코드에서 봤다.
       * 되돌리려면: python scripts/dump_momentum_sleeve.py --write (:8200 필요)
       * ⚠ 새 판인지 가르는 열쇠를 `perf.inSample` 에서 `signals.macroAsOf` 로 옮겼다 —
       *   그 칸을 뺐으므로(위 ⑤-가) 옛 자가 늘 「옛 판」으로 읽혔을 것이다. */
      expect(d.perf.rows.length, '옛 판인데 성과 줄조차 없다').toBeGreaterThan(0)
      return
    }

    /* 성적표 — 셋이 다 있다. 하나라도 빠지면 등록된 수를 가리는 것이다.
     * 「표본내」라는 말과 창의 끝은 **제품이 `perf.window` 로 직접** 짓는다 —
     * 그래서 여기서는 창이 동결일을 넘지 않는 것만 본다(그 창이 그 줄의 근거다). */
    expect(d.perf.rows.map((r) => r.leg), '표본내 성적의 다리가 셋이 아니다').toEqual([
      'trend',
      'macro',
      'blend',
    ])
    expect(
      (d.perf.window?.end ?? '') <= '2026-09-08',
      `표본내 창이 동결일을 넘었다: ${d.perf.window?.end}`,
    ).toBe(true)

    /* 살아 있는 혼합 — **개정 1 이 이 규칙을 갈랐다** (2026-11-30).
     *
     * ★★★ 앞 판은 「혼합은 **언제나** null」이었다. 개정
     *   (`sauron-v2/docs/AMEND_sleeve_5050_2026-11-30.md` §1(3))이 **부호·포지션·
     *   주문은 보이고 채점된 손익만 가린다**로 갈랐고, 혼합 신호는 앞쪽이다.
     * ⇒ 규칙은 이제 **「거시 입력이 그날 서 있나」** 하나다:
     *     묵었다  → 수 없고 까닭 있다(0 이면 「혼합이 0」으로 읽힌다)
     *     서 있다 → 수 있고 까닭 없다
     * ⚠ 이 자를 무조건 `toBeNull()` 로 두면 개정이 머지되는 날 **엉뚱한 까닭으로**
     *   빨개지고, 다음 사람이 덤프를 되돌려 초록을 얻는다 — 이 리포가 「금지를
     *   설명한 글이 금지어로 잡힌다」로 부르는 그 모양이다. */
    if (d.signals.macroLevel === 'stale') {
      expect(d.signals.blend, '거시가 묵었는데 혼합에 수가 실렸다').toBeNull()
      expect(d.signals.blendWhy, '막은 까닭이 없다').toBeTruthy()
      expect(d.absent.map((a) => a.id)).toContain('sleeve.signals.blend')
    } else {
      expect(d.signals.blendWhy, '거시가 서 있는데 막은 까닭이 남아 있다').toBeFalsy()
      expect(d.absent.map((a) => a.id), '거시가 서 있는데 못 그린다고 적는다').not.toContain(
        'sleeve.signals.blend',
      )
    }

    /* 거시 다리는 **내용 기준일**과 함께 온다 — 저쪽은 오늘 날짜를 찍어 보낸다. */
    expect(d.signals.macroAsOf, '거시 내용 기준일이 없다').toBeTruthy()
    expect(d.signals.macroFrozen, '동결 표시가 없다').toBe(true)
    expect(d.signals.macroVerdictFrom, '판정일이 없다').toBe('2029-07-25')
    for (const t of d.signals.themes) {
      expect(t.asof, `${t.theme}: 테마 asof 가 내용 기준일이 아니다`).toBe(d.signals.macroAsOf)
      expect(t.asofUpstream, `${t.theme}: 저쪽 날짜를 안 남겼다`).toBeTruthy()
    }
  })
})

/* ★★★ **채점된 손익은 어디에도 없다** — 개정 1 §1(3) (2026-11-30).
 *
 * 개정이 허락한 것은 **테마 부호 넷 · 포지션 · 주문 · 오늘의 혼합 신호**이고,
 * 금지한 것은 **평가창(동결 뒤)의 채점된 손익**이다. 「가린다」는 **질의도 안 한다**는
 * 뜻이다 — 셈해 두고 UI 에서만 숨기면 다음 사람이 그 칸을 찾아 켠다.
 *
 * 지키는 자가 없으면 이 금지는 **엔진 상수 하나**(`app.momentum.FREEZE`)에만 걸려
 * 있고, 그 상수를 누가 `None` 으로 바꾸는 날 **아무도 모른다.** 그래서 덤프 쪽에서
 * 한 번 더 센다.
 */
describe('슬리브 — 채점된 손익이 덤프에 없다 [개정 1 §1(3)]', () => {
  const d = JSON.parse(src(DUMP)) as {
    perf?: { window?: { start?: string; end?: string } }
    ledger?: Record<string, unknown>
  }

  /** 동결일 — 표본내 창의 끝. 엔진의 `app.momentum.FREEZE` 와 같은 수다. */
  const FREEZE = '2026-09-08'

  it('표본내 창의 끝이 동결일을 넘지 않는다', () => {
    /* 입력이 매일 새로 차므로(개정 §1(1)) **창의 끝을 자료가 정하면** 표본내 표가
     * 조용히 채점 창으로 번진다. 엔진은 상수로 닫아 뒀고, 이 자가 그것을 센다.
     * 실측 근거: 끝을 09-08 → 09-15 로 한 주 늘리면 50/50 샤프가 1.000 → 1.168 로
     * **17% 좋아진다**(등록서 §0.1). 그 수가 화면에 서면 화면이 등록서와 다른 말을 한다. */
    expect(d.perf?.window?.end, '표본내 창의 끝이 없다').toBeTruthy()
    expect(
      (d.perf?.window?.end ?? '') <= FREEZE,
      `표본내 창이 동결일을 넘었다: ${d.perf?.window?.end} > ${FREEZE}`,
    ).toBe(true)
  })

  it('원장은 **셈과 날짜**만 싣는다 — 손익 칸이 없다', () => {
    /* 원장이 들고 올 수 있는 것은 줄 수·마지막 날짜·채점된 줄 수다. 거기에 누적
     * 손익이나 샤프가 붙으면 그것이 곧 **채점 창의 성적**이다(원장은 동결 뒤를 담는다). */
    const led = d.ledger ?? {}
    const allowed = new Set(['rows', 'last', 'lastRun', 'scoredRows', 'why'])
    const extra = Object.keys(led).filter((k) => !allowed.has(k))
    expect(extra, `원장에 허락 안 된 칸이 붙었다: ${extra.join(', ')}`).toEqual([])
  })

  it('덤프 전체에 «채점된» 손익 낱말이 없다', () => {
    /* 이름으로 센다 — 새 칸이 붙는 길은 이름을 통해 온다. `perf` 안쪽은 **표본내**라
     * 허락된 자리이므로 빼고 본다(이름이 같다고 같은 것이 아니다 — 날짜 축이 가른다).
     * ⚠ 이 자는 **낱말**을 센다. 수를 가린 채 이름만 바꿔 넣으면 못 잡는다 — 그래서
     *   위 두 자(창의 끝 · 원장의 칸)와 **셋이 한 벌**이다. */
    const raw = JSON.parse(src(DUMP)) as Record<string, unknown>
    delete raw.perf
    const s = JSON.stringify(raw)
    for (const w of ['sharpe', 'calmar', 'maxDrawdown', 'annPnl', 'cumPnl', 'ulcer', 'martin']) {
      expect(s.includes(`"${w}"`), `덤프에 ${w} 가 있다 — perf 밖의 손익은 채점 창이다`).toBe(
        false,
      )
    }
  })
})
