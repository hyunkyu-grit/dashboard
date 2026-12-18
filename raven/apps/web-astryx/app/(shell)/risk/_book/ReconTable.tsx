/* ⚠ `'use client'` 를 **여기 안 적는다** — 경계는 부모 탭(`backtest/_Book.tsx` · `sim/_Sim.tsx`)이 진다.
 *   여기 적으면 Next 가 이 파일을 진입점으로 보고 함수 prop 을 「직렬화 가능해야 한다」며 경고한다
 *   (`_book/BookPanel.tsx` 머리에 같은 글이 있다). */
import {Button} from '@astryxdesign/core/Button'
import {Selector} from '@astryxdesign/core/Selector'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Table, pixel, proportional} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {MISSING, level, signed} from '@/lib/format'
import {reconCols} from '@/lib/scenariobook'
import type {CurveRow, ReconDayRow, ReconMetric} from '@/lib/scenariopnl'
import {ChgCell} from '@/src/ui/data/ChgCell'

/** 줄마다 **단위가 다르다** — 위 안내줄이 단위를 적고 이 칸은 **무엇인지**만 적는다
 *  (구분 칸이 56px 다 — 스무 칸을 1,602px 에 넣느라 깎았다: `reconCols`). */
const METRIC: Record<ReconMetric, {label: string; digits: number; tone: boolean}> = {
  krd: {label: 'KRD', digits: 2, tone: false},
  dbp: {label: 'Δbp', digits: 2, tone: false},
  est: {label: '추정', digits: 0, tone: true},
  total: {label: '합계', digits: 0, tone: true},
}

/*  ⛔⛔ **키트는 표를 카드 끝까지 «내밀어» 깐다 — 실측 2026-11-25.**
 *   `astryx-table-scroll-wrapper` 는 제 부모보다 **24px 넓고 12px 왼쪽에서** 시작한다
 *   (가로 음수 여백 ±12 — 패널 물받이를 일부러 무시하고 카드 폭을 꽉 쓴다).
 *   그래서 구르는 상자(`isScrollable`)에 넣으면 그 12px 이 **가로 스크롤**로 잡혔고
 *   (맞춤 자 1920×911 에서 빨강), 열 폭을 깎아도 안 움직였다 — 표 최소 1,518px 는
 *   구속이 아니고 표가 **제 그릇을 꽉 채우는** 것이 원인이었다.
 *   ⇒ 구르는 상자 안에 **같은 12px 물받이**를 둬서 상쇄한다. 그러면 내민 표의
 *     양끝이 그 물받이 칸에 정확히 들어와 가로로 안 구른다.
 *   ⚠ 물받이는 **프롭**으로 준다(`paddingInline`). `xstyle` 로 준 것은 **안 먹었다**
 *     (실측: 그 상자의 계산된 padding 이 `0px/0px` 로 남았다) — 키트가 제 레이아웃
 *     프롭으로 덮는다. 표에 걸었던 `max-width:100%` 도 소용없었다: 내민 표의 그릇이
 *     이미 1,602 라 100% 가 1,602 였다.
 *   ⚠ 세로 스크롤은 그대로 이 상자가 진다(대사표만 허용 — 아래 머리 ★). */

export type ReconSummary = {
  perTenor: Record<string, number | null>
  est: number | null
  valuation: number | null
  residual: number | null
  days: number
}

/* **대사 — 하루가 세 줄.** v2 `src/ui/window/ReconStack.tsx` 의 이식.
 *
 * ⛔⛔⛔ **테너를 행으로 세우던 판을 버렸다 — 2026-11-25.** 그 꼴은 열다섯 줄에
 *   「한 창의 KRD」를 적어야 하는데 **그런 수가 없다**: 창 안에서 다리가 테너 칸을
 *   건너가서(실측 북 c 2Y 223.58 → 0.91) 마지막 날 값은 곱이 안 맞고, 유효 KRD는
 *   어느 날의 위험도 아니고, 시간가중평균은 **잔차가 추정의 471%**가 된다
 *   (`lib/scenariopnl::ReconDayRow` 머리에 실측 전부). ⇒ [OWNER 2026-11-25] v2 꼴로.
 *
 * ★ 하루 묶음이 **제 안에서 닫힌다**: `Σ추정 + 잔차 = 평가`. 세 줄이 붙어 있으니
 *   트레이더가 한 묶음만 보고 곱을 확인한다 — 이 표의 유일한 읽는 법이다.
 * ★ **전 테너 열이 그대로 선다** [v1 OWNER 2026-08-12] — 0 인 열도 선다. 위험이
 *   없다는 사실도 대사의 일부다.
 * ★ 세로로 구른다 — [OWNER 2026-11-24 「vertical scroll is allowed in the recon table
 *   only」] · [OWNER 2026-11-03 「상자 안 스크롤 유지」]. **가로는 안 구른다**:
 *   스무 칸이 1,604px 안에 서도록 열 최소를 깎았고 `lib/scenariofit.test.ts` 가 잰다.
 * ★ 머리와 창 합계는 **구르는 상자 밖**에 선다(아래 「고정 줄」) — 252줄을 굴려도
 *   어느 테너인지와 창 전체 수가 눈에 남는다. 같은 `columns` 라 폭이 저절로 맞는다.
 */
