'use client'

import {Table, pixel} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {Panel} from '@/src/ui/shell/Panel'
import {Absent} from '@/src/ui/shell/Absent'
import {ChgCell} from '@/src/ui/data/ChgCell'
import {MISSING, signed} from '@/lib/format'
import type {SleeveBlendDay, SleeveLeg} from '@/lib/data'
import {DENSE} from '../_density'
import {rateWord} from './_blend'

/* 「오늘 칠 것」 — 테너마다 혼합 · 어제 · 변화 · 목표 DV01 · 무거래 밴드 · 주문.
 *
 * [OWNER 2026-12-02 5.3] 「Action panel under Macroeconomics Signal, per 3Y and 10Y:
 *   blend value, yesterday's value, Chg (coloured); target DV01 and no-trade band if the
 *   engine already has sizing; order = "주문 없음" inside the band, else 리시브/페이 and
 *   size. If no sizing exists, show blend values only and report what sizing exists.
 *   Tooltip explains blend, band, order.」
 *
 * ── 사이징은 **있다** (실측 2026-12-02) ──────────────────────────────────────
 * 엔진이 테너마다 다 낸다(`sleeve.py::_legs` → 덤프의 `legs[]`):
 *     `dv01` 원/bp · `band` 억원(무거래 밴드 폭) · `delta` 억원(목표 − 어제) ·
 *     `order` 억원(밴드를 지난 주문) · `trade` 칠 것인가 · `side` ±1
 * ⇒ 「if the engine already has sizing」의 답이 **예**이므로 여섯 칸을 다 세운다.
 *   밴드와 최소 티켓은 **엔진이 이미 판정했다**(`trade`) — 화면이 다시 판정하지 않는다.
 *
 * ── ★ 「주문 없음」은 **두 까닭**이 있다 ──────────────────────────────────────
 * `trade` 가 거짓인 까닭이 둘이고, 트레이더에게 **다른 사실**이다:
 *     ① 밴드 **안**이다 (|델타| ≤ 밴드) — 비례비용 아래 무행동 영역 [OWNER 2026-09-29]
 *     ② 밴드를 넘었지만 **최소 티켓**(1억) 미만이다 — 호가 단위와 수수료를 못 이긴다
 * 오너 말은 「"주문 없음" inside the band」이고, ② 도 주문은 없다 ⇒ 칸은 **같은 낱말**이고
 * **말풍선이 어느 까닭인지** 적는다. 까닭을 안 적으면 다음 사람이 밴드를 의심한다.
 *
 * ⚠ **변화 값만 칠한다** [OWNER 2026-12-01 09:27 · 2026-12-02 3]. 색은 공유 변화 칸
 *   (`ChgCell`)이 입히고 탭이 따로 칠하지 않는다. 혼합·어제·DV01·밴드·주문은 **수준**이라
 *   민무늬이고, 「리시브/페이」는 **판정어**라 안 칠한다(`good:'none'`).
 * ⚠ 혼합의 변화는 **금리 공간**이다 ⇒ 오르면 금리 오름 = **나쁨(빨강)**. `ChgCell` 의
 *   기본 축(`good='down'`)이 그것이라 따로 안 적는다. `ofRate` 도 기본 참이라 % 줄이 안 선다
 *   (혼합의 % 변화는 뜻이 없다 — 0 을 지나는 수다).
 *
 * ⚠ **두 물건을 한 표에 세운다** — 혼합(신호)과 주문(포지션)은 둘 다 **IRS par 3Y·10Y** 의
 *   것이다(같은 북). 왼쪽 선물 판과는 다른 상품이고 제목·출처가 그것을 적는다.
 */

type Row = Record<string, unknown> & {
  id: string
  tenor: string
  blend: string
  blendWord: string
  prev: string
  chg: number | null
  chgText: string
  dv01: string
  band: string
  order: string
  orderTip: string
  tip: string
}

/** 억원 — 덤프가 이미 환산했다. 화면이 또 나누지 않는다(`guards/sleeve.test.ts` ①). */
function eok(v: number | null | undefined): string {
  return v == null ? MISSING : `${signed(v, 2)}억`
}

