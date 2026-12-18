'use client'

import { DataTable, type DataColumn } from '@/components/DataTable'
import { PctBar } from '@/components/PctBar'
import { MISSING } from '@/lib/format'
import { RANK_PCT_DEF, RANK_PCT_WORD } from '@/lib/format'
import {
  bandStatLabel,
  ENGINE_SIGMA_NOTE,
  sigmaGapPct,
  GOOD,
  type MrRow,
  type RvCandidate,
  type RvItem,
} from '@/lib/scan'

/* 탐색 › RV 의 표 넷 — **열 정의가 자료다.**
 *
 * `page.tsx` 는 서버 컴포넌트라 `accessor`·`cell`(둘 다 함수)을 넘길 수 없다. 그래서 열
 * 배열은 이 클라이언트 모듈의 **모듈 스코프**에 산다 — 거기 있으면 렌더마다 새 배열이
 * 아니어서 표가 행 모델 일을 안 버린다.
 *
 * ★ 이 화면은 `good` 이 거의 전부 `GOOD.unknown`('none')이다. [OWNER 2026-11-02] 색은
 *   「우리에게 좋은가」인데 이 화면의 수는 전부 **「싸냐 비싸냐」**다(z · 백분위 · 저평가 ·
 *   %B · 스프레드 수준). 그게 좋은지는 포지션을 알아야 하고 이 화면은 포지션을 모른다.
 *   ⇒ 글리프와 수만 서고 색은 없다.
 *
 * ★ **순위를 다시 매기지 않는다.** 레거시가 `score`·`rank`·`rankDelta` 를 이미 낸다
 *   (가중 abs .4 / sector .4 / curve .2). 표의 정렬은 **보는 순서**일 뿐이고 `순위` 열은
 *   원천이 낸 수를 그대로 적는다 — 둘을 섞으면 주간 리포트 [RV] 와 화면이 갈린다.
 *
 * ⛔ 「섹터 × 테너」 표는 여기 없다. 그것은 원시형 ①(열 고르는 표)이 아니라 **②(히트맵)**
 *    이고, 한 섹터가 **두 줄**(수준 bp / 52주 z)이라 한 줄 = 한 자료라는 이 부품의 전제와
 *    어긋난다. 규칙대로 「넷 중 무엇인가」를 묻고 다른 답이 나왔으므로 `page.tsx` 에
 *    손으로 남겨 두고 까닭을 적었다.
 */

const MUTED_LABEL = 'text-label text-[var(--color-fg-muted)]'

/* ══ 크레딧 RV — 싼 쪽과 비싼 쪽 ══════════════════════════════════════════════
 * 앞 판은 한 표 안에 `colSpan={15}` 짜리 가름줄을 넣어 두 토막을 갈랐다. 정렬을 달면
 * 그 줄이 엉뚱한 자리로 떠내려가므로, 「어느 쪽인가」를 **열로 눕혔다** — 고를 수 있고
 * 정렬할 수 있고, 열 머리가 거짓이 될 수 없다.
 */

export type RvEndRow = RvItem & {
  id: string
  side: '싼 쪽' | '비싼 쪽'
  /** 목업 13 — 셈은 `lib/rvextra.ts`(curve_hist 본드스왑 칸). 없으면 `null`. */
  beOverSigma?: number | null
  range?: { min: number; max: number; avg: number; now: number } | null
}

/** 52주 범위 막대 — 약대 = 최소~최대 · 세로선 = 평균 · 점 = 오늘. 색 없음(수준). */
function RangeBar({ r }: { r: { min: number; max: number; avg: number; now: number } | null | undefined }) {
  if (!r || !(r.max > r.min)) return <>{MISSING}</>
  const at = (v: number) => `${((v - r.min) / (r.max - r.min)) * 100}%`
  return (
    <span className="relative block h-(--spacing-3) w-full" aria-label={`52주 ${r.min.toFixed(1)}~${r.max.toFixed(1)}bp · 평균 ${r.avg.toFixed(1)} · 오늘 ${r.now.toFixed(1)}`}>
      <span className="absolute top-1/2 right-0 left-0 h-(--spacing-1) -translate-y-1/2 rounded-control bg-[var(--color-surface-2)]" />
      <span className="absolute top-0 bottom-0 w-px bg-[var(--color-fg-muted)]" style={{ left: at(r.avg) }} />
      <span className="absolute top-1/2 h-(--spacing-2) w-(--spacing-2) -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--color-accent)]" style={{ left: at(r.now) }} />
    </span>
  )
}

