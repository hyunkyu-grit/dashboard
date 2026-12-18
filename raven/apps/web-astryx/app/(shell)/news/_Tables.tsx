'use client'

import {Table, pixel, proportional} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {FIT} from '@/src/ui/data/fit'

/* NEWS 의 표 다섯 — **`'use client'` 여야 한다.**
 *
 * ★★★ 실측 2026-11-18: Astryx `Table` 을 **서버 조각에 바로** 두었더니 `news/archive` 와
 *   `news/feeds` 가 **500** 으로 떨어졌다(`news/live` 는 표가 없어 멀쩡했다 — 그래서 한
 *   화면만 고장 난 것처럼 보였다). 그 부품은 안에서 훅을 쓴다 ⇒ 표는 전부 이 파일에 모으고
 *   화면은 **맨 자료만** 넘긴다. 다섯 FICC·GLOBAL 문이 이미 그 꼴이다(`_Tables.tsx`).
 * ⚠ 글자는 **서버가** 짓는다(`MISSING`·자릿수) — 여기서 또 짓지 않는다.
 */
type Row<T> = T & Record<string, unknown>

/** 글자 한 칸 — 수 칸이면 끝으로 붙이고 `tnum` 을 켠다. */
function cell<T>(
  key: string,
  header: string,
  width: number,
  pick: (r: T) => string,
  num = false,
): TableColumn<Row<T>> {
  return {
    key,
    header,
    width: width === 0 ? proportional(1) : pixel(width),
    ...(num ? {align: 'end' as const} : {}),
    renderCell: (r) => <Text hasTabularNumbers={num}>{pick(r)}</Text>,
  }
}

/** 흐린 글자 한 칸 — 까닭·설명처럼 **읽히되 앞서지 않는** 칸. */
function note<T>(key: string, header: string, width: number, pick: (r: T) => string): TableColumn<Row<T>> {
  return {
    key,
    header,
    width: width === 0 ? proportional(1) : pixel(width),
    renderCell: (r) => (
      <Text type="supporting" color="secondary">
        {pick(r)}
      </Text>
    ),
  }
}

/** **목록을 담는 칸** — 파이프로 이은 여럿을 「N곳 · 첫째」로 적고 전체는 말풍선이 든다.
 *  ⚠ 말줄임이 아니다(이 리포 금지) — 수와 첫 항목은 **온 글자**이고, 나머지는 **다른
 *    자리**(말풍선)에 온전히 있다. 칸이 글자를 자르거나 접는 것과 다르다. */
function viaCell<T>(key: string, header: string, width: number,
                    pick: (r: T) => string): TableColumn<Row<T>> {
  return {
    key,
    header,
    width: pixel(width),
    renderCell: (r) => {
      const raw = pick(r)
      const parts = raw.split('|').map((x) => x.trim()).filter(Boolean)
      if (parts.length <= 1) {
        return (
          <Text type="supporting" color="secondary">
            {raw}
          </Text>
        )
      }
      const full = parts.join(' · ')
      return (
        <Tooltip content={full}>
          <Text type="supporting" color="secondary" aria-label={full}>
            {`${parts.length}곳 · ${parts[0]}`}
          </Text>
        </Tooltip>
      )
    },
  }
}

/* ── 아카이브 재고 — research.db 의 표들 ─────────────────────────────────── */
export type DbRow = {key: string; name: string; rows: string; what: string}

export function DbTable({rows}: {rows: readonly DbRow[]}) {
  return (
    <Table<Row<DbRow>>
      data={rows as Row<DbRow>[]}
      idKey="key"
      density="compact"
      columns={[
        cell<DbRow>('name', '표', 136, (r) => r.name),
        cell<DbRow>('rows', '행', 96, (r) => r.rows, true),
        note<DbRow>('what', '무엇', 0, (r) => r.what),
      ]}
      xstyle={FIT.table}
    />
  )
}

/* ── 피드 생사 ──────────────────────────────────────────────────────────── */
export type FeedRow = {
  key: string
  cc: string
  media: string
  section: string
  n: string
  kept: string
  state: string
  newest: string
  note: string
}

export function FeedTable({rows}: {rows: readonly FeedRow[]}) {
  return (
    <Table<Row<FeedRow>>
      data={rows as Row<FeedRow>[]}
      idKey="key"
      density="compact"
      columns={[
        cell<FeedRow>('cc', '나라', 96, (r) => r.cc),
        //   ★ 136 → **348** — 매체 이름이 길다. **잰 수다**: `South China Morning Post` 가
        //     한 줄로 서려면 **321px** 이고(접힌 두 줄의 rect 폭 합) + 칸 여백 24 = 345.
        //     ⚠ 2026-11-26 에 「잉크 ~150」 으로 어림쳐 176 을 줬다가 또 접혔다 —
        //       **어림치지 말고 재라**(`scratchpad/inkmeasure.py`).
        cell<FeedRow>('media', '매체', 348, (r) => r.media),
        cell<FeedRow>('section', '섹션', 112, (r) => r.section),
        //   준 것·남긴 것은 **수준**이다 — 색을 입히지 않는다.
        cell<FeedRow>('n', '준 것', 88, (r) => r.n, true),
        cell<FeedRow>('kept', '남긴 것', 88, (r) => r.kept, true),
        cell<FeedRow>('state', '상태', 112, (r) => r.state),
        //   ★ 136 → **160** — 이 칸은 **초까지** 담는다(`2026-11-26 07:24:37` 잉크 ~130).
        cell<FeedRow>('newest', '가장 새 글', 160, (r) => r.newest),
        note<FeedRow>('note', '적어 둔 것', 0, (r) => r.note),
      ]}
      xstyle={FIT.table}
    />
  )
}

