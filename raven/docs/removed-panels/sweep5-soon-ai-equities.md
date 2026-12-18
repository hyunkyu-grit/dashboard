# 개정 5 — AI › 준비 중 · Equities › 준비 중

[OWNER 2026-11-03] 「**Equities · DART · AI 는 칸만 만들어두고 안 하기로**」 ·
「**더 극단적으로 깎아라, 아직 투박하다**」

## 왜 뺐나

두 화면이 「무엇이 없는지」를 표와 문단으로 **3,000자씩** 적고 있었다. 코이핀의 빈 상태
(`compare/peer`)와 404(`/cm`)는 둘 다 **제목 한 줄 + 설명 한 문장 + 끝**이다. 칸만 만들어
두기로 한 탭이 리포에서 가장 긴 글을 들고 있는 것은 앞뒤가 안 맞는다.

실측(`scratchpad/count_crude.py`, 2026-11-04): `ai/soon` 설명줄 **18** · `equities/soon` **17**.
코이핀 `sprd` 는 보이는 범위에 **0**.

## 뺀 것

| 화면 | 뺀 패널 | 뺀 파일 |
|---|---|---|
| `ai/soon` | 범위의 경계(3줄) · 전제 코퍼스 표(15일) · 언젠가 들어올 것(4) · 원천 열 이름(4) · 먼저 가려야 하는 것(6) | `apps/web/lib/ai.ts` |
| `equities/soon` | 언젠가 들어올 것(4) · 원천 이 PC 실측(4) · 먼저 가려야 하는 것(6) | `apps/web/lib/equities.ts` |

화면에 남은 것은 `EmptyState` 한 벌(제목 한 줄 + 한 문장 + 올 자료)뿐이다.

⚠ **되돌리는 것은 오너 결정이다.** 뺀 까닭은 「자료가 틀려서」가 아니라 「칸만 만들어
두기로 했는데 화면이 숙제 목록이 돼 있어서」다. 아래 수는 **2026-11-02 실측**이고
그날 이후로 다시 세지 않았다 — 되살릴 때는 먼저 다시 세라.

---

## 1. `apps/web/lib/ai.ts` — 원문 전체

