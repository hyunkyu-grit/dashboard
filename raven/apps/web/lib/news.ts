/* 뉴스 탭의 셈과 읽기 — **한 곳**.
 *
 * 캐논: 「화면은 셈하지 않는다」. 세 화면(속보·센티멘트·아카이브)이 쓰는 모든 집계·고르기·
 * 짝짓기가 여기 있고, 화면은 받은 행을 그리기만 한다. `lib/today.ts`·`lib/calendar.ts` 가
 * 제 탭에 대해 같은 자리인 것과 짝이다.
 *
 * ⚠ 아래쪽 파일 읽기는 **서버에서만** 돈다(`node:fs`). 클라이언트 컴포넌트에서 import 하면
 *   번들이 터진다. 그래서 순수한 셈(위쪽)과 파일 읽기(아래쪽)를 한 줄로 갈라 뒀다.
 *   브라우저는 `/api/news` 로 같은 바이트를 받는다.
 *
 * ── 좋/나쁨 색: **이 탭은 거의 전부 `'none'` 이다** ───────────────────────────────
 * [OWNER 2026-11-02] 색은 「수가 올랐나」가 아니라 **「우리에게 좋은가」**를 뜻한다.
 * 뉴스 탭에 서는 수는 **기사 수 · 빈도 · 원천 건수**다. 기사가 더 들어온 것이 우리에게
 * 좋은가? 「센티멘트가 올랐다」가 좋은 일인가? **포지션을 알아야** 말할 수 있고 우리는
 * 포지션을 모른다. 기본값 `'down'` 에 맡기면 화면이 **없는 판단을 색으로 지어낸다** —
 * 그건 수를 지어내는 것과 같다. 그래서 변화 칸은 전부 `good='none'` 으로 넘긴다
 * (글리프 ↗↘ 와 숫자는 그대로 선다 — 안 보여 주는 게 아니라 판단을 안 지어내는 것이다).
 *
 * ── 열 이름은 추측하지 않았다 — 열어서 셌다 (2026-11-02) ────────────────────────
 * 이 리포의 되풀이되는 결함이 「열 이름을 추측해서 틀렸다」라 파이썬으로 먼저 열었다
 * (`PRAGMA table_info` · `scripts/dump_news.py` 머리말에 전부 적혀 있다).
 *
 *  · `research.db` (SQLite · 376,832B) — 표 다섯
 *    `items(url PK · source_id · category · title · published · approx · first_seen ·
 *            last_seen · tags)` **813행**
 *    `health(source_id PK · last_try · last_ok · items_seen · consec_fail · last_error)` **39행**
 *    `discovery(domain PK · name · via · mentions · score · verdict · reason · probe ·
 *            first_seen · last_seen)` **35행**
 *    `kb_queue` **0행** · `prefs` **1행**
 *    Next 가 SQLite 를 못 읽어서 `scripts/dump_news.py` → `public/data/news.json` 을 거친다.
 *
 *  · `02_apps/imx-brief/data/<YYYYMMDD>/global_raw.json` — JSON 이라 **여기서 바로** 읽는다.
 *    `{asof, items[16키], feeds[11키]}`. 2026-11-02 은 items 205 · feeds 19(OK 16 · 실패 3).
 *    `global_ko.json` — `{<기사 id>: {ko_title, ko_summary, model, num_ok, src_lang, ts}}`.
 *    **번역 캐시**이고 11-02 은 6건뿐이다(관련 16 중 6).
 *
 * ── 이 탭이 다시 밟지 않는 자리 넷 ──────────────────────────────────────────────
 * ★★ ① **기사의 나라(`scc`)와 피드의 나라(`cc`)는 다르다.** 어느 나라 경제지든 미국을
 *    쓴다. 실측 2026-11-02: 205건 중 **26건이 피드와 다른 나라 얘기**이고 그중 **12건이
 *    미국**이다(10-30 은 580건 중 99건·47건). `cc` 로 「그 나라 뉴스」를 고르면 틀린다
 *    ⇒ 고르고 묶는 키는 `blockCc()` **하나**다(= `scc ?? cc`, imx-brief `global_subject.block_cc`
 *    와 같은 식). `cc` 는 **언어**를 찾는 데만 쓴다 — 거기서 갈아 끼우면 무게가 조용히 틀어진다.
 * ★ ② **천장은 채울 목표가 아니다.** 빈 나라는 **블록째 생략**한다(`byCountry` 가 0건
 *    나라를 아예 안 돌려준다). imx-brief 가 나라마다 6건을 채우려다 와인·출판 기사까지
 *    올렸던 자리다. 봇의 천장(나라당 3)은 **텔레그램 메시지가 좁아서**이고 데스크 화면의
 *    규칙이 아니다 ⇒ 여기서는 관련 기사를 **전부** 보이고 천장을 두지 않는다.
 * ★ ③ **번역 단위는 기사**이고 캐시 열쇠는 기사 `id`(정규화 링크 해시)다. **렌더에 모델
 *    호출 0** — 캐시에 없으면 원문을 그대로 보이고 「번역 없음」이라고 말한다. 비워 두면
 *    「기사가 없다」로 읽힌다.
 * ★ ④ **한국어 중복 접기는 미해결이라 손대지 않는다.** imx-brief `global_render._tokens` 가
 *    `금리`↔`기준금리` 를 다른 낱말로 보아 비율 0.33 이 문턱 0.34 에 1/100 모자란다.
 *    문턱만 내리면 「각도 다른 기사는 안 접는다」를 깬다 ⇒ **접지 않고 그대로 보인다.**
 *    다만 수집기가 **같은 나라 안 원문 제목**으로 이미 접은 것(`dupes`)은 세어서 적는다
 *    (실측 11-02·10-30 둘 다 **0건** — 「접는 기능이 없다」가 아니라 「접힌 게 없었다」다).
 *
 * ── 「0」과 「아직 못 잰다」를 섞지 않는다 ───────────────────────────────────────
 * ★★ 이 탭에서 가장 중요한 자리다. 둘이 **같은 DB 안에서** 갈린다:
 *    `items.first_seen` 최대가 2026-10-31 인데 `health.last_try` 최대는 2026-11-02 16:17 이고
 *    `last_seen` 이 오늘인 행이 631개다 ⇒ **수집은 돌았고 새 항목이 0이었다.**
 *    `last_try` 를 안 보면 이것과 「수집기가 안 돌았다」를 구별할 수 없다
 *    ⇒ `arrivalsVerdict()` 가 그 둘을 **다른 값**으로 돌려준다.
 * ★ `published` 를 「들어온 날」로 쓰지 않는다. `approx=1` 220행이고 `published > first_seen`
 *   인 행이 20행이다(NBER 은 발행호를 **다음 월요일**로 매긴다) — 「오늘 들어온 것」은
 *   `first_seen`, 「언제 쓴 글인가」는 `published` 다.
 */
