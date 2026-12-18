'use client'

import {useState} from 'react'
import * as stylex from '@stylexjs/stylex'
import {Grid} from '@astryxdesign/core/Grid'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl'
import {Table, pixel} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {NA, cellText, liquidityGood} from '@/lib/calfmt'
import type {Good} from '@/lib/format'
import {Panel} from '@/src/ui/shell/Panel'
import {PANEL_CHROME, TABLE_ROW, useFitRows, useUsableHeight} from '../_FitRows'
import {FullSheet} from '../_Sheet'
import {MoreButton} from '../_More'
import type {BalanceRow, BokExtras, NetWeek, RpRow, SeriesLatest} from '@/app/(shell)/cal/_data'
import {FIT} from '@/src/ui/data/fit'
import {ToneNum} from '../_Tone'
import {Spark} from '../_Spark'
import {NetWeeks} from './_NetWeeks'
import {Absent} from '@/src/ui/shell/Absent'
import {WeekCal, weekCalNeed, type CalWeek} from '../_WeekCal'
import {Waterfall, type WfRow} from '../_Waterfall'

/* 캘린더 › **한국은행** — 「시장에 돈이 얼마나 있고, 이번 주 운영이 그것을 얼마나 바꿨나」.
 *
 * ★★★ **2026-12-01 에 승인 목업 `CAL_Bok` 로 되돌아갔다** [OWNER 2026-12-01 11:10 ·
 *   `OWNER_RULES` §7.1]. 판 넷이고 **2×2** 다:
 *
 *   왼쪽 1051px  ① BOK Operations (**주간 카드 달력**) · ② Recent Operations (표, 흡수자)
 *   오른쪽 808px ③ Net Liquidity (**틀만** · KPI 다섯 + 데이터 준비 중) · ④ This Week -
 *                  Liquidity Change (**워터폴**)
 *
 * ── 판 다섯이 넷으로 — 무엇이 어디로 갔나 (**아무것도 안 지웠다**) ─────────────
 *  · 「Balances」 → 오른쪽 위의 **KPI 다섯**(순유동성 · 정부예금 · 통안증권 · 통안계정 ·
 *    RP 매각)과 「N more」 창. 목업이 그 다섯 이름을 댔다.
 *  · 「Weekly Net Absorption」(8주) → ④의 **보기 토글**(`최근 8주`). 같은 물음의 긴 축이다.
 *  · 「Price and Demand」 → ②의 기본 보기(목업 이름 「Recent Operations」).
 *  · 「RP - 오늘」·「RP - 기간별」 → ② 안의 **보기 둘** [§7.1 「목업의 Recent Operations 안으로」].
 *  · 「Short Funding - CD - MMF」 → ② 안의 보기 `단기 자금`. [OWNER 2026-11-20] 그대로
 *    두고 **값 대신 마지막 기준일**을 보인다(둘 다 2026-11-13 부터 얼어 있다).
 *
 * ── 기록: 11-23 에 판 다섯을 세운 까닭 (그 교훈은 남는다) ───────────────────
 * ★★★ 「흡수 잔액 다리」와 「총액 쌓은 막대」를 그때 버렸다. 둘 다 같은 자리를 틀린 축으로
 *   말했다: 다리는 공고 전이면 거의 늘 점선이었고, 쌓은 막대는 **낙찰액만** 쌓아서 만기가
 *   더 큰 주를 흡수로 그렸다(부호가 반대다). ⇒ 흐름은 **순(net)** 으로 그린다.
 *   ★ ④의 워터폴도 **같은 규율**이다 — 흡수를 음수로 뒤집어 「유동성이 얼마나 바뀌었나」를
 *     그리고, 총액이 아니라 **누적**이라 테두리 막대가 그 주의 답이다.
 *
 * ── 색 ───────────────────────────────────────────────────────────────────────
 * 축은 **유동성 효과**다(`liquidityGood`): 흡수가 늘면 빨강, **공급이 늘면 초록**.
 * ⚠ RP매입과 통안 중도환매는 **공급**이라 자가 뒤집힌다 — 같은 `+` 가 초록이다.
 * ⚠ 응모율·금리 **수준**에는 색이 없다. 변화(6회 대비 %p · 직전 대비 bp)에만 붙는다.
 */

const SSR_PRICE = 6
/** RP 기간별 — 아홉 줄까지 온다. 바닥 창에서 안 넘치는 수. */
const SSR_RP = 4
/*  왼쪽 열의 폭 — **승인 목업의 수**(`grid-template-columns: 1051px 808px`).
 *
 *  ★★★ **2026-12-01 에 572 → 1051 로 고쳤다.** 572 는 「잔액」 표 하나를 담던 수다
 *    (그 표는 이제 오른쪽 판의 **KPI 다섯**과 「N more」 창으로 갈라졌다). 왼쪽이 이제
 *    **카드 달력**(64 + 날 다섯)과 **운영 표**를 담으므로 넓은 쪽이 맞다.
 *  ⚠ 이 수는 **1920 의 수**다(`OWNER_RULES` §0) — 1440 에서는 오른쪽이 좁아지지만
 *    1440 은 **참고 창**이다.
 *
 *  ── 기록: 11-30 에 배운 것 (아래 표들이 아직 그 규율을 지킨다) ──────────────
 *  ★★★ **열을 전부 `pixel` 로 잡는다.** 늘어나는 열이 하나라도 있으면 표가 상자를 꽉
 *    채워 **여유가 원리상 0** 이 된다 — 그때 이 판이 세 폭에서 전부 558/558 이었다.
 *  ⚠ 인라인 폭만 적으면 플렉스에 밀려 줄어든다 — `FIT.noShrink` 를 같이 건다(#21 의 덫).
 */
const LEFT_W = 1051

