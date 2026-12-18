'use client'

import {Badge} from '@astryxdesign/core/Badge'
import {
  ChatMessage,
  ChatMessageBubble,
  ChatMessageMetadata,
  ChatToolCalls,
  type ChatToolCallItem,
} from '@astryxdesign/core/Chat'
import {Collapsible} from '@astryxdesign/core/Collapsible'
import {HStack, VStack} from '@astryxdesign/core/Layout'
import {Markdown} from '@astryxdesign/core/Markdown'
import {Text} from '@astryxdesign/core/Text'

import {CompactTable} from './_Compact'
import {EvidenceRow} from './_Evidence'
import {Feedback} from './_Feedback'
import {DEV_PANEL} from '../../_huginn'
import type {Turn} from './_fold'

/* 한 턴 — **사람이 보는 것**과 **개발 판**이 갈린 자리 [OWNER 2026-12-02].
 *
 * ★★★ **왜 갈랐나.** 앞 판은 한 턴에 열넷을 세웠다: 라우터 이름·모델 자·도구 줄
 *   (날 인자 JSON · 호출마다 지연 ms · 행 수)·신선도 호출·검사 계수(「검사한 수 N ·
 *   지운 수 M」)·「못 받친 것」 넉 줄(그 하나는 **표 이름 서른여덟 개 목록**)·토큰·
 *   돈·가닥 id. 트레이더가 물은 것은 「응찰 강도가 어떻게 달라졌나」 하나다.
 *   ⇒ 그 열넷은 **지워지지 않았다** — 원장에 그대로 남고(`data/evidence/*.json`),
 *     개발 판(`DEV_PANEL`)에서 그대로 보인다. **보는 자리를 갈랐을 뿐이다.**
 *
 * ★ 사람 판의 **순서가 규약이다**: 물음 → 답 → 조밀 표 → **출처 한 줄.**
 *   출처는 **정확히 하나**다 — 앞 판은 서버가 한 줄을 세우고 모델이 답 끝에
 *   `Sources: 스키마.표 …` 를 또 적어서 **두 줄**이었다(프롬프트에서 그 줄을 뺐다).
 *
 * ★★★ **답은 Markdown 으로 그린다.** 앞 판은 글자 그대로 세워서 `**결측 및 한계**`
 *   가 별표까지 화면에 떴다. 그리는 자는 Astryx `Markdown` 이다 — 앱의 타이포
 *   토큰으로 그리고 **HTML 을 끼워 넣을 길이 없다**(React 트리를 짓는다) ⇒ 남의
 *   글을 소독하는 두 번째 코드가 필요 없다.
 *
 * ⛔ **개발 판은 빌드한 서버에서 아예 없다** — `NODE_ENV` 가 코드에서 끊는다
 *   (`_huginn.ts::DEV_PANEL`). 켜는 자리가 env 파일 하나면 같은 폴더의
 *   `next start` 가 그 파일을 같이 읽는다(2026-11-26 에 밟은 그 덫).
 */

/** 사람이 읽는 **출처 한 줄.** 이름표가 붙은 원천만 선다 — `스키마.표` 는 안 쓴다.
 *
 * ★ `freshness` 같은 배관 호출은 `label` 이 없다(서버의 `tools.label_for` 가 표가
 *   아닌 글자에 `null` 을 준다) ⇒ 저절로 빠진다. 「적재 시점을 물어 본 일」은
 *   자료의 출처가 아니다.
 * ★★★ **0줄을 돌려준 원천은 출처가 아니다** (실측 2026-12-02 09:38). 그 턴에서
 *   `auction_result` 가 창 없이 불려 **거절**됐고 `sql_read` 가 53줄로 답을 지었는데,
 *   출처 줄에는 **거절된 쪽의 이름만** 섰다 — 아무것도 안 준 표가 출처로 서고 답을
 *   지은 표는 숨었다. ⇒ 줄을 **준** 원천만 센다.
 * ⚠ 기준일은 **하루 꼴만** 쓴다 — 기간 통계의 `asof` 는 `2026-09-01~2026-12-01`
 *   처럼 구간 글이고, 그것을 「기준」으로 적으면 하루처럼 읽힌다.
 */
