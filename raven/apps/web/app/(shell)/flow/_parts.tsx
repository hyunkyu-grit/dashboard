import type { Good } from '@/lib/format'
import { MISSING, toneClass } from '@/lib/format'

/* 수급 탭의 **말투** 조각.
 *
 * `components/` 에 두지 않은 까닭은 `cal/_parts.tsx` 머리말과 같다 — 이건 캐논이 아니라
 * 이 탭이 글자를 어떻게 쓰느냐다. 쓰는 탭이 넷째가 되면 그때 올린다.
 *
 * ── 왜 생겼나 (2026-11-03 · 레인 1) ───────────────────────────────────────────
 * [OWNER] 「색은 우리가 맞고, **건조한 게 낫고**, **계보는 코이핀처럼** 하는 게 낫고,
 * 코이핀이랑 생긴 거를 거의 **카피캣 뜬다고 생각하고 복제**해 주는 게 좋아」
 *
 * 수급 다섯 화면이 머리 밑에 **설명하는 문단**을 깔고 있었다(실측: 보유 잔고 6문장 ·
 * 해외 포지셔닝 10문장 · 체결 18문장). 코이핀 어느 화면에도 그런 문단이 없다 — 저쪽은
 * `Displaying 1-9 out of 101 charts` 한 줄로 끝낸다. 그래서 문단을 **수와 명사만 늘어놓는
 * 한 줄**로 바꾸고, 그 줄의 모양을 한 자리에 둔다.
 *
 * ⚠ 이 부품은 **글을 줄이는 도구이지 버리는 도구가 아니다.** 뺀 문장은
 *   `docs/removed-panels/sweep1-flow-quotes.md` 에 그대로 떠 뒀고, 모으는 자리는 규약대로
 *   `docs/GAPS.md` 다(`rules/frontend.md` 「계보 — 화면에서 뺀다」 ·
 *   [OWNER 2026-11-09] 「화면에서 빼고 문서로만」).
 */

/**
 * 메타 줄 — 코이핀의 `Displaying 1-9 out of 101 charts` 자리.
 *
 * **명사로 끝낸다.** 가운뎃점으로 가르고 설명하지 않는다. 까닭을 꼭 적어야 하면 한 줄이고
 * 마침표 하나이며, 긴 까닭은 **코드 주석**으로 내린다.
 *
 * 모양은 `flow/intraday` 가 먼저 쓴 것과 **글자 하나까지 같다** — 같은 탭의 다섯 화면이
 * 다른 줄을 쓰면 복제가 아니라 다섯 번 지은 것이 된다.
 */
export function MetaRow({ items }: { items: string[] }) {
  return (
    <p className="text-legal flex flex-wrap gap-x-3 gap-y-0.5 px-4 text-[var(--color-fg-muted)]">
      {items.map((t) => (
        <span key={t}>{t}</span>
      ))}
    </p>
  )
}

/** 그림·표 밑 한 줄 — 수와 명사만. 못 잰 것은 `lib/format.ts` 의 `MISSING`. */
export function MetaNote({ text }: { text: string }) {
  return <p className="text-legal pt-1 text-[var(--color-fg-muted)]">{text}</p>
}

/**
 * 변화 칸 — **부호 + 칠**. 화살표 글리프는 **없다** [OWNER 2026-11-05 C3].
 *
 * ★ 왜 `DeltaCell` 을 안 쓰나: 저 부품은 **옛 규칙**(무부호 + 글리프)이고
 *   `guards/delta-shape.test.ts` 가 **새 파일에는 허용량 0** 으로 막는다. 원장을 늘려
 *   옛 모양을 쓰면 다음 사람이 「여기는 이렇게 쓰는구나」로 옛 모양을 더 늘린다.
 * ★ 왜 `components/prim/Delta` 를 안 쓰나: 저쪽은 **레지스트리 계열**(`Reading`)을 받아
 *   방향·소수를 거기서 가져온다. 수급 줄은 레지스트리에 없는 계열(선물 주체·크레딧
 *   섹터)이라 넘길 `Reading` 이 없다 — 가짜 `Reading` 을 지어내면 레지스트리가 정본이라는
 *   규율이 깨진다.
 * ⇒ 그래서 **C3 의 모양만** 여기서 지킨다: 부호를 글자로 적고, 칠은 `toneClass` 한 자리에서
 *   가져오고, 글리프는 안 쓴다.
 *
 * ⚠ 좋/나쁨을 **부르는 쪽이 준다**(`good`). 순매수는 `'up'` 이다 — 안 주면 금리 기본값
 *   (`'down'`)이라 산 것이 빨강으로 **거꾸로** 칠해진다.
 * ⚠ 못 잰 값은 **0 이 아니다** — 색 없이 `-`. 참으로 0 이면 `+0` 이다(C3).
 */
export function FlowDelta({
  value,
  good = 'up',
  digits = 0,
}: {
  value: number | null | undefined
  good?: Good
  digits?: number
}) {
  if (value == null || !Number.isFinite(value)) {
    return <span className="sr-tnum text-[var(--color-fg-muted)]">{MISSING}</span>
  }
  /*  크기를 반올림한 뒤 부호를 붙인다 — `-0.4` 가 한 자리에서 `-0` 이 되지 않게
      (`prim/Delta::deltaText` 와 같은 까닭). */
  const p = 10 ** digits
  const mag = Math.round(Math.abs(value) * p) / p
  const body = mag.toLocaleString('ko-KR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
  return (
    <span className={`sr-tnum ${toneClass(value, good)}`}>
      {mag !== 0 && value < 0 ? `-${body}` : `+${body}`}
    </span>
  )
}
