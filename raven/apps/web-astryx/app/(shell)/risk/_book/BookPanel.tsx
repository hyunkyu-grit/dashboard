/* ⚠ `'use client'` 를 **여기 안 적는다** — 경계는 부모 탭(`backtest/_Book.tsx` ·
 *   `sim/_Sim.tsx`)이 진다. 여기 적으면 Next 가 이 파일을 진입점으로 보고 함수
 *   prop(`setRows`)을 「직렬화 가능해야 한다」며 경고한다. 훅을 쓰는 모듈은 클라이언트
 *   모듈을 import 하는 것만으로 클라이언트 그래프에 들어간다. */

import {useCallback, useEffect, useMemo, useState} from 'react'
import {Button} from '@astryxdesign/core/Button'
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput'
import {DateInput} from '@astryxdesign/core/DateInput'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {NumberInput} from '@astryxdesign/core/NumberInput'
import {Selector} from '@astryxdesign/core/Selector'
import {Table, pixel, proportional} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {Panel} from '@/src/ui/shell/Panel'
import {BOOKABLE_KINDS} from '@/lib/booktest'
import {MISSING, signed} from '@/lib/format'
import {
  EOK,
  type EntryDefaults,
  type ExpandLeg,
  MAX_LINES,
  SIM_KINDS,
  type ScenarioRow,
  entryFor,
  expandGrossDv01Won,
  expandNetDv01Won,
  isNeutral,
  legNotionals,
  newRow,
} from '@/lib/scenariobook'
import {canChooseDirection, directionLabel} from '@/lib/simbody'

/* **북 — 한 부품, 두 탭.**
 *
 * [OWNER] 「백테스트와 시뮬레이션이 북 입력을 공유」. 줄의 모양은 `lib/scenariobook.ts`
 * 가 들고, 이 파일은 그것을 **그리는** 일만 한다.
 *
 * ── 탭마다 다른 칸 ──────────────────────────────────────────────────────────
 *   `mode="backtest"`  진입일 · 청산일이 선다
 *   `mode="sim"`       헤지 후보가 선다(+ 바닥에 「헤지 후 합계」)
 * 안 그리는 칸의 **값은 지우지 않는다** — 탭을 옮겨도 북은 하나다.
 *
 * ── 규율 ──────────────────────────────────────────────────────────────────
 * · **화면은 셈하지 않는다** — DV01 은 **실행한 엔진**이 낸다(`positions[].legs[]`).
 *   실행 전에는 적지 않는다: 그 수를 진입일 커브에서 주는 입구가 **없다**
 *   (`lib/scenariobook` 의 DV01 절에 잰 것이 적혀 있다).
 * · **서버가 거부하는 것을 제안하지 않는다** — 담을 수 있는 갈래만 띄우고, 채권은 방향
 *   칸을 안 그린다(매수만).
 * · **0 과 모름을 섞지 않는다** — DV01 을 못 받은 갈래는 `-` 다.
 * · 저장 없음. 새로고침하면 사라진다(Raven 은 브라우저 저장소를 안 쓴다).
 */
export type Instrument = {id: string; label?: string; name?: string; kind?: string; key?: boolean}

/*  ★ `DateInput` 의 `value` 는 **글자 꼴을 타입으로 박아** 둔다(`YYYY-MM-DD`). 우리 줄은
    그냥 `string` 이고(빈 글자 = 「안 정함」) 엔진도 그렇게 받는다 ⇒ 자 쪽 꼴로만 좁혀
    넘긴다. 값을 바꾸지 않는다 — 꼴이 아니면 `undefined` 로 둔다(「안 정함」 그대로). */
const ISO = /^\d{4}-\d{2}-\d{2}$/
type Iso = `${number}${number}${number}${number}-${number}${number}-${number}${number}`
const iso = (s: string): Iso | undefined => (ISO.test(s) ? (s as Iso) : undefined)

/** `expand` 가 DV01(그리고 다리 명목)을 주는 갈래. 채권·선물은 다리를 안 낸다. */
const MULTILEG_KINDS = new Set(['outright', 'spread', 'fly'])

/** `expand` 를 부를 때 쓰는 기준 명목 — 명목은 선형이라 받아 두고 비율로 늘린다. */
const PROBE_WON = 100 * EOK

type Row = ScenarioRow & Record<string, unknown>

/** 날짜 칸의 폭 — **조작부의 하한 180 + 칸 오른쪽 여백 8**. 잰 값이다(`scrollWidth`) [F2]. */
const DATE_CELL_W = 188

