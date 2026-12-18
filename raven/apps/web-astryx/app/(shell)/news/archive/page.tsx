import {Button} from '@astryxdesign/core/Button'
import {
  borderVars,
  colorVars,
  radiusVars,
  sizeVars,
  spacingVars,
} from '@astryxdesign/core/theme/tokens.stylex'
import * as stylex from '@stylexjs/stylex'
import {HStack, VStack} from '@astryxdesign/core/Layout'
import {Link} from '@astryxdesign/core/Link'
import {Text} from '@astryxdesign/core/Text'
import {Absent} from '@/src/ui/shell/Absent'
import {Panel} from '@/src/ui/shell/Panel'
import {Facts} from '@/src/ui/data/Facts'
import {MISSING} from '@/lib/format'
import {ARCHIVE_SOURCE, type Query, find, parseQuery, readArchive} from '@/app/(shell)/news/_data'
import {GroupCard} from '../../fx/_GroupCard'
import {ArchiveList, Chips, type ArchiveView} from '../_parts'

/* NEWS › 아카이브 — **「예전 글을 찾는다」** 한 질문.
 *
 * ★ 틀은 **`table-grouped`/`table-page`**(`astryx build "news archive…"` 가 댄 것) + 묶음
 *   카드. 찾기 줄은 **폼 그대로** 둔다 — 서버가 그리고 주소에 조건이 남아서 자바스크립트가
 *   없어도 돌고, 링크로 그 결과를 남한테 보낼 수 있다(옛 판의 그 성질).
 * ⚠ 결과 목록은 **표가 아니다** — 제목이 154자까지 온다(`_parts.tsx` 머리).
 */
export const dynamic = 'force-dynamic'

/*  맨 `input` 한 자리의 꾸밈 — **토큰만** 쓴다(맨 hex·px 는 `astryx-check` 가 막는다). */
const styles = stylex.create({
  q: {
    height: sizeVars['--size-element-md'],
    borderWidth: borderVars['--border-width'],
    borderStyle: 'solid',
    borderColor: colorVars['--color-border'],
    borderRadius: radiusVars['--radius-inner'],
    backgroundColor: colorVars['--color-background-card'],
    color: colorVars['--color-text-primary'],
    paddingInline: spacingVars['--spacing-2'],
  },
})