/** 운영 달력 판의 **바닥 키** — 요일 머리 + 주 둘 × (날짜 줄 + 한 줄) + 판 테.
 *  카드가 하나도 없는 주에 판이 제목만 남으면 「고장」으로 읽힌다. */
const OPS_MIN = 170

export function BokPanels({
  cards,
  tiles,
  balances,
  weeks,
  wf,
  latest,
  extras,
  sources,
}: {
  /** 카드 달력의 두 주 — 셈은 서버가 끝낸다(`page.tsx` + `_weeks.ts`). */
  cards: CalWeek[]
  /** 목업의 **KPI 다섯** — 값이 없는 칸은 `null` 이고 까닭이 `absent` 에 있다. */
  tiles: KpiTile[]
  balances: BalanceRow[]
  weeks: NetWeek[]
  /** 이번 주 유동성 변화의 워터폴 막대 — 비면 그릴 것이 없다. */
  wf: WfRow[]
  latest: SeriesLatest[]
  /** `cal_bok.json` 의 네 블록. 덤프를 못 받았으면 `null` — 0 이 아니다. */
  extras: BokExtras | null
  sources: {
    ops: string
    netliq: string
    change: string
    /** 「최근 8주」 보기의 출처 줄 — 박자와 단위가 이번 주 판과 다르다(억원 · 8주). */
    weeks: string
    price: string
    rp: string
    short: string
  }
}) {
  //   ★ 표는 **잰 몸통 높이**만큼만 세운다 — 구르는 판은 하나도 없다.
  const priceFit = useFitRows('cal.bok.recent', TABLE_ROW, SSR_PRICE)
  const rpFit = useFitRows('cal.bok.recent', TABLE_ROW, SSR_RP)
  const price = latest.slice(0, priceFit)
  /*  ★ 「N more」가 여는 창 — 판 하나에 하나. */
  const [open, setOpen] = useState<'bal' | 'price' | 'rp' | null>(null)
  /*  ★★★ **더한 판 넷이 「Recent Operations」 안의 보기로 접혔다** [OWNER 2026-12-01
   *  11:10 · `OWNER_RULES` §7.1]: 「`CAL_Bok` 의 `RP 오늘` · `RP 기간별` … 목업의
   *  「Recent Operations」 **안으로**」 · 「**CD · MMF** 는 거기 **그대로 둔다. 지우지
   *  않는다.**」 ⇒ 보기 넷이고 목업의 표가 기본이다.
   *  ⚠ **`RP 기간별` 은 표로 둔다** — `docs/rebuild/spec/calendar.md` §11.5 가 그것을
   *    점 플롯에서 표로 **일부러 되돌린 기록**이다. 옛 글을 보고 「되살리면」 안 된다. */
  const [view, setView] = useState<'운영 결과' | 'RP 오늘' | 'RP 기간별' | '단기 자금'>('운영 결과')
  /*  ★★★ **8주 막대는 판이 아니라 보기다** — 목업의 이 자리는 「This Week」 하나이고,
   *  있던 「Weekly Net Absorption」(8주)은 같은 물음의 **긴 축**이라 보기로 접었다.
   *  지우지 않았다(§7.1 「더한 패널은 보기 토글로」). */
  const [span, setSpan] = useState<'이번 주' | '최근 8주'>('이번 주')
  const boardH = useUsableHeight()
  /*  ★★★ **줄 높이를 «잰 키»에서 유도한다** [OWNER 2026-11-24]. 목업의 두 줄은
   *  430 : 353 이고 그 둘은 **1920×911 의 수**다 ⇒ 비만 쓰고 키는 창에서 온다. */
  const ratioH = Math.round((boardH - 8) * (430 / (430 + 353)))
  /*  ★★★ **되찾은 자리는 아래 판으로 간다** [OWNER 2026-12-02]. 목업의 비는 **천장**
   *  이고 내용이 그보다 적으면 그만큼만 쓴다 — 달력 칸이 제 내용만큼 높아진 뒤로는
   *  위를 비(430:353)로 박으면 **위가 비고 아래가 모자란다**. 바라는 키는
   *  `cal/_WeekCal.tsx::weekCalNeed` 한 자리에서 온다(판 테 `PANEL_CHROME` 을 더한다).
   *  ⚠ 바닥을 둔다 — 카드가 하나도 없는 주에 판이 제목만 남으면 「고장」으로 읽힌다. */
  const topH = Math.min(ratioH, Math.max(OPS_MIN, PANEL_CHROME + weekCalNeed(cards)))

  return (
    <VStack gap={2} height="100%">
      <StackItem size="fill">
        <HStack gap={2} height="100%" vAlign="stretch">
          {/*  왼쪽 열 — 운영 달력(위) · 최근 운영(아래, **흡수자**). 목업 1051px. */}
          <StackItem>
            {/*  ★ `FIT.noShrink` — 인라인 폭만 적으면 플렉스가 줄인다(#21 의 덫). */}
            <VStack width={LEFT_W} height="100%" gap={2} xstyle={FIT.noShrink}>
              <StackItem>
                <VStack height={topH}>
                  <Panel
                    id="cal.bok.ops"
                    title="BOK Operations"
                    source={sources.ops}
                    info="이번 주의 공개시장운영이다. 줄은 시각 - 표식 - 이름 - 값이고 세 탭이 같은 달력 부품을 쓴다. 표식은 유동성 방향이다 - 흡수는 통안증권과 RP 매각과 통안계정, 공급은 RP 매입과 통안 중도환매다. 뜻은 그 용어가 지고 색은 금액 칸의 바탕에만 들어간다 - 공급이 초록이고 흡수가 빨강이다. 흐린 줄은 이미 치러진 회차다. 공고는 입찰 당일 아침에 나므로 주 중반 이후 칸은 비는 것이 정상이다 - 빈 칸은 운영이 없다는 뜻이 아니라 아직 공고가 안 났다는 뜻이고, 금액이 없는 줄은 n/a 로 표시된다. 오늘 칸은 바탕과 날짜 글자로 강조한다. 칸에 다 안 들어가면 큰 회차부터 세우고 나머지는 플러스 n 으로 세며 툴팁이 그 이름과 금액을 적는다 - 구르지 않는다. 조원이고 억원을 10,000 으로 나눈 수다. 원천 omo.csv - omo_pre.csv."
                    fill
                  >
                    <WeekCal weeks={cards} panelId="cal.bok.ops" />
                  </Panel>
                </VStack>
              </StackItem>
              <StackItem size="fill">
                <Panel
                  id="cal.bok.recent"
                  title="Recent Operations"
                  source={
                    view === '운영 결과'
                      ? sources.price
                      : view === '단기 자금'
                        ? sources.short
                        : sources.rp
                  }
                  info={
                    view === '운영 결과'
                      ? '계열마다 가장 최근 회차다. 응모율과 금리의 수준에는 색이 없고 변화(6회 대비 %p - 직전 대비 bp)에만 붙는다. 스파크라인은 그 계열의 최근 여덟 회차다. 물량 열이 없는 이유는 물량이 순유동성 판의 것이기 때문이다. 보기를 바꾸면 오늘의 RP(기간별 - 기관별)와 단기 자금(CD - MMF)이 표시된다. 원천 omo.csv.'
                      : view === '단기 자금'
                        /*  ⚠ **날짜를 글자로 박지 않는다** — 2026-12-01 검토가 여기 박힌
                            `2026-11-13` 을 잡았다. 그 수는 `extras.cd.asof`·`mmf.asof` 에서
                            오고 **출처 줄이 이미 적는다**(`sources.short`) ⇒ 두 자리에 적으면
                            원천이 풀리는 날 한 자리가 낡는다. 같은 사고가 이 탭에 이미
                            적혀 있다(`moef/page.tsx` 의 「+23,000 을 글자로 박았다」). */
                        ? 'CD 수익률과 MMF 잔액이다. 둘 다 새 값이 안 온 지 오래라 값 대신 마지막 기준일을 보인다 - 멈춘 날짜와 며칠째인지는 출처 줄에 있다. 묵은 수를 오늘 수로 세우지 않는다. 원천 cal_bok.json cd - mmf.'
                        : '오늘 RP 회차를 기간(일수)과 기관으로 가른 것이다. 기관 코드 1 - 2 - 3 이 어느 기관인지 원천이 안 알려 주므로 이름을 지어내지 않고 코드를 그대로 적는다. 전체(코드 0)는 셋의 합이라 줄로 세우지 않고 비중의 분모로만 쓴다. 원천 cal_bok.json rp.'
                  }
                  actions={
                    <HStack gap={2} vAlign="center">
                      <SegmentedControl
                        size="sm"
                        label="보기"
                        value={view}
                        onChange={(v) => setView(v as typeof view)}
                      >
                        {['운영 결과', 'RP 오늘', 'RP 기간별', '단기 자금'].map((v) => (
                          <SegmentedControlItem key={v} value={v} label={v} />
                        ))}
                      </SegmentedControl>
                      {view === '운영 결과' ? (
                        <MoreButton
                          shown={price.length}
                          total={latest.length}
                          what="Recent Operations"
                          onOpen={() => setOpen('price')}
                        />
                      ) : null}
                      {view === 'RP 기간별' && extras != null ? (
                        <MoreButton
                          shown={Math.min(rpFit, extras.rp.byPeriod.length)}
                          total={extras.rp.byPeriod.length}
                          what="RP - 기간별"
                          onOpen={() => setOpen('rp')}
                        />
                      ) : null}
                    </HStack>
                  }
                  fill
                >
                  {view === '운영 결과' ? (
                    <PriceTable rows={price} />
                  ) : extras == null ? (
                    <Absent
                      kind="no-data"
                      what={view}
                      detail="cal_bok.json 을 못 받았다"
                      source="python scripts/dump_cal_bok.py --write"
                    />
                  ) : view === 'RP 오늘' ? (
                    /*  ★ 기간별(왼쪽) · 기관별(오른쪽) — `TAB_WIRING` 의 `rp.byPeriod`·
                        `rp.byInst` 가 앉은 자리다(명세 §11.1). 그대로 옮겨 왔다. */
                    <HStack gap={3} height="100%" vAlign="stretch">
                      <StackItem size="fill">
                        <RpAxisTable
                          rows={extras.rp.byPeriod.slice(0, rpFit)}
                          head="기간"
                          tip="원천의 period_type 그대로다 - 0(합)과 1000(익일물 중복)은 덤프가 이미 뺐다"
                        />
                      </StackItem>
                      <StackItem size="fill">
                        <RpAxisTable
                          rows={extras.rp.byInst.slice(0, rpFit)}
                          head="기관"
                          tip="inst_cd 를 그대로 적는다 - 어느 기관인지 원천이 안 알려 줘서 이름을 지어내지 않는다"
                        />
                      </StackItem>
                    </HStack>
                  ) : view === 'RP 기간별' ? (
                    <RpAxisTable
                      rows={extras.rp.byPeriod.slice(0, rpFit)}
                      head="기간"
                      tip="원천의 period_type 그대로다 - 0(합)과 1000(익일물 중복)은 덤프가 이미 뺐다"
                    />
                  ) : (
                    <ShortTable extras={extras} />
                  )}
                </Panel>
              </StackItem>
            </VStack>
          </StackItem>

          {/*  오른쪽 열 — 순유동성(위, **틀만**) · 이번 주 변화(아래). 목업 808px. */}
          <StackItem size="fill">
            <VStack height="100%" gap={2}>
              <StackItem>
                <VStack height={topH}>
                  <Panel
                    id="cal.bok.netliq"
                    title="Net Liquidity = BOK Assets - Gov Deposits - MSB - MSA - RP"
                    source={sources.netliq}
                    /*  ★★★ **틀만 짓고 계열을 지어내지 않는다** [OWNER 2026-12-01 11:10].
                     *  순유동성은 **다섯 항의 합**인데 그중 둘(한은 자산 · 정부예금)이
                     *  ECOS 월간이고 **어느 덤프에도 없다** ⇒ 머리 수를 셈할 수가 없다.
                     *  ⛔ 가진 둘(RP매각·통안계정)만 더해서 「순유동성」이라 적지 않는다 —
                     *    이름이 약속한 것과 다른 수가 그 이름 밑에 서면 거짓이 된다. */
                    info="순유동성은 한은 자산에서 정부예금 - 통안증권 - 통안계정 - RP 매각을 뺀 것이다. 미국 데스크가 연준 자산 - TGA - ON RRP 로 보는 자리의 원화판이다. 다섯 항 가운데 셋이 표시되지 못한다. 한은 자산은 어느 덤프에도 없다. 통안증권 잔액은 회차에서 재구성이 안 된다 - 원천이 만기 분포를 안 준다. 정부예금은 cal_mof.json 에 월말잔으로 실려 있지만(ECOS 103Y002 기준 2026-09) 월말잔이라 이 판의 T+0 일별 칸과 박자가 달라 같은 줄에 표시하지 못한다. 수가 표시되는 것은 통안계정과 RP 매각 둘이고 그 둘은 입찰 결과에서 T+0 결제를 가정해 다시 만든 잔액이다. 그래서 칸마다 가진 수만 적고 없는 칸은 - 로 둔다 - 가진 둘만 더해서 순유동성이라 적으면 이름이 약속한 것과 다른 수가 표시된다."
                    fill
                  >
                    <VStack gap={2} height="100%">
                      {/*  목업의 **KPI 다섯** — 이름은 늘 서고 수는 있을 때만 선다. */}
                      <KpiRow tiles={tiles} />
                      <StackItem size="fill">
                        <Absent
                          /*  ★ `'soon'`(「곧」)은 「데이터 준비 중」 위에 뜬 낱말처럼
                              섰다 — `'no-data'`(「자료 없음」)가 한 문장으로 읽힌다
                              (2026-12-01 검토 19번 · 기재부 판의 같은 자리). */
                          kind="no-data"
                          what="데이터 준비 중"
                          /*  ★★★ **두 번 고쳤다 — 두 번째가 증거로 닫은 것이다.**
                              ⒈ 앞 판: 「103Y002 정부예금 … 덤프 경로가 아직 없다」 — **낡았다**.
                              ⒉ 내 12-08 판: 「본원통화(102Y001)가 없어 머리 수를 못 센다」 —
                                 **틀렸다.** 본원통화는 이 판의 식(`한은 자산 − 정부예금 −
                                 통안증권 − 통안계정 − RP매각`)의 **항이 아니다**.
                              ⒊ 지금(실측 2026-12-09 · 덤프 전수와 공유 lib 를 같이 읽었다):
                                 · **한은 자산** — 어느 덤프에도 **없다**(항이면서 아예 없다).
                                 · **정부예금** — `cal_mof.json.govDeposit` 에 **있다**
                                   (ECOS 103Y002/BCAA213 · 월말잔 · 십억원 · 180점 ·
                                   기준 **2026-09**). 다만 **월말잔**이라 이 판의 **T+0 일별**
                                   칸들과 같은 줄에 못 세운다(§6 — 박자가 다른 수를 안 섞는다).
                                 · **통안증권** — 회차에서 재구성이 안 된다(원천이 만기 분포를
                                   안 준다).
                              ⇒ 머리 수를 못 세는 것은 그대로지만 **까닭이 셋이고 서로 다르다**.
                                같은 판의 `info`·`net` 타일·공유 lib 의 `absent` 를 **같은 말로**
                                맞췄다(한 판에서 두 글이 서로를 부정하던 자리다). */
                          /*  ⚠ **글이 길면 잘린다** — 2026-12-09 의 1920×911 사진에서 이 줄이
                              「… ECOS 103Y002 기」에서 **끊겼다**. 말줄임은 이 리포에서 금지다
                              (`CLAUDE.md`) ⇒ 한 줄에 드는 길이로 줄였다. 긴 설명은 판 ⓘ 가 든다. */
                          detail="한은 자산 미수신 · 통안증권은 회차에서 재구성 불가 · 정부예금은 월말잔뿐이라 T+0 일별과 못 섞는다"
                          source="ECOS 103Y002 는 월말잔(2026-09) · 한은 자산은 미수신"
                        />
                      </StackItem>
                    </VStack>
                  </Panel>
                </VStack>
              </StackItem>
              <StackItem size="fill">
                <Panel
                  id="cal.bok.change"
                  title="This Week - Liquidity Change"
                  /*  ⚠ 보기마다 **단위와 박자가 다르다**(이번 주 조원 ↔ 8주 억원) ⇒
                      출처 줄도 같이 바뀐다. 한 줄로 묶으면 한쪽이 거짓이 된다. */
                  source={span === '최근 8주' ? sources.weeks : sources.change}
                  info={
                    span === '이번 주'
                      ? '이번 주 운영이 시중 유동성을 얼마나 바꿨나다. 막대가 왼쪽에서 오른쪽으로 쌓이고 테두리 막대가 합계(순변화)다 - 연결선이 앞 막대의 끝에서 다음 막대의 시작으로 이어진다. 흡수는 유동성을 빼므로 음수, 중도환매와 RP 매입은 더하므로 양수다. 초록이 공급이고 빨강이 흡수다. 조원이고 억원을 10,000 으로 나눈 수다. 설계안이 그린 다섯 항 가운데 정부예금과 한은 자산 둘은 ECOS 덤프가 없어 막대가 표시되지 않는다 - 그 둘이 빠진 합계라는 뜻이고 순유동성 판의 ⓘ 와 같은 이유다. 원천 omo.csv.'
                      : '최근 여덟 주의 순흡수다. 한 막대가 낙찰에서 만기와 중도환매를 뺀 수이고 0 의 어느 쪽이냐가 그 주의 답이다. 이번 주는 아직 안 끝났으므로 테두리만 그리고 수를 안 적는다. 툴팁이 그 주를 상품별로 가른다. 억원이다. 원천 omo.csv.'
                  }
                  status={span === '이번 주' && wf.length === 0 ? 'empty' : undefined}
                  actions={
                    <SegmentedControl
                      size="sm"
                      label="기간"
                      value={span}
                      onChange={(v) => setSpan(v as typeof span)}
                    >
                      {['이번 주', '최근 8주'].map((v) => (
                        <SegmentedControlItem key={v} value={v} label={v} />
                      ))}
                    </SegmentedControl>
                  }
                  fill
                >
                  {span === '최근 8주' ? (
                    <NetWeeks weeks={weeks} />
                  ) : wf.length === 0 ? (
                    <Absent
                      kind="not-computed"
                      what="이번 주 유동성 변화"
                      detail="이번 주에 결과가 실린 운영 회차가 없다"
                      source="omo.csv"
                    />
                  ) : (
                    <Waterfall rows={wf} unit="조원" good="up" />
                  )}
                </Panel>
              </StackItem>
            </VStack>
          </StackItem>
        </HStack>
      </StackItem>
      {open === 'bal' ? (
        <FullSheet
          title="Balances"
          subtitle={`전체 ${balances.length}줄`}
          onClose={() => setOpen(null)}
        >
          <BalanceTable rows={balances} />
        </FullSheet>
      ) : null}
      {open === 'rp' && extras != null ? (
        <FullSheet
          title="RP - 기간별"
          subtitle={`${extras.rp.asof} - 전체 ${extras.rp.byPeriod.length}줄 - 억원`}
          onClose={() => setOpen(null)}
        >
          <RpAxisTable
            rows={extras.rp.byPeriod}
            head="기간"
            tip="원천의 period_type 그대로다 - 0(합)과 1000(익일물 중복)은 덤프가 이미 뺐다"
          />
        </FullSheet>
      ) : null}
      {open === 'price' ? (
        <FullSheet
          title="Recent Operations"
          subtitle={`전체 ${latest.length}줄`}
          onClose={() => setOpen(null)}
        >
          <PriceTable rows={latest} />
        </FullSheet>
      ) : null}
    </VStack>
  )
}

