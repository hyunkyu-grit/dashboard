'use client'

import {HStack, VStack} from '@astryxdesign/core/Layout'
import {Link} from '@astryxdesign/core/Link'
import {List, ListItem} from '@astryxdesign/core/List'
import {Table, pixel, } from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {MISSING} from '@/lib/format'
import {FIT} from '@/src/ui/data/fit'

/* NEWS 의 공용 조각 — **목록 둘 · 표 둘 · 메타 줄 하나.**
 *
 * ★ 틀은 **`List` / `ListItem`**(`astryx build "news reader…"` 가 댄 쪽이 `ai-chat` 이었는데
 *   그건 **채팅 기록**용이라 안 쓴다 — `.claude/CLAUDE.md` 의 「Dense data = rows
 *   (Table, List/Item)」가 이 자리의 규칙이다).
 *
 * ★★ **표가 아니라 목록인 까닭**(옛 판 머리 그대로): 기사 제목이 154자까지 온다. 표 칸은
 *   한 줄로 뻗어 패널을 가로로 밀어내고, 「말줄임 금지」는 자르지 말라는 것이라 긴 글자는
 *   **줄바꿈**으로 받아야 한다.
 * ⚠⚠ `ListItem` 의 `label` 에 **맨 글자(string)를 주면 한 줄로 잘린다**(「A plain string gets
 *   single-line truncation automatically」 — `astryx component ListItem`). 그래서 label 은
 *   늘 `<Text>` 를 싸서 준다. 글자 가드(`tools/check_screens.py`)가 이 자리를 센다.
 */

/* ══ 메타 줄 — 명사로 끝낸다 ═════════════════════════════════════════════════ */
export function MetaRow({items}: {items: readonly (string | null)[]}) {
  const shown = items.filter((t): t is string => !!t)
  return (
    <HStack gap={3} wrap="wrap" vAlign="center">
      {shown.map((t) => (
        <Text key={t} type="supporting" color="secondary">
          {t}
        </Text>
      ))}
    </HStack>
  )
}

/* ══ 기사 목록(속보) ═════════════════════════════════════════════════════════ */
export type StoryView = {
  id: string
  abbr: string
  media: string
  section: string
  hhmm: string | null
  /** 피드의 나라와 기사의 나라가 다른 줄 — 화면이 그 사실을 적는다. */
  movedCc: string | null
  untranslated: boolean
  link: string
  lang: string
  title: string
  koTitle: string | null
  summary: string | null
  koSummary: string | null
}

export function StoryList({stories}: {stories: readonly StoryView[]}) {
  return (
    <List hasDividers density="compact" edge="flush">
      {stories.map((s) => (
        <ListItem
          key={s.id}
          itemKey={s.id}
          label={
            <VStack gap={0.5}>
              <HStack gap={2} wrap="wrap" vAlign="center">
                <Text type="supporting" color="secondary" hasTabularNumbers>
                  {s.abbr}
                </Text>
                <Text type="supporting" color="secondary">
                  {s.media}
                </Text>
                <Text type="supporting" color="secondary">
                  {s.section}
                </Text>
                {/*  시각을 모르는 기사가 넷에 하나다(실측 205건 중 50건) — 0시로 그리지 않는다. */}
                <Text type="supporting" color="secondary" hasTabularNumbers>
                  {s.hhmm ?? MISSING}
                </Text>
                {/*  ⚠ `Badge` 를 안 쓴다 — 이 리포의 규칙은 「Badge = counts only」이고
                     이것들은 **이름표**다(옛 판은 테두리 알약이었다). */}
                {s.movedCc ? (
                  <Text type="supporting" color="secondary">{`${s.movedCc} 피드`}</Text>
                ) : null}
                {s.untranslated ? (
                  <Text type="supporting" color="secondary">
                    번역 없음
                  </Text>
                ) : null}
              </HStack>
              <Link href={s.link} target="_blank" rel="noreferrer" hasUnderline>
                {s.koTitle ?? s.title}
              </Link>
              {/*  ★ 원문을 버리지 않는다 — 번역이 있으면 원문을 아래 작게 둔다. */}
              {s.koTitle != null ? (
                <Text type="supporting" color="secondary">
                  {s.title}
                </Text>
              ) : null}
              {s.koSummary != null ? (
                <Text type="supporting" color="secondary">
                  {s.koSummary}
                </Text>
              ) : s.summary ? (
                <Text type="supporting" color="secondary">
                  {s.summary}
                </Text>
              ) : null}
            </VStack>
          }
        />
      ))}
    </List>
  )
}

/* ══ 모아 둔 글 목록(아카이브) ═══════════════════════════════════════════════ */
export type ArchiveView = {
  url: string
  /** 발행일 + 「쯤」(원천이 날짜를 정확히 안 줄 때). */
  pub: string
  cat: string
  src: string
  srcName: string | null
  tags: readonly string[]
  /** 발행일이 받은 날보다 늦은 줄 — 배지 글자는 「역전 <처음 본 날>」. */
  ahead: string | null
  title: string
}

