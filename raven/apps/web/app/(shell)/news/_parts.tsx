import Link from 'next/link'
import { MISSING } from '@/lib/format'
import type { ArchiveRow, ArchiveSource, Story } from '@/lib/news'

/* 뉴스 세 화면이 같이 쓰는 조각.
 *
 * `components/` 에 두지 않은 까닭은 캘린더 탭 `cal/_parts.tsx` 머리말과 같다 — 이 조각들은
 * **이 탭의 말투**다. 공용으로 올리면 다른 탭이 끌어 쓰고, 그때 이 탭 사정에 맞춰 고치면
 * 남의 화면이 조용히 바뀐다. 캘린더의 조각을 import 하지 않은 것도 그 때문이다
 * (그 파일이 바로 「넷째 화면이 생기면 그때 올린다」라고 적어 뒀다).
 *
 * App Router 에서 `page`·`route`·`layout` 이 아닌 파일은 라우트가 아니다 — 밑줄은 읽는
 * 사람에게 「여기 들어올 길은 없다」를 말하는 표지다.
 *
 * ★★ 이 탭에 **좋/나쁨 색이 하나도 없다.** 여기 서는 수는 기사 수·빈도·원천 건수이고,
 *    그게 우리에게 좋은 일인지는 포지션을 알아야 한다. 변화분을 그릴 때도 `good='none'`
 *    으로 넘긴다 — 글리프와 숫자는 서고 색만 없다.
 */

/* ══ 사실 띠 ══════════════════════════════════════════════════════════════════
 * 몇 건 들어왔나 · 몇 건 보이나 · 몇 건 못 옮겼나. 「수가 이상할 때 어디를 봐야 하나」가
 * 데스크 도구의 첫 질문이므로 목록 위에 사실을 깔아 둔다.
 *
 * ★ `null` 은 **0 이 아니다.** 못 잰 칸은 `MISSING`(`-`) 한 글자로 비우고 색도 주지 않는다.
 */
