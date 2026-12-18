/* 화면 지도 — 상위 열 × 하위 여럿. **수를 여기 적지 않는다.**
 *
 * ★★★ **2026-11-09 에 이 수가 하루 안에 네 번 낡았다**: 24(적힌 값) → 23(칩 체계
 *   폐기) → 30(`cal`·`news` 를 가름) → 34(`scan`·`risk`·`fx` 를 가름). 세 레인이
 *   **같은 줄에 서로 다른 수**를 적어 merge 가 충돌했다. 그 주석 자신이 바로 아래에
 *   「이 수는 손으로 적는 것이라 반드시 낡는다」고 적고 있었다.
 *   ⇒ 적기를 **그만뒀다.** 수가 필요하면 `python tools/check_routes.py` 가 이 파일에서
 *     세어 찍는다. [OWNER 2026-11-09] 「양이 넘치면 탭을 늘리면 그만임」이라
 *     **앞으로도 계속 늘 것**이고, 그러면 손으로 적은 수는 늘 낡은 쪽에 선다.
 *
 * ⚠ 이 수는 손으로 적는 것이라 **반드시 낡는다**. 참값은 `tools/check_routes.py` 가
 *   이 파일에서 세어 찍는다 — 수가 의심되면 그걸 돌려라. **두 번 틀렸다**: 1판은
 *   「39」였고 디스크는 38이었다, 2판(2026-11-04)은 「13×36」이라고 적었는데 그 시점에
 *   실제로는 **13×35**였다(상위는 맞았고 하위만 하나 낡아 있었다 — 손으로 세면 한
 *   자리만 틀려도 전체가 틀린 수로 읽힌다). job3 이 quotes·equities·ai 탭과 flow/
 *   intraday·offshore·news/sentiment·risk/loss·cal 셋→하나를 정리해 10×24 가 됐다.
 *   2026-11-09 에 [OWNER] 「창에서 스크롤하는거 싫은데 … 상단탭에 양을 늘리면 그만임」으로
 *   네 레인이 `cal`·`news`·`macro`·`today`·`scan`·`risk`·`fx` 를 갈랐다.
 *   ⇒ **화면 수가 느는 것이 정상이다.** 그래서 이 파일도 `CLAUDE.md` 도 그 수를
 *     더는 적지 않는다 — 같은 수가 두 자리에 있으면 한 자리는 반드시 낡는다.
 *
 * 이 파일이 **라우트의 정본**이다. 메뉴를 손으로 그리지 않고 여기서 만든다.
 *
 * ── 어디서 왔나 ───────────────────────────────────────────────────────────
 * 1판: StockEasy·Valley 를 보고 짰다 — 둘 다 개인투자자 제품이라 「오늘의 주도주」가 첫 화면.
 * 2판: **데스크가 매주 읽는 리포트**(`04_deliverables/금리리스크단위/`)를 열고 다시 짰다.
 *      그 한 장의 순서가 [요약]→[A]요인→[RV]보상→[B]분포→[G/크레딧]→[D]사건→[F]헤지→[E]손실 이고,
 *      데스크의 질문은 「뭐가 올랐나」가 아니라 **「위험이 평소보다 큰가 · 보상은 어디 · 얼마 잃나」** 였다.
 *      여기서 **위험** 탭이 생기고 리서치 탭이 사라졌다.
 * 3판(지금): SQL 498 테이블 전수조사로 `source` 를 **살아 있는 것만** 으로 바꾸고,
 *      FICC 전부(FX·원자재)를 넣고, Equities·AI 를 자리만 두었다.
 *
 * ── 규율 ──────────────────────────────────────────────────────────────────
 * · `source` 는 **실제로 살아 있는** 테이블·파일만 적는다. 멈춘 것을 적으면 화면이 거짓말한다.
 *   (`future_tick` 6,544만은 629일 전 멈춤 · 미국채선물은 753일 전 멈춤 — 둘 다 안 쓴다.)
 * · `status: 'soon'` 은 **지을 작정인데 아직 자료가 없는 것**이다. 비어 보이는 게 아니라
 *   「아직」이라고 말한다. 「0」과 「아직 못 잰다」를 섞지 않는 규칙의 화면판.
 * · `drill` 은 웹이 리포트와 다른 지점이다 — 리포트는 결론에서 끝나고 웹은 근거까지 내려간다.
 */

export type ScreenStatus = 'live' | 'partial' | 'empty' | 'soon'

export type Screen = {
  id: string
  label: string
  /** 무엇을 보여주나 — 한 줄. */
  what: string
  /** 어디서 오는가. **살아 있는** 테이블·파일만. */
  source: string
  /** 여기서 어디로 따라 들어가나. */
  drill?: string
  status: ScreenStatus
}

export type Tab = {
  id: string
  label: string
  icon: string
  /** 이 탭이 답하는 질문 하나. */
  asks: string
  subs: Screen[]
}

//   ★ 수를 **세어서** 글을 짓는 자리가 있다(`what`) — 원장 둘과 수사 지도를 들인다.
//     이 셋은 값을 셈하지 않는 **원장**이라 `lib/` 끼리 물려도 된다.
import { ECON_COLUMNS } from '@/lib/econCols'
import { COUNTRIES } from '@/lib/flag'
import { ko } from '@/lib/koNum'

