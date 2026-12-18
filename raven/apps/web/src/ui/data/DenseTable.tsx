'use client'

/* 빽빽한 목록 — **Astryx `Table` 판.** 옛 `components/curve/DenseList.tsx` 를 대신한다.
 *
 * ── 무엇이 바뀌나 (축 B) ─────────────────────────────────────────────────────
 * 옛 판은 `div` 를 `.cv-row` 한 격자에 올려 표를 **흉내 냈다**. 그래서:
 *   · 열 정렬이 `globals.css` 의 격자 한 줄과 부르는 쪽의 `width` 문자열에 **갈려** 있었고
 *   · 묶음 머리·열 머리·몸통 줄이 **각자** 그 격자를 다시 선언해야 했고
 *   · 실측에서 `curve/credit` 은 **표가 0개**인데 글자(잎)가 314개였다(0단계 §0.2).
 * 새 판은 `Table` 하나다 — 여백·정렬·줄선이 **열 정의 한 곳**에서 나온다.
 *
 * ── 무엇이 안 바뀌나 (축 A) ──────────────────────────────────────────────────
 * 줄·칸·이름표·단위·고를 수 있는 것 전부. 아래 규율도 그대로 옮겼다:
 *   · **여덟에서 멈춘다**(`MAX_SERIES`) — 색이 여덟 칸이고 그 위로는 선끼리 구별이 안 된다.
 *     아홉째는 **끄고 까닭을 단다**(`disabledMessage`) — 조용히 무시하면 「왜 안 켜지지」가 된다.
 *   · **고를 수 없는 줄**(선물 — 이력이 없어 그림에 못 선다)은 체크칸이 **안 선다**.
 *   · 묶음 머리의 **전부 켜기/끄기**와 접기.
 *   · 단위는 **열 머리에** 적는다(칸마다 적지 않는다).
 *
 * ── Astryx 를 어떻게 쓰나 ───────────────────────────────────────────────────
 *   `useTableGroupedRows`  묶음 머리(접기 그림쇠 + 이름 + 수)를 **부품이 그린다**
 *   `pixel()`/`proportional()` 열 폭. ⚠ **폭을 생략하면 「등분 + 60px 하한」**이고 그것은
 *                           2026-11-13 에 재서 막아 둔 그 실패다(체크 열이 벌어진다)
 *   `CheckboxInput`        줄마다. ⛔ `useTableSelection` 은 **안 쓴다** — 그 훅은 머리에
 *                           「전부 고르기」를 **반드시** 세우는데 이 화면의 상한이 여덟이라
 *                           전부 고르기가 **성립하지 않는다**(17줄 중 8). 묶음별 전부 켜기는
 *                           옛 판에도 있었고 그것만 남긴다.
 *   `Text hasTabularNumbers` 수 칸. 옛 `.sr-num`/`.sr-tnum` 자리
 *   ⛔ `maxLines` 를 **쓰지 않는다** — 말줄임 금지(캐논). `textOverflow` 도 기본값 `wrap`.
 */

import { CheckboxInput } from '@astryxdesign/core/CheckboxInput'
import { HStack, StackItem } from '@astryxdesign/core/Layout'
import { Table, pixel, proportional, useTableGroupedRows } from '@astryxdesign/core/Table'
import type { TableColumn } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { Tooltip } from '@astryxdesign/core/Tooltip'
import { useMemo, useState } from 'react'
import { MAX_SERIES, seriesVar } from '../finance/semantics'
import { Panel } from '../shell/Panel'

/** 한 줄. `id` 는 **계열색 지도의 열쇠**이자 고른 것의 신원이다 — 옛 판과 같은 뜻이다. */
export type DenseRow = {
  id: string
  label: string
  /** 수 칸. `null` 은 **못 잰 것**이고 0 이 아니다. */
  cells: readonly (React.ReactNode | null)[]
  /** 이 계열의 마지막 날짜가 탭 기준일과 다르면 그 날짜. */
  staleAt?: string | null
  /** 고를 수 없는 줄(참고용). 체크칸이 **안 선다.** */
  pickable?: boolean
}

export type DenseGroup = {
  id: string
  label: string
  /** 묶음 머리의 짧은 덧말 — 「민평」·「스왑 종가」. */
  note?: string
  /** 고르는 단위가 **줄이 아니라 묶음**일 때(크레딧 — 그림이 섹터마다 한 선이다). */
  pickId?: string
  rows: readonly DenseRow[]
}

