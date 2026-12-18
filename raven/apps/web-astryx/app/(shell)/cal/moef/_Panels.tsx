'use client'

import {useState} from 'react'
import * as stylex from '@stylexjs/stylex'
import {ClickableCard} from '@astryxdesign/core/ClickableCard'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl'
import {Table, pixel} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {AUCTION_GOOD, NA, barScale, cellText} from '@/lib/calfmt'
import {Panel} from '@/src/ui/shell/Panel'
import {FIT} from '@/src/ui/data/fit'
import {
  PANEL_CHROME,
  TABLE_ROW,
  useFitRows,
  useUsableHeight,
} from '../_FitRows'
import {DivergingBar, LevelBar} from '../_DivergingBar'
import {Absent} from '@/src/ui/shell/Absent'
import {WeekCal, weekCalNeed, type CalWeek} from '../_WeekCal'
import {NetBars} from '../_NetBars'
import type {NetMonth} from '../_supply'
import {ToneNum} from '../_Tone'
import {FullSheet, Sheet} from '../_Sheet'
import type {MofGovDeposit, MofIssue} from '@/app/(shell)/cal/_data'
import {SeriesChart} from '@/src/ui/chart/SeriesChart'
import {MoreButton} from '../_More'

/* 캘린더 › **기재부** — 「국고채가 얼마나 나오고, 그 입찰이 또래보다 셌나」.
 *
 * ★★★ **2026-12-01 에 승인 목업 `CAL_Mof` 로 되돌아갔다** [OWNER 2026-12-01 11:10 ·
 *   `OWNER_RULES` §7.1]. 판 넷이고 **2×2** 다:
 *
 *      왼쪽 1051px   ① MOEF Operations (**주간 카드 달력**) · ② Recent Auctions (표, 흡수자)
 *      오른쪽 808px  ③ Government Deposits at BOK (**틀만** · 데이터 준비 중) · ④ Net KTB Issuance
 *
 * ── 11-23 판에서 무엇이 바뀌었나 (그 글은 아래에 기록으로 남긴다) ───────────
 *  · 「Next Auctions」 **표가 카드 달력이 됐다** — 그 표의 자료(날짜·테너·물량·구분)가
 *    카드 두 줄로 들어왔다. 판이 없어진 것이 아니라 **꼴이 바뀐 것**이다.
 *  · 「Annual Supply」·「Monthly Issuance」 두 판은 목업에 자리가 없다 ⇒ 「Net KTB
 *    Issuance」 안의 **보기 토글**로 접었다(§7.1 「더한 패널은 보기 토글로」). **안 지웠다.**
 *  · 「Auction History」 → 목업 이름 「Recent Auctions」. 결과 칩(양호/약함/보통)이 붙었다.
 *
 * ── 기록: 11-23 에 카드를 표로 바꾼 까닭 (그 까닭은 지금도 참이다) ──────────
 * ★★★ 그때의 카드는 **회차마다 한 장**이었고 카드 안의 막대가 **제 값을 자로** 썼다 —
 *   실측 2026-11-23 에 23,000 · 7,000 · 18,000 셋이 **같은 길이**로 섰다. 카드는 원리상
 *   옆 카드의 최댓값을 모른다.
 *   ⇒ **지금의 카드 달력에는 막대가 없다.** 카드는 날짜 칸에 놓인 **이름 + 크기 + 방향**
 *     세 글자뿐이고, 길이로 크기를 말하지 않으므로 그 결함이 **원리상 안 생긴다**.
 *     크기를 견주는 일은 「Recent Auctions」 표와 「Net KTB Issuance」 그림이 한다.
 *
 * ── 색 ───────────────────────────────────────────────────────────────────────
 * 축은 **원화 채권 롱에 좋은가**다(`AUCTION_GOOD`): 응찰이 세면 초록 · 테일이 양수면
 * 빨강 · 공급이 늘면 빨강.
 * ⚠ **부분낙찰률과 낙찰금리에는 색이 없다** — 수준이고 방향이 없다.
 * ⚠ **「공고 전」 카드의 크기에는 수가 없다**(`-`) — 원천에 없는 수를 직전 회차로 세우지
 *   않는다. 11-23 판은 그것을 점선 막대로 그렸고, 카드 달력에서는 **빈칸이 그 말을 한다**.
 */

/** 물이 들기 전 줄 수 — **바닥 창에서도 안 넘치는 수**. 재고 나서 늘어난다. */
const SSR = {mtd: 6, ytd: 6, hist: 6}

/*  왼쪽 열의 폭 — **승인 목업의 수**(`grid-template-columns: 1051px 808px`).
 *
 *  ★★★ **2026-12-01 에 548 → 1051 로 고쳤다.** 548 은 「연중 공급」 표 하나를 담던 수이고
 *    (그 표는 이제 오른쪽 판의 보기 토글 안에 산다), 그대로 두면 오른쪽 열이 **1316px**
 *    이 되어 목업의 808 과 거꾸로였다(실측: 그림 자리가 1290px 로 섰다). 왼쪽이 이제
 *    **카드 달력**(64 + 날 다섯)과 **여덟 열 표**를 담으므로 넓은 쪽이 맞다.
 *  ⚠ 이 수는 **1920 의 수**다(`OWNER_RULES` §0 「목업이 안 그린 창의 수를 목업의 수로
 *    쓰지 않는다」). 1440 에서는 오른쪽이 381px 로 좁아지지만 1440 은 **참고 창**이다.
 *
 *  ── 기록: 11-30 에 두 가지 폭을 하나로 합친 까닭 (그 교훈은 남는다) ──────────
 *    ① 열이 `proportional` 이면 표가 **늘 상자를 꽉 채운다** — 폭을 어떻게 바꿔도 여유가
 *       안 난다. 열을 **전부 `pixel`** 로 바꾼 것이 진짜 고침이었다.
 *    ② 머리글 「Issuance - Redemption - Buyback」 하나가 **252px** 를 먹었다.
 *  ★★★ **인라인 폭만 적으면 안 먹는다** — 플렉스 자식이라 오른쪽 요구폭에 밀려 줄어든다
 *    (`docs/SHARED_QUEUE.md` #21 이 Rates 에서 밟은 그 덫). `FIT.noShrink` 를 같이 건다.
 */
