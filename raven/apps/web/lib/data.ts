import {
  type Cadence,
  type Freshness,
  changeDecimalsOf,
  decimalsOf,
  entry,
  freshness,
  kindOf,
} from '@/lib/registry'

/* 값으로 가는 **단 하나의 입구.**
 *
 * [OWNER 2026-11-05 결정 ①] 「백엔드는 이 단계에 없다. 대신 **데이터 접근 입구 하나**를
 * 지금 둔다 — 화면과 원시형은 **오직 한 함수**를 통해 값을 받는다(계열 id + 기준일 →
 * 값·단위·기준일·상태). 오늘은 기존 프런트 셈을 감싸고, 뒤에는 백엔드를 부른다.
 * 화면도 원시형도 셈 모듈을 **직접 import 하지 않는다** — 린트로 막고 심은 결함으로 증명한다.」
 *
 * ★★★ **왜 입구가 하나여야 하나.** 지금 셈이 `lib/*.ts` 열몇 자리에 흩어져 있고 화면이
 *   그걸 직접 부른다. 백엔드로 옮기는 날 **부르는 자리를 다 찾아야** 하고, 하나를 놓치면
 *   그 화면만 옛 경로로 남는다 — 그리고 수가 같으면 아무것도 그 사실을 말하지 않는다.
 *   입구가 하나면 옮길 자리도 하나다.
 *
 * ★★★ **「어느 원천이 실제로 값을 줬나」를 여기서 기록한다** [OWNER 2026-11-05 ①].
 *   레지스트리의 `sources[0]`(= `primarySource`)은 **선언**이고 사실이 아니다. 주 원천이
 *   비는 날 뒤의 것이 값을 주는데, 소수가 2 로 통일돼 있으면 **수가 똑같아서 눈으로는
 *   아무것도 안 잡힌다**. 그래서 읽는 쪽이 `source` 칸에 **실제로 준 원천**을 적는다.
 *
 * ⚠ 이 파일은 **셈하지 않는다.** 원천을 고르고, 레지스트리의 선언을 붙이고, 상태를 가른다.
 *   값을 만드는 일은 공급자(`SourceReader`)가 하고, 지금 그 공급자는 기존 `lib/*.ts` 를
 *   감싼 얇은 껍데기다.
 */

/** 한 원천에서 한 계열의 값을 읽어 오는 것. 없으면 `null` — **0 과 섞지 않는다**. */
export type SourceReader = (sourceName: string, seriesId: string, asof?: string) => Supplied | null

/** 공급자가 돌려주는 것. `asof` 가 없으면 **그 원천이 그 계열을 모른다**는 뜻이다. */
export type Supplied = { value: number | null; asof: string | null }

export type Reading = {
  id: string
  /** 값. `null` 은 **「없다」**이고 0 이 아니다. */
  value: number | null
  unit: string
  /** 그 계열의 소수 — 레지스트리의 선언(계열별 override 를 반영). */
  decimals: number
  /** 그 계열의 **변화** 소수. */
  changeDecimals: number
  /** 기준일 — **값을 준 원천의 것**이다. */
  asof: string | null
  /**
   * **실제로 값을 준 원천.** 선언(`primarySource`)이 아니다.
   * `null` 이면 어느 원천도 값을 주지 않았다.
   */
  source: string | null
  /** 선언된 주 원천 — `source` 와 다르면 **되돌아갔다**는 뜻이다. */
  primarySource: string
  /** 되돌아갔나. `source !== primarySource`. */
  usedFallback: boolean
  status: Status
  cadence: Cadence
}

/**
 * 셋을 **섞지 않는다** [OWNER A1④].
 * · `ok`      값이 있고 신선하다
 * · `stale`   값이 있는데 묵었다
 * · `missing` 어느 원천도 값을 안 준다 — 화면에 `-`
 * · `pending` 아직 안 셈 — 화면에 `…`
 */
export type Status = 'ok' | 'stale' | 'missing' | 'pending'

/**
 * 계열 하나를 읽는다 — **원천을 선언된 순서로** 묻고 **처음 값을 준 것**을 쓴다.
 *
 * `read` 는 공급자다. 넘기지 않으면 던진다 — 기본 공급자를 숨겨 두면 「아무것도 안 넘겼는데
 * 값이 나온다」가 되고, 그러면 이 입구가 **무엇을 감싸고 있는지**를 아무도 모른다.
 */
