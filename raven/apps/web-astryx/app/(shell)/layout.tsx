import {IA} from '@/lib/ia'
import {Shell, type NavSection} from './_shell/Shell'
import {plain} from '@/src/ui/shell/plain'

/* 내비 지도는 **`apps/web/lib/ia.ts` 가 정본이다**(라우트 정본이기도 하다 — 그 파일 머리말).
 * 여기서 두 번째 목록을 적지 않는다: 탭이 하나 늘면 두 자리가 갈리고, 그러면 한 자리는
 * 반드시 낡는다(이 리포가 그 사고를 다섯 번 겪었다 — 뿌리 `CLAUDE.md`).
 *
 * ⬜ `?v=` 속탭 일곱(`scan/ta?v=bars` 따위)은 **아직 하위 탭으로 올리지 않았다** — 브리프가
 *    「기존 섹션·하위 탭 구조를 유지」라 적었다. 올리는 것은 `lib/ia.ts` 의 `subs` 에
 *    일곱 줄을 더하는 일이고 **오너 결정**이다(`reports/phase2.md`).
 */
/* 다른 화면 **안으로 들어간** 화면 — 하위 탭에서 뺀다. 주소는 살아 있고(리다이렉트)
 * `lib/ia.ts` 는 **안 고친다**: 그 파일은 옛 앱(:3177)의 내비 정본이기도 해서 거기서 지우면
 * 옆 세션의 화면이 같이 사라진다. 이 앱의 내비에서만 숨긴다.
 *
 *   `curve/factor` → `curve/curve`  [OWNER 2026-11-16] 「PCA 를 커브 칸에」
 *   `cal/auction`  → `cal/moef`     [OWNER 2026-11-17] 「원화입찰·발행통계·미 입찰 이런거
 *   `cal/issuance` → `cal/moef`      다 기재부랑 한국은행에 넣기로 했었잖아 … 여기서는
 *   `cal/ust`      → `macro/ust`     이번주/기재부/한국은행 으로 정리」
 *                                    (미 입찰은 오너 답으로 **매크로 섹션**으로 갔다)
 *   `cal/policy`   → `macro/policy` [OWNER 2026-11-17] 「**정책이랑 결정이력 칸도 없애고**」
 *   `cal/decisions`→ `macro/mpc`     — 한 번은 「남긴다」였는데 **곧바로 뒤집었다.**
 *                                     겹치는 화면이 매크로에 이미 넷이다(정책·FOMC·
 *                                     금통위·금통위 원장) ⇒ 캘린더는 **일정만** 답한다.
 *                                     ⚠ 주소는 살아 있다 — 내비에서만 뺐다. */
const MERGED_INTO: Record<string, string> = {
  'curve/factor': 'curve/curve',
  'cal/auction': 'cal/moef',
  'cal/issuance': 'cal/moef',
  /*  [OWNER 2026-11-23] 「Event Driven is absorbed into 이번 주 as the detail panel that
      opens when an indicator row is clicked」 — 탭이 넷에서 **셋**으로 준다. 주소는
      리다이렉트로 산다(`cal/event/page.tsx`). */
  'cal/event': 'cal/events',
  'cal/ust': 'macro/decomp',
  'cal/policy': 'macro/policy',
  'cal/decisions': 'macro/policy',
  //   [OWNER 2026-11-18] 「금이랑 산업 금속이랑 합치기」 — 금은 금속 화면의 한 묶음이다.
  'fx/gold': 'fx/metal',
  //   [OWNER 2026-11-18] 「줄였으면 줄인 거에 맞게」 — 오늘 커브와 그 이력은 같이 본다.
  'fx/basishist': 'fx/basis',
  'fx/ccy': 'fx/fx',
  'fx/reer': 'fx/fx',
  /*  ★★★ **FICC 가 하위 탭 둘이 됐다** [OWNER 2026-11-23 D7] — 「fx/basis, fx/metal,
      fx/ags become redirects」. 가리는 것은 **내비의 줄**이고 주소는 리다이렉트로 산다
      (`fx/{metal,ags}/page.tsx` → `/fx/commodity` · `fx/basis/page.tsx` → `/fx/fx`).
      ⚠ `fx/gold`·`fx/basishist` 는 **이미** 가려져 있었고(11-18) 그 둘의 목적지가
        이제 또 가려진 주소다 — 리다이렉트가 두 번 뛴다(`gold → metal → commodity`).
        브라우저는 따라가고 내비는 둘 다 안 보인다. */
  'fx/metal': 'fx/commodity',
  'fx/ags': 'fx/commodity',
  'fx/basis': 'fx/fx',
  /*  GLOBAL — **둘만 남는다** [OWNER 2026-11-23]: `Rates`(=`macro/global`) 와
      `Policy & Macro`(=`macro/policy`). 열둘이 둘이 됐고 **화면은 하나도 안 없어졌다** —
      주소는 리다이렉트로 살고(`macro/<옛>/page.tsx`) 내비에서만 가려진다.
      ⚠ 메가 메뉴(`_shell/meta.ts::MENU_DOORS.macro`)의 `covers` 와 **같은 묶음**이어야
        한다. 한쪽만 고치면 메뉴에 살아 있는 문이 없는 탭을 가리킨다.
      ⚠ 리베이스(2026-11-24): 옛 GLOBAL 다섯 문의 줄 둘(`macro/ind`→`macro/dash` ·
        `macro/fin`→`macro/korea`)을 **목적지만** 갈았다 — 그 둘이 이제 둘 다
        `macro/policy` 로 간다. 중간 주소를 거치게 두면 리다이렉트가 두 번 뛴다. */
  'macro/dash': 'macro/policy',
  'macro/ind': 'macro/policy',
  'macro/korea': 'macro/policy',
  'macro/fin': 'macro/policy',
  'macro/moves': 'macro/global',
  'macro/fomc': 'macro/policy',
  'macro/mpc': 'macro/policy',
  'macro/mpclog': 'macro/policy',
  'macro/decomp': 'macro/policy',
  'macro/ust': 'macro/policy',
  /*  NEWS 문 셋 [OWNER 2026-11-18] — 속보 · 아카이브 · 원천.
      `registry`·`watch` 는 「어디서 받아오고 어디가 막혔나」의 같은 토막이라 `feeds` 로 든다. */
  /*  [OWNER 2026-11-20] 2단계 — 원천 묶음은 **FIX › 대사**로 갔다(운영/QA). 셋 다 그리로. */
  'news/registry': 'admin/data-status',
  'news/watch': 'admin/data-status',
  'news/feeds': 'admin/data-status',
}

