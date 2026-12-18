/* ── 부품 ① 단위 ──────────────────────────────────────────────────────────────
 *
 * 수 뒤에 붙는 **단위 꼬리**(`%` · `bp` · `원` · `억`)와 **코드 배지**(`KTB10` ·
 * `Ctrl K`). 이 부품이 있는 까닭은 하나다: **8px 을 쓸 자격을 선언하는 자리**.
 *
 * [OWNER 2026-11-05 명세 §7] 램프는 `20/15/14/12/11/8` 여섯이고 **11px 이 하한**인데
 * **8px 은 「선언된 라틴 단위·코드 배지」 전용**이다. 자(`measure/text_guard.py` ②)는
 * `data-unit`/`data-code` **선언만** 면제의 근거로 본다 — 「라틴처럼 보인다」가 아니다.
 *
 *   · 선언이 없는 8px 라틴  → `size-min` 빨강. (실측: 셸의 `kbd`「Ctrl K」 1건)
 *   · 선언이 있는데 **한글** → `unit-not-latin` 빨강. 면제는 글자가 아니라 **역할에**
 *     준다 — 「bp」는 8 이어도 되지만 「영업일」은 안 된다.
 *
 * ★★★ **크기는 역할이 아니라 「글자」가 정한다.** 8px 은 라틴에만 주고 **한글 꼬리는
 *   11px**(`--text-legal`)로 올린다. 기준선 실측에서 `unit-not-latin` **60건**이 전부
 *   한글 꼬리였다(`조달러` · `백만명` · `달러당 현지통화` · `달러/배럴` …) — 전부
 *   `span.text-micro[data-unit]` 한 모양이라 **고칠 자리가 60곳이 아니라 여기 하나**였다.
 *   ⇒ 「선언했으니 8px」이 아니다. **선언은 면제의 «신청»이고 승인이 아니다** — 승인은
 *     글자가 라틴일 때만 난다.
 *
 * ⚠ **그래도 이 부품은 한글을 막지 않는다.** 막으면 그 결함을 **심을 수 없고**, 심어서
 *   빨개지는 것을 못 보면 자가 살아 있는지 모른다(「초록은 아무것도 증명하지 않는다」).
 *   거르는 일은 **자의 일**(`text_guard` ②: `unit-not-latin`)이고, 이 부품의 일은
 *   **선언과 크기**다.
 */
import type { ReactNode } from 'react'

/** 한글 한 글자라도 있나 — 자모·호환자모·완성형. `measure/text_guard.py` 와 같은 범위다. */
const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힯]/

export type UnitRole = 'unit' | 'code'

/*  ── 선언 셋 ──────────────────────────────────────────────────────────────
    `data-unit`    라틴 단위 꼬리 — **8px** 면제를 신청한다 (`bp` · `%` · `x`)
    `data-code`    라틴 코드 배지 — **8px** (`KTB10` · `Ctrl K`)
    `data-unit-ko` **한글 단위 꼬리 — 11px** 면제를 신청한다 (`조달러` · `백만명`)

    ★★★ 셋 다 **선언**이고 셋 다 **면제**다. 다른 것은 **면제의 바닥**뿐이다.
      [OWNER 2026-11-05] 「글자는 그대로 두고, **라틴 단위라고 주장하는 것만** 그만둔다.」
    ⚠ 그래서 `data-unit`(라틴) 안의 한글은 **여전히 실패**한다(`unit-not-latin`) —
      한글 단위는 제 역할이 따로 있으므로 남의 역할을 빌릴 까닭이 없다.
    ⚠ 내 첫 판은 한글 꼬리에서 **꼬리표를 떼었다**. 그러면 자에게 그 글자는 「그냥 작은
      글자」가 되고 **역할이 사라진다** — 「이건 단위다, 다만 한글 단위다」를 아무도
      모르게 된다. 역할을 지우는 것과 역할을 나누는 것은 다르다. */

export function Unit({
  children,
  unit,
  role = 'unit',
  className = '',
}: {
  children?: ReactNode
  /** 옛 부름꼴 — `<Unit unit={row.unit} />`. 꼬리 글자를 자식으로 받는 것과 같다. */
  unit?: string
  /** `unit` 은 수 뒤의 꼬리, `code` 는 코드·열쇠 배지. 자는 둘을 같이 면제한다. */
  role?: UnitRole
  className?: string
}) {
  /*  빈 단위는 **빈 상자도 안 만든다.** 합치기 전 `DeltaCell::Unit` 이 그걸 알고 있었고
      (단위가 없는 행이 있다), 그쪽은 `home/now/HomeTable.tsx` 의 사삿본에서 가져온
      것이었다 — 두 벌이 갈릴 때 **더 많이 아는 쪽**이 정본이 된다. */
  const body = children ?? unit
  if (body === null || body === undefined || body === '') return null
  /*  한글이 한 글자라도 섞이면 **11px**. 「달러/배럴」처럼 섞인 것도 한글 쪽을 따른다 —
      한 상자의 글자는 한 크기로 서므로 **낮은 쪽에 맞추면 한글이 뭉갠다**. */
  const hangul = HANGUL.test(String(body))
  const size = hangul ? 'text-legal' : 'text-micro'
  /*  `data-unit` / `data-code` — 자가 **이 꼬리표만** 보고 8px 을 허락한다.
      ★★★ **한글 꼬리는 꼬리표를 안 단다.** 꼬리표의 뜻은 「작은 글자이다」가 아니라
        **「8px 면제를 신청한다」**이고, 한글은 그 면제를 받을 수 없다(명세 §7). 신청할
        수 없는 것이 신청서를 내면 자가 `unit-not-latin` 으로 되돌려 보낸다 — 실측에서
        **60건**이 그 모양이었다(`조달러`·`백만명`·`달러당 현지통화`).
      ⚠ 이것으로 **느슨해지는 것은 없다**: 한글이 11px 아래면 `size-hangul` 이 잡고,
        선언 없는 8px 라틴은 `size-min` 이 잡는다. 바뀐 것은 **같은 보장에 이르는 길**
        뿐이고, 손으로 `data-unit` 을 적은 자리는 여전히 `unit-not-latin` 이 지킨다. */
  const flag =
    role === 'code' && !hangul
      ? { 'data-code': '' }
      : hangul
        ? { 'data-unit-ko': '' }   // 한글 단위 — 11px 면제를 신청한다
        : { 'data-unit': '' }      // 라틴 단위 — 8px
  return (
    <span
      {...flag}
      className={`${size} align-baseline text-[var(--color-fg-muted)] ${className}`.trim()}
    >
      {children ?? unit}
    </span>
  )
}