/* ── 열 폭은 «정의역»에서 나온다 — 오늘 값이 아니다 [B2 · 2026-12-01] ────────────
 *
 * [OWNER 2026-12-01 10:28 B2] 「종목 열은 **가장 긴 선택지**에, 방향 열도 **가장 긴
 *   선택지**에 맞춘다(플라이·커브 방향을 다 적는다) — 1920×911 과 1440 에서
 *   **잘림·줄바꿈·가로 스크롤 0**.」
 *
 * ★★★ **재서 정했다** — 카탈로그 **281개 전부 × 방향 둘**을 그 칸의 실제 글꼴
 *   (`14px Figtree/Paperlogy`)로 canvas `measureText` 에 넣었다(실측 2026-12-01):
 *     · 가장 긴 상품 이름   `캐피탈채 AA- 1.5Y 자산스왑`            **159px**
 *     · 가장 긴 방향 이름   `스티프너 (10Y 페이 · 1.5Y 리시브)`     **190px**
 *   ⛔ 「오늘 서 있는 `6M · outright`(81px)」로 재면 안 된다 — 그것이 백분위 열이
 *     100.0 에서만 접힌 그 병이다(`docs/OWNER_RULES.md` §1 「정의역이 열 폭을 정한다」).
 *
 * ★★★ **고르개 한 칸의 셈 = 글자 + 67.** 셋을 따로 쟀다(실측 2026-12-01):
 *     조작부 = 글자 + **25**(안쪽 여백 + 꺾쇠) · 자리(field) = 조작부 + **26** ·
 *     칸(td) = 자리 + **16**.
 *   대사: 지금 선 방향 칸은 글자 25 ⇒ 25+67 = **92**, 그리고 옛 주석이 적어 둔
 *   「고르개 조작부의 하한 92」와 **같은 수**다. 모형이 맞다.
 *
 * ⛔ **상품 선택지에서 ` · {kind}` 꼬리를 뗐다.** 그 꼬리가 **77px**(236−159)이고,
 *   거기 서던 글자는 `outright`·`assetswap` 같은 **영어 코드**였다 — `LABEL_RULE`
 *   (「LKTB 같은 약어 금지」·이름표는 한글)에 어긋나고, 이름이 이미 갈래를 말한다
 *   (「캐피탈채 AA- 1.5Y **자산스왑**」). 갈래로 걸러 보고 싶으면 패널 머리의 수가 있다.
 */

/** 고르개 칸 = 글자 + 조작부 25 + 자리 26 + 칸 16. 실측 2026-12-01. */
const SELECT_CHROME = 67
/** 가장 긴 상품 이름 159px(카탈로그 281 전수 · canvas 실측). */
const ID_CELL_W = 159 + SELECT_CHROME
/** 가장 긴 방향 이름 190px(카탈로그 281 × 방향 둘 · canvas 실측). */
const DIR_CELL_W = 190 + SELECT_CHROME

/*  크기 두 칸 — **머리의 단위 글자**와 **입력 조작부** 중 넓은 쪽이 정한다 [B3 · §3].
 *  입력 한 칸의 셈(실측): 글자 + 조작부 46 + 자리 18 + 칸 16 = 글자 + 80.
 *    · 명목  머리 `명목 (억원)` 72 + 16 = 88 · 입력 `100` 24 + 80 = 104  ⇒ **104**
 *    · DV01  머리 `DV01 (만원/bp)` 99 + 16 = 115 · 입력 `5,000.00` 56 + 80 = 136 ⇒ **136** */
const SIZE_EOK_W = 104
const SIZE_DV01_W = 136

/* ── 크기 기준 — 줄마다 **명목이냐 DV01 이냐** [B3 · 2026-12-01] ───────────────
 *
 * [OWNER 2026-12-01 10:28 B3] 「크기 기준을 **줄마다 명목 또는 DV01** 로 고른다 —
 *   고른 쪽이 입력, 다른 쪽은 **계산해서 읽기전용**으로 단위와 함께 보인다.」
 *
 * ★ **줄 모양(`lib/scenariobook::ScenarioRow`)은 안 건드린다.** 엔진에 나가는 것은
 *   언제나 **명목**이고(`encodeBook`·`simulate` 둘 다 원 단위 명목을 받는다), DV01 은
 *   **입력하는 방법**일 뿐이다 ⇒ 기준은 **화면의 상태**이지 줄의 값이 아니다.
 *   그래서 이 꼭지는 부모 탭이 `rows` 옆에 들고 있고(걸음을 옮겨도 안 잃는다),
 *   공유 라이브러리는 한 글자도 안 바뀐다.
 *
 * ★ **환산은 선형이다** — `expand` 가 준 다리 DV01 은 명목에 비례하므로(그 파일의
 *   `legNotionals` 머리말) **1억원당 DV01** 한 수만 있으면 양방향이 다 풀린다.
 *   DV01 을 못 받는 갈래(채권·선물 — 엔진이 다리를 안 낸다)는 **기준을 못 바꾼다**:
 *   없는 수로 명목을 지어내지 않는다(「0 과 모름을 섞지 않는다」).
 */