export function ActionPanel({
  legs,
  history,
  rows,
  minTicket,
  asof,
  source,
}: {
  legs: readonly SleeveLeg[]
  /** 엔진의 혼합 이력 — **어제 값**이 여기서 온다(화면이 셈하지 않는다 · 1.2). */
  history: readonly SleeveBlendDay[] | null
  /** 오늘의 혼합 — 테너마다(`signals.rows`). */
  rows: readonly {tenor: string; blendRate?: number | null}[]
  /** 최소 티켓(억원) — 「주문 없음」의 둘째 까닭. */
  minTicket: number | null
  asof: string
  source: string
}) {
  const h = history ?? []
  /*  어제 = 이력의 **끝에서 둘째** 칸. 엔진이 「이력의 끝 = 오늘」을 보장한다
      (`tests/test_sleeve.py::TestBlendIsEngineSide` ③ · `guards/sleeve-blend` 가 같이 센다). */
  const today = h[h.length - 1]
  const yday = h[h.length - 2]

  const data: Row[] = rows.map((r) => {
    const leg = legs.find((l) => l.tenor === r.tenor)
    const now = r.blendRate ?? null
    const was = yday?.blendRate[r.tenor] ?? null
    const chg = now == null || was == null ? null : now - was
    //   밴드 안인가 — **엔진의 판정**(`trade`)을 쓰고 다시 재지 않는다. 까닭만 가른다.
    const inBand =
      leg == null || leg.delta == null || leg.band == null
        ? null
        : Math.abs(leg.delta) <= leg.band
    const noOrder = leg == null || leg.trade !== true
    const orderWord = noOrder
      ? '주문 없음'
      : `${(leg.order ?? 0) > 0 ? '리시브' : '페이'} ${eok(Math.abs(leg.order ?? 0))}`
    return {
      id: r.tenor,
      tenor: r.tenor,
      blend: signed(now, 3),
      blendWord: rateWord(now),
      prev: signed(was, 3),
      chg,
      chgText: signed(chg, 3),
      dv01: leg?.dv01 == null ? MISSING : `${signed(leg.dv01, 0)}원/bp`,
      band: eok(leg?.band),
      order: orderWord,
      orderTip: noOrder
        ? inBand === true
          ? `목표와 어제의 차 ${eok(leg?.delta)} 가 무거래 밴드 ${eok(
              leg?.band,
            )} 안이라 안 친다. 비례비용 아래 무행동 영역이다(밴드는 평균 목표 액면의 27.95% · 사전등록 2026-09-29).`
          : inBand === false
            ? `밴드를 넘었지만 밴드 가장자리까지의 주문 ${eok(
                leg?.order,
              )} 이 최소 티켓 ${eok(minTicket)} 미만이라 안 친다. 호가 단위와 수수료를 못 이긴다.`
            : '엔진이 주문을 안 냈다. 사이징 칸을 못 받았다. 0 으로 메우지 않는다.'
        : `밴드 ${eok(leg?.band)} 를 넘어 가장자리까지만 친다(경계 반사). 목표와 어제의 차는 ${eok(
            leg?.delta,
          )} 이고 주문은 ${eok(leg?.order)} 다. 부호가 양수면 리시브다(계열이 −bp 다).`,
      tip: `IRS ${r.tenor} 50/50 혼합 ${signed(now, 3)} (${rateWord(
        now,
      )}) · 어제 ${signed(was, 3)} · 변화 ${signed(
        chg,
        3,
      )}. 혼합은 추세 다리와 거시 다리를 0.5 / 0.5 로 묶은 엔진의 수이고 금리 공간이라 음수가 리시브다. 기준일 ${
        today?.date ?? asof
      } 종가.`,
    }
  })

  const cols: TableColumn<Row>[] = [
    {
      key: 'tenor',
      header: '테너',
      /*  ⚠ 72 → **56** [2026-12-02 통합] — 이 표가 판을 **23px 넘쳤다**(표 736 / 상자 713 ·
          `check_hscroll` 조각 3). 필요한 폭은 머리 24.6 + 칸 23.2 + 여백 16 = **40.6** 이라
          56 에도 15px 남는다. 레인은 `check_hscroll` 을 안 돌았고(오늘의 검증 박자) 그래서
          통합이 잡았다. */
      width: pixel(56),
      renderCell: (r) => (
        <Tooltip content={r.tip}>
          <Text weight="bold">{r.tenor}</Text>
        </Tooltip>
      ),
    },
    {
      /*  ★ 낱말과 수를 **같이** 적는다 — 5.4 가 신호 판에 세운 그 꼴이고 같은 까닭이다
          (이 판은 결론이라 말풍선을 열지 않고 읽혀야 한다). 안 칠한다(판정어 + 수준). */
      key: 'blend',
      header: '50/50 합성',
      /*  ⚠ 124 → **108** — 넘침을 마저 걷는다. 머리 68.1 이 가장 넓고(칸은 「페이 +0.023」
          꼴로 70 남짓) 여백까지 **86** 이라 108 에 22px 남는다. */
      width: pixel(108),
      align: 'end',
      renderCell: (r) => (
        <Tooltip content={r.tip}>
          <Text hasTabularNumbers textWrap="nowrap">{`${r.blendWord} ${r.blend}`}</Text>
        </Tooltip>
      ),
    },
    {
      key: 'prev',
      header: '어제',
      width: pixel(76),
      align: 'end',
      renderCell: (r) => <Text hasTabularNumbers>{r.prev}</Text>,
    },
    {
      /*  ★ **이 칸 하나만 칠한다** — 공유 변화 칸을 지난다(§2.1 「반드시 공유 변화 칸」).
          금리 공간이라 오르면 나쁨이고 그것이 `ChgCell` 의 기본 축(`good='down'`)이다.
          ★ `split="abs"` — [OWNER 2026-11-11 · 2026-12-02 7.1] 「두 열 · 한 줄 ·
            화살표 없음」(`OWNER_RULES` §3). % 는 안 세운다: 혼합은 0 을 지나는 수라
            퍼센트 변화에 뜻이 없다(`ofRate` 의 기본 참이 그 자리를 이미 닫는다).
          ⚠ `split` 을 안 주면 글리프(↑) 가 선다 — 실측 2026-12-02 에 그 화살표가
            떠서 규칙과 어긋났다. 색은 그대로 이 칸 하나가 받는다. */
      key: 'chg',
      header: '변화',
      //   ⚠ 84 → **76** — 같은 까닭. 머리 24.6 · 칸 「+0.026」 45 남짓 ⇒ 필요 61.
      width: pixel(76),
      align: 'end',
      renderCell: (r) => <ChgCell abs={r.chg} absText={r.chgText} split="abs" />,
    },
    {
      key: 'dv01',
      header: '목표 DV01',
      width: pixel(116),
      align: 'end',
      renderCell: (r) => (
        <Tooltip content={`이 다리의 목표 DV01 이다. 엔진이 변동성 목표와 증거금 배율을 지나 낸 수이고 화면이 안 셈한다. 부호가 양수면 리시브다(계열이 −bp 다). 좋/나쁨이 없는 양이라 색을 안 입힌다.`}>
          <Text hasTabularNumbers textWrap="nowrap">
            {r.dv01}
          </Text>
        </Tooltip>
      ),
    },
    {
      key: 'band',
      header: '무거래 밴드',
      width: pixel(104),
      align: 'end',
      renderCell: (r) => (
        <Tooltip content={`목표와 어제의 차가 이 폭 안이면 안 친다. 폭은 성적이 아니라 회전으로 정했다. 훈련구간의 재조정 회전을 정확히 절반으로 줄이는 값이고 그것이 평균 목표 액면의 27.95% 였다 [OWNER 2026-09-29]. 기준은 누적 평균 액면이라 큰 포지션에서 같이 넓어지지 않는다.`}>
          <Text hasTabularNumbers textWrap="nowrap">
            {r.band}
          </Text>
        </Tooltip>
      ),
    },
    {
      key: 'order',
      header: '주문',
      /*  ⚠⚠ **비례에서 고정으로 바꿨다** [통합 2026-12-02 · `check_wrap` 여유 규칙].
          비례 열이 하나라도 있으면 표가 **상자를 꽉 채워** 여유가 구조적으로 0 이 된다.
          보통은 그래도 괜찮다 — 자가 「늘어나는 표」로 알아보고 규칙 밖에 둔다(세 폭에서
          표 폭이 따라 변하는지로 가른다). **그런데 이 판의 상자는 세 폭에서 713 로
          고정**이라(오른쪽 열이 고정 폭이다) 표 폭도 713 로 똑같아 보이고, 자가
          「내용이 폭을 정하는 표인데 여유가 0」으로 읽어 **빨개졌다**(실측
          `scan/sleeve@1920x911#5: 표 713 / 상자 713`).
          ⇒ 상자가 안 변하니 **비례가 사 주는 것이 없다.** 고정으로 두면 표가 688 로 서고
            여유가 **~23px** 생긴다. 오늘 가장 긴 글자는 「리시브 43.46억」 88.6px 이고
            여백까지 104.6 이라 152 에 **47px** 남는다.
          ⚠ 이 상자가 **흐르게** 바뀌면 되돌려라(그때는 비례가 다시 필요하다) —
            `check_hscroll` 이 그 날 좁은 폭에서 먼저 운다. */
      width: pixel(152),
      renderCell: (r) => (
        <Tooltip content={r.orderTip}>
          <Text textWrap="nowrap">{r.order}</Text>
        </Tooltip>
      ),
    },
  ]

  const sized = legs.length > 0
  return (
    <Panel
      title="오늘 칠 것"
      source={`IRS par 3Y · 10Y · 종가 기준 · 기준일 ${asof} · 명목 억원 · DV01 원/bp`}
      info={`테너마다 오늘의 50/50 합성과 어제 값, 그 변화, 그리고 엔진이 낸 사이징(목표 DV01 · 무거래 밴드 · 주문)이다. 혼합은 금리 공간이라 음수가 리시브이고 변화 칸만 색을 받는다(오르면 금리 오름이라 빨강). 주문은 어제와의 차이가 밴드를 넘을 때만 표시되고, 밴드 안이거나 최소 티켓 미만이면 '주문 없음'이다. 둘 중 어느 쪽인지는 그 칸의 툴팁이 적는다. 판정은 엔진이 끝낸다. 화면이 밴드를 다시 구하지 않는다. 이 판은 IRS par 의 북이고 왼쪽 선물 판과 다른 상품이다. 출처: ${source}`}
    >
      {data.length === 0 ? (
        <Absent kind="no-data" what="혼합 신호와 오늘의 주문" source={source} />
      ) : (
        <>
          <Table
            data={data}
            columns={cols}
            idKey="id"
            density="compact"
            dividers="rows"
            hasHover
            xstyle={DENSE.table}
          />
          {sized ? null : (
            <Text type="supporting" color="secondary">
              엔진이 사이징(목표 DV01 · 밴드 · 주문)을 안 실었다. 혼합 수만 적는다
            </Text>
          )}
        </>
      )}
    </Panel>
  )
}
