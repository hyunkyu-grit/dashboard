import { describe, expect, it } from 'vitest'
import { directionCss, lines, sources } from './_source'

/**
 * 좋/나쁨 색은 «변화분»에만 — 캐논 「방향색은 «변화분»에만」 절이 본문이다.
 *
 * `--sr-good`/`--sr-bad` 는 **「우리에게 좋은가」** 하나만 뜻한다
 * ([OWNER 2026-11-02] 「좋은 건 초록색, 나쁜 건 빨간색」). 보유 DV01 · 캐리 · 롤다운 ·
 * 포지션의 부호는 **「수취냐 지급이냐」**이고 z-점수의 부호는 **「싸냐 비싸냐」**다.
 * 같은 색을 쓰면 지급 다리의 음수가 「좋은 일」로 읽힌다 — desk 첫 판이 정확히 그랬다.
 *
 * 이 가드가 잴 수 있는 것과 없는 것:
 *   잰다 — 색 클래스/변수가 **어떤 이름의 값**에 걸렸는가(이름으로 판정).
 *   못 잰다 — 그 이름이 거짓말을 하는 경우. 거기까지는 사람이 본다.
 *   ⚠ **못 잰다 — `good` 이 맞게 적혔는가.** 가격 칸에 `good` 을 안 적으면 기본값
 *     `'down'` 이 먹어 거꾸로 칠해지는데, 이름만 봐서는 그게 가격인지 금리인지 모른다.
 *     그래서 이 한 자리는 사람 눈이 본다(아래 「두 축」 시험이 규약 자체는 지킨다).
 */

/** 변화분이 «아닌» 양. 이 낱말이 든 식에 좋/나쁨 색이 걸리면 결함이다. */
const NOT_DIRECTION = [
  'carry', 'carryroll', 'roll', 'rolldown', 'dv01', 'krd', 'pvbp',
  'notional', 'qty', 'position', 'pos', 'z', 'zscore', 'score', 'total',
  'level', 'yield', 'px', 'price', 'mp',
]

/** 변화분인 양. 이름이 이쪽이면 통과. */
const IS_DIRECTION = ['chg', 'change', 'delta', 'diff', 'd1', 'net', 'bp', 'ret', 'move']

