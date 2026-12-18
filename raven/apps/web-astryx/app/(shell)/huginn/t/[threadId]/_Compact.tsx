'use client'

import {Card} from '@astryxdesign/core/Card'
import {Collapsible} from '@astryxdesign/core/Collapsible'
import {VStack} from '@astryxdesign/core/Layout'
import {proportional, Table, type TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'

import {MISSING, signed} from '@/lib/format'
import {ChgCell} from '@/src/ui/data/ChgCell'
import {Absent} from '@/src/ui/shell/Absent'
import type {TableEv, TableShape} from './_fold'

/* 대화의 **조밀 표** — 물음의 모양으로 접은 표 [OWNER 2026-12-02].
 *
 * ★★★ **날 질의 결과를 그대로 세우지 않는다.** 앞 판은 도구가 돌려준 행을 열 하나
 *   빠짐없이 그렸다 ⇒ 입찰 한 물음에 **열 열셋 · 줄 스물다섯**이 섰고, 그 가운데
 *   `기관수` 는 **스물다섯 줄 전부 `null`** 이었다(실측, 가닥 `…08-41-21_bwyf`).
 *   사람이 「응찰 강도가 어떻게 달라졌나」를 그 표에서 읽을 수가 없다.
 *
 * ★ 접는 규칙은 둘이고, **둘 다 자료가 정한다**:
 *     ① **전부 빈 열은 뺀다** — 어느 표에서나. 빈 열은 「0」이 아니라 「없다」이고,
 *        자리만 먹으면서 사람에게 「0 인가?」를 묻게 만든다.
 *     ② **꼴이 있으면 묶음마다 한 줄**(`shape`) — 최신 날 · 값 · 직전 대비 변화 ·
 *        기준 수준. 꼴은 **서버가** 준다(`tools.shape_of`) — 어느 열이 값이고 어느
 *        열이 묶음인가는 **표의 뜻**이라 화면이 짐작하면 조용히 틀린 열을 고른다.
 *   ⇒ 꼴이 없는 표는 ① 만 받는다. 꼴을 더하는 것은 서버의 한 줄이다.
 *
 * ★★★ 변화는 **Raven 색 규약**을 탄다 — `ChgCell` 이 그 한 자리다(`good` 이 축을
 *   정한다: 응찰률은 `up`, 금리·스프레드는 `down`). 색을 여기서 다시 고르지 않는다.
 *
 * ★ **날 줄은 버리지 않는다** — 아래 접개에 그대로 있다(기본은 접혀 있다). 지운 것이
 *   아니라 **먼저 보일 것을 골랐다**는 뜻이고, 셈을 의심하는 사람이 바로 펼친다.
 */

type Row = Record<string, unknown>

/** 숫자로 읽히면 수, 아니면 `null`. **0 으로 메우지 않는다.** */
function num(v: unknown): number | null {
  if (typeof v === 'number') {
    return Number.isFinite(v) ? v : null
  }
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }
  return null
}

/** 소수 자리 수. 변화의 자리를 **두 밑값에서** 받는다 — 멋대로 1자리로 깎지 않는다. */
function decimals(n: number): number {
  const s = String(n)
  const i = s.indexOf('.')
  return i < 0 ? 0 : Math.min(3, s.length - i - 1)
}

/** **전부 빈 열을 뺀 열 이름들.** 한 줄이라도 값이 있으면 남는다. */
export function usedColumns(
  columns: readonly string[],
  rows: ReadonlyArray<Row>,
): string[] {
  return columns.filter((c) =>
    rows.some((r) => r[c] !== null && r[c] !== undefined && r[c] !== ''),
  )
}

export type CompactRow = {
  group: string
  date: string
  value: number | null
  /** 그 묶음의 **직전 줄** 대비. 줄이 하나뿐인 묶음은 `null` — 0 이 아니다. */
  change: number | null
  level: number | null
  /** 값의 **분모**(입찰금액). 꼴이 안 적으면 `null` 이고 열이 안 선다. */
  size: number | null
}

