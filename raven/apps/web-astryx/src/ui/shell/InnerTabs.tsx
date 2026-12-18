'use client'

/*  ★ 클라이언트 부품이다 — `TabList` 가 `onChange` 를 요구하고 **함수는 서버에서
    클라이언트로 못 건넌다**(실측: `Event handlers cannot be passed to Client Component
    props` 로 500). 상태는 여전히 **주소 쿼리**가 들고 여기선 아무것도 안 들고 있다.
    ⚠ 그래서 `pickView`(서버가 부른다)는 **`views.ts` 에 따로** 산다 — 한 파일에 두면
      `'use client'` 가 파일 전체에 걸려 서버가 그 함수를 못 부른다(실측 500 둘째). */
import {Tab, TabList} from '@astryxdesign/core/TabList'
import type {InnerView} from './views'

/* 안쪽 보기 전환 — [OWNER 2026-11-12 ③] 「4탭 = 상단 4 × **안쪽 패널 전환**」.
 * 셸의 하위 탭과 **같은 부품**(`TabList`)이다 — 같은 일을 하는 두 줄이 다르게 생기면
 * 둘 중 하나는 다른 물건으로 읽힌다. 이동은 `Tab` 의 `href` 가 한다. */
export function InnerTabs({
  base,
  views,
  current,
}: {
  base: string
  views: readonly InnerView[]
  current: string
}) {
  return (
    <TabList value={current} onChange={() => {}} size="sm">
      {views.map((v) => (
        <Tab
          key={v.id}
          value={v.id}
          label={v.label}
          href={v.id === views[0]?.id ? base : `${base}?v=${v.id}`}
        />
      ))}
    </TabList>
  )
}
