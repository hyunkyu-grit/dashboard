'use client'

import type React from 'react'
import * as stylex from '@stylexjs/stylex'
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {MISSING} from '@/lib/format'

/* **줄 상세** — 칸에 안 들어가는 사실이 사는 한 자리.
 *
 * [OWNER 2026-11-23] ① 「move the raw issue code to row detail」(기재부 이력표) ②
 * 「one line "외 N건" that opens the full list in the existing event-detail surface」(주 격자).
 * ⇒ 두 쓰임이 같은 모양이라 **창을 하나만** 둔다 — 화면마다 창을 지으면 네 가지 모양이 된다
 * (`CLAUDE.md` 「뜨는 창 부품은 한 벌」).
 *
 * ★ 칸에서 **지우는** 것이 아니라 **옮기는** 것이다. 종목코드는 여전히 화면에 있고, 누르면 선다.
 * ⚠ 넘어오는 것은 **평범한 자료**다(글자 쌍의 배열) — 함수를 넘기면 직렬화를 못 한다.
 */
export type SheetRow = {k: string; v: string | null}

export function Sheet({
  title,
  subtitle,
  rows,
  onClose,
}: {
  title: string
  subtitle?: string
  rows: readonly SheetRow[]
  onClose: () => void
}) {
  return (
    <Dialog isOpen onOpenChange={onClose} width={520}>
      <DialogHeader title={title} subtitle={subtitle} onOpenChange={onClose} />
      <VStack gap={1.5} padding={3}>
        {rows.map((r) => (
          <HStack key={r.k} gap={2} vAlign="center">
            <Text type="supporting" color="secondary">
              {r.k}
            </Text>
            <StackItem size="fill">
              <Text type="supporting" color="secondary">
                {' '}
              </Text>
            </StackItem>
            <Text hasTabularNumbers textWrap="nowrap">
              {r.v == null || r.v === '' ? MISSING : r.v}
            </Text>
          </HStack>
        ))}
      </VStack>
    </Dialog>
  )
}

/* **표가 통째로 뜨는 창** — 「N more」가 여는 자리.
 *
 * [OWNER 2026-11-24] 「opens the same Sheet the weekly grid already uses, showing the
 * full list with the panel's columns」 ⇒ 창도 `Dialog` 로 같고, 안에 **판이 쓰던 표
 * 부품을 그대로** 넣는다. 열 정의를 두 번 적지 않는 것이 요점이다 — 두 번 적으면 한
 * 쪽이 반드시 낡고, 그때 창과 판이 **다른 수**를 보인다.
 *
 * ★ 창은 **굴러도 된다.** 「창에서 스크롤 금지」는 바닥 화면의 규칙이고(`CLAUDE.md`),
 *   이 창은 51줄을 다 보이려고 뜨는 자리라 구르는 것이 제 일이다. 판은 여전히 안 구른다.
 * ⚠ 넘기는 것은 **이미 지어진 표**다(`children`) — 열 배열을 넘기면 `renderCell` 이
 *   따라가야 하고, 그러면 창이 제 서식을 또 갖게 된다.
 */
export function FullSheet({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string
  subtitle?: string
  onClose: () => void
  children: React.ReactNode
}) {
  return (
    <Dialog isOpen onOpenChange={onClose} width={1200}>
      <DialogHeader title={title} subtitle={subtitle} onOpenChange={onClose} />
      <VStack padding={3} xstyle={s.tall}>
        {children}
      </VStack>
    </Dialog>
  )
}

const s = stylex.create({
  //  창 높이의 한도 안에서 구른다 — 51줄이 한 화면에 안 들어간다.
  tall: {maxHeight: '70vh', overflowY: 'auto'},
})