export type SizeBasis = 'eok' | 'dv01'

export function BookPanel({
  mode,
  instruments,
  rows,
  setRows,
  basis,
  setBasis,
  asof,
  defaultEntry,
  catalogError,
  runError,
  runnableCount,
  booked,
  note,
  actions,
}: {
  mode: 'backtest' | 'sim'
  instruments: Instrument[]
  rows: ScenarioRow[]
  setRows: (next: ScenarioRow[]) => void
  /** 줄 열쇠 → 크기 기준. 없으면 **명목**이다. */
  basis: Record<number, SizeBasis>
  setBasis: (next: Record<number, SizeBasis>) => void
  asof: string
  defaultEntry: EntryDefaults
  catalogError: string | null
  /** 「돌린다」가 낸 오류 — **누른 자리에서** 보인다(걸음을 옮겨 적어 두지 않는다). */
  runError?: string | null
  runnableCount: number
  /** 엔진이 **체결한** 총/순 DV01 — 실행 뒤에 들어온다. 있으면 추정을 **갈아 끼운다**. */
  booked?: Map<string, {gross: number; net: number}> | null
  note?: string
  /** 패널 머리의 단추 — 탭이 「돌린다」를 여기 꽂는다. */
  actions?: React.ReactNode
}) {
  /*  포워드는 **백테스트 엔진만** 거부한다(422 `unknown instrument`) — 시뮬은 돌린다.
      한 부품이 두 탭을 섬기므로 거르개도 탭마다 다르다. */
  const kinds = mode === 'sim' ? SIM_KINDS : BOOKABLE_KINDS
  const bookable = useMemo(
    () => instruments.filter((i) => i.kind && kinds.has(i.kind)),
    [instruments, kinds],
  )
  const kindOf = useCallback(
    (id: string) => bookable.find((i) => i.id === id)?.kind ?? 'outright',
    [bookable],
  )

  /*  다리 명목은 **진입일 커브**에서 온다(`expand` 의 `baseDate`). 열쇠가 `id|진입일` 이라
      같은 상품을 두 줄에 담아도, 명목만 고쳐도 요청이 안 는다 — 명목은 선형이다. */
  const [legs, setLegs] = useState<Record<string, ExpandLeg[] | null>>({})
  const wanted = useMemo(
    () =>
      [
        ...new Set(
          rows
            .filter((r) => r.id && MULTILEG_KINDS.has(kindOf(r.id)))
            .map((r) => `${r.id}|${mode === 'sim' ? asof : r.entry || asof}`),
        ),
      ],
    [rows, kindOf, mode, asof],
  )
  useEffect(() => {
    let alive = true
    for (const key of wanted) {
      if (key in legs) continue
      const [id, at] = key.split('|')
      /* 못 받으면 `null` 을 심는다 — 다시 묻지 않고, 화면은 그 줄만 비운다. */
      fetch('/api/v2/instruments/expand', {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({seriesId: id, direction: 1, notional: PROBE_WON, baseDate: at}),
      })
        .then((r) => (r.ok ? (r.json() as Promise<{legs?: ExpandLeg[]}>) : null))
        .then((j) => alive && setLegs((m) => ({...m, [key]: j?.legs ?? null})))
        .catch(() => alive && setLegs((m) => ({...m, [key]: null})))
    }
    return () => {
      alive = false
    }
  }, [wanted, legs, mode])

  /*  ★★★ **한 이름에 한 수** — 실행 뒤에는 엔진이 체결한 DV01 로 **갈아 끼운다.**
   *
   *  `/api/dv01/{id}` 는 질의 인자가 없고(`main.py:592`) **기준일** 커브로 미리 구운
   *  표를 되읽는다. 백테스트는 **진입일** 커브로 친다 ⇒ 실행 전의 이 수는 추정이다.
   *  실측 2026-11-23 · 2Y-10Y 100억: 추정 1,669.67 vs 체결 1,728.68 만원/bp.
   *  그래서 실행 전에는 머리에 「기준일 커브 - 실행 전 추정」이라 적고, 실행 뒤에는
   *  `positions[].legs[]` 에서 나온 수로 바꾼다 — 결과 걸음의 「평균 DV01」과 **같은 원천**이다. */
  const live = booked ?? null
  /*  ★★★ **실행 전과 후가 같은 수다 — 2026-11-24.**
   *  v2 가 `expand` 의 `pvbp` 를 채우면서(`instruments.py::_leg_row`) 진입일 커브의
   *  DV01 을 실행 **전에** 받을 수 있게 됐다. 그 값은 백테스트가 체결하는 바로 그
   *  수다(둘 다 `_build_legs` 의 `leg.dv01`) — 실측 북 a~e 열넷, 최대 차
   *  **0.0002 만원/bp**(허용 0.01).
   *  ⇒ 실행 뒤에는 그래도 `positions[].legs[]` 쪽을 쓴다: 엔진이 **실제로 체결한**
   *    것이 정본이고, 둘이 갈리는 날이 오면 그 사실이 보여야 한다. */
  const keyOf = (r: ScenarioRow) => `${r.id}|${mode === 'sim' ? asof : r.entry || asof}`
  const dv01Of = (r: ScenarioRow): number | null =>
    live?.get(r.id)?.gross ??
    expandGrossDv01Won(legs[keyOf(r)] ?? null, PROBE_WON, r.eok * EOK)
  const netOf = (r: ScenarioRow): number | null =>
    live?.get(r.id)?.net ??
    expandNetDv01Won(legs[keyOf(r)] ?? null, PROBE_WON, r.eok * EOK)
  /** 다리 명목 — `expand` 가 **진입일 커브**에서 푼 수다(1h). 100억이 어느 다리로 가나. */
  const legsOf = (r: ScenarioRow) =>
    legNotionals(legs[keyOf(r)] ?? null, PROBE_WON, r.eok * EOK)

  /*  ★ **1억원당 총 DV01(원/bp)** — 명목 ↔ DV01 환산의 **유일한 상수**다 [B3].
   *  ⚠ 실행 뒤 값(`live`)을 **안 쓴다**: 저것은 그때 체결한 명목에 묶인 수라 명목을
   *    새로 치는 이 환산에 넣으면 비율이 틀어진다. 여기서 필요한 것은 **기울기**이고,
   *    그것은 `expand` 가 명목과 무관하게 주는 수다(실측 차 0.0002 만원/bp). */
  const dv01PerEokWon = (r: ScenarioRow): number | null =>
    expandGrossDv01Won(legs[keyOf(r)] ?? null, PROBE_WON, EOK)

  const basisOf = (r: ScenarioRow): SizeBasis => basis[r.key] ?? 'eok'
  const pickBasis = (key: number, b: SizeBasis) => setBasis({...basis, [key]: b})

  const total = rows.reduce<number | null>((a, r) => {
    const v = dv01Of(r)
    return v === null ? a : (a ?? 0) + v
  }, null)
  const totalExHedge = rows.reduce<number | null>((a, r) => {
    if (r.hedge) return a
    const v = dv01Of(r)
    return v === null ? a : (a ?? 0) + v
  }, null)

  const patch = (key: number, next: Partial<ScenarioRow>) =>
    setRows(rows.map((r) => (r.key === key ? {...r, ...next} : r)))
  const manwon = (v: number | null) => (v === null ? MISSING : signed(v / 10_000, 0))

  const eokText = (won: number) => `${(won / EOK).toLocaleString('en-US', {maximumFractionDigits: 2})}억`

  /*  ★★★ **열 너비는 패널을 넘을 수 없다.** 수는 `lib/scenariobook::BOOK_COLS` 가 들고
   *  (거기 머리에 Astryx 의 산식과 2026-11-23 의 62px 넘침이 적혀 있다) 시험이 같은
   *  상수를 재므로 브라우저 없이도 빨개진다.
   *  ⛔ 줄 번호 칸(`#`)을 **뺐다** — 줄은 차례대로 서고 상품 이름이 그 줄을 부른다.
   *     40px 을 날짜 칸이 받는다(`DateInput` 이 180px 로 서고 칸 여백이 16 이다). */
  /*  ★★★ **1280 에서 줄이 상자를 125px 넘쳐 「빼기」 단추가 통째로 잘려 있었다**
      [F2 · 실측 2026-11-30 @1280x911·1080]: 표 **1087** / 상자 **962**. 「청산일」 칸도
      오른쪽이 깎여서, 보기에는 **「빼기」가 「청산일」을 덮은 것처럼** 보였다 —
      실제로 겹친 직사각형은 **0 쌍**이고 모자란 것은 **폭**이었다.
      ⇒ 세 칸을 **치역으로** 다시 쟀다(날짜 196→148 둘 · 방향 하한 125→96 · 빼기 72→56).
        열 하한의 합이 **946** 이 되어 1280 상자(962)에 든다. 열을 **뺀 것은 없다.**
      ⚠ 1440·1920 에서는 넘친 적이 없다(표가 상자를 꼭 채웠다) — **좁은 폭에서만**
        나는 결함이고, 그래서 1920 만 보던 눈에 안 걸렸다. */
  const columns: TableColumn<Row>[] = [
    {
      key: 'id',
      header: '상품',
      /*  ★★★ **하한 232 — 250 이 아니다** [F2 · 2026-11-30]. 늘어나는 열 둘이 가져가는
          덩어리는 `max(하한 / 제 몫)` 으로 정해진다: 250 / (2/3) = **375** 이고 그 수
          하나가 표를 **975** 로 밀어 1280 상자(962)를 넘겼다 — 방향 열의 하한을 낮춰도
          **안 줄었던 까닭이 이것이다**(방향 몫은 96 / (1/3) = 288 로 이미 더 작았다).
          **이제 늘어나는 열은 이것 하나**라 덩어리 셈이 없어졌다(방향을 고정으로 돌렸다).
          고정 열 합 = 116+104+104+188+188+72 = **772** ⇒ 1280 상자 962 에서 이 열이
          **190** 을 받는다. 하한 180 은 그보다 아래라 안 걸린다.
          ⚠ 넷(상품 하한 · 방향 폭 · 날짜 폭 · 머리의 단위)이 **한 예산**을 나눠 쓴다 —
            하나를 늘리면 다른 하나가 줄어야 1280 이 안 넘친다. */
      /*  ★ **하한이 정의역이다** — 가장 긴 선택지(159px) + 고르개 몫(67). 1920 에서는
          남는 폭을 이 열이 먹고(늘어나는 열이 이것 하나다), 1440 에서는 하한에 선다. */
      width: proportional(1, {minWidth: ID_CELL_W}),
      renderCell: (r) => (
        <Selector
          label="상품"
          isLabelHidden
          size="sm"
          value={r.id}
          onChange={(v) => patch(r.key, {id: v, rateOverrides: {}})}
          /*  ⛔ ` · {kind}` 꼬리를 뗐다 — 영어 코드였고 77px 이었다(위 머리말). */
          options={bookable.map((i) => ({value: i.id, label: i.label ?? i.name ?? i.id}))}
        />
      ),
    },
    {
      key: 'direction',
      header: '방향',
      /*  ★★★ **257 이다 — 116 에서 늘렸다** [B2 · 2026-12-01].
          ⛔ 116 은 **「페이」 두 글자**(오늘 값)로 잰 수였다. 그래서 커브·플라이 줄에서
            「스티프너 (10Y 페이 · 1.5Y 리시브)」가 들어갈 자리가 없었고, 오너 화면에
            **「3Y 페…」**로 섰다 — 이 리포가 금지하는 말줄임이 **고르개 안에서** 난 것이다.
          ⇒ 정의역으로 다시 쟀다: 카탈로그 281 × 방향 둘 중 가장 긴 것이 **190px**,
            고르개 몫 67 ⇒ **257**. 고정 열이다(둘짜리 칸이 1920 에서 늘 까닭이 없다). */
      width: pixel(DIR_CELL_W),
      /* 채권은 방향을 못 고른다 — 서버가 매수만 받는다. 고르개를 세우지 않는다. */
      renderCell: (r) =>
        canChooseDirection(kindOf(r.id)) ? (
          <Selector
            label="방향"
            isLabelHidden
            size="sm"
            value={String(r.direction)}
            onChange={(v) => patch(r.key, {direction: Number(v) === -1 ? -1 : 1})}
            options={[
              {value: '1', label: directionLabel(r.id, kindOf(r.id), 1)},
              {value: '-1', label: directionLabel(r.id, kindOf(r.id), -1)},
            ]}
          />
        ) : (
          <Text color="secondary">매수</Text>
        ),
    },
    {
      key: 'eok',
      /*  ★ **단위가 열 머리로 돌아왔다** [`docs/OWNER_RULES.md` §3 「표의 단위는 열
          머리에 둔다(패널 제목·출처 줄이 아니다)」 · 2026-11-30 S3]. 한 표에서 열마다
          단위가 다르고(억원 ↔ 만원/bp), 출처 줄 한 줄로는 어느 열이 무엇인지 못 적는다.
          B3 도 「다른 쪽은 계산해서 **단위와 함께**」라 적는다. */
      header: '명목 (억원)',
      width: pixel(SIZE_EOK_W),
      align: 'end',
      /*  ⛔ **둘째 줄을 빼고 말풍선으로 보냈다 — 2026-11-24.** 다리 명목(1h)을 칸
          아래에 적으니 줄이 40 → 56px 이 되고, **열두 줄 북이 1920×911 에서 147px
          굴렀다**(맞춤 자, 북 e). ⇒ 사실은 안 버리고 **DV01 칸의 말풍선**으로 옮겼다. */
      renderCell: (r) =>
        basisOf(r) === 'eok' ? (
          <NumberInput
            label="명목 억원"
            isLabelHidden
            size="sm"
            value={r.eok}
            onChange={(v) => patch(r.key, {eok: Number(v) || 0})}
          />
        ) : (
          /*  읽기전용 — **DV01 이 기준인 줄**의 명목은 엔진의 기울기로 푼 수다.
              누르면 이 칸이 기준으로 돌아온다(그 자리에서 바꾸는 것이 열을 하나 더
              세우는 것보다 좁다 — 1440 에서 그 열 하나가 안 들어간다). */
          <Tooltip content="누르면 이 줄의 크기 기준이 «명목»으로 바뀐다 · 지금은 DV01 이 기준이라 이 수는 엔진의 1억원당 DV01 로 환산한 것이다">
            <Button
              label={`${r.eok.toLocaleString('en-US', {maximumFractionDigits: 2})}`}
              variant="ghost"
              size="sm"
              onClick={() => pickBasis(r.key, 'eok')}
            />
          </Tooltip>
        ),
    },
    {
      key: 'dv01',
      header: 'DV01 (만원/bp)',
      width: pixel(SIZE_DV01_W),
      align: 'end',
      /*  수준이다 — 색을 입히지 않는다(캐논: 색은 변화분에만).
          ★ 다리 명목과 순 DV01 은 **말풍선**에 있다(줄을 40px 로 유지한다). */
      renderCell: (r) => {
        const slope = dv01PerEokWon(r)
        const g = dv01Of(r)
        const net = netOf(r)
        const parts = legsOf(r)
        const tip = [
          parts.length > 1
            ? `다리 ${parts.map((l) => `${l.tenor} ${eokText(l.notionalWon)}`).join(' · ')}`
            : null,
          net == null
            ? null
            : isNeutral(net)
              ? '순 DV01 0 · 중립'
              : `순 DV01 ${signed(net / 10_000, 2)} 만원/bp`,
        ]
          .filter(Boolean)
          .join(' · ')

        /*  ★ **기준을 못 바꾸는 줄이 있다** — 채권·선물은 엔진이 다리를 안 내서
            1억원당 DV01 이 없다. 없는 수로 명목을 풀지 않는다. */
        if (slope == null || !(slope > 0)) {
          if (g == null) {
            return (
              <Text type="supporting" color="secondary">
                실행 후 확정
              </Text>
            )
          }
          const cell = (
            <Text color="secondary" hasTabularNumbers>
              {manwon(g)}
            </Text>
          )
          return tip ? <Tooltip content={tip}>{cell}</Tooltip> : cell
        }

        if (basisOf(r) === 'dv01') {
          /*  입력은 **만원/bp** 다. 엔진에 나가는 것은 명목이므로 그 자리에서 되푼다:
              명목(억) = 친 DV01(만원/bp) × 10,000 ÷ 1억원당 DV01(원/bp). */
          return (
            <NumberInput
              label="DV01 만원/bp"
              isLabelHidden
              size="sm"
              value={Number(((r.eok * slope) / 10_000).toFixed(2))}
              onChange={(v) => {
                const want = Number(v) || 0
                patch(r.key, {eok: (want * 10_000) / slope})
              }}
            />
          )
        }
        return (
          <Tooltip
            content={`${tip ? `${tip} · ` : ''}누르면 이 줄의 크기 기준이 «DV01»로 바뀐다 (1억원당 ${signed(slope / 10_000, 3)} 만원/bp)`}
          >
            <Button
              label={manwon(g ?? r.eok * slope)}
              variant="ghost"
              size="sm"
              onClick={() => pickBasis(r.key, 'dv01')}
            />
          </Tooltip>
        )
      },
    },
    ...(mode === 'backtest'
      ? ([
          {
            key: 'entry',
            header: '진입일',
            /*  ★★★ **188 이다. 148 로 줄였다가 관문이 되돌렸다** [F2 · 2026-11-30].
                첫 판은 「`DateInput` 에 `width` 프롭이 있으니 기본 180 은 치역이 아니다」로
                읽고 132 를 줬다. 그 프롭은 **바깥 `.astryx-field` 만** 줄였고 **안쪽
                조작부는 180 에서 안 줄었다** ⇒ 칸 148 에 내용 188 이라 **패널 안이 가로로
                넘쳤다**(`check_hscroll` 이 잡았다 · 실측 `scrollWidth` 188 ← `clientWidth`
                148 · 열 둘 각 40px).
                ★★★ **앞 판 주석의 「더 못 줄인다」가 맞았다** — 틀린 것은 그 «까닭»뿐이고
                  (기본값이 아니라 **조작부의 하한**), 나는 까닭이 틀렸다는 이유로 **결론까지**
                  뒤집었다. ⇒ 결론을 뒤집기 전에 **그 결론을 지키는 자가 있는지** 먼저 본다.
                188 = 잰 `scrollWidth`(조작부 180 + 칸 오른쪽 여백 8). 앞 판의 196 은 그보다
                8px 를 더 들고 있었고 그 8 은 어디에도 안 적혀 있었다. */
            width: pixel(DATE_CELL_W),
            renderCell: (r: Row) => (
              <DateInput
                label="진입일"
                isLabelHidden
                size="sm"
                /*  ★ **ISO 로 보인다** — 기본값 `date_long` 은 「2026년 8월 19일」을 그리는데
                    이 화면의 다른 날짜는 전부 `YYYY-MM-DD` 다(2026-11-23 감사). */
                format={(v) => v}
                value={iso(r.entry)}
                max={iso(asof)}
                onChange={(v) => patch(r.key, {entry: v ?? ''})}
              />
            ),
          },
          {
            key: 'exit',
            header: '청산일',
            /*  ★★★ **188 이다. 148 로 줄였다가 관문이 되돌렸다** [F2 · 2026-11-30].
                첫 판은 「`DateInput` 에 `width` 프롭이 있으니 기본 180 은 치역이 아니다」로
                읽고 132 를 줬다. 그 프롭은 **바깥 `.astryx-field` 만** 줄였고 **안쪽
                조작부는 180 에서 안 줄었다** ⇒ 칸 148 에 내용 188 이라 **패널 안이 가로로
                넘쳤다**(`check_hscroll` 이 잡았다 · 실측 `scrollWidth` 188 ← `clientWidth`
                148 · 열 둘 각 40px).
                ★★★ **앞 판 주석의 「더 못 줄인다」가 맞았다** — 틀린 것은 그 «까닭»뿐이고
                  (기본값이 아니라 **조작부의 하한**), 나는 까닭이 틀렸다는 이유로 **결론까지**
                  뒤집었다. ⇒ 결론을 뒤집기 전에 **그 결론을 지키는 자가 있는지** 먼저 본다.
                188 = 잰 `scrollWidth`(조작부 180 + 칸 오른쪽 여백 8). 앞 판의 196 은 그보다
                8px 를 더 들고 있었고 그 8 은 어디에도 안 적혀 있었다. */
            width: pixel(DATE_CELL_W),
            renderCell: (r: Row) => (
              <DateInput
                label="청산일"
                isLabelHidden
                size="sm"
                format={(v) => v}
                value={iso(r.exit)}
                max={iso(asof)}
                onChange={(v) => patch(r.key, {exit: v ?? ''})}
              />
            ),
          },
        ] satisfies TableColumn<Row>[])
      : ([
          {
            key: 'hedge',
            header: '헤지 후보',
            width: pixel(112),
            renderCell: (r: Row) => (
              <CheckboxInput
                label="헤지"
                value={r.hedge}
                onChange={(v) => patch(r.key, {hedge: v})}
              />
            ),
          },
        ] satisfies TableColumn<Row>[])),
    {
      key: 'drop',
      header: '',
      /*  ★ **72 다** — 단추 49(글자 25 + ghost 좌우 여백 24) + 칸 여백 23. 실측.
       *
       *  ★★★ **「빼기」가 글자로 뭉개지고 있었다 — 재서 알았다** [B4 · 2026-12-01].
       *    오너 스크린샷에서 이 단추만 깨져 보였다. 셋을 차례로 **배제**했다:
       *      · 인코딩?  아니다 — DOM 의 글자는 정확히 `빼기` 다.
       *      · 잘림?    아니다 — 이 칸은 `scrollWidth 72 = clientWidth 72`, 단추는
       *                 49px 로 **남는 자리가 23px** 이다(실측 @1920×911).
       *      · 폭 부족? 아니다 — **「빼기」와 「삭제」의 advance 가 둘 다 24.6px 로 같다.**
       *    ⇒ 까닭은 **글리프 자체**다. 「빼」는 ㅃ(세로 4획) + ㅐ(세로 2획)로 **세로획이
       *      여섯**인데 한 글자에 12.3px 뿐이라 획 간격이 **픽셀 격자 아래**로 내려가고,
       *      서브픽셀 보정이 그것을 주황/파랑 띠로 뭉갠다. 같은 글꼴·같은 크기·같은
       *      굵기로 여섯 낱말을 나란히 찍어 봤고 **「빼」만** 뭉갰다(실측 이미지).
       *    ⇒ 고칠 것은 폭도 글꼴도 아니라 **낱말**이다. 「삭제」는 폭이 **같고**(24.6px)
       *      획이 성기다 ⇒ 자리 셈이 한 px 도 안 바뀐다. */
      width: pixel(72),
      renderCell: (r) => (
        <Button
          label="삭제"
          variant="ghost"
          size="sm"
          onClick={() => setRows(rows.filter((x) => x.key !== r.key))}
        />
      ),
    },
  ]

  return (
    <Panel
      title="Book, typed in"
      /*  ★ **단위는 열 머리가 든다** — 출처 줄에서 뺐다(§3 · 두 자리에 적으면 한 자리가
          낡는다). 여기 남는 것은 줄 수·상품 수와 DV01 의 **출처**뿐이다. */
      source={`${signed(runnableCount)} / ${signed(rows.length)}줄 돌릴 수 있음 · 상품 ${signed(
        bookable.length,
      )} · DV01 은 진입일 커브 (실행 뒤 체결값으로 바뀐다)`}
      info={
        note ??
        '포워드는 엔진이 안 받아 고르개에 없다 · 채권은 매수만 · 커브·플라이의 다리 가중은 기준일 커브에서 DV01 중립으로 엔진이 푼다 · 저장 없음'
      }
      actions={actions}
      fill
    >
      <VStack gap={2} height="100%">
        {catalogError ? (
          <Text type="supporting" color="secondary">
            {catalogError}
          </Text>
        ) : null}
        {runError ? (
          <Text type="supporting" color="secondary">
            {runError}
          </Text>
        ) : null}
        {/* ⚠ MySQL 이 끊기면 채권·선물 상품이 **목록에서 사라진다**(엔진이 빈 목록을 낸다).
            그 사실을 숨기지 않는다 — 한 줄로 적고 가짜 자료를 만들지 않는다. */}
        {bookable.some((i) => i.kind === 'cashbond') ? null : (
          <Text type="supporting" color="secondary">
            채권·선물 데이터 대기
          </Text>
        )}

        <StackItem size="fill">
          <Table
            data={rows as Row[]}
            columns={columns}
            idKey="key"
            density="compact"
            dividers="rows"
          />
        </StackItem>

        <HStack gap={3} wrap="wrap" vAlign="center">
          <Text type="supporting" color="secondary">
            북 합계
          </Text>
          <Text hasTabularNumbers>{manwon(total)}</Text>
          {mode === 'sim' && rows.some((r) => r.hedge) ? (
            <Text type="supporting" color="secondary" hasTabularNumbers>
              {`헤지 후보 제외 ${manwon(totalExHedge)}`}
            </Text>
          ) : null}
          <StackItem size="fill">
            <Text type="supporting" color="secondary"> </Text>
          </StackItem>
          <Button
            label={`+ 줄 더하기 (최대 ${MAX_LINES})`}
            variant="ghost"
            size="sm"
            isDisabled={rows.length >= MAX_LINES}
            onClick={() => {
              /*  ★ **아직 안 쓴 상품을 고른다** [B1 · 2026-12-01]. 늘 `bookable[0]` 을
               *  넣으면 새 줄이 첫 줄과 **같은 상품**으로 서고, 오너는 그것을 「추가가
               *  복제한다」로 읽었다(진짜 복제는 열쇠 충돌이었고 그쪽은 부모 탭에서
               *  고쳤다 — 이것은 그 위에 남던 **겉모습**이다).
               *  ⚠ 다 쓴 경우엔 첫 상품으로 돌아간다 — 줄 수(12)가 상품 수(281)보다
               *    훨씬 적으므로 실제로는 안 일어난다. */
              const fresh = bookable.find((i) => !rows.some((r) => r.id === i.id)) ?? bookable[0]
              setRows([
                ...rows,
                newRow(fresh?.id ?? '', entryFor(fresh?.kind ?? 'outright', defaultEntry)),
              ])
            }}
          />
        </HStack>
      </VStack>
    </Panel>
  )
}

/** 명목 억원 → 원. 부르는 쪽이 전선에 실을 때 쓴다. */
export const toWon = (eok: number) => eok * EOK