/** 묶음마다 한 줄 — 최신 날 · 값 · 직전 대비 변화 · 기준 수준.
 *
 * ⚠ 묶음 칸이 빈 줄은 **뺀다**(입찰표의 교환·매입 줄이 그렇다 — `만기물` 이 `NULL`).
 *   거기에 「(없음)」 묶음을 만들면 없는 만기물을 지어내는 것이다.
 */
export function compactRows(
  rows: ReadonlyArray<Row>,
  shape: TableShape,
): CompactRow[] {
  const by = new Map<string, Row[]>()
  for (const r of rows) {
    const g = r[shape.group]
    if (g === null || g === undefined || g === '') {
      continue
    }
    const key = String(g)
    const bucket = by.get(key)
    if (bucket) {
      bucket.push(r)
    } else {
      by.set(key, [r])
    }
  }
  const out: CompactRow[] = []
  for (const [group, bucket] of by) {
    /*  날짜는 `YYYY-MM-DD` 글자라 글자순 = 날짜순이다. 최신이 앞으로. */
    const sorted = [...bucket].sort((a, b) =>
      String(b[shape.date] ?? '').localeCompare(String(a[shape.date] ?? '')),
    )
    const cur = sorted[0]
    const prev = sorted[1]
    const v = num(cur[shape.value])
    const pv = prev ? num(prev[shape.value]) : null
    out.push({
      group,
      date: String(cur[shape.date] ?? ''),
      value: v,
      change:
        v === null || pv === null
          ? null
          : Number((v - pv).toFixed(Math.max(decimals(v), decimals(pv)))),
      level: shape.level ? num(cur[shape.level]) : null,
      size: shape.size ? num(cur[shape.size]) : null,
    })
  }
  /*  최신 날이 위 — 같은 날이면 묶음 이름으로 (순서가 흔들리면 새로 그릴 때 줄이 뛴다). */
  out.sort((a, b) => b.date.localeCompare(a.date) || a.group.localeCompare(b.group))
  return out
}

/** 수 하나를 자리 맞춰. 빠진 값은 **`-`** 다 — 0 으로 적지 않는다. */
export function cell(v: unknown): string {
  if (v === null || v === undefined) {
    return MISSING
  }
  if (typeof v === 'number') {
    return Number.isInteger(v) ? v.toLocaleString('ko-KR') : v.toString()
  }
  return String(v)
}

function rawColumns(ev: TableEv): Array<TableColumn<Row>> {
  return ev.columns.map((key) => ({
    key,
    header: key,
    renderCell: (item: Row) => cell(item[key]),
  }))
}

/** 빈 열만 뺀 날 표의 열. */
function trimmedColumns(ev: TableEv): Array<TableColumn<Row>> {
  const keep = new Set(usedColumns(ev.columns, ev.rows))
  return rawColumns(ev).filter((c) => keep.has(c.key))
}

/*  조밀 표의 **열 폭** — 여섯 열이 555px 상자에 들어가야 한다 [실측 2026-12-02].
 *
 * ★★★ Astryx 의 바닥이 **둘**이다: 폭을 **안 주면 60px**, `proportional(...)` 을
 *   주면 **120px**. 그래서 한 열에만 폭을 주면 그 열이 단위를 밀어 올려
 *   **표가 상자를 넘는다** — 실측 두 번: `minWidth:108` → 648px ·
 *   `proportional(1.25)` → 600px (둘 다 상자 555 를 넘어 **가로로 굴렀다**).
 * ⇒ 여섯을 **다** 적어 바닥을 이쪽이 쥔다. 몫 합이 6.3 이라
 *   555 ÷ 6.3 = 88 · 변화 열 114. 바닥은 글자가 실제로 먹는 폭보다 낮게 둔다
 *   (바닥이 높으면 그것이 다시 단위를 민다 — 위의 그 사고다).
 * ⚠ 고칠 때는 **재고** 고친다: 머리글 잘림 0 · 표 폭 ≤ 상자 폭 · 창 가로 0.
 */
const W_CELL = proportional(1, {minWidth: 64})
//  ⚠ 날짜(`2026-11-30`)는 **한 줄에 들어가야** 한다 — 88px 에서 두 줄로
//    접혔다(실측). 잘리는 것은 아니지만 줄 키가 들쭉날쭉해진다.
const W_DATE = proportional(1.2, {minWidth: 80})
const W_CHANGE = proportional(1.3, {minWidth: 84})