export function ArchiveList({rows}: {rows: readonly ArchiveView[]}) {
  return (
    <List hasDividers density="compact" edge="flush">
      {rows.map((r) => (
        <ListItem
          key={r.url}
          itemKey={r.url}
          label={
            <VStack gap={0.5}>
              <HStack gap={2} wrap="wrap" vAlign="center">
                <Text type="supporting" color="secondary" hasTabularNumbers>
                  {r.pub}
                </Text>
                <Text type="supporting" color="secondary">
                  {r.cat}
                </Text>
                <Text type="supporting" color="secondary" hasTabularNumbers>
                  {r.src}
                </Text>
                {r.srcName ? (
                  <Text type="supporting" color="secondary">
                    {r.srcName}
                  </Text>
                ) : null}
                {r.tags.map((t) => (
                  <Text key={t} type="supporting" color="secondary">
                    {t}
                  </Text>
                ))}
                {r.ahead ? (
                  <Text type="supporting" color="secondary">{`역전 ${r.ahead}`}</Text>
                ) : null}
              </HStack>
              <Link href={r.url} target="_blank" rel="noreferrer" hasUnderline>
                {r.title}
              </Link>
            </VStack>
          }
        />
      ))}
    </List>
  )
}

/* ══ 원천 건강 — 물어봤나 · 받았나 ═══════════════════════════════════════════ */
export type HealthView = {
  key: string
  id: string
  category: string
  method: string
  rows: string
  publishedMax: string
  lastTry: string
  lastOk: string
  itemsSeen: string
  consecFail: string
  /** 그 원천만 걸러 보는 주소. */
  href: string
}

export function SourceHealth({
  rows,
  errors,
}: {
  rows: readonly HealthView[]
  /** 마지막 오류 — 표 칸은 줄바꿈이 안 되므로 **목록으로 따로** 둔다. */
  errors: readonly {id: string; text: string}[]
}) {
  const txt = (
    key: string,
    header: string,
    w: number,
    pick: (r: HealthView) => string,
    num = false,
  ): TableColumn<HealthView & Record<string, unknown>> => ({
    key,
    header,
    width: pixel(w),
    ...(num ? {align: 'end' as const} : {}),
    renderCell: (r) => <Text hasTabularNumbers={num}>{pick(r)}</Text>,
  })
  const columns: TableColumn<HealthView & Record<string, unknown>>[] = [
    {
      //   원천 이름을 누르면 아카이브가 그 원천만 걸러 본다 — `?src=` 로 주소에 남는다.
      key: 'id',
      header: '원천',
      //  원천 이름은 `aqr` 같은 짧은 열쇠다 — 남는 폭을 가져가면 옆 칸이 1,000px 멀어진다.
      width: pixel(220),
      renderCell: (r) => (
        <Link href={r.href} hasUnderline>
          {r.id}
        </Link>
      ),
    },
    txt('category', '범주', 112, (r) => r.category),
    txt('method', '방법', 96, (r) => r.method),
    txt('rows', '모은 글', 88, (r) => r.rows, true),
    //   ★ 112 → **132** [2026-11-26 레인2 0.2]. 이 셋은 `2026-11-24 09:10`(날 + 시각)을
    //     담는데 잉크가 **~105** 고 112px 칸의 글자 자리는 **89** 다 ⇒ 78칸이 두 줄로
    //     접혔다(넓힌 `check_wrap` 이 처음 집었다 — 앞 판은 이 화면을 안 돌았다).
    //     표가 1,076 / 상자 1,920 이라 넓히는 값이 **공짜**다(남는 자리 844).
    txt('publishedMax', '가장 새 글', 132, (r) => r.publishedMax),
    txt('lastTry', '물어본 때', 132, (r) => r.lastTry),
    txt('lastOk', '받은 때', 132, (r) => r.lastOk),
    txt('itemsSeen', '마지막에 본 수', 128, (r) => r.itemsSeen, true),
    txt('consecFail', '연속 실패', 96, (r) => r.consecFail, true),
  ]
  return (
    <VStack gap={2}>
      <Table<HealthView & Record<string, unknown>>
        data={rows as (HealthView & Record<string, unknown>)[]}
        columns={columns}
        idKey="key"
        density="compact"
        xstyle={FIT.table}
      />
      {errors.length > 0 && (
        <List hasDividers density="compact" edge="flush">
          {errors.map((e) => (
            <ListItem
              key={e.id}
              itemKey={e.id}
              label={
                <VStack gap={0.5}>
                  <Text hasTabularNumbers>{e.id}</Text>
                  <Text type="supporting" color="secondary">
                    {e.text}
                  </Text>
                </VStack>
              }
            />
          ))}
        </List>
      )}
    </VStack>
  )
}

/* ══ 고르는 칩 — 서버가 그리는 **링크**다(클라이언트 자바스크립트 없음) ══════ */
export function Chips({
  label,
  items,
  value,
}: {
  label: string
  items: readonly {key: string; label: string; n: number | null; href: string}[]
  value: string
}) {
  return (
    <HStack gap={2} wrap="wrap" vAlign="center">
      <Text type="supporting" color="secondary">
        {label}
      </Text>
      {items.map((it) => (
        <Link
          key={it.key || '전체'}
          href={it.href}
          aria-current={it.key === value ? 'page' : undefined}
          hasUnderline={it.key === value}
        >
          {/*  ⚠ 이름과 **수를 한 글자로 잇지 않는다** — 옛 판이 수를 제 칸(`sr-tnum`)에
               두었고, 이으면 값 관문이 「잎이 사라졌다」로 잡는다(실측 2026-11-18 · 열넷). */}
          <HStack gap={1} vAlign="center">
            <Text>{it.label}</Text>
            {it.n == null ? null : <Text hasTabularNumbers>{String(it.n)}</Text>}
          </HStack>
        </Link>
      ))}
    </HStack>
  )
}
