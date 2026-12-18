'use client'

import { useMemo, useState } from 'react'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { MISSING } from '@/lib/format'
import type { FiccPanel, FiccRow, HomeBoardData } from '@/lib/home'
import { MOM_DEFAULT } from '@/lib/homefi'
import { FactorGrid, MomTabs } from './FactorGrid'
import { FiccTable } from './FiccTable'
import { GlobalYields } from './GlobalYields'
import { NormChart } from './NormChart'

/* 홈 격자 — [OWNER 2026-11-04 명세] 그대로.
 *
 *   +------------------+------------------------------------+------------------+
 *   | LEFT  (~420px)   | CENTER (flex)                      | RIGHT (~420px)   |
 *   | 1. Fixed Income  | A. Market News (3줄, 0줄로 접힘)    | 4. Credit        |
 *   | 2. Curve and Fly | B. Normalized Chart                | 5. Currency      |
 *   | 3. Spread        +-----------------+------------------+ 6. Commodities   |
 *   |                  | C. FI Factor    | D. Global Yields |                  |
 *   +------------------+-----------------+------------------+------------------+
 *
 * ★ **왜 클라이언트 한 덩이인가.** 「계열은 **아무 패널의** 줄 체크박스로 켠다」가 명세라,
 *   고른 것이 여섯 패널과 가운데 그림에 **같이** 걸린다. 패널마다 제 상태를 들면 같은
 *   줄이 두 자리에서 다르게 켜지고, 그건 화면에서 안 보인다. 고른 것은 **한 곳**에 둔다.
 * ★ 자료는 **서버가 다 읽어서** 넘긴다(`lib/home.ts::homeBoard`). 여기서 파일을 안 읽는다.
 *
 * ── 열이 «바닥까지» 선다 ─────────────────────────────────────────────────────
 * [OWNER 2026-11-04] 「**밑에 비어서도 안 되고, 창을 스크롤해서도 안 되고**」. 실측(1919×908)
 * 앞판은 열마다 빈 바닥이 20 / 219 / 244px 였다 — 패널 여덟이 내용 높이로만 서고 남은
 * 자리를 아무도 안 썼기 때문이다. ⇒ 뿌리를 `h-full` 로 두고 패널이 남는 자리를 **나눠 가진다**.
 * ⚠ 똑같이 나누면 **네 줄짜리 표 밑이 열 줄짜리 표 밑만큼 빈다.** `flex-grow` 를 줄 수에
 *   맞춰 준다 — 줄이 많은 패널이 더 가져가서 빈 자리가 고르게 보인다.
 */

/** 1280px 아래에서는 **한 열**(명세). 본문 폭 = 1280 − 레일 176 − 여백 24 = 1080. */
const ROW = '@home:flex-row'

