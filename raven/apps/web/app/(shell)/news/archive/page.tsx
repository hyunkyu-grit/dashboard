import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { MISSING } from '@/lib/format'
import { ARCHIVE_SOURCE, type Query, find, parseQuery, readArchive } from '../_data'
import { ArchiveList, Chips, Facts, MetaRow } from '../_parts'

/* 뉴스 › 아카이브 — **모아 둔 것에서 찾기.**
 *
 * `lib/ia.ts` 의 `news/archive` 다. 자료는 `imx-brief research.db`(SQLite) 와
 * `research/sources.yaml` 이고, Next 가 둘 다 못 읽어서 `scripts/dump_news.py` 가
 * `public/data/news.json` 으로 옮겨 적는다(그 스크립트 머리말에 실측 수가 전부 있다).
 *
 * ── 화면이 이 모양인 까닭 ────────────────────────────────────────────────────
 * ★ **찾기는 서버가 한다.** 칩은 링크(`?cat=`·`?src=`·`?tag=`)이고 글자 찾기는
 *   `<form method="get">` 이다 — 클라이언트 자바스크립트가 0 이고, 고른 상태가 주소에
 *   남아서 그대로 남에게 보낼 수 있다. 셈은 `lib/news.ts::find` 한 곳이다.
 * ★★ **「발행일」과 「들어온 날」은 다른 열이다.** `approx=1` 이 220/813 행이고
 *    `published > first_seen` 인 행이 20행이다(NBER 은 발행호를 **다음 월요일** 날짜로
 *    매긴다). 그래서 목록이 발행일에 `쯤` 을 붙이고, 뒤바뀐 줄에는 그 사실을 적는다.
 * ★ **자른 줄을 세어서 말한다.** 기본 60줄이고 더 보려면 `?n=` 이다. 「60건 중 앞 60」과
 *   「60건 전부」는 다른 말이라 숨은 수를 적는다.
 *
 * ── ★★★ 2026-11-09 — 접힌 원장 넷을 **제 화면으로** 내보냈다 ────────────────────
 * [OWNER 2026-11-09] 「**창에서 스크롤하는거 싫은데**, 양이 너무 많다 > 그러면 상단탭이나
 * 좌측탭에 **양을 늘리면 그만임**」. 실측 2,981px(1440×900) 넘침.
 *
 * `LineageRow` 에 접혀 있던 넷이 **펼쳐져서** 나갔다 — 접기는 길이를 숨기는 것이고 길이
 * 자체를 줄이지 않는다(닫혀 있어도 `<details>` 머리가 쌓인다. 그리고 「원장을 접거나
 * **다른 화면으로**」가 `rules/frontend.md` §세 층의 말이다):
 *     `news/watch`     원천 건강(물어본 때 ≠ 받은 때)
 *     `news/registry`  레지스트리(켜짐·꺼짐) · 탐사(인용에서 찾아낸 집)
 *     `news/feeds`     날짜별 수집물 재고
 * ⇒ 남은 셋이 한 질문이다 — 「무엇이 모여 있고 그중 무엇을 찾나」. **지운 패널 0.**
 * ⚠ 원천을 눌러 걸러 보는 길은 **살아 있다** — `news/watch` 의 원천 이름이 여기로
 *   `?src=` 를 달고 온다. 그 조건은 아래 「조건 풀기」로 푼다.
 */

export const dynamic = 'force-dynamic'

/** 주소를 만드는 자리 한 곳. 칩마다 손으로 조립하면 한 칩이 다른 파라미터를 지운다. */
function hrefOf(q: Query, next: Partial<Query>): string {
  const m = { ...q, ...next }
  const p = new URLSearchParams()
  if (m.cat) p.set('cat', m.cat)
  if (m.src) p.set('src', m.src)
  if (m.tag) p.set('tag', m.tag)
  if (m.q) p.set('q', m.q)
  if (m.limit !== 60) p.set('n', String(m.limit))
  const s = p.toString()
  return s ? `/news/archive?${s}` : '/news/archive'
}