const CREDIT_COLUMNS: DataColumn<RvEndRow>[] = [
  { id: 'side', header: '쪽', accessor: (r) => r.side, align: 'text', filter: 'pick', hideable: false },
  /* 순위는 수준이고 좋/나쁨이 없다 — 색도 글리프도 없다 */
  { id: 'rank', header: '순위', accessor: (r) => r.rank, align: 'num' },
  {
    id: 'sector',
    header: '섹터',
    accessor: (r) => r.sectorLabel,
    align: 'text',
    filter: 'pick',
    hideable: false,
  },
  { id: 'tenor', header: '테너', accessor: (r) => r.tenor, align: 'text', filter: 'pick', cellClass: 'sr-tnum' },
  /* 수준은 잉크다 — 색을 입히지 않는다 */
  { id: 'nowBp', header: '기준 대비', unit: 'bp', accessor: (r) => r.nowBp, align: 'num', digits: 1 },
  { id: 'cheapBp', header: '싼 정도', unit: 'bp', accessor: (r) => r.cheapBp, align: 'num', digits: 1 },
  {
    id: 'zAbs',
    header: 'z 절대',
    accessor: (r) => r.zAbs,
    align: 'num',
    kind: 'delta',
    good: GOOD.unknown,
    digits: 2,
  },
  /* z 셋 가운데 둘은 기본 보기에서 끈다 — 열 15개가 패널 폭을 넘겨 **문서 전체**가
     가로로 넘치고 있었다(실측 2026-11-03). 지우는 게 아니라 **고르게** 한다. */
  {
    id: 'zSector',
    header: 'z 섹터',
    accessor: (r) => r.zSector,
    align: 'num',
    kind: 'delta',
    good: GOOD.unknown,
    digits: 2,
    hidden: true,
  },
  {
    id: 'zCurve',
    header: 'z 커브',
    accessor: (r) => r.zCurve,
    align: 'num',
    kind: 'delta',
    good: GOOD.unknown,
    digits: 2,
    hidden: true,
  },
  {
    id: 'pct',
    /*  ★ **낱말을 갈랐다** (DEFS-LOCK D1, 2026-11-12). 앞 판은 「52주 자리」였고 그 글자가
        `scan/ta`·일봉·커브의 「1년 자리」(= min-max 위치)와 **같은 꼴로 읽혔다**. 이 열은
        랭크 백분위다(`v2:backend/app/rv.py::rank_pct:714-720`) — 다른 통계다. */
    header: RANK_PCT_WORD,
    help: RANK_PCT_DEF,
    accessor: (r) => r.pct,
    align: 'num',
    /* 막대는 수가 아니라 그림이라 `cell` 로 그린다. 정렬은 그래도 `accessor` 의 수를 본다. */
    cell: (r) => <PctBar pct={r.pct} />,
  },
  { id: 'carryBp', header: '캐리', unit: 'bp', accessor: (r) => r.carryBp, align: 'num', digits: 1 },
  { id: 'rollBp', header: '롤', unit: 'bp', accessor: (r) => r.rollBp, align: 'num', digits: 1 },
  { id: 'bufferBp', header: '버티는 폭', unit: 'bp', accessor: (r) => r.bufferBp, align: 'num', digits: 1 },
  {
    id: 'beOverSigma',
    header: '버티는 폭/σ',
    accessor: (r) => r.beOverSigma ?? null,
    align: 'num',
    digits: 2,
    format: 'level',
  },
  { id: 'range52', header: '52주 범위', accessor: (r) => r.range?.now ?? null, align: 'num', cell: (r) => <RangeBar r={r.range} /> },
  {
    id: 'score',
    header: '점수',
    accessor: (r) => r.score,
    align: 'num',
    format: 'level',
    digits: 1,
    hidden: true,
  },
  {
    id: 'rankDelta',
    header: '순위 변화',
    accessor: (r) => r.rankDelta,
    align: 'num',
    kind: 'delta',
    good: GOOD.unknown,
    digits: 0,
    hidden: true,
  },
  {
    id: 'short',
    header: '숏 수단',
    accessor: (r) => (r.shortable ? (r.shortVia ?? '가능') : '없음'),
    align: 'text',
    filter: 'pick',
    cellClass: MUTED_LABEL,
  },
]