export function ReconTable({
  rows,
  tenors,
  summary,
  dates,
  range,
  onRange,
  unitNote,
  dayLabel,
}: {
  /** 서버 값을 **그대로** 실은 날짜 묶음들(`lib/scenariopnl::reconDayRows`). */
  rows: readonly ReconDayRow[]
  /** 열로 설 테너들 — 서버의 `tenors` 그대로(순서까지). */
  tenors: readonly string[]
  /** 묶음들 위에 고정으로 서는 한 줄 — **더해지는 수만**(KRD 없음). */
  summary: ReconSummary
  /** 고를 수 있는 날들(돌아온 창 전체). 비면 고르개를 안 세운다. */
  dates: readonly string[]
  /** 하위 구간 `[from, to]` — 둘 다 `null` 이면 창 전체. */
  range: {from: string | null; to: string | null}
  onRange: (r: {from: string | null; to: string | null}) => void
  unitNote?: string
  /** 날짜 칸의 머리 — 시뮬은 날이 미래라 이름이 다르다. */
  dayLabel?: string
}) {
  type Row = ReconDayRow & Record<string, unknown>
  const hasLeg = rows.some((r) => r.leg != null)

  /*  열 폭은 **한 곳에서** 온다(`lib/scenariobook::reconCols`) — 시험이 그 수로
      「스무 칸이 1,602px 에 드나」를 잰다. 여기서 다시 적으면 둘이 갈린다. */
  const plan = reconCols(tenors.length, hasLeg)
  const w = (key: string) => {
    const c = plan.find((x) => x.key === key)
    //  **고정 px** 다 — 비례로 두면 표가 그릇보다 넓게 깔린다(위 머리 ⛔).
    return pixel(c?.px ?? 72)
  }

  const tenorCol = (t: string, i: number): TableColumn<Row> => ({
    key: `t_${t}`,
    header: t,
    width: w(`t${i}`),
    align: 'end',
    renderCell: (r) => {
      /* 합계 줄은 테너 칸을 **비운다** — 두 커브의 KRD 를 한 칸에 못 더한다(v2 와 같다). */
      if (r.metric === 'total') return <Text color="secondary">{MISSING}</Text>
      const raw = r.cells[t]
      if (raw == null) return <Text color="secondary">{MISSING}</Text>
      const m = METRIC[r.metric]
      const v = r.metric === 'dbp' ? raw : raw / 10_000
      if (!m.tone)
        return (
          <Text color="secondary" hasTabularNumbers>
            {signed(v, m.digits)}
          </Text>
        )
      /* est·total 은 만원 추정 손익 — 가격·금액류라 `ofRate={false}`. %는 자료에 없어 둘째 줄이 `-`. */
      const cell = (
        <ChgCell abs={v} absText={signed(v, m.digits)} good="up" ofRate={false} />
      )
      /*  ★ **곱을 문장으로** 적는다 [OWNER 2026-11-25] — 같은 묶음의 위 두 줄을 눈으로
          찾지 않아도 되게. 수는 전부 그 묶음의 **서버 값**이다.
          ⚠ **0 인 칸에는 안 단다.** 설명할 곱이 없고, 이 표는 124일 x 15테너라
            말풍선이 1,860개가 된다 — 실측 2026-11-25 개발 서버에서 대사 걸음이
            7.6~14.8초 걸렸다. 0 은 북 a 처럼 테너 대부분이 빈 북에서 다수다. */
      if (v === 0) return cell
      return <Tooltip content={<ProductTip row={r} tenor={t} value={v} />}>{cell}</Tooltip>
    },
  })

  const money = (
    key: string,
    header: string,
    of: (r: Row) => number | null,
  ): TableColumn<Row> => ({
    key,
    header,
    width: w(key),
    align: 'end',
    renderCell: (r) => {
      const v = of(r)
      if (v == null) return <Text color="secondary">{MISSING}</Text>
      /* Σ추정·잔차·평가 — 만원 금액이라 `ofRate={false}`. %는 자료에 없어 둘째 줄이 `-`. */
      return (
        <ChgCell
          abs={v / 10_000}
          absText={signed(v / 10_000, 0)}
          good="up"
          ofRate={false}
        />
      )
    },
  })

  const columns: TableColumn<Row>[] = [
    {
      key: 'date',
      header: dayLabel ?? '날짜',
      width: w('date'),
      renderCell: (r) =>
        r.date == null ? null : (
          <Text hasTabularNumbers type={r.anchor ? 'supporting' : undefined}>
            {r.date}
          </Text>
        ),
    },
    ...(hasLeg
      ? [
          {
            key: 'leg',
            header: '다리',
            width: w('leg'),
            renderCell: (r: Row) =>
              r.leg == null ? null : <Text type="supporting">{r.leg}</Text>,
          } satisfies TableColumn<Row>,
        ]
      : []),
    {
      key: 'metric',
      header: '구분',
      width: w('metric'),
      renderCell: (r) => (
        <Text type="supporting" color="secondary">
          {r.anchor ? '이월 KRD' : METRIC[r.metric].label}
        </Text>
      ),
    },
    ...tenors.map(tenorCol),
    /*  ★★★ **단위는 열 머리에 선다** [S3 · 2026-11-30 · 한 규칙].
        이 셋은 단위가 **판 제목**(`… (만원)`)에 있었고 이웃 탭들은 **열 머리**에
        든다 — 같은 앱에서 단위가 두 자리에 살고 있었다. 머리로 올린다:
        · `cols.ts::denseNumW`/`numWidth` 가 **머리 글자로 폭을 센다** ⇒ 머리의
          단위는 폭 산수에 **이미 들어가 있고**, 제목·출처 줄의 단위는 안 들어간다.
        · 표 하나가 **열마다 다른 단위**를 들 수 있다(`cal/moef` 의 억원 ↔ 만원) —
          제목에 하나만 적으면 그 표가 **거짓말**을 한다.
        ⚠ `DESIGN_SPEC` §12 의 「단위를 «칸마다» 되풀이하지 않는다」와 어긋나지
          않는다 — 그 글은 **칸**이고 이것은 **머리**다. */
    money('estTotal', 'Σ추정 (만원)', (r) => r.estTotal),
    money('residual', '잔차 (만원)', (r) => r.residual),
    money('valuation', '평가 (만원)', (r) => r.valuation),
  ]

  /** 고정 줄 하나 — 창 합계. 테너 칸은 **Σ추정**이고 KRD 는 없다. */
  const summaryRow = [
    {
      id: '__sum',
      date: `창 ${summary.days}일`,
      day: '',
      leg: hasLeg ? '합계' : null,
      metric: 'est' as ReconMetric,
      cells: summary.perTenor,
      estTotal: summary.est,
      residual: summary.residual,
      valuation: summary.valuation,
      anchor: false,
    },
  ] as Row[]

  /*  ★★★ **머리와 창 합계는 구르는 상자 «밖»에 선다.**
   *   처음엔 둘을 패널 몸통에 그냥 쌓았는데, 패널 몸통이 바로 그 스크롤러라서
   *   (`astryx-layout-content`, [OWNER 2026-11-03] 「상자 안 스크롤 유지」) 250줄을
   *   굴리면 **요약 줄이 같이 올라가 사라졌다**(실측 2026-11-25: 몸통 522px · 넘침
   *   9,083px). ⇒ 묶음만 `StackItem size="fill" isScrollable` 에 넣는다 — 키트가
   *   「완전한 스크롤 구역」이라 적어 둔 프롭이고(`astryx component StackItem`),
   *   그러면 패널 몸통은 **안 넘치고** 머리·요약이 제자리에 남는다.
   *  ⚠ 두 표는 **같은 `columns`** 를 쓰므로 폭이 저절로 맞는다. 머리를 요약 표가
   *    지고 묶음 표는 머리를 비운다 — 같은 글자를 두 번 적지 않는다. */
  return (
    <VStack gap={2} height="100%">
      <HStack gap={2} vAlign="center" wrap="wrap">
        <Text type="supporting" color="secondary">
          {unitNote ??
            '하루가 세 줄이다. KRD(그날 아침) x Δ금리 = 추정 손익 · 묶음마다 Σ추정 + 잔차 = 평가 · 수는 모두 엔진이 낸 그대로다'}
        </Text>
        <StackItem size="fill" />
        {/*  ★ **하위 구간**을 고른다 — 「3월에 무슨 일이 있었나」를 물을 수 있다.
             ⛔ 창 **자체**는 못 옮긴다: `GET /api/backtest` 가 날짜를 안 받고
               (`main.py:600-603`) 창을 서버가 정한다(`RECON_MAX_DAYS`·예산). */}
        {dates.length > 0 ? (
          <>
            <Selector
              label="시작"
              size="sm"
              value={range.from ?? '__first'}
              onChange={(v) => onRange({...range, from: v === '__first' ? null : v})}
              options={[
                {value: '__first', label: '창 시작'},
                ...dates.map((d) => ({value: d, label: d})),
              ]}
            />
            <Selector
              label="끝"
              size="sm"
              value={range.to ?? '__last'}
              onChange={(v) => onRange({...range, to: v === '__last' ? null : v})}
              options={[
                {value: '__last', label: '창 끝'},
                ...dates.map((d) => ({value: d, label: d})),
              ]}
            />
            {range.from || range.to ? (
              <Button
                label="전체"
                variant="ghost"
                size="sm"
                onClick={() => onRange({from: null, to: null})}
              />
            ) : null}
          </>
        ) : null}
      </HStack>

      {/*  ★ 물받이는 **아래 묶음 표와 같아야** 한다 — 안 주면 이 표가 1,602 로 내밀고
           아래 표는 1,578 이라 **열이 24px 어긋나** 고정 줄이 머리 구실을 못 한다. */}
      <StackItem>
        <VStack paddingInline={3}>
          <Table
            data={summaryRow}
            columns={columns}
            idKey="id"
            density="compact"
            dividers="rows"
            textOverflow="wrap"
          />
        </VStack>
      </StackItem>

      {/*  묶음들 — **이 상자가 구른다**. 머리는 위 고정 줄이 지므로 여기서는 비운다. */}
      <StackItem size="fill" isScrollable>
        <VStack paddingInline={3}>
        <Table
          data={rows as Row[]}
          columns={columns.map((c) => ({...c, header: ''}))}
          idKey="id"
          density="compact"
          dividers="rows"
          hasHover
          textOverflow="wrap"
        />
        </VStack>
      </StackItem>

    </VStack>
  )
}

