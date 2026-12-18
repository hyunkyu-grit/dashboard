/* 백테스트의 **성과 수 표**와 **낙폭 구간 표**.
 *
 * ⛔ 「줄별 손익 분해」 표는 **여기서 나갔다** - 백테스트와 시뮬이 같은 표를 쓰므로
 *   `../_book/PnlTable.tsx` 한 자리다(두 번째 판본 금지).
 * ⚠ `'use client'` 를 안 적는다 - 경계는 부모 탭이 진다(`_book/BookPanel.tsx` 머리).
 */
import {Table, pixel, proportional} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {MISSING, type Good, signed} from '@/lib/format'
import {ChgCell} from '@/src/ui/data/ChgCell'

/* ── 성과는 **수로** 적는다 [OWNER 2026-12-01 10:28 B5·B6] ────────────────────
 *
 * B5 「**낙폭 그림 패널을 지운다** → 수로 적는다(수익률 기간+연율 · 최대낙폭 금액+% ·
 *     총 손익 · 기간) · 수익률의 **기준을 말풍선에** 적는다 · **모든 수는 엔진에서**.」
 * B6 「결과 목록은 **두 열(이름·값) 표**다.」
 *
 * ⛔ **옛 판이 왜 어긋나 보였나 — 재서 알았다.** 「결과」는 `Heading level={3}` 안에
 *   `ChgCell` 을 넣고 그 옆에 이름을 적는 **가로 줄 다섯**이었다. 두 가지가 겹쳤다:
 *     ① `ChgCell` 은 **세로 두 줄**(절대 + %)이다. 돈 칸이라 `ofRate={false}` 인데
 *        **`pct` 를 안 줬으므로** 아랫줄이 `-` 로 섰다 ⇒ 오너가 본 **「엉뚱한 하이픈」**.
 *     ② 그 두 줄짜리 칸 옆에 이름을 두니 이름이 **수의 아래쪽**에 맞춰졌다 ⇒
 *        **「이름이 수 밑에」**.
 *   ⇒ 둘 다 **한 번에** 고쳐진다: 두 열 표로 세우고(B6), %가 뜻이 있는 줄에는
 *     **진짜 %를 준다**(B5). 하이픈은 「없는 수」였지 장식이 아니었다.
 *
 * ★★★ **수익률의 기준** — 엔진에 수익률 칸이 **없다**(실측 2026-12-01: `/api/v2/backtest`
 *   응답의 top-level 열다섯에 `return`·`pct` 류가 없다). 그래서 브리프가 정한 대로
 *   **손익 ÷ 총 명목**이고, 총 명목은 엔진의 `positions[].notional` 절댓값 합이다
 *   (화면이 지어내는 수가 아니라 **엔진 두 수의 비**다). 연율은 **단리** —
 *   기간수익률 × 365/일수. 레버리지 북의 손익률을 복리로 불리면 없는 재투자를
 *   가정하게 된다. 이 두 문장이 **말풍선에** 그대로 선다.
 */
export type KeyRow = Record<string, unknown> & {
  id: string
  name: string
  /** 수 — 없으면 `text` 만 선다(기간처럼 수가 아닌 줄). */
  v: number | null
  /** 절대값의 이미 지어진 글자. */
  text: string
  /** %가 뜻이 있을 때만. 주면 **색이 % 로 간다**(`ChgCell` 규약 · OWNER_RULES §2.2). */
  pct?: number | null
  good: Good
  /** 그 줄의 말풍선 — 기준·단위·출처. 모든 줄에 있다(모든 표에 말풍선). */
  tip: string
}