const LEFT_W = 1051

export type MtdRow = {
  id: string
  label: string
  thisEok: number | null
  deltaEok: number | null
  /** 합계 줄이면 참. **굵게** 서고 자리가 모자라도 안 잘린다. */
  isTotal?: boolean
}
export type YtdRow = {
  id: string
  tenor: string
  amount: number | null
  sharePct: number | null
  times: number
  /** 올해 **상환**(억원). 덤프가 없으면 `null` — 0 이 아니다. */
  redeemEok: number | null
  /** 올해 **매입**(바이백 + 교환매입). 테너에 100% 매겨진다. */
  buybackEok: number | null
  /**
   * 발행 − 상환 − 매입. 발행에 **교환발행이 들어 있다** ⇒ **테너 줄을 다 더하면 합계 줄**
   * 이다 [OWNER 2026-11-24 후속]. 총잔액 변화와의 차이는 **미결제 하나**이고 ⓘ 가 적는다.
   */
  netEok: number | null
  /** 합계 줄인가. 합계만 매입을 빼서 **진짜 순발행**을 적는다. */
  isTotal?: boolean
}
export type HistRow = {
  id: string
  date: string
  kind: string
  tenor: string
  offerEok: number | null
  awardEok: number | null
  coverX: number | null
  coverDelta: number | null
  tailBp: number | null
  stopYield: number | null
  /** 날 종목코드 — 칸이 아니라 **줄 상세**에 선다. */
  code: string
  partialPct: number | null
}

/** 운영 달력 판의 **바닥 키** — 요일 머리 + 주 둘 × (날짜 줄 + 한 줄) + 판 테.
 *  카드가 하나도 없는 주에 판이 제목만 남으면 「고장」으로 읽힌다. */
const OPS_MIN = 170

