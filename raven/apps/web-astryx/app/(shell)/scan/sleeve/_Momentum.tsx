'use client'

import type {ReactNode} from 'react'
import {useState} from 'react'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl'
import {Table, pixel} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {ChgCell} from '@/src/ui/data/ChgCell'
import {Panel} from '@/src/ui/shell/Panel'
import {MISSING, level, signed} from '@/lib/format'
import type {MomView} from '@/lib/data'
import {type RangeKey, sliceRange} from '@/src/ui/chart/range'
import {ChartLegend, SeriesChart} from '@/src/ui/chart/SeriesChart'

import {DENSE} from '../_density'
import {FlipLadder, type Rung} from './_Ladder'

/* **선물 추세** — 국채선물 종가 대 SMA 20 / 60 / 200.
 *
 * ★★★ **슬리브와 다른 신호 체계다.** 여기는 **국채선물 종가**와 이동평균이고, 오른쪽
 *   슬리브는 **IRS par 금리**의 macross 합성(룩백 20/40/60/120/250)이다. 수가 안 섞이게
 *   묶음 제목이 둘을 갈라 적는다 — 한 화면에 있다고 같은 신호가 아니다.
 *
 * ── 옛 판에서 바뀐 것 ───────────────────────────────────────────────────────
 * · KPI 카드 둘을 **지웠다** — 같은 수가 상품 패널 머리에 선다(두 자리에 적지 않는다).
 * · 「추세 신호와 전환 가격」 6줄 표를 **사다리**로 바꿨다 — 「전환 가격이 얼마인가」는
 *   수 셋이고, **「지금 어디쯤인가」**는 그림이다.
 */

const LADDER_N = [20, 60, 200] as const

export type MomInst = {
  id: string
  label: string
  dates: string[]
  closes: (number | null)[]
  view: MomView
  /** `lib/trendsig.ts::ladderThresholds` 가 낸 셋 — 「오늘 종가가 X 였다면 켜진다」. */
  ladder: (number | null)[]
  /** SMA 셋 — 그림이 쓴다. */
  sma: {n: number; values: (number | null)[]}[]
}

type ScRow = Record<string, unknown> & {id: string; label: string; cells: (string | null)[]}

const SHORT: Record<string, string> = {ktb3: '3선', ktb10: '10선'}

/** 패널 제목 — **한글** [`docs/LABEL_RULE.md` §2].
 *  ⛔ 줄임말을 새로 만들지 않는다 [OWNER 2026-11-30 「No abbreviations like LKTB」].
 *     3년 국채선물은 「3선」이거나 「국채선물 3년」이고, 폭이 있는 제목에는 **긴 쪽**을
 *     좁은 열 머리·고르개에는 **짧은 쪽**(`SHORT`)을 쓴다. */
const TITLE: Record<string, string> = {ktb3: '국채선물 3년', ktb10: '국채선물 10년'}