/** 목업의 KPI 칸 하나 — 이름 · 값 · 1주 변화. 값이 없으면 `null` 이고 까닭이 선다. */
export type KpiTile = {
  id: string
  /** 목업의 이름표 그대로(`순유동성`·`정부예금`·`통안증권`·`통안계정`·`RP 매각`). */
  label: string
  /** 조원. `null` 이면 못 잰 것이다 — 0 이 아니다. */
  jo: number | null
  /** 1주 변화(조원). */
  w1Jo: number | null
  /**
   * 이 칸에서 **어느 쪽이 좋은가** — `liquidityGood()` 이 낸 값이다.
   *
   * ★★★ **칸마다 다르다 — 한 값으로 묶으면 거짓이 된다.** 2026-12-01 검토가 잡은 결함:
   *   다섯 칸에 `liquidityGood(true)` 를 **고정**해서 통안계정 1주 −0.2(흡수가 줄었다 =
   *   유동성이 풀렸다 = **유리**)가 **빨강**으로 섰다. 같은 수를 「N more」 창의 잔액 표는
   *   `liquidityGood(r.isSupply)` 로 **초록**으로 칠하고 있었다 ⇒ 한 화면이 같은 수에
   *   두 답을 말했다. `OWNER_RULES` §2.1 의 「**날 부호가 아니다**」가 바로 이 덫이다.
   * ⇒ 순유동성은 **오르면 좋고**(공급 쪽), 흡수 항 넷(정부예금·통안증권·통안계정·RP 매각)은
   *   **오르면 나쁘다**. 부르는 쪽이 칸마다 정해서 넘긴다.
   */
  good: Good
  /** 왜 수가 없나. 있으면 말풍선이 적는다. */
  absent?: string
}

