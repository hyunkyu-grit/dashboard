import { describe, expect, it } from 'vitest'
import { Delta } from '../components/prim/Delta'
import { Num, numText } from '../components/prim/Num'
import { Tint } from '../components/prim/Tint'
import { Unit } from '../components/prim/Unit'
import { type Reading, resolve, type SourceReader } from '../lib/data'

/* 부품 넷 — **Unit · Num · Delta · Tint**.
 *
 * 이 넷이 있는 까닭은 「짓기 편해서」가 아니다. 각자 **틀릴 수 있던 자리를 못 틀리게**
 * 만든다 — 꼭지를 없애서 그렇게 한다:
 *
 *   Unit   8px 을 쓸 자격을 **선언**한다(`data-unit`/`data-code`). 선언이 면제의
 *          유일한 근거다 — 「라틴처럼 보인다」가 아니다.
 *   Num    소수를 **props 로 안 받는다.** 레지스트리가 정하고 `lib/data.ts` 가 싣는다.
 *          UST 10Y 가 한 화면에서 `4.12` 와 `4.1` 로 같이 찍힌 까닭이 그 꼭지였다.
 *   Delta  `good` 을 **안 받는다.** 레지스트리의 `direction` 이고, 그래서
 *          `guards/delta-good` 의 「반드시 적어라」가 **적을 수 없는 것**이 된다.
 *          그리고 **[OWNER 2026-11-05 C3]** 대로 **부호 + 칠**이다 — 화살표 글리프는
 *          금지 목록에 들어갔고, 그래서 11-02 의 두 축 설계는 끝났다.
 *   Tint   기본값이 **안 칠하기**다. 기본값이 「칠하기」였기 때문에 1,440개가 됐다.
 *
 * ★ 렌더러를 안 쓴다 — 이 리포의 vitest 는 `environment: 'node'` 다. 부품은 훅이 없는
 *   순수 함수라 **그냥 부르면** 원소가 나오고 그 `className` 이 화면에 나가는 글자다.
 */

type El = { props: Record<string, unknown>; type?: unknown } | null

const cls = (el: El) => String((el?.props?.className as string) ?? '')
const kids = (el: El) => JSON.stringify(el?.props?.children ?? null)

/** 한 원천이 값을 주는 읽개. 날짜를 주면 그 날짜가 `asof` 다. */
const says = (value: number | null, asof: string | null): SourceReader => () => ({ value, asof })
/** 어느 원천도 그 계열을 모른다. */
const silent: SourceReader = () => null

const TODAY = '2026-11-05'

function read(id: string, value: number | null, asof: string | null = TODAY): Reading {
  return resolve(id, says(value, asof), { today: TODAY })
}

