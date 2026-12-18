/* 한 턴의 **모양과 접기** — 사건 하나를 턴에 접어 넣는 자리.
 *
 * ★ 왜 갈라졌나 [OWNER 2026-12-02]: 대화 화면이 **사람 판**과 **개발 판** 둘로 갈리면서
 *   `TurnView` 가 제 파일(`_Turn.tsx`)로 나갔다. 타입과 `fold` 가 화면 파일에 남아
 *   있으면 저쪽이 이쪽을 들여오고 이쪽이 저쪽을 들여와 고리가 생긴다.
 *   ⇒ **그림이 없는 것**(타입 · `fold`)만 여기 둔다. 가드가 이 파일을 바로 잰다.
 */

import type {EvidenceEv} from './_Evidence'

export type ToolRow = {
  callId: string
  name: string
  target?: string
  status: 'running' | 'complete' | 'error'
  ms?: number
  rows?: number
  table?: string | null
  asof?: string | null
  why?: string
  /** 모델 맥락에서 **뺀 열** — 전부 빈 열과 조밀 표 꼴 밖의 열 [OWNER 2026-12-02].
   *  모델에게는 안 알린다(그러면 그것을 단서로 쓴다) — 개발 판에만 선다. */
  droppedColumns?: string[]
}

/** 조밀 표의 **꼴** — 서버가 준다(`tools.shape_of`). 없으면 빈 열만 뺀 날 표다. */
export type TableShape = {
  /** 이 열마다 **한 줄**로 접는다(예: `만기물`). */
  group: string
  /** 날짜 열 — 「최신」을 고르는 자. */
  date: string
  /** 보일 값 열(예: `응찰률`). */
  value: string
  /** 좋/나쁨 짝. `up` = 높을수록 좋다. */
  good?: 'up' | 'down' | 'none'
  /** 변화에 붙는 단위 글자(예: `%p`). */
  unit?: string
  /** 같이 보일 **기준 수준** 열(예: `낙찰금리`). */
  level?: string
  /** **값을 읽는 데 필요한 열** — 응찰률의 분모(`입찰금액`) [OWNER 2026-12-02].
   *  분모가 작아지면 같은 수요에도 비율이 뛴다(11-30 2년물 377.5% ↔ 입찰 2,000억원).
   *  이 열이 없으면 「비율이 왜 뛰었나」를 사람도 모델도 못 읽는다. */
  size?: string
}

export type TableEv = {
  callId: string
  title: string
  /** 사람이 읽는 원천 이름. 서버가 준다 — 화면이 짓지 않는다. */
  label?: string | null
  shape?: TableShape | null
  columns: readonly string[]
  rows: ReadonlyArray<Record<string, unknown>>
}

export type Usage = {
  node: string
  model: string
  inputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  outputTokens: number
  thinkingTokens: number
  usd: number
  escalated: boolean
}

export type Source = {
  table: string
  asof?: string | null
  rows?: number | null
  /** 사람이 읽는 원천 이름. **없는 자리가 있다** — `freshness` 처럼 표가 아닌 호출. */
  label?: string | null
}
export type Gap = {what: string; reason: string}

export type Turn = {
  id: string
  question: string
  route?: {agent: string; label: string; model: string | null; via: string}
  tools: ToolRow[]
  tables: TableEv[]
  text: string
  usage: Usage[]
  sources?: {sources: Source[]; gaps: Gap[]; checked: number; dropped: number}
  evidence?: EvidenceEv
  errors: Array<{code: string; message: string; recoverable?: boolean}>
  escalate?: {from: string; to: string; reason: string}
  stop?: string
  done: boolean
  /** 저장소에서 이 답이 선 **턴 첨자**. 엄지가 이 수로 붙는다.
   *  ⚠ 화면이 `2*i+1` 로 셈하지 **않는다** — 질문이 실패해 답 턴이 안 쌓이는 날
   *  어긋나고, 그러면 엄지가 다른 답에 붙는다. 서버가 말해 준다. */
  turnIndex?: number
  /** 저장소에서 읽어 온 턴인가. 그 턴에는 표·출처가 **없다**(B9 가 `role`·`text`
   *  만 담는다) — 말 없이 그리면 「출처가 없었다」로 읽힌다. */
  fromStore?: boolean
}

