'use client'

import {CheckboxInput} from '@astryxdesign/core/CheckboxInput'
import {HStack} from '@astryxdesign/core/HStack'
import {StackItem} from '@astryxdesign/core/Layout'
import * as stylex from '@stylexjs/stylex'
import {Table, pixel, proportional, useTableGroupedRows} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {useMemo, useState} from 'react'
import type {FiccPanel, FiccRow} from '@/lib/home'
import {type NumKind, W, pxDigitsOf} from './_cells'
import {Chg, Lvl} from './_cellsUI'

/* 홈의 표 패널 — 옛 판의 **열 구성과 글자를 그대로** 옮기고 그릇만 Astryx `Table` 로.
 *
 * 열: [체크] 이름 | 덧열들 | 수준 | {deltaHead} | (%)
 * ★★★ **묶음이 둘 이상이면 표는 «하나»이고 묶음 이름은 «줄»이다 [OWNER 2026-11-23].**
 *   앞 판은 묶음마다 `<Table>` 을 열었고(옛 판의 `<tbody>` 반복 그대로) 그래서 한 패널
 *   안에 **머리줄이 두 번** 섰다 — `Curve and Fly` 의 「Fly 수준 변화bp %」 ·
 *   `Spread` 의 「FSW IRS−선물 수준 변화bp %」. 열 이름은 한 번만 적고, 묶음 이름은
 *   **전폭 구역 줄**로 내린다(`useTableGroupedRows` — Astryx 의 제 부품이다).
 *   ⚠ 묶음이 **하나뿐인** 패널은 그대로 둔다 — 거기선 되풀이가 없고, 묶음 이름이
 *     첫 열의 머리를 겸하는 것이 옛 판과 같은 글자다(구역 줄을 넣으면 줄만 하나 는다).
 *   ⚠ 값 명세가 표를 「머리줄 서명」으로 집으므로 **이 변경은 등록된 규칙 변경**이다
 *     (`docs/RULE_CHANGES.md` 2026-11-23 · 수는 한 글자도 안 바뀐다).
 * ★ 체크박스는 **계열이 있는 줄에만** — 눌러도 아무 일이 안 나는 체크는 화면이 하는 거짓말이다.
 *
 * ★★★ **열 폭을 못 박는다 (2026-11-20).** Astryx `Table` 의 열 기본값은 `proportional`
 *   이고 **최소가 132px** 다 ⇒ 네 열짜리 표가 **560px** 를 요구해서 곁열(360)에서 가로로
 *   226px 이 잘렸다(실측: 「변화 bp」와 「%」가 카드 밖에 있었다 — 값은 DOM 에 있어서
 *   **값 관문은 초록이었다**). 수는 `+0.22`·`3.641%` 라 72px 면 남는다.
 *   ⚠ 2026-11-24 에 **이름 열만 유연**해졌다(`proportional`) — 수 열은 그대로 못 박혀
 *   있고, 남는 폭을 이름이 받아 표가 카드를 채운다. 그래서 `FIT.table`(`fit-content`)은
 *   **뗐다** — 그 자가 표를 왼쪽에 몰아 마지막 수 열의 끝이 패널마다 달랐다.
 */

/** 묶음 이름이 구역 줄로 내려간 뒤, 이름 열에 서는 가장 긴 글자는 **줄 이름**이다
 *  (`캐피탈채 AA-` 85 · `천연가스` 59). 폭은 `_cells.W` 한 곳에서 온다. */

/** 꺾쇠가 앉는 자리 — 구역 줄의 글자는 이 **뒤에서** 시작한다. */
const CARET = stylex.create({slot: {width: 24, flexShrink: 0}})

/** 열 머리 — **단위는 머리에 산다** [OWNER 2026-11-23]. 값 칸에는 꼬리를 안 붙인다.
 *  `수준 (%)` · `수준 (bp)` · `Chg (bp)` · `Chg` · `%` — 이름은 모든 패널에서 같다. */
/** 머리에 넣는 단위는 **짧은 둘뿐**이다.
 *
 *  실측 2026-11-23: 환율·원자재 줄의 `deltaUnit` 은 `달러당 현지통화`·`달러/배럴` 같은
 *  **문장**이다. 그대로 머리에 넣으니 머리 칸이 `80 ← 146` 으로 넘쳐 가로 막대가 섰다.
 *  긴 단위는 패널 ⓘ 와 줄 이름이 이미 말한다(`USDKRW` 가 곧 단위다) ⇒ 머리는 `Chg` 다. */
const SHORT_UNITS: ReadonlySet<string> = new Set(['bp', '%'])