export function Momentum({
  insts,
  sleeve,
  signal,
  macro,
}: {
  insts: readonly MomInst[]
  /*  ⚠ **노드**로 받는다 — 셋 다 덤프를 읽어 서버에 있어야 하고 배치는 여기가
      쥔다. 함수는 경계를 못 건너지만 JSX 는 건넌다. */
  sleeve: ReactNode
  signal: ReactNode
  macro: ReactNode
}) {
  const [id, setId] = useState<string>(insts[0]?.id ?? '')
  const [range, setRange] = useState<RangeKey>('1Y')
  const cur = insts.find((x) => x.id === id) ?? insts[0]
  if (!cur) return null

  const cut = sliceRange(
    cur.dates.map((d, i) => ({t: d, v: cur.closes[i] ?? null})),
    range,
  )
  /* 창을 자른 **자리**를 그대로 SMA 에도 쓴다 — 날짜로 두 번 자르면 한쪽이 하루 어긋난다. */
  const from = cur.dates.indexOf(cut[0]?.t ?? '')
  const to = cur.dates.indexOf(cut.at(-1)?.t ?? '')
  const win = <T,>(xs: readonly T[]) => (from < 0 ? [] : xs.slice(from, to + 1))
  const dates = win(cur.dates)

  /*  시나리오 — 줄이 **충격 × 기간**, 열이 **상품마다 n/3** [OWNER D4: 주문 금액 없음].
   *  ⚠ `signals` 는 상품마다 여섯이다(기간 둘 × 룩백 셋) — 그 차례가 `lib/trendsig.ts` 의
   *    `horizons.flatMap` 이고, 여기서는 **기간 토막마다 매수를 센다**. */
  const HORIZONS = ['1주', '1개월'] as const
  const scRows: ScRow[] = (cur.view.scenarios ?? []).flatMap((sc, si) =>
    HORIZONS.map((h, hi) => ({
      id: `${sc.label}-${h}`,
      label: `${sc.label} · ${h}`,
      cells: insts.map((x) => {
        const six = x.view.scenarios[si]?.signals ?? []
        const three = six.slice(hi * 3, hi * 3 + 3)
        if (three.length === 0) return null
        return `${three.filter((s) => s === '매수').length} / 3`
      }),
    })),
  )
  const scCols: TableColumn<ScRow>[] = [
    {
      key: 'label',
      header: '시나리오 · 기간',
      /*  ★ **고정 폭** — 비례면 표가 상자를 꽉 채워 여유 0 이 되고 `check_wrap` 이
          빨개진다(실측: 표 438 / 상자 438). 가장 긴 값은 「+1σ 상승 · 1개월」이다. */
      width: pixel(200),
      /*  ★ 「표마다 말풍선」 [OWNER] — 검토가 이 표에 하나도 없다고 잡았다. */
      renderCell: (r) => (
        <Tooltip
          content={`${r.label} · 종가가 그만큼 움직였다고 놓았을 때 매수로 표시되는 신호 수(3 중). SMA 는 오늘 것으로 고정하고 기간은 1주 σ√5 · 1개월 σ√21 로 늘린다.`}
        >
          <Text>{r.label}</Text>
        </Tooltip>
      ),
    },
    ...insts.map((x, i) => ({
      key: `c${i}`,
      header: `${SHORT[x.id] ?? x.label} 매수`,
      width: pixel(84),
      align: 'end' as const,
      renderCell: (r: ScRow) => (
        <Text hasTabularNumbers>{r.cells[i] ?? MISSING}</Text>
      ),
    })),
  ]

  return (
    <VStack gap={3} height="100%">
      {/*  상품 패널 둘 — 큰 수와 사다리가 한 칸에 선다(KPI 카드를 따로 두지 않는다).
           ★ `StackItem` 으로 싸서 **제 내용 높이**를 갖게 한다 — 안 싸면 아래 `size="fill"`
             과 높이를 나눠 갖고, 그러면 이 줄이 127px 로 눌려 사다리가 **상자 안에서
             구른다**(실측 2026-11-23: 몸통 127 ← 내용 256). */}
      <StackItem>
      <HStack gap={3} vAlign="stretch">
        {insts.map((x) => {
          const buys = x.view.signals.filter((s) => s.signal === '매수').length
          const near = [...x.view.signals]
            .filter((s) => s.sigmaDist != null)
            .sort((a, b) => Math.abs(a.sigmaDist as number) - Math.abs(b.sigmaDist as number))[0]
          const rungs: Rung[] = LADDER_N.map((n, i) => ({
            label: `${n}D`,
            threshold: x.ladder[i] ?? null,
            sigma: x.view.signals.find((s) => s.n === n)?.sigmaDist ?? null,
          }))
          return (
            <StackItem key={x.id} size="fill">
              <Panel
                title={TITLE[x.id] ?? x.label}
                source={
                  near
                    ? `${x.label} · 일봉 종가 · 가장 가까운 전환 ${near.label} ${level(
                        near.flipPx ?? 0,
                        2,
                      )} (${signed(near.sigmaDist, 1)}σ)`
                    : `${x.label} · 일봉 종가`
                }
                info="종가와 SMA 20 / 60 / 200 의 전환 가격, 그 사이 자리. 단위는 선물 가격."
              >
                <VStack gap={2}>
                  <HStack gap={4} wrap="wrap" vAlign="center">
                    <Text hasTabularNumbers>
                      {x.view.close == null ? MISSING : level(x.view.close, 2)}
                    </Text>
                    {/*  ★ 변화 칸은 **공유 부품**이 진다 [OWNER]. 앞 판은 `<Text>` 로
                        직접 짰다. ⚠ 여기는 선물 **가격**이라 `ofRate={false}` 다 —
                        MR 의 bp 칸과 **반대**이고, 가격의 % 는 뜻이 있다(DESIGN §5). */}
                    <ChgCell
                      abs={x.view.d1}
                      absText={`1D ${signed(x.view.d1, 2)}`}
                      pct={x.view.close == null || x.view.d1 == null ? null : (x.view.d1 / (x.view.close - x.view.d1)) * 100}
                      good="up"
                      ofRate={false}
                    />
                    <Text type="supporting">{`매수 ${buys} / 3`}</Text>
                    <Text type="supporting" color="secondary" hasTabularNumbers>
                      {`1년 자리 ${x.view.pct1y == null ? '-' : `${level(x.view.pct1y, 0)}%`}`}
                    </Text>
                  </HStack>
                  <FlipLadder close={x.view.close} rungs={rungs} />
                </VStack>
              </Panel>
            </StackItem>
          )
        })}
      </HStack>
      </StackItem>

      <StackItem size="fill">
        <HStack gap={3} height="100%" vAlign="stretch">
          <StackItem size="fill">
            <Panel
              title={`${TITLE[cur.id] ?? cur.label} · 종가와 이평`}
              source={`${cur.label} · 일봉 종가 · 250거래일`}
              info="국채선물 종가와 SMA 20 / 60 / 200. 단위는 선물 가격."
              actions={
                <HStack gap={2} vAlign="center">
                  <SegmentedControl label="상품" value={cur.id} onChange={setId} size="sm">
                    {insts.map((x) => (
                      <SegmentedControlItem key={x.id} value={x.id} label={SHORT[x.id] ?? x.label} />
                    ))}
                  </SegmentedControl>
                  <SegmentedControl
                    label="창"
                    value={range}
                    onChange={(v) => setRange(v as RangeKey)}
                    size="sm"
                  >
                    <SegmentedControlItem value="3M" label="3M" />
                    <SegmentedControlItem value="6M" label="6M" />
                    <SegmentedControlItem value="1Y" label="1Y" />
                  </SegmentedControl>
                </HStack>
              }
              fill
            >
              <SeriesChart
                dates={dates}
                digits={2}
                /*  ★★★ **상수를 안 쓴다** [OWNER 2026-11-24 — 맞춤은 잰 상자에서].
                    앞 판은 `440` 이었고 그것은 1080 에서 고른 수다 — 911 에서 패널이
                    604px 이라 아래가 **110px** 비었다(실측). `'fill'` 은 패널이 주는
                    키를 그대로 받으므로 창이 바뀌어도 안 빈다. */
                height="fill"
                label={`시계열 ${1 + cur.sma.length}계열 · ${dates[0] ?? '-'} ~ ${
                  dates.at(-1) ?? '-'
                } · ${cur.label} 종가 ${level(cur.view.close ?? 0, 2)}`}
                series={[
                  {id: 'px', label: `${cur.label} 종가`, values: win(cur.closes)},
                  ...cur.sma.map((s) => ({
                    id: `sma${s.n}`,
                    label: `SMA ${s.n}`,
                    values: win(s.values),
                  })),
                ]}
              />
              {/*  ★ **범례가 끝 값을 글자로 적는다** — 캔버스 글자는 DOM 에 안 남아
                  값 관문이 못 읽는다(`PATTERNS` §4). 검토가 「이 그림만 범례가 없다」고
                  잡았고, 리포의 다른 `SeriesChart` 는 전부 `ChartLegend` 와 짝이다. */}
              <ChartLegend
                series={[
                  {id: 'px', label: `${cur.label} 종가`},
                  ...cur.sma.map((s) => ({id: `sma${s.n}`, label: `SMA ${s.n}`})),
                ]}
              />
            </Panel>
          </StackItem>

          {/*  가운데 칸 — **엔진의 걸음**. 왼쪽 그림(선물 가격)과 오른쪽 주문 사이에
               신호가 서야 「무엇을 보고 저 주문이 났나」가 한 줄로 읽힌다
               (Dixi 규칙 5: 「filters and results side by side … cause and effect
               on the same screen」 · `docs/rebuild/spec/scan.md` §0.1). */}
          <StackItem>
            <VStack gap={3} width={472} height="100%">
              <StackItem>{signal}</StackItem>
              <StackItem>{macro}</StackItem>
            </VStack>
          </StackItem>

          <StackItem>
            <VStack gap={3} width={440} height="100%">
              <Panel
                title="시나리오"
                source="보합 / ±1σ · 1주(σ√5) · 1개월(σ√21) · SMA 는 오늘 것 고정 · 종가 기준"
                info="종가가 그만큼 움직였을 때 매수로 표시되는 신호 수. 단위는 개 / 3. 카드 제목의 '매수 n / 3' 은 지금이고 이 표는 '그만큼 움직였다면'이다. 같은 수가 아니다."
              >
                <Table
                  data={scRows}
                  columns={scCols}
                  idKey="id"
                  density="compact"
                  dividers="rows"
                  xstyle={DENSE.table}
                />
              </Panel>
              {/*  오른쪽 아래 — **다른 신호 체계**(IRS par macross). 제목이 그걸 적는다.
                   ★ `size="fill"` 을 **안 준다** — 위 시나리오 판과 높이를 나눠 가지면
                     이 칸이 127px 로 눌려 자 둘과 테마 줄이 **상자 안에서 구른다**
                     (실측 2026-11-23: 몸통 127 ← 내용 256). 이쪽은 내용이 정해져 있고
                     늘어나야 하는 것은 **시나리오 표**다. */}
              <StackItem>{sleeve}</StackItem>
            </VStack>
          </StackItem>
        </HStack>
      </StackItem>
    </VStack>
  )
}
