/* 실행 기록의 줄 — **순수 자**(그리는 쪽은 `_Log.tsx`).
 *
 * ★★★ **줄을 지어내지 않는다.** 원천은 `public/data/scan_ta_runs.json` 하나이고 그것은
 *   작업(`apps/web/scripts/dump_scan_ta.py::log_run`)이 **돌 때마다 제가 아는 사실만**
 *   덧쓴 파일이다. 파일이 없으면 화면은 **빈 상태**를 세운다 — `generated` 나 `absent[]`
 *   로 흉내 내면 **없는 사건을 지어내는 것**이다(`docs/rebuild/spec/scan.md` §5 #6).
 *
 * ⚠ 꼬리표는 **값이지 열 머리가 아니다** — `LABEL_RULE` §2 는 패널 제목과 열 머리를 한글로
 *   하라 하고, 이 글자들은 기계가 적은 꼬리표다(판 제목은 한글 「실행 기록」으로 옮겼다).
 * ⚠ **`FLIP` 은 작업이 안 낸다 — 되셈이 낸다.** 「신호가 어제와 달라졌나」는 TS 쪽
 *   평가기(`lib/trendsig.ts`)가 있어야 알고, 파이썬 작업이 SMA 를 다시 셈하면 같은 수가
 *   두 자리에 생긴다 ⇒ **작업은 그 줄을 안 쓰고**, `_recompute.ts` 가 `trendHistory`
 *   (= `momentumView` 와 **같은 `sigOf`**)로 내준다 [OWNER 2026-12-02 5.1].
 *   그 길에서는 규칙이 **여전히 한 자리**다.
 */

/** 적힌 한 사건 — 작업이 적은 줄은 작업이, **되셈한 줄**은 `_recompute.ts` 가 채운다. */
export type RunEvent = {
  /**
   * 언제 — **꼴이 둘이다.** live 줄은 ISO 시각(`2026-12-02T08:55:19+09:00`)이고
   * 되셈한 줄은 **날짜만**(`2026-12-01`)이다 [OWNER 2026-12-02 5.1].
   * ★★★ 되셈에 시·분을 적으면 「그 시각에 돌아서 봤다」로 읽힌다 — 그것이 거짓이고,
   *   이 판의 전제가 「없는 사건을 지어내지 않는다」다. 꼴로 가르면 눈으로도 갈린다.
   */
  ts: string
  tag: string
  msg: string
  /** 말풍선 — **되셈한 줄**이 「그날 본 것이 아니다」를 적는 자리다. 없으면 기본문이 선다. */
  tip?: string
}

/** 화면 한 줄. */
export type LogRow = Record<string, unknown> & {
  id: string
  /** `12-01 08:56`(live) 또는 `2026-12-01`(되셈) — `when` 이 꼴을 지킨다. */
  when: string
  tag: string
  msg: string
  tip?: string
}

/** 꼬리표마다 무엇을 뜻하나 — 말풍선이 읽는 사전. */
export const TAG_WORD: Record<string, string> = {
  RUN: '작업이 한 번 돌았다',
  WARN: '가드가 떨어졌다',
  DATA: '원천이 묵었거나 자료에 결함이 있다',
  FLIP: '신호가 뒤집혔다',
  /*  ★ 다섯째 꼬리표 [OWNER 2026-12-02 5.1] — live 의 넷과 **섞지 않는다**.
      live 는 「그때 돌면서 안 사실」이고 이쪽은 「오늘 종가로 과거를 되셈한 것」이다. */
  재계산: '지난 종가를 지금 규칙으로 다시 셈한 줄이다. 그날 돌아서 본 것이 아니다',
}

/** ISO 시각 → `MM-DD HH:MM`. **날짜만 온 줄은 날짜 그대로** 둔다(되셈 줄 · 5.1).
 *
 *  ⚠ 못 읽는 글자도 **원문을 그대로** 둔다 — 삼키면 어떤 꼴이 들어왔는지 사라진다.
 */
export function when(ts: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(ts)
  return m ? `${m[2]}-${m[3]} ${m[4]}:${m[5]}` : ts
}

/** **최신 먼저**. 같은 시각이면 작업이 적은 순서를 지킨다(안정 정렬의 역순).
 *
 *  ★ 되셈 줄(`2026-12-01`)과 live 줄(`2026-12-02T…`)이 **한 자로 섞여 선다**: 글자 비교에서
 *    `2026-12-01` < `2026-12-02T…` 이므로 날짜 순서가 맞고, **같은 날**이면
 *    `2026-12-02` < `2026-12-02T00:12` 라 live 가 위에 선다 ⇒ [OWNER 5.1] 「Live runs …
 *    **append after**」가 최신 먼저인 이 판에서 그대로 성립한다.
 */
export function logRows(events: readonly RunEvent[] | null | undefined): LogRow[] {
  if (!events || events.length === 0) return []
  return events
    .map((e, i) => ({i, e}))
    .sort((a, b) => (a.e.ts === b.e.ts ? b.i - a.i : a.e.ts < b.e.ts ? 1 : -1))
    .map(({i, e}) => ({
      id: `${e.ts}#${i}`,
      when: when(e.ts),
      tag: e.tag,
      msg: e.msg,
      tip: e.tip,
    }))
}