function shapedColumns(shape: TableShape): Array<TableColumn<CompactRow>> {
  const digits = shape.unit === '%p' ? 1 : 2
  const cols: Array<TableColumn<CompactRow>> = [
    {key: 'group', header: shape.group, width: W_CELL,
     renderCell: (r) => r.group},
    {key: 'date', header: '기준일', width: W_DATE,
     renderCell: (r) => r.date || MISSING},
    {
      key: 'value',
      header: shape.value,
      align: 'end',
      width: W_CELL,
      renderCell: (r) => cell(r.value),
    },
    {
      key: 'change',
      header: `직전 대비${shape.unit ? ` (${shape.unit})` : ''}`,
      align: 'end',
      /*  ★ 머리글 `직전 대비 (%p)` 가 **가장 길다**(102px) ⇒ 몫을 1.3 으로.
          ⚠ 머리글을 줄여서 풀지 않았다 — 단위를 떼면 `+70.2` 가 무슨 수인지
            사라진다(「단위는 칸이 아니라 머리글에」가 이 리포의 규약). */
      width: W_CHANGE,
      renderCell: (r) => (
        <ChgCell
          abs={r.change}
          absText={
            r.change === null
              ? MISSING
              : `${r.change > 0 ? '+' : ''}${signed(r.change, digits)}`
          }
          good={shape.good ?? 'up'}
        />
      ),
    },
  ]
  if (shape.level) {
    cols.push({
      key: 'level',
      header: shape.level,
      align: 'end',
      width: W_CELL,
      renderCell: (r) => cell(r.level),
    })
  }
  /*  ★ 분모를 **같은 줄에** 세운다 [OWNER 2026-12-02 11:1x] — 응찰률만 보면
      「11-30 2년물 377.5%」가 수요 폭발로 읽히는데, 그날 입찰금액이 2,000억원
      (10-06 은 21,000억원)이다. 비율과 분모는 **같이 읽어야** 뜻이 선다.
      ⚠ 머리글은 **열 이름 그대로**다 — 단위를 적지 않는다. 같은 꼴을 쓰는 두 표의
        단위가 다르다(`입찰금액` 억원 ↔ `발행예정액` 백만원). 한 글자로 둘을 적으면
        한쪽이 거짓이 된다.
      ⚠ 폭은 **재서** 들였다 — 위 `W_CELL` 머리말의 실측이 그 증거다. */
  if (shape.size) {
    cols.push({
      key: 'size',
      header: shape.size,
      align: 'end',
      width: W_CELL,
      renderCell: (r) => cell(r.size),
    })
  }
  return cols
}

/** 한 도구 결과 — **조밀 표 하나 + 접힌 날 줄.** */
export function CompactTable({ev}: {ev: TableEv}) {
  if (ev.rows.length === 0) {
    /*  ⚠ 빈 표를 그리지 않는다. 「닿지 못했다」와 「자료가 없다」는 다른 말이다. */
    return <Absent kind="no-data" what={ev.label ?? '조회 결과'} />
  }
  const shaped = ev.shape ? compactRows(ev.rows, ev.shape) : null
  return (
    <VStack gap={1}>
      <Card padding={0}>
        {shaped && shaped.length > 0 && ev.shape ? (
          <Table
            data={shaped}
            columns={shapedColumns(ev.shape)}
            density="compact"
            dividers="rows"
          />
        ) : (
          <Table
            data={ev.rows as Row[]}
            columns={trimmedColumns(ev)}
            density="compact"
            dividers="rows"
          />
        )}
      </Card>
      {/*  ★ 날 줄은 **접혀 있다.** 접개는 `Collapsible` 의 버튼이라 키보드로 닿는다. */}
      <Collapsible
        defaultIsOpen={false}
        trigger={
          <Text type="supporting" color="secondary">
            {`원본 ${ev.rows.length.toLocaleString('ko-KR')}줄 · 열 ${ev.columns.length}`}
          </Text>
        }>
        <Card padding={0}>
          <Table
            data={ev.rows as Row[]}
            columns={rawColumns(ev)}
            density="compact"
            dividers="rows"
          />
        </Card>
      </Collapsible>
    </VStack>
  )
}
