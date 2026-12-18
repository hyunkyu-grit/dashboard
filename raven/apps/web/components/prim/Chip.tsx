'use client'

/* 고르개 한 칸 — **계열·주체·지표를 고르는 자리**.
 *
 * ★ 2026-11-11 에 `app/(shell)/flow/series/Picker.tsx` 에서 **올렸다**. 거기 있는 동안은
 *   한 화면의 사정이었는데, 뜨는 창의 지표 고르개가 **같은 모양**을 필요로 했다 —
 *   그 자리에서 두 번째 판본을 지으면 두 화면의 고르개가 서로 다르게 생긴다. 이 리포가
 *   표에서 이미 겪은 일이다(39화면이 `<table>` 을 각자 손으로 썼다).
 *
 * ⚠ **24px 보다 작게 만들지 않는다**(프런트 규약 「키보드」). 글자 11px 에 `--row-tile`
 *   26 을 받으므로 판정을 음수 마진으로 넓히지 않아도 된다.
 * ★ **못 고르는 칸을 숨기지 않는다.** `dim` 으로 두고 까닭을 `note` 로 **적는다** —
 *   숨기면 「그런 지표가 없다」로 읽히고, 그건 「이력이 아직 없다」와 다른 사실이다.
 */
export function Chip({
  on,
  dim,
  label,
  note,
  onPick,
}: {
  on: boolean
  dim: boolean
  label: string
  /** 못 고르는 까닭, 또는 깊이 같은 꼬리. 건조하게 · 명사로 끝낸다. */
  note?: string
  onPick: () => void
}) {
  return (
    <button
      type="button"
      onClick={dim ? undefined : onPick}
      disabled={dim}
      aria-pressed={on}
      className={`h-(--row-tile) rounded-control px-2 text-label ${
        dim
          ? 'cursor-not-allowed text-[var(--color-fg-muted)]'
          : on
            ? 'bg-[var(--color-surface-2)] text-[var(--color-fg)]'
            : 'text-[var(--color-fg-secondary)]'
      }`}
    >
      {label}
      {note ? <span className="ml-1 text-[var(--color-fg-muted)]">{note}</span> : null}
    </button>
  )
}
