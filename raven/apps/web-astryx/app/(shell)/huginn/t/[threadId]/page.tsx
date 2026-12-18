'use client'

import {useCallback, useEffect, useRef, useState, type CSSProperties} from 'react'
import {useParams} from 'next/navigation'

import {Layout, LayoutContent, VStack} from '@astryxdesign/core/Layout'
import {
  ChatComposer,
  ChatComposerInput,
  ChatLayout,
  ChatMessageList,
  ChatSystemMessage,
} from '@astryxdesign/core/Chat'

import {Absent} from '@/src/ui/shell/Absent'
import {TurnView} from './_Turn'
import {emptyTurn, fold, type Turn} from './_fold'
import {
  DEV_PANEL,
  getBudget,
  lockReason,
  takeQuestion,
  type Budget,
  type Reach,
} from '../../_huginn'

/* HUGINN 대화 한 가닥 (spec B4 · Astryx `ai-chat`).
 *
 * ★ 템플릿에서 **뺀 것**: 산출물 패널(`useResizable`·`ResizeHandle`)과 그 열. 이 판에는
 *   산출물이 없다 — 답과 표가 전부다. 빈 패널을 열어 두면 「뭔가 올 자리」로 읽힌다.
 *   남긴 것: `ChatLayout` 의 틀·밀도 · `ChatMessageList` · 작성칸.
 *
 * ★★★ **표는 Markdown 이 아니다.** 도구가 돌려준 표는 앱의 조밀 표(`_Compact.tsx`)로
 *   그린다. Markdown 표로 그리면 ① 열 맞춤·자리 맞춤이 없어 수를 눈으로 못 세고
 *   ② 그 글이 **모델이 쓴 글**이라 수가 도구를 지났는지 알 수 없다.
 *   화면의 표는 `table` 사건에서만 온다 — 모델의 글에서 오지 않는다.
 *   ⚠ 답 **글**은 Markdown 으로 그린다(`_Turn.tsx`) — 표만 금지다.
 *
 * ★ 한 턴의 모양과 접기는 `_fold.ts`, 그리는 것은 `_Turn.tsx` 다. 사람 판과 개발 판이
 *   갈린 까닭은 그 파일 머리말에 있다 [OWNER 2026-12-02].
 *
 * ★ 모르는 사건 종류는 **조용히 넘긴다**(spec B5). 서버가 사건을 더해도 화면이 안 깨진다.
 */

const fill: CSSProperties = {height: '100%'}
const composerInput: CSSProperties = {minHeight: 64}

