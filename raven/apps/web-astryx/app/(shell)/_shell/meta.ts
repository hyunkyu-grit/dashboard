import {
  ArrowsRightLeftIcon,
  BeakerIcon,
  CalendarDaysIcon,
  CalendarIcon,
  CurrencyDollarIcon,
  GlobeAltIcon,
  MagnifyingGlassIcon,
  NewspaperIcon,
  QueueListIcon,
  PresentationChartLineIcon,
  Squares2X2Icon,
  WrenchScrewdriverIcon,
} from '@heroicons/react/24/outline'
import type {ComponentType, SVGProps} from 'react'

/* 상단 탭 **열하나의 메뉴 설정** — 「메뉴 하나를 더하려면 여기 한 줄」.
 *
 * 들어 있는 것: 아이콘 · 표지 그림 파일 · 표지 카드의 한 줄 · **메뉴에 쓸 짧은 글**.
 * 들어 **있지 않은** 것: 이름(`LABEL`, `layout.tsx`) · 하위 탭의 이름과 주소
 * (`lib/ia.ts`). **같은 값을 두 자리에 적지 않는다.**
 *
 * ★ 아이콘 자는 `@heroicons/react` — 템플릿(`shell-top-nav`)이 쓰는 그것이다.
 * ★ 표지 그림은 **오너가 그려 준 SVG 여덟**(`public/menu-art/`)이다 [OWNER 2026-11-18].
 *   섹션 자가 아니라 **이름표(LABEL)로 짝지었다** — 배열 순서에 기대지 않는다.
 *   ⚠ 그 전까지 쓰던 기하 삽화(`GeometricArt`)와 개발용 미리보기(`app/dev-art`)는 **지웠다** —
 *     자리를 메우려고 짓던 것이고 진짜 그림이 왔으니 둘 벌을 둘 까닭이 없다.
 */
export type SectionMeta = {
  icon: ComponentType<SVGProps<SVGSVGElement>>
  /** `public/menu-art/` 의 파일 이름. 메가 메뉴가 없는 섹션은 **없다**. */
  art?: string
  /** 표지 카드의 설명 — **한 줄**. 무엇을 보는 자료인지만 적는다(홍보 문구 금지). */
  blurb: string
}

export const SECTION_META: Record<string, SectionMeta> = {
  home: {icon: Squares2X2Icon, blurb: '금리 · 크레딧 · 환율 · 원자재'},
  today: {icon: CalendarDaysIcon, blurb: '장 전 · 장중 · 마감'},
  curve: {
    icon: PresentationChartLineIcon,
    art: 'menu-curve.svg',
    blurb: '국고 · IRS · 선물 · 스프레드',
  },
  scan: {
    icon: MagnifyingGlassIcon,
    art: 'menu-scan.svg',
    //   카드가 여는 셋을 그 이름 그대로 적는다 — `기술지표`는 내비에 없다.
    blurb: 'RV · MR · Momentum',
  },
  risk: {
    icon: BeakerIcon, //   SCENARIO — 「쇼크를 돌려 본다」라 실험 자다
    art: 'menu-scenario.svg',
    blurb: '북 손익과 금리 경로',
  },
  flow: {
    icon: ArrowsRightLeftIcon,
    art: 'menu-flow.svg',
    blurb: '주체별 매매 · 보유 · 대차',
  },
  cal: {
    icon: CalendarIcon,
    art: 'menu-calendar.svg',
    blurb: '이번 주 · 기재부 · 한국은행',
  },
  macro: {
    icon: GlobeAltIcon,
    art: 'menu-global.svg',
    blurb: '5개국 커브 · 정책 · 지표',
  },
  fx: {
    icon: CurrencyDollarIcon,
    art: 'menu-ficc.svg',
    blurb: '환율 · 원자재 · 베이시스',
  },
  /*  ★★★ **NEWS 자리에 ORDERBOOK 이 선다** [OWNER 2026-11-24]. `news` 줄은 **남긴다** —
      `/news/live`·`/news/archive` 주소가 살아 있고(내비에서만 빠졌다) 그 화면이 이 표를
      읽는다. 지우면 그 둘이 아이콘 없이 선다. */
  news: {icon: NewspaperIcon, art: 'menu-news.svg', blurb: '실시간 · 보관 · 원천'},
  //   호가 사다리 — 줄이 쌓인 모양이 그 자다. 표지 그림은 아직 없다(메가 메뉴도 없다).
  orderbook: {icon: QueueListIcon, blurb: '호가 · 체결 · 잔량'},
  admin: {icon: WrenchScrewdriverIcon, blurb: '덤프 · 원천 · 예약작업'},
}

