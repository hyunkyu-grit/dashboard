'use client'

import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import * as Popover from '@radix-ui/react-popover'
import {
  type ColumnDef,
  type FilterFn,
  type RowData,
  type SortFn,
  type TableState,
  columnFilteringFeature,
  columnGroupingFeature,
  columnVisibilityFeature,
  createExpandedRowModel,
  createFilteredRowModel,
  createGroupedRowModel,
  createSortedRowModel,
  rowExpandingFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Check, ChevronDown, ChevronRight, Columns3, Funnel, Group } from 'lucide-react'
import { type KeyboardEvent, type MouseEvent, type ReactNode, useMemo, useRef, useState } from 'react'
import { DeltaCell, Unit } from '@/components/DeltaCell'
import { type Good, signed, level } from '@/lib/format'

/* 표 원시형 ① — **열 고르는 표** 하나.
 *
 * `.claude/rules/frontend.md` 의 「원시형 넷」 표에서 ①번 칸이 ⛔ 였다: 「없다 — 39화면이
 * 각자 짠다」. 실측 2026-11-03 에 `<tr>/<td>/<th>` 가 **2,495개**였고 정렬·거르기·열
 * 고르개가 있는 화면은 **0** 이었다. 그런데 `@tanstack/react-table` 9.3.1 과
 * `@tanstack/react-virtual` 3.14 는 **이미 깔려 있었고 import 가 0** 이었다.
 *
 * Koyfin 번들을 열어 확인한 것: 저쪽 표가 바로 이 라이브러리다(`getCoreRowModel`·
 * `getSortedRowModel`·`getFilteredRowModel` 이 `bundle.vendor~main` 에 런타임째 있다).
 * 그래서 「비슷한 것을 짓는다」가 아니라 **같은 부품에 우리 축을 끼운다**가 맞는 계획이다.
 *
 * ── 이 부품이 «모르는» 것 ─────────────────────────────────────────────────────
 * 값의 뜻을 모른다. 어느 쪽이 좋은지(`good`)·몇 자리인지(`digits`)·단위가 무엇인지(`unit`)는
 * **열 정의가 들고 온다.** 그래서 「`DeltaCell` 에 `good` 을 반드시 적는다」는 규약이
 * 부품으로 옮겨도 살아 있다 — 변화 열(`kind: 'delta'`)은 **타입이 `good` 을 요구한다**
 * (`guards/delta-good` 는 글자를 세고, 여기서는 컴파일러가 센다. 둘 다 있어야 한다:
 * 가드는 `DeltaCell` 을 손으로 쓴 자리를, 타입은 열 정의를 지킨다).
 *
 * ── 하지 않는 것 ────────────────────────────────────────────────────────────
 * · **셈하지 않는다.** 집계(`reduce`)는 `lib/windows.ts` 몫이다. 이 부품은 정렬·거르기·
 *   고르기만 한다 — 자리계산과 서식은 셈이 아니다(캐논).
 * · **순위를 다시 매기지 않는다.** 원천이 `rank` 를 주면 그 열을 그대로 보인다. 정렬은
 *   «보는 순서»이고 순위는 «원천이 낸 수»다 — 섞으면 주간 리포트와 화면이 갈린다.
 * · **shadcn CLI 를 쓰지 않았다.** 복사해 오는 코드에 `truncate`·`line-clamp` 가 섞여 있어
 *   캐논(말줄임 금지)과 싸운다. Radix 프리미티브는 스타일이 없어서 그 문제가 없다 —
 *   칠은 전부 우리 토큰이다.
 */

/* ── 표 기능 등록 ────────────────────────────────────────────────────────────
 * ★ **모듈 바깥(모듈 스코프)에 둔다.** v9 는 `features`·`columns`·`data` 가 렌더마다 새
 * 객체면 행 모델 일을 전부 버린다(라이브러리 문서의 「stable-input rules」). 컴포넌트
 * 안에서 `tableFeatures({...})` 를 부르면 조용히 느려지고 렌더 고리가 돌 수 있다.
 * 행 모델 슬롯은 제 전제 기능 **뒤에** 적는다 — 순서가 규칙이다. */
const features = tableFeatures({
  columnVisibilityFeature,
  columnFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  columnGroupingFeature,
  groupedRowModel: createGroupedRowModel(),
  rowExpandingFeature,
  expandedRowModel: createExpandedRowModel(),
})
type Features = typeof features

/** 이 표 인스턴스의 타입 한 벌. **고른 상태 타입을 «못 박아» 둔다** — 안 박으면 하위
 *  부품의 `ReturnType<typeof useTable<…>>` 에서 `TFeatures` 가 안 풀려
 *  `table.state.columnFilters` 가 「없는 속성」이 된다(실제로 묶기를 더하자 그렇게 났다). */
type Tbl<T extends RowData> = ReturnType<typeof useTable<Features, T, TableState<Features>>>

/* ══ 열 정의는 «자료»다 ═══════════════════════════════════════════════════════
 * frontend.md 규칙 ②: 「열 정의를 자료로 두어라(배열로 넘기면 나중에 부품으로 옮긴다)」.
 * 이 타입이 그 배열의 모양이다.
 *
 * ⚠ 열 정의는 **클라이언트 모듈에 둔다.** `accessor`·`cell` 은 함수라 서버 컴포넌트가
 *   클라이언트로 넘길 수 없다(RSC 경계는 함수를 직렬화하지 못한다). 그래서 화면마다
 *   `'use client'` 파일 하나에 열 배열을 두고, 서버 `page.tsx` 는 **자료만** 넘긴다. */

export type DataAlign = 'num' | 'text'

/** 거르개 모양. **둘뿐이다** — 수 범위 거르개를 안 두는 까닭은 아래 `filterPick` 머리말. */
export type DataFilter = 'text' | 'pick'

/** 수 서식. `lib/format.ts` 의 둘을 가리킨다 — 이름을 새로 짓지 않는다. 이름표는
 *  `'accounting'` 이지만 [job5 2026-11-06] 이후 실제로 부르는 함수는 `signed()`다 —
 *  천단위 쉼표를 넣는 쪽이라는 뜻만 남았고, 음수 괄호는 더는 뜻에 없다(어디서나
 *  빼기표다). 태그 이름은 호출부 수가 많아 그대로 둔다.
 *  · `accounting` — 천단위 쉼표 + 음수는 빼기표(`signed`). 기본값.
 *  · `level`      — 수준. `toFixed` 그대로. 쉼표를 안 넣는다. */