/**
 * KPI 다섯 — 목업의 `grid-template-columns: repeat(5, minmax(0,1fr))`.
 *
 * ★★★ **이름은 늘 다섯 다 선다.** 수가 없는 칸을 빼면 「그 항이 없다」로 읽히는데,
 *   실제로는 **「그 항이 순유동성의 일부인데 아직 못 잰다」**다. 그 둘은 다른 말이다.
 * ★ 변화 값은 **공유 자(`ToneNum`)** 를 지난다 — 유동성이 늘면 초록(`liquidityGood`).
 * ⚠ 목업은 값 글자 자체에 색을 입히지만 여기서는 **안 입힌다** —
 *   `apps/web-astryx/tools/check_cal_tabs.py` 의 조항 ②가 「글자에 방향색이 들면 실패」고
 *   그 자는 심은 결함에 울려 본 자다(명세 §11.6). 뜻은 변화 칸의 틴트가 진다.
 */
function KpiRow({tiles}: {tiles: readonly KpiTile[]}) {
  return (
    <Grid columns={tiles.length} gap={2}>
      {tiles.map((t) => (
        <Tooltip
          key={t.id}
          content={
            t.jo == null
              ? `${t.label} - ${t.absent ?? '못 구한 값이다'}`
              : `${t.label} ${cellText(t.jo, 1)}조원 - 1주 ${cellText(t.w1Jo, 1, true)}`
          }
        >
          <VStack gap={0} xstyle={kpi.tile}>
            <Text type="supporting" color="secondary">
              {t.label}
            </Text>
            <HStack gap={1} vAlign="end">
              <Text hasTabularNumbers textWrap="nowrap" color={t.jo == null ? 'secondary' : undefined}>
                {t.jo == null ? NA : `${cellText(t.jo, 1)}조`}
              </Text>
              {/*  ★★★ 칸마다 **제 방향**이다(위 `KpiTile.good` 의 ★★★) — 한 값으로
                   묶으면 유동성이 풀린 것을 불리로 칠한다. */}
              {t.jo == null ? null : (
                <ToneNum value={t.w1Jo} good={t.good} text={cellText(t.w1Jo, 1, true)} />
              )}
            </HStack>
          </VStack>
        </Tooltip>
      ))}
    </Grid>
  )
}