```ts
/* AI 탭 — [OWNER 2026-11-02] 「빈 탭 만들고 SOON 처리」.
 *
 * ── ★ 먼저 범위를 가른다. 이게 이 파일에서 가장 중요한 줄이다 ───────────────────
 * 리포 문서 둘이 「AI 채팅」을 범위 밖으로 못 박았다:
 *   · `CLAUDE.md` 하지 않는다 — 「앱(Capacitor) · 공개판(kfi-public) · AI 채팅 — 전부 범위 밖」
 *   · `PLAN_argus_build_2026-11-02.md` §6 — 「AI 채팅 — 0. 남의 입력이 모델에 들어가면
 *     제3자 서비스」 (같은 말이 `DESIGN_argus_IA-MECE` §4 에도 있다)
 * 그런데 `lib/ia.ts` 의 이 탭은 채팅이 아니다 — 「내러티브 묶기(기사 → 인과 → 시나리오) ·
 * 질의 · 요약」이다. 둘을 안 가르면 두 방향으로 틀린다: 범위 밖인 채팅을 짓거나,
 * 「AI 는 범위 밖」이라 읽고 탭째로 지운다. **채팅은 닫혔고 묶기·요약은 SOON 이다.**
 * 「질의」 한 낱말만은 채팅과 경계가 붙어 있어서, 남의 입력이 모델에 들어가지 않는 구조를
 * 먼저 정하지 않으면 못 짓는다.
 *
 * ── 전제가 실제로 얼마나 모였나 (2026-11-02 실측) ──────────────────────────────
 * `lib/ia.ts` 가 이 탭의 전제를 「뉴스 센티멘트가 먼저 쌓여야 성립」이라고 적었다. 그래서
 * 수집물을 직접 열어 셌다. 셋이 나왔고 셋 다 전제가 아직 안 찼다고 말한다:
 *   ① 톤 점수 열이 **어디에도 없다** — 국내 12열 · 해외 16열에 감성·톤 열이 0 이다.
 *   ② 해외 코퍼스가 **5일**이다(아침 자동 실행이 2026-10-30 에 켜졌다).
 *   ③ 해외 2,269건 중 금리·경제 **관련은 228건(10%)** 이다. 일별 16~70건이다.
 *
 * ── 규율 ───────────────────────────────────────────────────────────────────────
 * 센 날과 안 센 날을 섞지 않는다 — 파일이 없는 날은 0 이 아니라 `null` 이다.
 * (토 · 일은 국내 브리프가 돌지 않고 해외 수집만 돈다. 0 으로 적으면 「그날 기사가 없었다」가
 * 된다.)
 */

import { findScreen } from './ia'

/** 화면 지도가 적어 둔 「무엇」과 「어디서」. 베껴 적지 않고 정본에서 읽는다. */
export const SCREEN = findScreen('ai', 'soon')?.screen ?? null

/** 하루치 코퍼스. **못 잰 칸은 `null`** — 그날 그 파일이 없다는 뜻이고 0 이 아니다. */
export type CorpusDay = {
  /** YYYY-MM-DD. */
  day: string
  /** 토 · 일이면 참 — 국내 브리프가 안 돈다. */
  weekend?: boolean
  /** 국내(벤더 단말 단말) 기사 수. */
  domestic: number | null
  /** 해외 수집 건수(13개국 정론지). */
  global: number | null
  /** 그중 금리 · 경제 관련으로 표시된 건수. */
  relevant: number | null
  /** 그날 읽은 피드 수. */
  feeds: number | null
}

/* ── 실측 원장 (2026-11-02, 파일을 직접 열어 셌다) ──────────────────────────────
 * 국내: `02_apps/imx-brief/data/<YYYYMMDD>/articles.json` 의 `articles` 길이
 * 해외: 같은 폴더 `global_raw.json` 의 `items` 길이 · `relevant` 참인 것 · `feeds` 길이
 */
export const CORPUS: CorpusDay[] = [
  { day: '2026-10-15', domestic: 44, global: null, relevant: null, feeds: null },
  { day: '2026-10-16', domestic: 47, global: null, relevant: null, feeds: null },
  { day: '2026-10-19', domestic: 92, global: null, relevant: null, feeds: null },
  { day: '2026-10-20', domestic: 62, global: null, relevant: null, feeds: null },
  { day: '2026-10-21', domestic: 82, global: null, relevant: null, feeds: null },
  { day: '2026-10-22', domestic: 76, global: null, relevant: null, feeds: null },
  { day: '2026-10-23', domestic: 124, global: null, relevant: null, feeds: null },
  { day: '2026-10-26', domestic: 101, global: null, relevant: null, feeds: null },
  { day: '2026-10-27', domestic: 77, global: 542, relevant: 44, feeds: 27 },
  { day: '2026-10-28', domestic: 93, global: null, relevant: null, feeds: null },
  { day: '2026-10-29', domestic: 123, global: null, relevant: null, feeds: null },
  { day: '2026-10-30', domestic: 114, global: 580, relevant: 70, feeds: 27 },
  { day: '2026-10-31', weekend: true, domestic: null, global: 568, relevant: 69, feeds: 27 },
  { day: '2026-11-01', weekend: true, domestic: null, global: 374, relevant: 29, feeds: 27 },
  { day: '2026-11-02', domestic: 104, global: 205, relevant: 16, feeds: 19 },
]

/** 실측 합계. **화면이 더하지 않는다** — 여기 적힌 수는 파일을 세어 받은 값이다. */
export const CORPUS_TOTAL = {
  /** 국내 기사 — 13일분. */
  domestic: 1139,
  domesticDays: 13,
  /** 해외 수집 — 5일분. */
  global: 2269,
  globalDays: 5,
  /** 그중 관련 표시된 것. */
  relevant: 228,
  /** 저장된 파일에서 접힌 중복 건수. 접기는 렌더 때 일어나고 수집본에는 0 이다. */
  dupes: 0,
} as const

export type CorpusSource = {
  name: string
  summary: string
  counts: string
  /** 실측 열 이름. 추측한 이름을 넣지 않는다. */
  columns: string[]
  notes: string[]
}

export const SOURCES: CorpusSource[] = [
  {
    name: '02_apps/imx-brief/data/<YYYYMMDD>/articles.json',
    summary: '국내 — 벤더 단말 단말에서 긁은 기사 목록과 본문.',
    counts: '1,139건 · 13일 · 2026-10-15 ~ 2026-11-02 · 일별 44~124',
    columns: [
      'list_date',
      'list_time',
      'section',
      'corner',
      'headline',
      'tag',
      'related',
      'list_ts',
      'in_window',
      'match',
      'body',
      'title',
    ],
    notes: [
      '톤 · 감성 열이 없다. 열 12개 어디에도 점수가 없고, match 는 창 필터 결과이지 톤이 아니다.',
      '토 · 일에는 파일이 아예 없다(2026-10-31 · 11-01). 그날을 0 으로 세면 「기사가 없었다」가 되어 거짓이다.',
      'body 가 있어서 본문까지 읽을 수 있다 — 묶기(내러티브)에 제목만 쓸지 본문까지 쓸지는 아직 안 정했다. 글로벌 레인이 같은 선택을 한 판으로 재 봤고 무승부(3대2)라 현행 유지로 뒀다.',
    ],
  },
  {
    name: '02_apps/imx-brief/data/<YYYYMMDD>/global_raw.json',
    summary: '해외 — 13개국 정론지 피드 수집본.',
    counts: '2,269건 · 5일 · 2026-10-27 ~ 2026-11-02 · 관련 228건(10%)',
    columns: [
      'id',
      'cc',
      'media',
      'abbr',
      'section',
      'lang',
      'title',
      'summary',
      'link',
      'ts',
      'ts_known',
      'ts_future',
      'official',
      'relevant',
      'dupes',
      'scc',
    ],
    notes: [
      '톤 · 감성 열이 없다. official · relevant 는 참 · 거짓 표지이고 점수가 아니다.',
      'cc 는 피드의 나라이고 scc 는 기사의 주제 나라다 — 한 필드가 두 뜻을 지지 않게 더해 둔 것이다. 최근일 실측으로 cc 13종(AT BE CH ES FR GR IE IT JP NO TW UK US) · scc 19종(CN DE EU HK PT SG 가 더 붙는다).',
      'dupes 가 5일 전부 0 이다. 중복 접기는 수집본이 아니라 렌더에서 일어난다(brief/global_render.py 의 SAME_STORY = 0.34). 즉 이 파일을 그대로 묶으면 같은 사건이 여러 건으로 센다.',
      '2026-11-02 은 205건 · 피드 19 로 앞 나흘(542 · 580 · 568 · 374 · 피드 27)보다 작다. 코퍼스를 날 수로만 세면 안 되고 건수와 피드 수를 같이 봐야 한다.',
    ],
  },
  {
    name: '02_apps/imx-brief/data/<YYYYMMDD>/global_ko.json',
    summary: '해외 — 번역본. 기사 해시가 열쇠다.',
    counts: '최근일 6건',
    columns: ['<기사 해시>'],
    notes: [
      '번역 단위가 기사라 해시로 캐시된다 — 사용자 수와 무관하고 렌더에 모델 호출이 0 이다.',
      '6건뿐인 까닭은 고른 기사만 번역하기 때문이다. 묶기의 입력으로 쓰려면 번역본이 아니라 global_raw.json 쪽(205건)을 봐야 한다.',
    ],
  },
  {
    name: '02_apps/imx-brief/data/research.db',
    summary: '리서치 감시 — 표가 하나뿐이다.',
    counts: 'discovery 35행',
    columns: ['(표 1개: discovery)'],
    notes: [
      '표가 discovery 하나이고 35행이다. 화면 지도가 뉴스 › 아카이브의 원천으로 적은 것이 이 파일인데, 묶을 만한 양이 아직 아니다.',
      '톤 점수 표가 없다. 화면 지도가 적은 톤 원천(ydb.infonews_sentiment 3,664 · Mirae 채권분석 칼럼 감성점수)은 MariaDB 쪽이고 이 파일에 없다.',
    ],
  },
]

/** 언젠가 이 자리에 들어올 것. */
export const LANDING: { item: string; needs: string }[] = [
  {
    item: '내러티브 묶기 (기사 → 인과 → 시나리오)',
    needs: '같은 사건이 여러 날에 걸친 코퍼스. 지금 해외는 5일이고 일별 관련 기사가 16~70건이라 사건 하나가 안 끝난다',
  },
  {
    item: '요약',
    needs: '묶기의 출력. 묶기가 없으면 요약은 기사 한 건 요약이고, 그것은 이미 뉴스 탭이 한다',
  },
  {
    item: '질의',
    needs: '남의 입력이 모델에 들어가지 않는 구조. 이걸 정하기 전에는 범위 밖인 「AI 채팅」과 구별되지 않는다',
  },
  {
    item: '금리 반응과 겹쳐 보기',
    needs: '기사별 톤 점수. 국내 12열 · 해외 16열에 톤 열이 0 이라 뉴스 › 센티멘트가 먼저 서야 한다',
  },
]

/** 먼저 가려야 하는 것 — ①이 전제다. */
export const BLOCKERS: string[] = [
  '[OWNER 2026-11-02] 결정이 「빈 탭 만들고 SOON 처리」다. 그리고 문서 둘이 「AI 채팅」을 범위 밖으로 못 박았다 — 이 탭에서 열 수 있는 것은 채팅이 아니라 묶기 · 요약이다. 그 경계를 먼저 글로 확정해야 한다.',
  '톤 점수가 어디에도 없다. 수집물 두 벌의 열 12 · 16 에 감성 열이 0 이고, 화면 지도가 적은 톤 원천은 MariaDB 쪽이다 — 뉴스 › 센티멘트 화면이 먼저 서야 이 탭이 입력을 갖는다.',
  '해외 코퍼스가 5일이다. 아침 자동 실행이 2026-10-30 에 켜졌고 그 전에는 수집이 버튼에만 달려 있었다. 내러티브는 같은 사건이 여러 날에 걸쳐야 묶이는데 5일로는 사건 하나가 안 끝난다.',
  '관련 기사가 10% 다(2,269건 중 228건 · 일별 16~70건). 날 수가 차더라도 하루 묶을 거리가 이 정도면 「내러티브」가 아니라 「기사 몇 건」이다.',
  '중복 접기가 수집본에 안 반영돼 있다(dupes 5일 전부 0 · 접기는 brief/global_render.py 의 SAME_STORY = 0.34 에서 렌더 때 일어난다). 묶기는 접기의 상위 문제라, 아래가 수집본에 없으면 위가 같은 사건을 여러 번 센다.',
  '남의 입력(질의문)을 모델에 넣지 않는 구조를 안 정했다. 「질의」는 그 구조 없이는 범위 밖과 구별되지 않는다.',
]
```