describe('부품 ① Unit — 8px 의 자격을 **선언**한다', () => {
  it('`data-unit` 을 단다 — 글자 자가 보는 것이 이 꼬리표다', () => {
    const el = Unit({ children: 'bp' }) as El
    expect(el?.props['data-unit'], 'data-unit 이 없다 — 8px 면제를 못 받는다').toBe('')
    expect(el?.props['data-code'], 'code 가 아닌데 data-code 가 붙었다').toBeUndefined()
  })

  it('`role="code"` 는 `data-code` 를 단다', () => {
    const el = Unit({ children: 'KTB10', role: 'code' }) as El
    expect(el?.props['data-code']).toBe('')
    expect(el?.props['data-unit']).toBeUndefined()
  })

  it('크기를 **글자**가 정한다 — 라틴 8 · 한글 11', () => {
    /*  ★ 「선언했으니 8px」이 아니다. 선언은 면제의 **신청**이고, 승인은 글자가
        라틴일 때만 난다 — 기준선에서 한글 꼬리 **60건**이 8px 로 서 있었다
        (`조달러` · `백만명` · `달러당 현지통화`). 고칠 자리는 부품 하나였다. */
    expect(cls(Unit({ children: 'bp' }) as El)).toMatch(/\btext-micro\b/)
    expect(cls(Unit({ children: '조달러' }) as El), '한글 꼬리가 8px 다').toMatch(/\btext-legal\b/)
    //  섞인 것은 **한글 쪽**을 따른다 — 낮은 쪽에 맞추면 한글이 뭉갠다.
    expect(cls(Unit({ children: '달러/배럴' }) as El)).toMatch(/\btext-legal\b/)
    expect(cls(Unit({ children: 'bp' }) as El), '날 치수가 적혔다').not.toMatch(/\[\d+px\]/)
  })

  it('한글 꼬리는 **제 역할**을 단다 — 라틴이라고 주장하지만 않는다', () => {
    /*  꼬리표(`data-unit`)의 뜻은 「작은 글자이다」가 아니라 **「8px 면제를
        신청한다」**이다. 한글은 그 면제를 받을 수 없으므로(명세 §7) 신청도 안 한다.
        실측: 신청하던 동안 자가 `unit-not-latin` 으로 **60건**을 되돌려 보냈다.
      ⚠ 느슨해진 것이 없다는 것까지 센다 — 한글이 11px 아래면 `size-hangul` 이,
        선언 없는 8px 라틴은 `size-min` 이 잡는다(그 둘은 글자 자가 화면에서 센다).
        손으로 `data-unit` 을 적은 자리는 여전히 `unit-not-latin` 이 지킨다. */
    const ko = Unit({ children: '조달러' }) as El
    expect(ko?.props['data-unit'], '한글이 **라틴** 단위라고 주장했다').toBeUndefined()
    //  대신 **제 역할**을 단다 — 역할을 지우는 것과 역할을 나누는 것은 다르다.
    expect(ko?.props['data-unit-ko'], '한글 단위가 아무 선언도 안 했다').toBe('')
    expect(cls(ko), '신청은 안 했는데 8px 로 섰다').toMatch(/\btext-legal\b/)
    //  `role="code"` 여도 마찬가지다 — 면제의 근거는 역할이 아니라 글자다.
    const koCode = Unit({ children: '코드', role: 'code' }) as El
    expect(koCode?.props['data-code'], '한글이 라틴 코드 배지라고 주장했다').toBeUndefined()
    expect(koCode?.props['data-unit-ko'], '한글은 한글 역할로 간다').toBe('')
    //  라틴은 그대로 신청한다.
    expect((Unit({ children: 'bp' }) as El)?.props['data-unit']).toBe('')
  })

  it('빈 단위는 **빈 상자도 안 만든다** — 합치기 전 판이 알고 있던 것이다', () => {
    expect(Unit({ children: '' }) as El).toBeNull()
    expect(Unit({ unit: '' }) as El).toBeNull()
    expect(Unit({}) as El).toBeNull()
  })

  it('옛 부름꼴 `unit=` 도 그대로 선다 — 부름터 셋이 그 꼴이다', () => {
    const el = Unit({ unit: '%' }) as El
    expect(kids(el)).toContain('%')
  })

  it('**한글을 막지 않는다** — 그래야 그 결함을 심을 수 있다', () => {
    /*  ⚠ 거르는 일은 **자의 일**이다(`measure/text_guard.py` ②: `unit-not-latin`).
        부품이 막으면 결함을 심을 수 없고, 심어서 빨개지는 것을 못 보면 자가 살아
        있는지 모른다 — 「초록은 아무것도 증명하지 않는다」. */
    expect(Unit({ children: '영업일' }) as El).not.toBeNull()
  })
})