const kpi = stylex.create({
  tile: {
    backgroundColor: 'var(--color-background-muted)',
    /*  ⚠ **`--border-radius-sm` 은 없는 토큰이었다** — 실측 2026-12-02: 깔린 CSS 변수
        537개에 그 이름이 없고, Astryx 의 진짜 램프는 `--radius-{none,inner,element,
        container,full}`(4 · 8 · 12px)다. 없는 var 는 선언을 **무효로** 만든다 ⇒ 이 칸의
        모서리가 각이었고 아무도 못 봤다. 같은 덫이 `cal/_WeekCal.tsx` 머리말에 적혀 있다. */
    borderRadius: 'var(--radius-inner)',
    paddingBlock: 'var(--spacing-1)',
    paddingInline: 'var(--spacing-2)',
  },
})

type Row = Record<string, unknown> & {id: string}

/**
 * RP 한 축 — **기간별과 기관별이 같은 꼴**이라 표도 하나다(일수 ↔ 기관 코드).
 *
 * ★★★ **`inst_cd` 1·2·3 이 어느 기관인지 못 풀었다**(`rp.axes.note`: 「라벨을 지어내지
 *   않는다」). 「은행/증권/기타」라 적으면 그것은 **지어낸 이름**이고 화면에 박힌다.
 * ★ 전체(코드 0)는 **줄이 아니다** — 셋의 합이고 비중의 분모다(`rp.proof` 가 매 바퀴
 *   `instGap = 0` 으로 증명한다). 줄로 세우면 합계가 자료처럼 보인다.
 * ★★★ **왜 점 플롯이 아닌가.** 사이트의 점 그림은 점 플롯 하나이고 이 자리도 그 꼴이
 *   맞다 — 그런데 `src/ui/chart/DotPlot.tsx` 에 **눈금 서식 꼭지가 없어** 가로축이
 *   정의역 끝값을 날것으로 찍는다(실측 2026-11-30: `-70.42752` · `229.57248` ·
 *   `529.57248` · `950.77152`). 어떤 값을 넣어도 그 네 글자는 안 고쳐진다 — 부품이
 *   `domain` 을 그대로 눈금으로 쓰기 때문이다. ⇒ **부품에 `tickFormatter` 를 queue 했고**
 *   들어오면 이 표를 점 플롯으로 되돌린다(열 넷 → 가로 금액 · 세로 축 이름).
 */