export function sourceLine(t: Turn): string {
  const named = (t.sources?.sources ?? []).filter(
    (s) => s.label && (s.rows === null || s.rows === undefined || s.rows > 0),
  )
  if (named.length === 0) {
    return '출처 · 이 답은 표를 읽지 않았습니다'
  }
  const names = [...new Set(named.map((s) => s.label as string))]
  const days = named
    .map((s) => s.asof)
    .filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort()
  const asof = days.length > 0 ? days[days.length - 1] : null
  return `출처 · ${names.join(' · ')}${asof ? ` · 기준 ${asof}` : ''}`
}

/** 답 글의 **그림은 안 싣는다** — 글자만 남긴다 [보안 검토 2026-12-02].
 *
 * ★★★ **왜.** `![](http://남의집/?q=…)` 한 줄이면 브라우저가 **그리는 즉시** 그 주소를
 *   두드린다 — 누르지 않아도 나간다. 답 글은 **모델이 쓴 것**이고 모델은 DB 의 글
 *   (종목명·비고 따위)을 읽는다 ⇒ 자료에 심은 글자가 바깥으로 나가는 길이 된다.
 *   이 데스크의 유일한 바깥 길이 그것이다.
 * ★ 지우지 않는다 — **대체 글(alt)을 그대로 적는다.** 「그림이 있었다」는 사실은
 *   남고, 주소는 안 두드린다. 같은 그림을 같은 자리에서 보려면 그 주소를 사람이
 *   손으로 연다.
 * ⚠ 링크는 그대로 둔다 — **누르는 것은 사람**이고, 답에 선 주소를 못 열면 출처를
 *   따라갈 수가 없다. 가르는 선은 「사람이 하나」와 「브라우저가 하나」다.
 */
const MD_COMPONENTS = {
  image: ({alt, src}: {alt: string; src: string}) => (
    <Text type="supporting" color="secondary">
      {`[그림 · 안 싣는다] ${alt || src}`}
    </Text>
  ),
}

/** 사람 판에 설 표 — **이름표가 붙은 것만** [OWNER 2026-12-02].
 *
 * ★★★ **왜.** `freshness` 는 「그 표가 언제까지 들어왔나」를 묻는 **배관 호출**인데
 *   결과가 표 꼴이라 앞 판이 그것을 사람 화면에 그렸다 — 열이
 *   `table · asof · ageBusinessDays · age · expectLag · lagKind · level` 이고 첫 칸에
 *   **`infomax_API.ktb_auction_result`** 가 적혔다(실측 2026-12-02 09:28, 중복까지
 *   합쳐 **두 번**). 숨긴 표 이름이 그 길로 그대로 다시 나갔다.
 * ★ 가르는 자는 **이름표**다 — 서버의 `tools.label_for` 가 `스키마.표` 가 아닌 글자에
 *   `null` 을 준다(`freshness` 의 출처는 **스키마 이름들**이다). 출처 한 줄과 **같은
 *   자**를 쓴다 ⇒ 「출처에 못 서는 호출은 표도 안 선다」가 한 규칙이 된다.
 */
function shownTables(t: Turn) {
  return t.tables.filter((ev) => Boolean(ev.label))
}

/** 사람 판에 설 오류 — **되돌릴 수 있는 것은 뺀다** [OWNER 2026-12-02].
 *
 * ★★★ 서버가 이미 갈라 놨다: `recoverable: true` 는 **배관 알림**이고
 *   (`duplicate_backstop` · `rows_trimmed` · `history_trimmed` · `max_tokens` ·
 *   `empty_answer_filled` · `ledger_write_failed` …) 답은 그래도 나왔다는 뜻이다.
 *   실측 2026-12-02: 「[duplicate_backstop] 같은 호출이 2번 중복됐다 — 도구를 끄고
 *   가진 결과로 답하게 했다」가 답 **위**에 섰다. 트레이더가 할 수 있는 일이 없다.
 * ★ 남는 것은 **사람이 다음에 할 일이 달라지는 오류**다 — 예산 상한·서버 거절
 *   (BFF 의 `http_402`·`http_429` 는 이 칸이 아예 없다) · `graph_failed`.
 *   ⇒ **새 개념을 안 만든다.** 서버의 칸을 그대로 쓴다.
 */
function shownErrors(t: Turn) {
  return t.errors.filter((e) => e.recoverable !== true)
}