/* **없앤** 화면 — 옮겨 간 곳이 **없다**. 위 `MERGED_INTO` 와 자리는 같지만 뜻이 다르다.
 *
 * ★★★ 되보내지 **않는다**(404). 「내용이 옮겨 갔으면 307」의 뒤집힌 짝이고, `ia.ts` 가
 *   `scan/screener`·`scan/backtest` 를 없앨 때 적어 둔 그 규율이다 — 대신할 화면이
 *   없는데 되보내면 받는 쪽이 「그게 이것인가 보다」로 읽힌다.
 * ⚠ `lib/ia.ts` 는 **안 고친다** — 옛 앱(:3177)의 내비 정본이라 거기서 지우면 쓰는 사람
 *   화면이 같이 사라진다. 이 앱의 내비에서만 뺀다.
 *
 *   `scan/ta` — Rule Test 탭 넷(규칙 테스트·지표·일봉·분봉) [OWNER 2026-11-23]
 *     「The Rule Test tab is removed from SCAN」. SCAN 이 **셋**으로 준다(RV·MR·Momentum).
 *     지표 원장 셋은 안 죽었다 — **FIX › 대사**가 그대로 그린다(`_TaAudit.tsx` 를 거기로
 *     옮겼다). 같이 사라진 것은 「지표 N종 — 지금 자리」 표와 일봉·분봉 캔들이다.
 */
/*  상단 내비에서만 내린 하위 탭 — 주소·화면·가드는 그대로다(되보냄도 필요 없다).
 *  `curve/rates` 는 하루 목록 밖이라 여기서 내려 **매일 쓰는 탭만 남긴다**.
 *  ★ `scan/mr` 은 **되살렸다** [OWNER 2026-12-16] — 75ab124b 가 내비에서만 내렸고
 *    `/scan/mr` 은 그동안도 200 이었다. 되살리니 `check_screens` 가 재는 주소가
 *    62 에서 63 으로 돌아온다(그 커밋이 적어 둔 수다). */
const REMOVED = new Set(['scan/ta', 'curve/rates'])

/* 하위 탭의 **이름** — 화면이 합쳐져 옛 이름이 더는 맞지 않는 자리만 덮는다.
 * ⚠ `lib/ia.ts` 는 안 고친다(옛 앱의 내비 정본). 열쇠는 `섹션/하위` 다.
 */