function RpAxisTable({
  rows,
  head,
  tip,
}: {
  rows: readonly RpRow[]
  /** 첫 열 머리 — 「기간」이나 「기관」. */
  head: string
  /** 첫 열의 말풍선 — 그 축을 어떻게 읽나. */
  tip: string
}) {
  const columns: TableColumn<Row>[] = [
    {
      key: 'label',
      header: head,
      width: pixel(80),
      renderCell: (r) => (
        <Tooltip content={tip}>
          <Text textWrap="nowrap">{String(r.label)}</Text>
        </Tooltip>
      ),
    },
    {
      key: 'amt',
      header: '금액 억원',
      width: pixel(96),
      align: 'end',
      renderCell: (r) => (
        <Text hasTabularNumbers textWrap="nowrap" color={r.amtEok == null ? 'secondary' : undefined}>
          {cellText(r.amtEok as number | null)}
        </Text>
      ),
    },
    {
      key: 'share',
      header: '비중 %',
      width: pixel(60),
      align: 'end',
      renderCell: (r) => (
        <Text hasTabularNumbers textWrap="nowrap" color={r.sharePct == null ? 'secondary' : undefined}>
          {cellText(r.sharePct as number | null, 1)}
        </Text>
      ),
    },
    {
      /*  ⚠ **색 없음** — 수준이다(캐논 「색은 변화분에만」). */
      key: 'rate',
      header: '금리 %',
      width: pixel(64),
      align: 'end',
      renderCell: (r) => (
        <Text hasTabularNumbers textWrap="nowrap" color={r.rate == null ? 'secondary' : undefined}>
          {cellText(r.rate as number | null, 2)}
        </Text>
      ),
    },
  ]
  return (
    <Table data={rows as unknown as Row[]} columns={columns} idKey="id" density="compact" dividers="rows" xstyle={FIT.table} />
  )
}

/**
 * 단기 자금 — CD 일물 묶음과 MMF 잔고. **둘 다 멈춘 표다**(2026-11-13 · 17일).
 *
 * ⛔ 마지막 점을 오늘까지 잇지 않는다 — 평평한 선은 「안 움직였다」라는 거짓이다.
 *   판 머리가 **기준일과 나이**를 적고, 그것이 이 판의 절반이다.
 * ⚠ CD 금리는 **금액 가중** 평균이다(`cd.rateNote`). MMF 는 원천 단위가 **억원**이라
 *   환산하지 않는다 — CD·RP 는 원 단위라 환산한다. 한 표에 섞이므로 열 머리가 단위를 적는다.
 */
