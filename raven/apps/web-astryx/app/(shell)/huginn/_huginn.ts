/* Huginn 화면 둘이 함께 쓰는 것 — 타입 · BFF 부르기 · 예산 상태.
 *
 * ★ 화면은 huginn-server 를 **직접** 부르지 않는다. 늘 같은 오리진의 BFF
 *   (`/api/huginn/*`)를 지난다 — 그 자리에 문지기와 허용목록이 있다.
 *
 * ★★★ **「닿지 못했다」와 「자료가 없다」를 섞지 않는다.** 이 리포의 규율이고 여기가
 *   그 경계다. `ask()`·`get()` 은 못 닿으면 **빈 값을 돌려주지 않고** `down` 을 올린다 —
 *   화면이 `Absent kind="source-down"` 으로 **그 사실을 말한다.** 빈 표를 그리면
 *   사람이 「오늘은 자료가 없구나」로 읽고, 그건 거짓이다.
 */

/* 개발 판 — 경로·모델·도구 줄·검사 계수·토큰·돈을 **대화 아래 접개**로 보인다
 * [OWNER 2026-12-02].
 *
 * ★★★ **경계는 코드다.** `NODE_ENV !== 'production'` 이 **먼저** 선다 ⇒ `next build`
 *   + `next start` 로 띄운 서버에서는 이 값이 **아예 안 읽힌다.** 까닭:
 *   `tools/register_raven_tasks.ps1` 의 `Raven-web` 이 **같은 디렉터리**에서
 *   `next start` 를 돌리므로 같은 `.env.local` 을 읽는다 — 「개발용 env 파일이라
 *   저쪽엔 안 간다」는 2026-11-26 에 **틀린 것으로 판명됐다**(보안 검토).
 * ★ 켜는 자리는 `.env.local` 의 `NEXT_PUBLIC_RAVEN_DEV_PANEL=1` 하나다. `'1'`
 *   **정확히**만 켠다 — 「있으면 켜짐」으로 읽으면 `...=0` 이 문을 연다.
 * ⚠ 이름이 `NEXT_PUBLIC_` 인 까닭: 대화 화면은 브라우저에서 돈다. 두 값 모두
 *   **빌드 때 글자로 박히므로** 켜짐이 요청마다 달라지지 않는다.
 * ⚠ 숨기는 것이 **지우는 것이 아니다** — 같은 사실이 원장(`huginn-server/data/
 *   evidence/*.json`)에 그대로 남는다. 서버 로그가 정본이고 이 판은 편의다.
 */
export const DEV_PANEL =
  process.env.NODE_ENV !== 'production' &&
  process.env.NEXT_PUBLIC_RAVEN_DEV_PANEL === '1'

/** `/api/agents` 의 한 줄 [D5] — 주소로 부를 수 있는 분석가는 **이 넷뿐**이다. */
export type Agent = {
  id: string
  label: string
  tools: readonly string[]
}

/** `/api/budget` — 상한은 이번 판에서 **전역**이다(아직 신원이 없다) [D6]. */
export type Budget = {
  spentUsd: number
  capUsd: number
  totalUsd: number
  questionsToday: number
  questionsCap: number
  exhausted: boolean
  dayCapHit: boolean
}

/** 서버가 살아 있나 — 못 닿은 것과 자료가 없는 것을 가르는 자. */
export type Reach<T> = {ok: true; value: T} | {ok: false; why: string}

async function get<T>(path: string): Promise<Reach<T>> {
  try {
    const r = await fetch(`/api/huginn/${path}`, {cache: 'no-store'})
    if (!r.ok) {
      const body = (await r.json().catch(() => ({}))) as {error?: string}
      return {ok: false, why: body.error ?? `HTTP ${r.status}`}
    }
    return {ok: true, value: (await r.json()) as T}
  } catch {
    /* 까닭을 지어내지 않는다 — 우리가 아는 사실은 「닿지 못했다」 하나다. */
    return {ok: false, why: 'unreachable'}
  }
}

export const getAgents = () => get<Agent[]>('agents')
export const getBudget = () => get<Budget>('budget')

/** 작성칸을 잠글 까닭 — 없으면 `null`. 글은 **서버가 센 수**로 짓는다. */
export function lockReason(b: Reach<Budget>): string | null {
  if (!b.ok) {
    return '서버에 닿지 못했습니다. 아래 상태를 보십시오.'
  }
  const v = b.value
  if (v.dayCapHit) {
    return `오늘 질문 ${v.questionsToday}/${v.questionsCap} · 하루 상한에 닿았습니다. KST 자정에 풀립니다.`
  }
  if (v.exhausted) {
    return `쓴 금액 ${v.spentUsd.toFixed(2)} / 상한 ${v.capUsd.toFixed(2)} USD · 예산 상한에 닿았습니다.`
  }
  return null
}

/* threadId 는 **화면이 짓는다.** 서버의 `new_id()` 와 **같은 꼴**이어야 한다 —
 * 저쪽 허용 목록이 `[0-9A-Za-z_-]{1,64}` 라 콜론이 들어가면 거절된다.
 * ⚠ 서버가 짓게 두면 id 를 **답이 시작한 뒤에야** 알게 되고, 그러면 주소를 나중에
 *   갈아 끼워야 한다. 먼저 지어 보내면 주소가 처음부터 맞다(`/api/ask` 가 `threadId` 를
 *   받아 없으면 만든다). */
export function newThreadId(): string {
  const t = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  const stamp =
    `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}` +
    `T${p(t.getHours())}-${p(t.getMinutes())}-${p(t.getSeconds())}`
  const tail = Math.random().toString(36).slice(2, 6)
  return `${stamp}_${tail}`
}

/** 랜딩에서 친 질문을 대화 화면으로 넘기는 자리.
 *
 * ⚠ 주소(query)로 넘기지 않는다 — 한국어 질문이 길어 주소가 읽기 어려워지고, 뒤로
 *   가기 이력에 질문이 남는다. 탭 안에서만 사는 `sessionStorage` 가 맞는 자리다.
 * ★ 못 읽어도 **고장이 아니다** — 그때 대화 화면은 `/api/threads/<id>` 로 저장된
 *   이력을 띄운다(새로 고침한 경우가 정확히 그것이다).
 */
const PENDING = 'raven.huginn.pending.'

export function stashQuestion(threadId: string, question: string, agent?: string): void {
  try {
    sessionStorage.setItem(PENDING + threadId, JSON.stringify({question, agent}))
  } catch {
    /* 사적 모드 등에서 막힐 수 있다. 막히면 이력으로 떨어진다 — 조용히 넘어간다. */
  }
}

export function takeQuestion(
  threadId: string,
): {question: string; agent?: string} | null {
  try {
    const raw = sessionStorage.getItem(PENDING + threadId)
    if (!raw) {
      return null
    }
    sessionStorage.removeItem(PENDING + threadId)
    return JSON.parse(raw) as {question: string; agent?: string}
  } catch {
    return null
  }
}