export function resolve(
  id: string,
  read: SourceReader,
  opts: { asof?: string; today: string; pending?: boolean },
): Reading {
  const e = entry(id)
  const k = kindOf(id)
  const base = {
    id,
    unit: k.unit as string,
    decimals: decimalsOf(id),
    changeDecimals: changeDecimalsOf(id),
    primarySource: e.primarySource,
    cadence: k.cadence,
  }

  /*  「아직 안 셈」은 **「없다」와 다르다.** 부르는 쪽이 그걸 아는 유일한 자리이므로
      꼭지로 받는다 — 여기서 추측하면 두 상태가 섞이고, 섞이면 화면이 `-` 와 `…` 를
      같은 뜻으로 쓴다. */
  if (opts.pending) {
    return { ...base, value: null, asof: null, source: null, usedFallback: false, status: 'pending' }
  }

  for (const name of e.sources) {
    const got = read(name, id, opts.asof)
    //   `asof` 가 없으면 그 원천은 **이 계열을 모른다** — 다음 원천으로 간다.
    if (!got || got.asof == null) continue
    //   값이 `null` 인데 기준일이 있으면 **그 원천이 「못 잿다」고 말한 것**이다.
    //   그것은 답이므로 뒤로 안 넘긴다 — 넘기면 「없다」가 조용히 다른 원천의 값이 된다.
    const fresh: Freshness = freshness(got.asof, opts.today, k.cadence)
    const status: Status = got.value == null ? 'missing' : fresh === 'stale' ? 'stale' : 'ok'
    return {
      ...base,
      value: got.value,
      asof: got.asof,
      source: name,
      usedFallback: name !== e.primarySource,
      status,
    }
  }

  return { ...base, value: null, asof: null, source: null, usedFallback: false, status: 'missing' }
}

/**
 * 화면 하나의 **기준일 하나** [OWNER A1④] — 읽은 것들 중 **가장 오래된** 것.
 *
 * ★ 화면이 파일 여럿을 읽으면(홈은 다섯) 머리에 한 날짜를 적는 것이 **거짓말**이 될 수
 *   있다. 가장 오래된 것을 적으면 적어도 **그 날짜 이후의 것은 없다**가 참이다.
 *   묵은 줄에는 줄마다 칩을 단다.
 */
export function screenAsof(readings: readonly Reading[]): string | null {
  const days = readings.map((r) => r.asof).filter((x): x is string => !!x)
  return days.length ? days.reduce((a, b) => (a < b ? a : b)) : null
}

/* ── 화면이 덤프를 읽는 **단일 통로** ────────────────────────────────────────────
 *
 * `guards/calc-import.test.ts` 가 「화면·부품은 셈 모듈(`lib/flow` 등)을 직접 import 하지
 * 않는다」를 지키고, 실패 문장이 **「`lib/data.ts` 를 쓰라」**고 말한다. 기존 화면 64개는
 * 유예 목록에 올라 있고 **그 목록은 줄기만 한다** — 새 화면은 여기를 지난다.
 *
 * ★ `lib/` 끼리는 서로 불러도 된다(가드가 `app/`·`components/` 만 훑는다). 그래서 셈은
 *   제 모듈에 그대로 두고 **입구만** 여기로 모은다 — 셈을 이리로 옮기면 이 파일이
 *   두 번째 `lib/flow` 가 된다.
 *
 * ⚠ 여기에 **셈을 적지 않는다.** 이 절은 `export { … } from` 만 쓴다.
 */
export { readFlowIntradayOhlc, FLOW_INTRADAY_HOWTO } from './flow'
/* 아카이브 — 서버에서만 읽는다(`ficcArchive` 는 `server-only`).
   타입·라벨은 `ficcArchiveTypes` 에 따로 있다. 클라이언트 부품은 거기서
   가져온다 — 여기로 가져오면 `node:fs` 가 브라우저 번들로 끌려온다. */
export { readArchive, readMorningView, readLatestMorningView } from './ficcArchive'
export type { MorningView } from './ficcArchiveTypes'
export type { FlowIntradayOhlc, FlowOhlc, FlowOhlcSeries, FlowPath } from './flow'

/*  ★ 2026-11-09 — **창 스크롤을 없애려 화면을 탭으로 쪼갰다**([OWNER] 「창에서 스크롤하는
    거 싫은데 … 상단탭이나 좌측탭에 양을 늘리면 그만임」). `fx/**` 여덟 · `scan/**` 여섯 ·
    `risk/**` 셋으로 늘었고 **새 화면은 셈 모듈을 직접 못 부른다**(ratchet ②: 새 파일의
    허용량은 0) ⇒ 그 입구가 여기다. 셈은 제 모듈에 그대로 있고 이 절은 `from` 만 쓴다.
    ⚠ 이름이 겹치는 것(`GOOD`·`stalest`·`statusOf`·`badge` 는 `lib/macro` 와 `lib/scan` 에
      둘 다 있다)은 **고르지 않고 적는다** — 와일드카드(`export *`)로 열면 어느 모듈의
      것이 나왔는지 부르는 쪽에서 안 보이고, 한쪽이 이름을 바꾸면 조용히 다른 쪽이 선다. */