function ShortTable({extras}: {extras: BokExtras}) {
  const last = extras.mmf.daily.at(-1) ?? null
  const rows: Row[] = [
    ...extras.cd.buckets.map((b) => ({
      id: b.id,
      name: `CD ${b.label}`,
      amtEok: b.amtEok,
      count: b.issues,
      rate: b.rate,
      asof: extras.cd.asof,
    })),
    {
      id: 'mmf-principal',
      name: 'MMF 원본잔액',
      amtEok: last?.principal ?? null,
      count: null,
      rate: null,
      asof: extras.mmf.asof,
    },
    {
      id: 'mmf-nav',
      name: 'MMF 설정액',
      amtEok: last?.nav ?? null,
      count: null,
      rate: null,
      asof: extras.mmf.asof,
    },
  ]
  const columns: TableColumn<Row>[] = [
    {
      key: 'name',
      header: '항목',
      width: pixel(248),
      renderCell: (r) => <Text textWrap="nowrap">{String(r.name)}</Text>,
    },
    {
      /*  ★★★ **기준일이 열이다** — CD 와 MMF 가 같은 날에서 멈췄어도 **줄마다 적는다**.
          한 날짜로 판 머리에 묶으면 한쪽이 움직이는 날 나머지가 거짓이 된다. */
      key: 'asof',
      header: '기준일',
      width: pixel(104),
      renderCell: (r) => (
        <Text type="supporting" color="secondary" hasTabularNumbers textWrap="nowrap">
          {String(r.asof)}
        </Text>
      ),
    },
    {
      key: 'amt',
      header: '금액 억원',
      width: pixel(112),
      align: 'end',
      renderCell: (r) => (
        <Text hasTabularNumbers textWrap="nowrap" color={r.amtEok == null ? 'secondary' : undefined}>
          {cellText(r.amtEok as number | null)}
        </Text>
      ),
    },
    {
      key: 'count',
      header: '건수',
      width: pixel(56),
      align: 'end',
      renderCell: (r) => (
        <Text hasTabularNumbers textWrap="nowrap" color={r.count == null ? 'secondary' : undefined}>
          {cellText(r.count as number | null)}
        </Text>
      ),
    },
    {
      key: 'rate',
      header: '금리 %',
      width: pixel(72),
      align: 'end',
      renderCell: (r) => (
        <Tooltip content="금액 가중 평균이다 - 단순 평균은 50억과 500억을 같게 센다">
          <Text hasTabularNumbers textWrap="nowrap" color={r.rate == null ? 'secondary' : undefined}>
            {cellText(r.rate as number | null, 3)}
          </Text>
        </Tooltip>
      ),
    },
  ]
  return <Table data={rows} columns={columns} idKey="id" density="compact" dividers="rows" xstyle={FIT.table} />
}

/* 잔액과 순변화 — **쌓인 양**과 **그 양이 어디로 가는가**를 한 줄에.
 *
 * ★ 합계 줄(`흡수 잔액`)은 **흡수 둘만** 더한다 — RP매입·중도환매는 공급이라 안 든다.
 *   더하면 「흡수 잔액」이 공급을 품은 수가 되어 이름이 거짓이 된다.
 * ⚠ 중도환매는 **쌓이는 물건이 아니다** ⇒ 잔액이 `n/a` 이고 0 이 아니다.
 */
function BalanceTable({rows}: {rows: readonly BalanceRow[]}) {
  const columns: TableColumn<Row>[] = [
    {
      /*  ★ `proportional` 이 아니다 — 늘어나는 열이 있으면 표가 상자를 꽉 채워 여유가
          원리상 0 이 된다(실측 558/558). 정의역 최대는 「통안 중도환매 (공급)」. */
      key: 'name',
      header: '항목',
      width: pixel(176),
      renderCell: (r) =>
        r.absent == null ? (
          <Text textWrap="nowrap" weight={r.isTotal ? 'bold' : undefined}>
            {String(r.name)}
          </Text>
        ) : (
          /*  ★★★ **이름 있는 빈 줄.** 수는 못 받았고 그 까닭이 말풍선에 산다 — 0 으로
              그리거나 줄을 지우면 「그런 것이 없다」로 읽힌다. */
          <Tooltip content={String(r.absent)}>
            <Text textWrap="nowrap" color="secondary">
              {String(r.name)}
            </Text>
          </Tooltip>
        ),
    },
    {
      key: 'balance',
      header: '잔액',
      width: pixel(84),
      align: 'end',
      /*  ⚠ **색 없음** — 수준이다(캐논 「색은 변화분에만」). */
      renderCell: (r) => (
        <Text
          hasTabularNumbers
          textWrap="nowrap"
          color={r.balanceEok == null ? 'secondary' : undefined}
          weight={r.isTotal ? 'bold' : undefined}
        >
          {cellText(r.balanceEok as number | null)}
        </Text>
      ),
    },
    {
      key: 'maturing',
      header: '이번 주 만기',
      width: pixel(100),
      align: 'end',
      /*  ⚠ 색 없음 — 「빠질 예정」은 아직 안 일어난 일이고, 음수 부호가 방향을 말한다. */
      renderCell: (r) => (
        <Text
          hasTabularNumbers
          textWrap="nowrap"
          color={r.maturingEok == null ? 'secondary' : undefined}
        >
          {cellText(r.maturingEok as number | null, 0, true)}
        </Text>
      ),
    },
    {
      key: 'w1',
      header: '1주 순변화',
      width: pixel(96),
      align: 'end',
      renderCell: (r) => (
        <ToneNum
          value={r.w1Eok as number | null}
          good={liquidityGood(r.isSupply as boolean)}
          text={cellText(r.w1Eok as number | null, 0, true)}
        />
      ),
    },
    {
      key: 'w4',
      header: '4주 순변화',
      width: pixel(96),
      align: 'end',
      renderCell: (r) => (
        <ToneNum
          value={r.w4Eok as number | null}
          good={liquidityGood(r.isSupply as boolean)}
          text={cellText(r.w4Eok as number | null, 0, true)}
        />
      ),
    },
  ]
  return (
    <Table
      data={rows as unknown as Row[]}
      columns={columns}
      idKey="id"
      density="compact"
      dividers="rows"
      xstyle={FIT.table}
    />
  )
}