const SUB_LABEL: Record<string, string> = {
  /*  ★★★ **FICC·GLOBAL 의 하위 탭은 영어 둘씩이다** [OWNER 2026-11-23 D7]: 「All FICC /
      GLOBAL sub tab names, panel titles, column heads and series names are short
      English. Other tabs unchanged.」 상단 열하나와 달리 **하위 탭까지** 영어인 것은
      이 둘뿐이고, 머리말 ⬜ 의 「하위 탭은 아직 한국어다」는 이 둘에 한해 풀렸다.
      ⚠ 다른 탭의 하위 이름은 **그대로 한국어**다. 이 표가 탭 둘만 영어로 만드는
        자리이고, 아래 `LABEL` 표(상단 열하나)와 **다른 층**이다. */
  /*  ★★★ **넷이 한글이 됐다** [OWNER 2026-11-30] — 「FICC, GLOBAL and ORDERBOOK use
      Korean to the same degree as the other tabs」가 **위 D7 을 대체한다.** 그 결정이
      가리킨 것은 하위 탭 이름도 포함이고, 정본은 `docs/LABEL_RULE.md` §2 다.
      ⚠ 이 넷은 **메뉴의 문**(`_shell/meta.ts::MENU_DOORS`)과 **같은 글자**여야 한다 —
        한쪽만 고치면 메뉴의 문이 없는 탭을 가리킨다(그 파일 머리말의 그 경고다).
        그래서 `MENU_DOORS` 와 `MENU_COPY` 의 열쇠도 같은 커밋에서 같이 간다. */
  'fx/fx': '환율',
  'fx/commodity': '원자재',
  'macro/global': '금리',
  'macro/policy': '정책과 거시',
  /*  ⚠ **죽은 글자 셋은 안 세운다**(리베이스 2026-11-24): `fx/metal` 「금속」 ·
      `macro/dash` 「세계 지표」 · `macro/decomp` 「미 금리」. 세 주소가 모두 위
      `MERGED_INTO` 에 있어 **내비에 안 서므로** 이름이 쓰일 자리가 없다. 두 레인이
      각자 제 쪽 둘을 지웠고, 합치면서 셋 다 뺐다 — 남겨 두면 다음 사람이 「어디에
      쓰이나」를 찾다 못 찾는다. */
  'news/feeds': '원천',
  /*  ★★★ **`이번 주` → `경제지표`** [OWNER 2026-12-02] 「The first sub-tab label becomes
      "경제지표" (was 이번 주). **Keep the route.**」 — 주소는 `cal/events` 그대로다
      (옛 주소 `cal/event` 의 되보내기도 그대로 산다).
      ⚠ 이 글자는 **`_shell/meta.ts::MENU_COPY` 의 열쇠와 같아야 한다** — 한쪽만 고치면
        열쇠가 안 맞아 `ia.ts` 의 긴 `what` 이 서고, 그러면 그 표가 막으려던 **두 줄
        메뉴**가 돌아온다(그 파일 머리말의 ⚠). 둘이 **같은 커밋**에서 간다.
      ★ `ia.ts` 는 안 고친다 — 옛 앱(:3177) 내비의 정본이라 거기서 바꾸면 쓰는 사람
        화면의 글자가 같이 바뀐다(이 표가 있는 까닭). */
  'cal/events': '경제지표',
}

/* 상단 탭의 **이름** — [OWNER 2026-11-17] 「이런건 다 영어로 ㅇㅇ, FX/원자재는 > FICC로,
 * 운영은 FIX로, 매크로는 GLOBAL로」.
 *
 * ★ 셋은 오너가 글자를 **직접** 정했다(FICC · FIX · GLOBAL) — 뜻이 바뀐 이름이라
 *   번역이 아니다. 나머지 여덟은 그 셋과 같은 꼴(대문자)로 맞춘 것이고, 바꾸려면
 *   **이 표 한 줄**이다.
 * ⚠ `lib/ia.ts` 는 안 고친다 — 옛 앱(:3177)의 내비 정본이라 거기서 바꾸면 쓰는 사람
 *   화면의 글자가 같이 바뀐다. 이 앱의 내비에서만 갈아 끼운다.
 * ⬜ **하위 탭은 아직 한국어다** — 오너가 가리킨 것은 상단 열하나다. */
const LABEL: Record<string, string> = {
  home: 'HOME',
  today: 'TODAY',
  curve: 'CURVE',
  scan: 'SCAN',
  risk: 'SCENARIO',
  flow: 'FLOW',
  cal: 'CALENDAR',
  macro: 'GLOBAL',
  fx: 'FICC',
  news: 'NEWS',
  admin: 'FIX',
}

/* 다른 섹션으로 **옮겨 온** 화면 — `ia.ts` 에는 아직 없다(거기 더하면 옛 앱의 내비에
 * 죽은 주소가 선다). 이 앱의 내비에만 더한다. 옮긴 자리의 끝에 붙인다. */