/** 이름 · 값 두 열. 곁칸(396px) 안에 선다. */
export function KeyTable({rows}: {rows: readonly KeyRow[]}) {
  const columns: TableColumn<KeyRow>[] = [
    {
      key: 'name',
      header: '항목',
      width: proportional(1, {minWidth: 120}),
      renderCell: (r) => <Tooltip content={r.tip}>{<Text>{r.name}</Text>}</Tooltip>,
    },
    {
      key: 'v',
      header: '값',
      /*  ★ **200 이다 — 168 에서 늘렸다** [실측 2026-12-01, 첫 판의 AFTER 스샷].
          168 에서 「2025-12-01 ~ 2026-06-02」(23자, 잰 폭 **158px** + 칸 여백 16 = 174)가
          **날짜 한가운데서 끊겨** 「2026-」/「06-02」 두 줄로 섰다 — 단어 중간 끊김은
          금지다(`OWNER_RULES` §1). 정의역은 **두 ISO 날짜 + 물결**로 고정이라 더 길
          수가 없다 ⇒ 200 이면 영영 안 접힌다.
          곁칸은 420(안쪽 396)이고 이름 열 하한이 120 이라 120+200 = 320 ≤ 396 ✓. */
      width: pixel(200),
      align: 'end',
      renderCell: (r) =>
        r.v == null && r.pct == null ? (
          /* 기간처럼 **수가 아닌** 줄 — 색도 글리프도 없다. */
          <Tooltip content={r.tip}>
            {
              <Text color="secondary" hasTabularNumbers>
                {r.text}
              </Text>
            }
          </Tooltip>
        ) : (
          <Tooltip content={r.tip}>
            {
              <ChgCell
                abs={r.v}
                absText={r.v == null ? MISSING : r.text}
                pct={r.pct}
                good={r.good}
                /*  %가 있는 줄만 둘째 줄을 세운다 — 없는 줄에 `-` 를 남기지 않는다.
                    (`ofRate` 는 「%가 **정의되지 않는다**」는 뜻이고, 이 표에서는
                     %를 못 셈한 줄이 곧 %가 뜻 없는 줄이라 둘이 같다.) */
                ofRate={r.pct == null}
              />
            }
          </Tooltip>
        ),
    },
  ]
  return (
    <Table data={rows as KeyRow[]} columns={columns} idKey="id" density="compact" dividers="rows" />
  )
}

export type DdRow = Record<string, unknown> & {
  id: string
  peak: string
  trough: string
  recovery: string | null
  depth: number | null
  days: number | null
}

export function DdTable({
  rows,
  grossManwon,
}: {
  rows: readonly DdRow[]
  /** 총 명목(만원) — 깊이의 %를 여기에 대고 잰다. 없으면 % 줄을 안 세운다. */
  grossManwon?: number | null
}) {
  /*  ★ 곁칸(396px) 안에 서야 한다 — 폭은 `lib/scenariobook::DD_COLS` 가 정본이다.
      ⛔ 날짜를 **`MM-DD`** 로 적는다. `YYYY-MM-DD` 는 10 글자라 세 칸이 곁칸을 넘겼고,
        해는 바로 위 「결과」 패널의 구간 줄이 이미 적는다(앱의 `md()` 규약과 같다). */
  const md = (iso: string) => (iso.length >= 10 ? iso.slice(5) : iso)
  const date = (
    key: string,
    header: string,
    of: (r: DdRow) => string | null,
    p: number,
  ): TableColumn<DdRow> => ({
    key,
    header,
    width: proportional(p, {minWidth: 64}),
    renderCell: (r) => {
      const v = of(r)
      return (
        <Text color={v ? 'secondary' : undefined} hasTabularNumbers={!!v}>
          {v ? md(v) : '미회복'}
        </Text>
      )
    },
  })

  const columns: TableColumn<DdRow>[] = [
    date('peak', '고점', (r) => r.peak || null, 1),
    date('trough', '저점', (r) => r.trough || null, 1),
    /* 회복 안 한 구간은 **「미회복」**이다 — 오늘 날짜를 적어 회복했다고 말하지 않는다. */
    date('recovery', '회복', (r) => r.recovery, 1),
    {
      key: 'depth',
      header: '깊이',
      width: proportional(1.2, {minWidth: 88}),
      align: 'end',
      /*  낙폭 깊이 — 만원 금액. **%를 준다**(총 명목 대비): 안 주면 `ChgCell` 이
          둘째 줄에 `-` 를 남기고, 그 하이픈이 B6 에서 오너가 본 그 하이픈이다. */
      renderCell: (r) => {
        const pct =
          r.depth == null || !grossManwon ? null : (r.depth / grossManwon) * 100
        return (
          <ChgCell
            abs={r.depth}
            absText={r.depth == null ? MISSING : signed(r.depth, 0)}
            pct={pct}
            good="up"
            ofRate={pct == null}
          />
        )
      },
    },
    {
      key: 'days',
      header: '기간 (일)',
      width: proportional(0.8, {minWidth: 56}),
      align: 'end',
      renderCell: (r) => (
        <Text color="secondary" hasTabularNumbers>
          {r.days == null ? MISSING : signed(r.days)}
        </Text>
      ),
    },
  ]
  return (
    <Table data={rows as DdRow[]} columns={columns} idKey="id" density="compact" dividers="rows" />
  )
}