export type DenseColumn = {
  label: string
  /** px. **생략하지 마라** — 생략하면 등분이 되어 체크 열이 벌어진다(머리말). */
  width?: number
  /** 열 머리의 한 줄 정의(DEFS-LOCK D1). `Tooltip` 으로 선다. */
  help?: string
}

/** 표가 들고 다니는 한 줄. 묶음 머리는 `kind: 'group'` 으로 들어온다. */
type Item = Record<string, unknown> & {
  rowId: string
  group: string
  label: string
  pickable: boolean
  staleAt: string | null
  cells: readonly (React.ReactNode | null)[]
  pickIndex: number
}

export function DenseTable({
  title,
  source,
  info,
  columns,
  groups,
  checked,
  onToggle,
  actions,
}: {
  title: string
  source?: string
  info?: string
  columns: readonly DenseColumn[]
  groups: readonly DenseGroup[]
  checked: readonly string[]
  onToggle: (id: string) => void
  /** 머리 오른쪽 — 기간 고르개·보기 토글. */
  actions?: React.ReactNode
}) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())
  const full = checked.length >= MAX_SERIES

  const data: Item[] = useMemo(
    () =>
      groups.flatMap((g) =>
        g.rows.map((r) => ({
          rowId: r.id,
          group: g.label,
          label: r.label,
          pickable: r.pickable !== false,
          staleAt: r.staleAt ?? null,
          cells: r.cells,
          //   고른 **차례**가 색을 정한다 — 끄고 켜도 남은 선의 색이 안 바뀐다.
          pickIndex: checked.indexOf(g.pickId ?? r.id),
        })),
      ),
    [groups, checked],
  )

  /** 묶음 머리의 「전부 켜기」가 건드릴 id 들. 묶음 단위로 고르는 탭은 `pickId` 하나다. */
  const idsOf = (g: DenseGroup) =>
    g.pickId ? [g.pickId] : g.rows.filter((r) => r.pickable !== false).map((r) => r.id)

  const grouped = useTableGroupedRows<Item>({
    data,
    groupBy: (it) => it.group,
    collapsedGroups: collapsed,
    onToggleGroup: (key) =>
      setCollapsed((s) => {
        const next = new Set(s)
        if (next.has(key)) next.delete(key)
        else next.add(key)
        return next
      }),
    getRowKey: (it) => it.rowId,
    groupOrder: groups.map((g) => g.label),
    renderGroupHeader: (key) => {
      const g = groups.find((x) => x.label === key)
      if (!g) return key
      const ids = idsOf(g)
      const allOn = ids.length > 0 && ids.every((i) => checked.includes(i))
      /*  묶음 단위로 고르는 탭(크레딧)은 **그림의 선이 묶음마다 하나**다 ⇒ 계열색 점이
          묶음 머리에 선다(줄이 아니라). 색은 **고른 차례**라 목록과 그림이 늘 같다 —
          섹터마다 못 박힌 색을 따로 들고 다니면 둘이 갈리는 날이 온다. */
      const gi = g.pickId ? checked.indexOf(g.pickId) : -1
      return (
        <HStack gap={2} vAlign="center">
          {gi >= 0 && (
            <StackItem
              aria-hidden
              style={{
                width: 8,
                height: 8,
                borderRadius: 'var(--radius-element)',
                background: seriesVar(gi),
              }}
            />
          )}
          <Text type="label" weight="semibold">
            {g.label}
          </Text>
          {g.note && (
            <Text type="supporting" color="secondary">
              {g.note}
            </Text>
          )}
          <StackItem size="fill">
            <Text type="supporting" color="secondary">
              {' '}
            </Text>
          </StackItem>
          <CheckboxInput
            size="sm"
            /*  ★ 이름표가 **두 가지**다 — 고르는 단위가 무엇이냐에 달렸다.
                · 줄 단위 묶음(금리·스프레드): 「전부 켜기/끄기」 — 옛 판의 글자 단추와 같다.
                · 묶음 단위(크레딧): **묶음 이름 그대로**(`통안`·`공사채` …) — 옛 판도
                  머리 체크칸의 `aria-label` 이 묶음 이름이었다. 「전부 끄기」로 적으면
                  일곱 줄의 접근 이름이 **전부 같아져** 어느 섹터인지 못 가린다. */
            label={g.pickId ? g.label : allOn ? '전부 끄기' : '전부 켜기'}
            isLabelHidden={!!g.pickId}
            value={allOn}
            isDisabled={!allOn && ids.some((i) => !checked.includes(i)) && full}
            disabledMessage={`한 번에 ${MAX_SERIES}개까지 — 하나를 끄고 켜라`}
            onChange={() => {
              for (const i of ids) {
                const on = checked.includes(i)
                if (allOn ? on : !on) onToggle(i)
              }
            }}
          />
        </HStack>
      )
    },
  })

  const tableColumns: TableColumn<Item>[] = useMemo(
    () => [
      {
        key: 'pick',
        header: '',
        width: pixel(36),
        renderCell: (it) => {
          if (!it.pickable) return null
          const on = it.pickIndex >= 0
          return (
            <CheckboxInput
              size="sm"
              label={it.label}
              isLabelHidden
              value={on}
              isDisabled={!on && full}
              disabledMessage={`한 번에 ${MAX_SERIES}개까지 — 하나를 끄고 켜라`}
              onChange={() => onToggle(it.rowId)}
            />
          )
        },
      },
      {
        key: 'label',
        header: '이름',
        //   이름은 **줄어들되 안 잘린다** — 말줄임 금지라 하한을 준다.
        width: proportional(1, { minWidth: 104 }),
        renderCell: (it) => (
          <HStack gap={2} vAlign="center">
            {it.pickIndex >= 0 && (
              /*  고른 줄의 **계열색 표식** — 목록과 그림을 잇는 유일한 단서라 축 A 다.
                  옛 판은 줄 왼쪽의 3px 띠였고, 여기서는 이름 앞의 점이다(자리는 축 B).
                  ⚠ 색이 **계열마다 다르므로** 토큰 이름을 프롭으로 줄 수 없다(`StatusDot` 은
                    의미 변형만 받는다) ⇒ Astryx 가 보장하는 `style` 통로를 쓴다
                    (`styling-basics` → `classname-and-style-props`). 값은 **테마 변수**라
                    날 hex 가 아니다. `CUSTOM_CSS.md` 에 적을 CSS 가 아니다 — 파일이 없다. */
              <StackItem
                aria-hidden
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 'var(--radius-element)',
                  background: seriesVar(it.pickIndex),
                }}
              />
            )}
            <Text type="label">{it.label}</Text>
            {it.staleAt && (
              <Text type="supporting" color="secondary">
                {it.staleAt}
              </Text>
            )}
          </HStack>
        ),
      },
      ...columns.map((c, i) => ({
        key: `c${i}`,
        /*  ★★★ **열 머리는 «안 접힌다»** — Astryx 문서가 「Header cells always truncate」라
            못박는다. 이 리포는 말줄임이 **금지**라 접을 수도 자를 수도 없다 ⇒ 남은 길은
            ① 글자를 작게(`supporting`) ② 폭을 **글자가 요구하는 만큼** 주기 둘뿐이다.
            폭은 추측하지 않고 **브라우저에서 재서** 적었다(`docs/rebuild/PATTERNS.md` §열 폭).
            원장: `docs/rebuild/GAPS.md` G5. */
        header: c.help ? (
          //   한 줄 정의(DEFS-LOCK D1)는 **머리 글자 자체**에 붙인다 — 따로 줄을 세우면
          //   표 위에 설명 띠가 하나 더 생기고, 그건 코이핀 어느 화면에도 없다.
          <Tooltip content={c.help}>
            <Text type="supporting" color="secondary" aria-label={`${c.label} — ${c.help}`}>
              {c.label}
            </Text>
          </Tooltip>
        ) : (
          <Text type="supporting" color="secondary">
            {c.label}
          </Text>
        ),
        width: pixel(c.width ?? 72),
        align: 'end' as const,
        renderCell: (it: Item) => {
          const v = it.cells[i]
          return (
            <Text type="label" hasTabularNumbers color={v == null ? 'secondary' : 'primary'}>
              {v ?? '-'}
            </Text>
          )
        },
      })),
    ],
    [columns, full, onToggle],
  )

  return (
    <Panel title={title} source={source} info={info} actions={actions} fill>
      <Table
        data={grouped.data}
        columns={tableColumns}
        idKey={grouped.idKey}
        density="compact"
        dividers="rows"
        plugins={{ grouped: grouped.plugin }}
      />
    </Panel>
  )
}
