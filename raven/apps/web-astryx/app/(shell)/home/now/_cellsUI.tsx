/* 홈의 수 칸 **그리는 쪽** — 폭·자리수는 `./_cells`(순수)에 있다.
 *
 * ── 왜 `./_fmt` 의 `Delta` 를 안 쓰나 ───────────────────────────────────────
 * 그 부품은 이름만 홈 밑에 있고 **CALENDAR·CURVE·FX·MACRO·RISK·SCAN 스물세 파일**이
 * 부른다(CALENDAR 레인 원장 #3 이 「공유 키트로 승격」으로 적어 뒀다). 거기서 화살표를
 * 떼면 홈 밖 화면이 같이 바뀐다 ⇒ 홈 전용 칸을 **여기** 둔다. 승격은 공유 단계 몫이다.
 */

import {Text} from '@astryxdesign/core/Text'
import * as stylex from '@stylexjs/stylex'
import {type Good, toneOf} from '@/lib/format'
import {NA, type NumKind, fixed, signedFixed} from './_cells'

/*  좋/나쁨 색 — Astryx `Text` 의 `color` 에는 success·error 가 **없다**(`BuiltinTextColor`
    여섯). 그래서 앞 판은 **아이콘**에 색을 입혔고 그 아이콘이 곧 화살표였다. 화살표를 떼면
    색을 둘 자리가 수밖에 없으므로 토큰을 `xstyle` 로 건다 — 날 hex 0 · 새 토큰 0.
    ⚠ 열지도 칸(`_FactorHeat`)이 쓰는 `--color-success/-error` 와 **같은 토큰**이다.
      한 화면에서 「좋다」가 두 색이면 안 된다. */
const TONE = stylex.create({
  good: {color: 'var(--color-success)'},
  bad: {color: 'var(--color-error)'},
})

/** 수준 칸 — 색 없음(색은 변화의 것이다 · 캐논). 단위는 **머리에 있다.** */
export function Lvl({
  value,
  kind,
  digits,
}: {value: number | null | undefined; kind: NumKind; digits?: number}) {
  const s = fixed(value, kind, digits)
  return s === null ? (
    <Text color="secondary">{NA}</Text>
  ) : (
    <Text hasTabularNumbers>{s}</Text>
  )
}

/**
 * 변화 칸 — **부호 붙은 수에 색만.** 화살표 없음 [OWNER 2026-11-23].
 *
 * 색이 말하는 것은 「올랐나」가 아니라 **「원화 채권 데스크에 유리한가」**다
 * (`toneOf(delta, good)` — 자는 `lib/format.ts` 하나 그대로, 줄마다 적은 `good` 이 정본).
 * 금리 −3bp 는 **초록**이다: 수는 내렸고 채권은 강세다.
 */
export function Chg({
  value,
  good,
  kind,
  digits,
}: {
  value: number | null | undefined
  good: Good
  kind: NumKind
  /** 종목별 자리수(환율·원자재). 주면 `kind` 의 기본 자리수를 **이긴다**. */
  digits?: number
}) {
  const s = signedFixed(value, kind, digits)
  if (s === null) return <Text color="secondary">{NA}</Text>
  const tone = toneOf(value, good)
  /*  ★ `data-tone` 은 **자가 보는 손잡이**다 — 「색을 입히려 했다」를 기계가 읽는 자리.
      클래스 이름은 제품 빌드에서 깎여 없어지므로(디버그 이름은 개발에만 있다) 그걸로는
      못 센다. `tools/check_home_scroll.py` 가 이 칸의 **계산색**이 평범한 글자색이면
      실패한다 — 2026-11-25 에 **스물여섯 자리의 StyleX CSS 가 통째로 안 나와서**
      이 칸이 검은색으로 섰고 아무 자도 안 울었다(`app/globals.css` 의 `@stylex;`). */
  return (
    <Text
      hasTabularNumbers
      data-tone={tone ?? undefined}
      xstyle={tone === 'good' ? TONE.good : tone === 'bad' ? TONE.bad : undefined}
    >
      {s}
    </Text>
  )
}