## 2. `app/(shell)/ai/soon/page.tsx` — 화면에서 뺀 JSX 원문

```tsx
      <Panel span={2} title="범위의 경계 — 채팅은 닫혔고 묶기 · 요약은 아직이다" status="empty">
        <ul className="flex flex-col gap-1.5">
          <li className="text-body">
            리포 문서 둘이 「AI 채팅」을 범위 밖으로 못 박았습니다 — CLAUDE.md 의 「하지 않는다」
            절과 PLAN_argus_build_2026-11-02.md §6(「남의 입력이 모델에 들어가면 제3자
            서비스」). 같은 문장이 DESIGN_argus_IA-MECE §4 에도 있습니다.
          </li>
          <li className="text-body">
            이 탭에 화면 지도가 적은 것은 채팅이 아니라 내러티브 묶기(기사 → 인과 → 시나리오) ·
            질의 · 요약입니다. 즉 닫힌 것과 아직인 것이 다릅니다.
          </li>
          <li className="text-body">
            셋 중 「질의」만은 채팅과 경계가 붙어 있습니다. 남의 입력이 모델에 들어가지 않는
            구조를 먼저 정하지 않으면 그 한 칸은 범위 밖과 구별되지 않습니다.
          </li>
        </ul>
      </Panel>

      <Panel span={1} title="전제 — 뉴스 코퍼스가 얼마나 쌓였나 (2026-11-02 실측)" source={...}>
        <table className="sr-table">{/* CORPUS 15행 — 날짜 · 국내 기사 · 해외 수집 · 해외 관련 · 피드 */}</table>
        <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
          가운데점은 그날 그 파일이 없다는 뜻이고 0 이 아닙니다. 토 · 일에는 국내 브리프가 돌지
          않고 해외 수집만 돕니다. 해외 수집은 아침 자동 실행이 켜진 2026-10-30 전까지 버튼에만
          달려 있었고, 그래서 10-27 하루와 10-30 이후만 있습니다. 색은 쓰지 않았습니다 — 이
          수는 변화분이 아니라 세기입니다.
        </p>
      </Panel>

      <Panel span={2} title="언젠가 이 자리에 들어올 것" source={...}>
        <table className="sr-table">{/* LANDING 4행 — 들어올 것 · 무엇에 걸려 있나 */}</table>
      </Panel>

      <LineageRow>
      <Panel fold title="원천 — 열 이름까지 실측 (2026-11-02)" source="파일을 직접 열어 센 것">
        <ul>{/* SOURCES 4벌 — 이름 · 세기 · 열 이름 칩 · 메모 */}</ul>
        <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
          네 원천 어디에도 톤 · 감성 점수 열이 없습니다. 화면 지도가 톤 원천으로 적은
          ydb.infonews_sentiment 와 Mirae 채권분석 칼럼 감성점수는 MariaDB 쪽이고, 그것을 화면에
          올리는 일은 뉴스 › 센티멘트의 몫입니다.
        </p>
      </Panel>

      <Panel fold title="먼저 가려야 하는 것" status="empty">
        <ol>{/* BLOCKERS 6행 */}</ol>
      </Panel>
      </LineageRow>
```