export function Facts({ items }: { items: { k: string; v: string | number | null }[] }) {
  return (
    <dl className="flex flex-wrap items-baseline gap-3">
      {items.map((f) => (
        <div key={f.k} className="flex items-baseline gap-1">
          <dt className="text-label text-[var(--color-fg-muted)]">{f.k}</dt>
          <dd className="text-strong sr-tnum">
            {f.v == null ? <span className="text-[var(--color-fg-muted)]">{MISSING}</span> : f.v}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/* ══ 메타 줄 ══════════════════════════════════════════════════════════════════
 *
 * 코이핀의 `Displaying 1-9 out of 101 charts` 자리. **명사로 끝낸다.**
 *
 * [OWNER 2026-11-03] 「건조한 게 낫고 … 코이핀이랑 생긴 거를 거의 카피캣 뜬다고 생각하고
 * 복제」. 앞판의 `Note` 는 「~입니다」로 설명하는 문단이었고 뉴스 세 화면에 **열넷**,
 * 설명하는 `<p>` 가 **넷** 더 있었다. 패널 머리와 표 사이에 여섯 줄이 끼어서, 코이핀 `corp`
 * 가 머리에서 24px 만에 보여 주는 표가 우리 화면에서는 **300px 아래**로 밀렸다
 * (1440 실측 2026-11-03).
 *
 * ⚠ **까닭을 버린 것이 아니다.** 긴 까닭은 **쓰는 자리의 주석**으로 내렸고, 화면에 남는 것은
 *   수와 이름뿐이다. 주석이 코드를 고치는 사람에게 닿고, 수가 보는 사람에게 닿는다.
 * ⚠ 여기 들어오는 글자는 **문장이 아니다.** 「받은 기사 302」는 되고 「받은 기사가
 *   302건입니다」는 안 된다 — 뒤엣것을 넣기 시작하면 `Note` 가 이름만 바꿔 돌아온다.
 */
export function MetaRow({ items }: { items: (string | null)[] }) {
  const shown = items.filter((t): t is string => !!t)
  return (
    <p className="text-legal flex flex-wrap gap-x-3 gap-y-0.5 text-[var(--color-fg-muted)]">
      {shown.map((t) => (
        <span key={t}>{t}</span>
      ))}
    </p>
  )
}

/* ══ 기사 목록 ════════════════════════════════════════════════════════════════
 *
 * ★★ **표가 아니라 목록이다.** `.sr-table td` 는 `white-space: nowrap` 이라 기사 제목이
 *    한 줄로 뻗어 패널을 가로로 밀어낸다. 캐논 「말줄임 금지」는 자르지 말라는 것이고
 *    긴 글자는 **줄바꿈**으로 받아야 한다 — 그래서 제목이 서는 자리는 표를 쓰지 않는다.
 *    (`keep-all` 이 `body` 에서 상속되어 낱말 중간에서는 안 끊긴다.)
 *
 * ★ **원문을 버리지 않는다.** 번역이 있으면 한국어를 크게, 원문을 그 아래 작게 둔다.
 *   번역이 없으면 원문만 서고 「번역 없음」이라고 **말한다** — 비워 두면 「기사가 없다」로
 *   읽힌다.
 *
 * ★ 링크는 **24px 과녁**이다. 글자를 키우지 않고 세로 패딩으로 판정만 넓힌다
 *   (`py-1` = 4px × 2 + 16px 줄높이 = 24px).
 */
export function StoryList({ stories }: { stories: Story[] }) {
  return (
    <ul className="flex flex-col">
      {stories.map((s) => (
        <li
          key={s.id}
          className="flex min-w-0 flex-col gap-0.5 border-b border-[var(--color-hairline)] py-1.5 last:border-b-0"
        >
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-label sr-mono text-[var(--color-fg-secondary)]">{s.abbr}</span>
            <span className="text-label text-[var(--color-fg-muted)]">{s.media}</span>
            <span className="text-label text-[var(--color-fg-muted)]">{s.section}</span>
            {/* 시각을 모르는 기사가 넷에 하나다(실측 205건 중 50건). 0시로 그리지 않는다. */}
            <span className="text-label sr-tnum text-[var(--color-fg-muted)]">
              {s.hhmm ?? MISSING}
            </span>
            {s.moved && (
              /* ★① 피드의 나라와 기사의 나라가 다른 줄. 화면이 그 사실을 적는다 —
                 적지 않으면 「독일 칸에 왜 일본은행이 있나」가 결함처럼 보인다. */
              <span className="text-label rounded-control border border-[var(--color-hairline)] px-1 text-[var(--color-fg-muted)]">
                {s.feedCc} 피드
              </span>
            )}
            {s.koTitle == null && (
              <span className="text-label rounded-control border border-[var(--color-hairline)] px-1 text-[var(--color-fg-muted)]">
                번역 없음
              </span>
            )}
          </div>
          <a
            href={s.link}
            target="_blank"
            rel="noreferrer"
            className="text-body block py-1 underline"
          >
            {s.koTitle ?? s.title}
          </a>
          {s.koTitle != null && (
            <p className="text-label text-[var(--color-fg-secondary)]" lang={s.lang}>
              {s.title}
            </p>
          )}
          {s.koSummary != null ? (
            <p className="text-label text-[var(--color-fg-secondary)]">{s.koSummary}</p>
          ) : s.summary ? (
            <p className="text-label text-[var(--color-fg-secondary)]" lang={s.lang}>
              {s.summary}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  )
}

/* ══ 모아 둔 글 목록 ══════════════════════════════════════════════════════════
 *
 * `StoryList` 와 같은 까닭으로 **표가 아니다** — 제목이 154자까지 온다(실측).
 *
 * ★ 발행일에 `쯤` 을 붙이는 줄이 있다. `approx=1` 은 **원천이 날짜를 정확히 안 준 것**이고
 *   220/813 행이다. 표시를 안 하면 2015-06-08 같은 수가 확정된 날짜처럼 읽힌다.
 * ★ 발행일이 **받은 날보다 늦은** 줄도 표시한다(20행 — NBER 은 발행호를 다음 월요일로
 *   매긴다). 그 줄을 「오늘 들어온 글」로 읽으면 열이 뒤바뀐다. 배지 글자는 「역전 <처음 본
 *   날>」이고, 그게 **문장이 아닌 까닭**은 `rules/frontend.md` §「말투 — 건조하게」다.
 */
export function ArchiveList({
  rows,
  sourceName,
}: {
  rows: ArchiveRow[]
  /** 원천 id → 사람이 읽는 이름. 모르면 id 를 그대로 보인다. */
  sourceName?: (id: string) => string
}) {
  return (
    <ul className="flex flex-col">
      {rows.map((r) => (
        <li
          key={r.url}
          className="flex min-w-0 flex-col gap-0.5 border-b border-[var(--color-hairline)] py-1.5 last:border-b-0"
        >
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-label sr-tnum text-[var(--color-fg-secondary)]">
              {r.pub}
              {r.approx ? ' 쯤' : ''}
            </span>
            <span className="text-label text-[var(--color-fg-muted)]">{r.cat}</span>
            <span className="text-label sr-mono text-[var(--color-fg-muted)]">{r.src}</span>
            {sourceName && (
              <span className="text-label text-[var(--color-fg-muted)]">{sourceName(r.src)}</span>
            )}
            {r.tags.map((t) => (
              <span
                key={t}
                className="text-label rounded-control border border-[var(--color-hairline)] px-1 text-[var(--color-fg-muted)]"
              >
                {t}
              </span>
            ))}
            {r.pub > r.seen && (
              /* 코이핀 식 배지 — **명사로 끝낸다.** 앞판은 「발행일이 받은 날(…)보다
                 늦음」이라는 한 문장이었고 목록에 스무 번 섰다(실측 2026-11-04).
                 뜻은 같다: 왼쪽 발행일이 이 날짜(처음 본 날)보다 뒤다. */
              <span className="text-label rounded-control border border-[var(--color-hairline)] px-1 text-[var(--color-fg-muted)]">
                역전 {r.seen}
              </span>
            )}
          </div>
          <a href={r.url} target="_blank" rel="noreferrer" className="text-body block py-1 underline">
            {r.title}
          </a>
        </li>
      ))}
    </ul>
  )
}

/* ⛔ [job3 2026-11-06] 빈도표(`CountTable`)를 뺐다 — 유일한 소비자
 * `news/sentiment/page.tsx` 가 「지어낸 화면, 연 적이 없다」로 은퇴했다
 * (`docs/DECISIONS.md` 「은퇴 여덟」). */

/* ══ 고르는 칩 ════════════════════════════════════════════════════════════════
 *
 * 서버에서 그리는 링크다 — 클라이언트 자바스크립트가 없다. 고른 것은 `aria-current` 가
 * 말하고, 색은 강조색 하나로만 준다(방향색을 쓰면 「올랐다」로 읽힌다).
 * 과녁은 `--row-control`(32px)으로 24 를 넘긴다.
 */
export function Chips({
  label,
  items,
  value,
  href,
}: {
  label: string
  /** `key: ''` 은 「전체」다. 빈 값을 따로 두지 않으면 고른 것을 **풀 길이 없다**. */
  items: { key: string; label: string; n?: number | null }[]
  value: string
  href: (key: string) => string
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1">
      <span className="sr-eyebrow">{label}</span>
      {items.map((it) => {
        const on = it.key === value
        return (
          <Link
            key={it.key || '(전체)'}
            href={href(it.key)}
            aria-current={on ? 'page' : undefined}
            className={[
              'rounded-control text-label flex items-center gap-1 border px-2',
              on
                ? 'border-[var(--color-accent)] bg-[var(--color-accent-wash)] text-[var(--color-fg)]'
                : 'border-[var(--color-hairline)] text-[var(--color-fg-muted)]',
            ].join(' ')}
            style={{ height: 'var(--row-control)' }}
          >
            {it.label}
            {it.n != null && <span className="sr-tnum">{it.n}</span>}
          </Link>
        )
      })}
    </div>
  )
}

/* ══ 원천 건강 ════════════════════════════════════════════════════════════════
 *
 * ★ 「물어봤나」와 「받았나」를 **다른 열**로 둔다(`last_try` 대 `last_ok`). 하나로 합치면
 *   조용히 죽은 원천이 멀쩡한 것과 같아 보인다 — 이 리포가 사흘 흘린 자리가 그것이다.
 * ★ 오류 글자는 **자르지 않는다.** 어디서 막혔는지가 그 글자 안에 있다.
 */
export function SourceHealth({
  rows,
  href,
  picked,
}: {
  rows: ArchiveSource[]
  /** 원천 id → 그 원천만 걸러 보는 주소. 없으면 글자로만 선다. */
  href?: (id: string) => string
  picked?: string
}) {
  return (
    <div className="flex flex-col gap-2">
      <table className="sr-table sr-table-pick">
        <thead>
          <tr>
            <th>원천</th>
            <th>범주</th>
            <th>방법</th>
            <th className="sr-num">모은 글</th>
            <th>가장 새 글</th>
            <th>물어본 때</th>
            <th>받은 때</th>
            <th className="sr-num">마지막에 본 수</th>
            <th className="sr-num">연속 실패</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id} aria-current={s.id === picked ? 'true' : undefined}>
              <td className="sr-mono">
                {href ? (
                  <Link href={href(s.id)} className="block py-1 underline">
                    {s.id}
                  </Link>
                ) : (
                  s.id
                )}
              </td>
              <td>{s.category}</td>
              <td>{s.method || MISSING}</td>
              <td className="sr-num">{s.rows ?? MISSING}</td>
              <td className="sr-tnum">{s.publishedMax ?? MISSING}</td>
              <td className="sr-tnum">{s.lastTry ?? MISSING}</td>
              <td className="sr-tnum">{s.lastOk ?? MISSING}</td>
              <td className="sr-num">{s.itemsSeen ?? MISSING}</td>
              <td className="sr-num">{s.consecFail ?? MISSING}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.some((s) => s.lastError) && (
        <ul className="flex flex-col gap-1">
          {rows
            .filter((s) => s.lastError)
            .map((s) => (
              <li key={s.id} className="flex min-w-0 flex-col gap-0.5">
                <span className="text-strong sr-mono">{s.id}</span>
                <span className="text-label text-[var(--color-fg-muted)]">{s.lastError}</span>
              </li>
            ))}
        </ul>
      )}
    </div>
  )
}

/* ══ 뺀 것 — `Note` · `Gaps` · `Sources` ══════════════════════════════════════
 *
 * [OWNER 2026-11-03] 「계보는 코이핀처럼」 · `rules/frontend.md` §계보:
 * 「**「이 화면이 못 그리는 것」 접기 패널을 없앤다.** … 남기는 것은 출처 한 줄과 기준일뿐」.
 *
 * 셋 다 **계보를 화면에 세우는** 부품이었다. 코이핀 `corp`·`sprd`·`ecal` 어디에도 그 칸이
 * 없고, 출처는 패널 머리 오른쪽 한 줄(`Panel source`)이 전부다. 그 한 줄은 이미 있으므로
 * 아래에 같은 말을 패널로 또 세울 자리가 없다.
 *
 * ⚠ **할 일 목록 자체는 안 버렸다.** `lib/news.ts` 의 `LIVE_GAPS`·`SENTIMENT_GAPS` 와
 *   덤프의 `absent` 는 그대로 있고, 모으는 자리는 `docs/GAPS.md` 다
 *   ([OWNER 2026-11-09] 「화면에서 빼고 문서로만」).
 *   화면에서 뺀 글은 `docs/removed-panels/sweep2-news-credit.md` 에 통째로 떠 뒀다.
 * ⚠ 되살리고 싶으면 **먼저 코이핀을 열어 그 칸이 저쪽에 있는지 보라.** 없으면 그 칸은
 *   화면이 아니라 원장이고, 원장의 자리는 `docs/GAPS.md` 다.
 */