export {
  commodityHeadlines,
  countCommodity,
  FX_BBG_SOURCE,
  FX_GOOD,
  fxHeadlines,
  GDP_SOURCE,
  rangeText,
  readFxBbg,
  spansZero,
  treemapGdpTotal,
  trillionUsd,
  windowGap,
} from './fx'
export type { BbgRow, CmdtyGroup, FxBbg, PairRow, ReerRow, RepeatWatch } from './fx'
export {
  badge,
  eokWon,
  GOOD,
  joWon,
  MACRO_FX_SOURCE,
  pickSources,
  readMacroFx,
  sparkPath,
  stalest,
  statusOf,
} from './macro'
export type { MacroFx, Point } from './macro'
export {
  groupState,
  knobLine,
  legState,
  PAPER_STATE_LABEL,
  toManwon,
} from './risk'
export type { Funding, Paper, PaperGroup, PaperLeg, PaperRisk, PaperState } from './risk'
export { UpstreamDown, v2 } from './api'

/*  ★ 2026-11-10 — **매크로 모멘텀 슬리브**가 붙었다([OWNER] 「모멘텀부터 시뮬레이션까지
    쭉 가자」). 그 화면은 노브가 0 개라 라이브가 아니라 **덤프**를 읽는다
    (`scripts/dump_momentum_sleeve.py` 머리말에 그 판단의 근거가 있다).
    ⚠ 입구를 여기 두는 까닭: `app/(shell)/scan/_data.ts` 가 `@/lib/momentum` 을 직접
      부르면 그 파일의 셈 import 가 2 → 3 으로 **늘어** ratchet ① 이 빨개진다. 원장이
      적어 둔 답이 그것이다 — 「값은 `lib/data.ts` 를 통해 받는다」. */
export { MOMENTUM_SLEEVE_FILE, MOMENTUM_SLEEVE_HOWTO, readMomentumSleeve, sleeveAgeDays } from './momentum'
export type {
  MomentumSleeve,
  SleeveBlendDay,
  SleeveCell,
  SleeveLeg,
  SleevePerfRow,
  SleeveSignalRow,
  SleeveTheme,
} from './momentum'

/*  ★ 2026-11-10 — **MR 계획면**([OWNER] 「모멘텀부터 시뮬레이션까지 쭉」의 둘째).
    `/api/mr/plan` 은 노브를 사실상 안 받아 덤프로 뜬다(조건이 서버에 박혀 응답에 실린다).
    ⚠ 셈은 저쪽 `_mr_leg → mrbacktest.simulate` 가 한다 — **두 번째 판본 금지.** */
export { asofText, MR_PLAN_FILE, MR_PLAN_HOWTO, readMrPlan } from './mrplan'
export type {
  MrCarryRoll,
  MrLeg,
  MrLevel,
  MrPerf,
  MrPlan,
  MrPlanRow,
  MrTrigger,
  MrWatch,
} from './mrplan'

/*  ★ 2026-11-10 — **PD 인수 보정**([OWNER] 「은행이랑 금융투자가 40 60 정도를 PD로 소화함」).
    현물 표는 유통만 담아 PD 의 「받은 쪽」이 없다 ⇒ 발행 공급을 더해 준다.
    ⚠ 산술의 정본은 v2 `backend/app/{ktb_issuance,flow}.py` 다 — **두 번째 판본 금지.** */
export { FLOW_PD_FILE, FLOW_PD_HOWTO, readFlowPd } from './flowpd'
export type { FlowPd, FlowPdBasis, FlowPdRow } from './flowpd'

/*  ★ 2026-11-10 — **국고채 발행 통계**([OWNER] 「발행 통계도 캘린더로 가야하고」).
    원천이 SQL 한 표(`ktb_auction_result`)라 덤프로 뜬다 — `:8200` 이 필요 없다.
    ⚠ 구분마다 **실리는 열이 다르다** — 응찰 강도는 경쟁입찰에만 있다. */
export { ISSUANCE_FILE, ISSUANCE_HOWTO, readIssuance } from './issuance'
export type { AuctionRow, Issuance, IssuanceGroup, IssuanceKind } from './issuance'

