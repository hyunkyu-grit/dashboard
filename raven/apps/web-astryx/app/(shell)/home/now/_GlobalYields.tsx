'use client'

import {HStack} from '@astryxdesign/core/HStack'
import {StackItem} from '@astryxdesign/core/Layout'
import {useLayoutEffect, useState} from 'react'
import {Table, pixel, proportional} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import type {homeYields} from '@/lib/home'
import {W, fixed} from './_cells'
import {Chg, Lvl} from './_cellsUI'

/* 나라 × 테너 — 나라 **다섯**([OWNER 2026-11-04] 호주 뺐다). 한국 줄이 맨 위다.
 *
 * · 수준에는 **색을 안 입힌다** — 색은 변화의 것이다. 변화는 10Y 둘(bp·%)이고 금리라 `down`.
 * · **단위는 머리에 한 번.** 테너 넷이 다 `%` 라 `나라 (%)` 가 그 블록의 단위를 들고,
 *   테너 머리는 `2Y`·`5Y`·`10Y`·`30Y` 로 짧게 선다. 네 머리에 `(%)` 를 각각 넣으면
 *   76×4 가 되어 1440 가운데 카드(504)를 넘긴다(실측 2026-11-23).
 * · **변화 두 열은 10Y 다** — 머리는 다른 패널과 같은 `Chg (bp)`·`%` 이고, 「무엇의 10Y 인가」는
 *   패널 ⓘ 가 든다. 머리에 테너를 또 적으면 이 열만 112px 라 표가 카드를 넘겼다.
 * · **뒤진 줄의 기준일**(`MM-DD`)도 ⓘ 로 갔다 — 이름 칸에 두면 그 열이 68 → 112 로 밀린다.
 */
/** 변화 두 열과 범위 띠가 가리키는 테너 — 자료의 `GY_DELTA_TENOR` 와 같은 글자. */
const GY_CHG_TENOR = '10Y'

/** 범위 띠가 서는 **가장 좁은 카드**(px).
 *
 *  표는 484 를 쓰고 띠 열은 212 를 쓴다 ⇒ 484 + 212 + 카드 여백 24 = **720**.
 *  1440 에서 이 카드는 **528** 이라 안 서고, 1920 에서는 **1028** 이라 선다(실측 2026-11-23).
 *  ⚠ 창 폭이 아니라 **카드 폭**으로 잰다 — 곁열 폭이 바뀌면 창은 그대로여도 카드가 바뀐다. */
const WIDE_AT = 720

/** 띠 한 줄 — **색 없음**(수준은 색을 안 입는다 · 캐논). 최소·최대는 양 끝에 글자로. */
function RangeStrip({
  min,
  max,
  avg,
  now,
}: {min: number; max: number; avg: number; now: number | null}) {
  const span = max - min
  //   폭이 0 이면 자리를 못 센다 — 그때는 **아무것도 안 그린다**(가운데로 지어내지 않는다).
  if (!(span > 0)) return null
  const at = (v: number) => `${Math.min(100, Math.max(0, ((v - min) / span) * 100))}%`
  return (
    <HStack gap={1} vAlign="center">
      <Text type="supporting" color="secondary" hasTabularNumbers>
        {fixed(min, 'rate')}
      </Text>
      <StackItem
        // astryx-ok: 띠가 설 자리 — Astryx 에 「값 두 개를 얹는 가는 선」 부품이 없다 (GAPS G6)
        style={{position: 'relative', flex: 1, height: 12}}
      >
        <StackItem
          // astryx-ok: 범위 선(최소~최대) — 색 없음, 테두리 토큰 하나
          style={{
            position: 'absolute',
            top: 5,
            left: 0,
            right: 0,
            height: 2,
            background: 'var(--color-border)',
          }}
        />
        <StackItem
          // astryx-ok: 1년 평균 눈금
          style={{
            position: 'absolute',
            top: 1,
            left: at(avg),
            width: 1,
            height: 10,
            background: 'var(--color-text-secondary)',
          }}
        />
        {now == null ? null : (
          <StackItem
            // astryx-ok(data-driven): 점의 **가로 자리**(`left: at(now)`)가 오늘 값이다 — 띠 안 어디인지를 그린다
            style={{
              position: 'absolute',
              top: 3,
              left: at(now),
              width: 6,
              height: 6,
              marginLeft: -3,
              borderRadius: '50%',
              background: 'var(--color-text-primary)',
            }}
          />
        )}
      </StackItem>
      <Text type="supporting" color="secondary" hasTabularNumbers>
        {fixed(max, 'rate')}
      </Text>
    </HStack>
  )
}