export function MoefPanels({
  cards,
  mtd,
  ytd,
  hist,
  kinds,
  unit,
  ytdInfo,
  issue,
  outstandingEok,
  outstandingAsof,
  net,
  netSource,
  sources,
  govDeposit,
}: {
  /** 카드 달력의 두 주 — 셈은 서버가 끝낸다(`page.tsx` + `_weeks.ts`). */
  cards: CalWeek[]
  mtd: MtdRow[]
  ytd: YtdRow[]
  hist: HistRow[]
  kinds: string[]
  unit: string
  /** 연중 공급 ⓘ — 상환의 원천과 **바이백이 안 빠졌다는 수**가 여기 산다. */
  ytdInfo: string
  /**
   * 표준코드 → **종목 제원**(`cal_mof.issueInfo`). 원천이 **최근 24종목**뿐이라 없는
   * 종목이 흔하다 — 창은 그 칸을 `n/a` 로 세운다. 「0 이다」가 아니라 「원천이 거기까지
   * 안 준다」이다. 표의 열로 펴지 않는 까닭은 `docs/TAB_WIRING.md` 기재부 (d).
   */
  issue: Record<string, MofIssue>
  /** 표준코드 → **상장잔액**(억원 · `cal_mof.outstanding` 293종목). */
  outstandingEok: Record<string, number>
  /** 그 블록의 **제 기준일** — 입찰 날짜와 다르므로 창이 따로 적는다. */
  outstandingAsof: string | null
  /** 월간 순발행 — 온전한 달만(`_supply.ts`). 덤프가 없으면 빈 배열이다. */
  net: NetMonth[]
  netSource: string
  sources: {ops: string; mtd: string; ytd: string; hist: string}
  /**
   * 정부예금 **월말잔**(조원) — 덤프에 없으면 `null` 이고 판은 **빈 상태**로 선다.
   * 「0」과 「아직 못 잰다」를 섞지 않는다.
   */
  govDeposit: MofGovDeposit | null
}) {
  const [kind, setKind] = useState('전체')
  const [picked, setPicked] = useState<HistRow | null>(null)
  /*  ★ 「N more」가 여는 창은 **한 번에 하나**다 — 판 이름을 담는다. */
  const [open, setOpen] = useState<'ytd' | 'mtd' | 'hist' | null>(null)
  /*  ★★★ **더한 판은 판이 아니라 «보기 토글»이다** [OWNER 2026-12-01 11:10 ·
   *  `OWNER_RULES` §7.1 「더한 패널 — 패널이 아니라 보기 토글로 접는다」].
   *  목업의 기재부는 판이 **넷**이고 그 안에 「연중 공급」·「월중 발행」 자리가 없다.
   *  둘 다 같은 물음(「국고채가 얼마나 나오나」)의 **다른 축**이라 「Net KTB Issuance」
   *  안의 보기 셋으로 접었다 — 지우지 않았다.
   *    · `월간` — 목업의 그림(발행 + 상환 거울 막대 + 순발행 표식)
   *    · `연중 테너별` — 있던 「Annual Supply」 표
   *    · `월중 만기별` — 있던 「Monthly Issuance」 표 */
  const [view, setView] = useState<'월간' | '연중 테너별' | '월중 만기별'>('월간')
  const rows = kind === '전체' ? hist : hist.filter((r) => r.kind === kind)
  //   ★ 표는 **잰 몸통 높이**만큼만 세운다 — 구르는 판은 하나도 없다.
  const mtdFit = useFitRows('cal.moef.net', TABLE_ROW, SSR.mtd)
  const ytdFit = useFitRows('cal.moef.net', TABLE_ROW, SSR.ytd)
  const histFit = useFitRows('cal.moef.auctions', TABLE_ROW, SSR.hist)
  const boardH = useUsableHeight()
  /*  ★★★ **줄 높이를 «잰 키»에서 유도한다** [OWNER 2026-11-24 「derived from the measured
   *  container height, not from a constant tuned for 1080」]. 목업의 두 줄은 430 : 353
   *  이고 그 둘은 **1920×911 의 수**다(`OWNER_RULES` §0) ⇒ 비만 쓰고 키는 창에서 온다.
   *  실측: 911 에서 위 414 · 아래 332 · 1080 에서 위 507 · 아래 408. */
  const ratioH = Math.round((boardH - 8) * (430 / (430 + 353)))
  /*  ★★★ **되찾은 자리는 아래 판으로 간다** [OWNER 2026-12-02]. 목업의 비는 **천장**
   *  이고 내용이 그보다 적으면 그만큼만 쓴다 — 달력 칸이 제 내용만큼 높아진 뒤로는
   *  위를 비(430:353)로 박으면 **위가 비고 아래가 모자란다**. 바라는 키는
   *  `cal/_WeekCal.tsx::weekCalNeed` 한 자리에서 온다(판 테 `PANEL_CHROME` 을 더한다).
   *  ⚠ 바닥을 둔다 — 카드가 하나도 없는 주에 판이 제목만 남으면 「고장」으로 읽힌다. */
  const topH = Math.min(ratioH, Math.max(OPS_MIN, PANEL_CHROME + weekCalNeed(cards)))

  /*  ★★★ **합계 줄은 절대 안 잘린다** [OWNER 2026-11-24 후속]. 자리가 모자라면
      **테너 줄을 자르고** 합계를 맨 뒤에 붙인다 — 합계가 잘리면 그 표의 유일한 결론이
      사라지고, 남은 테너 줄만 보고 더하면 틀린 수가 나온다. */
  const ytdTotal = ytd.find((r) => r.isTotal) ?? null
  const ytdPlain = ytd.filter((r) => !r.isTotal)
  const ytdKeep = Math.max(1, ytdTotal == null ? ytdFit : ytdFit - 1)
  const ytdShown =
    ytdTotal == null
      ? ytdPlain.slice(0, ytdKeep)
      : [...ytdPlain.slice(0, ytdKeep), ytdTotal]

  /*  월중 발행도 **같은 규칙**이다 — 합계가 먼저 서고 만기 줄이 잘린다. */
  const mtdTotal = mtd.find((r) => r.isTotal) ?? null
  const mtdPlainRows = mtd.filter((r) => !r.isTotal)
  const mtdKeep = Math.max(1, mtdTotal == null ? mtdFit : mtdFit - 1)
  const mtdShown =
    mtdTotal == null
      ? mtdPlainRows.slice(0, mtdKeep)
      : [...mtdPlainRows.slice(0, mtdKeep), mtdTotal]

  return (
    <VStack gap={2} height="100%">
      <StackItem size="fill">
        <HStack gap={2} height="100%" vAlign="stretch">
          {/*  왼쪽 열 — 운영 달력(위) · 최근 입찰(아래, **흡수자**). 목업 1051px. */}
          <StackItem>
            {/*  ★★★ `FIT.noShrink` — 인라인 폭만 적으면 **플렉스가 줄인다**(위 상수의 ★★★). */}
            <VStack width={LEFT_W} height="100%" gap={2} xstyle={FIT.noShrink}>
              <StackItem>
                <VStack height={topH}>
                  <Panel
                    id="cal.moef.ops"
                    title="MOEF Operations"
                    source={sources.ops}
                    info="이번 주의 국고채 운영이다. 줄은 시각 - 표식 - 이름 - 값이고 세 탭이 같은 달력 부품을 쓴다. 표식은 유동성 방향이다 - 흡수는 입찰과 재정증권, 공급은 만기 상환과 바이백, 중립은 교환이다. 뜻은 그 용어가 지고 색은 금액 칸의 바탕에만 들어간다 - 공급이 초록이고 흡수가 빨강이며 중립은 색이 없다. 흐린 줄은 이미 치러진 회차다. 금액이 원천에 없는 회차는 n/a 로 표시된다 - 0 이 아니라 공고 전이라는 뜻이다. 오늘 칸은 바탕과 날짜 글자로 강조한다. 칸에 다 안 들어가면 큰 회차부터 세우고 나머지는 플러스 n 으로 세며 툴팁이 그 이름과 금액을 적는다 - 구르지 않는다. 조원이고 억원을 10,000 으로 나눈 수다. 원천 ktb_schedule.csv - ktb_auction.csv - ktb_swap.csv - cal_mof.json forward - cal_supply.json realized."
                    fill
                  >
                    <WeekCal weeks={cards} panelId="cal.moef.ops" />
                  </Panel>
                </VStack>
              </StackItem>
              <StackItem size="fill">
                <Panel
                  id="cal.moef.auctions"
                  title="Recent Auctions"
                  source={sources.hist}
                  info="경쟁입찰과 교환 - 매입 - 재정증권을 한 표에 담고 구분으로 거른다. vs mkt bp 는 낙찰금리 빼기 입찰 전일 민평이고 양수면 시장보다 높게 낙찰됐다는 뜻으로 수요가 약한 쪽이다. 결과 칩은 응찰배수를 같은 테너 직전 여섯 회차 평균과 견준 것이다 - 양호는 평균보다 세고 약함은 약하며 보통은 그 사이다. 칩에 용어가 있어 색만으로 뜻을 지지 않는다. 줄을 누르면 종목 제원과 상장잔액 창이 뜬다. 원천 ktb_auction.csv - ktb_swap.csv."
                  actions={
                    <HStack gap={2} vAlign="center">
                      <SegmentedControl size="sm" label="구분 거르개" value={kind} onChange={setKind}>
                        {['전체', ...kinds].map((k) => (
                          <SegmentedControlItem key={k} value={k} label={k} />
                        ))}
                      </SegmentedControl>
                      <MoreButton
                        shown={Math.min(histFit, rows.length)}
                        total={rows.length}
                        what="Recent Auctions"
                        onOpen={() => setOpen('hist')}
                      />
                    </HStack>
                  }
                  fill
                >
                  <HistTable rows={rows.slice(0, histFit)} onPick={setPicked} />
                </Panel>
              </StackItem>
            </VStack>
          </StackItem>

          {/*  오른쪽 열 — 정부예금(위) · 순발행(아래). 목업 808px. */}
          <StackItem size="fill">
            <VStack height="100%" gap={2}>
              <StackItem>
                <VStack height={topH}>
                  <Panel
                    id="cal.moef.tga"
                    title="Government Deposits at BOK - TGA analog"
                    source={
                      govDeposit == null
                        ? '조원, 월말잔 - 늘면 유동성 흡수'
                        : `조원, 월말잔 ${govDeposit.yms.length}개월 · 기준 ${govDeposit.asof} - 늘면 유동성 흡수`
                    }
                    /*  ★★★ **2026-12-02 에 이어졌다** — 이 자리는 더 이상 「틀만」이 아니다.
                     *
                     *  까닭 글의 역사(글이 코드보다 낡으면 다음 사람이 글을 믿고 되돌린다):
                     *   · 앞 판은 「창고엔 있고」라 적었고 그것이 `store_clean/ecos.parquet`
                     *     를 가리키는 것으로 읽혔다. **그 파일엔 없다** — 그 parquet 의
                     *     `STAT_CODE` 는 여섯(`901Y009`·`301Y013`·`817Y002`·`802Y001`·
                     *     `191Y001`·`102Y001`)이고 `103Y002` 가 그 안에 없다(실측).
                     *   · 있는 자리는 **MySQL `ecos.series`** 다 — `stat_code='103Y002'`
                     *     7,428행 · `item_code1='BCAA213'`「중앙정부예금」 **201행** ·
                     *     `cycle='M'` · 십억원 · `time` 201001~202609 · 최신 3,123.2십억원.
                     *   · ⇒ 잇는 길은 **MySQL → 덤프 → `public/data`** 하나이고,
                     *     `apps/web/scripts/dump_cal_mof.py::gov_deposit` 이 그 길이다
                     *     (`govDeposit` 블록 · 2026-12-02 · 레인 F 배치).
                     *  ⛔⛔ **월간을 주간으로 보간하지 않는다.** 승인 목업은 「weekly」 선을
                     *    그렸지만 원천은 **월말잔 하나**다 — 없는 점을 지어내면 「그 주에
                     *    그만큼이었다」로 읽힌다. 남은 차이이고 **말풍선이 그 사실을 적는다**.
                     *  ⛔ 블록이 없으면(묶은 덤프) **빈 상태**로 선다 — 0 을 그리지 않는다.
                     *    「0」과 「아직 못 잰다」를 섞지 않는다.
                     *  ⛔ 대신할 계열을 넣지도, 판을 조용히 지우지도 않는다. */
                    info={
                      govDeposit == null
                        ? '정부가 한국은행에 둔 예금이다. 미국 재무부 일반계정(TGA)과 같은 자리이고, 늘면 시중 유동성이 그만큼 빠진다. 지금은 못 그린다 - 이 체크아웃의 cal_mof.json 에 govDeposit 블록이 아직 없다. 덤프를 한 번 실행하면 표시된다 - python scripts/dump_cal_mof.py --write. 대신할 다른 계열을 넣지 않았다 - 이름이 같지 않은 수를 이 이름 밑에 세우면 거짓이 된다.'
                        : `정부가 한국은행에 둔 예금이다. 미국 재무부 일반계정(TGA)과 같은 자리이고, 늘면 시중 유동성이 그만큼 빠진다. 원천은 ${govDeposit.table} 이고 박자는 월간 말잔이다 - 원천 단위 십억원을 조원으로 바꿔 적는다. 설계안은 주간 선을 그렸지만 원천에 월말 점 하나뿐이라 주간으로 펴지 않았다 - 없는 점을 지어내면 그 주에 그만큼이었다로 읽힌다. 기준 ${govDeposit.asof} - 점 ${govDeposit.yms.length}개.`
                    }
                    fill
                  >
                    {govDeposit == null ? (
                      <Absent
                        /*  ★ `kind` 가 제목을 정한다(`src/ui/shell/Absent.tsx::TITLE`) —
                            `'soon'` 은 **「곧」** 한 글자라 「데이터 준비 중」 위에 **뜬
                            낱말**처럼 섰다(2026-12-01 검토 19번). `'no-data'` 는 「자료 없음」
                            이라 두 줄이 한 문장으로 읽힌다: 「자료 없음 / 데이터 준비 중」.
                            ⚠ 그 부품은 이 일꾼의 파일이 아니라 **제목을 못 고친다** — 고를
                              수 있는 것 중에서 가장 참된 것을 골랐다. */
                        kind="no-data"
                        what="데이터 준비 중"
                        detail="ECOS 103Y002 BCAA213 중앙정부예금 - 이 체크아웃의 cal_mof.json 에 govDeposit 블록이 아직 없다. python scripts/dump_cal_mof.py --write 로 표시된다"
                        source="ECOS 103Y002"
                      />
                    ) : (
                      /*  ★★★ **월말 점만 그린다 — 주간으로 보간하지 않는다.** 원천이
                       *  월말잔 하나이고(ECOS 103Y002/BCAA213 · `cycle='M'`), 없는 점을
                       *  지어내면 「그 주에 그만큼이었다」로 읽힌다. 승인 목업의 「weekly」
                       *  선과 다른 것은 **원천이 그렇기 때문**이고 말풍선이 그 사실을 적는다.
                       *  ⚠ 꼬리표는 `YYYY-MM` 이다 — `SeriesChart` 의 날짜축이 날을
                       *    요구하므로 **달의 첫날**로 적는다(값은 그 달 **말잔**이고
                       *    말풍선이 그것을 적는다). 날짜를 달 안의 아무 날로 옮겨도 선의
                       *    모양은 같고, 축 글자만 그 달을 가리킨다. */
                      <SeriesChart
                        dates={govDeposit.yms.map((m) => `${m}-01`)}
                        series={[{
                          id: 'govDeposit',
                          label: '중앙정부예금 (월말잔)',
                          values: govDeposit.jo,
                        }]}
                        digits={2}
                        height="fill"
                        label={`중앙정부예금 월말잔 ${govDeposit.yms[0]} ~ ${govDeposit.asof} · 조원`}
                      />
                    )}
                  </Panel>
                </VStack>
              </StackItem>
              <StackItem size="fill">
                <Panel
                  id="cal.moef.net"
                  title="Net KTB Issuance"
                  source={view === '월간' ? netSource : view === '연중 테너별' ? sources.ytd : sources.mtd}
                  info={
                    view === '연중 테너별'
                      ? ytdInfo
                      : view === '월중 만기별'
                        ? '경쟁입찰만 센다 - 발행이고 순공급이 아니다. 상환(만기일의 종목별 상장잔액)이 이 판의 원천에 없다. 비경쟁은 테너를 못 매 제외했다. 막대의 자는 그 열의 최대 차이고, 덜 발행하면 초록이다. 원천 ktb_auction.csv 경쟁입찰.'
                        : '달마다 발행을 영선 위로, 상환과 바이백을 아래로 그리고 검은 표식이 순발행이다 - 표식이 영선의 어느 쪽인가가 그 달의 답이다. 발행이 빨강인 이유는 공급이 늘면 금리에 불리하기 때문이고 상환이 초록인 이유는 그 반대다. 조원이고 원천 단위 억원을 10,000 으로 나눈 수다. 온전한 달만 그린다 - 덤프가 달의 두 끝을 덮지 않는 달은 발행이 적었던 것처럼 보이므로 뺀다. 앞날 달은 발행이 원천에 0 으로 와서 안 그린다. 보기를 바꾸면 같은 물음의 다른 축(연중 테너별, 월중 만기별)이 표시된다. 원천 cal_supply.json realized 국고.'
                  }
                  status={view === '월간' && net.length === 0 ? 'empty' : undefined}
                  actions={
                    <HStack gap={2} vAlign="center">
                      {/*  보기 토글 — 목업에 없던 판 둘을 여기 접었다(위 ★★★). */}
                      <SegmentedControl size="sm" label="보기" value={view} onChange={(v) => setView(v as typeof view)}>
                        {['월간', '연중 테너별', '월중 만기별'].map((v) => (
                          <SegmentedControlItem key={v} value={v} label={v} />
                        ))}
                      </SegmentedControl>
                      {view === '연중 테너별' ? (
                        <MoreButton
                          shown={ytdShown.length}
                          total={ytd.length}
                          what="연중 테너별"
                          onOpen={() => setOpen('ytd')}
                        />
                      ) : null}
                      {view === '월중 만기별' ? (
                        <MoreButton
                          shown={mtdShown.length}
                          total={mtd.length}
                          what="월중 만기별"
                          onOpen={() => setOpen('mtd')}
                        />
                      ) : null}
                    </HStack>
                  }
                  fill
                >
                  {view === '월간' ? (
                    net.length === 0 ? (
                      <Absent
                        kind="no-data"
                        what="월간 순발행"
                        detail="cal_supply.json 을 못 받았다"
                        source="python scripts/dump_cal_supply.py --write"
                      />
                    ) : (
                      <NetBars months={net} />
                    )
                  ) : view === '연중 테너별' ? (
                    <YtdTable rows={ytdShown} unit={unit} />
                  ) : (
                    <MtdTable rows={mtdShown} />
                  )}
                </Panel>
              </StackItem>
            </VStack>
          </StackItem>
        </HStack>
      </StackItem>
      {open === 'ytd' ? (
        <FullSheet
          title="연중 테너별"
          subtitle={`${unit} - 전체 ${ytd.length}줄`}
          onClose={() => setOpen(null)}
        >
          <YtdTable rows={ytd} unit={unit} />
        </FullSheet>
      ) : null}
      {open === 'mtd' ? (
        <FullSheet
          title="월중 만기별"
          subtitle={`전체 ${mtd.length}줄`}
          onClose={() => setOpen(null)}
        >
          <MtdTable rows={mtd} />
        </FullSheet>
      ) : null}
      {open === 'hist' ? (
        <FullSheet
          title="Recent Auctions"
          subtitle={`${kind} - 전체 ${rows.length}줄`}
          onClose={() => setOpen(null)}
        >
          <HistTable rows={rows} onPick={setPicked} />
        </FullSheet>
      ) : null}
      {picked ? (
        <Sheet
          title={`${picked.kind} ${picked.tenor}`}
          subtitle={picked.date}
          rows={sheetRows(picked, issue[picked.code] ?? null, outstandingEok[picked.code] ?? null, outstandingAsof)}
          onClose={() => setPicked(null)}
        />
      ) : null}
    </VStack>
  )
}