/*  ★ 2026-11-10 — v2 **상품 카탈로그와 기준일**(시뮬레이션·백테스트가 같이 쓴다).
    ⚠ 서버에서만 부른다 — `:8200` 을 직접 친다. 화면이 쓸 것은 BFF(`/api/v2/…`)다.
    ★ 두 화면이 **같은 목록**을 쓰므로 한 자리에 둔다 — 두 벌을 두면 한 벌이 낡는다. */
export { fetchCatalog, lastObservation } from './v2catalog'
export type { V2Instrument } from './v2catalog'

/*  ★ 2026-11-10 — **백테스트 북의 규칙**([OWNER] 「v2 백테스트창이 있어야하고」).
    순수 함수라 `'use client'` 부품이 **직접** 부른다(입구 허용목록에 더했다) — 여기서는
    서버 쪽이 쓰는 `yearBefore` 만 지난다. */
export { yearBefore } from './booktest'

/*  ★ 2026-11-12 — **Flow Panel A 의 줄**(선물 일별 투자자별 + 크레딧 섹터별 순매수).
    창이 움직이는 셈(1Y·3Y 백분위·연속·순위)이라 덤프에 못 굽는다 ⇒ `flowpanel.ts` 가
    `stats.ts` 를 불러 줄 모양으로 묶는다. 입구를 여기 두는 까닭은 래칫이다 — 탭의
    `_data.ts` 는 셈 모듈을 **하나**만 직접 부를 수 있고 그 자리는 `lib/flow` 가 쓴다. */
export { CHG_DAYS, FINGERPRINT_DAYS, FLOW_CREDIT_FILE, FLOW_FUTURES_FILE, flowPanelA, readFlowFutures }
  from './flowpanel'
export type { FlowCell, FlowFuturesDump } from './flowpanel'
/*  신호의 «글자»는 `lib/signal.ts` 가 정본이다 — 화면이 「매수 우위」를 리터럴로
    적으면 문턱을 고치는 날 글자만 남는다. */
export { SIDE_LABEL } from './signal'
export type { Side } from './signal'
/*  머리 띠의 칸 모양 — 정본은 `lib/curve.ts` 다(수 서식 규칙이 거기 있다). */
export type { Headline } from './curve'
export type { FlowPanelA, FlowPanelRow } from './flowpanel'

/*  ★ 2026-11-12 — 커브 명세의 **3M C+R · C+R/σ · %**. 셈은 `lib/carry.ts`·`lib/stats.ts` 에
    한 번만 있고, 커브 탭은 제 창구(`curve/_data.ts`)를 거쳐 여기서 받는다 — 탭 창구가
    셈 모듈을 직접 들면 래칫이 는다. */
export { carry3M, carryRoll, combineCR, crOverSigma, roll3M, tenorToYears } from './carry'
export { pctChange } from './stats'
/*  2026-11-13 — 스프레드 탭 「PCA z」(감사 D4). IRS 수준의 3인자 재구성 잔차 ÷ σ(250일). 순수 셈이라
    여기 한 입구를 지난다 — `curve/_data.ts` 창구의 허용량(4)을 올리지 않는다. */
export { PCA_FACTORS, PCA_WINDOW, PCA_Z_WINDOW, eigSym, pcaResidualZ } from './curvePca'
export type { PcaZ } from './curvePca'
/*  2026-11-13 — 보유 화면(감사 C7). 셈은 `lib/flowholdings.ts`, 화면은 타입만 든다. */
export type { HoldKpi, HoldRow, HoldWindow, HoldingsView } from './flowholdings'
/*  2026-11-13 — 목업 대조 2차. 셈은 각 파일, 화면은 여기 한 입구. */
export { sigmaTrend } from './risk'
export { mrZSeries } from './mrz'
export type { MrZSeries } from './mrz'
export { reactView, reactFit, fitSeAt, fitVerdict, FIT_MIN_N } from './calreact'
export type { ReactView, ReactFit, FitPoint, FitVerdict } from './calreact'
export { readCurveHist } from './briefRows'
export { rvExtras } from './rvextra'
export type { RvExtra } from './rvextra'
export { readCurveHistMatrix } from './flowpanel'
/*  2026-11-13 — 목업 15·16. 셈은 `lib/trendsig.ts`·`lib/ruletest.ts`. */
export { MOM_WINDOWS, momentumView, trendHistory } from './trendsig'
export type { MomView, TrendDay } from './trendsig'
export { RULE_INDICATORS, runRule } from './ruletest'
export type { Rule, RuleCond, RuleIndicator, RuleResult } from './ruletest'