export default function HuginnThread() {
  const params = useParams<{threadId: string}>()
  const threadId = params.threadId
  const [turns, setTurns] = useState<Turn[]>([])
  const [budget, setBudget] = useState<Reach<Budget> | null>(null)
  const [busy, setBusy] = useState(false)
  const [down, setDown] = useState<string | null>(null)
  const started = useRef(false)
  const abort = useRef<AbortController | null>(null)

  const refreshBudget = useCallback(() => {
    void getBudget().then(setBudget)
  }, [])

  /** 질문 하나를 보내고 사건을 **오는 대로** 접어 넣는다. */
  const ask = useCallback(
    async (question: string, agent?: string) => {
      setBusy(true)
      setDown(null)
      setTurns((prev) => [...prev, emptyTurn(question)])
      const put = (f: (t: Turn) => Turn) =>
        setTurns((prev) => prev.map((t, i) => (i === prev.length - 1 ? f(t) : t)))

      const ctl = new AbortController()
      abort.current = ctl
      try {
        const r = await fetch('/api/huginn/ask', {
          method: 'POST',
          headers: {'content-type': 'application/json'},
          cache: 'no-store',
          signal: ctl.signal,
          body: JSON.stringify({question, threadId, agent}),
        })
        if (!r.ok || !r.body) {
          const body = (await r.json().catch(() => ({}))) as {
            error?: string
            detail?: string
          }
          /*  402·429 는 **예산 상태**다 — 작성칸이 잠기고 그 글이 서버에서 온다. */
          put((t) => ({
            ...t,
            done: true,
            errors: [
              ...t.errors,
              {
                code: body.error ?? `http_${r.status}`,
                message: body.detail ?? '서버가 이 질문을 받지 않았습니다.',
              },
            ],
          }))
          refreshBudget()
          return
        }

        /*  SSE 를 **오는 대로** 읽는다. 다 모은 뒤 한 번에 그리면 40초 동안 빈 화면이다. */
        const reader = r.body.getReader()
        const dec = new TextDecoder()
        let buf = ''
        for (;;) {
          const {done, value} = await reader.read()
          if (done) {
            break
          }
          buf += dec.decode(value, {stream: true})
          const chunks = buf.split('\n\n')
          buf = chunks.pop() ?? ''
          for (const chunk of chunks) {
            for (const line of chunk.split('\n')) {
              if (!line.startsWith('data:')) {
                continue /* `: keepalive` 주석 줄 — 넘긴다 */
              }
              try {
                const ev = JSON.parse(line.slice(5).trim()) as Record<string, unknown>
                put((t) => fold(t, ev))
              } catch {
                /* 반쪽 줄 — 다음 덩이에서 완성된다. */
              }
            }
          }
        }
      } catch {
        /*  까닭을 지어내지 않는다 — 아는 사실은 「끊겼다」 하나다. */
        setDown('질문 도중에 서버와 끊겼습니다. 답은 아래까지입니다.')
        put((t) => ({...t, done: true}))
      } finally {
        setBusy(false)
        abort.current = null
        refreshBudget()
      }
    },
    [threadId, refreshBudget],
  )

  useEffect(() => {
    refreshBudget()
  }, [refreshBudget])

  /*  랜딩에서 넘어온 질문을 **한 번만** 보낸다. 없으면 저장된 이력을 띄운다
      (새로 고침이 정확히 그 경우다). */
  useEffect(() => {
    if (started.current) {
      return
    }
    started.current = true
    const pending = takeQuestion(threadId)
    if (pending) {
      void ask(pending.question, pending.agent)
      return
    }
    void fetch(`/api/huginn/threads/${threadId}`, {cache: 'no-store'})
      .then(async (r) => {
        if (!r.ok) {
          return
        }
        /*  ⚠ 저장 꼴은 spec B9 그대로 **`{role, text}` 의 평평한 줄들**이다.
            첫 판은 `{question, answer}` 쌍을 기다렸고 **아무것도 안 떴다**
            (2026-11-24 실측 — 새로 고쳐 보고서야 알았다). 저쪽이 무엇을 주는지
            열어 보지 않고 타입을 적은 탓이다. */
        const t = (await r.json()) as {
          turns?: Array<{role?: string; text?: string; i?: number}>
        }
        const out: Turn[] = []
        for (const row of t.turns ?? []) {
          if (row.role === 'user') {
            out.push({...emptyTurn(row.text ?? ''), id: `h${out.length}`,
                      done: true, fromStore: true})
          } else if (row.role === 'assistant') {
            const last = out[out.length - 1]
            if (last) {
              last.text = row.text ?? ''
              //  저장된 `i` 가 그 턴의 첨자다 — 여기서도 셈하지 않는다.
              last.turnIndex = row.i
            } else {
              out.push({...emptyTurn(''), id: `h${out.length}`, text: row.text ?? '',
                        done: true, fromStore: true})
            }
          }
        }
        setTurns(out)
      })
      .catch(() => setDown('서버에 닿지 못했습니다.'))
  }, [threadId, ask])

  const lock = budget ? lockReason(budget) : null

  return (
    <Layout
      height="fill"
      content={
        <LayoutContent padding={0}>
          <VStack style={fill}>
            <ChatLayout
              density="spacious"
              style={fill}
              composer={
                <ChatComposer
                  onSubmit={(v) => {
                    const text = v.trim()
                    if (text && !busy && !lock) {
                      void ask(text)
                    }
                  }}
                  isDisabled={busy || Boolean(lock)}
                  isStopShown={busy}
                  onStop={() => abort.current?.abort()}
                  placeholder={lock ?? (busy ? '답하는 중입니다' : '이어서 물으십시오')}
                  status={lock ? {type: 'warning', message: lock} : undefined}
                  statusPosition="top"
                  input={<ChatComposerInput style={composerInput} />}
                />
              }>
              <ChatMessageList>
                {/*  가닥 id 는 **개발 판에서만** 선다 [OWNER 2026-12-02] — 사람에게는
                     아무 뜻이 없는 글자이고, 필요하면 주소줄에 그대로 있다. */}
                {DEV_PANEL ? (
                  <ChatSystemMessage variant="divider">{threadId}</ChatSystemMessage>
                ) : null}

                {down ? (
                  <Absent
                    kind="source-down"
                    what="Huginn 서버"
                    detail={down}
                    source="huginn-server"
                  />
                ) : null}

                {turns.map((t) => (
                  <TurnView key={t.id} turn={t} threadId={threadId} />
                ))}
              </ChatMessageList>
            </ChatLayout>
          </VStack>
        </LayoutContent>
      }
    />
  )
}