import fs from 'node:fs'
import path from 'node:path'
import type { Gap } from '@/lib/today'

/* ══════════════════════════════════════════════════════════════════════════════
 * 1부 — 글로벌 수집물(`global_raw.json` · `global_ko.json`)
 * ════════════════════════════════════════════════════════════════════════════ */

/** `global_raw.json` 의 기사 한 줄. 원천이 주는 열 16개를 **그대로** 받는다. */
export type RawItem = {
  id: string
  /** **피드의 나라.** 기사의 주제가 아니다 — `언어`를 찾는 데만 쓴다. */
  cc: string
  media: string
  abbr: string
  section: string
  lang: string
  title: string
  summary: string
  link: string
  /** `YYYY-MM-DD HH:MM:SS`. `tsKnown` 이 거짓이면 **원천이 시각을 안 준 것**이다. */
  ts: string
  ts_known: boolean
  ts_future: boolean
  official: boolean
  /** 국내채권·글로벌 매크로에 걸리는가(수집기 판정 — 우리가 다시 재지 않는다). */
  relevant: boolean
  /** 같은 나라 안에서 원문 제목으로 접힌 기사들. 실측 0건. */
  dupes?: string[]
  /** **기사의 주제 나라.** 없을 수도 있다(수집기가 모르면 안 적는다). */
  scc?: string
}

export type RawFeed = {
  cc: string
  media: string
  abbr: string
  section: string
  url: string
  via: string
  /** 피드가 준 항목 수. */
  n: number
  /** 그중 수집기가 남긴 수. */
  kept: number
  /** 원천 글자 그대로(`OK` · `실패` · `얼어붙음`). 우리가 번역하지 않는다. */
  state: string
  note: string
  /** 가장 새 기사의 시각. **없을 수 있다**(원천이 안 주면 키가 빠진다). */
  newest?: string
}

export type GlobalRaw = { asof: string; items: RawItem[]; feeds: RawFeed[] }

/** 번역 캐시 한 줄. `ko_summary` 는 **빈 문자열일 수 있다**(요약이 없던 기사). */
export type KoEntry = {
  ko_title?: string
  ko_summary?: string
  model?: string
  num_ok?: boolean
  src_lang?: string
  ts?: string
}
export type GlobalKo = Record<string, KoEntry>

/** 나라 코드 → 화면에 찍는 이름. imx-brief `global_feeds.COUNTRY_KO` 와 **같은 글자**다.
 *  (같은 사실이 두 자리에 있지만 리포가 달라 import 할 수 없다 — 다를 때 화면이 코드를
 *  그대로 보이도록 `?? cc` 로 받는다. 지어내지 않는다.) */
export const COUNTRY_KO: Record<string, string> = {
  US: '미국', UK: '영국', DE: '독일', FR: '프랑스', JP: '일본', AU: '호주',
  CN: '중국', HK: '홍콩', TW: '대만', SG: '싱가포르',
  IT: '이탈리아', ES: '스페인', NL: '네덜란드', CH: '스위스', AT: '오스트리아',
  BE: '벨기에', IE: '아일랜드', PT: '포르투갈', GR: '그리스', PL: '폴란드',
  SE: '스웨덴', NO: '노르웨이', DK: '덴마크', FI: '핀란드',
  /* ★ 나라가 아니라 **권역**이다. imx-brief 의 `ORDER` 에 없어서 봇에는 블록이 없는데
   * `scc` 로는 찍힌다(11-02 에 1건) — 블록을 안 만들면 그 1건이 조용히 사라진다. */
  EU: '유로 지역',
}

export function countryKo(cc: string): string {
  return COUNTRY_KO[cc] ?? cc
}

/** 나라를 찍는 순서. imx-brief `global_feeds.ORDER` + `EU`(그쪽엔 블록이 없다). */
export const COUNTRY_ORDER = [
  'US', 'UK', 'EU', 'DE', 'FR', 'IT', 'ES', 'NL', 'CH', 'AT', 'BE', 'IE', 'PT', 'GR',
  'PL', 'SE', 'NO', 'DK', 'FI', 'JP', 'CN', 'HK', 'TW', 'SG', 'AU',
] as const