`EmptyState` 의 `detail` 도 바뀌었다 — 뺀 글: `오너 결정이 「빈 탭 만들고 SOON 처리」입니다.
아래는 전제가 얼마나 찼는지의 실측입니다.`

---

## 3. `apps/web/lib/equities.ts` — 원문 전체

```ts
/* Equities 탭 — [OWNER 2026-11-02] 「빈 탭 만들고 SOON 처리」.
 *
 * ── 그래도 빈 화면에 무엇을 적나 ────────────────────────────────────────────────
 * 「준비 중」 넉 자만 두면 다음 사람이 **왜** 비었는지 모른다. 그러면 둘 중 하나가 된다 —
 * 아무도 안 열거나, 열어 보고 키부터 다시 찾는다. 이 리포에서 되풀이되는 결함이 정확히
 * 「제품 미열람」(있는 것을 안 열어 보고 다시 짓기)이라, 이 파일은 **이 PC 에 이미 있는 것을
 * 세어** 들고 있는다.
 *
 * ── 알아낸 것 (2026-11-02 실측) ────────────────────────────────────────────────
 * 화면 지도(`lib/ia.ts`)가 적은 원천 셋 중 둘은 **배관이 이미 돈다**. 다만 둘 다 과녁이
 * 채권이다:
 *   · OpenDART 클라이언트가 있다 — `02_apps/rawdata/src/dart.py`. 그런데 부르는
 *     엔드포인트가 `list.json`·`document.xml` 둘이고 공시 유형이 C002·C007(증권신고
 *     채무증권)이다. 주식 재무·회사코드·배당은 **안 부른다.**
 *   · KRX OpenAPI 수집기가 매일 돈다 — `03_data/collect/sources_kr.py::_krx`. 그런데
 *     경로가 `bon/kts_bydd_trd`·`bon/bnd_bydd_trd`·`drv/fut_bydd_trd` 셋이다. 주식은
 *     `sto/stk_bydd_trd` 로 **같은 모양**이라 어댑터를 새로 짤 일이 아니고 경로를 더할 일이다.
 * ⇒ 그래서 이 화면의 블로커는 「어댑터가 없다」가 아니다. **이력과 약관**이다.
 *
 * ── 못 한 것 ───────────────────────────────────────────────────────────────────
 * ⛔ 이 세션에서 DART·KRX·SEC EDGAR 에 **한 번도 못 물어봤다.** 자동모드 분류기가 외부
 *    질의를 막았다. 아래 수는 전부 「이 PC 에 이미 있는 것」을 센 것이고, 원천이 지금도 그
 *    응답을 주는지는 확인하지 않았다. 「키가 있다」와 「응답을 받았다」는 다른 말이다.
 */

import { findScreen } from './ia'

/** 원천에 얼마나 닿았나. 「키가 있다」와 「자료가 있다」와 「응답을 받았다」를 섞지 않는다. */
export type Reach = 'on-disk' | 'key-only' | 'unverified'

export const REACH_LABEL: Record<Reach, string> = {
  'on-disk': '이 PC 에 자료가 있다',
  'key-only': '키만 있다',
  unverified: '이 세션에서 못 물어봤다',
}

export type SoonSource = {
  /** 기계 식별자(경로·엔드포인트)라 화면에서 `sr-mono`. */
  name: string
  reach: Reach
  /** 한 줄 요약. */
  summary: string
  /** 실측한 세기. 못 쟀으면 비운다 — 0 을 적지 않는다. */
  counts?: string
  /** 실측 열 이름. **추측한 이름을 넣지 않는다.** */
  columns?: string[]
  notes: string[]
}

/** 화면 지도가 적어 둔 「무엇」과 「어디서」. 베껴 적지 않고 정본에서 읽는다 —
 *  같은 사실을 두 자리에 적으면 한 자리는 반드시 낡는다. */
export const SCREEN = findScreen('equities', 'soon')?.screen ?? null

/* ── 이 PC 실측 원장 (2026-11-02) ─────────────────────────────────────────────── */

export const SOURCES: SoonSource[] = [
  {
    name: '02_apps/rawdata/src/dart.py (OpenDART)',
    reach: 'on-disk',
    summary: '클라이언트가 이미 있다. 다만 받는 것이 채무증권 공시다.',
    counts: '캐시 892건 · 2026-05-11 ~ 2026-10-30',
    notes: [
      '키는 02_apps/rawdata/.env 의 DART_API_KEY 에 있다. BOM 이 붙어 있어 utf-8-sig 로 읽어야 한다 — utf-8 로 읽으면 첫 줄 이름이 어긋나 조용히 못 찾는다(dart.py 의 _key() 주석이 같은 함정을 적어 뒀다).',
      '부르는 엔드포인트는 둘뿐이다 — list.json(공시 목록) · document.xml(원문 ZIP). 쓰는 공시 유형은 C002(증권신고 채무증권) · C007(소액공모 채무증권)이다.',
      '주식 쪽으로 쓰려면 엔드포인트를 더해야 한다 — corpCode.xml(회사코드 전수) · fnlttSinglAcntAll.json(재무제표) · alotMatter.json(배당). 지금 코드에는 이 셋이 없다.',
      '한도는 일 20,000건이고 재무는 corp_code 단위다. 상장사 전수를 매일 도는 설계는 한도에 걸린다 — 유니버스를 먼저 좁혀야 한다.',
      '등급·발행조건은 신고 시점 스냅샷이라 이력이 없다(DESIGN.md 원천표 2번). 밸류에이션 시계열의 분모로 쓰려면 우리가 날짜를 붙여 쌓아야 한다.',
    ],
  },
  {
    name: 'KRX OpenAPI — sto/stk_bydd_trd (주식 일별매매)',
    reach: 'key-only',
    summary: '수집기 모양은 이미 있고 경로만 없다. 막힌 것은 이력이다.',
    counts: '주식 경로 수집 0건',
    notes: [
      '키는 03_data/.env 의 KRX_API_KEY 에 있고 인증은 AUTH_KEY 헤더다. 수집기 _krx() 가 basDd 로 하루씩 받는 꼴이라, 주식 경로를 더하는 일은 함수 한 줄이다.',
      '그런데 하루씩 받는다는 말이 곧 이력 문제다 — 같은 수집기로 모은 채권·선물 세 표의 실측 구간이 2026-10-02 ~ 2026-10-30(거래일 17 · 16 · 16)뿐이다. 우리가 모은 날만 있다.',
      'KRX 는 2026-09 부터 비로그인 요청을 전면 거부한다(HTTP 400 LOGOUT). 과거를 소급해 긁는 경로가 닫혀 있어서, 지금 시작해도 이력은 하루에 하루씩만 자란다(DESIGN.md 닫힌 것).',
      '약관(2025-12-26 시행): 비상업 · 제3자 제공 금지 · 키당 10,000/일 · 1년 후 재신청. 사내 몇 명이라 비상업은 통과하지만 「제3자 제공 금지」가 누구까지 볼 수 있나를 묶는다 — 오너 확인이 필요하다.',
      '시가총액(MKTCAP)은 이 경로에 있다. 섹터 트리맵의 칸 크기가 시가총액이므로 트리맵은 이 경로 없이는 못 그린다.',
    ],
  },
  {
    name: 'SEC EDGAR',
    reach: 'unverified',
    summary: '이 세션에서 아무 요청도 못 했다.',
    notes: [
      '자동모드 분류기가 외부 질의를 막아서 도달 여부 · 응답 모양 · 한도를 하나도 재지 못했다. 「못 열었다」로 적는다.',
      'DESIGN.md 는 EDGAR MCP 를 「금리 무관」으로 적어 범위에서 뺐다. 즉 이 원천은 Equities 탭이 열릴 때 처음 쓰이는 것이고, 원화 FICC 쪽에서는 아무도 안 열어 봤다.',
      '해외 종목까지 볼 작정인지가 먼저다 — 국내만이면 EDGAR 는 아예 필요 없다.',
    ],
  },
  {
    name: '03_data/collect/store_clean/',
    reach: 'on-disk',
    summary: '수집된 36파일에 주식 원천이 하나도 없다.',
    counts: 'parquet 36개 · 주식 0개',
    notes: [
      '채권 · 선물 · 커브 · 거시 · 수급 · 일정은 있고 주식 가격 · 시가총액 · 재무는 없다. catalog.toml 의 krx 항목 셋도 전부 bon/ · drv/ 다.',
      '즉 이 탭은 「있는 자료를 화면에 못 올린 것」이 아니라 「자료가 아직 0 인 것」이다. 둘을 섞으면 다음 사람이 배관을 찾느라 시간을 쓴다.',
    ],
  },
]

/** 언젠가 이 자리에 들어올 것 — 무엇이, 무엇에 걸려 있나. */
export const LANDING: { item: string; needs: string }[] = [
  {
    item: '종목 개요',
    needs: 'KRX sto/stk_bydd_trd (종목코드 · 종가 · 거래량) + DART corpCode.xml (회사코드 대조표)',
  },
  { item: '재무', needs: 'DART fnlttSinglAcntAll.json — 지금 dart.py 에 없는 엔드포인트' },
  { item: '밸류에이션', needs: '재무(분자) × 시가총액(분모). 둘 다 아직 0 이라 비율이 안 선다' },
  {
    item: '섹터 트리맵 (칸 크기 = 시가총액)',
    needs: 'KRX MKTCAP 열 + 섹터 분류. 섹터 분류는 어느 원천에서 올지 아직 안 정했다',
  },
]

/** 먼저 가려야 하는 것 — 순서가 뜻이 있다. ①이 안 풀리면 아래는 전부 무의미하다. */
export const BLOCKERS: string[] = [
  '[OWNER 2026-11-02] 결정이 「빈 탭 만들고 SOON 처리」다. 이 탭을 여는 일은 결정을 뒤집는 일이고, 그 전에 짓는 배관은 쓰이지 않는다.',
  '이력이 없다. KRX 는 하루 한 번씩만 자라고(2026-09 부터 비로그인 거부로 소급 경로가 닫혔다) DART 재무는 보고서 단위라 일별 계열이 아니다. 밸류에이션 백분위 같은 「평소보다 큰가」를 묻는 화면은 이력 없이는 못 선다.',
  'KRX 약관의 「제3자 제공 금지」가 화면을 누구까지 보여 줄 수 있나를 정한다. 사내 몇 명이라도 오너 확인이 먼저다.',
  '유니버스를 안 정했다. DART 재무는 corp_code 루프라 전수가 일 20,000건 한도에 걸린다 — 몇 종목을 볼 것인지가 설계의 입력이다.',
  '섹터 분류 원천이 없다. 트리맵의 칸을 나눌 기준표를 어디서 받을지 아직 안 정했다.',
  '⛔ 원천 셋 중 어느 것에도 이 세션에서 질의하지 못했다(자동모드 분류기가 외부 질의 차단). 위 수는 모두 이 PC 에 있는 것을 센 것이다 — 원천이 지금도 그 응답을 주는지는 열어 봐야 안다.',
]
```

