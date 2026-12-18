'use client'

import {Badge} from '@astryxdesign/core/Badge'
import {Collapsible} from '@astryxdesign/core/Collapsible'
import {HStack, VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'

/* 답 아래의 **접힌 증거 한 줄** [OWNER Q3 · PASS 5.0].
 *
 * ★★★ 왜. PASS 4.10 의 재고조사에서 찾은 것 — 도구가 **이미 셈해 둔** 기계 칸들
 *   (`assumed`·`tenorsOmitted`·사정 셋)이 화면에 **한 번도 안 나갔다.** 사람은
 *   「3.03% 다」만 보고 그 수가 **휴장일 이월값**이라는 것을, 「통안 커브」를 보고
 *   10Y 가 **빠져 있다**는 것을 알 수가 없었다.
 *
 * ★ 접힌 줄: **기준일과 읽은 표** 하나. 펼친 뒤: 도구 호출 · 가정한 기본값 ·
 *   빠진 테너와 까닭 · 사정(비거래일·구간 밖·구간 거절).
 * ⛔ **칸과 돈은 화면에 안 올린다** [Q3] — 원장에 남는다. 트레이더가 볼 것은
 *   「이 수가 어디서 왔나」이고 「어느 모델이 얼마에 답했나」가 아니다.
 *
 * ⚠ **사건에 없는 것은 그리지 않는다.** 이 파일은 `evidence` 사건의 칸만 읽고
 *   아무것도 **새로 셈하지 않는다** — 셈이 두 자리에 있으면 한 자리가 낡는다.
 * ⚠ 칩마다 툴팁이 붙는다(이 리포의 화면 규율). 접개는 `Collapsible` 의 버튼이라
 *   **키보드로 닿는다** — 손으로 만든 접개를 쓰지 않는다.
 */

export type EvidenceCall = {
  name?: string
  ok?: boolean
  table?: string | null
  asof?: string | null
  rows?: number | null
  assumed?: Record<string, string>
  tenorsOmitted?: {tenors: string[]; reason: string}
  conditions?: Record<string, {what?: string; [k: string]: unknown}>
}

export type EvidenceEv = {
  calls: EvidenceCall[]
  asofDates: string[]
  tables: string[]
  /** [R2] 이 턴이 **앞 턴에서 이어받은** 기준일. 물음이 날짜를 적었으면 없다. */
  carriedAsof?: string
}

/** 사정 칸 이름 → 사람이 읽는 짧은 이름. 글은 **사건이 준 것**을 쓴다. */
const COND_LABEL: Record<string, string> = {
  nonTradingDay: '비거래일',
  outOfRange: '구간 밖',
  rangeRefused: '구간 거절',
}

function Chip({label, why}: {label: string; why: string}) {
  return (
    <Tooltip content={why}>
      <Badge label={label} />
    </Tooltip>
  )
}

export function EvidenceRow({ev}: {ev: EvidenceEv}) {
  const days = ev.asofDates.join(' · ')
  const tables = ev.tables.join(' · ')
  /*  접힌 줄에 쓸 글 — **빈 자리를 지어내지 않는다.** 기준일이 없으면 그렇게 적는다
      (도구가 거절한 턴은 기준일이 없다). */
  const head = [
    /*  ★ [R2] **이어받은 날을 먼저 적는다.** 사람이 「어느 날 얘기인가」를 묻지
        않아도 알아야 한다 — 「10Y 는?」처럼 날짜를 안 적은 턴이 그 자리다. */
    ev.carriedAsof ? `앞 턴에서 이어받은 기준일 ${ev.carriedAsof}` : null,
    days ? `기준일 ${days}` : '기준일 없음(도구가 값을 안 줬다)',
    tables ? `읽은 표 ${tables}` : '읽은 표 없음',
  ]
    .filter(Boolean)
    .join(' · ')

  const omitted = ev.calls.filter((c) => c.tenorsOmitted)
  const assumed = ev.calls.filter((c) => c.assumed)
  const conds = ev.calls.filter((c) => c.conditions)

  return (
    <Collapsible
      trigger={
        <HStack gap={2} vAlign="center">
          <Text type="supporting" color="secondary">
            {head}
          </Text>
          {ev.carriedAsof ? (
            <Chip
              label="날짜 이어받음"
              why={`이 턴은 날짜를 적지 않았으므로 앞 턴이 답한 ${ev.carriedAsof} 을 썼다. 다른 날을 보려면 물음에 날짜를 적으십시오.`}
            />
          ) : null}
          {conds.length > 0 ? (
            <Chip
              label="사정 있음"
              why="이 턴에는 비거래일·구간 밖 같은 사정이 있다. 펼쳐서 보십시오."
            />
          ) : null}
          {omitted.length > 0 ? (
            <Chip
              label="빠진 테너"
              why="그 커브에 없는 테너를 줄에서 뺐다. 0 은 금리가 아니다."
            />
          ) : null}
          {assumed.length > 0 ? (
            <Chip
              label="가정 있음"
              why="도구가 기본값을 골랐다(테너·기간 따위). 펼쳐서 무엇을 가정했는지 보십시오."
            />
          ) : null}
        </HStack>
      }>
      <VStack gap={2}>
        {ev.calls.map((c, i) => (
          <VStack
            // biome-ignore lint/suspicious/noArrayIndexKey: 끝난 턴의 호출 줄은 안 섞인다
            key={`${c.name}${i}`}
            gap={1}>
            <HStack gap={2} vAlign="center">
              <Tooltip content={c.ok ? '이 호출은 자료를 돌려줬다' : '이 호출은 거절됐다'}>
                <Badge label={c.name ?? '도구'} />
              </Tooltip>
              <Text type="supporting" color="secondary">
                {[
                  c.table ?? '표 없음',
                  c.asof ? `기준일 ${c.asof}` : null,
                  typeof c.rows === 'number' ? `${c.rows}줄` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </HStack>

            {c.conditions
              ? Object.entries(c.conditions).map(([k, v]) => (
                  <HStack key={k} gap={2} vAlign="center">
                    <Chip
                      label={COND_LABEL[k] ?? k}
                      why={String(v?.what ?? k)}
                    />
                    <Text type="supporting" color="secondary">
                      {String(v?.what ?? '')}
                    </Text>
                  </HStack>
                ))
              : null}

            {c.tenorsOmitted ? (
              <HStack gap={2} vAlign="center">
                <Chip
                  label={`빠진 테너 ${c.tenorsOmitted.tenors.join('·')}`}
                  why={c.tenorsOmitted.reason}
                />
                <Text type="supporting" color="secondary">
                  {c.tenorsOmitted.reason}
                </Text>
              </HStack>
            ) : null}

            {c.assumed
              ? Object.entries(c.assumed).map(([k, v]) => (
                  <HStack key={k} gap={2} vAlign="center">
                    <Chip label={`가정 ${k}`} why={String(v)} />
                    <Text type="supporting" color="secondary">
                      {String(v)}
                    </Text>
                  </HStack>
                ))
              : null}
          </VStack>
        ))}
      </VStack>
    </Collapsible>
  )
}