/**
 * ★★ 고르고 묶는 키. **`scc`(주제) 가 `cc`(피드) 를 이긴다.**
 *
 * imx-brief `global_subject.block_cc` 와 같은 식이어야 한다 — 갈리면 번역해 둔 것과
 * 보여 주는 것이 어긋난다. 이 함수가 **한 곳**이고 화면은 이것만 부른다.
 */
export function blockCc(r: RawItem): string {
  return r.scc || r.cc || ''
}

/** 화면에 설 기사 한 줄. 원문과 번역을 **둘 다** 들고 간다 — 번역이 없는 것과 비어 있는
 *  것을 화면이 가를 수 있어야 한다. */
export type Story = {
  id: string
  /** 묶인 나라(= `blockCc`). */
  cc: string
  ccLabel: string
  /** 피드의 나라. `cc` 와 다르면 **옮겨진 기사**다 — 화면이 그 사실을 적는다. */
  feedCc: string
  moved: boolean
  media: string
  abbr: string
  section: string
  lang: string
  title: string
  summary: string
  /** 번역된 제목. **없으면 `null`**(빈 문자열이 아니다). */
  koTitle: string | null
  koSummary: string | null
  model: string | null
  /** 번역이 숫자를 지켰나. 캐시가 말한 것을 그대로 옮긴다. 캐시에 없으면 `null`. */
  numOk: boolean | null
  link: string
  /** `HH:MM`. 원천이 시각을 모르면 **`null`**(0 시가 아니다). */
  hhmm: string | null
  /** 날짜 `YYYY-MM-DD`. 시각을 모르면 날짜도 못 믿으므로 같이 `null`. */
  date: string | null
  official: boolean
  relevant: boolean
  /** 같은 나라 안 원문 제목으로 접힌 기사 수. */
  dupes: number
}

/** `2026-11-02 03:54:00` → 날짜·시각. 못 읽으면 둘 다 `null`. */
function splitTs(ts: string, known: boolean): { date: string | null; hhmm: string | null } {
  if (!known) return { date: null, hhmm: null }
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/.exec(ts ?? '')
  return m ? { date: m[1] as string, hhmm: m[2] as string } : { date: null, hhmm: null }
}

export function toStory(r: RawItem, ko: GlobalKo): Story {
  const cc = blockCc(r)
  const k = ko[r.id]
  const { date, hhmm } = splitTs(r.ts, r.ts_known)
  return {
    id: r.id,
    cc,
    ccLabel: countryKo(cc),
    feedCc: r.cc,
    moved: Boolean(r.scc) && r.scc !== r.cc,
    media: r.media,
    abbr: r.abbr,
    section: r.section,
    lang: r.lang,
    title: r.title,
    summary: r.summary ?? '',
    /* ★ 캐시에 **키가 없는 것**과 **빈 글자**를 가른다. 빈 글자는 「요약이 없던 기사」이고
     * 키 없음은 「아직 안 옮겼다」다. 둘을 `''` 로 합치면 화면이 둘을 같게 그린다. */
    koTitle: k?.ko_title ? k.ko_title : null,
    koSummary: k?.ko_summary ? k.ko_summary : null,
    model: k?.model ?? null,
    numOk: k ? (k.num_ok ?? null) : null,
    link: r.link,
    hhmm,
    date,
    official: Boolean(r.official),
    relevant: Boolean(r.relevant),
    dupes: (r.dupes ?? []).length,
  }
}

/** 나라 한 블록. **0건 나라는 만들지 않는다**(★② 천장은 채울 목표가 아니다). */
export type CountryBlock = {
  cc: string
  label: string
  stories: Story[]
  /** 그 블록에서 번역이 없는 기사 수. */
  untranslated: number
  /** 그 블록으로 **옮겨 온** 기사 수(피드 나라가 달랐던 것). */
  moved: number
}

/**
 * 관련 기사를 나라 블록으로. 순서는 `COUNTRY_ORDER`, 그 밖의 코드는 뒤에 알파벳순.
 *
 * ★ 천장을 두지 않는다 — 봇의 「나라당 3」은 텔레그램 메시지 폭의 제약이고 데스크 화면의
 *   규칙이 아니다. 대신 **빈 나라는 블록이 아예 없다.**
 * ★ 블록 안 순서는 **시각 내림차순**이고 시각을 모르는 기사는 **뒤로** 보낸다 —
 *   `null` 을 0 으로 치면 모르는 기사가 맨 위에 선다.
 */
export function byCountry(stories: Story[]): CountryBlock[] {
  const bags = new Map<string, Story[]>()
  for (const s of stories) {
    const bag = bags.get(s.cc)
    if (bag) bag.push(s)
    else bags.set(s.cc, [s])
  }
  const rank = new Map<string, number>(COUNTRY_ORDER.map((c, i) => [c, i]))
  const order = (c: string) => rank.get(c) ?? COUNTRY_ORDER.length
  return [...bags.entries()]
    .sort((a, b) => order(a[0]) - order(b[0]) || a[0].localeCompare(b[0]))
    .map(([cc, rows]) => ({
      cc,
      label: countryKo(cc),
      stories: [...rows].sort((a, b) => {
        if (a.hhmm == null && b.hhmm == null) return 0
        if (a.hhmm == null) return 1
        if (b.hhmm == null) return -1
        return b.hhmm.localeCompare(a.hhmm)
      }),
      untranslated: rows.filter((r) => r.koTitle == null).length,
      moved: rows.filter((r) => r.moved).length,
    }))
}

