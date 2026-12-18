/* 아래 두 판의 **자와 칸 모양** — 수와 타입만. **import 가 하나도 없다.**
 *
 * ★★★ 왜 `_pca.ts` 에서 갈라 나왔나 (실측 2026-11-23). 그림 부품은 `'use client'` 인
 *   `CurveBoard` 아래에 있고, 셈(`_pca.ts`)은 자료 창구(`curve/_data.ts`)를 지나
 *   **`node:fs` 를 든다.** 그림이 셈에서 **수 하나**(`GAP_SCALE`)를 값으로 들여왔더니
 *   그 한 줄이 서버 모듈을 통째로 브라우저 번들로 끌고 가서 터졌다:
 *
 *       the chunking context (unknown) does not support external modules (request: node:fs)
 *
 *   `curve/_data.ts` 머리가 「`'use client'` 인 화면은 이 창구를 지나지 않는다」라고
 *   적어 둔 바로 그 선이고, **타입이 아니라 «값»이 그 선을 넘었다**(`import type` 은
 *   지워지므로 안 넘는다 — 넘은 것은 상수 하나였다).
 * ⇒ 자와 칸 모양은 여기, 셈은 `_pca.ts`. **수는 여전히 한 자리**다(저쪽이 여기서 받는다).
 */

/** 5영업일 — 이 화면에서 「1주 전」의 뜻이다(위 표의 Δ 기준과 같은 자리). */
export const WEEK_DAYS = 5

/** 세로 막대(테너별)의 끝 — 2σ. **0.5σ 가 짧게 보여야 한다**는 것이 이 수의 까닭이다. */
export const GAP_SCALE = 2

/** 가로 막대(요인 움직임)의 끝 — 3σ. 위의 2σ 와 **다른 수**라 둘이 못 섞인다. */
export const MOVE_SCALE = 3

/* 테너 한 칸 — **수가 넷이고 중심이 둘이다.**
 *
 * ★★★ `z` 는 `gapBp` 의 z 가 **아니다**: `z = centeredBp / sigmaBp` 이고
 *   `centeredBp = gapBp − mu250Bp` 다. 그래서 `gapBp` 와 `z` 는 **부호가 어긋날 수 있다**
 *   (실측 2026-11-23 · 2Y: `gapBp +0.01` 인데 `z −0.19` — `mu250Bp` 가 `+0.11` 이다).
 *   얼굴에는 `z` 만 세우고, 말풍선이 **넷을 다 적어** 어느 중심인지 못 헷갈리게 한다. */
export type TenorGap = {
  tenor: string
  /** `centeredBp / sigmaBp`. 위 = 괴리가 250일 평균보다 크다 = **칩**. 못 세면 `null`. */
  z: number | null
  /** 같은 수의 **5영업일 전** 값 — 같은 적합·같은 평균·같은 σ 라 같은 자 위에 선다. */
  zPrev: number | null
  /** 오늘의 **적정가 대비**(3인자가 설명하고 남은 것), bp. 중심이 **0** 이다. */
  gapBp: number | null
  /** `gapBp − mu250Bp`, bp — **`z` 가 재는 바로 그 수**. */
  centeredBp: number | null
  /** 지난 250영업일 `gapBp` 의 평균, bp. */
  mu250Bp: number | null
  /** 같은 창의 표본 σ, bp. */
  sigmaBp: number | null
}

/** 요인 하나의 지금 상태 — 「얼마나 움직였나」와 「지금 어디에 있나」. */
export type FactorState = {
  name: string
  /** 5영업일 점수 변화 ÷ 그 5일 변화의 σ(250일). **단위는 σ 이고 bp 가 아니다.** */
  moveSigma: number | null
  /** 지금 수준의 z(1년) — 평균을 빼고 σ 로 나눈 **제대로 된 z** 다. */
  levelZ: number | null
}

export type PcaBoard = {
  /** 적합에 든 날 수(테너 여덟이 다 있는 날). */
  obs: number
  /** 그 적합에서 3인자가 설명한 몫(%) — 출처 줄이 이 수를 적는다. */
  explained: number | null
  /** 적합 창(영업일). */
  window: number
  gaps: readonly TenorGap[]
  factors: readonly FactorState[]
  /** 아래 그림 — 스팁·커브 z 의 최근 1년. `factors[].levelZ` 와 **같은 자**다. */
  series: {
    dates: readonly string[]
    slope: readonly (number | null)[]
    curv: readonly (number | null)[]
  }
}
