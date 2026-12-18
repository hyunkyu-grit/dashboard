'use client'

import {useEffect, useMemo, useRef, useState, type CSSProperties} from 'react'
import {useRouter} from 'next/navigation'

import {Layout, LayoutContent, VStack, HStack} from '@astryxdesign/core/Layout'
import {Text, Heading} from '@astryxdesign/core/Text'
import {
  ChatComposer,
  ChatComposerInput,
  type ChatComposerInputHandle,
  type ChatComposerTrigger,
} from '@astryxdesign/core/Chat'
import {createStaticSource, TypeaheadItem} from '@astryxdesign/core/Typeahead'
import {ClickableCard} from '@astryxdesign/core/ClickableCard'
import {Grid} from '@astryxdesign/core/Grid'

import {Absent} from '@/src/ui/shell/Absent'
import {
  getAgents,
  getBudget,
  lockReason,
  newThreadId,
  stashQuestion,
  type Agent,
  type Budget,
  type Reach,
} from './_huginn'

/* HUGINN — 대화의 **처음**(spec B3 · Astryx `ai-chat-landing`).
 *
 * ★ 템플릿의 틀·간격·여백을 그대로 쓴다(`Layout contentWidth={720} padding={6}` ·
 *   `VStack gap={8} vAlign="center"`). 바꾼 것은 **내용**이다:
 *     · 인사말 → **Huginn 마크 64px + HUGINN**
 *     · 분류 토글 + 범주별 제안 카드 → **제안 넷 한 줄**(분류가 없다 — 분석가가 넷이고
 *       그 넷은 `@멘션`으로 고른다. 토글을 또 두면 같은 선택을 두 군데서 한다)
 *     · 녹음·첨부·설정·모드 → **뺐다.** 이 화면은 질문 하나를 받는다
 *
 * ★★★ **제안 글에 수를 하나도 적지 않는다** [D7]. 「3Y 가 2.9% 인데…」처럼 적으면 그
 *   수가 **도구를 지나지 않은 수**이고, 사람은 화면에 뜬 수를 전부 자료로 읽는다.
 *   제안은 **물음의 모양**만 준다.
 *
 * ★ 분석가 넷은 `/api/agents` 가 **센다** [D5]. 여기 글자로 적지 않는다 — 두 자리에
 *   적으면 한 자리는 반드시 낡는다(트레이더·리스크·PM 은 위원회 것이고 이 판에 없다).
 */

const pageStyle: CSSProperties = {minHeight: '100%'}
const composerInput: CSSProperties = {minHeight: 84}

/** 제안 — **수가 없다.** 물음의 모양만 준다. */
const SUGGESTIONS: ReadonlyArray<{heading: string; body: string; prompt: string}> = [
  {
    heading: '물가와 커브',
    body: '최근 물가 지표가 커브의 어느 구간에 반영됐나',
    prompt: '최근 물가 지표가 커브의 어느 구간에 반영됐는지 보여 달라',
  },
  {
    heading: '입찰 강도',
    body: '지난 국고채 입찰에서 응찰 강도가 어떻게 달라졌나',
    prompt: '지난 국고채 입찰들에서 응찰 강도가 어떻게 달라졌나',
  },
  {
    heading: '주체의 방향',
    body: '외국인이 선물과 현물에서 서로 다른 쪽에 서 있나',
    prompt: '외국인이 국채 선물과 현물에서 서로 다른 쪽에 서 있나',
  },
  {
    heading: '안과 밖',
    body: '국내 금리와 해외 금리 가운데 더 움직인 쪽은',
    prompt: '최근 국내 금리와 해외 금리 가운데 어느 쪽이 더 움직였나',
  },
]