/** 하루치 수집물의 사실. 「몇 건 들어왔나」와 「몇 건 보이나」가 다른 수라는 것이 요점이다. */
export type GlobalTally = {
  items: number
  relevant: number
  /** 관련 기사 중 번역이 있는 것. */
  translated: number
  /** 관련 기사 중 번역이 없는 것. `relevant - translated` 와 같지만 화면이 셈하지 않게 준다. */
  untranslated: number
  official: number
  /** 원천이 시각을 안 준 기사 수. */
  timeUnknown: number
  /** 수집기가 같은 나라 안에서 접은 기사 수(실측 0). */
  folded: number
  /** 주제 나라가 피드 나라와 달라 **옮겨진** 기사 수. */
  moved: number
  /** 그중 미국으로 옮겨진 수 — ★① 의 증거가 화면에 서야 한다. */
  movedToUs: number
  feeds: number
  feedsOk: number
  /** `OK` 가 아닌 피드. 글자를 원천 그대로 들고 간다. */
  feedsBad: number
}

/** 수집기가 `OK` 라고 적은 것만 OK 다. 모르는 글자가 들어오면 **OK 가 아니다** —
 *  「새 상태가 생기면 조용히 초록이 된다」를 막는다(`lib/today.ts::opsSections` 와 같은 규율). */
export function feedOk(f: RawFeed): boolean {
  return f.state === 'OK'
}

export function tallyGlobal(raw: GlobalRaw, ko: GlobalKo): GlobalTally {
  const rel = raw.items.filter((r) => r.relevant)
  return {
    items: raw.items.length,
    relevant: rel.length,
    translated: rel.filter((r) => ko[r.id]?.ko_title).length,
    untranslated: rel.filter((r) => !ko[r.id]?.ko_title).length,
    official: raw.items.filter((r) => r.official).length,
    timeUnknown: raw.items.filter((r) => !r.ts_known).length,
    folded: raw.items.reduce((a, r) => a + (r.dupes ?? []).length, 0),
    moved: raw.items.filter((r) => r.scc && r.scc !== r.cc).length,
    movedToUs: raw.items.filter((r) => r.scc === 'US' && r.cc !== 'US').length,
    feeds: raw.feeds.length,
    feedsOk: raw.feeds.filter(feedOk).length,
    feedsBad: raw.feeds.filter((f) => !feedOk(f)).length,
  }
}

/* ⛔ [job3 2026-11-06] `Count`·`countBy`(빈도표 유틸)를 뺐다 — 유일한 소비자
 * `news/sentiment/page.tsx` 가 「지어낸 화면, 연 적이 없다」로 은퇴했다
 * (`docs/DECISIONS.md` 「은퇴 여덟」). */

/** 어느 나라 피드가 어느 나라 얘기를 쓰나 — ★① 을 **수로** 보이는 표.
 *  옮겨진 기사만 센다(안 옮겨진 것은 이 표의 대상이 아니다). */
export type MoveRow = { from: string; to: string; fromLabel: string; toLabel: string; n: number }

export function moveMatrix(items: RawItem[]): MoveRow[] {
  const acc = new Map<string, number>()
  for (const r of items) {
    if (!r.scc || r.scc === r.cc) continue
    const k = `${r.cc}>${r.scc}`
    acc.set(k, (acc.get(k) ?? 0) + 1)
  }
  return [...acc.entries()]
    .map(([k, n]) => {
      const [from = '', to = ''] = k.split('>')
      return { from, to, fromLabel: countryKo(from), toLabel: countryKo(to), n }
    })
    .sort((a, b) => b.n - a.n || a.from.localeCompare(b.from))
}

/* ══════════════════════════════════════════════════════════════════════════════
 * 2부 — 아카이브(`public/data/news.json` ← `research.db` · `sources.yaml`)
 * ════════════════════════════════════════════════════════════════════════════ */

export type ArchiveRow = {
  url: string
  src: string
  cat: string
  title: string
  /** 발행일. `approx` 면 **원천이 정확히 모르는 날짜**다. */
  pub: string
  approx: boolean
  /** 우리가 처음 본 날. 「들어온 날」은 **이것**이다. */
  seen: string
  last: string
  tags: string[]
}

export type ArchiveSource = {
  id: string
  name: string
  category: string
  method: string
  url: string
  /** 레지스트리에 없으면 `null` — 「꺼짐(false)」과 다른 말이다. */
  enabled: boolean | null
  rows: number | null
  publishedMin: string | null
  publishedMax: string | null
  firstSeenMax: string | null
  approx: number | null
  lastTry: string | null
  lastOk: string | null
  itemsSeen: number | null
  consecFail: number | null
  lastError: string
}

