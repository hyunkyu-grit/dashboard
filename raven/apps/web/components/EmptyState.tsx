import { CircleSlash, Clock, PlugZap, Hammer, Lock, Hourglass } from 'lucide-react'

/* 빈 상태 — **다섯을 섞지 않는다.**
 *
 * 캐논: 「0 과 아직 못 잰다를 섞지 않는다」. 화면에서 둘이 같아 보이면 읽는 사람이
 * 없는 것을 0 으로 읽는다. Grafana 가 `No Data` 와 `Error` 를 서로 다른 상태로 두는 것과 같다.
 *
 *   no-data      물어봤고 **답이 0행**이다. 자료가 멀쩡한데 조건에 맞는 게 없다.
 *   source-down  **못 물어봤다.** 서버·DB·엔진이 안 선다. 0 이 아니라 모른다.
 *   stale        답은 있는데 **낡았다.** 수를 지우지 않고 낡았다고만 말한다.
 *   not-computed **아직 안 쟀다.** 사전등록 레인이 판정일 전이면 여기다. 수를 보여주면 안 된다.
 *   not-built    **아직 안 지었다.** 자료가 어디 있는지는 알고 화면이 없다.
 *
 * 문구 규격: 제목 한 줄 + 설명 한 문장 + 할 일은 최대 하나.
 * **까닭을 추측해 적지 않는다** — 404 가 말해 주는 사실은 「그 라우트가 없다」 하나뿐이다.
 *
 * ── 2026-11-04 — 제목 여섯을 **명사로** 줄였다 ─────────────────────────────────
 * 앞 판은 「자료가 모이면 엽니다」·「해당하는 자료가 없습니다」처럼 **문장**이었고, 그중
 * 「자료가 모이면 엽니다」는 `.claude/rules/frontend.md` 「말투 — 건조하게」가 ⛔ 보기로
 * **이름을 대어 못 박은 바로 그 문구**다. 규칙을 적어 두고 부품이 그 문구를 쓰고 있었으며,
 * 이 부품은 39화면 전부에 선다.
 *
 * 코이핀 `ecal`(`C:\Users\<user>\Desktop\koyfin\082545`)은 `Actual: -` ·
 * `No Events for this day` 처럼 **명사로 끝낸다**. 같은 자로 옮기면 아래 여섯이다.
 *
 * ★★★ **제목은 «식별자»가 아니다.** `tools/check_gaps.py` 와 `tools/check_status.py` 가
 *   이 글자를 **열쇠로** 쓰고 있었다 — 제목을 고치면 두 도구가 조용히 0 을 센다(이 리포가
 *   되풀이해 앓은 「재는 쪽이 틀렸다」). ⇒ 상자에 **`data-empty-kind`** 를 붙여서 도구가
 *   **글자가 아니라 종류**를 집게 했다. 이제 제목을 다시 고쳐도 세는 수는 안 바뀐다.
 */

export type EmptyKind = 'no-data' | 'source-down' | 'stale' | 'not-computed' | 'not-built' | 'soon'

const SHAPE: Record<EmptyKind, { icon: typeof CircleSlash; title: string }> = {
  'no-data': { icon: CircleSlash, title: '자료 없음' },
  'source-down': { icon: PlugZap, title: '원천 끊김' },
  stale: { icon: Clock, title: '낡음' },
  'not-computed': { icon: Lock, title: '판정 전' },
  'not-built': { icon: Hammer, title: '안 지음' },
  soon: { icon: Hourglass, title: '자료 대기' },
}

export function EmptyState({
  kind,
  what,
  source,
  detail,
}: {
  kind: EmptyKind
  /** 무엇이 비었나. 화면 이름이나 패널 이름. */
  what?: string
  /** 어디서 올 자료인가. 「모른다」와 「없다」를 가르는 줄이라 되도록 적는다. */
  source?: string
  /** 사실만. 원인 추정은 적지 않는다. */
  detail?: string
}) {
  const { icon: Icon, title } = SHAPE[kind]
  return (
    /* `data-empty-kind` — **재는 쪽이 잡는 손잡이.** 화면에는 안 보이고 글자와 함께 안 바뀐다.
       `tools/check_gaps.py`·`tools/check_status.py` 가 이것으로 센다. 지우지 마라. */
    /* ★ `h-full` + `justify-center` — 상자가 크면 **가운데**에 선다.
       [OWNER 2026-11-04] 「**밑에 비어서도 안 되고**」. 빈 화면은 내용이 없는 게
       맞는 화면이라 채울 수 없다 — 그러면 **비는 자리를 위아래로 나눠** 가운데에
       세운다. 그래야 「아래가 잘렸다」가 아니라 「여기가 전부다」로 읽힌다.
       코이핀 빈 화면(`compare/peer`)이 그 모양이다. 작은 상자에서는 `h-full` 이
       제 높이라 아무것도 안 바뀐다 — 큰 상자에서만 가운데로 간다. */
    <div
      className="flex h-full flex-col items-start justify-center gap-1.5 py-4"
      data-empty-kind={kind}
    >
      <div className="flex items-center gap-2 text-[var(--color-fg-secondary)]">
        <Icon size={16} strokeWidth={1.75} />
        <span className="text-strong">{title}</span>
      </div>
      {what && <p className="text-body text-[var(--color-fg-muted)]">{what}</p>}
      {detail && <p className="text-body text-[var(--color-fg-muted)]">{detail}</p>}
      {source && (
        <p className="text-label text-[var(--color-fg-muted)]">
          올 자료: <span className="sr-mono">{source}</span>
        </p>
      )}
    </div>
  )
}