/* 메뉴 항목의 **짧은 글** [OWNER 2026-11-18].
 *
 * 규칙: 메뉴 폭에서 **한 줄**(한글 22자 안쪽) · 토막 **셋까지** · 가운뎃점으로 가른다 ·
 * 줄표·괄호·`×`·`Δ`·`↔`·`→` 없음 · 문장이 아니라 **이름씨**로.
 *
 * ★★★ 왜 `lib/ia.ts` 의 `what` 을 **안 고치나.** 그 글은 **인수인계 문서**(`/docs/<섹션>`)가
 *   읽는 자리이고 거기서는 「섹터 일곱 × 만기 · 등급 커브 단면 · 벌어짐(DTS) · 변화 순위」
 *   처럼 **자세할수록 좋다**. 메뉴는 한 줄이어야 하고 문서는 다 적어야 한다 — 쓰임이 다르면
 *   글도 다르다. 그래서 **덮어쓰는 표**를 여기 두고 `ia.ts` 는 그대로 둔다.
 * ⚠ 열쇠가 `섹션/이름` 인 까닭: **이름이 겹친다**(「커브」가 CURVE 에도 GLOBAL 에도 있고
 *   둘은 다른 글이다). 순서가 아니라 **이름으로** 짝짓는다.
 * ⚠ 여기 없는 항목은 `ia.ts` 의 `what` 이 그대로 선다(그러면 길어서 두 줄이 된다) ⇒
 *   화면을 더하면 **이 표에도 한 줄**을 더한다. 빠진 자리는 `tools/check_menu.py` 가 센다.
 */
export const MENU_COPY: Record<string, string> = {
  //  ── CURVE ───────────────────────────────────────────────────────────────
  'curve/커브': '기간별 커브 비교 · 변화',
  'curve/금리': '국고 · IRS · 선물 수준과 변화',
  'curve/스프레드': '커브 · 플라이 · 스왑스프레드',
  'curve/크레딧': '섹터 · 등급 커브 · DTS',
  'curve/변동성': '실현 변동성 · 분포 · 만기 단면',
  //  ── SCAN ────────────────────────────────────────────────────────────────
  'scan/RV': '크레딧 싼 쪽 · 비싼 쪽',
  'scan/MR': '밴드 이탈 · z · %B',
  'scan/Momentum': '추세 신호 · 테너별 룩백',
  /*  ⛔ `scan/Rule Test` 줄을 **지웠다**(2026-11-25). 그 화면은 `layout.tsx::REMOVED` 가
      내비에서 뺀 뒤로 메뉴에 설 자리가 없고, 글자만 남아 다음 사람이 「탭이 넷인가」로
      읽는다 — `layout.tsx` 가 GLOBAL·FICC 의 죽은 열쇠를 지울 때 적은 그 까닭이다.
      ⚠ `news/*` 줄 다섯은 **남긴다** — 그쪽은 주소가 살아 있고 `LABEL.news` 와 짝이라
        되돌리기가 한 줄이다(`layout.tsx::SWAP` 머리말). 이쪽은 되돌릴 화면이 없다. */
  //  ── SCENARIO ────────────────────────────────────────────────────────────
  'risk/백테스트': '누적 손익 · 낙폭 · 손익 분해',
  'risk/시뮬레이션': '금리 경로 4종 · 북 재평가',
  //  ── FLOW ────────────────────────────────────────────────────────────────
  'flow/수급': '주체별 포지션 · 누적 · 백분위',
  'flow/보유 · 대차': '주체별 보유 · 대차잔량',
  //  ── CALENDAR ────────────────────────────────────────────────────────────
  //  ★ 열쇠는 `layout.tsx::SUB_LABEL` 이 덮은 뒤의 글자다 — 2026-12-02 에 `경제지표`가 됐다.
  //    부제도 같이 좁혔다: 입찰과 한은 운영은 이 탭에 없다(MECE · 주인은 기재부·한국은행).
  'cal/경제지표': '지표 발표 · 정책 회의 · 과거 반응',
  'cal/기재부': '국고채 입찰 · 발행 · 교환',
  'cal/한국은행': '통안채 입찰 · RP · 유동성',
  'cal/Event Driven': '지표 서프라이즈와 금리 반응',
  /*  ── GLOBAL — **둘만** [OWNER 2026-11-23] ──────────────────────────────
      열쇠는 `섹션/이름` 이고 그 이름은 **`layout.tsx::SUB_LABEL` 이 덮은 뒤의 글자**다.
      ★★★ **2026-11-30 에 그 글자가 한글이 됐다** [OWNER] — 「FICC, GLOBAL and ORDERBOOK
        use Korean to the same degree as the other tabs」가 D7 을 대체했다 ⇒ **이 열쇠
        넷도 같이 간다.** 안 고치면 열쇠가 안 맞아 `ia.ts` 의 긴 `what` 이 서고, 그러면
        이 표가 막으려던 **두 줄 메뉴**가 그대로 돌아온다(머리말의 그 ⚠).
      ⚠⚠ **이것을 세어 주는 자가 없다.** 아래 머리말이 `tools/check_menu.py` 를 가리키는데
        그 파일이 **리포에 없다**(찾았다). 주석에 이름만 있는 가드는 **없는 가드보다 나쁘다** —
        다음 사람이 그 이름을 믿는다. ⇒ `docs/SHARED_QUEUE.md` #28 에 올렸다. */
  'macro/금리': '다섯 커브 · 한국 대비 스프레드',
  'macro/정책과 거시': '정책 경로 · 시장 반영 · 거시',
  //  ── FICC ────────────────────────────────────────────────────────────────
  /*  ★ FICC 는 하위 탭이 **둘**이다 [OWNER 2026-11-23] ⇒ 열쇠도 그 이름이고, 그 이름은
      **2026-11-30 에 한글이 됐다**(위 ★★★). 앞 판의 여덟 줄(달러원·통화·실효환율·CRS·
      베이시스 이력·유가·금속·농산물)은 그 화면들이 둘로 합쳐지며 **쓰이지 않는다**. */
  'fx/환율': '원화 · 주요 통화 · 단기 · 자금',
  'fx/원자재': '에너지 · 금속 · 농산물 · 지수',
  //  ── NEWS ────────────────────────────────────────────────────────────────
  'news/속보': '해외 주요 기사 · 번역',
  'news/피드': '피드별 수집 현황',
  'news/아카이브': '범주 · 태그 · 기간 검색',
  'news/감시 원천': '원천별 수집 상태',
  'news/레지스트리 · 탐사': '원천 등록 · 판정',
}