describe('부품 ② Num — 소수는 **레지스트리**가 정한다', () => {
  it('꼭지가 없다 — 소수를 `Reading` 에서 가져온다', () => {
    //  `ktb-3y` 는 `rateLevel`(3자리) · `ust-10y` 는 override 로 **2자리**다.
    expect(numText(read('ktb-3y', 2.871))).toBe('2.871')
    expect(numText(read('ust-10y', 4.1234)), 'override 2 자리를 안 따랐다').toBe('4.12')
  })

  it('없는 것과 아직 안 센 것이 **다른 글자**다', () => {
    expect(numText(resolve('ktb-3y', silent, { today: TODAY }))).toBe('-')
    expect(numText(resolve('ktb-3y', says(2.8, TODAY), { today: TODAY, pending: true }))).toBe('…')
  })

  it('원천이 **「못 쟀다」고 말하면** 값이 없는 것이다 — 0 이 아니다', () => {
    const r = read('ktb-3y', null, TODAY)
    expect(r.status).toBe('missing')
    expect(numText(r), '0 으로 그렸다').toBe('-')
  })

  it('묵은 값은 **값이 있다** — 숨기지 않고 언제 것인지 말한다', () => {
    const r = read('ktb-3y', 2.871, '2026-10-01')
    expect(r.status).toBe('stale')
    const el = Num({ r }) as El
    expect(kids(el)).toContain('2.871')
    expect(String(el?.props.title), '언제 것인지 안 적었다').toContain('2026-10-01')
    expect(el?.props['data-status']).toBe('stale')
  })

  it('수에 모노를 안 쓴다 — 모노는 **기계 식별자** 전용이다', () => {
    const c = cls(Num({ r: read('ktb-3y', 2.871) }) as El)
    expect(c, '수에 sr-mono 가 붙었다').not.toMatch(/\bsr-mono\b/)
    expect(c).toMatch(/\bsr-tnum\b/)
  })

  it('단위 꼬리를 **부품에 맡긴다** — 제 사삿본을 안 만든다', () => {
    /*  ⚠ 여기서 나오는 꼬리는 **아직 안 그려진 원소**다(`type` 이 `Unit` 이고
        `data-unit` 은 그려질 때 붙는다) — 그래서 속성을 세면 `undefined` 다.
        셀 것은 **「누구에게 맡겼나」**이고, 선언 자체는 Unit 의 시험이 센다. */
    const el = Num({ r: read('ktb-3y', 2.871) }) as El
    const tail = (el?.props.children as { type?: unknown }[])?.[1]
    expect(tail?.type, '꼬리를 Unit 에 안 맡겼다 — 사삿본을 만들었나').toBe(Unit)
    //  그리고 **그 Unit 이** 선언을 한다 — 맡김과 선언을 둘 다 센다.
    const drawn = Unit((tail as { props: Record<string, unknown> }).props as never) as El
    expect(drawn?.props['data-unit'], '맡겼는데 선언이 안 붙는다').toBe('')
  })
})

describe('부품 ③ Delta — `good` 을 **못 적는다**', () => {
  it('좋/나쁨이 레지스트리에서 나온다 — 같은 −3 이 두 계열에서 갈린다', () => {
    //  금리(`down-good`)가 3bp 내리면 **좋다**(초록). 가격(`up-good`)이 내리면 **나쁘다**.
    expect(cls(Delta({ r: read('ktb-3y', 2.871), delta: -3 }) as El)).toMatch(/\bsr-good\b/)
    expect(cls(Delta({ r: read('ktb-fut-3y', 105.2), delta: -3 }) as El)).toMatch(/\bsr-bad\b/)
  })

  it('**부호 + 칠**이다 — 화살표 글리프가 없다 [OWNER C3]', () => {
    /*  ★ 2026-11-02 의 두 축 설계(글리프=수 · 색=좋/나쁨)는 **끝났다**. C3 가
        화살표를 금지 목록에 넣었고 「부호와 칠만 남는다」 ⇒ 축이 하나다:
        **부호가 수를 말하고 칠이 좋/나쁨을 말한다.**
        ⚠ 이 시험의 기대가 **뒤집힌 자리**다 — 가드가 틀린 게 아니라 결정이 바뀌었다. */
    const el = Delta({ r: read('ktb-3y', 2.871), delta: -3 }) as El
    expect(kids(el), '금지된 화살표 글리프가 섰다').not.toMatch(/[↗↘→]/)
    expect(kids(el), '부호를 안 적었다').toContain('-3.0')
    expect(cls(el), '금리가 내렸는데 빨강이다').toMatch(/\bsr-good\b/)
    //  오르면 부호가 `+` 이고 칠이 빨강이다 — 한 축이 둘을 같이 말한다.
    const up = Delta({ r: read('ktb-3y', 2.871), delta: 3 }) as El
    expect(kids(up)).toContain('+3.0')
    expect(cls(up)).toMatch(/\bsr-bad\b/)
  })

  it('좋/나쁨이 **없는** 양에는 색을 안 입힌다 — 판단을 지어내지 않는다', () => {
    expect(cls(Delta({ r: read('sigma20', 1.4), delta: -3 }) as El), 'none 에 색이 붙었다').not.toMatch(
      /\bsr-(good|bad)\b/,
    )
    expect(
      cls(Delta({ r: read('sp-3s10s', 55.1), delta: -3 }) as El),
      'magnitude 에 색이 붙었다',
    ).not.toMatch(/\bsr-(good|bad)\b/)
  })

  it('변화 소수도 레지스트리의 것이다 — UST 는 **정수 bp** 다', () => {
    const el = Delta({ r: read('ust-10y', 4.12), delta: -3.4 }) as El
    expect(kids(el), '정수 bp 가 아니다').toContain('-3')
    expect(kids(el), 'UST 변화에 소수가 붙었다').not.toContain('3.4')
    //  국고는 한 자리다 — 같은 부품이 계열마다 다르게 센다.
    expect(kids(Delta({ r: read('ktb-3y', 2.871), delta: -3.4 }) as El)).toContain('-3.4')
  })

  it('참으로 0 이면 **`+0.0`** 이고 못 잰 것은 `-` 다 — 둘을 갈라 적는다', () => {
    expect(kids(Delta({ r: read('ktb-3y', 2.871), delta: 0 }) as El)).toContain('+0.0')
    /*  `-0.04` 는 한 자리에서 **`+0.0`** 이다 — 「반올림해서 0 이 된 값의 부호」는
        잡음이라고 이 리포가 이미 정해 뒀다(`lib/format.ts::fixed` 의 `zero` 분기).
        ★ 두 서식기가 **같은 말을 해야** 한다 — 커브 화면의 Δ 칸이 `cvChg` 에서 이
          부품으로 옮겨 가므로, 여기서 `-0.0` 을 내면 **수 대사가 그 칸에서 깨진다.**
          시험의 기대가 틀렸고 코드가 맞았다. */
    expect(kids(Delta({ r: read('ktb-3y', 2.871), delta: -0.04 }) as El)).toContain('+0.0')
  })

  it('못 잰 변화는 색 없이 `-` 다 — `+0.0` 이 아니다', () => {
    const el = Delta({ r: read('ktb-3y', 2.871), delta: null }) as El
    expect(kids(el)).toContain('-')
    expect(kids(el), '못 잰 칸을 0 으로 그렸다').not.toContain('0.0')
    expect(cls(el), '못 잰 칸에 색이 붙었다').not.toMatch(/\bsr-(good|bad)\b/)
  })
})