/* 가격과 수요 — 계열마다 **최근 한 회차 + 최근 여덟 회의 모양**.
 *
 * ★ 금액 열이 **없다** [OWNER 2026-11-23] — 물량은 위 표의 것이다(한 수 한 주인).
 * ★ 「방향」이 흡수냐 공급이냐를 적는다. 그 낱말이 **색의 자**를 정하는 자리이므로 칸으로
 *   보인다 — 색만 다르고 까닭이 안 적히면 읽는 사람이 색을 못 믿는다.
 */
function PriceTable({rows}: {rows: readonly SeriesLatest[]}) {
  const columns: TableColumn<Row>[] = [
    {
      /*  ★★★ **빈 자리는 열이 아니라 «카드 폭»이 만들었다.** 전폭 카드(1,872)에서 이 열이
          1,100px 까지 늘어나 판 왼쪽이 통째로 비어 있었다(실측 2026-11-30 전 사진) —
          고친 것은 **카드를 980 으로 좁힌 것**이고 열 종류가 아니다.
          ⚠ 2026-11-30 기록: `pixel` 로 바꿨더니 표가 932 로 굳어 **1280·1440 에서 카드를
            594px 넘쳤다** ⇒ 그때는 `proportional` 로 되돌렸다.
          ★★★ **2026-12-01 에 다시 `pixel` 로 간다 — 근거가 바뀌었다.**
            ① 늘어나는 열이 있으면 표가 상자를 꽉 채워 **여유가 원리상 0** 이고
               `check_wrap` 이 그것을 잡았다(표 1049 / 상자 1049 · 새 빨강).
            ② [OWNER 2026-12-01 10:58] **묶는 창이 1920×911 과 1920×1080 둘뿐**이다 —
               11-30 에 되돌린 까닭(1280·1440 넘침)은 이제 **관문을 멈추지 않는 경고**다
               (`OWNER_RULES` §1.1). 묶는 창에서는 열 합 552 가 카드 1049 안에 넉넉히 든다.
            ⚠ 그러니 **1280·1440 에서 이 표가 카드를 넘칠 수 있다** — 참고 창의 경고로
              남는다. 고치려면 좁은 창에서 열을 접는 길이고 그것은 오너 결정이다. */
      key: 'series',
      header: '계열',
      width: pixel(176),
      renderCell: (r) => <Text textWrap="nowrap">{String(r.series)}</Text>,
    },
    {
      key: 'side',
      header: '방향',
      width: pixel(60),
      renderCell: (r) => (
        <Text type="supporting" color="secondary" textWrap="nowrap">
          {String(r.side)}
        </Text>
      ),
    },
    {
      key: 'asof',
      header: '기준일',
      width: pixel(104),
      renderCell: (r) => (
        <Text type="supporting" color="secondary" hasTabularNumbers textWrap="nowrap">
          {String(r.asof)}
        </Text>
      ),
    },
    {
      key: 'cover',
      header: '응모율 %',
      width: pixel(80),
      align: 'end',
      renderCell: (r) => (
        <Text
          hasTabularNumbers
          textWrap="nowrap"
          color={r.coverPct == null ? 'secondary' : undefined}
        >
          {cellText(r.coverPct as number | null, 1)}
        </Text>
      ),
    },
    {
      key: 'coverVs',
      header: '6회 대비 %p',
      width: pixel(96),
      align: 'end',
      /*  ★ 응모율이 높으면 **수요가 세다** — 입찰과 같은 자(`up` 이 좋다). */
      renderCell: (r) => (
        <ToneNum
          value={r.coverVsAvg as number | null}
          good="up"
          text={cellText(r.coverVsAvg as number | null, 1, true)}
        />
      ),
    },
    {
      key: 'coverHist',
      header: '응모율 최근 8회',
      width: pixel(120),
      renderCell: (r) => (
        <Spark
          values={r.coverHist as (number | null)[]}
          label={`${String(r.series)} 응모율`}
          unit="%"
          digits={1}
        />
      ),
    },
    {
      key: 'rate',
      header: '금리 %',
      width: pixel(72),
      align: 'end',
      renderCell: (r) => (
        <Text
          hasTabularNumbers
          textWrap="nowrap"
          color={r.ratePct == null ? 'secondary' : undefined}
        >
          {cellText(r.ratePct as number | null, 3)}
        </Text>
      ),
    },
    {
      key: 'rateChg',
      header: '직전 대비 bp',
      width: pixel(104),
      align: 'end',
      /*  ★ 금리가 오르면 **원화 채권 롱에 나쁘다**(`down` 이 좋다). */
      renderCell: (r) => (
        <ToneNum
          value={r.rateChgBp as number | null}
          good="down"
          text={cellText(r.rateChgBp as number | null, 1, true)}
        />
      ),
    },
    {
      key: 'rateHist',
      header: '금리 최근 8회',
      width: pixel(120),
      renderCell: (r) => (
        <Spark
          values={r.rateHist as (number | null)[]}
          label={`${String(r.series)} 금리`}
          unit="%"
          digits={3}
        />
      ),
    },
  ]
  return rows.length === 0 ? (
    <Text type="supporting" color="secondary">
      {NA}
    </Text>
  ) : (
    <Table
      data={rows as unknown as Row[]}
      columns={columns}
      idKey="id"
      density="compact"
      dividers="rows"
      /*  ★★★ 열을 다 `pixel` 로 잡은 뒤에야 걸 수 있다(명세 §11.4 의 ⚠ — 늘어나는 열이
          섞인 표에 걸면 그 열이 최소폭으로 쪼그라든다). 위 `series` 열을 `pixel(176)` 로
          바꿨으므로 이제 건다. 열 합 552 · 카드 안쪽 1049 ⇒ 여유 497px. */
      xstyle={FIT.table}
    />
  )
}