export type DataNumFormat = 'accounting' | 'level'

type ColumnBase<T> = {
  /** 열 식별자. 열 고르개 상태와 거르개 상태의 열쇠다 — 화면 안에서 유일해야 한다. */
  id: string
  header: string
  /**
   * **정렬·거르기가 보는 값.** 그린 것이 아니라 수나 글자를 돌려준다.
   * 못 잰 값은 `null` 로 둔다 — 0 으로 지어내면 정렬이 「안 움직였다」로 거짓말한다.
   */
  accessor: (row: T) => string | number | null | undefined
  /** 숫자 열이면 `'num'`. 머리도 제 열과 같은 쪽에 선다(`.sr-table th.sr-num`). */
  align: DataAlign
  /**
   * 수 뒤 작은 꼬리 — Koyfin ② 행렬의 `38.3bp` 다. **칸에만** 서고 머리에는 안 선다.
   *
   * 기본은 캐논대로 **단위를 열 머리에** 두는 것이고(`header: '캐리+롤 (bp)'`), 이건
   * 한 열에 여러 단위가 섞이거나 칸 하나가 단위째 읽혀야 할 때의 예외다. 둘을 같이 쓰면
   * 머리와 칸이 같은 말을 두 번 한다 — 그래서 머리에서는 안 그린다.
   */
  unit?: string
  digits?: number
  /** 열 폭 — **문자 수**(`ch`). 램프 밖 px 을 지어내지 않으려고 글자 폭에 매단다.
   *  정렬로 줄이 바뀔 때 열이 떠는 것을 막는 자리다. 안 적으면 내용이 폭을 정한다. */
  width?: number
  /** 수·글자가 아닌 것을 그릴 때(막대·칩·여러 값). 정렬·거르기는 그래도 `accessor` 를 본다. */
  cell?: (row: T) => ReactNode
  /** 열 고르개에서 끌 수 있나. 기본 `true`. 그 표가 무엇의 표인지 말하는 열은 `false`. */
  hideable?: boolean
  /** 처음부터 숨겨 둘 열. 22열 표의 **기본 보기를 좁히는** 자리다 — 지우는 게 아니다. */
  hidden?: boolean
  filter?: DataFilter
  /**
   * 처음부터 걸려 있는 조건. **「덜 올리기」의 자리**다.
   *
   * [OWNER 2026-11-03] 「우리가 보는 크레딧은 여덟의 각 테너들만 확인하고 나머지는 별로
   * 관심 없음」 ⇒ 684행짜리 책을 다 올리는 것이 아니라 **기본이 여덟**이고 나머지는 켜서
   * 본다. `hidden`(열을 숨김)의 **행 쪽 짝**이다.
   *
   * ⚠ 기본 조건은 **지우기가 아니다.** 거르개가 전체 목록을 그대로 보이고 「조건 비우기」가
   *   한 번에 푼다. 그래서 화면이 **기본이 걸려 있다는 사실을 말해야** 한다 — 손잡이의
   *   「줄 N 가운데 M · 조건 K개」가 그 말이고, 부르는 쪽이 한 줄 더 적는다.
   */
  defaultFilter?: string | string[]
  format?: DataNumFormat
  /** 칸에 붙일 클래스(`sr-mono`·흐림 글자). 램프 안 토큰만. */
  cellClass?: string
  /**
   * 열 머리에 붙는 **한 줄 정의** (DEFS-LOCK D1/D3, 2026-11-12).
   *
   * 「같은 낱말이 두 통계를 가리킨다」를 고치려면 라벨을 가르는 것만으로는 모자라다 —
   * 읽는 사람이 **그 열이 무엇인지** 그 자리에서 확인할 수 있어야 한다. 그래서 정의를
   * 열 정의가 들고 오고 머리가 `title` 로 적는다(`EXPLORE_SPEC.md` Step 3 §B).
   *
   * ⚠ 낱말과 정의를 **화면마다 적지 않는다** — 정본은 `lib/format.ts`(백분위 둘) ·
   *   `lib/scan.ts`(z·%B 라벨 짓는 함수)다.
   */
  help?: string
}

/**
 * 한 열.
 *
 * ★ **변화 열은 `good` 을 «반드시» 적는다.** 판별 합집합이라 `kind: 'delta'` 를 적는
 *   순간 컴파일러가 `good` 을 요구한다 — 기본값에 기댈 길이 없다. 왜 그렇게까지 하나:
 *   `components/DeltaCell.tsx` 의 기본값은 `'down'`(금리)이고, 가격·순매수 칸이 그 기본값을
 *   먹으면 **거꾸로 칠해지는데 오류가 안 난다**. 색이 틀리면 화면은 멀쩡해 보인다.
 */
export type DataColumn<T> =
  | (ColumnBase<T> & {
      /** 변화분 칸 — 색 + 글리프 + 무부호. **바탕은 안 깐다**(`tint` 를 켜지 않는 한). */
      kind: 'delta'
      /**
       * **바탕 틴트.** 이 표가 **행렬**(행 × 열이 둘 다 축인 격자)일 때만 켠다.
       *
       * 목록형 표의 기본은 민무늬다 — 코이핀 실측(`082311`·`082621`)에서 목록 표의 변화
       * 칸은 바탕이 없고 행렬 칸만 칠해져 있다. `components/DeltaCell.tsx` 머리에 세 자리
       * (목록·행렬·순위)를 가른 표가 있다.
       */
      tint?: boolean
      /**
       * 이 수가 **어느 쪽으로 가면 우리에게 좋은가.** 금리 `'down'` · 가격 `'up'` ·
       * z·백분위·저평가·기울기 `'none'`(좋/나쁨이 없으므로 색을 안 입힌다).
       *
       * ★ 함수도 받는다 — `scan/screener` 는 **한 열에 세 원천의 줄이 섞여** 있어서
       *   좋/나쁨이 줄마다 다르다(`lib/scan.ts::screenerRows` 가 줄마다 정해 준다).
       *   그 경우에도 「생각한 적이 없는 칸」은 없다: 함수를 적는 것도 적는 것이다.
       */
      good: Good | ((row: T) => Good)
    })
  | (ColumnBase<T> & { kind?: 'value' })

