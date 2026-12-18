'use client'

import { DeltaCell } from '@/components/DeltaCell'
import { MISSING, rate } from '@/lib/format'
import type { homeYields } from '@/lib/home'

/* 나라 × 테너 — 코이핀 `082311` 의 `Global Yields` 자리.
 *
 * · 나라 **다섯**. [OWNER 2026-11-04] 「그럼 호주 빼버리자」 — 명세는 일곱이지만
 *   이 리포의 결정이 이긴다(`CLAUDE.md` 「우리가 보는 나라」).
 * · **한국 줄이 맨 위에 고정**되고 그 아래에 굵은 선이 선다(명세). 이 데스크의 나라다.
 * · 수준에는 색을 안 입힌다 — 색은 변화의 것이다(캐논). 변화는 10Y 두 열(bp·%)이고
 *   금리라 `good='down'` 이며 **둘이 같은 색·같은 글리프**를 쓴다.
 *
 * ⚠ **줄마다 기준일이 다르다.** 줄마다 한 원천이라서다(영국=영란은행 · 유로존=ECB ·
 *   일본=재무성 · 미국·한국=블룸버그). 뒤진 줄은 이름 바로 뒤에 기준일을 달고 수를
 *   흐리게 적는다 — 없는 날을 지어내지 않는다. 라벨이 **줄 안에** 서므로 줄 높이는
 *   모든 줄이 같다(라벨이 줄을 밀면 뒤진 나라만 키가 커진다).
 *
 * ── 2026-11-12 · 배치와 글자 ────────────────────────────────────────────────
 * · 열 폭을 **고정한다**(`colgroup` + `table-fixed`). 안 하면 수가 바뀔 때 열이 흔들린다.
 * · 줄 선이 **열 전체**를 지난다 — `sr-table-lined`. 앞서는 첫 칸에서 끊겼다
 *   (까닭은 `HOME_NOW_TABLE_DIAG.md` §②).
 * · **국기를 뺐다**(`components/Flag.tsx` 호출 0). 이름이 이미 나라를 말한다.
 * · 머리·이름이 **파랗지 않다** — 누를 수 없는 글자가 링크처럼 보이던 자리(§③).
 */

/** 열 폭 — 명세. 테너 넷이 남은 **50%** 를 똑같이 나눈다(12.5%씩). */
const W = { name: '24%', tenor: '12.5%', bp: '13%', pct: '13%' } as const

export function GlobalYields({ data }: { data: ReturnType<typeof homeYields> }) {
  if (data.rows.length === 0) return null
  return (
    <table className="sr-table sr-table-lined" aria-label="나라별 테너 수준과 10Y 전일 변화">
      <colgroup>
        <col style={{ width: W.name }} />
        {data.tenors.map((t) => (
          <col key={t} style={{ width: W.tenor }} />
        ))}
        <col style={{ width: W.bp }} />
        <col style={{ width: W.pct }} />
      </colgroup>
      <thead>
        <tr>
          <th scope="col">나라</th>
          {data.tenors.map((t) => (
            <th className="sr-num" key={t} scope="col">
              {t}
            </th>
          ))}
          <th className="sr-num" scope="col">
            {data.deltaHead}
          </th>
          <th className="sr-num" scope="col">
            10Y %
          </th>
        </tr>
      </thead>
      <tbody>
        {data.rows.map((r) => {
          /* 한국 줄을 **눈에 띄게 가른다** — 아래 선을 굵게, 글자를 두껍게. */
          const td = r.home ? 'border-b-[var(--color-line-strong)] text-strong' : ''
          /* 뒤진 줄의 **수를 흐리게** 적는다. 지우거나 비우지 않는다 — 그 값은 참이고,
             참인 수를 숨기면 「그 나라가 없다」로 읽힌다. 흐림이 말하는 것은 「어제 것」이다. */
          const dim = r.behind > 0 ? 'text-[var(--color-fg-muted)]' : ''
          return (
            <tr key={r.id}>
              <th scope="row" className={td}>
                {r.label}
                {/* 기준일 — **뒤진 줄에만**. 다 달면 최신 줄의 날짜가 잡음이 된다.
                    `inline` 이라 줄 높이를 안 밀고, 간격은 램프의 1단계(4px)다. */}
                {r.behind > 0 && r.asof ? (
                  <span className="text-legal sr-tnum ml-1 font-normal text-[var(--color-fg-muted)]">
                    {r.asof.slice(5)}
                  </span>
                ) : null}
              </th>
              {r.cells.map((c) => (
                <td className={`sr-num sr-tnum ${td} ${dim}`} key={c.tenor}>
                  {c.level == null ? MISSING : rate(c.level)}
                </td>
              ))}
              <td className={`sr-num ${td}`}>
                <DeltaCell delta={r.d10} good="down" digits={1} />
              </td>
              {/* 변화율 — bp 열과 **같은 부품**이라 글리프도 색도 저절로 같다. */}
              <td className={`sr-num ${td}`}>
                <DeltaCell delta={r.pct10} good="down" digits={2} />
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
