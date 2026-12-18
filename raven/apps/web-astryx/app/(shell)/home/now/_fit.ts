/* 한 **열**의 키를 나누는 셈 — 순수 함수(그리지 않는다 · DOM 을 모른다).
 *
 * `_RowFit.tsx` 가 재서 넣고, `guards/home-cells.test.ts` 가 **같은 함수**를 바로 부른다.
 * DOM 안에 두면 시험이 브라우저를 띄워야 하고, 그러면 아무도 안 돌린다.
 *
 * ★★★ **줄 높이를 곱하지 않는다.** `Curve and Fly`·`Spread` 에는 **구역 줄**(`Curve`·`Fly`)이
 *   섞여 있고 그 줄은 자료 줄보다 크다 ⇒ `머리 + n × 줄높이` 로 박으면 줄 사이에 떨어져
 *   **반 줄**이 남는다(실측 2026-11-23). 그래서 「멈출 수 있는 키」를 **목록으로** 받는다.
 *
 * ★★★ **안 보이는 줄은 «구르는» 게 아니라 «안 그린다»** [OWNER 2026-11-23].
 *   앞 판은 1440 에서 다섯 칸이 안쪽 스크롤러였다(줄은 다 그려 두고 굴러서 닿았다).
 *   이제 들어가는 만큼만 그리고 **「외 N」을 제목 줄에** 적어 제 탭으로 보낸다.
 *   ⇒ 그 글자는 **몸통 키를 안 쓴다**(앞 판은 제 줄 하나를 썼고, 1440 오른쪽 열에서 그
 *     셋이 84px 이라 `Credit` 이 한 줄까지 눌렸다).
 */

/** 한 패널이 설 수 있는 모양. */
export type FitInput = {
  /** 카드에서 몸통을 뺀 나머지(머리 + 여백). */
  chrome: number
  /**
   * 몸통이 **멈출 수 있는 키**들, 작은 것부터. `stops[k]` = 자료 줄 `k` 개까지 보이는 키.
   * `stops[0]` 은 표 머리까지(줄 0개). 표가 없으면 빈 배열이다.
   */
  stops: readonly number[]
  /** 몸통이 다 보이려면 필요한 키(「외 N」 줄은 빼고). */
  need: number
  /** 표가 있나. 없으면(그림·속보) **남는 자리를 먹는 쪽**이고 줄을 안 뗀다. */
  table: boolean
  /**
   * 줄을 떼도 되나. `false` 면 **다 그리거나 아무것도 안 떼거나**다 —
   * 「외 N」을 그릴 줄 모르는 표(`FI Factor Heatmap`)가 그 자리다. 떼면 그 줄은
   * 닿을 길이 없어지므로 **안 뗀다**.
   */
  limitable: boolean
}

export type FitOutput = {
  cardH: number
  bodyH: number
  /** 그릴 자료 줄 수. 표가 없으면 0. */
  rows: number
  /** 안 그리는 줄 수 — 0 보다 크면 화면이 「외 N」을 적는다. */
  hidden: number
}

/**
 * 열 하나를 나눈다. **합은 언제나 `avail`**(열 바닥이 안 흔들린다).
 *
 * · 모자라면 **지금 줄이 가장 많은 칸**에서 한 줄씩 뗀다 — 열넷짜리의 한 줄이 넷짜리의
 *   한 줄보다 덜 아프다. 줄이 하나 남으면 더 안 뗀다(빈 표를 만들지 않는다).
 * · 「외 N」은 **제목 줄**에 서므로 떼는 쪽이 몸통 키를 더 치르지 않는다.
 * · 남으면 **표가 없는 칸**(그림)이 먹는다. 그런 칸이 없으면 **마지막 칸의 카드만** 늘린다 —
 *   거기엔 빈 띠가 생기지만 **잘린 줄은 없다**.
 *
 * @param avail 칸들이 나눠 가질 키(= 열 키 − 고랑 합).
 */
export function allocateColumn(fits: readonly FitInput[], avail: number): FitOutput[] {
  const n = fits.length
  if (n === 0) return []
  const full = fits.map((f) => (f.table ? f.stops.length - 1 : 0))
  const at = [...full]
  const bodyOf = (i: number): number => {
    const f = fits[i] as FitInput
    if (!f.table) return f.need
    //   「외 N」은 **제목 줄**에 서므로 몸통 키를 안 쓴다(2026-11-23).
    return (f.stops[at[i] as number] ?? 0) as number
  }
  const total = (): number => fits.reduce((s, f, i) => s + f.chrome + bodyOf(i), 0)

  /*  ⚠ 한 바퀴에 한 줄만 뗀다 — 뗀 뒤 합이 바뀌므로 다시 고른다.
   *
   *  ★★★ 고르는 자는 **「지금 몇 줄 보이나」가 아니라 「제 줄의 몇 %를 보이나」**다
   *    [OWNER 2026-11-23 「Credit 이 한 줄인 건 안 된다」]. 수로 고르면 **긴 표가 계속
   *    맞는다**: 여섯 줄짜리 `Credit` 이 3/6(50%)까지 깎이는 동안 네 줄짜리 `Commodities`
   *    는 4/4(100%)로 남았다(실측 1440). 비율로 고르면 4/6·4/5·3/4 (67·80·75%)가 되어
   *    **같은 픽셀로 `Credit` 이 한 줄 더 선다.**
   *  ⚠ 이건 **패널 사이**의 차례다 — 패널 **안**의 줄 차례는 자료가 준 그대로이고
   *    여기서 손대지 않는다. */
  let guard = 1000
  while (total() > avail && guard-- > 0) {
    let pick = -1
    let best = -1
    let bestRows = -1
    for (let i = 0; i < n; i++) {
      const f = fits[i] as FitInput
      if (!f.table || !f.limitable || (at[i] as number) <= 1) continue
      const share = (at[i] as number) / Math.max(1, full[i] as number)
      //   비율이 같으면 **줄이 많은 쪽**이 준다(한 줄의 값이 거기서 더 싸다).
      if (share > best || (share === best && (at[i] as number) > bestRows)) {
        best = share
        bestRows = at[i] as number
        pick = i
      }
    }
    if (pick < 0) break //   더 뗄 데가 없다 — 모자란 채로 돌려준다(자가 본다)
    at[pick] = (at[pick] as number) - 1
  }

  const slack = avail - total()
  const sponge = fits.findIndex((f) => !f.table)
  const target = sponge >= 0 ? sponge : n - 1
  return fits.map((f, i) => {
    const bodyH = bodyOf(i)
    const extra = slack > 0 && i === target ? slack : 0
    return {
      cardH: f.chrome + bodyH + extra,
      //   그림은 몸통째 늘리고, 표는 몸통을 **줄 경계**에 묶어 둔다.
      bodyH: f.table ? bodyH : bodyH + extra,
      rows: f.table ? (at[i] as number) : 0,
      hidden: f.table ? (full[i] as number) - (at[i] as number) : 0,
    }
  })
}