export function HomeBoard({ data }: { data: HomeBoardData }) {
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set(data.chartDefault))
  const [mom, setMom] = useState<string>(MOM_DEFAULT)
  const [news, setNews] = useState(true)

  const byId = useMemo(() => {
    const m = new Map<string, FiccPanel>()
    for (const p of data.panels) m.set(p.id, p)
    return m
  }, [data.panels])

  /** 켜진 줄 — **패널 차례대로**. 고른 차례로 세우면 색이 날마다 바뀐다. */
  const chosen = useMemo<FiccRow[]>(() => {
    const out: FiccRow[] = []
    for (const p of data.panels) {
      for (const g of p.groups) {
        for (const r of g.rows) if (r.series && picked.has(r.id)) out.push(r)
      }
    }
    return out
  }, [data.panels, picked])

  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  const table = (id: string) => {
    const p = byId.get(id)
    if (!p) return null
    /* 남는 자리를 **줄 수에 맞춰** 가져간다. 묶음 머리도 한 줄이라 같이 센다. */
    const weight = p.groups.reduce((n, g) => n + g.rows.length + 1, 0)
    return (
      <Grow key={id} weight={weight}>
        {/* 머리에 **기준일만** 적는다 — [OWNER 2026-11-12] 「`2026-11-11 · curve_hist.json ·
            govt` 요런것들도 다 없애 · 부연설명 필요없어 · 최대한 깔끔하게」.
            ⚠ 날짜는 **남긴다**: 패널마다 기준일이 다르고(이 파일 머리말) 그걸 안 적으면
              화면이 사흘치를 한 날로 보이게 한다. 출처 파일은 `lib/home.ts` 가 들고 있다. */}
        <Panel title={p.title} source={`${p.asof ?? MISSING}${p.sub ? ` · ${p.sub}` : ''}`}>
          {p.groups.length === 0 ? (
            <EmptyState kind="source-down" what={`${p.title} 덤프 미수신`} source={p.source} />
          ) : (
            <FiccTable panel={p} picked={picked} onToggle={toggle} />
          )}
        </Panel>
      </Grow>
    )
  }

  return (
    <div className="@container h-full min-h-0 min-w-0">
      <div className={`flex min-h-0 min-w-0 flex-col gap-2 @home:h-full ${ROW}`}>
        {/* ── 왼쪽 ~420px ─────────────────────────────────────────────── */}
        <div className="flex min-h-0 min-w-0 flex-[25] flex-col gap-2">
          {table('fi')}
          {table('cf')}
          {table('sp')}
        </div>

        {/* ── 가운데 ──────────────────────────────────────────────────── */}
        <div className="flex min-h-0 min-w-0 flex-[50] flex-col gap-2">
          <Panel title="Market News" source={data.news.asof ?? MISSING}>
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => setNews((v) => !v)}
                aria-expanded={news}
                className="text-label self-end text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]"
              >
                {news ? '접기' : `펴기 ${data.news.lines.length}`}
              </button>
              {news &&
                (data.news.lines.length === 0 ? (
                  <EmptyState kind="source-down" what="속보 미수집" source={data.news.source} />
                ) : (
                  data.news.lines.map((n) => (
                    <a
                      key={n.id}
                      href={n.link}
                      target="_blank"
                      rel="noreferrer"
                      className="text-body flex min-w-0 items-baseline gap-2 hover:underline"
                    >
                      <span className="min-w-0">{n.title}</span>
                      <span className="text-label ml-auto shrink-0 text-[var(--color-fg-muted)]">
                        {n.media}
                      </span>
                      <span className="text-label sr-tnum shrink-0 text-[var(--color-fg-muted)]">
                        {n.hhmm ?? MISSING}
                      </span>
                    </a>
                  ))
                ))}
            </div>
          </Panel>

          {/* 그림이 **남는 자리를 다 가진다** — 홈에서 가장 큰 칸이다(코이핀도 그렇다). */}
          <Grow weight={1}>
            {/* 머리에 아무것도 안 적는다 — 「계열 셋 · 체크박스로 고름」은 **부연설명**이고,
                체크박스는 옆 표에 **보인다**. */}
            <Panel title="Normalized Chart" fill>
              <NormChart rows={chosen} calendars={data.calendars} onDrop={toggle} />
            </Panel>
          </Grow>

          {/* 아래 줄 둘 — 그림 **밑에** 선다(명세). */}
          <div className="flex min-h-0 min-w-0 shrink-0 gap-2">
            <div className="grid min-w-0 flex-1">
              <Panel
                title="FI Factor Heatmap"
                /* 머리 글자 — 날짜 · 조달 · 단위.
                   ⚠ **창 이름(`3M`)은 안 적는다.** 명세는 적으라 했는데, 토글이 바로 옆에서
                     그 글자를 **켜진 칸으로** 보이고 있어 같은 말이 머리에 두 번 선다 —
                     실측(1920)에서 그 한 토막 때문에 머리 글자가 **두 줄로 접혔다**.
                     [OWNER 2026-11-12] 「부연설명 필요없어 · 최대한 깔끔하게」를 따른다. */
                source={
                  data.factors
                    ? `${data.factors.asof ?? MISSING} · 조달 ${data.factors.funding}`
                    : MISSING
                }
                /* 몸통에서 뺀 범례 한 줄이 여기로 왔다. 지운 것이 아니다.
                   단위도 여기 있다 — 머리에 `· bp` 를 더 달면 **한 글자 때문에 줄이 접힌다**
                   (실측 1920). 값이 전부 bp 인 판이라 칸마다 적을 것도 아니다. */
                info="단위 bp · 양수 = 롱 유리 · 농도 = 열 안에서의 크기"
                action={data.factors ? <MomTabs mom={mom} onMom={setMom} /> : undefined}
              >
                {data.factors === null ? (
                  <EmptyState
                    kind="source-down"
                    what="팩터 덤프 미수신"
                    source="curve_hist.json · risk.json"
                  />
                ) : (
                  <FactorGrid board={data.factors} mom={mom} />
                )}
              </Panel>
            </div>
            <div className="grid min-w-0 flex-1">
              <Panel title="Global Yields" source={data.yields.asof ?? MISSING}>
                {data.yields.rows.length === 0 ? (
                  <EmptyState
                    kind="source-down"
                    what="글로벌 커브 덤프 미수신"
                    source={data.yields.source}
                  />
                ) : (
                  <GlobalYields data={data.yields} />
                )}
              </Panel>
            </div>
          </div>
        </div>

        {/* ── 오른쪽 ~420px ───────────────────────────────────────────── */}
        <div className="flex min-h-0 min-w-0 flex-[25] flex-col gap-2">
          {table('cr')}
          {table('fx')}
          {table('cm')}
        </div>
      </div>
    </div>
  )
}