/* ══ 정렬 ═════════════════════════════════════════════════════════════════════
 * ★ 비교자는 **오름차순만** 돌려준다. 내림차순은 행 모델이 뒤집는다 — 비교자 안에서
 *   뒤집으면 두 번 뒤집혀 정렬이 안 바뀐 것처럼 보인다(라이브러리가 경고하는 함정).
 * ★ 못 잰 값은 `accessorFn` 에서 `undefined` 로 내려가고 `sortUndefined: 'last'` 가
 *   **방향과 무관하게** 끝으로 보낸다. `null` 을 0 으로 취급하면 「못 잼」이 「0」이 되고,
 *   그건 캐논이 금지한 섞음이다. */

/* biome-ignore lint/suspicious/noExplicitAny: 비교자·거르개는 **모든 줄 타입**에 쓰이는
     공용이고, 라이브러리가 `FilterFn<Features, T>` 의 `T` 를 열 정의의 구체 타입과 맞춰 본다.
     `unknown` 은 `RowData` 제약에 걸리고, `RowData` 자신도 열 정의에 안 들어간다(2026-11-11
     둘 다 재 봤다 — tsc TS2344·TS2322). 좁히려면 라이브러리의 변성을 고쳐야 한다. */
export const sortNum: SortFn<Features, any> = (a, b, id) => {
  const x = a.getValue(id)
  const y = b.getValue(id)
  if (typeof x !== 'number' || typeof y !== 'number') return 0
  return x < y ? -1 : x > y ? 1 : 0
}

/** 글자 열은 **한국어 정렬**이다. `localeCompare('ko')` 가 없으면 「가」와 「나」가 코드포인트
 *  순으로 서고, 한글·숫자·영문이 섞인 종목명에서 사람이 찾던 자리에 안 선다. */
/* biome-ignore lint/suspicious/noExplicitAny: 비교자·거르개는 **모든 줄 타입**에 쓰이는
     공용이고, 라이브러리가 `FilterFn<Features, T>` 의 `T` 를 열 정의의 구체 타입과 맞춰 본다.
     `unknown` 은 `RowData` 제약에 걸리고, `RowData` 자신도 열 정의에 안 들어간다(2026-11-11
     둘 다 재 봤다 — tsc TS2344·TS2322). 좁히려면 라이브러리의 변성을 고쳐야 한다. */
export const sortText: SortFn<Features, any> = (a, b, id) =>
  String(a.getValue(id) ?? '').localeCompare(String(b.getValue(id) ?? ''), 'ko')

/* ══ 거르기 ═══════════════════════════════════════════════════════════════════ */

/** 포함 거르개. 빈 글자는 **조건을 안 건 것**이지 「빈 칸만」이 아니다. */
/* biome-ignore lint/suspicious/noExplicitAny: 비교자·거르개는 **모든 줄 타입**에 쓰이는
     공용이고, 라이브러리가 `FilterFn<Features, T>` 의 `T` 를 열 정의의 구체 타입과 맞춰 본다.
     `unknown` 은 `RowData` 제약에 걸리고, `RowData` 자신도 열 정의에 안 들어간다(2026-11-11
     둘 다 재 봤다 — tsc TS2344·TS2322). 좁히려면 라이브러리의 변성을 고쳐야 한다. */
export const filterText: FilterFn<Features, any> = (row, id, value) => {
  const q = String(value ?? '').trim().toLowerCase()
  if (q === '') return true
  return String(row.getValue(id) ?? '').toLowerCase().includes(q)
}

/**
 * 값 고르기 거르개.
 *
 * ★★ **수 범위 거르개를 두지 않은 까닭.** 범위를 걸면 그 값이 `null` 인 줄은 「조건에 안
 *    맞는다」가 아니라 **「조건을 답할 수 없다」**인데, 표가 그 둘을 한 번에 떨어뜨리면
 *    화면이 거짓말을 한다(캐논: 「0」과 「아직 못 잰다」를 섞지 않는다). 그 셋 가름은
 *    `lib/scan.ts::screen()` 이 이미 제대로 하고 있으므로 **여기서 두 번째 판본을 만들지
 *    않는다** — 같은 양을 두 자리에서 다르게 세는 것이 이 리포에서 되풀이된 결함이다.
 *    값 고르기는 그 함정이 없다: **빈 칸도 고를 수 있는 값으로 목록에 선다.**
 */
/* biome-ignore lint/suspicious/noExplicitAny: 비교자·거르개는 **모든 줄 타입**에 쓰이는
     공용이고, 라이브러리가 `FilterFn<Features, T>` 의 `T` 를 열 정의의 구체 타입과 맞춰 본다.
     `unknown` 은 `RowData` 제약에 걸리고, `RowData` 자신도 열 정의에 안 들어간다(2026-11-11
     둘 다 재 봤다 — tsc TS2344·TS2322). 좁히려면 라이브러리의 변성을 고쳐야 한다. */
export const filterPick: FilterFn<Features, any> = (row, id, value) => {
  const picked = value as string[] | undefined
  if (!picked || picked.length === 0) return true
  return picked.includes(String(row.getValue(id) ?? ''))
}

/** 빈 칸을 고를 수 있게 하는 이름표. 값 자체는 빈 글자다. */
export const BLANK_LABEL = '빈 칸'

/**
 * 한 열의 **서로 다른 값**을 한국어 순으로. 값 고르기 거르개의 목록이다.
 *
 * 빈 칸을 목록에서 빼지 않는다 — 빼면 「빈 칸인 줄」을 고를 길이 없어지고, 거르개가
 * 조용히 그 줄을 없는 것처럼 다룬다.
 */
export function distinctValues<T>(rows: readonly T[], accessor: (row: T) => unknown): string[] {
  const seen = new Set<string>()
  for (const r of rows) {
    const v = accessor(r)
    seen.add(v == null ? '' : String(v))
  }
  return [...seen].sort((a, b) => {
    if (a === '') return 1
    if (b === '') return -1
    return a.localeCompare(b, 'ko')
  })
}

/* ══ 칸 그리기 ════════════════════════════════════════════════════════════════ */