export type ArchiveFile = {
  schema: number
  generated: string
  today: string
  db: { file: string; bytes: number; tables: { name: string; rows: number }[] }
  items: {
    rows: number
    publishedMin: string
    publishedMax: string
    firstSeenMin: string
    firstSeenMax: string
    lastSeenMax: string
    approx: number
    publishedAheadOfFirstSeen: number
    publishedDays: number
    sources: number
  }
  categories: {
    id: string
    label: string
    rows: number
    publishedMin: string
    publishedMax: string
    firstSeenMax: string
  }[]
  tags: { tag: string; rows: number }[]
  untagged: number
  arrivals: { day: string; rows: number }[]
  published: { day: string; rows: number }[]
  lastSeen: { day: string; rows: number }[]
  sources: ArchiveSource[]
  registry: {
    file: string
    rows: number
    enabled: number
    disabled: number
    byCategory: { id: string; rows: number; enabled: number }[]
    byMethod: { id: string; rows: number; enabled: number }[]
    off: { id: string; name: string; category: string; method: string; note: string }[]
  }
  rows: ArchiveRow[]
  discovery: {
    domain: string
    name: string
    via: string
    mentions: number
    score: number
    /** 빈 문자열은 **「아직 판정 안 함」**이다 — 「통과」가 아니다. */
    verdict: string
    reason: string
    probe: { method?: string; endpoint?: string; items?: number; newest?: string; raw?: string }
    firstSeen: string
    lastSeen: string
  }[]
  queue: { url: string; source_id: string; title: string; tags: string; queued_at: string }[]
  prefs: { key: string; value: string }[]
  absent: Gap[]
  /** 덤프의 대사가 잡은 어긋남. **빈 배열이 정상**이다. */
  mismatch: string[]
}

/** 아카이브 찾기의 조건. 전부 빈 값이면 **아무것도 걸러지지 않는다**(전체가 답이다). */
export type Query = {
  /** 범주 하나(`OFFICIAL` 등). */
  cat: string
  /** 원천 id 하나. */
  src: string
  /** 태그 하나. */
  tag: string
  /** 제목·원천에서 찾을 글자. */
  q: string
  /** 보일 줄 수. 자른 줄 수를 화면이 말하므로 **조용히 안 자른다**. */
  limit: number
}

export const QUERY_DEFAULT: Query = { cat: '', src: '', tag: '', q: '', limit: 60 }

/** 숫자 파라미터. 못 읽으면 기본값으로 **되돌리고**, 범위를 벗어나면 끌어당긴다. */
function clampLimit(v: string | undefined, fallback: number): number {
  const n = Number(v)
  if (!Number.isFinite(n)) return fallback
  return Math.max(10, Math.min(813, Math.trunc(n)))
}

export function parseQuery(sp: Record<string, string | undefined>): Query {
  return {
    cat: sp.cat ?? '',
    src: sp.src ?? '',
    tag: sp.tag ?? '',
    q: (sp.q ?? '').trim(),
    limit: clampLimit(sp.n, QUERY_DEFAULT.limit),
  }
}

export type Found = {
  /** 조건에 맞는 전체 수. */
  total: number
  /** 그중 실제로 넘긴 줄. */
  rows: ArchiveRow[]
  /** 조건에 맞는데 **안 보이는** 줄 수. 0 이 아니면 화면이 그 수를 적는다. */
  hidden: number
  /** 걸러진 줄 중 `approx` 인 것 — 「발행일이 대략」임을 표가 말해야 한다. */
  approx: number
  /** 발행일이 받은 날보다 늦은 줄(NBER 발행호). */
  ahead: number
}

/**
 * 찾기. **정렬은 발행일 내림차순**(덤프가 이미 그 순서로 준다 — 다시 정렬하지 않는다).
 *
 * ★ 글자 찾기는 제목·원천 id·범주·태그를 **다 본다**. 대소문자는 가리지 않는다
 *   (`sources.yaml` 의 id 는 소문자, 제목은 영문 대문자가 섞인다).
 * ★ 자른 줄을 **버리지 않고 센다.** 「60건 중 앞 60」과 「60건 전부」는 다른 말이다.
 */
export function find(all: ArchiveRow[], q: Query): Found {
  const needle = q.q.toLowerCase()
  const hit = all.filter((r) => {
    if (q.cat && r.cat !== q.cat) return false
    if (q.src && r.src !== q.src) return false
    if (q.tag && !r.tags.includes(q.tag)) return false
    if (!needle) return true
    return (
      r.title.toLowerCase().includes(needle) ||
      r.src.toLowerCase().includes(needle) ||
      r.cat.toLowerCase().includes(needle) ||
      r.tags.some((t) => t.toLowerCase().includes(needle))
    )
  })
  return {
    total: hit.length,
    rows: hit.slice(0, q.limit),
    hidden: Math.max(0, hit.length - q.limit),
    approx: hit.filter((r) => r.approx).length,
    ahead: hit.filter((r) => r.pub > r.seen).length,
  }
}

/**
 * ★★ **「신규 0」과 「수집이 안 돌았다」를 가른다.**
 *
 * 이 둘을 섞으면 화면이 조용히 거짓말한다 — 아침에 「새 리서치 없음」을 보고 멀쩡하다고
 * 읽었는데 실은 수집기가 사흘 죽어 있던 자리가 이 리포에 있었다(2026-10-30 실측).
 * 가르는 증거는 **`health.last_try`** 다.
 *
 * ★★ 그런데 **`health` 는 역사가 아니라 스냅샷이다.** 원천마다 「마지막으로 물어본 때」
 *    한 줄만 들고 있다(39행 전부 2026-11-02). 그래서 **어제 물어봤는지는 영영 알 수 없다.**
 *    첫 판이 이것을 놓쳐 `tried === 0` 이면 곧바로 「안 물어봤다」로 적었고, 그러면
 *    **새 글 18건이 들어온 10-30 이 「수집이 안 돌았다」로 찍혔다** — 묻지도 않은 것에
 *    답을 지어낸 셈이다(실측으로 잡았다).
 *    ⇒ 순서를 바꾼다: **새 글이 있으면 그것 자체가 물어봤다는 증거**이고, 새 글이 0일
 *    때만 `health` 에 묻는다. 그마저 말해 줄 수 없으면 「증거 없음」이지 「안 돌았다」가 아니다.
 */