function hrefOf(q: Query, next: Partial<Query>): string {
  const m = {...q, ...next}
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
      <Panel id="news.stock" title="NEWS › 아카이브" status="empty">
        <Absent
          kind="source-down"
          what="리서치 감시 아카이브 · 모아 둔 글"
          source={ARCHIVE_SOURCE}
        />
      </Panel>
    )
  }

  const found = find(a.rows, q)
  const nameOf = new Map(a.sources.map((s) => [s.id, s.name]))
  const rows: ArchiveView[] = found.rows.map((r) => ({
    url: r.url,
    pub: `${r.pub}${r.approx ? ' 쯤' : ''}`,
    cat: r.cat,
    src: r.src,
    srcName: nameOf.get(r.src) ?? r.src,
    tags: r.tags,
    ahead: r.pub > r.seen ? r.seen : null,
    title: r.title,
  }))

  /*  ⛔ **창고 표의 줄을 짓던 블록을 지웠다**(2026-11-26) — 그 표는 2026-11-20 에
      `admin/data-status?v=recon` 으로 옮겼고(아래 주석) 줄만 남아 **아무도 안 읽었다**.
      `TABLE_WHAT` 지도와 `DbRow` 타입도 이 화면에서는 같이 나간다. */

  return (
    <VStack gap={2} height="100%">
{/*  ⛔ **FIX › 대사로 옮겼다** [OWNER 2026-11-20 2단계] — 수집기가 한 일(받은 기사 ·
     접은 중복 · 걸러진 수)은 운영이다. 자리는 `admin/data-status?v=recon`. */}

      <GroupCard
        id="news.find"
        title="찾기"
        icon="corr"
        summary={`범주 ${a.categories.length} · 원천 ${a.sources.length} · 태그 ${a.tags.length}`}
      >
        <VStack gap={2}>
          <Chips
            label="범주"
            value={q.cat}
            items={[
              {key: '', label: '전체', n: a.items.rows, href: hrefOf(q, {cat: ''})},
              ...a.categories.map((c) => ({
                key: c.id,
                label: c.label,
                n: c.rows,
                href: hrefOf(q, {cat: c.id}),
              })),
            ]}
          />
          <Chips
            label="태그"
            value={q.tag}
            items={[
              {key: '', label: '전체', n: null, href: hrefOf(q, {tag: ''})},
              ...a.tags.map((t) => ({
                key: t.tag,
                label: t.tag,
                n: t.rows,
                href: hrefOf(q, {tag: t.tag}),
              })),
            ]}
          />
          {/*  글자 찾기 — **폼**이라 자바스크립트가 없어도 돈다. 고른 칩을 숨은 칸으로
               같이 보낸다(안 보내면 글자를 치는 순간 범주·태그가 풀린다). */}
          <form method="get" action="/news/archive">
            <HStack gap={2} wrap="wrap" vAlign="center">
              {q.cat && <input type="hidden" name="cat" value={q.cat} />}
              {q.tag && <input type="hidden" name="tag" value={q.tag} />}
              {q.src && <input type="hidden" name="src" value={q.src} />}
              {q.limit !== 60 && <input type="hidden" name="n" value={String(q.limit)} />}
              {/*  ⚠ Astryx `TextInput` 을 **못 쓴다** — 그 부품은 통제형(`value`+`onChange`)이고
                   `name` 이 없다. `name` 이 없으면 GET 폼에 안 실리고, 그러면 이 화면이
                   **자바스크립트 없이 도는 성질**(주소에 조건이 남아 링크로 보낼 수 있다)을
                   잃는다. 그래서 여기만 맨 `input` 이다 — 꾸밈은 토큰으로 준다. */}
              <Text type="supporting" color="secondary">
                <label htmlFor="news-q">글자</label>
              </Text>
              <input
                id="news-q"
                name="q"
                defaultValue={q.q}
                placeholder="제목 · 원천 · 범주 · 태그"
                {...stylex.props(styles.q)}
              />
              <Button type="submit" label="찾기" variant="secondary" size="sm" />
              {(q.cat || q.src || q.tag || q.q) && (
                <Link href="/news/archive" hasUnderline>
                  조건 풀기
                </Link>
              )}
            </HStack>
          </form>
          <Facts
            items={[
              {k: '고른 원천', v: q.src || MISSING},
              {k: '조건에 맞는 글', v: found.total},
              {k: '보이는 줄', v: found.rows.length},
              {k: '안 보이는 줄', v: found.hidden},
              {k: '발행일이 대략', v: found.approx},
              {k: '발행일이 받은 날보다 늦음', v: found.ahead},
            ]}
          />
          {/*  코이핀 `lot` 의 「Displaying 1-9 out of 101 charts」 자리 — 명사로 끝낸다. */}
          {found.hidden > 0 && (
            <HStack gap={1} vAlign="center">
              <Text type="supporting" color="secondary">
                {`${found.total}건 중 1-${found.rows.length}`}
              </Text>
              <Link href={hrefOf(q, {limit: Math.min(813, q.limit + 120)})} hasUnderline>
                120줄 더
              </Link>
            </HStack>
          )}
        </VStack>
      </GroupCard>

      {found.total === 0 ? (
        <Panel id="news.rows" title="모아 둔 글" status="empty">
          <Absent
            kind="no-data"
            what="조건에 맞는 글"
            source={ARCHIVE_SOURCE}
            detail={`쌓인 글 ${a.items.rows} · 조건에 맞는 줄 0`}
          />
        </Panel>
      ) : (
        <GroupCard
          id="news.rows"
          title="모아 둔 글"
          icon="base"
          summary={`${ARCHIVE_SOURCE} · ${found.total}건`}
        >
          <ArchiveList rows={rows} />
        </GroupCard>
      )}
    </VStack>
  )
}