## 4. `app/(shell)/equities/soon/page.tsx` — 화면에서 뺀 JSX 원문

```tsx
      <Panel span={2} title="언젠가 이 자리에 들어올 것" source={...}>
        <table className="sr-table">{/* LANDING 4행 — 들어올 것 · 무엇에 걸려 있나 */}</table>
      </Panel>

      <LineageRow>
      <Panel fold title="원천 — 이 PC 실측 (2026-11-02)" source="키·수집기·저장소를 직접 열어 센 것">
        <ul>{/* SOURCES 4벌 — 이름 · 도달 배지 · 세기 · 메모 */}</ul>
        <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
          「키만 있다」와 「자료가 있다」와 「응답을 받았다」는 서로 다른 말이라 배지를 셋으로
          나눴습니다. 이 세션은 DART · KRX · SEC EDGAR 에 한 번도 질의하지 못했습니다(외부
          질의가 막혔습니다) — 위 수는 전부 이 PC 에 이미 있는 것을 센 것입니다.
        </p>
      </Panel>

      <Panel fold title="먼저 가려야 하는 것" status="empty">
        <ol>{/* BLOCKERS 6행 */}</ol>
      </Panel>
      </LineageRow>
```

`EmptyState` 의 `detail` 도 바뀌었다 — 뺀 글: `오너 결정이 「빈 탭 만들고 SOON 처리」입니다.
아래는 이 탭을 열 때 어디서 시작하면 되는지의 실측입니다.`