export type ArrivalsVerdict = {
  /** 그 날 `first_seen` 이 그 날인 행 수. */
  rows: number
  /** 그 날 `last_seen` 이 그 날인 행 수 — 「다시 본 것」. */
  reseen: number
  /** 원천 39곳 중 **그 날** 물어본 곳. 과거 날짜에는 거의 항상 0 이다(스냅샷이라서). */
  tried: number
  /** 그 중 성공한 곳. */
  ok: number
  /** 연속 실패가 쌓인 원천 수. */
  failing: number
  /** `health` 가 말할 수 있는 날 = 가장 최근에 물어본 날. 이 하루 말고는 못 말한다. */
  healthDay: string | null
  /**
   * `arrived`      그 날 새 글이 있었다 — 수집이 돌았다는 증거가 자료 안에 있다.
   * `asked-none`   물어봤고(그 날이 `healthDay` 다) **새 것이 0** 이었다 — 멀쩡한 0.
   * `no-evidence`  새 것이 0 인데 **그 날 물어봤다는 증거가 없다.** 0 이 아니라 모른다.
   *                과거 날짜는 거의 다 여기다 — `health` 가 하루치 스냅샷이기 때문이다.
   */
  verdict: 'arrived' | 'asked-none' | 'no-evidence'
}

/** `health.last_try` 는 `YYYY-MM-DD HH:MM` 16자다 — 날짜만 자른다. */
function dayOf(stamp: string | null): string {
  return (stamp ?? '').slice(0, 10)
}

export function arrivalsVerdict(a: ArchiveFile, iso: string): ArrivalsVerdict {
  const rows = a.arrivals.find((x) => x.day === iso)?.rows ?? 0
  const reseen = a.lastSeen.find((x) => x.day === iso)?.rows ?? 0
  const tried = a.sources.filter((s) => dayOf(s.lastTry) === iso).length
  const ok = a.sources.filter((s) => dayOf(s.lastOk) === iso).length
  const failing = a.sources.filter((s) => (s.consecFail ?? 0) > 0).length
  const tries = a.sources.map((s) => dayOf(s.lastTry)).filter(Boolean).sort()
  return {
    rows,
    reseen,
    tried,
    ok,
    failing,
    healthDay: tries.length ? (tries.at(-1) as string) : null,
    verdict: rows > 0 ? 'arrived' : tried > 0 ? 'asked-none' : 'no-evidence',
  }
}

/** 날짜별 수와 **앞 줄과의 차**. 변화는 `good='none'` 으로만 칠한다 —
 *  기사가 더 들어온 것이 우리에게 좋은 일인지는 포지션을 알아야 한다. */
export type DayCount = { day: string; n: number; chg: number | null }

/** 최근 `limit` 일. ★ 변화를 **달력상 전날**과는 비교할 수 없다 — 빠진 날이 있으면 전날
 *  줄이 아예 없다. 그래서 「앞 줄과의 차」로 두고 이름을 `chg` 로 둔다(「전일 대비」라고
 *  쓰면 거짓이 된다). 빠진 날은 0 으로 메우지 않는다.
 *
 *  ★ 차는 **잘라낸 뒤**가 아니라 **전체 계열**에서 잰다. 자른 창 안에서만 비교하면 가장
 *  오래된 줄이 늘 `null` 이 되는데, 그 줄의 앞 날은 자료에 **있다** — 못 잰 것이 아니라
 *  안 보여 준 것이고, 둘을 섞지 않는다. */
export function recentDays(days: { day: string; rows: number }[], limit: number): DayCount[] {
  return days.slice(0, limit).map((d, i) => {
    const prev = days[i + 1]
    return { day: d.day, n: d.rows, chg: prev ? d.rows - prev.rows : null }
  })
}

/* ══════════════════════════════════════════════════════════════════════════════
 * 3부 — 파일 읽기(서버에서만)
 * ════════════════════════════════════════════════════════════════════════════ */

/** `02_apps` — 이 리포(`argus/apps/web`)에서 셋 위. `lib/today.ts::appsDir` 와 같은 식이다.
 *
 *  리포 밖을 가리키는 것이 **맞다**: imx-brief 는 남의 프로그램이고 매일 아침 제 자리에
 *  쓴다(web-app-build 인계문 §3-1 의 예외). 환경변수 탈출구를 둔다. */
function appsDir(): string {
  return process.env.ARGUS_APPS_DIR ?? path.resolve(process.cwd(), '..', '..', '..')
}

/** 리포 안 — `public/data` 는 `pnpm dev` 의 cwd(`apps/web`) 기준이다.
 *  `lib/calendar.ts::webDir` 와 같은 식이다 — 탈출구가 없으면 cwd 가 다른 데서 부를 때
 *  「파일이 없다」와 「경로가 틀렸다」를 구별할 수 없다. */
function webDir(): string {
  return process.env.ARGUS_WEB_DIR ?? process.cwd()
}