/**
 * 남는 자리를 **나눠 가지는** 칸.
 *
 * `grid` 인 까닭: 자식 하나를 세로로 **늘려야** 하는데 `Panel` 은 제 클래스를 밖에서 못
 * 받는다. 격자 칸은 기본이 `stretch` 라 한 줄짜리 격자가 그 일을 해 준다.
 *
 * `weight` 는 **줄 수**다. `flex-grow` 를 수로 주는 까닭은 CSS 가 내용 높이를 모르기
 * 때문이다 — 화면은 줄 수를 알고 있으므로 거기서 비율을 낸다. 램프 밖 «치수»가 아니라
 * 비율이라 날 px 금지에 걸리지 않는다(`flex-[25]` 와 같은 자리).
 *
 * ★★★ **줄어들 때도 줄 수에 맞춘다 — 2026-11-12.** `flex-shrink` 는 기본이 **1** 이라
 *   열이 넘칠 때 **모든 패널이 같은 px 만큼** 깎인다. 그러면 네 줄짜리 표가 열여섯 줄짜리와
 *   똑같이 깎여서 **먼저 사라진다** — 실제로 BSS 에 6M·9M 을 더해 왼쪽 열이 넘치자
 *   `Fixed Income` 이 **네 줄 중 둘**만 남았다(2026-11-12 실측, 1568폭).
 *   ⇒ `flexShrink` 도 `weight` 로 준다. 그러면 깎이는 **비율**이 패널마다 같아져서
 *     작은 표가 통째로 밀려나지 않는다. 늘 때와 줄 때가 **같은 자**를 쓴다.
 * ⚠ 이것은 「상자 안 스크롤」을 없애지 못한다 — 열이 진짜로 넘치면 누군가는 굴러야 한다
 *   ([OWNER 2026-11-03] 「상자 안 스크롤 유지」 · 창 스크롤만 금지). 정하는 것은
 *   **어느 패널이 얼마나** 구르는가다.
 */
function Grow({ weight = 1, children }: { weight?: number; children: React.ReactNode }) {
  return (
    <div className="grid min-h-0 min-w-0" style={{ flexGrow: weight, flexShrink: weight }}>
      {children}
    </div>
  )
}