const DIR_APPLY = /(toneClass|tintClass|directionGlyph|unsignedDelta)\(\s*([A-Za-z0-9_.?[\]]+)/g
const DIR_LITERAL = /['"`]sr-(good|bad)(-tint)?['"`]/

/** 색 클래스 **이름을 짓는** 단 한 곳. 여기서는 리터럴이 정의이지 사용이 아니다.
 *  ★ 이 예외가 없으면 가드가 정본을 결함으로 센다 — 가드가 제 범위를 잘못 잡는 쪽의 오류이고,
 *  이 코퍼스에서 되풀이된 것이다. */
const DEFINITION_SITE = 'lib/format.ts'
const DELTA_CELL = 'components/DeltaCell.tsx'

/** 브랜드색 — 구조에만. 수에 쓰면 좋/나쁨으로 읽힌다. */
const BRAND = /--color-(accent|accent-wash|rail|rail-fg-muted)\b/
const NUMERIC_CTX = /\b(sr-num|sr-tnum|tabular-nums|DeltaCell)\b/

function tail(expr: string): string {
  return (expr.split(/[.[\]?]/).filter(Boolean).pop() ?? expr).toLowerCase()
}

describe('좋/나쁨 색', () => {
  const srcs = sources()

  it('색 «값»은 direction.css 에만 산다', () => {
    /* ★ 값을 가드에 베껴 적지 않는다 — desk 에서 쌍을 고쳤을 때 가드가 «옛» 값을 들고
       있어서, 새 값을 어디에 하드코딩해도 안 걸릴 뻔했다. 정본에서 읽으면 둘이 갈릴 수 없다. */
    const css = directionCss()
    const values = [...css.matchAll(/--sr-(?:good|bad):\s*(#[0-9a-fA-F]{6})/g)].map((m) =>
      (m[1] as string).toLowerCase(),
    )
    /* 라이트 둘 + 다크 둘. 관례 스위치를 없애서 여덟이 넷으로 줄었다. */
    expect(values.length, '색 값을 네 개 못 읽었다').toBe(4)
    const re = new RegExp(values.map((v) => v.slice(1)).join('|'), 'i')
    const hits: string[] = []
    for (const s of srcs) {
      if (s.rel.endsWith('theme/direction.css')) continue
      for (const { n, text } of lines(s))
        if (re.test(text)) hits.push(`${s.rel}:${n} — 색 값을 직접 적었다`)
    }
    expect(hits, hits.join('\n')).toEqual([])
  })

  it('관례 스위치는 없다 — 좋은 것은 늘 초록이다', () => {
    /* 앞 판에는 `[data-conv='us']` 로 「오르면 빨강/초록」을 골랐다. 색이 좋/나쁨에
       묶인 뒤로 그 스위치가 뜻을 잃었다. 죽은 속성이 남아 있으면 다음 사람이 그것을
       켜 보고 아무 일도 안 일어나는 데 시간을 쓴다. */
    const left = srcs.filter((s) => /data-conv/.test(s.code)).map((s) => s.rel)
    expect(left, `아직 남아 있다: ${left.join(' · ')}`).toEqual([])
  })

  it('색은 변화분에만 걸린다 — 캐리·롤·DV01·z·레벨에 걸리면 결함', () => {
    const hits: string[] = []
    for (const s of srcs) {
      if (s.rel.startsWith('theme/')) continue
      for (const { n, text } of lines(s)) {
        for (const m of text.matchAll(DIR_APPLY)) {
          const name = tail(m[2] as string)
          if (NOT_DIRECTION.includes(name) && !IS_DIRECTION.includes(name))
            hits.push(`${s.rel}:${n} — ${m[1]}(${m[2]}) : 「${name}」 은 변화분이 아니다`)
        }
        /* 리터럴로 박은 색 클래스. 변수를 안 거치므로 이름으로 판정할 수 없다 —
         * 「무엇의 색인가」를 코드가 안 말하므로 전부 결함으로 본다. */
        if (s.rel !== DEFINITION_SITE && DIR_LITERAL.test(text))
          hits.push(
            `${s.rel}:${n} — 색 클래스를 리터럴로 박았다 (무엇의 변화분인지 코드가 말하지 않는다)`,
          )
      }
    }
    expect(hits, hits.join('\n')).toEqual([])
  })

  it('색 클래스 이름을 짓는 곳은 한 곳뿐이다 (예외가 늘지 않는다)', () => {
    const where = srcs
      .filter((s) => !s.rel.startsWith('theme/') && DIR_LITERAL.test(s.code))
      .map((s) => s.rel)
    expect(where, where.join(' · ')).toEqual([DEFINITION_SITE])
  })

  it('변화 셀은 세 부품이 한 벌이다 — 틴트·색·수(부호는 C3 뒤 수에 붙는다)', () => {
    const cell = srcs.find((s) => s.rel === DELTA_CELL)
    expect(cell, `${DELTA_CELL} 이 없다`).toBeDefined()
    /* ★ `import` 줄을 걷어내고 본다. 처음엔 파일 어디든 이름이 보이면 통과시켰는데,
     * 심은 결함(`tintClass(delta)` → `''`)이 **초록으로 지나갔다** — import 줄에 이름이
     * 남아 있었기 때문이다. 「이름이 있다」와 「부른다」는 다르다. 부르는 것만 센다. */
    const body = (cell?.code ?? '')
      .split('\n')
      .filter((l) => !/^\s*import\b/.test(l))
      .join('\n')
    for (const part of ['tintClass', 'toneClass', 'unsignedDelta'])
      expect(body, `DeltaCell 이 ${part}() 를 부르지 않는다`).toContain(`${part}(`)
  })

  it('브랜드색을 수에 쓰지 않는다 — 브랜드 파랑과 나쁨 빨강을 못 가른다', () => {
    const hits: string[] = []
    for (const s of srcs) {
      if (s.rel.startsWith('theme/') || s.rel === 'app/globals.css') continue
      for (const { n, text } of lines(s))
        if (BRAND.test(text) && NUMERIC_CTX.test(text))
          hits.push(`${s.rel}:${n} — 숫자 자리에 브랜드색`)
    }
    expect(hits, hits.join('\n')).toEqual([])
  })

  it('무부호 숫자 함수가 실제로 부호를 지운다', async () => {
    const { unsignedDelta, directionGlyph, directionOf } = await import('../lib/format')
    expect(unsignedDelta(-2.4)).not.toContain('-')
    expect(unsignedDelta(-2.4)).not.toContain('−')
    expect(directionGlyph(-1)).not.toEqual(directionGlyph(1))
    expect(directionGlyph(1)).toBeTruthy()
    expect(directionGlyph(0), '0 에는 글리프가 없다').toEqual('')
    /* 「0」과 「아직 못 잰다」를 섞지 않는다 */
    expect(directionOf(null), 'null 은 flat 이 아니다').toBeNull()
    expect(directionOf(0)).toEqual('flat')
  })

  it('두 축이 서로 다른 것을 말한다 — 글리프는 수, 색은 좋/나쁨', async () => {
    /* ★ 이 레인에서 가장 깨지기 쉬운 규약이다. 「금리 내림 = 초록」을 고치다가 글리프까지
     * 같이 뒤집으면 **화살표가 거짓말을 하는데 화면은 멀쩡해 보인다.** 그래서 어긋남 자체를
     * 단언한다 — 금리 −3bp 는 «내려갔고»(↘) «좋다»(초록)가 동시에 참이어야 한다. */
    const { directionGlyph, toneOf, toneClass } = await import('../lib/format')

    expect(directionGlyph(-3), '수가 내려갔으면 ↘ 다 — 좋/나쁨과 무관').toEqual('↘')
    expect(toneOf(-3, 'down'), '금리가 내리면 강세이고 좋다').toEqual('good')
    expect(toneOf(+3, 'down'), '금리가 오르면 약세이고 나쁘다').toEqual('bad')

    /* 가격 칸은 반대다. 같은 부호가 반대 색이 되는 것이 `good` 이 존재하는 까닭이다. */
    expect(toneOf(-3, 'up'), '가격이 내리면 나쁘다').toEqual('bad')
    expect(toneOf(+3, 'up'), '가격이 오르면 좋다').toEqual('good')

    /* 같은 수인데 칸에 따라 색이 갈린다 — 이게 안 갈리면 `good` 이 안 먹고 있는 것이다. */
    expect(toneClass(-3, 'down')).not.toEqual(toneClass(-3, 'up'))

    /* 0 과 못 잰 것 */
    expect(toneOf(0, 'down'), '안 움직인 것은 좋지도 나쁘지도 않다').toEqual('flat')
    expect(toneOf(null, 'down'), 'null 은 flat 이 아니다').toBeNull()
  })
})