/**
 * 못 잰 칸. **0 이 아니다** — 화면이 그렇게 말해야 한다.
 *
 * ★ 글자가 `-` 다(앞 판은 `·`). 코이핀 `ecal`·`gyld` 가 빠진 값에 `-` 를 쓰고,
 *   `.claude/rules/frontend.md` 가 두 곳에서 그렇게 적었다 — 「못 잰 칸은 `-`」·
 *   「빠진 값은 칸에 `-` 로 둔다. 문장으로 설명하지 않는다」.
 * ⚠ 이 리포의 **다른 화면들은 아직 `·` 를 쓴다.** 표 부품을 지나는 칸만 바뀐다 —
 *   한 번에 갈려면 `lib/format.ts` 에 글자를 두고 모두가 거기서 읽어야 하고, 그건
 *   이 레인 밖이다.
 */
const MISSING = '-'

export function cellText<T>(col: DataColumn<T>, row: T): string {
  const v = col.accessor(row)
  if (v == null || v === '') return MISSING
  if (typeof v !== 'number') return String(v)
  if (col.format === 'level') return level(v, col.digits ?? 2)
  return signed(v, col.digits ?? 0)
}

function renderCell<T>(col: DataColumn<T>, row: T): ReactNode {
  if (col.cell) return col.cell(row)
  if (col.kind === 'delta') {
    const v = col.accessor(row)
    const good = typeof col.good === 'function' ? col.good(row) : col.good
    /* 꼬리를 **변화 셀 안에** 넣는다. 틴트를 켠 칸은 가장자리까지 칠해지므로 꼬리가 밖에 서면
       칠 밖으로 밀려난다 — 코이핀 행렬은 `%` 가 칠 «안»에 있다(`082621` 실측). 꼬리는
       부호가 아니라 단위이므로 거기서도 좋/나쁨 색을 안 물려받는다(`DeltaCell::Unit`). */
    return (
      <DeltaCell
        delta={typeof v === 'number' ? v : null}
        good={good}
        digits={col.digits ?? 1}
        tint={col.tint}
        unit={typeof v === 'number' ? col.unit : undefined}
      />
    )
  }
  const text = cellText(col, row)
  if (text === MISSING) return <span className="text-[var(--color-fg-muted)]">{MISSING}</span>
  if (!col.unit) return text
  return (
    <>
      {text}
      <Unit unit={col.unit} />
    </>
  )
}

/* ══ 칠 ═══════════════════════════════════════════════════════════════════════
 * 램프 안에서만. 색은 `var(--color-*)`, 높이는 `h-(--row-*)`, 간격은 `0.5 1 1.5 2 3 4`.
 * ⛔ 강조색(`--color-accent`)을 **수 자리에 쓰지 않는다** — 브랜드 파랑과 나쁨 빨강을
 *    못 가른다(`guards/direction-color`). 그래서 정렬 상태는 **색이 아니라 글리프와 중량**
 *    으로 말한다. */

/* 도구 줄 — **코이핀 `sprd` 를 재서 맞췄다**(2026-11-03).
 *
 * 잰 것(`koyfin_live/sprd_스프레드쌍행렬.jpg`, 1568px 폭 · `laneB/measure_koyfin3.py`):
 *   · 위아래 헤어라인 사이 **34px 짜리 띠**     → `--row-control`(32). 램프에 34 가 없다.
 *     2px 차이는 **램프를 안 깨려고 둔 것**이고, 바꾸려면 램프를 재서 바꿔야 한다.
 *   · 띠 바탕 밝기 **234/255** = `#eaeaec`      → `--color-control` 과 **같은 값**이었다.
 *   · 글자 캡 높이 9px                          → 12px = `--text-body`
 *   · **세로 구분선 0개**                        → 첫 판에 넣었던 `border-l` 을 뺐다.
 *   · 단추에 테두리·상자 **없음**, 틈 97/21/22px → `gap-3`(12px)
 *
 * ★ 세 번 고친 자리다: ① 테두리 상자 → ② 테두리 없이 세로선 → ③ **띠 + 선 없음**.
 *   ①②는 글로만 보고 지었고 ③만 **재서** 지었다.
 */
const TRIGGER =
  'rounded-control text-body inline-flex h-(--row-chip) items-center gap-1 px-1.5 text-[var(--color-fg-secondary)] hover:bg-[var(--color-surface-2)]'

/** 도구 줄 자체 — 띠다. 표 **바로 위**에 붙는다. */
const TOOLBAR =
  'flex h-(--row-control) flex-wrap items-center gap-3 border-y border-[var(--color-hairline)] bg-[var(--color-control)] px-2'

const SURFACE =
  'rounded-panel z-10 flex flex-col gap-0.5 border border-[var(--color-hairline)] bg-[var(--color-popover)] p-1.5'

const MENU_ITEM =
  'rounded-control text-body flex items-center gap-1.5 px-1.5 py-1 data-highlighted:bg-[var(--color-control)]'

/** 열 머리 단추. 과녁을 24px 로 넓히되 **그림을 키우지 않는다** — 패딩을 음수 마진으로 받는다
 *  (`--row-chip` 28 자체가 24 를 넘는다). 캐논의 「패딩을 음수 마진으로 받아 판정만 넓힌다」.
 *  ⚠ 앞 글은 「`--row-colhead` 20 + 4 = 28」이었는데 그 토큰은 **40px** 이다 — 수가
 *    우연히 28 로 같았을 뿐 셈이 틀렸다(2026-11-12). */
const HEAD_BUTTON =
  '-mx-2 -my-1 inline-flex items-center gap-1 px-2 py-1'

/** 묶음 머리 단추 — 전폭이고 왼쪽부터 찬다. 과녁은 행 전체다. */
const GROUP_BUTTON = '-mx-2 -my-1 flex w-full items-center gap-1.5 px-2 py-1 text-left'

/** 고른 행의 왼쪽 강조 막대. `app/(shell)/quotes/bonds/PickRow.tsx` 의 글자 그대로 —
 *  레일의 활성 항목과 같은 모양·같은 수다. 틴트는 캐논의 `.sr-table-pick tr[aria-current]`
 *  가 이미 깔아 준다. */
const PICK_BAR = '[&>td:first-child]:shadow-[inset_3px_0_0_var(--color-accent)]'