describe('부품 ④ Tint — 기본값이 **안 칠하기**다', () => {
  const r = read('ktb-3y', 2.871)

  it('목록형 표는 민무늬 — 꼭지를 안 주면 바탕이 없다', () => {
    expect(cls(Tint({ children: 'x', r, delta: -3 }) as El), '기본값이 칠한다').not.toMatch(/-tint\b/)
  })

  it('행렬에서만 칠한다', () => {
    expect(cls(Tint({ children: 'x', r, delta: -3, where: 'matrix' }) as El)).toMatch(/\bsr-good-tint\b/)
    expect(cls(Tint({ children: 'x', r, delta: -3, where: 'pill' }) as El)).toMatch(/\bsr-good-tint\b/)
    expect(cls(Tint({ children: 'x', r, delta: -3, where: 'list' }) as El)).not.toMatch(/-tint\b/)
  })

  it('좋/나쁨이 없으면 **켜도** 안 칠한다 — 없는 판단을 농도로 지어내지 않는다', () => {
    const none = read('sigma20', 1.4)
    expect(cls(Tint({ children: 'x', r: none, delta: -3, where: 'matrix' }) as El)).not.toMatch(/-tint\b/)
  })

  it('크기 램프는 **푼 색**을 받는다 — 없는 클래스 이름을 지어내지 않는다', () => {
    /*  ⚠ `sr-ramp-3` 같은 이름을 지어내면 그 클래스가 없어도 **아무 오류 없이
        안 칠해진다** — 이 리포에서 가장 비싼 고장 모양이다. */
    const el = Tint({ children: 'x', where: 'matrix', shade: 'rgb(1, 2, 3)' }) as El
    expect((el?.props.style as Record<string, string>)?.backgroundColor).toBe('rgb(1, 2, 3)')
    expect(cls(el), '램프인데 좋/나쁨 틴트도 같이 붙었다').not.toMatch(/-tint\b/)
  })

  it('램프 색을 줘도 **자리가 아니면** 안 칠한다', () => {
    const el = Tint({ children: 'x', where: 'list', shade: 'rgb(1, 2, 3)' }) as El
    expect((el?.props.style as Record<string, string> | undefined)?.backgroundColor).toBeUndefined()
  })
})