export function HuginnChat({noKey}: {noKey: boolean}) {
  const router = useRouter()
  const [agents, setAgents] = useState<Reach<Agent[]> | null>(null)
  const [budget, setBudget] = useState<Reach<Budget> | null>(null)
  const inputRef = useRef<ChatComposerInputHandle>(null)

  useEffect(() => {
    let alive = true
    void getAgents().then((r) => alive && setAgents(r))
    void getBudget().then((r) => alive && setBudget(r))
    return () => {
      alive = false
    }
  }, [])

  /*  `@` 방아쇠는 **서버가 센 넷**으로 짓는다. 아직 못 받았으면 방아쇠를 **안 건다** —
      빈 목록을 걸면 `@` 를 쳤을 때 「아무도 없다」가 떠서 「없는 것」처럼 읽힌다. */
  const triggers = useMemo<ChatComposerTrigger[]>(() => {
    if (!agents?.ok || agents.value.length === 0) {
      return []
    }
    const items = agents.value.map((a) => ({
      id: a.id,
      label: a.label,
      auxiliaryData: {role: `${a.tools.length} tools`},
    }))
    return [
      {
        character: '@',
        searchSource: createStaticSource(items),
        renderItem: (item) => (
          <TypeaheadItem
            item={item}
            description={(item.auxiliaryData as {role: string})?.role}
          />
        ),
        onSelect: (item) => ({
          value: `@${item.id}`,
          label: item.label,
          variant: 'blue',
        }),
      },
    ]
  }, [agents])

  const lock = budget ? lockReason(budget) : null

  /*  ★★★ **열쇠 없음**과 **서버 죽음**을 가른다 [OWNER 2026-12-14]. API 열쇠는
   *  일부러 폐기됐고 다시 안 넣는다 — Huginn 은 뼈대로 인계된다. 그때 화면은
   *  **뜨고** 그 사실을 평범하게 적어야 한다(터지지 않는다).
   *  ⚠ 둘을 한 문장으로 뭉치면 다음 사람이 **없는 서버를 띄우려고** 한나절을 쓴다. */
  /*  열쇠가 있나는 **서버가** 안다(`page.tsx`) — 브라우저는 env 를 못 본다.
      그래서 프롭으로 받는다. 「서버가 죽었다」는 여기서 센다. */
  const down = !noKey && ((agents && !agents.ok) || (budget && !budget.ok))

  /** 질문을 보낸다 — id 를 **먼저 지어** 주소가 처음부터 맞게 한다. */
  const send = (raw: string) => {
    const text = raw.trim()
    if (!text || lock) {
      return
    }
    /*  `@growth …` 로 시작하면 그 분석가를 **직접 지목**한 것이다 — 라우터를 건너뛴다.
        고르는 자리가 둘이 되지 않게 글에서 바로 읽는다. */
    const m = /^@([A-Za-z]+)\s*/.exec(text)
    const picked =
      m && agents?.ok && agents.value.some((a) => a.id === m[1]) ? m[1] : undefined
    const id = newThreadId()
    stashQuestion(id, text, picked)
    router.push(`/huginn/t/${id}`)
  }

  return (
    <Layout
      height="fill"
      contentWidth={720}
      padding={6}
      content={
        <LayoutContent>
          <VStack gap={8} vAlign="center" style={pageStyle}>
            <VStack gap={2} hAlign="center">
              <HStack gap={3} vAlign="center">
                {/*  ★ 마크는 PASS 1 이 깐 **그 파일 그대로**다(`/brand/huginn.svg`).
                    다시 그리지 않는다 — 셸의 20px 꼬리표와 **같은 그림**이어야 한다. */}
                <img src="/brand/huginn.svg" width={64} height={64} alt="" />
                <Heading level={1}>HUGINN</Heading>
              </HStack>
              <Text type="body" color="secondary">
                거시·수급 질문에 도구가 읽은 수로만 답합니다. 분석가를 지목하려면
                @ 를 치십시오.
              </Text>
            </VStack>

            <ChatComposer
              onSubmit={send}
              isDisabled={Boolean(lock)}
              placeholder={lock ?? '질문을 치십시오'}
              status={lock ? {type: 'warning', message: lock} : undefined}
              statusPosition="top"
              input={
                <ChatComposerInput
                  handleRef={inputRef}
                  triggers={triggers}
                  style={composerInput}
                />
              }
            />

            {/*  ⬜ 서버가 죽었을 때 — **빈 화면이 아니라 그 사실을 적는다.**
                「닿지 못했다」와 「자료가 없다」는 다른 말이고, 빈 자리를 그리면
                사람이 뒤쪽으로 읽는다. */}
            {noKey ? (
              <Absent
                kind="source-down"
                what="API 키가 설정되지 않았습니다"
                detail={
                  '질문을 받을 수 없습니다. 이 화면과 서버는 그대로 있고 ' +
                  'API 키만 없습니다. 환경변수 ANTHROPIC_API_KEY 를 넣으면 켜집니다.'
                }
                source="huginn-server · FastAPI + LangGraph"
              />
            ) : down ? (
              <Absent
                kind="source-down"
                what="Huginn 서버(:8300)"
                detail="질문을 받을 수 없습니다. 서버를 띄운 뒤 다시 열어 주십시오."
                source="huginn-server · FastAPI + LangGraph"
              />
            ) : (
              <Grid columns={{minWidth: 280}} gap={3}>
                {SUGGESTIONS.map((s) => (
                  <ClickableCard
                    key={s.heading}
                    label={s.heading}
                    variant="muted"
                    padding={3}
                    isDisabled={Boolean(lock)}
                    onClick={() => {
                      inputRef.current?.focus()
                      inputRef.current?.insertText(s.prompt)
                    }}>
                    <VStack gap={0.5}>
                      <Heading level={4}>{s.heading}</Heading>
                      <Text type="body" color="secondary" size="xsm">
                        {s.body}
                      </Text>
                    </VStack>
                  </ClickableCard>
                ))}
              </Grid>
            )}
          </VStack>
        </LayoutContent>
      }
    />
  )
}