export const GLOBAL_SOURCE = 'imx-brief data/<YYYYMMDD>/global_raw.json · global_ko.json'
export const GLOBAL_TASK = '예약작업 `imx-global` — 매일 07:45 `brief.global_morning`'
/*  ★ 출처는 **한 줄**이다(코이핀) — 패널 머리는 높이가 고정이라 세 줄로 접히면 위로 삐져나온다
    (2026-11-11 글자 가드 `news/watch` 1440 · 3px). 괄호의 스크립트 이름은 이 파일 머리말에 있다. */
export const ARCHIVE_SOURCE = 'public/data/news.json'
export const ARCHIVE_TASK = '예약작업 `imx-research` — 매일 07:10 `research.fetch`'

/** 하루치 수집물. `stamp` 가 그 폴더 이름(`YYYYMMDD`)이다. */
export type GlobalDay = {
  stamp: string
  isToday: boolean
  raw: GlobalRaw
  ko: GlobalKo
  /** 번역 캐시 파일이 **아예 없는지**. 0건과 다른 말이다. */
  koMissing: boolean
  file: string
}

function dataRoot(): string {
  return path.join(appsDir(), 'imx-brief', 'data')
}

/** `data/` 안의 `YYYYMMDD` 폴더 — 새 것부터. */
export function dayStamps(): string[] {
  try {
    return fs
      .readdirSync(dataRoot(), { withFileTypes: true })
      .filter((e) => e.isDirectory() && /^\d{8}$/.test(e.name))
      .map((e) => e.name)
      .sort()
      .reverse()
  } catch {
    /* 까닭을 지어내지 않는다 — 아는 사실은 「못 읽었다」 하나다. */
    return []
  }
}

function readJson<T>(file: string): T | null {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as T
  } catch {
    return null
  }
}

/**
 * 오늘 폴더에 수집물이 없으면 **가장 최근** 것. `isToday` 를 같이 준다 —
 * 「오늘 것」과 「가장 최근 것」이 화면에서 같아 보이면 주말 아침에 금요일 뉴스를 오늘
 * 뉴스로 읽는다(`lib/today.ts::readBrief` 와 같은 규율·같은 모양).
 *
 * ★ 실측: `data/` 폴더 15개 중 `global_raw.json` 이 있는 것은 **다섯**이다
 *   (10-27 · 10-30 · 10-31 · 11-01 · 11-02). 자동 수집이 10-30 아침에 붙었고 그 전에는
 *   사람이 버튼을 눌러야 했다 — 그래서 10-28·10-29 는 **자료가 아예 없다.**
 */
export function readGlobalDay(todayStamp: string): GlobalDay | null {
  for (const stamp of dayStamps()) {
    if (stamp > todayStamp) continue
    const file = path.join(dataRoot(), stamp, 'global_raw.json')
    const raw = readJson<GlobalRaw>(file)
    if (!raw || !Array.isArray(raw.items)) continue
    const koFile = path.join(dataRoot(), stamp, 'global_ko.json')
    const ko = readJson<GlobalKo>(koFile)
    return {
      stamp,
      isToday: stamp === todayStamp,
      raw,
      ko: ko ?? {},
      koMissing: ko === null,
      file: `imx-brief/data/${stamp}/global_raw.json`,
    }
  }
  return null
}

/** 수집물이 있는 날의 목록 — 아카이브의 「모아 둔 것」 재고. 파일을 **열어서** 센다. */
export type DayInventory = {
  stamp: string
  items: number | null
  relevant: number | null
  translated: number | null
  /** 그 날 아침 브리프가 있나. 내용은 「오늘」 탭이 읽는다 — 여기서는 **있나 없나**만. */
  brief: boolean
}

export function dayInventory(limit = 20): DayInventory[] {
  const out: DayInventory[] = []
  for (const stamp of dayStamps().slice(0, limit)) {
    const dir = path.join(dataRoot(), stamp)
    const raw = readJson<GlobalRaw>(path.join(dir, 'global_raw.json'))
    const ko = readJson<GlobalKo>(path.join(dir, 'global_ko.json'))
    const rel = raw?.items?.filter((r) => r.relevant) ?? null
    out.push({
      stamp,
      /* 파일이 없는 날은 `null` 이다 — **0 이 아니다.** 그 날은 수집이 안 돌았다. */
      items: raw ? raw.items.length : null,
      relevant: rel ? rel.length : null,
      translated: rel && ko ? rel.filter((r) => ko[r.id]?.ko_title).length : null,
      brief: fs.existsSync(path.join(dir, 'brief_final.txt')),
    })
  }
  return out
}

/**
 * ★★ **남의 글에서 마크다운 «표시»만 지운다. 글자는 한 자도 안 버린다.**
 *
 * `sources.yaml` 의 `notes` 와 `discovery.reason` 은 **문서용으로 쓴 글**이라 `**강조**` 가
 * 섞여 있다(실측: 꺼진 원천 43곳의 까닭에 46군데). 그대로 찍으면 화면에 별표가 글자로 서고,
 * 그건 캐논이 금지한 읽기 결함이다 — `guards/no-ellipsis` 가 「JSX 본문에 마크다운을 쓰지
 * 않는다」로 같은 병을 잡는데, 그 가드는 **문자열 리터럴 안**은 못 본다. 실측으로 잡았다
 * (그려 본 HTML 에서 46건).
 *
 * `lib/today.ts::strip` 이 브리프의 HTML 태그를 지우는 것과 **같은 규율**이다: 표시만 지우고
 * 안의 글자는 전부 남긴다. 말줄임이 아니라 **표시 제거**다 — 글자 수가 줄지 않는다.
 *
 * 밑줄·백틱은 **건드리지 않는다.** 백틱은 이 리포의 다른 화면(`lib/today.ts::FACTOR_GAPS`)도
 * 그대로 찍고 있어서, 여기서만 지우면 같은 뜻의 글이 화면마다 달라진다.
 */
