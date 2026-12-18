import {MISSING} from '@/lib/format'

/* 수급의 변화 **글자** — 옛 `flow/_parts.tsx::FlowDelta` 와 같은 글자를 낸다.
 *
 * ★ 크기를 **반올림한 뒤** 부호를 붙인다 — `-0.4` 가 한 자리에서 `-0` 이 되지 않게.
 *   (옛 판의 주석이 그 까닭을 적어 뒀다. 같은 식을 쓰지 않으면 경계에서 글자가 갈린다.)
 *
 * ⚠ **감싸개 `FlowDelta` 는 지웠다** [lane-c · 2026-12-02]. 보유·대차가 변화를 **열 둘**로
 *   가르면서 공유 `ChgCell` 을 **직접**(`split` 프롭으로) 부르게 됐고 그 뒤로 이 감싸개를
 *   부르는 곳이 **0** 이 됐다. 남겨 두면 다음 사람이 둘 중 아무 쪽이나 골라 쓰고, 그때부터
 *   같은 칸이 두 모양이 된다. 남은 것은 **글자 짓는 함수 하나**이고, 색은 공유 칸이 고른다
 *   (`OWNER_RULES` §2.1 「탭 안에서 따로 칠하지 않는다」가 이 쪽으로 더 또렷해진다).
 */
export function flowDeltaText(value: number | null | undefined, digits = 0): string {
  if (value == null || !Number.isFinite(value)) return MISSING
  const p = 10 ** digits
  const mag = Math.round(Math.abs(value) * p) / p
  const body = mag.toLocaleString('ko-KR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
  return mag !== 0 && value < 0 ? `-${body}` : `+${body}`
}
