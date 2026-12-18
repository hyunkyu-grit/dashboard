import type { FlowCell } from '@/lib/data'

/* 명세의 **60일 지문** — 거래일 한 날이 칸 하나, 오래된 것이 왼쪽.
 *
 * ★ 왜 그림이 아니라 칸인가: 이것은 「값을 읽는 그림」이 아니라 **모양을 알아보는 띠**다.
 *   줄이 스무 개인 표에서 스파크라인 스무 개는 서로 안 비교되지만, 같은 칸 격자는
 *   **덩어리와 끊김**이 눈에 바로 든다(「닷새 내리 샀다」가 이 띠의 물음이다).
 *
 * ⚠ **칠은 네 단계**(명세 「4 tint steps by |f| quartile」)이고 **중립은 안 칠한다**.
 *   `step` 이 `null` 인 칸은 그날 흐름이 0 이거나 못 잰 날이다 — 0 과 못 잼을 같은 회색으로
 *   두는 것은 이 리포의 규율을 깨는 것 같지만, 지문은 **크기의 띠**라 둘 다 「덩어리가
 *   아님」으로 읽히는 것이 맞다. 그 둘을 가르는 자리는 표의 수 칸이다.
 * ⚠ 색은 `FLOW_BUY`/`FLOW_SELL` 토큰뿐이다 — 부품에 hex 를 적지 않는다(명세).
 */
export function Fingerprint({ cells }: { cells: FlowCell[] }) {
  return (
    <span className="flex items-center gap-px" aria-hidden>
      {cells.map((c) => (
        <span
          key={c.date}
          className={`h-3 w-1 ${cellClass(c)}`}
          /* 칸마다 툴팁 — 마우스를 얹으면 그날과 수가 나온다. 글자를 안 적고도 읽힌다. */
          title={`${c.date} ${c.flow == null ? '-' : c.flow.toLocaleString('ko-KR')}`}
        />
      ))}
    </span>
  )
}

/** 칠 — 부호가 색을, 크기가 농도를 정한다. 중립은 바탕. */
function cellClass(c: FlowCell): string {
  if (c.step == null || c.flow == null || c.flow === 0) return 'bg-[var(--color-surface-2)]'
  const dir = c.flow > 0 ? 'buy' : 'sell'
  return `sr-fp-${dir}-${c.step}`
}