export function CreditRvTable({ rows }: { rows: RvEndRow[] }) {
  return (
    <DataTable
      rows={rows}
      columns={CREDIT_COLUMNS}
      rowId={(r) => r.id}
      label="크레딧 RV — 싼 쪽과 비싼 쪽"
      pick
    />
  )
}

/* ══ 스왑포인트 ═══════════════════════════════════════════════════════════════ */

export type SwapRow = {
  id: string
  from: string
  to: string
  dyBp: number | null
  dyLinearBp: number | null
}

const SWAP_COLUMNS: DataColumn<SwapRow>[] = [
  { id: 'from', header: '팔 것', accessor: (r) => r.from, align: 'text', filter: 'pick', hideable: false },
  { id: 'to', header: '살 것', accessor: (r) => r.to, align: 'text', filter: 'pick', hideable: false },
  {
    id: 'dyBp',
    header: '얻는 금리', unit: 'bp',
    accessor: (r) => r.dyBp,
    align: 'num',
    kind: 'delta',
    good: GOOD.unknown,
    digits: 1,
  },
  { id: 'dyLinearBp', header: '직선 보간', unit: 'bp', accessor: (r) => r.dyLinearBp, align: 'num', digits: 1 },
]

export function SwapPointTable({ rows }: { rows: SwapRow[] }) {
  return (
    <DataTable
      rows={rows}
      columns={SWAP_COLUMNS}
      rowId={(r) => r.id}
      label="스왑포인트 — 같은 계열 안에서 테너를 바꿔 얻는 금리"
      windowRows={12}
    />
  )
}

/* ══ 캐리 + 롤 후보 ═══════════════════════════════════════════════════════════
 * 섹터 9 × 테너 9 = 81행. 앞 판은 섹터 이름을 **그 섹터 첫 줄에만** 적었는데 정렬을 달면
 * 그 칸이 거짓이 되므로 줄마다 적고 섹터를 고를 수 있게 했다.
 */

export type CandidateRow = RvCandidate & { id: string; sector: string }

const CANDIDATE_COLUMNS: DataColumn<CandidateRow>[] = [
  { id: 'sector', header: '섹터', accessor: (r) => r.sector, align: 'text', filter: 'pick', hideable: false },
  { id: 'tenor', header: '테너', accessor: (r) => r.tenor, align: 'text', filter: 'pick', cellClass: 'sr-tnum' },
  { id: 'dur', header: '듀레이션', accessor: (r) => r.dur, align: 'num', format: 'level', digits: 3 },
  { id: 'carryBp', header: '캐리', unit: 'bp', accessor: (r) => r.carryBp, align: 'num', digits: 2 },
  { id: 'rollBp', header: '롤', unit: 'bp', accessor: (r) => r.rollBp, align: 'num', digits: 2 },
  { id: 'trBp', header: '합', unit: 'bp', accessor: (r) => r.trBp, align: 'num', digits: 2 },
  { id: 'bepBp', header: '손익분기', unit: 'bp', accessor: (r) => r.bepBp, align: 'num', digits: 1 },
  {
    id: 'maturityHold',
    header: '만기 보유',
    accessor: (r) => (r.maturityHold ? '만기까지' : ''),
    align: 'text',
    cellClass: MUTED_LABEL,
  },
  {
    id: 'inHull',
    header: '유효 경계',
    accessor: (r) => (r.inHull ? '경계 위' : ''),
    align: 'text',
    cellClass: MUTED_LABEL,
  },
]

