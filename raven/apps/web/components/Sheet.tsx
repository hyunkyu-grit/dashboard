'use client'

import { X } from 'lucide-react'
import { useCallback, useEffect, useRef } from 'react'

/* 뜨는 창 — 누르면 위에 떠서 **과거 이력**을 보이는 칸.
 *
 * [OWNER 2026-11-04] 「**누르거나 어떻게 했을 때 인터랙션들도 다 있거든?** 예를 들면
 * 매크로나 캘린더에서 누르면 그 **과거 이력들이 쭉 나오는 거야… 창 하나가 위에 새로 떠서**」
 *
 * ══ 왜 부품이 하나여야 하나 ══════════════════════════════════════════════════
 * 화면마다 따로 지으면 네 가지 모양이 된다 — 이 리포가 표에서 이미 겪었다(39화면이
 * `<table>` 을 각자 손으로 썼다). 뜨는 창은 **덮는 면·닫는 법·키보드**가 전부 같아야
 * 한다. 다른 화면에서 Esc 가 안 먹으면 그건 다른 제품이다.
 *
 * ══ 왜 `<dialog>` 인가 ═══════════════════════════════════════════════════════
 * 브라우저가 공짜로 주는 것이 넷이다 — ① 맨 위 레이어(쌓임 순서를 안 짠다)
 * ② 포커스 가두기 ③ `Esc` 로 닫기 ④ `::backdrop`. 직접 짜면 넷 다 틀릴 자리다.
 * 특히 ②는 손으로 짜면 **스크린리더에서 뒤 화면이 계속 읽힌다.**
 *
 * ⚠ `showModal()` 은 **효과 안에서** 부른다. 서버에서 렌더될 때는 그 함수가 없다.
 * ⚠ 닫힘은 `onClose` 한 길로만 흐른다 — `Esc`·바깥 누름·× 가 전부 그리로 모인다.
 *   세 길이 따로 상태를 만지면 「닫혔는데 열려 있다고 생각하는」 자리가 생긴다.
 *
 * ══ 무엇을 안 하나 ═══════════════════════════════════════════════════════════
 * ⛔ **자료를 안 읽는다.** 무엇을 띄울지는 부르는 화면이 정한다. 여기서 읽으면 한 부품이
 *   모든 덤프를 알아야 하고, 그 순간 이 파일이 두 번째 `lib/` 가 된다.
 * ⛔ **애니메이션을 안 짓는다.** `motion.css` 의 `--duration-*` 둘뿐이고 곡선은 하나다.
 */
export function Sheet({
  open,
  onClose,
  title,
  source,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  /** 어디서 온 수인가. 패널과 같은 자리·같은 모양이다. */
  source?: string
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const el = ref.current
    if (el == null) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  /* 바깥을 누르면 닫는다. `<dialog>` 는 **덮개도 자기 자신**이라 과녁이 곧 바깥이다. */
  const onBackdrop = useCallback(
    (e: React.MouseEvent<HTMLDialogElement>) => {
      if (e.target === ref.current) onClose()
    },
    [onClose],
  )

  return (
    <dialog
      ref={ref}
      /* `close` 는 `Esc` 로도 온다 — 세 길을 한 곳으로 모은다. */
      onClose={onClose}
      onClick={onBackdrop}
      aria-label={title}
      className="rounded-panel bg-card m-auto w-[min(92vw,1100px)] border border-[var(--color-hairline)] p-0 text-[var(--color-fg)] backdrop:bg-[var(--color-scrim)]"
    >
      {/* 머리는 `Panel` 과 **같은 모양**이다 — 뜬 창이라고 다른 제품처럼 보이면 안 된다. */}
      <div className="h-(--row-head) flex items-center gap-2 border-b border-[var(--color-hairline)] px-2">
        <h2 className="text-strong whitespace-nowrap">{title}</h2>
        {source && (
          <span className="text-label sr-mono ml-auto whitespace-nowrap text-[var(--color-fg-muted)]">
            {source}
          </span>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          /* 과녁은 24px 이상이다 — 그림을 키우지 않고 패딩을 음수 마진으로 받는다(캐논). */
          className={`${source ? '' : 'ml-auto'} -mx-1 -my-1 px-1 py-1 text-[var(--color-fg-muted)]`}
        >
          <X size={16} aria-hidden />
        </button>
      </div>
      <div className="max-h-[70vh] overflow-y-auto p-2">{children}</div>
    </dialog>
  )
}