export default async function NewsArchivePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const sp = await searchParams
  const q = parseQuery(sp)
  const a = readArchive()

  if (!a) {
    return (
      <Panel title="뉴스 › 아카이브" status="empty">
        <EmptyState
          kind="source-down"
          what="리서치 감시 아카이브 — 모아 둔 글"
          source={ARCHIVE_SOURCE}
          detail="python scripts/dump_news.py --write"
        />
      </Panel>
    )
  }

  const found = find(a.rows, q)
  const nameOf = new Map(a.sources.map((s) => [s.id, s.name]))

  return (
    <PanelGrid rows={2}>
      {/* ── 재고 ───────────────────────────────────────────────────────────── */}
      <Panel
        span={1}
        title="아카이브 — 무엇이 얼마나 모여 있나"
        /* 파일 **이름만** — 경로째 적으면 머리(높이 고정)에서 세 줄로 접혀 위로 삐져나온다
           (2026-11-11 글자 가드 1440·1920 각 3px). 경로는 덤프 `db.file` 에 그대로 있다. */
        source={`${a.db.file.split('/').pop()} · 덤프 ${a.generated}`}
        status="live"
      >
        <div className="flex flex-col gap-2">
          <Facts
            items={[
              { k: '글', v: a.items.rows },
              { k: '원천', v: a.items.sources },
              { k: '발행일 범위', v: `${a.items.publishedMin} ~ ${a.items.publishedMax}` },
              { k: '들어온 날 범위', v: `${a.items.firstSeenMin} ~ ${a.items.firstSeenMax}` },
              { k: '마지막으로 다시 본 날', v: a.items.lastSeenMax },
              { k: '발행일이 대략인 글', v: a.items.approx },
              { k: '발행일이 받은 날보다 늦은 글', v: a.items.publishedAheadOfFirstSeen },
              { k: '태그 없는 글', v: a.untagged },
            ]}
          />
          <MetaRow items={['본문 미수집 — 링크·제목·날짜만', '발행일 ≠ 들어온 날']} />
          {a.mismatch.length > 0 && (
            <ul className="flex flex-col gap-0.5">
              {a.mismatch.map((m) => (
                <li key={m} className="text-label text-[var(--color-fg)]">
                  대사 어긋남: {m}
                </li>
              ))}
            </ul>
          )}
          <table className="sr-table">
            <thead>
              <tr>
                <th>표</th>
                <th className="sr-num">행</th>
                <th>무엇</th>
              </tr>
            </thead>
            <tbody>
              {a.db.tables.map((t) => (
                <tr key={t.name}>
                  <td className="sr-mono">{t.name}</td>
                  <td className="sr-num">{t.rows.toLocaleString('ko-KR')}</td>
                  <td className="text-[var(--color-fg-muted)]">{TABLE_WHAT[t.name] ?? MISSING}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* ── 찾기 ───────────────────────────────────────────────────────────── */}
      <Panel
        span={2}
        title="찾기"
        source={`범주 ${a.categories.length} · 원천 ${a.sources.length} · 태그 ${a.tags.length}`}
        status="live"
      >
        <div className="flex flex-col gap-2">
          <Chips
            label="범주"
            value={q.cat}
            href={(k) => hrefOf(q, { cat: k })}
            items={[
              { key: '', label: '전체', n: a.items.rows },
              ...a.categories.map((c) => ({ key: c.id, label: c.label, n: c.rows })),
            ]}
          />
          <Chips
            label="태그"
            value={q.tag}
            href={(k) => hrefOf(q, { tag: k })}
            items={[
              { key: '', label: '전체', n: null },
              ...a.tags.map((t) => ({ key: t.tag, label: t.tag, n: t.rows })),
            ]}
          />
          {/* 글자 찾기 — 폼이므로 자바스크립트가 없어도 돈다. 고른 칩을 **숨은 칸으로
              같이 보낸다**(안 보내면 글자를 치는 순간 범주·태그가 풀린다). */}
          <form method="get" action="/news/archive" className="flex flex-wrap items-center gap-2">
            {q.cat && <input type="hidden" name="cat" value={q.cat} />}
            {q.tag && <input type="hidden" name="tag" value={q.tag} />}
            {q.src && <input type="hidden" name="src" value={q.src} />}
            {q.limit !== 60 && <input type="hidden" name="n" value={String(q.limit)} />}
            <label htmlFor="news-q" className="sr-eyebrow">
              글자
            </label>
            <input
              id="news-q"
              name="q"
              defaultValue={q.q}
              placeholder="제목 · 원천 · 범주 · 태그"
              className="rounded-control text-body h-(--row-control) border border-[var(--color-hairline)] bg-[var(--color-control)] px-2"
            />
            <button
              type="submit"
              className="rounded-control text-label h-(--row-control) border border-[var(--color-accent)] px-2 text-[var(--color-accent)]"
            >
              찾기
            </button>
            {(q.cat || q.src || q.tag || q.q) && (
              <a href="/news/archive" className="text-label underline">
                조건 풀기
              </a>
            )}
          </form>
          <Facts
            items={[
              { k: '고른 원천', v: q.src || MISSING },
              { k: '조건에 맞는 글', v: found.total },
              { k: '보이는 줄', v: found.rows.length },
              { k: '안 보이는 줄', v: found.hidden },
              { k: '발행일이 대략', v: found.approx },
              { k: '발행일이 받은 날보다 늦음', v: found.ahead },
            ]}
          />
          {/* 코이핀 `lot` 의 「Displaying 1-9 out of 101 charts」 자리 — 명사로 끝낸다. */}
          {found.hidden > 0 && (
            <p className="text-legal text-[var(--color-fg-muted)]">
              {found.total}건 중 1-{found.rows.length}{' '}
              <a href={hrefOf(q, { limit: Math.min(813, q.limit + 120) })} className="underline">
                120줄 더
              </a>
            </p>
          )}
        </div>
      </Panel>

      {/* ── 결과 ───────────────────────────────────────────────────────────── */}
      <Panel
        title="모아 둔 글"
        source={`${ARCHIVE_SOURCE} · ${found.total}건`}
        status={found.total === 0 ? 'empty' : 'live'}
      >
        {found.total === 0 ? (
          <EmptyState
            kind="no-data"
            what="조건에 맞는 글"
            source={ARCHIVE_SOURCE}
            detail={`쌓인 글 ${a.items.rows} · 조건에 맞는 줄 0`}
          />
        ) : (
          <ArchiveList rows={found.rows} sourceName={(id) => nameOf.get(id) ?? id} />
        )}
      </Panel>
    </PanelGrid>
  )
}

/** 표가 무엇을 들고 있나 — 한 줄. DB 가 말해 주지 않는 것이라 여기 적는다. */
const TABLE_WHAT: Record<string, string> = {
  items: '모은 글 — 링크·제목·날짜만',
  health: '원천마다 물어본 때·받은 때·연속 실패',
  discovery: '인용에서 찾아낸 도메인과 판정',
  kb_queue: '지식베이스로 넘길 대기열',
  prefs: '설정 — 지금은 muted_tags 하나',
}