export function CandidateTable({ rows }: { rows: CandidateRow[] }) {
  return (
    <DataTable
      rows={rows}
      columns={CANDIDATE_COLUMNS}
      rowId={(r) => r.id}
      label="캐리 + 롤 아웃라이트 후보"
      pick
      windowRows={20}
    />
  )
}

/* ══ MR 보드 ══════════════════════════════════════════════════════════════════
 *
 * [OWNER 2026-11-03] 「기술지표 일원화했으면 **MR보드에서 다 연결해둔다거나** 이런거 다 어디갔냐」.
 *
 * ★★★ **칩 거르개가 여기 붙는다.** 2026-11-04 까지 이 표는 볼린저 칸(z·%B·밴드)만 들고
 *   칩 낱말을 **몰랐다** — 칩을 18 로 일원화한 레인이 `scan/ta` ↔ `scan/screener` 둘만
 *   이어 놓고 MR 보드를 빼먹었고, 캐논에는 ✅ 가 찍혀 있었다(문서가 코드보다 앞서 간 자리).
 *
 * ★ **단추는 `../_ChipPicker` 한 벌** · **셈은 `lib/scan.ts::mrChipScreen` 한 곳**이다.
 *   세 화면이 같은 줄에 같은 칩을 거는데 각자 `cond` 를 읽으면 한 자리에서 `.`(못 잼)을
 *   `false`(꺼짐)로 접는 날이 온다. 그래서 셋 가름을 이 파일에서 하지 않는다.
 *
 * ⚠ **두 날짜가 한 줄에 있다.** 수준·z·%B 는 `/api/mr/board`(라이브), 칩은 `scan_ta.json`
 *   (덤프를 돌린 날)이다. 같은 줄에 섞이므로 **둘을 같이 적는다** — 한쪽만 적으면 덤프가
 *   하루 낡았을 때 화면이 그 사실을 숨긴다.
 */