`SoonSource.reach` 의 배지 글자 셋도 같이 사라졌다 — `이 PC 에 자료가 있다` ·
`키만 있다` · `이 세션에서 못 물어봤다`.

---

## 5. `app/(shell)/news/archive/page.tsx` — 「꺼진 원천 43곳 — 까닭」

이 한 덩이가 그 화면 설명줄 **81 중 48**이었다(`scratchpad/count_crude.py`, 2026-11-04).

★ **까닭 글자의 정본은 화면이 아니다.** 원문은
`02_apps/imx-brief/research/sources.yaml` 의 `note` 필드이고, 화면은 덤프
(`public/data/news.json`)를 거쳐 그걸 **그대로 다시 적고 있었다.** 그래서 여기에 43개를
또 베껴 적지 않는다 — 베끼면 세 자리가 되고 그중 둘은 반드시 낡는다.

남긴 것: 「켜짐 39 · 꺼짐 43」의 **수**(패널 머리 `source`)와 범주별 · 읽는 방법별 표 둘.

```tsx
          <h3 className="text-title">꺼진 원천 {a.registry.off.length}곳 — 까닭</h3>
          <ul className="flex flex-col gap-2">
            {a.registry.off.map((r) => (
              <li key={r.id} className="flex min-w-0 flex-col gap-0.5">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-strong sr-mono">{r.id}</span>
                  <span className="text-label">{r.name}</span>
                  <span className="text-label text-[var(--color-fg-muted)]">
                    {r.category} · {r.method}
                  </span>
                </div>
                <div className="text-label text-[var(--color-fg-secondary)]">
                  {r.note || MISSING}
                </div>
              </li>
            ))}
          </ul>
```