/** 개발 판 — 앞 판이 **사람에게** 보였던 것 전부. 켜져 있을 때만 그린다. */
function DevPanel({turn: t}: {turn: Turn}) {
  const calls: ChatToolCallItem[] = t.tools.map((r) => ({
    key: r.callId,
    name: r.name,
    target: r.target,
    status: r.status,
    duration: r.ms === undefined ? undefined : `${r.ms}ms`,
    /*  ★ [OWNER 2026-12-02] 모델 맥락에서 **뺀 열**도 적는다 — 「왜 모델이 그 열
        얘기를 안 하나」의 답이 이 줄이다. 모델에게는 안 알린 사실이라 **여기 말고는
        원장에만** 있다. */
    node: [
      r.table ? `${r.table}${r.asof ? ` · ${r.asof}` : ''}` : null,
      r.droppedColumns && r.droppedColumns.length > 0
        ? `모델에서 뺀 열 ${r.droppedColumns.join('·')}`
        : null,
    ]
      .filter(Boolean)
      .join(' · ') || undefined,
    stats:
      r.rows === undefined ? undefined : (
        <Text type="supporting" color="secondary">{`${r.rows.toLocaleString('ko-KR')}행`}</Text>
      ),
    errorMessage: r.why,
  }))

  const spend = t.usage.reduce((a, u) => a + u.usd, 0)
  const think = t.usage.reduce((a, u) => a + (u.thinkingTokens ?? 0), 0)
  const models = [...new Set(t.usage.map((u) => u.model))]

  return (
    <Collapsible
      defaultIsOpen={false}
      trigger={
        <Text type="supporting" color="secondary">
          개발 판 · 경로 · 도구 · 검사 · 토큰
        </Text>
      }>
      <VStack gap={2}>
        {t.route ? (
          <HStack gap={2} vAlign="center">
            <Badge label={t.route.label} />
            <Text type="supporting" color="secondary">
              {t.route.via === 'mention' ? '직접 지목' : `라우터 · ${t.route.model ?? ''}`}
            </Text>
          </HStack>
        ) : null}

        {calls.length > 0 ? <ChatToolCalls defaultIsExpanded calls={calls} /> : null}

        {/*  ★ 되돌릴 수 있는 알림 — 사람 판에서 뺀 것들(`shownErrors` 의 까닭). */}
        {t.errors
          .filter((e) => e.recoverable === true)
          .map((e, i) => (
            <Text
              // biome-ignore lint/suspicious/noArrayIndexKey: 끝난 턴은 안 섞인다
              key={`${e.code}${i}`}
              type="supporting"
              color="secondary">
              {`[${e.code}] ${e.message}`}
            </Text>
          ))}

        {/*  ★ 사람 판에 **안 선 표** — 배관 호출의 결과(`freshness` 가 그 자리다).
             지운 것이 아니라 여기로 왔다. */}
        {t.tables
          .filter((ev) => !ev.label)
          .map((ev) => (
            <VStack key={ev.callId} gap={1}>
              <Text type="supporting" color="secondary">
                {ev.title}
              </Text>
              <CompactTable ev={ev} />
            </VStack>
          ))}

        {/*  ★ 올려 탄 사실과 **까닭**. 조용히 비싼 모델로 가지 않는다. */}
        {t.escalate ? (
          <Text type="supporting" color="secondary">
            {`올려 탐: ${t.escalate.from} → ${t.escalate.to} · ${t.escalate.reason}`}
          </Text>
        ) : null}

        {/*  ★ [Q3] 도구가 **이미 셈한** 기계 칸들. 사건이 없으면 아무것도 안 그린다. */}
        {t.evidence && t.evidence.calls.length > 0 ? (
          <EvidenceRow ev={t.evidence} />
        ) : null}

        {t.sources ? (
          <VStack gap={1}>
            <Text type="supporting" color="secondary">
              {t.sources.sources.length === 0
                ? '출처(표): 없음'
                : `출처(표): ${t.sources.sources
                    .map(
                      (s) =>
                        `${s.table}${s.asof ? ` (${s.asof})` : ''}${
                          s.rows === null || s.rows === undefined
                            ? ''
                            : ` ${s.rows.toLocaleString('ko-KR')}행`
                        }`,
                    )
                    .join(' · ')}`}
            </Text>
            <Text type="supporting" color="secondary">
              {`검사한 수 ${t.sources.checked} · 지운 수 ${t.sources.dropped}`}
            </Text>
            {/*  gaps 의 열쇠에 **자리 번호**가 든다 — 끝난 턴은 안 섞이고, 같은 글이
                둘 올 수 있어(같은 수를 두 번 지운 턴) 내용만으로는 안 유일하다. */}
            {t.sources.gaps.map((g, i) => (
              <Text
                // biome-ignore lint/suspicious/noArrayIndexKey: 위 까닭 — 끝난 턴은 안 섞인다
                key={`${g.what}${i}`}
                type="supporting"
                color="secondary">
                {`못 받친 것 · ${g.what}: ${g.reason}`}
              </Text>
            ))}
          </VStack>
        ) : null}

        {t.usage.length > 0 ? (
          <Text type="supporting" color="secondary">
            {`${models.join(' + ')} · 호출 ${t.usage.length}회 · 사고 ${think.toLocaleString('ko-KR')} 토큰 · ${spend.toFixed(4)} USD`}
          </Text>
        ) : null}
      </VStack>
    </Collapsible>
  )
}