/* ── 날짜별 수집물 재고 ─────────────────────────────────────────────────── */
export type DayRow = {
  key: string
  stamp: string
  items: string
  relevant: string
  translated: string
  brief: string
}

export function DayTable({rows}: {rows: readonly DayRow[]}) {
  return (
    <Table<Row<DayRow>>
      data={rows as Row<DayRow>[]}
      idKey="key"
      density="compact"
      columns={[
        cell<DayRow>('stamp', '날', 112, (r) => r.stamp),
        cell<DayRow>('items', '받은 기사', 104, (r) => r.items, true),
        cell<DayRow>('relevant', '관련', 88, (r) => r.relevant, true),
        cell<DayRow>('translated', '번역됨', 96, (r) => r.translated, true),
        cell<DayRow>('brief', '아침 브리프', 0, (r) => r.brief),
      ]}
      xstyle={FIT.table}
    />
  )
}

/* ── 레지스트리 — 범주별 · 방법별 ───────────────────────────────────────── */
export type RegRow = {key: string; id: string; rows: string; enabled: string}

export function RegTable({head, rows}: {head: string; rows: readonly RegRow[]}) {
  return (
    <Table<Row<RegRow>>
      data={rows as Row<RegRow>[]}
      idKey="key"
      density="compact"
      columns={[
        //  범주·읽는 방법은 **낱말 한둘**이다 — 남는 폭을 가져가면 안 된다(실측 1,696px).
        cell<RegRow>('id', head, 280, (r) => r.id),
        cell<RegRow>('rows', '등록', 88, (r) => r.rows, true),
        cell<RegRow>('enabled', '켜짐', 88, (r) => r.enabled, true),
      ]}
      xstyle={FIT.table}
    />
  )
}

/* ── 탐사 — 인용에서 찾아낸 집 ──────────────────────────────────────────── */
export type DiscRow = {
  key: string
  domain: string
  via: string
  mentions: string
  score: string
  verdict: string
  reason: string
  method: string
  items: string
  newest: string
}

export function DiscTable({rows}: {rows: readonly DiscRow[]}) {
  return (
    <Table<Row<DiscRow>>
      data={rows as Row<DiscRow>[]}
      idKey="key"
      density="compact"
      columns={[
        //   ★ 188 → **212** — 도메인에 접두어가 붙는다(`aggregator:quantocracy.com` ~170).
        cell<DiscRow>('domain', '도메인', 212, (r) => r.domain),
        /*  ★★★ 「어디서」는 **원천 여럿을 파이프로 이은 목록**이다
            (`bis_qr|bis_wp|ecb_blog|fed_feds_notes|…`) — 길이가 줄마다 다르고 **상한이
            없다**. 136 에서 세 줄, 260 에서도 두 줄이었다(실측 2026-11-26) ⇒ **어떤 폭도
            답이 아니다.**
            ⇒ 칸에는 **몇 곳 · 첫 곳**만 적고 전체는 **말풍선과 `aria-label`** 이 든다.
              같은 판의 다른 두 자리가 이미 이 길이다(「막힌 까닭은 목록으로 따로 둔다」 ·
              `SourceHealth` 의 `errors`). 잃는 사실 0. */
        //   ★ **340** — 한 원천만 있는 줄은 `aggregator:quantocracy.com` 처럼 길다
        //     (한 줄 폭 **312** + 여백 24 = 336). 여럿인 줄은 「N곳 · 첫째」라 짧다.
        viaCell<DiscRow>('via', '어디서', 340, (r) => r.via),
        cell<DiscRow>('mentions', '인용', 80, (r) => r.mentions, true),
        cell<DiscRow>('score', '점수', 80, (r) => r.score, true),
        cell<DiscRow>('verdict', '판정', 104, (r) => r.verdict),
        //  까닭은 한 줄 설명이라 **읽을 만큼만** — 나머지를 먹으면 옆 칸이 멀어진다.
        note<DiscRow>('reason', '이유', 360, (r) => r.reason),
        cell<DiscRow>('method', '찾은 길', 112, (r) => r.method),
        cell<DiscRow>('items', '건', 72, (r) => r.items, true),
        cell<DiscRow>('newest', '가장 새 글', 136, (r) => r.newest),
      ]}
      xstyle={FIT.table}
    />
  )
}