type Yields = ReturnType<typeof homeYields>
type Row = Yields['rows'][number]

export function GlobalYields({
  data,
  limit,
}: {data: Yields; limit?: number}) {
  /*  ★ 띠는 **카드가 넓을 때만** 선다 [OWNER 2026-11-23 「at 1440 the panel is unchanged」].
      카드 폭은 패널 손잡이(`data-panel-id="gy"`)로 잰다 — 이 부품이 제 바깥 상자의 ref 를
      들 길이 없고(Astryx 부품이 ref 를 안 넘긴다) 창 폭은 곁열 폭이 바뀌면 거짓말을 한다. */
  const [wide, setWide] = useState(false)
  useLayoutEffect(() => {
    const read = () => {
      const card = document.querySelector('[data-panel-id="gy"]')
      setWide((card?.clientWidth ?? 0) >= WIDE_AT)
    }
    read()
    window.addEventListener('resize', read)
    return () => window.removeEventListener('resize', read)
  }, [])
  if (data.rows.length === 0) return null

  /*  나라 차례는 **자료의 차례** 그대로다(한국이 맨 위 — `lib/home.ts::homeYields`).
      여기서 새 순위를 짓지 않는다. */
  const shown = limit == null ? data.rows.length : Math.max(0, Math.min(limit, data.rows.length))
  const rows = data.rows.slice(0, shown)

  const columns: TableColumn<Row>[] = [
    {
      /*  ★ 이름 칸에서 **기준일 꼬리를 뺐다**(`유로존 11-19`). 그 꼬리가 이 열을
          68 → 112 로 밀어 표가 1440 의 카드를 넘기게 하던 44px 이다. 같은 사실은
          패널 ⓘ 가 한 줄로 든다(`HomeBoard` 가 짓는다) — 지우는 게 아니라 옮긴다. */
      key: 'label',
      header: '나라 (%)',
      /*  ★ 띠가 없을 때(1440)는 **이 열이** 남는 폭을 받는다 — 표가 카드를 못 채우면
          오른쪽에 빈 터가 남는다(실측 1440: 18px · 1920: 286px).
          [OWNER 2026-11-23] 「give the extra width to the label column or an existing
          strip column」. 18px 이라 이름과 첫 수가 벌어지는 양이 눈에 안 띈다 —
          1920 처럼 수백 px 이 남는 자리에는 **띠**가 받는다(아래). */
      width: wide ? pixel(W.country) : proportional(1, {minWidth: W.country}),
      renderCell: (r) => <Text>{r.label}</Text>,
    },
    /*  ★★★ **테너 열도 고정 폭이다 — 비율 폭이 아니다.**
     *  Astryx 는 표 최소 폭을 `max(유연열 하한 × 전체 비중 / 제 비중)` 로 잡아
     *  (`Table/columnUtils.ts::planColumnSpace`) 하한 하나가 **열 수만큼 불어난다** —
     *  실측 2026-11-23 에 이 표가 **568px** 를 요구해 456 카드에서 112px 이 밖에 있었다.
     *  고정 폭이면 합이 곧 표 폭이라 **넘칠 수가 없다**(488).
     *  ⚠ 남는 폭은 **수 열에 안 나눠 준다**(이름과 첫 수가 벌어진다 — `cols.ts` 머리말).
     *    대신 **유연 열 하나**가 다 받는다: 넓으면 1년 범위 띠, 좁으면 이름 열.
     *    2026-11-23 까지는 `FIT.table`(`fit-content`)로 **왼쪽에 몰아 두었고**, 1920 에서
     *    카드 982 에 표 696 이라 **286px 이 비어 있었다**. */
    ...data.tenors.map((t) => ({
      key: `t${t}`,
      header: t,
      align: 'end' as const,
      width: pixel(W.tenor),
      renderCell: (r: Row) => (
        <Lvl value={r.cells.find((x) => x.tenor === t)?.level ?? null} kind="rate" />
      ),
    })),
    {
      key: 'd10',
      header: 'Chg (bp)',
      align: 'end',
      width: pixel(W.chg),
      renderCell: (r) => <Chg value={r.d10} good="down" kind="bp" />,
    },
    {
      key: 'pct10',
      header: '%',
      align: 'end',
      width: pixel(W.pct),
      renderCell: (r) => <Chg value={r.pct10} good="down" kind="pct" />,
    },
    /*  ★ 10Y 1년 범위 — **넓은 카드에서만**. 1920 에서 이 카드는 1,028px 인데 표가 484 만
        써서 544 가 비어 있었다. 그 자리를 **수 열을 넓히는 데 쓰지 않고**(이름과 첫 수가
        벌어진다 — `cols.ts` 머리말) 줄마다 **한 칸을 더 얹어** 쓴다.
        ⚠ `range1y` 가 없는 줄은 **아무것도 안 그린다** — `pct` 로 지어내지 않는다. */
    ...(wide
      ? [
          {
            key: 'r10',
            header: `${GY_CHG_TENOR} 1년 범위`,
            /*  ★ **남는 폭을 전부 받는다** [OWNER 2026-11-23]. 앞 판은 고정 212 라
                1920 에서 표가 696 로 멈추고 **286px 이 비었다**. 수 열은 그대로 두고
                (폭을 늘리면 이름과 수가 벌어진다) 띠만 늘인다 — 띠는 늘어날수록
                1년 범위를 더 정확히 읽는다. 최소·최대는 늘 양 끝에 선다. */
            width: proportional(1, {minWidth: W.range}),
            renderCell: (r: Row) =>
              r.range10y == null ? null : (
                <RangeStrip
                  min={r.range10y.min}
                  max={r.range10y.max}
                  avg={r.range10y.avg}
                  now={r.cells.find((c) => c.tenor === GY_CHG_TENOR)?.level ?? null}
                />
              ),
          },
        ]
      : []),
  ]

  return (
    <StackItem>
      {/*  ★ 1440×900 에서 이 표가 **아래 17px 을 잘라 먹고 있었다**(실측 2026-11-23).
           Astryx `Table` 의 스크롤 칸이 `overflow-y: hidden` 인 플렉스 자식이라 제 내용보다
           작게 줄며 자르고, 그러면 조상 중 누구도 「넘쳤다」를 모른다.
           `StackItem`(기본 `static`)이면 칸이 제 키를 지키고 넘침이 위 칸(`overflow-y:
           auto`)으로 올라가 굴러서 닿는다 — `flow/recap` 과 같은 패턴
           (`src/ui/data/fit.ts::noShrink` 머리말).
           ⚠ 이 자리는 **자의 천장에 가려 안 보이던 것**이다 — 같은 화면의 체크칸 스물이
             `CLIP_JS` 의 20 천장을 꽉 채우고 있었고, 그 스물을 고치자 나타났다. */}
      <Table<Row>
        data={rows}
        columns={columns}
        idKey="id"
        density="compact"
        dividers="rows"
        hasHover
        /*  ⚠ `FIT.table`(`width: fit-content`)을 **안 쓴다** — 그 자가 표를 왼쪽으로
            몰아 1920 에서 286px 을 비웠다. 이 표는 유연 열이 하나 있어(띠 또는 이름)
            **카드를 채우면서도** 수 열은 제 폭을 지킨다. 다른 홈 표는 유연 열이 없어
            그 자가 여전히 맞다(남는 폭 10~14px). */
      />
    </StackItem>
  )
}