/* ══ 부품 ═════════════════════════════════════════════════════════════════════ */

export type DataTableProps<T extends RowData> = {
  rows: readonly T[]
  columns: readonly DataColumn<T>[]
  /** 행 식별자. 고르기와 React 열쇠가 같이 쓴다 — 자리(index)로 짓지 않는다(정렬하면 어긋난다). */
  rowId: (row: T) => string
  /** 표가 무엇의 표인가. 스크린리더가 읽는다. */
  label: string
  /** 행을 고를 수 있나. `aria-current` + `sr-table-pick` 틴트 + ↑↓/Enter/Esc. */
  pick?: boolean
  /** 고른 행이 바뀔 때. 주소에 싣고 싶으면 이 자리에서 받는다(`quotes/bonds` 가 그렇게 한다). */
  onPick?: (id: string | null) => void
  /** 상자 안 스크롤을 몇 행 높이로 열까. 안 적으면 표 전체가 선다. */
  windowRows?: number
  /**
   * 가상 스크롤.
   *
   * ★ **기본이 꺼짐이고, 그게 측정에 맞는 기본값이다.** 2026-11-03 실측: 39화면에서 200행을
   *   넘는 표는 `credit/ladder`(213행) **하나**뿐이고 나머지는 ≤120행이라 DOM 이 감당한다.
   *   **200행을 넘을 때만** 켜라 — 그 아래에서는 얻는 것이 없고 아래 비용만 치른다.
   *
   * ⚠ 비용 둘(그래서 기본값이 꺼짐이다):
   *   ① 자리를 비워 두는 행이 필요해서 **그 한 칸에만 인라인 `height` 를 쓴다**. 캐논은
   *      「셀에 인라인 padding·height 금지」이고 그 규칙의 과녁은 **자료 칸**이다 — 이 칸은
   *      자료가 없는 자리틀이다. 그래도 예외는 예외이므로 켤 때만 생긴다.
   *   ② ↑↓ 가 **DOM 형제**로 이웃을 찾는다(`quotes/bonds` 규약). 창 밖 행은 DOM 에 없으니
   *      Home/End 가 「그려진 창의 끝」까지만 간다. 고르기와 같이 켜면 그 한계를 알고 켜라.
   */
  virtual?: boolean
  /** 머리 손잡이(열 고르개·거르개·센 수)를 보일까. 작은 표에서는 끈다. */
  tools?: boolean
}