/* 메뉴의 **문** — 항목이 많은 섹션에서 메가 메뉴가 여는 자리를 추린다 [OWNER 2026-11-18]
 * 「GLOBAL과 FICC에 내용들이 좀 많은데 **4~6 항목으로 줄일 수 있겠니?**」.
 *
 * ★★★ **화면은 하나도 안 없앤다.** 섹션에 들어가면 그 아래 탭 줄(`TabList`)이 **여전히
 *   열둘·아홉을 다 들고 있다** — 메가 메뉴는 「색인」이 아니라 **「먼저 열 문」**이다.
 *   그래서 이 표는 주소를 **가리기만** 하고 `lib/ia.ts` 도 라우트도 안 건드린다.
 * ★ 문 하나가 **여러 화면을 대표한다**(`covers`). 설명은 그 묶음이 무엇인지 적는다.
 * ⚠ 여기 없는 섹션은 **하위 전부**가 그대로 선다(CURVE 다섯 · SCAN 넷처럼 원래 적은 곳).
 * ⚠ 되돌리려면 그 섹션의 줄을 지우면 된다 — 한 줄이다.
 */
export type MenuDoor = {
  /** 문에 적히는 이름. 화면 이름과 **다를 수 있다**(묶음 이름이라서). */
  label: string
  /** 문을 열면 가는 화면의 자(`lib/ia.ts` 의 하위 자). */
  to: string
  /** 한 줄 설명 — `MENU_COPY` 와 같은 규칙. */
  desc: string
  /** 이 문이 **대표하는** 화면들. 수를 세고 짝이 맞는지 검사기가 본다. */
  covers: string[]
}

export const MENU_DOORS: Record<string, MenuDoor[]> = {
  /*  GLOBAL — **문 둘** [OWNER 2026-11-23]. 다섯이 둘이 됐고 `covers` 가 열둘을 다 덮는다
      (`layout.tsx::MERGED_INTO` 와 **같은 묶음**이어야 한다 — 한쪽만 고치면 메뉴의 문이
      없는 탭을 가리킨다).
      ★★★ 이름·설명이 **한글이 됐다** [OWNER 2026-11-30] — D7 의 「영어」가 대체됐다.
        문의 이름은 **하위 탭 이름과 같은 글자**여야 한다(`layout.tsx::SUB_LABEL`). */
  macro: [
    {
      label: '금리',
      to: 'global',
      desc: '다섯 커브 · 한국 대비 스프레드',
      covers: ['global', 'moves'],
    },
    {
      label: '정책과 거시',
      to: 'policy',
      desc: '정책 경로 · 시장 반영 · 거시',
      covers: ['policy', 'fomc', 'mpc', 'mpclog', 'dash', 'ind', 'korea', 'fin', 'decomp', 'ust'],
    },
  ],
  /*  ★★★ **FICC 는 문이 둘이다** [OWNER 2026-11-23] — 다섯에서 둘로 줄었다.
      이름은 **하위 탭 이름과 같은 글자**이고(`layout.tsx::SUB_LABEL`) 2026-11-30 에
      **한글이 됐다**. `covers` 에 합쳐 들어간 주소를 **다 적는다** — 적지 않으면 그
      주소로 들어온 사람의 메뉴에서 어느 문도 켜지지 않는다. */
  fx: [
    {
      label: '환율',
      to: 'fx',
      desc: '원화 · 주요 통화 · 단기 · 자금',
      covers: ['fx', 'ccy', 'reer', 'basis', 'basishist'],
    },
    {
      label: '원자재',
      to: 'commodity',
      desc: '에너지 · 금속 · 농산물 · 지수',
      covers: ['commodity', 'metal', 'ags', 'gold'],
    },
  ],
}
