'use client'

import {HStack} from '@astryxdesign/core/HStack'
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl'
import {StackItem} from '@astryxdesign/core/Layout'
import {Table, pixel, proportional} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {VStack} from '@astryxdesign/core/VStack'
import {TINT_PCT, stepTint} from '@/components/curve/heat'
import {NA, W, fixed} from './_cells'
import type {FactorBoard, FactorBoardRow} from '@/lib/home'
import {MOM_WINDOWS, Z_MIN_OBS, type FactorCell} from '@/lib/homefi'
import {Tooltip} from '@astryxdesign/core/Tooltip'

/* FI 팩터 — 테너 × (Carry · Roll · Momentum). 단위 bp · **양수 = 롱 유리**.
 *
 * ★ [OWNER 2026-11-12] 「무조건 유리한게 초록색, 불리한게 빨간색」 — 양수 초록 · 음수 빨강 ·
 *   0 과 못 잰 칸(`n<`)은 **안 칠한다**.
 *
 * ★ **농도를 되살렸다 (GAP G6 · [OWNER 2026-11-20]).** 앞 판은 `Token color="green|red"` 였고
 *   그것은 색조만 있고 **단계가 없다** ⇒ 1bp 와 35bp 가 같은 초록이었다. 농도가 없으면
 *   열지도가 「수가 든 표」로만 읽힌다. 칸 바탕을 직접 칠한다 — 같은 앱의 `HeatTable` 이
 *   이미 그 길이고(`StackItem style={{background}}`), 셈은 옛 판의 **그 함수 그대로**다
 *   (`columnScale` · 단은 `TINT_PCT` 네 단). 색은 Astryx 토큰(`--color-success/error`)이라
 *   테마를 벗어나지 않는다. **수는 한 글자도 안 바뀐다** — 값 관문이 그것을 센다.
 */
/**
 * 한 **열**의 자 — 그 열에서 가장 큰 `|값|`. 0 이면 열 전체가 0 이라 아무도 안 칠해진다.
 * 옛 앱 `home/now/FactorGrid.tsx::columnScale` 그대로(2026-11-20 에 여기로 — 그 파일은 `.tsx`
 * 라 「옛 앱 UI 수입 0」 규칙에 걸렸다. 일곱 줄이라 두 벌을 감수한다 · 옛 앱은 은퇴한다).
 */
function columnScale(cells: readonly FactorCell[]): number {
  let m = 0
  for (const c of cells) {
    if (c.bp == null || !Number.isFinite(c.bp)) continue
    const a = Math.abs(c.bp)
    if (a > m) m = a
  }
  return m
}

/** 양수 = 롱 유리 ⇒ 초록. 색은 **좋/나쁨**을 따른다(캐논). */
const GOOD_TOKEN = '--color-success'
const BAD_TOKEN = '--color-error'

/**
 * 그 열에서의 비중(0~1) → **농도 단**(0~3).
 *
 * 밖으로 내보내는 까닭은 **시험이 경계를 집기** 때문이다 — 0 은 「안 칠한다」이고
 * 1.0 은 마지막 단이다(`Math.floor(1 * 4) = 4` 를 안 자르면 단이 하나 넘친다).
 */
export function heatStep(share: number): number | null {
  if (!(share > 0)) return null
  return Math.min(TINT_PCT.length - 1, Math.floor(share * TINT_PCT.length))
}

