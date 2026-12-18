import {HStack} from '@astryxdesign/core/HStack'
import {Text} from '@astryxdesign/core/Text'
import {MISSING} from '@/lib/format'

/* 사실 띠 — 원천이 몇 행인지 · 어디까지인지 · 몇 개가 비었는지.
 *
 * 패널 머리의 출처 줄은 한 줄짜리라 이 수들이 안 들어간다. 「수가 이상할 때 어디를 봐야
 * 하나」가 데스크 도구의 첫 물음이라 표 위에 사실을 깔아 둔다(옛 `cal/_parts::Facts`).
 *
 * ★ `null` 은 **0 이 아니다.** 못 잰 칸은 `-` 한 글자이고 색도 안 준다.
 */
export function Facts({items}: {items: readonly {k: string; v: string | number | null}[]}) {
  return (
    <HStack gap={3} wrap="wrap" vAlign="center">
      {items.map((f) => (
        <HStack key={f.k} gap={1} vAlign="center">
          <Text type="supporting" color="secondary">
            {f.k}
          </Text>
          <Text hasTabularNumbers color={f.v == null ? 'secondary' : undefined}>
            {f.v == null ? MISSING : String(f.v)}
          </Text>
        </HStack>
      ))}
    </HStack>
  )
}