export function plainText(s: string): string {
  return (s ?? '').replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '$1')
}

/**
 * 덤프를 읽고 **남의 산문에서 마크다운 표시를 걷는다.** 다른 수는 손대지 않는다.
 *
 * 왜 여기냐: 덤프 파일은 원천 바이트를 **그대로** 들고 있어야 한다(대사할 때 원문이
 * 필요하다). 보이는 글자를 고르는 일은 읽는 층의 몫이고, 그 층이 한 곳이어야 화면과
 * `/api/news` 가 같은 글자를 준다.
 */
export function readArchive(): ArchiveFile | null {
  const a = readJson<ArchiveFile>(path.join(webDir(), 'public', 'data', 'news.json'))
  if (!a) return null
  return {
    ...a,
    registry: {
      ...a.registry,
      off: a.registry.off.map((r) => ({ ...r, note: plainText(r.note) })),
    },
    discovery: a.discovery.map((d) => ({ ...d, reason: plainText(d.reason) })),
    absent: a.absent.map((g) => ({ ...g, reason: plainText(g.reason) })),
  }
}

/* ══ 못 그리는 것 — 이름으로 말한다 ═══════════════════════════════════════════
 * 그냥 비워 두면 읽는 사람이 「0」 또는 「없음」으로 읽는다.
 */

export const LIVE_GAPS: Gap[] = [
  {
    id: 'domestic',
    label: '국내 뉴스(인포맥스 단말 · 연합인포맥스)',
    reason:
      '`lib/ia.ts` 가 적은 `infomax-news(단말)` 는 pywinauto 로 단말 창을 읽는 길이고 ' +
      '이 화면이 쓰는 `global_raw.json` 에는 안 들어와요. 해외 정론지 13개국만 보여요.',
  },
  {
    id: 'fold-ko',
    label: '한국어 중복 접기',
    reason:
      'imx-brief 쪽이 미해결이에요 — `금리`↔`기준금리` 를 다른 낱말로 보아 겹침 비율 0.33 이 ' +
      '문턱 0.34 에 1/100 모자라요. 문턱만 내리면 「각도 다른 기사는 안 접는다」가 깨지므로 ' +
      '여기서는 접지 않고 그대로 보여요. 같은 사건이 여러 줄로 설 수 있어요.',
  },
  {
    id: 'ko-cap',
    label: '번역 안 된 관련 기사',
    reason:
      '번역은 봇이 켜진 나라 · 나라당 3건까지만 미리 해 둬요(`global_ko.json` 캐시). ' +
      '렌더에 모델 호출을 두지 않는 규약이라 여기서 더 옮기지 않고 원문을 그대로 보여요.',
  },
  {
    id: 'weight',
    label: '기사 무게(관련도 점수)',
    reason:
      '수집기는 `relevant` 참/거짓만 파일에 적고 무게(`weight`)는 남기지 않아요. ' +
      '우리가 다시 재면 수집기와 다른 수가 되므로 재지 않아요 — 어느 낱말이 걸려 올라온 ' +
      '기사인지도 그래서 화면이 말할 수 없어요.',
  },
  {
    id: 'relevant-false-positive',
    label: '관련 판정의 거짓 양성',
    reason:
      '낱말이 다른 낱말 «안»에 박혀도 걸려요. 실측 2026-11-02: 그리스 칸의 관련 3건이 ' +
      '전부 유럽중앙은행 약어 `ΕΚΤ` 가 `εκτέλεσαν`(실행했다) · `εκτοπίσεις`(추방) 안에 ' +
      '박혀 올라온 것이고, 그중 농구 경기 기사가 그 날 그리스에서 가장 무거웠어요. ' +
      '판정은 수집기(imx-brief)의 일이라 여기서 고치지 않고 그대로 보여요 — ' +
      '우리가 다시 재면 수집기와 다른 수가 돼요.',
  },
]

export const SENTIMENT_GAPS: Gap[] = [
  {
    id: 'tone',
    label: '기사 톤 점수',
    reason:
      '원천에 톤·감성 열이 없어요. 재려면 모델을 불러야 하고 「렌더에 모델 호출 0」 이 ' +
      '이 레인의 규약이에요(비용). 자리만 두고 아직 안 쟀어요.',
  },
  {
    id: 'rate-overlay',
    label: '금리 반응과 겹쳐 보기',
    reason:
      '톤 점수가 먼저 있어야 겹칠 것이 생겨요. 그리고 수집물이 닷새뿐이라 ' +
      '겹쳐 봐도 셈할 수 있는 창이 안 돼요.',
  },
  {
    id: 'history',
    label: '긴 표본',
    reason:
      '`global_raw.json` 이 있는 날이 닷새예요(10-27 · 10-30~11-02). 자동 수집이 ' +
      '10-30 아침에 붙었고 그 전에는 사람이 눌러야 했어요 — 10-28·10-29 는 자료가 없어요.',
  },
]