export function FactorHeat({board, mom}: {board: FactorBoard; mom: string}) {
  const cell = (r: FactorBoardRow, which: 'carry' | 'roll' | 'mom'): FactorCell =>
    which === 'mom' ? (r.mom[mom] ?? {bp: null, z: null, n: 0}) : r[which]

  /*  ★ 자는 **열마다** 잰다 — 롤은 1bp 대, 모멘텀은 35bp 대라 한 자로 재면 롤 열이
      통째로 하얘져서 「아무 일 없었다」로 읽힌다(옛 판 머리 주석의 까닭 그대로). */
  const scale = (which: 'carry' | 'roll' | 'mom') =>
    columnScale(board.rows.map((r) => cell(r, which)))

  const heat = (c: FactorCell, max: number) => {
    if (c.bp == null) return <Text color="secondary">{NA}</Text>
    const thin = c.n < Z_MIN_OBS
    //   자리수는 **열 종류**가 정한다(bp = 1자리) — `_cells.DIGITS` 한 곳.
    const num = fixed(c.bp, 'bp') ?? NA
    const label = thin ? `${num} n<${Z_MIN_OBS}` : num
    const body = (
      <Text hasTabularNumbers>{label}</Text>
    )
    //   표본이 얇은 칸은 **안 칠한다** — 못 믿는 수에 농도를 주면 센 것처럼 읽힌다.
    const share = !thin && c.bp !== 0 && max > 0 ? Math.abs(c.bp) / max : 0
    const bg = stepTint(heatStep(share), c.bp > 0 ? GOOD_TOKEN : BAD_TOKEN)
    /*  ★ **말풍선** [2.3] — 농도만 있는 칸은 「왜 이 색인가」를 말할 자리가 없다.
        농도는 **그 열 안에서의 상대 크기**이지 절대 크기가 아니다 ⇒ 그 사실과 분모를
        적는다. 표본이 얇아 **안 칠한** 칸은 그 까닭을 적는다(색이 없는 것과 0 은 다르다). */
    const tip = thin
      ? `표본이 얇아 농도를 안 칠한다. 관측 ${c.n} < ${Z_MIN_OBS}. 수는 그대로 ${num} 이다`
      : c.bp === 0 || max <= 0
        ? `0 이라 안 칠한다. 0 과 '구하지 못함'을 색으로 섞지 않는다`
        : `${num} · 이 열에서 가장 큰 |값| ${fixed(max, 'bp') ?? NA} 대비 ${Math.round(
            share * 100,
          )}% 라 그 농도다 (${c.bp > 0 ? '양수 = 롱 유리' : '음수 = 롱 불리'})`
    return (
      /*  칸을 **가장자리까지** 칠한다 — 틴트가 맞닿아야 농도가 띠로 읽힌다.
          `HeatTable` 과 같은 통로이고 값은 테마 변수다(날 hex 0).
          ★ **안 칠해지는 칸도 이 상자를 쓴다**(`bg` 가 `undefined`) — 아래 `userSelect` 가
            칸 **전부**에 걸려야 하기 때문이다. 칠한 칸만 감싸면 0 과 못 잰 칸에서만
            파란 선택 덩이가 남아, 고친 티가 안 나고 다음 사람이 「안 고쳐졌다」로 읽는다.
          ★ `userSelect: 'none'` — 행렬 칸은 **누르는 것**이지 집어 가는 글자가 아니다.
            누를 때마다 칸이 파랗게 잡혀 농도를 덮었다(실측 2026-11-23). */
      <Tooltip content={tip}>
        <StackItem
          // astryx-ok: 칸 연속 농도 — Astryx 에 단계 없는 틴트가 없다 (GAPS G6)
          style={{background: bg, width: '100%', textAlign: 'right', userSelect: 'none'}}
          data-heat-cell=""
        >
          {body}
        </StackItem>
      </Tooltip>
    )
  }

  const carryMax = scale('carry')
  const rollMax = scale('roll')
  const momMax = scale('mom')

  const columns: TableColumn<FactorBoardRow>[] = [
    {
      key: 'label',
      header: '',
      /*  ★ 이름 열이 **남는 폭을 받는다** — 그래야 세 수 열(`W.factor`)이 제 폭을 지키고
          마지막 열의 오른쪽 끝이 같은 열의 다른 카드와 **같은 자리**에서 끝난다.
          앞 판은 유연 열이 없어 Astryx 가 **세 수 열을 고르게 늘려** 카드를 채웠고(실측
          1920×911: 끝이 13px 인데 이웃은 23·27 이었다) 그만큼 농도 칸이 넓어져 있었다. */
      width: proportional(1, {minWidth: W.factorLabel}),
      renderCell: (r) => (
        <VStack gap={0}>
          <Text>{r.label}</Text>
          <Text type="supporting" color="secondary" hasTabularNumbers>{`KTB ${r.tenor}`}</Text>
        </VStack>
      ),
    },
    /*  ★ 수는 **오른쪽**이다 — 앞 판은 가운데였고, 그래서 머리 글자와 수의 오른쪽 끝이
        한 칸 안에서 7~34px 어긋났다(실측 2026-11-23). 틴트는 칸을 **가장자리까지** 칠하고
        글자만 오른쪽으로 붙는다 — 농도 띠는 그대로다. */
    {
      key: 'carry',
      header: 'Carry',
      align: 'end',
      width: pixel(W.factor),
      renderCell: (r) => heat(cell(r, 'carry'), carryMax),
    },
    {
      key: 'roll',
      header: 'Roll',
      align: 'end',
      width: pixel(W.factor),
      renderCell: (r) => heat(cell(r, 'roll'), rollMax),
    },
    {
      key: 'mom',
      header: 'Momentum',
      align: 'end',
      width: pixel(W.factor),
      renderCell: (r) => heat(cell(r, 'mom'), momMax),
    },
  ]

  /*  ★★★ 고르개가 **제목 줄로 올라갔다** [OWNER 2026-11-23] — 몸통 첫 줄에 있을 때
      고르개 32 + 간격 8 = **40px** 을 몸통에서 먹었고, 1440 오른쪽 열에서 그만큼이
      `Credit`·`Currency`·`Commodities` 의 줄이었다. 머리에는 빈자리가 있다.
      ⚠ 2026-11-20 에 머리에서 몸통으로 내렸던 까닭(「단추 밑 4px 에 표 머리가 붙었다」)은
        그때 머리가 제목만 들던 판의 이야기다. 지금 머리는 `actions` 슬롯이 있고
        간격을 `HStack gap` 이 준다 — 그 자리는 `HomeBoard` 가 건다. */
  return (
    <Table<FactorBoardRow>
      data={board.rows}
      columns={columns}
      idKey="id"
      density="compact"
      dividers="grid"
    />
  )
}

/** Momentum 창 토글 — **그 열만** 바꾼다. 캐리·롤은 3개월 고정이다. */
export function MomTabs({mom, onMom}: {mom: string; onMom: (k: string) => void}) {
  return (
    <HStack gap={1} vAlign="center">
      {/*  ★ `size="sm"` — 제목 줄에서 **머리가 접히면** 그 40px 이 아래 세 표의 줄이다.
           실측 2026-11-23: 기본 크기로는 머리 아이들이 180 + 211 + 간격 8 = **399 > 394** 로
           5px 모자라 두 줄이 됐다. 한 단 내리면 한 줄로 선다. */}
      <SegmentedControl value={mom} onChange={onMom} label="Momentum 창" size="sm">
        {MOM_WINDOWS.map((w) => (
          <SegmentedControlItem key={w.key} value={w.key} label={w.label} />
        ))}
      </SegmentedControl>
    </HStack>
  )
}