export function emptyTurn(question: string): Turn {
  return {
    id: `${Date.now()}`,
    question,
    tools: [],
    tables: [],
    text: '',
    usage: [],
    errors: [],
    done: false,
  }
}

/** 사건 하나를 턴에 **접어 넣는다.** 모르는 종류는 그대로 돌려준다(조용히 넘긴다). */
export function fold(t: Turn, ev: Record<string, unknown>): Turn {
  const type = ev.type as string
  switch (type) {
    case 'route':
      return {
        ...t,
        route: {
          agent: ev.agent as string,
          label: ev.label as string,
          model: (ev.model as string) ?? null,
          via: ev.via as string,
        },
      }
    case 'tool.start':
      return {
        ...t,
        tools: [
          ...t.tools,
          {
            callId: ev.callId as string,
            name: ev.name as string,
            target: ev.target as string,
            status: 'running',
          },
        ],
      }
    case 'tool.end':
      return {
        ...t,
        tools: t.tools.map((r) =>
          r.callId === ev.callId
            ? {
                ...r,
                status: (ev.status as ToolRow['status']) ?? 'complete',
                ms: ev.durationMs as number,
                rows: ev.rows as number,
                table: ev.table as string | null,
                asof: ev.asof as string | null,
                why: ((ev.absent as Gap[] | undefined) ?? [])[0]?.reason,
                droppedColumns: (ev.droppedColumns as string[]) ?? [],
              }
            : r,
        ),
      }
    case 'table':
      return {
        ...t,
        tables: [
          ...t.tables,
          {
            callId: ev.callId as string,
            title: ev.title as string,
            label: (ev.label as string | null) ?? null,
            shape: (ev.shape as TableShape | null) ?? null,
            columns: (ev.columns as string[]) ?? [],
            rows: (ev.rows as Array<Record<string, unknown>>) ?? [],
          },
        ],
      }
    case 'text.delta':
      return {...t, text: t.text + (ev.text as string)}
    case 'usage':
      return {...t, usage: [...t.usage, ev as unknown as Usage]}
    case 'escalate':
      return {
        ...t,
        escalate: {
          from: ev.from as string,
          to: ev.to as string,
          reason: ev.reason as string,
        },
      }
    case 'error':
      return {
        ...t,
        errors: [
          ...t.errors,
          {
            code: ev.code as string,
            message: ev.message as string,
            recoverable: ev.recoverable as boolean,
          },
        ],
      }
    case 'evidence':
      /*  ★ [Q3] 사건을 **그대로** 담는다 — 화면이 다시 셈하지 않는다. */
      return {
        ...t,
        evidence: {
          calls: (ev.calls as EvidenceEv['calls']) ?? [],
          asofDates: (ev.asofDates as string[]) ?? [],
          tables: (ev.tables as string[]) ?? [],
          carriedAsof: ev.carriedAsof as string | undefined,
        },
      }
    case 'sources':
      return {
        ...t,
        sources: {
          sources: (ev.sources as Source[]) ?? [],
          gaps: (ev.gaps as Gap[]) ?? [],
          checked: (ev.numbersChecked as number) ?? 0,
          dropped: (ev.numbersDropped as number) ?? 0,
        },
      }
    case 'message.end':
      return {
        ...t,
        done: true,
        stop: ev.stopReason as string,
        text: (ev.answer as string) || t.text,
        turnIndex:
          typeof ev.turnIndex === 'number' ? (ev.turnIndex as number) : t.turnIndex,
      }
    default:
      /* 모르는 종류 — **조용히 넘긴다.** 서버가 사건을 더해도 화면이 안 깨진다. */
      return t
  }
}
