'use client'

import {useState, type CSSProperties} from 'react'

import {HStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Button} from '@astryxdesign/core/Button'
import {Icon} from '@astryxdesign/core/Icon'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {TextInput} from '@astryxdesign/core/TextInput'
import {HandThumbDownIcon, HandThumbUpIcon} from '@heroicons/react/24/outline'

/* 답 하나에 엄지 하나 (PASS 4 Step 2).
 *
 * ★ 보내는 길은 **BFF 를 지난다**(`/api/huginn/feedback`) — 거기 문지기가 있고
 *   사용자는 BFF 가 박는다. 화면은 사용자를 **모른다**(몸통에 안 담는다).
 *
 * ★★★ **채팅을 막지 않는다.** 실패하면 작은 글 한 줄이고 그걸로 끝이다 — 엄지가 안
 *   눌렸다고 답을 못 읽게 되면 그 단추는 해를 끼친 것이다.
 *
 * ⚠ 되돌리기(두 번째 누르기)는 **덧붙이기**다. 서버가 줄을 하나 더 적고 읽는 쪽이
 *   마지막 줄을 본다 — 화면은 그 사실을 알 필요가 없고, 그냥 보이는 상태만 바꾼다.
 */

/*  줄바꿈 규칙 — 한글은 **낱말 단위로** 끊는다(`keep-all`). 안 그러면 「묵었습니다」가
    두 줄에 쪼개진다. 긴 라틴 토막만 `break-word` 로 접고, 끊는 자리는 `strict` 다.
    ⚠ 단추 글자는 **안 접는다** — 「보내기」가 두 줄이 되면 줄 높이가 흔들린다. */
const wrap: CSSProperties = {
  wordBreak: 'keep-all',
  overflowWrap: 'break-word',
  lineBreak: 'strict',
}
const nowrap: CSSProperties = {...wrap, whiteSpace: 'nowrap'}
/*  한 줄 높이를 **못 박는다.** 단추 둘이든 칸+단추 둘이든 같은 높이여야
    바꿔 끼울 때 답이 안 움직인다. */
const row: CSSProperties = {...wrap, minHeight: 32}

const MAX = 280

type Vote = 1 | -1 | null

export function Feedback({threadId, turn}: {threadId: string; turn: number}) {
  const [vote, setVote] = useState<Vote>(null)
  const [asking, setAsking] = useState(false)
  const [reason, setReason] = useState('')
  const [note, setNote] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const send = async (v: 1 | -1, why?: string) => {
    setBusy(true)
    setNote(null)
    try {
      const r = await fetch('/api/huginn/feedback', {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        cache: 'no-store',
        body: JSON.stringify({threadId, turn, vote: v, reason: why || undefined}),
      })
      if (!r.ok) {
        const body = (await r.json().catch(() => ({}))) as {error?: string}
        /*  까닭을 지어내지 않는다 — 서버가 준 코드를 그대로 보인다. */
        setNote(
          body.error === 'rate_limited'
            ? '잠시 뒤에 다시 눌러 주십시오.'
            : '보내지 못했습니다.',
        )
        return false
      }
      setVote(v)
      return true
    } catch {
      setNote('서버에 닿지 못했습니다.')
      return false
    } finally {
      setBusy(false)
    }
  }

  const thumb = async (v: 1 | -1) => {
    const ok = await send(v)
    /*  엄지를 내린 **뒤에만** 한 줄을 묻는다. 올린 쪽은 물을 것이 없다. */
    setAsking(ok && v === -1)
  }

  /*  ★★★ **한 줄을 바꿔 끼운다 — 쌓지 않는다.**
      대화 목록은 **아래에 붙어 있다**(새 줄이 생기면 위가 올라간다) ⇒ 사유 칸을
      단추 **아래에 쌓으면 답이 밀린다**(실측 2026-11-24: 두 크기 다 **64px**).
      자리를 비워 두는 길도 있지만 답마다 **빈 띠**가 생긴다. 줄을 바꿔 끼우면
      높이가 한 줄로 고정되고 빈 자리도 없다 — 같은 값을 더 싸게 산다. */
  return (
    <HStack gap={1} vAlign="center" style={row}>
      {asking ? (
        <>
          <TextInput
            label="무엇이 아쉬웠는지 한 줄로 (선택)"
            isLabelHidden
            isOptional
            size="sm"
            width={320}
            value={reason}
            placeholder="무엇이 아쉬웠는지 한 줄로 (선택)"
            onChange={(v) => setReason(v.slice(0, MAX))}
            onEnter={() => void submitReason()}
            isDisabled={busy}
          />
          <Button
            label="보내기"
            size="sm"
            variant="secondary"
            isDisabled={busy}
            onClick={() => void submitReason()}
            style={nowrap}
          />
          <Button
            label="건너뛰기"
            size="sm"
            variant="ghost"
            isDisabled={busy}
            onClick={() => {
              setAsking(false)
              setReason('')
            }}
            style={nowrap}
          />
        </>
      ) : (
        <>
          <Tooltip content="도움됨">
            <Button
              label="도움됨"
              isIconOnly
              size="sm"
              variant={vote === 1 ? 'primary' : 'ghost'}
              isDisabled={busy}
              icon={<Icon icon={HandThumbUpIcon} size="sm" />}
              onClick={() => void thumb(1)}
            />
          </Tooltip>
          <Tooltip content="개선 필요">
            <Button
              label="개선 필요"
              isIconOnly
              size="sm"
              variant={vote === -1 ? 'primary' : 'ghost'}
              isDisabled={busy}
              icon={<Icon icon={HandThumbDownIcon} size="sm" />}
              onClick={() => void thumb(-1)}
            />
          </Tooltip>
          {note ? (
            <Text type="supporting" color="secondary" style={wrap}>
              {note}
            </Text>
          ) : null}
        </>
      )}
    </HStack>
  )

  async function submitReason() {
    const text = reason.trim()
    if (!text) {
      setAsking(false)
      return
    }
    /*  ⚠ 같은 턴에 **줄을 하나 더** 적는다(엄지 + 까닭). 서버가 덧붙이기라서
        마지막 줄이 이기고, 그 마지막 줄에 까닭이 담긴다. */
    if (await send(-1, text)) {
      setAsking(false)
      setReason('')
      setNote('고맙습니다.')
    }
  }
}