function levelHead(unit: string): string {
  return SHORT_UNITS.has(unit) ? `수준 (${unit})` : '수준'
}
function chgHead(unit: string): string {
  return SHORT_UNITS.has(unit) ? `Chg (${unit})` : 'Chg'
}
/** 줄의 `kind` → 자리수 종류. 금리 3 · bp 1 · 가격/환율은 **종목마다**(`pxDigitsOf`). */
function kindOf(r: FiccRow): NumKind {
  return r.kind === 'rate' ? 'rate' : r.kind === 'bp' ? 'bp' : 'px'
}

/** 이 줄의 자리수 — `px` 일 때만 종목 표를 본다. 나머지는 `undefined`(열 종류가 정한다). */
function digitsOf(r: FiccRow): number | undefined {
  return r.kind === 'px' ? pxDigitsOf(r.label, r.digits) : undefined
}
export function FiccTable({
  panel,
  picked,
  onToggle,
  limit,
}: {
  panel: FiccPanel
  picked: ReadonlySet<string>
  onToggle: (id: string) => void
  /** 그릴 자료 줄 수. **안 주면 전부**(재는 바퀴에서 그렇게 돈다). */
  limit?: number
}) {
  const extras = panel.extraHeads ?? []

  /*  단위는 **첫 줄에서** 읽는다 — 한 패널 안의 줄은 같은 단위다(`lib/home.ts` 가 그렇게 짠다). */
  const first = panel.groups[0]?.rows[0]
  const levelUnit = first?.unit ?? ''
  const deltaUnit = first?.deltaUnit ?? ''

  const columns = (groupLabel: string): TableColumn<FiccRow>[] => [
    {
      key: 'pick',
      header: '',
      /*  ★ 체크는 **`size="sm"`** 이고 칸은 `W.pick`(28) 이다.
       *  실측 2026-11-23: 기본(`md`)은 네모가 **24×24 인데 칸 안쪽이 16** 이라 칸마다
       *  **8px 이 잘려 있었다**(홈에서 41개). `sm` 은 20 이라 28 칸에 들어간다.
       *  ⚠ 공유 상수 `cols.ts::PICK_W`(36)는 **안 쓴다** — 그 수는 `md` 를 전제로 하고
       *    다른 탭 스무 곳이 같이 쓴다. 합치는 일은 공유 단계다. */
      width: pixel(W.pick),
      renderCell: (r) =>
        r.series ? (
          <CheckboxInput
            label={`${r.label} 그림에 올리기`}
            isLabelHidden
            size="sm"
            value={picked.has(r.id)}
            onChange={() => onToggle(r.id)}
          />
        ) : null,
    },
    {
      key: 'label',
      header: groupLabel,
      /*  ★ **남는 폭은 이름 열이 받는다** [OWNER 2026-11-24]. 앞 판은 표가
          `width: fit-content` 라 카드 왼쪽에 몰렸고, 그래서 **마지막 수 열의 오른쪽 끝이
          패널마다 달랐다**(실측 1920×911: 대부분 23px · `Credit` 27 · 열지도 13 — 한 열에
          쌓인 카드 넷의 수가 **세 자리에서 끝났다**). 표가 카드를 채우되 **수 열은 폭을
          안 바꾸고** 이름 열만 늘린다 ⇒ 끝이 **한 줄로** 맞는다.
          ⚠ 수 열을 유연하게 두면 폭이 고르게 늘어나 이름과 첫 수가 벌어진다(`cols.ts` 머리말). */
      width: proportional(1, {minWidth: W.label}),
      renderCell: (r) => <Text>{r.label}</Text>,
    },
    /*  덧열(Credit 의 테너별 스프레드) — 값이 bp 라 **머리에 단위를 단다**(`1Y (bp)`).
        그만큼 열이 64 → 76 으로 넓어지는데, 수준 열이 없는 표라(`level: false`) 자리가 있다. */
    ...extras.map((h, i) => ({
      key: `x${i}`,
      header: `${h} (bp)`,
      align: 'end' as const,
      width: pixel(W.tenorBp),
      renderCell: (r: FiccRow) => <Lvl value={r.extras?.[i] ?? null} kind="bp" />,
    })),
    ...(panel.level === false
      ? []
      : [
          {
            key: 'now',
            header: levelHead(levelUnit),
            align: 'end' as const,
            width: pixel(W.level),
            renderCell: (r: FiccRow) => <Lvl value={r.now} kind={kindOf(r)} digits={digitsOf(r)} />,
          },
        ]),
    {
      key: 'delta',
      header: chgHead(deltaUnit),
      align: 'end',
      width: pixel(W.chg),
      /*  변화 칸은 **수준과 같은 자리수**다(명세) — `EURUSD` 가 수준 4자리면 변화도 4자리. */
      renderCell: (r) => (
        <Chg
          value={r.delta}
          good={r.good}
          kind={r.deltaUnit === 'bp' ? 'bp' : kindOf(r)}
          digits={r.deltaUnit === 'bp' ? undefined : digitsOf(r)}
        />
      ),
    },
    ...(panel.pct
      ? [
          {
            key: 'pct',
            header: '%',
            align: 'end' as const,
            width: pixel(W.pct),
            renderCell: (r: FiccRow) => <Chg value={r.deltaPct} good={r.good} kind="pct" />,
          },
        ]
      : []),
  ]

  /*  ★ **들어가는 만큼만 그린다** [OWNER 2026-11-23]. 자르는 차례는 **패널의 제 차례**
      그대로다 — `lib/home.ts` 가 세운 순서(국고는 테너 오름차 · 커브/플라이는 다리 오름차 ·
      스프레드는 묶음 안 테너 오름차 · 크레딧은 오너가 못박은 여덟의 차례 · 환율·원자재는
      `FX_ROWS`·`CMDTY_ROWS` 의 차례)이고, **여기서 새 순위를 짓지 않는다.**
      ⇒ 뒤에서부터 떨어진다. 묶음이 둘인 표에서는 **뒤 묶음**이 먼저 준다. */
  const all = useMemo(() => panel.groups.flatMap((g) => g.rows), [panel])
  const shown = limit == null ? all.length : Math.max(0, Math.min(limit, all.length))
  const keep = useMemo(() => new Set(all.slice(0, shown).map((r) => r.id)), [all, shown])
  const cut = (rows: readonly FiccRow[]) => rows.filter((r) => keep.has(r.id))

  /*  묶음 이름을 **줄 id 로** 찾는 지도. 줄에 묶음을 적어 넣지 않는다 — 자료(`lib/home.ts`)를
      안 건드리는 것이 이 레인의 전제다(값 0 변경). */
  const groupOf = useMemo(() => {
    const m = new Map<string, string>()
    for (const g of panel.groups) for (const r of g.rows) m.set(r.id, g.label ?? panel.title)
    return m
  }, [panel])
  //   묶음 플러그인에 넘기는 줄도 **자른 것**이다 — 안 자르면 구역 줄만 남고 자료 줄이 샌다.
  const cutFlat = useMemo(() => cut(all), [all, keep])
  const order = useMemo(
    () => panel.groups.map((g) => g.label ?? panel.title),
    [panel],
  )
  const [folded, setFolded] = useState<ReadonlySet<string>>(() => new Set())
  const grouped = useTableGroupedRows<FiccRow>({
    data: cutFlat,
    groupBy: (r) => groupOf.get(r.id) ?? '',
    collapsedGroups: folded as Set<string>,
    onToggleGroup: (k) =>
      setFolded((s) => {
        const n = new Set(s)
        if (n.has(k)) n.delete(k)
        else n.add(k)
        return n
      }),
    /*  구역 줄은 **이름만** 적는다 — 기본값의 `(n)` 수는 옛 판에 없던 글자다.
     *  ★ 꺾쇠는 플러그인이 **줄 위에 붙여** 그린다(`customHeaderChevronPinned`:
     *    `position: sticky` · `inset-inline-start: 4px` · `z-index: 1`) ⇒ 글자를 줄
     *    머리에 그대로 두면 **꺾쇠가 글자를 덮는다**(실측 2026-11-23 「⌄Curve」).
     *    꺾쇠 몫을 **제 칸으로** 비워 두고 그 뒤에 쓴다 — 24 = 아이콘 16 + 양옆 4. */
    renderGroupHeader: (k) => (
      <HStack gap={0} vAlign="center">
        <StackItem xstyle={CARET.slot} />
        <Text type="label">{k}</Text>
      </HStack>
    ),
    getRowKey: (r) => r.id,
    groupOrder: order,
  })

  const multi = panel.groups.length > 1
  const one = panel.groups[0]
  const table = multi ? (
    <Table<FiccRow>
      data={grouped.data}
      //   이름 열 머리는 **빈칸**이다 — 그 자리의 이름은 구역 줄이 든다.
      columns={columns('')}
      idKey={grouped.idKey}
      plugins={{grouped: grouped.plugin}}
      density="compact"
      dividers="rows"
      hasHover
    />
  ) : (
    <Table<FiccRow>
      data={cut(one?.rows ?? [])}
      columns={columns(one?.label ?? panel.title)}
      idKey="id"
      density="compact"
      dividers="rows"
      hasHover
    />
  )
  //   「외 N」은 **제목 줄**이 든다(`HomeBoard` → `Panel actions`) — 몸통은 표만 쓴다.
  return table
}