/** 곱을 **문장으로** — 그 묶음의 날·테너·수를 같이 적는다. */
function ProductTip({row, tenor, value}: {row: ReconDayRow; tenor: string; value: number}) {
  return (
    <VStack gap={1}>
      <Text type="supporting">{`${row.day} · ${tenor}`}</Text>
      <Text>{`그날 아침 KRD x Δ금리 = 추정 손익 · 이 칸은 ${signed(value, 0)} 만원이다`}</Text>
      <Text type="supporting" color="secondary">
        {row.leg
          ? `다리 ${row.leg} · 같은 묶음의 위 두 줄이 곱의 두 수다`
          : '같은 묶음의 위 두 줄이 곱의 두 수다'}
      </Text>
    </VStack>
  )
}

export function CurveTable({rows, entryDate, exitDate}: {
  rows: readonly CurveRow[]
  entryDate: string
  exitDate: string
}) {
  type Row = CurveRow & Record<string, unknown>
  const columns: TableColumn<Row>[] = [
    {
      key: 'tenor',
      header: '테너',
      width: proportional(0.8, {minWidth: 72}),
      renderCell: (r) => <Text hasTabularNumbers>{r.tenor}</Text>,
    },
    {
      key: 'entry',
      header: `진입 ${entryDate} (par %)`,
      width: proportional(1, {minWidth: 120}),
      align: 'end',
      renderCell: (r) => (
        <Text color="secondary" hasTabularNumbers>
          {r.entry == null ? MISSING : level(r.entry, 3)}
        </Text>
      ),
    },
    {
      key: 'exit',
      header: `청산 ${exitDate} (par %)`,
      width: proportional(1, {minWidth: 120}),
      align: 'end',
      renderCell: (r) => (
        <Text color="secondary" hasTabularNumbers>
          {r.exit == null ? MISSING : level(r.exit, 3)}
        </Text>
      ),
    },
    {
      key: 'dbp',
      header: 'Δ (bp)',
      width: proportional(0.9, {minWidth: 96}),
      align: 'end',
      /* 금리가 오르면 **나쁘다** — 데스크 규약(`good='down'`). bp 라 % 줄은 안 세운다(ofRate 기본값). */
      renderCell: (r) => (
        <ChgCell abs={r.dbp} absText={r.dbp == null ? MISSING : signed(r.dbp, 1)} good="down" />
      ),
    },
  ]
  return (
    <Table data={rows as Row[]} columns={columns} idKey="id" density="compact" dividers="rows" hasHover />
  )
}