const ADDED: Record<string, {id: string; label: string; what?: string}[]> = {
  /*  [OWNER 2026-11-18] 장전과 **아카이브**는 두 화면이다(옛 판은 한 화면의 탭 둘).
      아카이브는 `library` 템플릿이라 제 주소가 있어야 거르개·찾기가 주소에 남는다. */
  today: [
    {
      id: 'archive',
      label: '아카이브',
      what: '지난 브리프 · 달로 거르고 제목·주제로 찾는다',
    },
  ],
  //   `what` 은 메가 메뉴의 부제다 — `ia.ts` 의 다른 하위 탭들과 같은 자리.
  /*  ⛔ **`cal` 의 Event Driven 을 뺐다** [OWNER 2026-11-23] — 지표 줄을 누르면 「이번 주」
      안에서 그 반응 판이 선다. 탭 넷이 **셋**이 됐고 주소는 `MERGED_INTO` 와 리다이렉트가
      받는다. [OWNER 2026-11-17] 이 이 칸을 만든 까닭(「지표 서프라이즈만 따로」)은 그대로고,
      **자리만** 탭에서 패널로 옮겼다. */
}

/* 상단 탭 **한 자리를 갈아 끼운다** — [OWNER 2026-11-24] 「NEWS 자리에 ORDERBOOK」.
 *
 * ★★★ **화면 파일을 하나도 지우지 않는다.** `/news/live`·`/news/archive` 는 그대로 돌고
 *   `/news/{feeds,watch,registry}` 는 전부터 `/admin/data-status?v=recon`(FIX › 대사) 로
 *   보내던 리다이렉트다. **내비에서만** 빠진다 — 404 로 떨어뜨리면 쓰는 사람이
 *   「없어졌다」와 「옮겼다」를 구별 못 한다(이 리포가 GLOBAL 을 합칠 때 그 조각을
 *   빼먹어 일곱이 404 였던 기록이 `layout.tsx` 머리말에 있다).
 * ★ 되돌리려면 **이 표를 지우면 된다** — 그래서 `LABEL.news` 와 `MENU_COPY['news/…']` 도
 *   남겨 뒀다. 지우면 되돌리는 일이 한 줄이 아니게 된다.
 * ⚠ `ia.ts` 는 안 고친다(옛 앱 :3177 의 내비 정본). 이 앱의 내비에서만 갈아 끼운다.
 * ⬜ ORDERBOOK 화면 자체는 **다른 레인의 명세**다. 이 판에서는 빈 화면 하나다 —
 *    패널을 지어내지 않는다.
 */
const SWAP: Record<string, NavSection> = {
  news: {
    id: 'orderbook',
    label: 'ORDERBOOK',
    asks: '호가와 체결이 어디에 쌓여 있나',
    href: '/orderbook',
    subs: [],
  },
}

const SECTIONS: NavSection[] = IA.map((tab) => {
  /*  ★ `what`(그 화면이 무엇인가 한 줄)과 `asks`(섹션이 답하는 물음)를 **같이 넘긴다** —
      메가 메뉴의 부제와 표지 카드 제목이 그 글이다. 글을 새로 쓰지 않는다.
      ⚠ 그 글은 **소스를 읽는 사람**을 위해 `**강조**` 를 쓴다. 화면에 그대로 내보내면
        사용자에게는 그냥 별표다 — 실측 2026-11-17: 메뉴를 띄운 뒤 ECON 줄의
        「**다섯 나라 × 지표 13**」이 **58화면 전부**에 보였다(패널 마크업이 어느 화면에나
        들어 있다). ⇒ 여기서 벗긴다. `ia.ts` 는 옛 앱의 정본이라 안 고친다. */
  const subs = [
    ...tab.subs
      .filter((s) => !MERGED_INTO[`${tab.id}/${s.id}`] && !REMOVED.has(`${tab.id}/${s.id}`))
        .map((s) => ({
        id: s.id,
        label: SUB_LABEL[`${tab.id}/${s.id}`] ?? s.label,
        what: plain(s.what),
      })),
    ...(ADDED[tab.id] ?? []),
  ].map((s) => ({
    id: s.id,
    label: s.label,
    what: plain(s.what),
    href: `/${tab.id}/${s.id}`,
  }))
  /* 상단 탭은 **남아 있는 첫 하위**로 간다 — 숨긴 화면으로 보내면 들어가자마자 튕긴다. */
  return {
    id: tab.id,
    label: LABEL[tab.id] ?? tab.label,
    asks: plain(tab.asks),
    href: subs[0]?.href ?? `/${tab.id}`,
    subs,
  }
}).map((s) => SWAP[s.id] ?? s)

export default function ShellLayout({children}: {children: React.ReactNode}) {
  return <Shell sections={SECTIONS}>{children}</Shell>
}