/** 보드의 열 — **창과 밴드를 라벨이 진다**(DEFS-LOCK D3). 그래서 상수가 아니라 함수다. */
function mrColumns(window: number, k: number): DataColumn<MrRow>[] {
  return [
  /* 순위는 원천(`/api/mr/board`)이 낸 수다. 표의 정렬과 섞지 않는다. */
  { id: 'rank', header: '순위', accessor: (r) => r.rank, align: 'num' },
  { id: 'label', header: '계열', accessor: (r) => r.label, align: 'text', filter: 'text', hideable: false },
  { id: 'defn', header: '정의', accessor: (r) => r.defn, align: 'text', cellClass: MUTED_LABEL },
  { id: 'v', header: '수준', accessor: (r) => r.v, align: 'num', format: 'level', digits: 2 },
  { id: 'unit', header: '단위', accessor: (r) => r.unit, align: 'text', filter: 'pick', cellClass: MUTED_LABEL },
  {
    id: 'd1',
    header: '전일',
    accessor: (r) => r.d1,
    align: 'num',
    kind: 'delta',
    /* 스프레드의 변화다 — 좁아지는 게 좋은지는 포지션이 말한다 ⇒ 색 없음 */
    good: GOOD.unknown,
    digits: 1,
  },
  {
    id: 'z',
    header: bandStatLabel('z', window, k),
    help: `${bandStatLabel('z', window, k)} — (수준 − 중심선) ÷ 표본 σ(ddof=1). 창 ${window}일 고정이고 계획면의 z 와 **다른 창**이다. ${ENGINE_SIGMA_NOTE}`,
    accessor: (r) => r.z,
    align: 'num',
    kind: 'delta',
    good: GOOD.unknown,
    digits: 2,
  },
  {
    id: 'pctB',
    header: bandStatLabel('%B', window, k),
    help: `${bandStatLabel('%B', window, k)} — (수준 − 아래밴드) ÷ (위 − 아래) × 100. 0~100 밖이 정상이다(밴드 밖). 표본 σ 로 옮긴 수다.`,
    accessor: (r) => r.pctB,
    align: 'num',
    format: 'level',
    digits: 1,
  },
  {
    id: 'state',
    header: '상태',
    /* ⚠ 이 판정은 **엔진의 모집단 σ** 그대로다 — 옆 z 와 규약이 다르다(D2 머리). */
    help: `밴드 밖/안 판정 — 엔진의 모집단 σ(ddof=0) 밴드 위에서 센 것이다. 옆 z·%B 는 표본 σ 로 옮겼으므로 ${(sigmaGapPct(window) ?? 0).toFixed(2)}% 폭의 얇은 구간에서 둘이 갈릴 수 있다.`,
    accessor: (r) => `${r.state.kind} ${r.state.days}일`,
    align: 'text',
    filter: 'pick',
    cellClass: MUTED_LABEL,
  },
  {
    id: 'triggers',
    header: '닿은 문턱',
    /* 치는 문턱이라 **엔진 σ 그대로**다 — 옮기면 화면이 권하는 레벨과 백테스트 진입이 갈린다. */
    help: '진입 문턱에 닿은 방향의 두 다리. 레벨은 엔진의 모집단 σ 밴드 그대로다(체결을 판정한 선이라 안 옮겼다). 거래할 수 없는 방향은 아예 안 싣는다.',
    accessor: (r) =>
      r.triggers
        .filter((t) => t.reached)
        .map((t) => t.legs)
        .join(' · '),
    align: 'text',
    cellClass: MUTED_LABEL,
  },
  /* 밴드는 수준이라 기본 보기에서 끈다 — 필요한 사람이 켠다 */
  { id: 'ma', header: '중심', accessor: (r) => r.ma, align: 'num', format: 'level', digits: 2, hidden: true },
  { id: 'upper', header: '위 밴드', accessor: (r) => r.upper, align: 'num', format: 'level', digits: 2, hidden: true },
  { id: 'lower', header: '아래 밴드', accessor: (r) => r.lower, align: 'num', format: 'level', digits: 2, hidden: true },
  {
    id: 'asof',
    header: '기준일',
    accessor: (r) => r.asof,
    align: 'text',
    cellClass: `sr-tnum ${MUTED_LABEL}`,
    hidden: true,
  },
  ]
}

/** 칩 열 둘 — **고른 칩이 있을 때만** 선다(없으면 빈 열 둘이 폭만 먹는다).
 *  열 정의가 칩 낱말을 풀어야 해서 함수다(스크리너의 `passedColumns` 와 같은 자리). */
/* MR 보드 표.
 *
 * ⛔ **칩 거르개를 2026-11-09 에 들어냈다** — [OWNER] 「블록 쌓아서 테크니컬 테스트해보는
 *   것 폐기」. 여기 있던 것은 칩을 AND 로 쌓아 25줄을 거르고 「답할 수 없음」을 따로
 *   세우던 칸이고, `scan/screener`·`scan/backtest` 와 한 몸이었다.
 * ★ **표는 그대로다.** 밴드 밖에 있는 줄을 보는 일은 칩과 무관하다.
 */
export function MrBoardTable({
  rows,
  window,
  k,
}: {
  rows: MrRow[]
  /** 보드가 쓴 창·밴드 — **라벨이 이 수를 진다**(D3). 응답의 `params` 에서 온다. */
  window: number
  k: number
}) {
  return (
    <DataTable
      rows={rows}
      columns={mrColumns(window, k)}
      rowId={(r) => r.id}
      label="MR 보드 — 지금 밴드 밖에 있는 것"
      pick
      windowRows={20}
    />
  )
}