export function DataTable<T extends RowData>({
  rows,
  columns,
  rowId,
  label,
  pick = false,
  onPick,
  windowRows,
  virtual = false,
  tools = true,
}: DataTableProps<T>) {
  /* 열 정의 → 라이브러리 열 정의. `columns` 는 호출하는 쪽이 모듈 스코프에 두므로 이
     `useMemo` 는 사실상 한 번만 돈다 — 안 두면 렌더마다 행 모델이 버려진다. */
  const defs = useMemo<ColumnDef<Features, T>[]>(
    () =>
      columns.map((col) => ({
        id: col.id,
        header: col.header,
        /* 못 잰 값은 `undefined` 로 내려보낸다 — `sortUndefined: 'last'` 가 그걸 본다. */
        accessorFn: (row: T) => {
          const v = col.accessor(row)
          return v == null || v === '' ? undefined : v
        },
        cell: (ctx: { row: { original: T } }) => renderCell(col, ctx.row.original),
        enableHiding: col.hideable !== false,
        enableColumnFilter: col.filter != null,
        /* 값을 **고를** 만한 열이면 **묶을** 만한 열이다 — 둘 다 「같은 값이 여럿」인
           열의 성질이다. 그래서 따로 적게 하지 않고 거르개 모양에서 따라온다. */
        enableGrouping: col.filter === 'pick',
        filterFn: col.filter === 'pick' ? filterPick : filterText,
        sortFn: col.align === 'num' ? sortNum : sortText,
        sortUndefined: 'last' as const,
      })),
    [columns],
  )

  const initialState = useMemo(
    () => ({
      columnVisibility: Object.fromEntries(
        columns.filter((c) => c.hidden).map((c) => [c.id, false]),
      ),
      /* 묶었을 때 **접혀 있지 않다.** 접힌 채로 그리면 「자료가 없다」와 구별이 안 된다. */
      expanded: true as const,
      columnFilters: columns
        .filter((c) => c.defaultFilter != null)
        .map((c) => ({ id: c.id, value: c.defaultFilter })),
    }),
    [columns],
  )

  const table = useTable<Features, T, TableState<Features>>({
    features,
    columns: defs,
    data: rows as T[],
    initialState,
    getRowId: rowId,
    enableSortingRemoval: true,
  })

  const byId = useMemo(() => new Map(columns.map((c) => [c.id, c])), [columns])
  const bodyRows = table.getRowModel().rows
  const leafCount = table.getVisibleLeafColumns().length
  /* ★ **그려진 줄 수 ≠ 자료 줄 수.** 묶으면 묶음 머리도 행 모델의 행이라, 손잡이가
     「줄 93 가운데 **99**」라는 말이 안 되는 수를 적었다(실제로 그렇게 찍혔다). 사람이
     세고 싶은 것은 **잎**이다 — 라이브러리 문서가 「rendered rows 를 record 로 다루지
     마라」로 못 박은 바로 그 함정이다. */
  const leafRows = table.getRowModel().flatRows.filter((r) => !r.getIsGrouped()).length

  /* ── 고르기 ──────────────────────────────────────────────────────────────
     주소에 싣지 않고 이 부품 안에 둔다. `quotes/bonds` 는 고른 종목이 **옆 패널을 바꾸므로**
     주소가 정본이어야 했다. 여기서는 「지금 어느 줄을 읽고 있나」뿐이라 지역 상태가 맞다 —
     `onPick` 을 받으면 부르는 쪽이 주소에 실을 수 있다. */
  const [picked, setPicked] = useState<string | null>(null)
  const choose = (id: string | null) => {
    setPicked(id)
    onPick?.(id)
  }

  const onRowClick = (e: MouseEvent<HTMLTableRowElement>, id: string) => {
    /* 칸 안의 링크·단추는 제 일을 한다. 숫자를 긁어 복사하는 중이면 고르기가 아니다. */
    if ((e.target as HTMLElement).closest('a, button')) return
    if (window.getSelection()?.toString()) return
    choose(id)
  }

  /* 키보드 — `quotes/bonds/PickRow.tsx` 와 **같은 규약**이다. 이웃은 DOM 의 형제 행으로
     찾는다: 행마다 목록을 들려 주면 213행이 213개짜리 배열을 각자 들고, 정렬이 바뀌면
     그것과 또 어긋난다. 형제는 화면이 그린 순서 그대로라 어긋날 길이 없다. */
  const onRowKey = (e: KeyboardEvent<HTMLTableRowElement>, id: string) => {
    const tr = e.currentTarget
    /** 이웃으로 간다. **묶음 머리는 건너뛴다** — 고를 수 있는 줄이 아니다.
     *  `next` 가 어느 쪽으로 걷는지 받으므로 Home/End 도 같은 길을 쓴다. */
    const go = (from: Element | null | undefined, next: (el: Element) => Element | null) => {
      let el = from
      while (el instanceof HTMLTableRowElement && !el.dataset.pickId) el = next(el)
      if (!(el instanceof HTMLTableRowElement) || !el.dataset.pickId) return
      e.preventDefault()
      el.focus()
      choose(el.dataset.pickId)
    }
    const down = (el: Element) => el.nextElementSibling
    const up = (el: Element) => el.previousElementSibling
    switch (e.key) {
      case 'ArrowDown':
        go(tr.nextElementSibling, down)
        break
      case 'ArrowUp':
        go(tr.previousElementSibling, up)
        break
      case 'Home':
        go(tr.parentElement?.firstElementChild, down)
        break
      case 'End':
        go(tr.parentElement?.lastElementChild, up)
        break
      case 'Enter':
      case ' ':
        e.preventDefault()
        choose(id)
        break
      case 'Escape':
        e.preventDefault()
        choose(null)
        break
      default:
    }
  }

  /* ── 가상 스크롤 ─────────────────────────────────────────────────────────── */
  const boxRef = useRef<HTMLDivElement>(null)
  const virt = useVirtualizer({
    count: bodyRows.length,
    getScrollElement: () => boxRef.current,
    /* 행 높이는 램프가 정한다 — **표 줄은 32**(`--row-body`), 고를 수 있든 아니든
       같다(명세 §7 「table row 32」). 앞 판은 `--row-pick` 과 둘로 갈려 있었다.
       상자에서 **읽어** 쓴다 —
       여기 수를 적으면 램프를 두 자리에 적는 것이 된다. 상자가 아직 없을 때만 22 로 시작하고
       그 뒤는 `measureElement` 가 실측으로 고친다. */
    estimateSize: () => {
      const box = boxRef.current
      if (!box) return 22
      const name = '--row-body'
      return Number.parseFloat(getComputedStyle(box).getPropertyValue(name)) || 22
    },
    overscan: 12,
    enabled: virtual,
  })
  const items = virtual ? virt.getVirtualItems() : null
  const shown = items ? items.map((it) => bodyRows[it.index]).filter((r) => r != null) : bodyRows
  const padTop = items && items.length > 0 ? (items[0]?.start ?? 0) : 0
  const padBottom =
    items && items.length > 0 ? virt.getTotalSize() - (items[items.length - 1]?.end ?? 0) : 0

  /* ── 머리 손잡이가 말하는 수 ─────────────────────────────────────────────── */
  const hideable = columns.filter((c) => c.hideable !== false)
  const filterable = columns.filter((c) => c.filter != null)
  const groupable = columns.filter((c) => c.filter === 'pick')
  const activeFilters = table.state.columnFilters.length
  const _sortedBy = table.state.sorting[0]

  const body = (
    <table className={pick ? 'sr-table sr-table-pick' : 'sr-table'} aria-label={label}>
      {columns.some((c) => c.width != null) && (
        <colgroup>
          {table.getVisibleLeafColumns().map((lc) => {
            const col = byId.get(lc.id)
            return (
              <col
                key={lc.id}
                /* 폭은 **문자 수**다. 정렬로 줄이 바뀔 때 열이 떠는 것을 막는 유일한 자리 —
                   `ch` 라 글자 크기를 바꾸면 같이 따라온다(px 을 박으면 안 따라온다). */
                style={col?.width == null ? undefined : { width: `${col.width}ch` }}
              />
            )
          })}
        </colgroup>
      )}
      <thead>
        {table.getHeaderGroups().map((group) => (
          <tr key={group.id}>
            {group.headers.map((header) => {
              const col = byId.get(header.column.id)
              const dir = header.column.getIsSorted()
              return (
                <th
                  key={header.id}
                  className={col?.align === 'num' ? 'sr-num' : undefined}
                  /* 한 줄 정의 — 네이티브 tooltip 으로 둔다(새 부품을 안 만든다). */
                  title={col?.help}
                  aria-sort={
                    dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : 'none'
                  }
                >
                  <button
                    type="button"
                    onClick={header.column.getToggleSortingHandler()}
                    className={HEAD_BUTTON}
                    aria-label={`${col?.header ?? header.column.id} 로 정렬`}
                  >
                    {col?.header ?? header.column.id}
                    {/* 정렬 상태는 글리프와 중량으로 말한다 — 색은 좋/나쁨의 것이다.
                        ★ **정렬 중인 열에만** 선다. 첫 판은 모든 열에 `↕` 를 늘 띄웠는데,
                        실물(`koyfin_live/sprd`)의 열 머리는 **글자뿐**이고 열이 열하나면
                        그 글리프들이 머리줄을 다 먹는다 — 찍어 놓고 나란히 보니 그게
                        제일 먼저 보였다. 「정렬할 수 있다」는 단추와 `aria-sort` 가 말한다. */}
                    {dir === false ? null : <span aria-hidden>{dir === 'asc' ? '↑' : '↓'}</span>}
                  </button>
                </th>
              )
            })}
          </tr>
        ))}
      </thead>
      <tbody>
        {padTop > 0 && (
          <tr aria-hidden>
            <td colSpan={leafCount} style={{ height: padTop, padding: 0, border: 0 }} />
          </tr>
        )}
        {shown.map((row, i) => {
          const id = row.id
          /* 묶음 머리 — Koyfin `sprd` 의 AUSTRALIA / BRAZIL / CANADA 띠. 전폭 한 줄이고
             **고르는 행이 아니다**(자료가 아니라 자리표다) ⇒ `data-pick-id` 를 안 준다.
             ↑↓ 는 아래 `go()` 가 이 줄을 **건너뛴다**. */
          if (row.getIsGrouped()) {
            const col = byId.get(row.groupingColumnId ?? '')
            return (
              <tr key={id} data-group="true">
                <td colSpan={leafCount}>
                  <button
                    type="button"
                    onClick={row.getToggleExpandedHandler()}
                    aria-expanded={row.getIsExpanded()}
                    className={GROUP_BUTTON}
                  >
                    {row.getIsExpanded() ? (
                      <ChevronDown size={12} strokeWidth={2} aria-hidden />
                    ) : (
                      <ChevronRight size={12} strokeWidth={2} aria-hidden />
                    )}
                    <span className="sr-eyebrow">{col?.header ?? ''}</span>
                    <span className="text-strong">{String(row.getValue(row.groupingColumnId ?? '') ?? BLANK_LABEL)}</span>
                    <span className="text-label text-[var(--color-fg-muted)]">
                      {signed(row.subRows.length)}건
                    </span>
                  </button>
                </td>
              </tr>
            )
          }
          const on = pick && picked === id
          return (
            <tr
              key={id}
              data-pick-id={pick ? id : undefined}
              aria-current={on ? 'true' : undefined}
              tabIndex={pick ? (on || i === 0 ? 0 : -1) : undefined}
              onClick={pick ? (e) => onRowClick(e, id) : undefined}
              onKeyDown={pick ? (e) => onRowKey(e, id) : undefined}
              className={on ? PICK_BAR : undefined}
              ref={virtual ? virt.measureElement : undefined}
              data-index={virtual ? row.index : undefined}
            >
              {row.getVisibleCells().map((cell) => {
                const col = byId.get(cell.column.id)
                return (
                  <td
                    key={cell.id}
                    className={[col?.align === 'num' ? 'sr-num' : '', col?.cellClass ?? '']
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <table.FlexRender cell={cell} />
                  </td>
                )
              })}
            </tr>
          )
        })}
        {padBottom > 0 && (
          <tr aria-hidden>
            <td colSpan={leafCount} style={{ height: padBottom, padding: 0, border: 0 }} />
          </tr>
        )}
      </tbody>
    </table>
  )

  return (
    <div className="flex flex-col gap-2">
      {tools && (
        <div className={TOOLBAR}>
          <ColumnPicker table={table} hideable={hideable} />
          {groupable.length > 0 && <GroupPicker table={table} groupable={groupable} />}
          {filterable.length > 0 && (
            <FilterMenu table={table} rows={rows} filterable={filterable} />
          )}
          {/* 건조하게. 코이핀 `lot` 의 `Displaying 1-9 out of 101 charts` 가 이 자리의
              말투다 — 명사로 끝내고 설명하지 않는다. 정렬 방향은 열 머리의 ↑↓ 가 이미
              말하므로 여기서 두 번 적지 않는다. */}
          <span className="text-label ml-auto text-[var(--color-fg-muted)]">
            {leafRows === rows.length
              ? `${signed(rows.length)}줄`
              : `${signed(rows.length)}줄 중 ${signed(leafRows)}`}
            {activeFilters > 0 ? ` · 조건 ${activeFilters}` : ''}
          </span>
        </div>
      )}
      {/* ★ **가로 스크롤은 늘 상자 안에서** 한다. 2026-11-03 실측: `scan/rv` 가 열 15개짜리
          표 때문에 **문서 전체**가 가로로 넘쳐 있었다(`body.scrollWidth > clientWidth`). 넓은
          표를 패널 밖으로 밀면 레일과 상단 띠까지 같이 밀린다 — 넓은 것은 제 상자 안에서
          넘쳐야 한다. 세로 창은 `windowRows`·`virtual` 이 켜질 때만. */}
      <div
        ref={boxRef}
        className={windowRows == null && !virtual ? 'overflow-x-auto' : 'overflow-auto'}
        style={
          windowRows == null && !virtual
            ? undefined
            : {
                maxHeight: `calc(var(--row-colhead) + var(--row-body) * ${windowRows ?? 20} + var(--spacing-2))`,
              }
        }
      >
        {body}
      </div>
      {bodyRows.length === 0 && rows.length > 0 && (
        /* 건조하게. 「조건을 넓혀 보세요」 같은 권유를 적지 않는다 — 수가 이미 말한다.
           원래 줄 수를 같이 적는 까닭은 「0」과 「자료가 없다」를 가르기 위해서다. */
        <p className="text-label text-[var(--color-fg-muted)]">
          조건 통과 0 · 전체 {signed(rows.length)}줄
        </p>
      )}
    </div>
  )
}

/* ══ 열 고르개 — Koyfin 의 `Columns` 단추 ═════════════════════════════════════ */

function ColumnPicker<T extends RowData>({
  table,
  hideable,
}: {
  table: Tbl<T>
  hideable: readonly DataColumn<T>[]
}) {
  const vis = table.state.columnVisibility
  const shown = hideable.filter((c) => vis[c.id] !== false).length
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className={TRIGGER}>
        <Columns3 size={12} strokeWidth={2} aria-hidden />
        열 {shown}/{hideable.length}
        <ChevronDown size={12} strokeWidth={2} aria-hidden />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="start" sideOffset={4} className={SURFACE}>
          <DropdownMenu.Label className="sr-eyebrow px-1.5">볼 열</DropdownMenu.Label>
          <div className="max-h-[var(--chart-h)] overflow-y-auto">
            {hideable.map((col) => {
              const on = vis[col.id] !== false
              return (
                <DropdownMenu.CheckboxItem
                  key={col.id}
                  checked={on}
                  /* 닫지 않는다 — 열 셋을 끄려고 세 번 열게 하지 않는다 */
                  onSelect={(e) => e.preventDefault()}
                  onCheckedChange={(next) =>
                    table.setColumnVisibility((prev) => ({ ...prev, [col.id]: next }))
                  }
                  className={MENU_ITEM}
                >
                  <span className="inline-flex w-4 justify-center">
                    {on ? <Check size={12} strokeWidth={2} aria-hidden /> : null}
                  </span>
                  {col.header}
                </DropdownMenu.CheckboxItem>
              )
            })}
          </div>
          <DropdownMenu.Item
            className={MENU_ITEM}
            onSelect={() => table.resetColumnVisibility(true)}
          >
            <span className="inline-flex w-4" />
            전부 보이기
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

/* ══ 거르개 — Koyfin 의 `Filter` 단추 ═════════════════════════════════════════
 * 드롭다운이 아니라 팝오버인 까닭: Radix 의 메뉴는 글자 입력을 **제 타이핑 탐색으로 먹는다**.
 * 메뉴 안에 입력칸을 두면 글자를 칠 때마다 항목이 옮겨 다닌다. 팝오버는 그 규약이 없다. */

function FilterMenu<T extends RowData>({
  table,
  rows,
  filterable,
}: {
  table: Tbl<T>
  rows: readonly T[]
  filterable: readonly DataColumn<T>[]
}) {
  const active = table.state.columnFilters.length
  return (
    <Popover.Root>
      <Popover.Trigger className={TRIGGER}>
        <Funnel size={12} strokeWidth={2} aria-hidden />
        거르기{active > 0 ? ` ${active}` : ''}
        <ChevronDown size={12} strokeWidth={2} aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={4} className={SURFACE}>
          <div className="max-h-[var(--chart-h)] flex flex-col gap-2 overflow-y-auto">
            {filterable.map((col) =>
              col.filter === 'pick' ? (
                <PickFilter key={col.id} table={table} rows={rows} col={col} />
              ) : (
                <TextFilter key={col.id} table={table} col={col} />
              ),
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              className={TRIGGER}
              /* `true` 는 **전부 푼다** — 기본 조건까지. 「다 보여 줘」가 그 뜻이다. */
              onClick={() => table.resetColumnFilters(true)}
            >
              조건 비우기
            </button>
            {filterable.some((c) => c.defaultFilter != null) && (
              /* 기본 조건이 있는 표에만 선다. 인자 없는 `reset` 은 **처음 상태**로 돌린다 —
                 「다 보여 줘」를 누른 뒤 기본으로 돌아올 길이 없으면 그 단추가 되돌릴 수
                 없는 단추가 된다. */
              <button type="button" className={TRIGGER} onClick={() => table.resetColumnFilters()}>
                기본으로
              </button>
            )}
          </div>
          {/* 설명 문단을 뺐다(건조하게). 적혀 있던 것은 둘이고 둘 다 **동작으로 보인다**:
              조건을 안 건 열은 전부 통과하고(아무것도 안 고르면 목록이 그대로다),
              값이 빈 줄은 `BLANK_LABEL` 이라는 **고를 수 있는 항목**으로 목록에 선다. */}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function TextFilter<T extends RowData>({
  table,
  col,
}: {
  table: Tbl<T>
  col: DataColumn<T>
}) {
  const column = table.getColumn(col.id)
  const value = String(column?.getFilterValue() ?? '')
  return (
    <label className="flex flex-col gap-0.5">
      <span className="text-label text-[var(--color-fg-muted)]">{col.header}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => column?.setFilterValue(e.target.value)}
        className="rounded-control text-body h-(--row-control) border border-[var(--color-hairline)] bg-[var(--color-control)] px-1.5"
      />
    </label>
  )
}

function PickFilter<T extends RowData>({
  table,
  rows,
  col,
}: {
  table: Tbl<T>
  rows: readonly T[]
  col: DataColumn<T>
}) {
  const column = table.getColumn(col.id)
  const picked = (column?.getFilterValue() as string[] | undefined) ?? []
  const values = useMemo(() => distinctValues(rows, col.accessor), [rows, col.accessor])
  const toggle = (v: string) => {
    const next = picked.includes(v) ? picked.filter((x) => x !== v) : [...picked, v]
    column?.setFilterValue(next.length === 0 ? undefined : next)
  }
  return (
    <fieldset className="flex flex-col gap-0.5">
      <legend className="text-label text-[var(--color-fg-muted)]">
        {col.header} ({values.length})
      </legend>
      <div className="max-h-[var(--chart-h-tight)] flex flex-col overflow-y-auto">
        {values.map((v) => (
          <label key={v || BLANK_LABEL} className={MENU_ITEM}>
            <input
              type="checkbox"
              checked={picked.includes(v)}
              onChange={() => toggle(v)}
              className="h-(--spacing-3) w-(--spacing-3)"
            />
            {v === '' ? BLANK_LABEL : v}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/* ══ 묶개 — Koyfin 의 `Group` 단추 ════════════════════════════════════════════
 * 한 번에 **한 열**로만 묶는다. 두 겹 묶기는 자리는 있지만(라이브러리가 배열을 받는다)
 * 우리 표에서 두 겹이 필요한 자리를 아직 못 봤다 — 「짓기 쉬워서」 늘리지 않는다.
 */

function GroupPicker<T extends RowData>({
  table,
  groupable,
}: {
  table: Tbl<T>
  groupable: readonly DataColumn<T>[]
}) {
  const on = table.state.grouping[0]
  const current = groupable.find((c) => c.id === on)
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className={TRIGGER}>
        <Group size={12} strokeWidth={2} aria-hidden />
        {current ? `묶음 ${current.header}` : '묶기'}
        <ChevronDown size={12} strokeWidth={2} aria-hidden />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="start" sideOffset={4} className={SURFACE}>
          <DropdownMenu.Label className="sr-eyebrow px-1.5">무엇으로 묶을까</DropdownMenu.Label>
          <DropdownMenu.Item className={MENU_ITEM} onSelect={() => table.setGrouping([])}>
            <span className="inline-flex w-4 justify-center">
              {on == null ? <Check size={12} strokeWidth={2} aria-hidden /> : null}
            </span>
            묶지 않음
          </DropdownMenu.Item>
          {groupable.map((col) => (
            <DropdownMenu.Item
              key={col.id}
              className={MENU_ITEM}
              onSelect={() => table.setGrouping(on === col.id ? [] : [col.id])}
            >
              <span className="inline-flex w-4 justify-center">
                {on === col.id ? <Check size={12} strokeWidth={2} aria-hidden /> : null}
              </span>
              {col.header}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