export const IA: Tab[] = [
  {
    /* [OWNER 2026-11-04] 「어쨌든 하나는 이제 **코이핀 생긴 것 마냥** 그려 주세요」.
       코이핀도 레일 맨 위가 `Home / NOW` 로 따로 있다(오너 제공 `082311`).
       「오늘」을 갈아엎지 않은 까닭: 그쪽은 [OWNER] 「"오늘" 칸은 스탁이지를 참고」로
       지은 **내러티브** 판이고, 코이핀 홈은 **작은 표를 빽빽이 까는** 판이다.
       한 화면이 둘 다일 수는 없다. */
    id: 'home',
    label: '홈',
    icon: 'LayoutGrid',
    asks: '지금 시장이 어디 서 있나',
    subs: [
      {
        id: 'now',
        label: '지금',
        what: '국내 · 야간 · 환율 · 크레딧 여덟 · 원자재 · 나라 × 테너 — 한 뷰포트',
        source: 'today_snapshot · fx_bbg · credit_curve · macro_bbg',
        status: 'live',
      },
    ],
  },
  {
    id: 'today',
    label: '오늘',
    icon: 'CalendarDays',
    asks: '오늘 무슨 일이 있었나',
    subs: [
      {
        id: 'home',
        label: '오늘',
        what: '아침브리프 · 요인 스코어보드(레벨·스팁·커브 × Δ1주·σ20·σ250·백분위) · 오늘 한눈에',
        source: 'imx-brief brief_final.txt · 주간[요약] 일간판 · kbond /health',
        drill: '요인 → 커브 · 이벤트 → 캘린더',
        status: 'live',
      },
      /* ★★★ 2026-11-10 — 상황판·구역·예약작업 **셋을 서비스에서 뺐다.**
         [OWNER] 「상단탭이 장전, 장마감, 아카이브 >> 이게 끝임」
                 「배관화면을 서비스화면에 노출할 필요는 아예 없다고 생각함」
         실측 그날: 상황판 판이 **171시간 낡아** 있었고 구역은 예약작업 15/36 실패로
         빨갰다. 고장 난 배관을 트레이더 화면에 붙여 두면 매일 빨간 것을 보며 무시하게
         되고, 그 버릇이 붙으면 **진짜 고장도 안 보인다**. 배관은 `tools/` 와
         `ops-board` 가 본다.
         ⚠ 되살린다면 `page.tsx` 도 같이 되살려야 한다 — 나브에만 있고 화면이 없으면
           `tools/check_routes.py` 가 실패로 센다(그 반대도 orphan 으로 센다).
         ★ 「오늘」의 상단 줄은 이제 `home` **안의** 탭이다 — 하위가 하나면 라우트
           탭 줄이 사라지고 판 전환 탭이 그 자리에 선다. 장전 | 장마감 | 아카이브. */
    ],
  },
  {
    id: 'curve',
    label: '커브',
    icon: 'Spline',
    asks: '금리가 어디 있고 어떻게 움직였나',
    /* [OWNER 2026-11-04 명세] 다섯 탭 — 커브 | 금리 | 스프레드 | 크레딧 | 변동성.
       · 「변화」는 **없앴다**. 그 내용(기간 고르개 + 순위)은 각 탭의 `PeriodToggle` 과
         순위 타일이 됐다 — 같은 수를 보는 화면을 따로 두면 둘이 갈린다.
       · 상단 「크레딧」 셋이 이 밑 `credit` 한 탭으로 들어왔다. */
    subs: [
      /* ★ 2026-11-12 [OWNER §0 ①] PCA 로딩·분해의 집 — 입력이 IRS 커브라 여기다.
         부품은 탐색의 `FactorPanels` 그대로. `scan/factor`·`scan/decomp` 는 여기로 307. */
      {
        id: 'factor',
        label: 'PCA',
        what: 'IRS 커브 PCA — 로딩(만기별 PC1·2·3) · 분해(오늘 커브를 세 성분으로). 안쪽 보기 둘',
        source: 'public/data/risk_factor.json (scripts/dump_risk_factor.py) · :8200 surface3d → PCA',
        status: 'live',
      },
      {
        id: 'curve',
        label: '커브',
        what: '오늘·1주·1개월·1년 전 커브 겹쳐 보기 · Δ 띠 · 커브 표',
        source: 'curve_hist.govt(bbg_data.timeseries · 750일 · 1Y~50Y)',
        status: 'live',
      },
      {
        id: 'rates',
        label: '금리',
        what: '국고 · IRS · 국채선물 — 수준 · 변화 · 1년 자리 · 100억 위험 · 금리 행렬',
        source: ':8200 /api/universe · risk.json::swap · credit_matrix',
        drill: '줄 → 그림에 얹기',
        status: 'live',
      },
      {
        id: 'spreads',
        label: '스프레드',
        what: '커브 · 플라이 · 본드스왑 BSS · 퓨처스왑 FSW · 스프레드 행렬',
        source: 'curve_hist.matrix(네 종류 · lanes 여덟)',
        status: 'live',
      },
      {
        id: 'credit',
        label: '크레딧',
        what: '섹터 일곱 × 만기 · 등급 커브 단면 · 벌어짐(DTS) · 변화 순위',
        source: ':8200 /api/universe · credit_curve.json · /api/rv/dts',
        drill: '섹터 → 만기 → 그림',
        status: 'live',
      },
      {
        id: 'vol',
        label: '변동성',
        what: 'σ20/σ250 · 520주 분포(P10·중앙·P90) · 만기별 단면',
        source: '주간[B] · risk.json::swap.levels 에서 셈한다',
        status: 'live',
      },
    ],
  },
  {
    id: 'scan',
    label: '탐색',
    icon: 'Search',
    asks: '어디가 싸고 무엇이 신호인가',
    /* ★★★ 2026-11-09 — **`rv` 한 화면이 다섯이 됐다.** [OWNER] 「창에서 스크롤하는거 싫은데,
       양이 너무 많다 > 그러면 상단탭이나 좌측탭에 **양을 늘리면 그만임**」. 앞 판은 패널
       여덟을 한 화면에 쌓아 1440×900 에서 본문이 **3,657px** 넘쳤다(25화면 중 최악).
       **지운 패널 0** — 질문으로 갈랐다(「한 화면은 한 질문」). 옛 주소 `scan/rv` 는 그대로
       첫 탭이라 되보낼 자리가 없다. */
    subs: [
      /* ★★★ 2026-11-12 [OWNER §0 ①③] **탐색 10 → 4.** 상단 넷(RV · MR · Momentum · Rule Test)
         이고 각 탭 안에서 보기를 전환한다(`?v=` · `scan/_parts.tsx::InnerTabs`). 지운 화면은
         **없다** — `carry`→RV, `plan`→MR, `bars`·`intraday`→Rule Test 의 안쪽 보기가 됐고
         옛 주소는 그 칸으로 307. PCA 둘(`factor`·`decomp`)은 **커브 섹션**으로(§0 ①).
         ⚠ 사이에 남은 주석들은 그 옛 화면의 기록이다 — 지우지 말고 읽어라. */
      {
        id: 'rv',
        label: 'RV',
        what: '크레딧 RV 싼 쪽·비싼 쪽 · 섹터 × 테너 52주 z',
        source: '주간[RV] 8개 · /api/rv/analysis · lab/creditdts',
        drill: 'z → 그 계열 시계열 → 그날 호가',
        status: 'live',
      },
      {
        id: 'mr',
        label: 'MR',
        what: '지금 밴드 밖에 선 계열 — 수준 · z · %B · 닿은 문턱',
        source: ':8200 /api/mr/board',
        status: 'live',
      },
      /* [OWNER 2026-11-10] 「모멘텀부터 시뮬레이션까지 쭉」의 둘째.
         ★ 위 「MR 보드」와 **다른 질문**이다 — 보드는 「지금 무엇이 밴드 밖인가」(상태),
           계획은 「그래서 어디서 어느 쪽으로 치나」(진입·청산·손절 · 남는 bp · 순위).
         ⚠ 셈은 저쪽 `_mr_leg → mrbacktest.simulate` 가 한다 — 두 번째 판본 금지. */
      /* [OWNER 2026-11-10] 「모멘텀부터 시뮬레이션까지 쭉 가자」.
         ★ 이 화면은 **진입 신호가 아니라 리밸런싱 주문표**다 — 사전등록된 연속 북의
           「오늘 칠 것(어제와의 차이)」이다.
         ⚠ 원천은 `/api/momentum/sleeve` 다. `/api/momentum/board` 는 **내려간 북**
           (2026-09-08 등록 · 선물·합성)이고 아직 200 을 주므로 **죽은 줄 모른다** —
           그걸로 그리면 내려간 북의 수를 오늘 자료처럼 그린다(`scan/_data.ts` 꼬리). */
      {
        id: 'sleeve',
        label: 'Momentum',
        what: '오늘 칠 것(어제와의 차이) · 추세 신호 격자(테너 × 룩백) · 거시 테마 · 표본내 성과',
        source: ':8200 /api/momentum/sleeve → 덤프 (노브 0개라 라이브 아님)',
        status: 'live',
      },
      {
        id: 'ta',
        label: 'Rule Test',
        what: '30종 — 추세(이평 넷 · MACD · TRIX · DMI/ADX · 일목 · SAR · Vortex) · 모멘텀(RSI · ROC · 스토캐스틱 · CCI · Williams %R · Ultimate · Aroon) · 변동성(볼린저 · 엔벨로프 · ATR · Keltner · Donchian) · 자리(피봇 · 피보나치) · 거래량(OBV · Force · Elder Ray · MFI · Chaikin · VWAP20)',
        /* ⚠ 앞서 분봉 셋(`intraday_*`·`check_fut_bar10s`)이라 적혀 있었는데 화면은
           **일봉**을 읽는다. 오기가 아니라 뜻이 다르다 — 같은 지표를 분봉으로 재면
           **다른 수**가 나온다. 장중판을 열 때는 둘이 두 수가 된다는 것을 화면이 말해야 한다.
           12종의 출처: ta_classic 6 · rules_impl 3 · p2_indicators 1 · pandas_ta 1 ·
           여기서 잰 것 1(엔벨로프).

           ★★★ [OWNER 2026-11-03] 「고저가 필요한 건 다 없앨게 … 축소하고 일관성」 으로
           18종을 뺐었고, **[OWNER 2026-11-09] 「이 결정 되돌릴게」로 전부 돌아왔다**
           (ATR·DMI/ADX·일목·SAR·Vortex·스토캐스틱·CCI·Williams·Ultimate·Aroon·Keltner·
           Donchian·MFI·Chaikin·Elder Ray·VWAP·피보나치·피봇) ⇒ 12 → **30종**.
           ⚠ **뺐던 까닭이 사라진 것은 아니다.** 「스프레드·플라이 같은 «구성 계열»에는
           고가·저가가 원리상 없다」는 그대로이고, 그래서 구성 계열에 서는 종은 **30 중
           일부**다(`counted.spreadFamilies` — 수는 덤프가 센다). 그 갈림을 없애려고
           한때 다 뺐는데, 갈림을 **적는 쪽**으로 바뀌었다.
           ★ 뺐던 까닭의 나머지 절반(「칩 문법이 계열마다 갈린다」)은 **과녁 자체가
           없어졌다** — 칩 체계를 같은 날 폐기했다.

           ★ **이름으로 세면 여섯을 놓친다.** 「고저를 쓰는 종」이 이름으로는 12인데
           구현을 열면 18이다 — Keltner 는 ATR 을, MFI·VWAP·CCI 는 전형가((고+저+종)/3)를,
           Chaikin 은 A/D 를 경유한다. 경유 의존은 이름에 안 보인다. */
        source: 'infomax.daily_ktb_price · daily_lktb_price (3,641일 · 2012~) · 지표 30종',
        /* ⚠ 앞 판의 드릴은 「신호 → **스크리너 칩으로 담기**」였고 그 화면이 없다
           (2026-11-09 폐기). 없는 화면을 가리키는 드릴은 거짓이다. */
        drill: '종 → 그 종이 1년 중 어디 · 일봉은 `일봉` 화면',
        status: 'live',
      },
      /* ⛔ **`screener`·`backtest` 를 폐기했다 — 2026-11-09.**
         [OWNER 2026-11-09] 「블록 쌓아서 테크니컬 테스트해보는 것 **폐기** 할 것임」.
         둘은 「자연어 칩을 AND 로 쌓아 과거에 올리는」 한 몸이었고, `scan/ta` 의
         「칩 실험실」 패널도 같이 뺐다.
         ★ **지표는 안 죽었다.** `기술지표` 화면이 종 12개와 **일봉 캔들**을 그대로 그린다 —
           폐기한 것은 그것을 **쌓아서 전략을 테스트하던 문법**이다.
         ⚠ 되보내지 않는다(404) — 대신할 화면이 없다. 「내용이 옮겨 갔으면 307」 규칙의
           반대편이다(`docs/DECISIONS.md` 「라우트 은퇴는 둘 중 하나」). */
    ],
  },
  {
    /* [OWNER 2026-11-06] 「risk/loss off the nav … 위험 section renamed Scenario
       holding risk/paper only」. 손실·헤지·팩터 셋은 다른 자리로 흩어졌다(`risk/loss`
       의 redirect 주석 참조) — 이 탭엔 사전등록 레인 하나만 남는다. */
    id: 'risk',
    label: 'Scenario',
    icon: 'ShieldAlert',
    asks: '이 북이 뒤로는 얼마였고 앞으로는 얼마인가',
    /* ★ 2026-11-09 — **페이퍼 북 한 화면이 셋이 됐다.** 패널 아홉(줄 여섯)이 한 뷰포트에
       애초에 안 들어간다(줄 바닥 316px × 6 > 796px) ⇒ 1440×900 에서 본문 **1,116px** 넘침.
       [OWNER] 「상단탭에 양을 늘리면 그만임」. **지운 패널 0.**
       ★★★ 2026-11-12 — **그 셋이 통째로 나갔다.** [OWNER] 「백테스트와 시뮬레이션만 남기고
         북 입력을 공유」. 페이퍼 북·등록·진행·다리·마크는 v2 의 `/api/paper*` 를 **읽기만**
         하던 화면이었고(쓰기 0 · 저장 0), 그 레인 자체는 v2 의 Portfolio 가 계속 들고 있다.
         세 주소는 지우지 않고 `/risk/backtest` 로 되보낸다 — 섹션의 첫 탭이었으므로 404 는
         「없앴다」가 아니라 「고장났다」로 읽힌다(각 `page.tsx` 머리에 까닭).
       ⚠ `lib/risk.ts` 는 **안 지운다**: `lossRows`·`hedgeRows`·`lossSentence` 가
         `curve/rates` 와 아침 브리프를 먹인다(`SCENARIO_SPEC.md` Q9 must-keep). */
    subs: [
      /* [OWNER 2026-11-09] 「시뮬레이션 포지션은 화면에서 손으로 입력」 · 저장 없음.
         [OWNER 2026-11-10] 「모멘텀부터 시뮬레이션까지 쭉 가자」 — 그 마지막.
         ★★★ Argus 에서 **처음으로 «백엔드 없이는 못 도는»** 화면이다 — 다른 화면은 전부
           덤프라 `:8200` 이 죽어도 어제 수가 뜬다. 여기는 사용자가 친 포지션을 미리 구울
           수 없으므로 매번 저쪽에 묻는다 ⇒ 못 닿으면 **0 이 아니라 모름**으로 말한다. */
      /* [OWNER 2026-11-10] 「아르거스에서 **v2 백테스트창이 있어야하고**」.
         ★ 옆 「시뮬레이션」과 **반대 방향**이다 — 시뮬은 앞으로(가정한 경로),
           백테스트는 뒤로(실측 경로). 포지션 어휘가 같아 한 탭에 둔다.
         ⚠ 옛 `scan/backtest` 와 **다른 것**이다 — 그건 칩 문법이었고 [OWNER 2026-11-09]
           「폐기」로 사라졌다. 이것은 **북 백테스트**이고 GET 하나로 돈다. */
      {
        id: 'backtest',
        label: '백테스트',
        what: '북을 손으로 적고 그 구간을 다시 걸어 본다 — 누적 손익 · 낙폭 · 줄별(다리별) 캐리·롤다운·금리 이동 분해',
        source: ':8200 GET /api/backtest · /api/dv01/{id} (라이브 · 덤프 아님)',
        status: 'live',
      },
      {
        id: 'sim',
        label: '시뮬레이션',
        what: '같은 북에 금리 경로 넷(Base·Bull·Bear·Crisis)을 나란히 — 영업일마다 풀재평가 · 줄별 분해 · 헤지 후 합계',
        source: ':8200 /api/instruments · /instruments/expand · /simulate (라이브 · 덤프 아님)',
        status: 'live',
      },
    ],
  },
  /* ⛔ [job3 2026-11-06] `quotes` 전체(피드·종목·체결) 은퇴 — kbond 은퇴가 목적이고
     :8301 뒷받침 화면 둘(피드·종목)을 잃는 것이 부작용이 아니다(`docs/DECISIONS.md`
     「은퇴 여덟」). 셋이 이 탭의 전부라 탭째 나간다. 옛 주소 셋은 지우지 않았다 —
     `app/(shell)/quotes/*` 디렉터리 자체를 지웠으므로(파일이 없다) 이 라우트들은
     404 다. 다른 은퇴(curve/change 등)와 다르게 **되보내지 않는 까닭**: 저 넷은 같은
     제품 안에서 내용이 다른 라우트로 옮겨 간 것이고, 이 셋은 kbond 백엔드 자체가
     은퇴해 **대신할 라우트가 없다** — 되보낼 곳이 없는 404 는 고장이 아니라 사실이다. */
  {
    id: 'flow',
    label: '수급',
    icon: 'ArrowLeftRight',
    asks: '누가 사고 누가 들고 있나',
    /* ⛔ [job3 2026-11-06] `intraday`·`offshore` 은퇴 — 지어낸 화면, 연 적이 없다
       (`docs/DECISIONS.md` 「은퇴 여덟」). 대신할 라우트가 없어 404 다.
       ★ 2026-11-09 — `intraday` 가 **돌아왔다**([OWNER] 「flow ohlc로 ㄱㄱ」). 되살린 것이
         아니라 **다른 화면**이다: 앞 판이 은퇴한 까닭은 자료가 아니라 «지어낸 칸들»이었고,
         이번 것은 덤프가 실제로 내고 **대사까지 붙은 캔들 한 블록**뿐이다.
         `offshore` 는 그대로 404 다 — 그쪽은 아직 주인이 없다. */
    subs: [
      /* ★★★ 2026-11-12 — [OWNER Flow 명세] **여덟 탭 → 둘.** 수급 한 화면이 장중·일별·
         기간·PD·주체 추이 다섯을 **흡수**했다(Panel A 포지셔닝 + 음영 그림 둘). 옛 주소
         여섯(`intraday`·`path`·`daily`·`period`·`pd`·`series`)은 **지우지 않고 되보낸다**
         (각 폴더의 `page.tsx` 가 `redirect`) — 404 는 「고장」으로 읽힌다.
         ⚠ 명세의 주소는 `/flow` 인데 이 리포의 화면은 **늘** `/<top>/<sub>` 다(`ROUTES` ·
           Shell 탭 링크 · `gap-owners` 가드). 그래서 화면은 `recap` 이고 `/flow` 가 여기로
           보낸다. `path` 는 **단말이 라이브로 본다**(명세)라 되보내기만 한다.
         ⚠ `lendrecon`(대차 대사)은 자료 QA 라 **`admin/data-status`** 로 옮겼다(명세) —
           로직은 그대로다. */
      {
        id: 'recap',
        label: '수급',
        what: '포지셔닝 — 선물·현물·크레딧 줄의 60일 지문 · 누적 포지션 · 5D 변화 · 연속 · 1Y·3Y 포지션 백분위. 누르면 누적 포지션 선과 일별 막대가 그 줄로 바뀌고, 매수·매도 우위는 그림 음영으로만 선다',
        source: 'infomax_API.check_fut_investor_daily(1,683일) + DB_FI.국고통안_주체별순매수(250일 창) + flow_pd + bis_otc_investor_daily(23일)',
        drill: '줄 → 누적 포지션(음영) · 일별 흐름(음영) · 기간 탭',
        status: 'live',
      },
      {
        id: 'holdings',
        label: '보유 · 대차',
        what: '주체 9종의 상장 이후 누적 순매수 · 창별 증감 · 종목별 대차잔량(숏) · 대차거래·상환',
        source:
          'infomax.국고통_*_잔고수량 9종 457만행(2005-09-20~) · 국고통_{당일,전일}대차잔량·당일대차거래·당일대차상환 239만행 · DB_FI(by ky).ktb_lending_balance(38만)',
        drill: '주체 → 종목별 잔고 · 종목 → 호가',
        status: 'live',
      },
    ],
  },
  {
    id: 'cal',
    label: '캘린더',
    icon: 'CalendarClock',
    asks: '언제 무슨 일이 있나',
    /* ★★★ [OWNER 2026-11-09] 「**창에서 스크롤하는거 싫은데**, 양이 너무 많다 > 그러면
       상단탭이나 좌측탭에 **양을 늘리면 그만임**」.
       2026-11-06 에 `cal/{events,auction,policy}` 를 **하나로 합쳤고**, 그 하나가
       1440×900 에서 본문 **6,994px** 을 넘겼다(7스크롤 · 25화면 중 최악). 합치기가 틀린
       것이 아니라 **한 화면에 질문이 다섯이었다** — 이번 주 일정 · 원화 입찰 · 미 입찰 ·
       정책 전망 · 지난 결정.
       ⇒ 질문으로 **다섯**으로 가른다. 패널은 **하나도 안 지웠다** — 열하나가 자리만 옮겼다.
       ⇒ 옛 주소 둘(`cal/auction`·`cal/policy`)은 되보내기에서 **제 화면으로 돌아왔다**.
         죽은 주소가 하나도 없다(새로 판 것은 `cal/ust`·`cal/decisions` 둘). */
    subs: [
      {
        id: 'events',
        label: '이번 주',
        what: '이번 주 지표·입찰 예정·정책 회의 한 격자 · D-n · 컨센서스 · 공식 발표 일정',
        source: '주간[D] · bok_schedule · fed_calendar · bls_schedule',
        drill: '이벤트 → 과거 그날들의 금리 변동 분포',
        status: 'live',
      },
      /* ★★★ 2026-11-12 — `auction` 하나를 **발행 주체로 둘로 갈랐다**(`moef`·`bok`).
         그 화면은 14열·12열 평면 표 둘이었고, 기재부가 «찍는 것»과 한은이 «조절하는 것»이
         한 자리에 눌려 있었다 — 묻는 물음이 다르다. [OWNER 2026-11-09] 「양이 너무 많다 >
         그러면 상단탭이나 좌측탭에 양을 늘리면 그만임」이 가름의 근거다.
         ⚠ 옛 주소 `cal/auction` 은 **살려 둔다**(죽은 주소 0) — 거기서 둘로 보낸다. */
      {
        id: 'moef',
        label: '기재부',
        what: '국고채 경쟁입찰 직전 6회 대비 · 만기별 이 달 발행 · 교환·매입 회차 · 재정증권',
        source: 'ktb_auction.csv · ktb_swap.csv · ktb_schedule.csv',
        status: 'partial',
      },
      {
        id: 'bok',
        label: '한국은행',
        what: '통안증권 입찰 직전 6회 대비 · RP 매각·매입 · 통안계정 · 유동성 흡수 잔액(재구성)',
        source: 'omo.csv · omo_pre.csv',
        status: 'partial',
      },
      {
        id: 'auction',
        label: '원화 입찰',
        what: '국고채 경쟁입찰 결과(btc_z · 부분낙찰) · 통안증권 · RP · 통안계정 공고와 결과',
        source: 'ktb_auction.csv(1,137행) · omo.csv · omo_pre.csv',
        status: 'partial',
      },
      /* [OWNER 2026-11-10] 「국고채 **발행 통계도 캘린더로** 가야하고」 — `scan` 이 아니다.
         ★ 위 `auction`(원화 입찰)과 다른 질문이다: 저쪽은 **앞으로 무엇이 있나**(일정),
           이쪽은 **그 입찰이 셌나 약했나**(결과). 원천도 다르다. */
      {
        id: 'issuance',
        label: '발행 통계',
        what: '경쟁입찰 응찰률·부분낙찰률·낙찰금리 · 만기물별 올해 공급 · 구분별 회수',
        source: 'infomax_API.ktb_auction_result (2020~ · 억원) → 덤프',
        status: 'live',
      },
      {
        id: 'ust',
        label: '미 입찰',
        what: '미 재무부 입찰 — 발행액 · 응찰배수 · PD 비중 · 낙찰 수익률',
        source: 'treasury_announced.parquet(calendar_tab.json)',
        status: 'partial',
      },
      {
        id: 'policy',
        label: '정책',
        what: '한은·연준 정책금리 수준 · CME FedWatch 확률 · 남은 회의 D-n · FOMC 세부 일정',
        source: 'policy-season policy.json · fed_calendar.parquet',
        status: 'partial',
      },
      {
        id: 'decisions',
        label: '결정 이력',
        what: '금통위 결정 이력 · 결정문 요지 · 포워드 가이던스 문구',
        source: 'mpc.csv(23회) · policy.json guidance',
        status: 'live',
      },
    ],
  },
  {
    id: 'macro',
    label: '매크로',
    icon: 'Globe',
    asks: '왜 움직이나',
    /* ★★★ 2026-11-09 — 두 화면이 **여덟**이 됐다(`dash` 넷 · `global` 넷).
       [OWNER 2026-11-09] 「창에서 스크롤하는거 싫은데, 양이 너무 많다 > 그러면 상단탭이나
       좌측탭에 **양을 늘리면 그만임**」. 실측(1440×900): `macro/dash` 본문 **2,866px** ·
       `macro/global` **2,199px** 넘침. 1440×900 에서 한 뷰포트에 드는 패널 줄은
       **둘**이다(`--panel-row-min` 316 × 2 + 틈 = 644 ≤ 본문 796) ⇒ 한 화면에 둘씩 묶었다.

       **질문으로 갈랐다** — 「절반씩 자르기」가 아니다:
         · `dash`   「세계 지표가 어디쯤인가」 — 나라 × 지표 한 표 + 지표 × 지역
         · `ind`    「공통 표 밖에 지역마다 따로 보는 것은 무엇인가」
         · `korea`  「한국 거시가 어디쯤인가」 — OECD 빈티지 · 국제수지 · 대외 대사 (+ 엠바고 원장)
         · `fin`    「돈값이 어디 있나」 — 원화 시장금리 · 미 금융여건
         · `global` 「세계 금리가 어디 있나」 — 나라 고르개 + 커브 + 단면(코이핀 세 칸 틀)
         · `moves`  「어제 어떻게 움직이고 정책을 어떻게 기대하나」
         · `policy` 「정책금리와 기대인플레가 어디 있나」
         · `decomp` 「미 10Y 는 무엇으로 쪼개지나」 — ACM 분해 · 미 커브 스프레드

       ⚠ **옛 주소 둘(`dash`·`global`)은 살아 있다** — 되보내기가 필요한 죽은 주소가 없다.
         내용은 옆 탭 한 번으로 간다.
       ⚠ **2×2 경로행렬은 `decomp` 에서도 안 잰다** — 원화 일별 금리가 ECOS 에 286일뿐이라
         계수를 못 낸다. 못 그리는 것은 덤프의 `absent`(`transmission-matrix`)가 들고 있다. */
    subs: [
      {
        id: 'dash',
        label: '세계',
        //   ★ 이 글은 **화면에 뜬다**(`today/_parts.tsx` · `EmptyState`) — 그래서
        //     수를 **글자로 안 적고 센다**. 앞 판은 「여섯 나라 × 지표 13」이었고
        //     호주가 빠진 2026-11-04 이후 줄곧 거짓이었다.
        what: `세계 거시 — **${ko(COUNTRIES.length)} 나라 × 지표 ${ECON_COLUMNS.length}** 한 표(코이핀 ECON) · 지표 × 지역`,
        source: 'macro_econ.json(bbg + bis_cbpol + oecd_vintage + GMD) · macro_bbg',
        drill: '나라 → 글로벌 커브 · 지표 → 지역 지표',
        status: 'live',
      },
      {
        id: 'ind',
        label: '지역 지표',
        what: '공통 표에 안 드는 지역 전용 경제지표 — 수준 · 직전 발표 대비 · 추이',
        source: 'macro_bbg.json indicators.others',
        status: 'live',
      },
      {
        id: 'korea',
        label: '한국',
        what: '한국 거시 OECD 빈티지(개정폭) · 국제수지 · 원화 × 달러 × 환율 대사 · 공표 엠바고 원장',
        source: 'macro_core.json(oecd_vintage · ecos 301Y013 × bok_schedule · DEXKOUS)',
        status: 'live',
      },
      {
        id: 'fin',
        label: '금융여건',
        what: '원화 시장금리(일별) · 미국 금융여건 지수와 초과채권프리미엄',
        source: 'macro_core.json(ecos × bok_schedule · fred · ebp)',
        status: 'live',
      },
      {
        id: 'global',
        label: '커브',
        what: '나라를 고르면 그 나라 커브와 테너 단면 — 코이핀 세 칸 틀',
        //   ⚠ 이 `source` 도 **화면에 뜰 수 있다**(`SCREEN?.source` 를 읽는 자리) —
        //     그래서 수를 세어서 짓는다.
        source: `bbg_data.timeseries 금리 ${ko(COUNTRIES.length)} 나라 + 재무성·영란은행·ECB`,
        drill: '나라 → 커브 · 단면 · 정책금리 · 지표',
        status: 'live',
      },
      {
        id: 'moves',
        label: '움직임',
        what: '나라 × 테너 전일 변화 행렬 · 정책기대 단기 스왑 기간구조',
        source: 'macro_bbg.json curves.deltas · swaps(넷 OIS + 한국 CD스왑)',
        status: 'live',
      },
      {
        id: 'policy',
        label: '정책',
        what: '정책금리 이력과 수준(계단선 · 마지막 변경) · 미 기대인플레 BEI',
        source: 'macro_bbg.json policy(bis_cbpol·bbg) · bei',
        status: 'live',
      },
      {
        id: 'decomp',
        label: '미 분해',
        what: '미 ACM 분해(위험중립·기간프리미엄) 만기 프로파일 · 미 10년 대 원화 10년 · 미 커브 스프레드',
        source: 'macro_core.json nyfed_acm(1961~) · ecos 817Y002 · FRED DGS',
        status: 'live',
      },
      /* ★★★ 2026-11-09 — **금통위 한 화면이 셋이 됐다.** [OWNER 2026-11-09] 「창에서
         스크롤하는거 싫은데, 양이 너무 많다 > 그러면 상단탭에 **양을 늘리면 그만임**」.
         실측: `macro/mpc` 본문 **1,611px** 넘침(1440×900 · 25화면 중 최악) · 1920×1080
         에서 1,431px. **지운 패널 0** — 다섯이 질문으로 갈렸다:
           `fomc`   미 연준 — 결과별 확률 · FF 암묵 경로
           `mpc`    한국 — 기준금리와 CD 스왑 · 톤(최근 12회)
           `mpclog` 금통위 결정 원장 전수
         ⚠ **왜 길어졌나**: 이 화면은 11-09 에 되살아났다. FF 계약월(`2026-11`)이 LWC
           만기축에서 안 읽혀 **축만 남은 빈 그림**이었고(아무 검사도 안 울렸다),
           `curveAxis.ts` 가 달력 월을 읽게 되자 **그림이 생겨서** 길어졌다.
         ⚠ 옛 주소 `macro/mpc` 는 **그대로 산다** — 되보낼 죽은 주소가 없다. */
      {
        id: 'fomc',
        label: 'FOMC',
        what: '다음 FOMC 결과별 확률(우리 계산 · 정본 CME FedWatch) · FF 선물 암묵 EFFR 경로 12개월',
        source: 'macro_bbg.json fed(bbg_ff FF1~FF12 · fed_calendar)',
        status: 'live',
      },
      {
        id: 'mpc',
        label: '금통위',
        what: '한국 기준금리와 CD 스왑 수준 · 금통위 톤 최근 12회(매파도 · 불확실성 · 유사도)',
        source: 'macro_bbg.json bok(bbg_policy · bbg_swaps) · bok-mpc-sentiment features_X',
        status: 'live',
      },
      {
        id: 'mpclog',
        label: '금통위 원장',
        what: '금통위 결정 전수 — 결정 · 원천 변동폭 · 기준금리 전후 · 계열 대사 · 전날 CD스왑',
        source: 'macro_bbg.json bok.meetings',
        status: 'live',
      },
    ],
  },
  {
    id: 'fx',
    label: 'FX · 원자재',
    icon: 'Coins',
    asks: '통화와 원자재가 금리를 어떻게 미나',
    /* ★★★ 2026-11-09 — **두 화면이 여덟이 됐다.** [OWNER] 「창에서 스크롤하는거 싫은데 …
       상단탭에 **양을 늘리면 그만임**」. 실측: `fx/fx` 본문 **2,611px** · `fx/commodity`
       **1,252px** 넘침(1440×900). **지운 패널 0** — 질문으로 갈랐다:
         FX 셋      달러원 / 통화 / 실효환율·지도
         원자재 넷  유가·물가 / 금 / 산업금속·운임 / 농산물
       옛 주소 둘(`fx/fx`·`fx/commodity`)은 **그대로 첫 탭**이라 되보낼 자리가 없다.
       ⚠ **나라 결정과 어긋난 자리가 여기 산다** — [OWNER 2026-11-04] 「FX 같은 거도
         마찬가지」인데 통화 표와 실효환율 표의 줄은 `lib/flag.ts::COUNTRIES` 보다 훨씬
         많다(수는 덤프가 센다 — 여기 글자로 적지 않는다). 줄이는 것은 **도메인 결정**이라
         창 스크롤 레인이 손대지 않고 **그대로 두고 보고했다**(2026-11-09). */
    subs: [
      /* ★★★ 세 줄의 `source` 와 `status` 를 **실측으로** 고쳤다 — 2026-11-09.
         앞 판은 셋 다 `status: 'live'` 이고 `source` 에 **닿지도 않는 자리**(`ydb.wti` ·
         `infomax.krw_intra`)를 적고 있었다. 셋을 따로 재니 **거짓말의 방향이 둘**이었다:

         · `fx/commodity` 는 **낮춰 적었다** — WTI 가 있다. `bbg_data.timeseries` 에
           `CL1 Comdty` 1,727행(2020-01-02 ~ 2026-11-06) · Brent `CO1 Comdty` 1,771행을
           비롯해 **커머디티 22계열**이 서 있고, `dump_fx_bbg.py` 가 이미 그걸 집어
           `fx_bbg.json` 으로 쓴다(기준일 2026-11-06). 「원천 추가 필요」가 아니었다.
         · `fx/fx` 는 **없는 것을 약속했다** — `what` 에 NDF 가 적혀 있는데 화면 어디에도
           NDF 가 없다(`NDF` 글자가 이 리포에서 이 줄에만 있었다). 서울 종가는 반대로
           **있다**(bbg `USDKRW Curncy` 2026-11-06 · 뉴욕 종가 FRED `DEXKOUS` 와 두 줄로
           나란히 서고 1,617일 대사까지 선다).
         · `fx/basis` 는 **낡은 수를 라이브라고 적었다** — 원천이 2026-09-02 에서 멈췄고
           (`crs_irs_basis.parquet` 마지막 쓰기 2026-09-07) 덤프가 `ageDays 69 · stale`
           로 센다. 화면은 이미 정직하다(패널 머리에 기준일 · `status="partial"` ·
           「이 수가 낡았다」 패널) — **레일의 선언만** 거짓이었다.

         ⇒ 「없다」와 「있다」를 **둘 다** 창고를 보고 다시 적었다. 센 자리는
            `tools/census_bbg.py --find WTI|CL1|NDF|CRS|스왑` 과 `03_data/krw-crs/out/`. */
      {
        id: 'fx',
        label: '달러원',
        what: '달러원 서울·뉴욕 종가 두 줄 · 두 쪽 대사(가장 벌어진 날) · 달러지수',
        source: 'bbg USDKRW · FRED DEXKOUS(1990~)·DTWEXBGS · macro_fx(KRX 선물)',
        status: 'live',
      },
      {
        id: 'ccy',
        label: '통화',
        what: '고르는 250일 추이 · 통화 27(호가 방향 · 달러 대비 방향 · GDP)',
        source: 'bbg_data.timeseries 통화 · gdp.json',
        status: 'live',
      },
      {
        id: 'reer',
        label: '실효환율 · 지도',
        /* ⚠ 「GDP 크기 트리맵(색 = 달러 대비 통화 변화)」이었다 — 그 그림은 **없다.**
           나라를 줄이자 칸이 몇 개 안 남아 화면이 표로 바뀌었고(2026-11-09), ECharts 를
           뗄 때 `Treemap` 부품도 지웠다(`lib/fx.ts` 의 ⛔ 절에 까닭이 있다).
           ⚠ **여기 수를 적지 않는다** — `guards/country-count-literal` 이 그걸 막고,
             실제로 이 주석의 첫 판이 거기 걸렸다. 글이 코드보다 낡으면 다음 사람이
             글을 믿고 되돌린다. */
        what: '나라 크기(명목 GDP) 표 · 실질실효환율 · 달러 대비 변화는 통화 화면',
        source: 'gdp.json(GMD) · bbg REER · bis_eer',
        status: 'live',
      },
      {
        id: 'basis',
        label: 'CRS · 베이시스',
        what: 'CRS 커브 · CRS−IRS 베이시스 · 통화스왑 스프레드',
        /* 자동화할 수 **없다**(실측): `bbg_data` 247계열에 CRS·베이시스가 0개다.
           이름을 바꿔 가며 다섯 번 물었다(CRS · basis · 베이시스 · 통화스왑 · 스왑) —
           걸린 것은 `정책기대-한국` 의 CD스왑 셋(`KWSWO1·KWSWO2·KWSWOF`)뿐이고 그건
           **CRS 가 아니다**. 대체물을 끼우지 않고 멈춘 날짜를 적는다. */
        source: '03_data/krw-crs/out/crs_irs_basis.parquet (수동 투입 · 2026-09-02 에서 멈춤)',
        status: 'partial',
      },
      {
        /* ★ `fx/basis` 에서 갈라 나왔다 — 2026-11-09([OWNER] 「탭에 양을 늘리면 그만임」).
           저쪽이 **276px 넘쳤다**. 가른 축은 질문이다: 단면 대 이력.
           ⚠ 덤프가 싣는 이력은 **베이시스뿐**이다 — CRS·IRS 수준의 이력은 없다(단면만). */
        id: 'basishist',
        label: '베이시스 이력',
        what: 'CRS − IRS 베이시스 250영업일 (테너 둘) · 기간 탭은 마지막 점에서 거꾸로 센다',
        source: '03_data/krw-crs/out/crs_irs_basis.parquet (수동 투입 · 2026-09-02 에서 멈춤)',
        drill: '선 → 그 테너의 최근값과 관측 수',
        status: 'partial',
      },
      {
        id: 'commodity',
        label: '유가 · 물가',
        what: '에너지 네 계열 · 유가 × 기대인플레 상관(창 둘 · 95% 구간)',
        source: 'bbg_data.timeseries 커머디티 · FRED BEI',
        status: 'live',
      },
      {
        id: 'gold',
        label: '금',
        what: '귀금속 종가 · 금 대사(KRX ↔ COMEX 그램 환산) · KRX 금 선물 거래대금',
        source: 'bbg GC1 · krx_fut.parquet(macro_fx.json)',
        status: 'live',
      },
      {
        id: 'metal',
        label: '산업금속 · 운임',
        what: 'LME 일곱 · 지수 · 운임(BDI 등)',
        source: 'bbg_data.timeseries 커머디티',
        status: 'live',
      },
      {
        id: 'ags',
        label: '농산물',
        what: '곡물·소프트 여섯 · 원자재 계보(직전과 같은 값 원장 · 덤프 ↔ 화면 대사)',
        source: 'bbg_data.timeseries 커머디티',
        status: 'live',
      },
    ],
  },
  {
    id: 'news',
    label: '뉴스',
    icon: 'Newspaper',
    asks: '시장이 무엇을 말하고 있나',
    /* ★★★ [OWNER 2026-11-09] 「창에서 스크롤하는거 싫은데 … 상단탭에 양을 늘리면 그만임」.
       실측: `news/live` 1,601px · `news/archive` 2,981px(1440×900). 둘 다 **기사**와
       **수집 배관**이 한 화면에 섞여 있었다 — 「오늘 무슨 기사가 들어왔나」와 「수집기가
       어디서 받아오나」는 다른 질문이고, 뒤쪽은 트레이더가 매일 볼 것이 아니다.
       ⇒ 다섯으로 가른다. 접어 둔 원장 넷(`<Panel fold>`)은 **펼쳐서** 제 화면으로 갔다 —
         원장을 「접거나 **다른 화면으로**」가 `rules/frontend.md` §세 층의 말이다.
       ⇒ 지운 패널 0 · 죽은 주소 0(`live`·`archive` 가 제자리에 있고 셋이 늘었다). */
    subs: [
      {
        id: 'live',
        label: '속보',
        /*  ⚠ 나라 수를 **여기 글자로 적지 않는다** — 아래 `source` 가 수집기 이름과 함께
            한 번 적고, `guards/country-count-literal` 이 두 번째를 잡는다. */
        what: '오늘 들어온 해외 정론지 기사 — 주제 나라별 블록 · 번역 캐시 · 중복 접기',
        source: 'imx-brief global_collect(13개국 정론지) · global_ko.json',
        status: 'live',
      },
      /* ⛔ [job3 2026-11-06] `sentiment` 은퇴 — 지어낸 화면, 연 적이 없다
         (`docs/DECISIONS.md` 「은퇴 여덟」). 대신할 라우트가 없어 404 다. */
      {
        id: 'feeds',
        label: '피드',
        what: '피드마다 준 것·남긴 것·상태·막힌 까닭 · 날짜별 수집물 재고',
        source: 'imx-brief data/<YYYYMMDD>/global_raw.json 의 feeds',
        status: 'partial',
      },
      {
        id: 'archive',
        label: '아카이브',
        what: '모아 둔 글 찾기 — 범주·태그·글자 · 발행일과 들어온 날',
        source: 'imx-brief research.db(items)',
        status: 'live',
      },
      {
        id: 'watch',
        label: '감시 원천',
        what: '오늘 새로 들어온 글 · 원천마다 물어본 때·받은 때·연속 실패',
        source: 'imx-brief research.db(health) · news.json',
        status: 'partial',
      },
      {
        id: 'registry',
        label: '레지스트리 · 탐사',
        what: '켜진 곳과 꺼진 곳(범주별·방법별) · 인용에서 찾아낸 도메인과 판정',
        source: 'research/sources.yaml · research.db discovery',
        status: 'partial',
      },
    ],
  },
  /* ⛔ [job3 2026-11-06] `equities`·`ai` 탭 은퇴 — 둘 다 빈 자리표시자(`status: 'soon'`)
     뿐이었고 그게 이 탭들의 유일한 sub 였다(`docs/DECISIONS.md` 「은퇴 여덟」). sub 가
     하나도 안 남으므로 탭째 나간다. 대신할 라우트가 없어 404 다. */
  /* ★ 2026-11-12 — [OWNER Flow 명세] 「Move lendrecon to the existing admin or data-status
     page; create `/admin/data-status` if none exists」. admin 이 없었다 — 여기서 생긴다.
     자료 QA 는 트레이더의 탭이 아니라 **운영의 탭**이다. 로직은 수급에서 그대로 옮겼다. */
  {
    id: 'admin',
    label: '운영',
    icon: 'ShieldAlert',
    asks: '자료가 제대로 들어왔나',
    subs: [
      {
        id: 'data-status',
        label: '대차 대사',
        what: '대차 단위 대사(우리 억원 ↔ DB_FI · 외국인 보유 반증) · 잔량 항등식(당일 − 전일 = 거래 − 상환)',
        source:
          'infomax.국고통_{당일,전일}대차잔량·당일대차거래·당일대차상환 · DB_FI(by ky).ktb_lending_balance',
        status: 'live',
      },
    ],
  },
]

/** 라우트 목록 — `generateStaticParams` 와 대사기가 같이 쓴다. */
export const ROUTES = IA.flatMap((t) => t.subs.map((s) => ({ top: t.id, sub: s.id })))

export function findScreen(top: string, sub: string): { tab: Tab; screen: Screen } | null {
  const tab = IA.find((t) => t.id === top)
  const screen = tab?.subs.find((s) => s.id === sub)
  return tab && screen ? { tab, screen } : null
}
