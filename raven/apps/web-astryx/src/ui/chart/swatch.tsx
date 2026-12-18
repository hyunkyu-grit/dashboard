import * as stylex from '@stylexjs/stylex'
import {seriesVar} from '../finance/semantics'

/* 계열 **색점** 하나 — 8×8 · 계열 토큰으로 칠한다.
 *
 * ★ **동적 StyleX** 다 — 색이 런타임 값(`seriesVar(i)`)이라 `stylex.create` 의 함수 꼴로 적고
 *   컴파일러가 CSS 변수로 푼다. 날 `style={{}}` 이 아니라 **컴파일되는 규칙**이라 화면 규칙
 *   검사(`astryx-check`)에도 안 걸린다. `SeriesChart` 의 범례가 쓰던 바로 그 길이다.
 * ⚠ Astryx 에 「임의 토큰 색의 점」 부품이 없다 — `StatusDot` 은 의미 변형(success/error …)만,
 *   `Token` 은 이름 붙은 팔레트만 받는다. 계열색은 `--color-data-categorical-*` 라 둘 다 못 쓴다.
 *   그래서 이 한 자리만 StyleX 다. 그 부품이 생기면 이 파일을 지운다.
 */
export const swatch = stylex.create({
  /** 칠한 점 — **`backgroundColor`(낱개)** 다.
   *
   *  ★★★ `background`(줄임)으로 적으면 **아무것도 안 칠해진다.** StyleX 는 줄임을
   *    컴파일 때 낱개로 펼치는데 값이 런타임이면 무엇으로 펼칠지 몰라 **그 선언을
   *    버린다** — `@property --x-background` 만 남고 그 변수를 쓰는 규칙이 **안 나온다**
   *    (실측 2026-11-26: 지어진 CSS 에 쓰는 규칙 0개). 그래서 재건 내내 투명했다.
   *    같은 날 같은 파일의 `--x-backgroundColor`·`--x-height`·`--x-transform` 은
   *    **규칙이 멀쩡히 나온다** — 동적 StyleX 가 죽은 것이 아니라 **줄임만** 죽는다.
   *  ⇒ 동적 StyleX 를 쓰되 **낱개 속성**으로 적는다. 날 `style` 이 필요 없다. */
  dot: (color: string) => ({
    width: 8,
    height: 8,
    alignSelf: 'center',
    flexShrink: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: color,
  }),
  /** 색점의 **빈 자리** — 칠한 점과 **같은 상자**(색만 없다).
   *  그래서 고른 줄·안 고른 줄의 이름이 같은 x 에서 시작한다.
   *  [OWNER 2026-11-26 B6 Step 3] 실측: 색점이 든 줄의 이름이 **16px**(점 8 + 틈 8)
   *  오른쪽에서 시작해 이름이 들쭉날쭉했다. 색 없이 자리만 먹는다. */
  slot: {
    width: 8,
    height: 8,
    alignSelf: 'center',
    flexShrink: 0,
  },
})

/** 계열 색점 하나 — **고른 차례**(`index`)가 색을 정한다.
 *
 * ★★★ **이 점은 재건 내내 한 번도 칠해진 적이 없었다**(실측 2026-11-26 `curve/rates`:
 *   색점 20개 전부 `rgba(0,0,0,0)`, 체크된 줄도). 자리는 맞고 색만 없어서 1.1 의 빈
 *   슬롯과 구별이 안 갔고, 그래서 아무도 못 봤다.
 *
 * ── 진단이 두 번 틀렸다. 남겨 둔다 — 다음 사람이 같은 길을 두 번 걷지 않게 ──────────
 *   ① 「Astryx `xstyle` 이 동적 StyleX 의 인라인 값을 떨군다」 → **틀렸다.**
 *      `stylex.props()` 를 날 `div` 에 펼치니 `style="--x-background:var(…)"` 는 멀쩡히
 *      갔는데 그래도 투명했다. **값은 처음부터 가고 있었다.**
 *   ② 「동적 StyleX 가 규칙을 안 찍는다」 → **너무 넓었다.** 지어진 CSS 를 속성별로 세니
 *      `--x-height`·`--x-transform`·`--x-insetBlockStart`·`--x-backgroundColor` 는
 *      **쓰는 규칙이 멀쩡히 나온다.** 안 나오는 것은 `--x-background` **하나**였다.
 *   ⇒ 가른 것은 **줄임 속성(shorthand)** 이다. StyleX 는 `background` 를 컴파일 때 낱개로
 *     펼치는데 값이 런타임이면 무엇으로 펼칠지 몰라 **그 선언을 버린다**. `@property` 만
 *     남아 「값은 가는데 아무것도 안 칠해지는」 조용한 고장이 된다.
 * ⇒ **동적 StyleX 에는 줄임 속성을 쓰지 않는다**(`background` ✗ · `backgroundColor` ✓ ·
 *   `inset`·`margin`·`padding`·`border`·`font`·`flex` 도 같은 과다). 지키는 자는
 *   `tools/check_dyn_style.py` 이고 관문에 물려 있다.
 * ⚠ Astryx 에 「임의 토큰 색의 점」 부품이 없다(위 머리말) — 그 부품이 생기면 여기를 지운다.
 * ★ `alignSelf` 를 스스로 든다 — 앞 판은 `StackItem crossAlignSelf` 가 하던 일이다.
 *   안 주면 부모의 `stretch` 가 이겨 높이 8 이 안 선다(실측).
 */
export function SeriesDot({index}: {index: number}) {
  //   astryx-ok: 계열 색점 — Astryx 에 임의 토큰 색의 점 부품이 없다 (GAPS G2b)
  return <div aria-hidden {...stylex.props(swatch.dot(seriesVar(index)))} />
}

/** 색점의 **빈 자리** — 안 고른 줄. 색만 없고 폭은 같다(이름이 같은 x 에서 시작한다). */
export function SeriesSlot() {
  //   astryx-ok: 칠한 점과 **같은 상자**여야 이름이 같은 x 에서 시작한다 (GAPS G2b)
  return <div aria-hidden {...stylex.props(swatch.slot)} />
}