/** 한 턴 — 물음 · 답 · 조밀 표 · 출처 한 줄. (개발 판은 맨 아래에 접혀 있다.) */
export function TurnView({turn: t, threadId}: {turn: Turn; threadId: string}) {
  return (
    <>
      <ChatMessage sender="user">
        <ChatMessageBubble>{t.question}</ChatMessageBubble>
      </ChatMessage>

      <ChatMessage sender="assistant">
        {/*  ★ 오류는 **사람의 것**이다 — 예산 상한·서버 거절은 사람이 그 자리에서
             알아야 하고 다음에 무엇을 할지가 달라진다. 개발 판으로 숨기지 않는다.
             열쇠에 **자리 번호**가 든다: 끝난 턴의 오류 줄은 다시 안 섞이고,
             코드와 글이 똑같은 줄이 둘 올 수 있다. */}
        {shownErrors(t).map((e, i) => (
          <ChatMessageBubble
            // biome-ignore lint/suspicious/noArrayIndexKey: 위 까닭 — 끝난 턴은 안 섞인다
            key={`${e.code}${i}`}
            variant="ghost">
            <Text type="body" color="secondary">{e.message}</Text>
          </ChatMessageBubble>
        ))}

        {t.text ? (
          <ChatMessageBubble variant="ghost">
            {/*  ★ 답 안의 제목은 **답 아래**에 든다 ⇒ `h3` 부터 (`headingLevelStart`). */}
            <Markdown headingLevelStart={3} components={MD_COMPONENTS}>
              {t.text}
            </Markdown>
          </ChatMessageBubble>
        ) : null}

        {/*  표는 **`table` 사건에서만** 온다 — 모델이 쓴 글에서 오지 않는다.
             그리고 **이름표가 붙은 것만** 선다(위 `shownTables` 의 까닭). */}
        {shownTables(t).map((ev) => (
          <ChatMessageBubble key={ev.callId} variant="ghost">
            <CompactTable ev={ev} />
          </ChatMessageBubble>
        ))}

        {/*  출처 **한 줄.** 저장된 턴에는 출처 사건이 없으므로 그 사실을 말한다 —
             빈 줄을 세우면 「출처가 없는 답이었다」로 읽힌다. */}
        {t.sources ? (
          <ChatMessageBubble variant="ghost">
            <Text type="supporting" color="secondary">
              {sourceLine(t)}
            </Text>
          </ChatMessageBubble>
        ) : t.fromStore && t.text ? (
          <ChatMessageMetadata
            footer={
              <Text type="supporting" color="secondary">
                저장된 이력 · 표와 출처는 이 턴에 저장되지 않았습니다.
              </Text>
            }
          />
        ) : null}

        {/*  엄지 — 답이 **끝난 뒤에만** 보인다. 도는 중에 누르면 무엇에 누른 것인지
             알 수 없고, 서버도 아직 그 턴을 안 쌓았다. */}
        {t.done && t.text && t.turnIndex !== undefined ? (
          <ChatMessageBubble variant="ghost">
            <Feedback threadId={threadId} turn={t.turnIndex} />
          </ChatMessageBubble>
        ) : null}

        {DEV_PANEL ? (
          <ChatMessageBubble variant="ghost">
            <DevPanel turn={t} />
          </ChatMessageBubble>
        ) : null}
      </ChatMessage>
    </>
  )
}
