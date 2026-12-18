/* 아카이브 판 — 날짜별로 쌓인 장전·장마감.
 *
 * [OWNER 2026-11-10] 「상단탭이 장전, 장마감, 아카이브 >> 이게 끝임」
 *                    「나중에는 이렇게 쌓이면 좋겠음」(StockEasy 를 가리키며)
 *
 * 왼쪽에 날짜·판 목록, 오른쪽에 **그날 텔레그램으로 나간 바로 그 글자**.
 * 다시 짓지 않는다 — 다시 지으면 그날 모델이 쓴 문장이 아니라 오늘 지은 문장이 된다.
 *
 * ★ 텔레그램 HTML 을 웹으로 옮기는 자리가 하나 있다. `<b>`·`<a>` 는 그대로 쓰고
 *   `<blockquote expandable>` 만 `<details>` 로 바꾼다 — 텔레그램 전용 속성이라
 *   브라우저가 모른다. 그 밖의 태그는 만들지 않으므로 넣을 것이 없다.
 */
'use client'

import { useState } from 'react'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { EmptyState } from '@/components/EmptyState'
import type { ArchiveEntry } from '@/lib/ficcArchiveTypes'
import { KIND_LABEL } from '@/lib/ficcArchiveTypes'
import { telegramToWeb } from '@/lib/telegramHtml'

export function Archive({ entries }: { entries: ArchiveEntry[] }) {
  const [sel, setSel] = useState(0)
  if (entries.length === 0) {
    return (
      <Panel title="아카이브">
        <EmptyState
          kind="no-data"
          what="브리핑"
          source="imx-brief data/<날짜>/ficc_{pre,post}.html"
          detail="imx-ficc-pre 07:40 · imx-ficc-post 19:00"
        />
      </Panel>
    )
  }
  const cur = entries[Math.min(sel, entries.length - 1)]
  if (!cur) return null   // entries 가 비면 위에서 돌아갔다 — 타입만 좁힌다
  return (
    <PanelGrid>
      <Panel title="날짜" span={1}>
        <div className="flex flex-col">
          {entries.map((e, i) => {
            const on = i === sel
            const bad = e.gate.length > 0
            return (
              <button
                key={`${e.day}-${e.kind}`}
                type="button"
                onClick={() => setSel(i)}
                className={[
                  'flex items-center justify-between gap-2 px-2 py-1 text-left',
                  on
                    ? 'bg-[var(--color-accent-weak)] text-[var(--color-fg)]'
                    : 'text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]',
                ].join(' ')}
              >
                <span className="tabular-nums">{e.day.slice(5)}</span>
                <span>{KIND_LABEL[e.kind]}</span>
                {/* 게이트가 지적한 날은 표시한다 — 글만큼 «검증을 통과했나»가 중요하다 */}
                {bad ? <span title="숫자 게이트 지적">⚠</span> : null}
              </button>
            )
          })}
        </div>
      </Panel>

      <Panel
        title={`${cur.day} · ${KIND_LABEL[cur.kind]}`}
        span={2}
        source={
          cur.numbersTotal > 0
            ? `숫자 ${cur.numbersOk}/${cur.numbersTotal} · 지적 ${cur.gate.length} · ${cur.model}`
            : cur.model
        }
      >
        <div>
          {/* ★ HTML 은 우리가 지었지만 **안의 글자는 LLM 이 바깥 뉴스를 읽고 쓴 것**이다.
              「우리 것이라 안전하다」는 출처 이름으로 판정하는 것이다 — 허용목록을 지난다. */}
          <div
            className="leading-relaxed [&_a]:text-[var(--color-link)] [&_a]:underline"
            // biome-ignore lint/security/noDangerouslySetInnerHtml: `lib/telegramHtml` 의 허용목록을 지난 것만
            dangerouslySetInnerHTML={{ __html: telegramToWeb(cur.html) }}
          />
        </div>
      </Panel>
    </PanelGrid>
  )
}
