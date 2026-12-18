/* 체크칸의 **규칙** — 순수 함수라 시험이 잴 수 있다 (2026-11-20).
 *
 * ★★★ **조용히 아무것도 안 하지 않는다.** 앞 판(`FlowBoard.tsx` 의 `toggle`)은 일곱째 줄과
 *   단위가 다른 줄에서 `return` 만 했고 체크칸은 **켜져 있는 채**였다 — 누르면 아무 일도
 *   안 일어나고 까닭이 어디에도 없다. 상한은 `DenseTable` 의 `disabledMessage` 가 보이게
 *   말하고(칸이 **꺼진다**), 단위 바뀜은 **줄을 비우고 한 줄로 까닭을 적는다.**
 * ★ 단위를 섞지 않는 까닭 — 「억원」과 「계약」을 한 값축에 올리면 그림이 거짓말을 한다.
 *   그래서 **고른 첫 줄의 단위**가 그 그림의 단위이고 다른 단위를 고르면 **갈아탄다**
 *   (거절이 아니다 — 사람은 그 줄을 보려고 누른 것이다).
 */

/**
 * 한 그림에 올릴 수 있는 줄 수 — **여섯**이다 [OWNER 2026-11-20].
 *
 * ★★★ `SERIES_TOKENS.length`(여덟)가 **아니다.** 색 칸이 여덟이어도 말풍선이 줄마다 제
 *   방울을 띄우는 것은 **여섯까지**이고 그 위는 목록 꼴로 바뀐다 — 상한의 근거는 색 수가
 *   아니라 **말풍선이 읽히는 수**다. 그래서 수를 토큰 배열 길이에서 끌어오지 않고 여기 적는다.
 * ⚠ 앞 판은 `FlowBoard.tsx` 의 사삿 `MAX_PICKS = 6` 이었고, 넘는 클릭에서 **조용히
 *   `return`** 했다(체크칸은 켜진 채). 수는 그대로 두고 **까닭이 보이게** 고쳤다 —
 *   `DenseTable` 이 칸을 끄고 `disabledMessage` 로 말한다.
 */
export const MAX_PICKS = 6

export type PickToggle = {
  picks: readonly string[]
  /** 화면이 한 줄로 적을 까닭. 아무 설명이 필요 없으면 `null`. */
  note: string | null
}

export function togglePick(args: {
  picks: readonly string[]
  id: string
  /** 그 줄의 단위. 모르는 줄이면 `null`(단위 규칙을 안 건다). */
  unitOf: (id: string) => string | null
  /** 한 번에 켤 수 있는 줄 수 — `MAX_PICKS`. */
  max: number
}): PickToggle {
  const {picks, id, unitOf, max} = args
  if (picks.includes(id)) return {picks: picks.filter((x) => x !== id), note: null}

  const unit = picks.length > 0 ? unitOf(picks[0] as string) : null
  const mine = unitOf(id)
  if (unit != null && mine != null && mine !== unit) {
    return {
      picks: [id],
      note: `단위가 ${unit} 에서 ${mine} 으로 바뀌어 먼저 고른 ${picks.length}줄을 비웠다. 한 그림에 한 단위다`,
    }
  }
  if (picks.length >= max) {
    return {picks, note: `한 번에 ${max}개까지 · 하나를 끄고 켜라`}
  }
  return {picks: [...picks, id], note: null}
}

/** 묶음 머리의 **세 가지 상태** — Astryx `CheckboxInput` 의 `value` 가 그대로 받는다.
 *
 * ⚠ 앞 판은 **둘**이었다(전부 켜짐 ↔ 꺼짐). 그래서 다섯 줄 중 둘만 켠 묶음이 **꺼진 것으로**
 *   그려졌고, 머리를 누르면 「전부 켜기」가 돌아 켜 둔 둘이 조용히 섞였다. */
export function groupState(
  ids: readonly string[],
  checked: readonly string[],
): boolean | 'indeterminate' {
  if (ids.length === 0) return false
  if (ids.every((i) => checked.includes(i))) return true
  return ids.some((i) => checked.includes(i)) ? 'indeterminate' : false
}