같이 뺀 작은 것 셋:

| 뺀 글 | 어디 | 정본은 어디 남았나 |
|---|---|---|
| `예약작업 imx-research — 매일 07:10 research.fetch` | 원천 건강 패널 `MetaRow` | `lib/news.ts::ARCHIVE_TASK` · `app/api/news/route.ts` |
| `예약작업 imx-global — 매일 07:45 brief.global_morning` | 날짜별 재고 `MetaRow` · 속보 `MetaRow` | `lib/news.ts::GLOBAL_TASK` · `app/api/news/route.ts` |
| `389,120B`(DB 바이트) | 재고 패널 `source` | 덤프 `public/data/news.json` 의 `db.bytes` |

목록 배지 한 줄도 명사로 바꿨다 — `발행일이 받은 날(2026-11-02)보다 늦음` → `역전 2026-11-02`
(목록에 스무 번 서던 문장이다).

---

## 6. `app/(shell)/today/home` · `today/_parts.tsx` — 뺀 문장 여덟

아침 브리프 **본문**(모델이 쓴 기사)은 **손대지 않았다** — 그건 원시형 ④ 내러티브의 내용이다.
뺀 것은 그 **주변 설명**뿐이다.

| 뺀 글 | 어디 | 어디로 갔나 |
|---|---|---|
| `읽는 시간 3분 · 본문 1,414자 ÷ 분당 500자` | `BriefMeta` 머리표 | 수만 남김(`읽는 시간 3분`) · 재는 법은 `_parts.tsx` 주석 + `lib/today.ts::readingTime` |
| `trade_date = 그 거래일의 종가예요. inserted_at 은 UTC 라서 …` (한 문단) | 야간 상세 `색의 까닭` 접기 | 덤프 `public/data/today_snapshot.json` 의 `store.note` · 뜻 한 줄은 `_parts.tsx` 주석 |
| `국고 대비 스프레드가 제 평소보다 얼마나 벌어졌나 ÷ 지금 스프레드` | 크레딧 섹터 `«평소»의 정의` 접기(두 판 ×2) | 레거시 응답 `/api/lab/creditdts` 의 `basis` · 뜻은 열 머리 `지금 bp` · `평소 bp` · `z` 가 진다 |
| `2026-11-02 국고 3Y 3.740% (3.0bp 오름) · 10Y … 오름 8.` | 어제 한국 시장 산문 ① | **뺐다** — 바로 아래 표가 같은 수를 다시 적던 덤 |
| `같은 날 주식 KOSPI 5859.08 (+2.24%) · KOSDAQ …` | 어제 한국 시장 산문 ② | 문장 → **이름과 수**(`<dl>`), `lib/today.ts::yesterdayKr` 가 `{k,v}` 를 준다 |
| `국고·통안 현물 순매수 외국인 2,438 · 은행 12,802 … 억원 · T+1.` | 어제 한국 시장 산문 ③ | 같이 `<dl>` 로. 단위는 칸 이름이 진다 |
| `오늘(2026-11-04) 이 덤프에 0건` | 일정 패널 | `2026-11-04 0건` (코이핀 `ecal` 의 `No Events for this day` 자리) |
| `{asof} 전일 대비 bp · 수준은 커브 탭` | 테너×상품 꼬리 | **뺐다** — 패널 제목이 「전일 대비 bp」, 머리 `source` 가 기준일 |
| `range1y.pct — 레인지 «안의 자리» (돌파 여부 아님) · 위·아래 10%` | 레인지 가장자리 꼬리 | 열 머리 `백분위` → **`레인지 안 자리`** 로 올렸다 |
| `국고·통안 현물(선물 아님) · T+1 · 기준일 {asof}` | 수급 꼬리 | `현물 · T+1` |
| `국고 10Y 전일 대비 · 문턱 2bp · 아침 판과 같은 자.` + `문턱 2bp — 아침 판 채점과 같은 자` | 톤 패널(**두 줄이 같은 말**) | 한 줄 `10Y 전일 대비 · 문턱 2bp` |
| `판정 0일 < 최소 20일 — 적중률 미산출.` | 지금까지 패널 | `판정 0 / 최소 20` |
| `카드 2026-11-03 · 종가 … · 문턱 2bp` 의 `카드 <날짜>` | 장전 복기 | **뺐다** — 패널 제목이 이미 그 날짜를 적는다 |

## 7. `app/(shell)/news/live` — 뺀 원장 둘

| 뺀 글 | 어디 | 정본 |
|---|---|---|
| `예약작업 imx-global — 매일 07:45 brief.global_morning` | 수집물 `MetaRow`(항상 보임) | `lib/news.ts::GLOBAL_TASK` · `app/api/news/route.ts` · 원천이 죽었을 때의 `EmptyState` 에만 남겼다 |
| `· 예약작업 imx-research — 매일 07:10 research.fetch` | 「오늘 미확인」 `EmptyState` 꼬리 | 같음 |

나라 블록 세기도 줄였다 — `2건 · 옮겨 온 것 1 · 번역 없음 2` → `2건 · 옮김 1 · 미번역 2`.

⛔ **안 깎은 것**: 기사 요약 문단(`StoryList` 의 `koSummary`). 남은 설명줄 13 중 **12가 그것**이다.
그건 설명이 아니라 **기사 본문**이고, 빼면 이 화면이 제목 목록이 된다 — **오너 결정 자리**다.