type Row = Record<string, unknown> & {id: string}

/**
 * **종목 창**의 줄 — 입찰 결과 + 제원 + 상장잔액 [OWNER 2026-11-04 「누르면 창 하나가
 * 위에 떠서」].
 *
 * ★ 제원과 잔액은 표의 **열이 아니라 창**이다 — 제원은 종목의 신원이라 열로 펴면 입찰
 *   표가 못 읽히게 넓어지고, 잔액은 원천이 `{코드, 수}` 둘뿐이라 **종목명이 없다**
 *   (293종목 중 이름이 있는 것은 24+24). 누른 줄에서 이름이 오는 자리가 유일하게 읽힌다.
 * ★★★ **잔액의 기준일을 같이 적는다** — 입찰 날짜가 아니다. 두 블록의 날짜가 다르고,
 *   한 날짜로 묶으면 나머지가 거짓이 된다(`CLAUDE.md` 「덤프는 같은 날이 아니다」).
 * ⚠ 같은 코드의 상장잔액이 **두 원천에서 다를 수 있다**(실측 `KR103504GG93` 3,320억 차:
 *   `국채_입찰.상장잔액` ↔ `국고통_상장잔액`). 세우는 것은 **뒤엣것 하나**이고 어느
 *   쪽인지 줄 이름이 말한다 — 둘을 같은 창에 나란히 안 세운다.
 */
function sheetRows(
  r: HistRow,
  info: MofIssue | null,
  balEok: number | null,
  balAsof: string | null,
): {k: string; v: string | null}[] {
  return [
    {k: '종목코드', v: r.code},
    {k: '종목명', v: info?.name ?? null},
    {k: '입찰 억원', v: cellText(r.offerEok)},
    {k: '낙찰 억원', v: cellText(r.awardEok)},
    {k: '응찰배수', v: cellText(r.coverX, 2)},
    {k: '부분낙찰 %', v: cellText(r.partialPct, 1, false, '%')},
    {k: '표면이율 %', v: cellText(info?.coupon ?? null, 3, false, '%')},
    {k: '이자지급기간', v: info?.period ?? null},
    {k: '선매출일', v: info?.preSale ?? null},
    {k: '발행일', v: info?.issued ?? null},
    {k: '만기일', v: info?.maturity ?? null},
    {
      k: `상장잔액 억원${balAsof == null ? '' : ` (${balAsof})`}`,
      v: cellText(balEok),
    },
  ]
}

/* 월중 발행 — 이 달과 **직전 6개월 달평균의 차**. 발행이 없으면 `n/a` 둘이다. */
function MtdTable({rows}: {rows: readonly MtdRow[]}) {
  const scale = barScale(rows.map((r) => r.deltaEok))
  const columns: TableColumn<Row>[] = [
    {
      /*  ★ `proportional` 이 아니다 — 위 `YtdTable` 과 같은 까닭이다(늘어나는 열이 있으면
          표가 상자를 채워 여유가 0 이 된다). 정의역 최대는 「장기 20~30년」. */
      key: 'label',
      header: '만기',
      width: pixel(136),
      renderCell: (r) => (
        <Text textWrap="nowrap" weight={r.isTotal ? 'bold' : undefined}>
          {String(r.label)}
        </Text>
      ),
    },
    {
      key: 'thisEok',
      header: '이 달 억원',
      width: pixel(96),
      align: 'end',
      renderCell: (r) => (
        <Text
          hasTabularNumbers
          textWrap="nowrap"
          color={r.thisEok == null ? 'secondary' : undefined}
        >
          {cellText(r.thisEok as number | null)}
        </Text>
      ),
    },
    {
      key: 'deltaEok',
      //   ⚠ 머리를 「6개월 평균 대비」로 두니 92 칸에서 **13px 가려졌다**(실측).
      //      전문은 ⓘ 와 출처 줄에 있고, 머리는 짧은 쪽이다(자르는 것이 아니다).
      header: '6개월 대비',
      width: pixel(104),
      align: 'end',
      renderCell: (r) => (
        <ToneNum
          value={r.deltaEok as number | null}
          good={AUCTION_GOOD.supply}
          text={cellText(r.deltaEok as number | null, 0, true)}
        />
      ),
    },
    {
      /*  ★ 막대가 남는 폭을 먹는다 — 막대는 그림이라 늘어나는 것이 제 성질이고, 표를
          **늘리지 않으면서** 카드의 빈자리를 줄이는 유일한 열이다. */
      key: 'bar',
      header: '',
      width: pixel(168),
      renderCell: (r) => (
        <Tooltip
          content={`6개월 평균 대비 ${cellText(r.deltaEok as number | null, 0, true)} - 열 최대 ${cellText(scale)}`}
        >
          <DivergingBar
            value={r.deltaEok as number | null}
            max={scale ?? 0}
            good={AUCTION_GOOD.supply}
            width={144}
            label={`${String(r.label)} 6개월 평균 대비`}
            isDecorative
          />
        </Tooltip>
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

/* 연중 공급 — 테너별 금액과 비중. 막대의 자는 **최대 비중**이다. */
function YtdTable({rows, unit}: {rows: readonly YtdRow[]; unit: string}) {
  const scale = barScale(rows.map((r) => r.sharePct))
  const columns: TableColumn<Row>[] = [
    {
      key: 'tenor',
      /*  ★ `proportional` 이 아니다 — 늘어나는 열이 하나라도 있으면 표가 상자를 꽉 채워
          **여유가 원리상 0** 이 된다(실측 578/578). 정의역이 「물가연동」까지라 72 다. */
      header: '테너',
      width: pixel(72),
      renderCell: (r) => (
        <Text textWrap="nowrap" weight={r.isTotal ? 'bold' : undefined}>
          {String(r.tenor)}
        </Text>
      ),
    },
    {
      /*  ★ 머리가 「억원」이었다 — **단위가 자료 이름 자리에** 서 있었다. 열이 무엇인지와
          그 단위를 같이 적는다(「단위는 열 머리에」). 폭은 정의역 최대 `2,107,060`. */
      key: 'amount',
      header: `발행 ${unit}`,
      width: pixel(88),
      align: 'end',
      renderCell: (r) => (
        <Text
          hasTabularNumbers
          textWrap="nowrap"
          color={r.amount == null ? 'secondary' : undefined}
        >
          {cellText(r.amount as number | null)}
        </Text>
      ),
    },
    {
      key: 'redeem',
      header: '상환',
      width: pixel(80),
      align: 'end',
      /*  ⚠ 색 없음 — 수준이다. 부호도 안 붙인다(빠지는 양이라는 것은 열 이름이 말한다). */
      renderCell: (r) => (
        <Text
          hasTabularNumbers
          textWrap="nowrap"
          color={r.redeemEok == null ? 'secondary' : undefined}
        >
          {cellText(r.redeemEok as number | null)}
        </Text>
      ),
    },
    {
      key: 'buyback',
      header: '매입',
      width: pixel(76),
      align: 'end',
      /*  ⚠ 색 없음 — 수준이다. 방향은 「순」 열이 말한다. */
      renderCell: (r) => (
        <Text
          hasTabularNumbers
          textWrap="nowrap"
          color={r.buybackEok == null ? 'secondary' : undefined}
        >
          {cellText(r.buybackEok as number | null)}
        </Text>
      ),
    },
    {
      key: 'net',
      /*  ★★★ 머리가 「Issuance - Redemption - Buyback」이었다 — **한글 탭의 영문 머리글**
          이고 혼자 252px 를 먹어 이 표의 여유를 0 으로 만든 원인의 절반이다. 산수는
          ⓘ 와 출처 줄이 적는다(`ytdInfo`). 폭은 정의역 최대 `+1,005,348`. */
      header: '순발행',
      width: pixel(92),
      align: 'end',
      /*  ★ 공급이 **늘면** 원화 채권 롱에 나쁘다(`AUCTION_GOOD.supply`). */
      renderCell: (r) => (
        <ToneNum
          value={r.netEok as number | null}
          good={AUCTION_GOOD.supply}
          text={cellText(r.netEok as number | null, 0, true)}
        />
      ),
    },
    {
      key: 'share',
      header: '비중 %',
      width: pixel(60),
      align: 'end',
      renderCell: (r) => (
        <Text
          hasTabularNumbers
          textWrap="nowrap"
          color={r.sharePct == null ? 'secondary' : undefined}
        >
          {cellText(r.sharePct as number | null, 1)}
        </Text>
      ),
    },
    {
      key: 'bar',
      header: '',
      width: pixel(64),
      renderCell: (r) => (
        <Tooltip
          content={`${String(r.tenor)} ${cellText(r.sharePct as number | null, 1, false, '%')} - 회차 ${String(r.times)} - 최대 비중 ${cellText(scale, 1, false, '%')}`}
        >
          <LevelBar
            value={r.sharePct as number | null}
            scale={scale}
            width={36}
            label={`${String(r.tenor)} 비중`}
            isDecorative
          />
        </Tooltip>
      ),
    },
  ]
  /*  ★ 실측 표 폭 **532**(열 합 504 + 칸 여백) · 카드 안쪽 546 ⇒ **여유 14px**.
      ★ `FIT.table`(fit-content)이 없으면 Astryx `Table` 이 상자를 채워 여유가 0 이 된다. */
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

/* 입찰 이력 — **모든 칸이 한 줄**이고 띠 옆에 수가 선다.
 *
 * ★★★ **접히는 칸이 줄 키를 정한다.** 2026-11-23 의 앞 판은 `입찰일` 이 「2026-11-」/「23」
 *   두 줄로 접혀 줄이 **50px** 였다(실측). 폭을 열 글자에 맞추고 `textWrap="nowrap"` 을
 *   주면 한 줄이고 **34px** 다.
 * ★ 띠의 자는 **열마다 하나**다(`barScale`) — 줄마다 다시 재면 길이를 못 견주고, 두 열이
 *   자를 나눠 쓰면 bp 와 배수를 같은 길이로 읽게 된다.
 * ⚠ 띠 옆에 수가 있으므로 띠는 `isDecorative` 다 — 안 그러면 값 관문이 한 칸에서 두 수를 읽는다.
 */
/* 목업의 **Recent Auctions** 표 — `Date · Issue · Size · Bid/Cover · Yield % · vs mkt
 * bp · Result` [OWNER 2026-12-01 11:10 · `OWNER_RULES` §7.1 「목업의 **표**」].
 *
 * ── 11-23 판에서 걷은 것 ────────────────────────────────────────────────────
 *  · **「6회 대비」 열과 발산 막대 둘** — 목업에 없다. 그 열이 말하던 것(「이 회차가
 *    또래보다 셌나」)은 **결과 칩**이 같은 자리에서 낱말로 말한다 ⇒ 둘을 같이 두면
 *    같은 수가 한 표에 두 번 선다(MECE · `OWNER_RULES` §1). 수는 **말풍선**에 남는다.
 *  · 좁은 창에서 그 막대 두 열을 접던 **폭 가드도 같이 없어졌다** — 접을 열이 없으면
 *    가드가 지킬 것이 없다. 프롭·상수·폭 재는 자를 셋 다 걷었다.
 *
 * ★★★ **결과 칩은 색에만 기대지 않는다** [`OWNER_RULES` §1 「색칩 하나로 뜻을 지지
 *   않는다」]. 점 + **낱말**(양호/약함/보통)이고 낱말이 없으면 칩을 안 세운다.
 * ⚠ 못 잰 회차(`coverDelta == null`)는 **보통이 아니다** — `-` 다. 「또래와 같았다」와
 *   「또래를 못 찾았다」를 섞지 않는다(캐논 「0 과 아직 못 잰다를 안 섞는다」).
 */

/**
 * 「또래와 같다」로 볼 **응찰배수 차**의 폭(배).
 *
 * ★ 왜 0 이 아닌가: 부호만 보면 `+0.01배` 가 「양호」가 되어 말이 세진다. 응찰배수는
 *   회차마다 ±0.3배쯤 흔들리므로(실측 `prevCover.delta` 의 폭) 그 안쪽은 **구별이 안
 *   되는 차**다. 0.1 은 그 흔들림의 1/3 쯤이고 **화면 층의 수**다 —
 *   오너가 다른 수를 대면 이 한 줄을 바꾼다.
 */
const COVER_FLAT = 0.1

/** 결과 세 낱말 — 응찰배수가 같은 테너 **직전 여섯 회차 평균**과 얼마나 다른가. */
function coverVerdict(delta: number | null): {word: string; tone: 'good' | 'bad' | 'flat'} | null {
  if (delta == null || !Number.isFinite(delta)) return null
  if (delta > COVER_FLAT) return {word: '양호', tone: 'good'}
  if (delta < -COVER_FLAT) return {word: '약함', tone: 'bad'}
  return {word: '보통', tone: 'flat'}
}

function HistTable({
  rows,
  onPick,
}: {
  rows: readonly HistRow[]
  onPick: (r: HistRow) => void
}) {
  const columns: TableColumn<Row>[] = [
    {
      key: 'date',
      header: '일자',
      //   「2026-11-23」이 101px 다(실측) — 92 에서 잘렸다. 접지도 자르지도 않는다.
      width: pixel(104),
      renderCell: (r) => (
        <Text hasTabularNumbers textWrap="nowrap">
          {String(r.date)}
        </Text>
      ),
    },
    {
      key: 'kind',
      header: '구분',
      width: pixel(60),
      renderCell: (r) => (
        <Text type="supporting" color="secondary" textWrap="nowrap">
          {String(r.kind)}
        </Text>
      ),
    },
    {
      key: 'tenor',
      header: '종목',
      /*  ★★★ **`proportional` 을 `pixel` 로 바꿨다 — 2026-12-01.** 늘어나는 열이 하나라도
          있으면 표가 **상자를 꽉 채워 여유가 원리상 0** 이 된다(명세 §11.4 의 ①).
          카드가 548 → 1051 로 넓어지자 `check_wrap` 이 그것을 잡았다(표 1049 / 상자 1049).
          값은 `5년물`·`3종목` 꼴이라 96px 에 든다 — 늘어날 까닭이 없는 열이었다. */
      width: pixel(96),
      /*  ★ 이름 규칙 **하나**: 테너 꼴(`5년물`). 교환·바이백은 테너가 없으니 **종목 수**를
          적고, 날 종목코드는 누르면 뜨는 창으로 보낸다. */
      /*  ★ 단추 여백이 **0** 이다 — 0.5 일 때 줄 키가 30 에서 **34** 로 올라 같은 판에
          줄이 둘 덜 들어갔다(실측 2026-11-24). 누르는 자리는 글자 전체라 안 좁아진다. */
      renderCell: (r) => (
        <ClickableCard
          label={`${String(r.tenor)} 줄 상세`}
          onClick={() => onPick(r as unknown as HistRow)}
          padding={0}
          variant="transparent"
        >
          <Text textWrap="nowrap">{String(r.tenor)}</Text>
        </ClickableCard>
      ),
    },
    {
      key: 'awardEok',
      header: '억원',
      width: pixel(72),
      align: 'end',
      renderCell: (r) => (
        <Text
          hasTabularNumbers
          textWrap="nowrap"
          color={r.awardEok == null ? 'secondary' : undefined}
        >
          {cellText(r.awardEok as number | null)}
        </Text>
      ),
    },
    {
      key: 'coverX',
      header: '응찰배수',
      width: pixel(74),
      align: 'end',
      renderCell: (r) => (
        <Text hasTabularNumbers textWrap="nowrap" color={r.coverX == null ? 'secondary' : undefined}>
          {cellText(r.coverX as number | null, 2)}
        </Text>
      ),
    },
    {
      key: 'stop',
      header: '금리 %',
      width: pixel(76),
      align: 'end',
      /*  ⚠ **색 없음** — 수준이다. */
      renderCell: (r) => (
        <Text
          hasTabularNumbers
          textWrap="nowrap"
          color={r.stopYield == null ? 'secondary' : undefined}
        >
          {cellText(r.stopYield as number | null, 3)}
        </Text>
      ),
    },
    {
      key: 'tail',
      /*  목업의 `vs mkt bp` — 한글 이름표이고 줄임말을 안 쓴다(`docs/LABEL_RULE.md` ·
          [OWNER 2026-11-30] 「No abbreviations」). 낙찰금리 − 입찰 전일 민평이다. */
      header: '민평 대비 bp',
      width: pixel(102),
      align: 'end',
      renderCell: (r) => (
        <ToneNum
          value={r.tailBp as number | null}
          good={AUCTION_GOOD.tail}
          text={cellText(r.tailBp as number | null, 1, true)}
        />
      ),
    },
    {
      key: 'result',
      header: '결과',
      width: pixel(84),
      renderCell: (r) => {
        const v = coverVerdict(r.coverDelta as number | null)
        if (v == null)
          return (
            <Text type="supporting" color="secondary" textWrap="nowrap">
              {NA}
            </Text>
          )
        return (
          <Tooltip
            content={`응찰배수가 같은 테너 직전 여섯 회차 평균과 ${cellText(
              r.coverDelta as number | null,
              2,
              true,
            )}배 다르다 - ${COVER_FLAT}배 안쪽은 보통으로 본다`}
          >
            <HStack gap={1} vAlign="center">
              <ResultDot tone={v.tone} />
              <Text textWrap="nowrap">{v.word}</Text>
            </HStack>
          </Tooltip>
        )
      },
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
      /*  ★★★ 열을 다 `pixel` 로 잡아도 Astryx `Table` 은 **제 그릇을 채운다** ⇒
          `width: fit-content` 를 같이 건다(명세 §11.4 의 ②). 열 합 668 · 카드 안쪽 1049
          ⇒ 여유 381px. `Table` 은 폭 프롭이 없어 `xstyle` 이 공식 통로다(앱 CLAUDE.md). */
      xstyle={FIT.table}
    />
  )
}

/** 결과 칩의 6px 점 — **낱말과 늘 같이** 선다(색 혼자 뜻을 지지 않는다). */
function ResultDot({tone}: {tone: 'good' | 'bad' | 'flat'}) {
  //   astryx-ok(no-astryx-part): 방향색 색점 — Astryx 에 임의 토큰 색의 점 부품이 없다 (GAPS G2b)
  return <div aria-hidden {...stylex.props(dot.base, dot[tone])} />
}

const dot = stylex.create({
  base: {width: 6, height: 6, flexShrink: 0, borderRadius: 'var(--radius-element)'},
  good: {backgroundColor: 'var(--color-text-success)'},
  bad: {backgroundColor: 'var(--color-text-error)'},
  flat: {backgroundColor: 'var(--color-border-emphasized)'},
})
