/* 「오늘」 탭의 셈과 읽기 — **한 곳**.
 *
 * 캐논: 「화면은 셈하지 않는다」. 요인 정의(레벨·스팁·커브)를 화면에 적으면 그 정의가
 * 주간 리포트의 정의와 갈렸는지 아무도 모른다. 여기 한 줄로 두고 **정의를 글자로도 같이**
 * 넘긴다 — 화면이 「(1Y+3Y+10Y)/3」을 제 손으로 적지 않게.
 *
 * 「0」과 「아직 못 잰다」를 섞지 않는다: 못 잰 값은 `null` 이고, **왜** 못 잤는지는
 * `GAPS` 가 이름으로 말한다.
 *
 * ⚠ 이 파일은 **서버에서만** 돈다(`node:fs` 를 쓴다). 클라이언트 컴포넌트에서
import 하면
 *   번들이 터진다. 그래서 순수한 셈(위쪽)과 파일 읽기(아래쪽)를 한 줄로 갈라 뒀다.
 */
import { DUMP_LABELS, SECTOR_CODES } from '@/lib/sectors'
import fs from 'node:fs'
import path from 'node:path'
import type { Universe, UniverseRow } from '@/lib/api'
import { dtsByRank } from '@/lib/credit'
import type { DtsItem, DtsResponse } from '@/lib/credit'
/* 커브 화면의 셈을 **빌려 쓴다.** 국고 3Y·10Y·3s10s 와 「선물 행마다 좋/나쁨이 다르다」는
 * 이미 거기 한 번 적혀 있다 — 여기서 다시 적으면 두 화면이 서로 다른 셈을 할 수 있게 된다. */
import { futuresGood, headlines } from '@/lib/curve'
import type { Headline } from '@/lib/curve'
import type { FlowCumCol, FlowDaily } from '@/lib/flow'
import { signed, level } from '@/lib/format'
import type { Good } from '@/lib/format'

/* ══ 요인 스코어보드 — 주간 리포트 [A] 의 일간판 ═══════════════════════════════
 *
 * 2026-08-24 판 PDF 를 열어 베꼈다. 그 표의 열은
 *   요인 · 정의 · 수준 · Δ1주 · σ20 · σ250 · 백분위
 * 이고 행은 셋이다:
 *   레벨  (1Y+3Y+10Y)/3     3.879    (%)
 *   스팁  10Y - 1Y          95.700   (bp)
 *   커브  2x3Y - 1Y - 10Y   -7.300   (bp)
 *
 * ★ 단위가 행마다 다르다. 레벨은 **수준의 평균이라 %**, 스팁·커브는 **차라서 bp** 다.
 *   PDF 의 95.700 이 그 증거다(0.957% 가 아니다). 한 열에 두 단위가 서므로 단위를
 *   행에 적어 넘긴다 — 열 머리에 한 번 적으면 두 행 중 하나가 거짓이 된다.
 *
 * ★ 변화분(`deltas`)은 레거시가 **이미 bp** 로 준다. 그래서 수준은 ×100 하지만
 *   변화분은 그대로 조합한다. 둘을 같이 ×100 하면 변화가 100배가 된다.
 */

/** 요인 하나. `coef` 는 `[1Y, 3Y, 10Y]` 에 걸리는 계수다. */
export type FactorDef = {
  id: 'level' | 'steep' | 'curve'
  label: string
  /** 화면이 그대로 찍는 정의. 리포트의 「정의」 열과 **같은 글자**여야 한다. */
  definition: string
  unit: '%' | 'bp'
  coef: [number, number, number]
  /**
   * 이 요인이 **어느 쪽으로 가면 우리에게 좋은가.**
   *
   * 레벨은 금리 평균이라 내리면 강세고 좋다. 스팁·커브는 **기울기**라 좋고 나쁨이 없다 —
   * 스티프닝이 득인지는 커브 포지션에 달렸고 우리는 포지션을 모른다. 커브 화면이
   * 3s10s 를 같은 까닭으로 색 없이 두므로 여기도 같아야 한다(한 화면 안에서 같은 양을
   * 다르게 칠하고 있었다).
   */
  good: Good
  /** 수준을 bp 로 올리나. 차(스팁·커브)만 올린다. */
  scaleTo: 1 | 100
}

export const FACTOR_TENORS = ['1Y', '3Y', '10Y'] as const

export const FACTOR_DEFS: FactorDef[] = [
  { id: 'level', label: '레벨', definition: '(1Y+3Y+10Y)/3', unit: '%', coef: [1 / 3, 1 / 3, 1 / 3], scaleTo: 1, good: 'down' },
  { id: 'steep', label: '스팁', definition: '10Y - 1Y', unit: 'bp', coef: [-1, 0, 1], scaleTo: 100, good: 'none' },
  { id: 'curve', label: '커브', definition: '2x3Y - 1Y - 10Y', unit: 'bp', coef: [-1, 2, -1], scaleTo: 100, good: 'none' },
]

export type FactorRow = {
  id: FactorDef['id']
  label: string
  definition: string
  unit: '%' | 'bp'
  /** 수준. 단위는 `unit`. */
  now: number | null
  /** 변화분(bp). 방향색은 **여기에만** 붙는다. */
  deltas: { d1: number | null; mtd: number | null; ytd: number | null }
  /** 요인의 백분위. **언제나 `null`** — 아래 `GAPS` 가 까닭을 말한다. */
  pct: null
  /** 어느 쪽이 좋은가. 정의에서 그대로 실려 나온다 — 화면이 행마다 분기하지 않게. */
  good: Good
}

/** 조합. 하나라도 못 잰 값이면 **전체가 못 잰 것**이다 — 빠진 테너를 0 으로 메우면
 *  스팁이 -10Y 가 되어 그럴듯한 틀린 수가 나온다. */
function combine(coef: readonly number[], parts: readonly (number | null)[]): number | null {
  let acc = 0
  for (let i = 0; i < coef.length; i++) {
    const v = parts[i]
    if (v == null || Number.isNaN(v)) return null
    acc += (coef[i] as number) * v
  }
  return acc
}

/** 테너 라벨에서 테너만. 레거시 라벨은 「국고 3Y」 꼴이다. */
export function tenorOf(label: string): string {
  return label.replace(/^\S+\s*/, '')
}

/** `universe` 의 govt 행에서 1Y·3Y·10Y 를 집는다. 없으면 `null` 자리. */
export function pickFactorTenors(rows: UniverseRow[]): (UniverseRow | null)[] {
  const govt = rows.filter((r) => r.kind === 'govt')
  return FACTOR_TENORS.map((t) => govt.find((r) => tenorOf(r.label) === t) ?? null)
}

export function factorRows(u: Universe): FactorRow[] {
  const picked = pickFactorTenors(u.rows)
  const levels = picked.map((r) => r?.now ?? null)
  const d1 = picked.map((r) => r?.deltas.d1 ?? null)
  const mtd = picked.map((r) => r?.deltas.mtd ?? null)
  const ytd = picked.map((r) => r?.deltas.ytd ?? null)

  return FACTOR_DEFS.map((f) => {
    const raw = combine(f.coef, levels)
    return {
      id: f.id,
      label: f.label,
      definition: f.definition,
      unit: f.unit,
      good: f.good,
      now: raw == null ? null : raw * f.scaleTo,
      deltas: {
        d1: combine(f.coef, d1),
        mtd: combine(f.coef, mtd),
        ytd: combine(f.coef, ytd),
      },
      /* 요인의 백분위는 **성분 백분위로 만들 수 없다.** 조합의 분위는 결합분포가 있어야
       * 나오고 `universe` 는 테너별 1년 레인지만 준다. 성분 백분위를 평균하면 그럴듯한
       * 수가 나오지만 그건 다른 양이다. ⇒ 지어내지 않고 `null`. */
      pct: null,
    }
  })
}

/* ══ 못 그리는 칸 — 이름으로 말한다 ════════════════════════════════════════════
 * 그냥 비워 두면 읽는 사람이 「0」 또는 「없음」으로 읽는다. 커브 화면이 레거시의
 * `absent` 계약을 쓰는 것과 같은 자리다.
 */
export type Gap = { id: string; label: string; reason: string }

export const FACTOR_GAPS: Gap[] = [
  {
    id: 'w1',
    label: 'Δ1주',
    reason:
      '/api/universe 변화분은 전일·월초·연초 셋. Δ1주 미수집.',
  },
  {
    id: 'sigma',
    label: 'σ20 · σ250',
    reason:
      '/api/universe 에 변동성 없음. 수준 시계열로 따로 재는 양.',
  },
  {
    id: 'pct',
    label: '요인 백분위',
    reason:
      '조합의 분위는 결합분포 필요. 테너별 1년 레인지 평균은 다른 양.',
  },
]

/* ══ 오늘 한눈에 — 큰 수 셋 ═══════════════════════════════════════════════════ */

export type Glance = {
  id: string
  label: string
  unit: '%' | 'bp'
  now: number | null
  /** 전일 변화분(bp). */
  d1: number | null
  /** 어느 쪽이 좋은가. 3s10s 는 기울기라 **좋/나쁨이 없다**. */
  good: Good
}

/** 국고 3Y · 10Y · 3s10s. 3s10s 는 차라서 bp 다(스팁과 같은 규칙). */
export function glance(u: Universe): Glance[] {
  const govt = u.rows.filter((r) => r.kind === 'govt')
  const at = (t: string) => govt.find((r) => tenorOf(r.label) === t) ?? null
  const y3 = at('3Y')
  const y10 = at('10Y')
  const gap = combine([-1, 1], [y3?.now ?? null, y10?.now ?? null])
  return [
    { id: 'govt3y', label: '국고 3Y', unit: '%', now: y3?.now ?? null, d1: y3?.deltas.d1 ?? null, good: 'down' },
    { id: 'govt10y', label: '국고 10Y', unit: '%', now: y10?.now ?? null, d1: y10?.deltas.d1 ?? null, good: 'down' },
    {
      id: 'spread3s10s',
      label: '3s10s',
      unit: 'bp',
      now: gap == null ? null : gap * 100,
      d1: combine([-1, 1], [y3?.deltas.d1 ?? null, y10?.deltas.d1 ?? null]),
      /* 기울기다 — 스티프닝이 득인지는 커브 포지션에 달렸고 우리는 포지션을 모른다.
         바로 위 요인 스코어보드의 스팁·커브를 같은 까닭으로 고쳤는데 여기가 남아
         **한 화면이 같은 양을 두 가지로 칠하고 있었다.** */
      good: 'none',
    },
  ]
}

/* ══ 아침 브리프 — 텔레그램 HTML 을 읽을 수 있는 조각으로 ══════════════════════
 *
 * `brief_final.txt` 는 **텔레그램으로 보낸 글**이라 HTML 이 섞여 있다: `&amp;` 엔티티와
 * `<a href="…">제목</a>`. 그대로 찍으면 화면에 `&amp;` 와 꺾쇠가 글자로 선다.
 *
 * `dangerouslySetInnerHTML` 은 쓰지 않는다 — 이 글은 **모델이 쓴 글**이고, 모델 출력에
 * 브라우저 실행 권한을 주는 셈이 된다. 그래서 여기서 조각으로 쪼개 React 가 그리게 한다.
 *
 * ★ **한 글자도 버리지 않는다.** 캐논 「말줄임 금지」. 태그 «표시»만 지우고 안의 글자는
 *   전부 남긴다. 링크는 주소를 잃지 않도록 `href` 로 들고 간다.
 * ★ 빈 줄은 **단락 경계**다. 줄을 버리지 않고 단락으로 묶는다 — 글의 구조는 저자의 것이다.
 */

export type BriefSpan = { text: string; href?: string }
export type BriefLine = { kind: 'title' | 'section' | 'body'; spans: BriefSpan[] }
/** 한 단락 = 빈 줄로 끊긴 줄 묶음. */
export type BriefBlock = BriefLine[]

const ENTITIES: [RegExp, string][] = [
  [/&lt;/g, '<'],
  [/&gt;/g, '>'],
  [/&quot;/g, '"'],
  [/&#0?39;/g, "'"],
  [/&apos;/g, "'"],
  [/&middot;/g, '\u00B7'],
  [/&nbsp;/g, ' '],
  /* `&amp;` 는 **맨 마지막**이다. 먼저 풀면 `&amp;lt;` 가 `<` 로 두 번 풀린다. */
  [/&amp;/g, '&'],
]

export function decodeEntities(s: string): string {
  let out = s
  for (const [re, to] of ENTITIES) out = out.replace(re, to)
  return out
}

const ANCHOR = /<a\s+href="([^"]*)"\s*>([\s\S]*?)<\/a>/g

function spansOf(line: string): BriefSpan[] {
  const spans: BriefSpan[] = []
  let at = 0
  for (const m of line.matchAll(ANCHOR)) {
    const i = m.index
    if (i > at) spans.push({ text: decodeEntities(line.slice(at, i)) })
    spans.push({ text: decodeEntities(strip(m[2] as string)), href: decodeEntities(m[1] as string) })
    at = i + m[0].length
  }
  if (at < line.length) spans.push({ text: decodeEntities(strip(line.slice(at))) })
  return spans.filter((s) => s.text.length > 0 || s.href)
}

/** 남은 태그 «표시»만 지운다(`<b>` 같은 것). 안의 글자는 그대로 남는다. */
function strip(s: string): string {
  return s.replace(/<[^>]*>/g, '')
}

export function parseBrief(raw: string): BriefBlock[] {
  const blocks: BriefBlock[] = []
  let cur: BriefBlock = []
  for (const line of raw.replace(/\r\n/g, '\n').split('\n')) {
    if (line.trim() === '') {
      if (cur.length) blocks.push(cur)
      cur = []
      continue
    }
    const kind: BriefLine['kind'] = line.startsWith('■')
      ? 'section'
      : blocks.length === 0 && cur.length === 0 && line.startsWith('[')
        ? 'title'
        : 'body'
    cur.push({ kind, spans: spansOf(line) })
  }
  if (cur.length) blocks.push(cur)
  return blocks
}

/* ══ D-n ══════════════════════════════════════════════════════════════════════ */

const DAY_MS = 86_400_000

/** 달력일 차. **영업일이 아니다** — D-n 은 데스크에서 달력으로 센다.
 *  못 읽는 날짜는 `null`(0 이 아니다). */
export function dDays(fromIso: string, toIso: string): number | null {
  const a = Date.parse(`${fromIso}T00:00:00Z`)
  const b = Date.parse(`${toIso}T00:00:00Z`)
  if (Number.isNaN(a) || Number.isNaN(b)) return null
  return Math.round((b - a) / DAY_MS)
}

export type CalEvent = {
  date: string
  time: string
  tz: string
  who: string
  kind: string
  title: string
}
export type Calendar = {
  generated: string
  today: string
  events: CalEvent[]
  sources: { id: string; rows?: number; future?: number; max_date?: string; note?: string; why?: string }[]
  absent: Gap[]
}

/** 오늘 이후의 이벤트에 D-n 을 붙여 앞에서 `limit` 개. 날짜순은 덤프가 이미 했다.
 *  ⚠ **오늘(D-0)도 든다** — 「다음」이 아니라 「오늘부터」다. */
export function nextEvents(cal: Calendar, todayIso: string, limit: number): (CalEvent & { dn: number | null })[] {
  return cal.events
    .map((e) => ({ ...e, dn: dDays(todayIso, e.date) }))
    .filter((e) => e.dn != null && e.dn >= 0)
    .slice(0, limit)
}

/** 한 표에 설 일정 — **오늘 것 전부 + 그 뒤 `limit` 개.**
 *
 * ★ 첫 판은 표를 둘(「오늘」·「다음」)로 갈랐는데 열이 똑같았고, 둘을 가르던 것이 이미
 *   **`D-n` 열 안에** 있었다(오늘은 0). 그래서 한 표로 잇는다.
 * ⚠ 이을 때 **같은 사건이 두 번 들어간다** — `nextEvents` 가 오늘도 들고 있기 때문이다.
 *   2026-11-03 실측에서 그대로 겪었다(리액트 「같은 키 둘」 오류 + 표에 같은 줄 두 번).
 *   그래서 **오늘은 오늘에서만, 뒤는 D>0 에서만** 가져온다.
 * ★ 한도는 **뒤에만** 건다. 오늘 것에 자리 한도를 걸면 「오늘 셋 중 둘」이 되고 화면이
 *   그 사실을 말하지 못한다 — 오늘은 안 자른다.
 */
export function eventRows(
  cal: Calendar,
  todayIso: string,
  limit: number,
): (CalEvent & { dn: number | null })[] {
  const dated = cal.events
    .map((e) => ({ ...e, dn: dDays(todayIso, e.date) }))
    .filter((e) => e.dn != null && e.dn >= 0)
  return [...dated.filter((e) => e.dn === 0), ...dated.filter((e) => (e.dn as number) > 0).slice(0, limit)]
}

/* ══ 상황판 — ops-board `status.json` ═════════════════════════════════════════
 *
 * 규율은 `ops-board/collect_status.py` 머리에서 그대로 물려받는다:
 *   ① **데이터가 비면 빨갛다** — 종료코드·HTTP 가 멀쩡해도.
 *   ② **못 물어본 것은 초록이 아니다** — `unknown` 은 따로 센다.
 *   ③ **모름은 노랑이지 회색이 아니다** — 회색은 사람이 초록으로 읽는다.
 *
 * ★ 그래서 `ok` 가 **아닌** 모든 것을 센다. `status` 에 우리가 모르는 글자가 들어오면
 *   `other` 로 가고 초록이 되지 않는다 — 「새 상태가 생기면 조용히 초록이 된다」를 막는다.
 */

export type OpsVerdict = 'ok' | 'fail' | 'unknown' | 'other'

export const OPS_SECTIONS = [
  { id: 'tasks', label: '예약작업' },
  { id: 'feed', label: '피드' },
  { id: 'backend', label: '호가 엔진' },
  { id: 'gate', label: '토큰 문' },
  { id: 'web', label: '배포' },
  { id: 'survival', label: '생존 묶음' },
] as const

export type OpsSection = {
  id: string
  label: string
  verdict: OpsVerdict
  /** 원천이 적은 까닭. 우리가 지어내지 않는다. */
  why: string
  /** 그 구역이 실제로 들고 있는 사실들 — 이름·값 짝. 값이 `null` 이면 못 잰 것. */
  facts: { k: string; v: string | number | boolean | null }[]
  rows: OpsRow[]
}

export type OpsRow = { name: string; verdict: string; why: string; last?: string; next?: string; rc?: number | null }

export type OpsStatus = Record<string, unknown> & {
  generated?: string
  host?: string
  n_fail?: number
  n_unknown?: number
}

function verdictOf(v: unknown): OpsVerdict {
  return v === 'ok' || v === 'fail' || v === 'unknown' ? v : 'other'
}

const FACT_LABEL: Record<string, string> = {
  n: '작업 수',
  n_fail: '실패',
  age_h: '최신 자료 경과(시간)',
  newest: '최신',
  uptime_h: '가동(시간)',
  clients: '붙은 클라이언트',
  ver: '버전',
  n_msg: '메시지 수',
  book_date: '책 날짜',
  book_http: '/book.json',
  token_set: '토큰 설정',
  masked: '마스킹',
  masked_tel: '전화 마스킹',
  no_token: '토큰 없이',
  with_token: '토큰 들고',
  n_drift: '어긋난 배포',
  bundles: '묶음',
  zips: 'zip',
  keystore: '키스토어',
  mb: '크기(MB)',
  age_d: '경과(일)',
  dir: '폴더',
  skipped: '걸러낸 작업',
  note: '적어 둔 것',
}

/** `status.json` 을 6구역으로. 모르는 키는 버리지 않고 `facts` 에 남긴다. */
export function opsSections(status: OpsStatus): OpsSection[] {
  return OPS_SECTIONS.map(({ id, label }) => {
    const raw = status[id]
    if (raw == null || typeof raw !== 'object') {
      /* 구역이 아예 없다 — ② 못 물어본 것은 초록이 아니다. */
      return { id, label, verdict: 'unknown' as OpsVerdict, why: '파일에 이 구역 없음.', facts: [], rows: [] }
    }
    const o = raw as Record<string, unknown>
    const rows = Array.isArray(o.rows) ? (o.rows as Record<string, unknown>[]) : []
    return {
      id,
      label,
      verdict: verdictOf(o.status),
      why: typeof o.why === 'string' ? o.why : '',
      facts: Object.entries(o)
        .filter(([k]) => k !== 'status' && k !== 'why' && k !== 'rows')
        .map(([k, v]) => ({
          k: FACT_LABEL[k] ?? k,
          v: Array.isArray(v) ? v.length : (v as string | number | boolean | null),
        })),
      rows: rows.map((r) => ({
        name: String(r.name ?? ''),
        verdict: String(r.verdict ?? 'other'),
        why: String(r.why ?? ''),
        last: typeof r.last === 'string' ? r.last : undefined,
        next: typeof r.next === 'string' ? r.next : undefined,
        rc: typeof r.rc === 'number' ? r.rc : null,
      })),
    }
  })
}

export type OpsTally = {
  n: number
  ok: number
  fail: number
  unknown: number
  other: number
  /** 파일이 적어 둔 수와 우리가 센 수가 다른가. 다르면 둘 중 하나가 낡았다. */
  mismatch: string | null
}

export function opsTally(status: OpsStatus, sections: OpsSection[]): OpsTally {
  const count = (v: OpsVerdict) => sections.filter((s) => s.verdict === v).length
  const t = {
    n: sections.length,
    ok: count('ok'),
    fail: count('fail'),
    unknown: count('unknown'),
    other: count('other'),
  }
  /* ★ 파일도 제 손으로 센 수를 들고 있다. 두 수를 **대사**한다 — 같은 사실이 두 자리에
   * 적혀 있으면 한 자리는 반드시 낡는다(그걸 화면이 말해야 한다). */
  const parts: string[] = []
  if (typeof status.n_fail === 'number' && status.n_fail !== t.fail)
    parts.push(`고장: 파일 ${status.n_fail} 대 세어 보니 ${t.fail}`)
  if (typeof status.n_unknown === 'number' && status.n_unknown !== t.unknown)
    parts.push(`모름: 파일 ${status.n_unknown} 대 세어 보니 ${t.unknown}`)
  return { ...t, mismatch: parts.length ? parts.join(' · ') : null }
}

/** `2026-10-30 15:14:50` 꼴이 몇 시간 전인가. 못 읽으면 `null`(0 이 아니다). */
export function ageHours(generated: string | undefined, nowMs: number): number | null {
  if (!generated) return null
  const t = Date.parse(generated.replace(' ', 'T'))
  if (Number.isNaN(t)) return null
  return (nowMs - t) / 3_600_000
}

/* ══ 파일 읽기 — 리포 밖도 포함 ═══════════════════════════════════════════════
 * 이 셋은 **서버에서만** 돈다. 브라우저는 `/api/ops`·`/api/brief` 로 같은 바이트를 받는다.
 */

/** 02_apps — 이 리포(`argus/apps/web`) 에서 셋 위. 환경변수로 덮을 수 있게 둔다. */
function appsDir(): string {
  return process.env.ARGUS_APPS_DIR ?? path.resolve(process.cwd(), '..', '..', '..')
}

export type BriefFile = {
  /** 폴더 이름 `YYYYMMDD`. */
  stamp: string
  /** 그 폴더가 오늘인가. 아니면 「가장 최근」을 보여주고 있다는 뜻이다. */
  isToday: boolean
  text: string
  file: string
}

export const BRIEF_SOURCE = 'imx-brief data/<YYYYMMDD>/brief_final.txt'

/** 오늘 폴더가 없으면 **가장 최근** 폴더. 주말·휴일에는 금요일 것이 남는다
 *  (2026-10-31·11-01 에는 `brief_final.txt` 가 아예 없다 — 실측). */
export function readBrief(todayStamp: string): BriefFile | null {
  const root = path.join(appsDir(), 'imx-brief', 'data')
  let dirs: string[]
  try {
    dirs = fs
      .readdirSync(root, { withFileTypes: true })
      .filter((e) => e.isDirectory() && /^\d{8}$/.test(e.name))
      .map((e) => e.name)
      .sort()
      .reverse()
  } catch {
    return null
  }
  for (const stamp of dirs) {
    if (stamp > todayStamp) continue
    const file = path.join(root, stamp, 'brief_final.txt')
    try {
      const text = fs.readFileSync(file, 'utf8')
      if (text.trim() === '') continue
      return { stamp, isToday: stamp === todayStamp, text, file }
    } catch {
      /* 그 날 폴더에 브리프가 없다 — 다음(더 이른) 날을 본다. */
    }
  }
  return null
}

export const OPS_SOURCE = 'ops-board/status.json'

export function readOps(): OpsStatus | null {
  const file = path.join(appsDir(), 'ops-board', 'status.json')
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as OpsStatus
  } catch {
    return null
  }
}

/* ══ 덤프 → 화면 주인 표 ═══════════════════════════════════════════════════════
 *
 * 어느 덤프의 빈칸(`absent[]`)이 어느 화면 몫인가. 캐논 §「계보 — 화면에서 뺀다」가
 * 걷어낸 패널 서른 몫의 **수**가 이 표를 지나 셈된다.
 *
 * ★ **글을 베끼지 않는다.** 항목은 덤프 파일 안에 있다 — 베껴 두면 수가 두 자리에서
 *   갈리고, 덤프가 고쳐져도 베낀 쪽만 낡는다.
 * ★ 화면 이름은 **매핑에 적는다.** 파일명으로 유도하면 `risk.json` 에서 틀린다 —
 *   그 덤프는 한 화면 몫이 아니다.
 * ★ 「0」과 「아직 못 잰다」를 섞지 않는다: 덤프를 **못 읽은 것**과 읽었는데 **빠진 게
 *   없는 것**은 다른 사실이라 따로 센다. 앞의 수는 모름이고 뒤의 수는 0 이다.
 *   그 둘을 가르는 자리가 `tools/check_gaps.py` 다.
 */

/** 어느 덤프가 어느 화면 몫인가. 읽어서 적었다 — 파일명 추측이 아니다.
 *
 * ⚠ **화면을 합치면 여기도 고친다.** 2026-11-04 에 세 줄이 **없는 라우트**를 가리키고
 *   있었다 — 이 수는 글자로만 서서 `tools/check_routes.py` 도 못 잡고, 상황판이 조용히
 *   죽은 주소를 적고 있었다(`risk/factor` 는 레인 하나가 `risk/loss` 로 합치고 지운
 *   폴더다 · `macro_fx.json` 은 애초에 FX 탭 덤프인데 `macro/transmission` 으로 적혀
 *   있었다 — `lib/fx.ts` 머리말이 「`lib/macro.ts` 가 `macro_fx.json` 을 맡는다」고
 *   적었지만 **읽는 화면은 `fx/{fx,basis,commodity}` 셋**이다).
 *   `guards/gap-owners.test.ts` 가 이제 이 표를 `lib/ia.ts` 의 라우트와 대사한다. */
export const GAP_OWNERS: Record<string, string> = {
  'calendar.json': 'cal/events',
  /* 2026-11-06 — cal 세 라우트가 `cal/events` 하나로 합쳤고(job3), 2026-11-09 에
     [OWNER] 「창에서 스크롤하는거 싫은데 … 상단탭에 양을 늘리면 그만임」으로 **다섯**이
     됐다. calendar_tab.json 을 읽는 패널은 둘이고 **둘 다 events 를 떠났다** —
     미 재무부 입찰은 `cal/ust`, FOMC 세부 일정은 `cal/policy`.
     ⚠ 한 파일에 주인을 하나만 적는 표라 **읽는 양이 큰 쪽**(미 재무부 입찰)을 적는다. */
  'calendar_tab.json': 'cal/ust',
  'credit_curve.json': 'curve/credit',
  'curve_hist.json': 'curve/curve',
  /* ⛔ 2026-11-06 — `flow/intraday`·`flow/offshore` 은퇴로 flow_intraday.json·
     flow_offshore.json 은 **주인이 없다**(job3). 읽는 화면이 없으므로 여기 적지 않는다 —
     없는 라우트를 적으면 이 가드가 바로 잡는 실수다.
     ★ 2026-11-09 — `fills.json` 은 **목록에서 빠진 게 아니라 없어졌다**([OWNER]
       「Quote 삭제」). 덤프 단계·스크립트·자료를 같이 지웠으므로 주인 없는 파일이 아니다.
     ⚠ 남은 둘은 **일부러 둔다**: `flow_intraday.json` 이 장중 누적경로(15슬롯)의 원천이고
       Flow 를 OHLC 로 그리는 레인이 그것을 쓴다. 안 읽힌다고 지우면 그 레인이 죽는다. */
  'flow_daily.json': 'flow/recap',
  'flow_holdings.json': 'flow/holdings',
  /* 2026-11-04 — 「대차 (숏)」이 `flow/holdings`(보유 · 대차) 로 합쳐졌다. */
  'flow_lending.json': 'flow/holdings',
  'fx_bbg.json': 'fx/fx',
  'macro_bbg.json': 'macro/global',
  /* 2026-11-09 — `macro/dash` 가 여덟 화면으로 갈렸고(창 스크롤 0 레인) `macro_core.json`
     을 읽는 화면은 `korea`·`fin`·`decomp` 셋이다. 주인은 **하나만** 적는 원장이라 덤프의
     몸통(한국 거시·국제수지·대외 대사)이 선 `macro/korea` 로 적는다 — 앞 판의
     `macro/dash` 는 이제 이 덤프를 **안 읽는다**(라우트는 살아 있어 가드가 조용했을 자리다). */
  'macro_core.json': 'macro/korea',
  'macro_fx.json': 'fx/fx',
  /* 2026-11-09 — `news/live` 에서 리서치 감시 패널이 `news/watch` 로 갔다(창 스크롤 레인).
     `news.json`(research.db 덤프)을 읽는 화면은 이제 셋(`watch`·`archive`·`registry`)이고
     **`live` 는 안 읽는다** — 주인을 「오늘 새 글」이 선 화면으로 옮긴다. */
  'news.json': 'news/watch',
  /* 2026-11-12 — `risk/paper` 가 **나갔다**(Scenario 2판: 백테스트·시뮬레이션 둘만).
     `risk.json` 을 실제로 읽는 화면은 **`curve/rates`** 다 — VaR·헤지 표
     (`lib/risk.ts::lossRows`·`hedgeRows`)가 2026-11-04 에 그리로 옮겨 가 있었고,
     페이퍼 북은 그 덤프를 한 번도 안 읽었다(라이브 `/api/v2/paper` 를 읽었다).
     ⇒ 주인을 **그 수가 실제로 서는 화면**으로 옮긴다. 이 줄이 낡으면 상황판이
     죽은 주소를 사실처럼 적는다(이 표 머리의 그 결함). */
  'risk.json': 'curve/rates',
  /* 2026-11-04 — 팩터 분해가 risk/loss(손실 · 헤지 · 팩터) 의 조각으로 들어갔었다.
     2026-11-06 — risk/loss 가 nav 에서 나가며 `scan/rv` 로 옮겼다(job3, 「three PCA
     panels mounted on scan」).
     2026-11-09 — `scan/rv` 를 탭으로 쪼개며 PCA 셋이 제 화면으로 나갔다 ⇒ 주인은
     `scan/factor`(설명력·로딩) 다. 분해(`scan/decomp`)도 **같은 덤프**를 읽는데 주인은
     하나만 적는다 — 둘을 적으면 상황판이 같은 빈칸을 두 번 센다. */
  'risk_factor.json': 'curve/factor',
  'scan_ta.json': 'scan/ta',
  'today_snapshot.json': 'today/home',
}

/* ⚠ **읽는 쪽은 화면이 아니다**(2026-11-09). [OWNER] 「할 일 목록은 화면에서 빼고
 *   문서로만」 ⇒ `today/status` 의 전폭 패널과 그 덤프 리더(`readMovedGaps`)를 뗐다.
 *   이 표는 남는다 — **세는 자가 `tools/check_gaps.py`** 로 옮겼고, 거기서 파일 →
 *   화면을 말할 때 이 표가 정본이다(`guards/gap-owners.test.ts` 가 라우트와 대사한다).
 *   항목 자체는 덤프의 `absent[]` 에 있다. 글로 베끼는 자리는 없다. */

export const CALENDAR_SOURCE = 'public/data/calendar.json (scripts/dump_calendar.py)'

export function readCalendar(): Calendar | null {
  const file = path.join(process.cwd(), 'public', 'data', 'calendar.json')
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as Calendar
  } catch {
    return null
  }
}

/* ══════════════════════════════════════════════════════════════════════════════
 * 장전 · 장마감 브리핑 — 「오늘」의 두 판
 * ══════════════════════════════════════════════════════════════════════════════
 *
 * 본보기는 주식 서비스의 장전/장마감 브리핑이다. **구조만** 가져온다:
 *   머리(판 · 톤 · 시각 · 읽는 시간) → 한 줄 → 큰 수 여섯 → 번호 넷 → 탭.
 *
 * ★★★ 가져온 것의 핵은 **장마감 판이 그날 아침 자기 판을 채점하는 것**이다. 그것이
 *   우리 캐논의 **사전등록 → 판정**과 같은 물건이고, 그래서 이 파일은 채점을 «짓지» 않고
 *   **아침에 쓴 파일을 읽어서** 센다(`scripts/dump_today_card.py` 가 쓴다). 파일이 없으면
 *   칸을 비우고 까닭을 적는다 — 없는 채점을 만들어 내면 화면이 규약을 깬다.
 *
 * ★ 버린 것 셋(그대로 옮기면 깨진다):
 *   ① **인과 헤드라인** — 본보기는 「미 기술주 조정과 유가 하락…전망」처럼 원인과 전망을
 *      한 줄에 적는다. 우리는 그 인과를 재지 않았다. 여기서 만드는 한 줄은 **수의 나열**이고
 *      기계가 조립한다(`premarketLine`·`closeLine`) — 사람이 쓴 전망이 아니다.
 *   ② **종목 랭킹** — 지표물이 6~8개라 「상위 10」이 성립하지 않는다. 축을 **테너 × 상품**
 *      으로 바꾼다(`tenorGrid`).
 *   ③ **실시간 거래대금** — 장외 체결은 T+1 이다(DESIGN_onedesk §3).
 */

/* ══ 시계 — 어느 판을 먼저 펼치나 ═══════════════════════════════════════════════
 * ⚠ 판을 **고르는** 것이지 자료를 고르는 것이 아니다. 두 판 다 제 기준일을 적고, 장마감
 *   판은 언제 봐도 «가장 최근 종가»를 보여 준다(오늘 종가가 아직 없으면 어제 것이다).
 */
export type Phase = 'premarket' | 'close'

/** 국채 장외·선물이 닫히는 시각(KST). 이 시각 뒤에는 장마감 판을 먼저 펼친다. */
export const CLOSE_AT = { hour: 15, minute: 30 } as const

export function phaseOf(now = new Date()): Phase {
  const mins = now.getHours() * 60 + now.getMinutes()
  return mins < CLOSE_AT.hour * 60 + CLOSE_AT.minute ? 'premarket' : 'close'
}

/* ══ 국면 — **지금이 언제인가를 화면이 말한다** ═══════════════════════════════════
 * `phaseOf` 는 「어느 판을 먼저 보일까」를 고르는 자이고, 이것은 「지금 시장이 어느 국면인가」다.
 * 둘은 다른 물건이다 — 15:30 에 판은 장마감으로 넘어가지만 그날 종가가 아직 안 들어올 수 있고,
 * 아침 10시에 장마감 판을 손으로 골라 어제 종가를 볼 수도 있다. 그래서 국면은 따로 적는다.
 *
 * 09:00·15:30 은 KRX 정규장 시각이다 — 우리가 정한 수가 아니다. 주말·휴장일은 **모른다**(장
 * 달력이 이 화면에 없다). 그래서 「장중」이라고만 하고 「열려 있다」고는 하지 않는다. */
export const OPEN_AT = { hour: 9, minute: 0 } as const

export type Session = {
  key: 'before' | 'during' | 'after'
  /** 화면에 서는 말. */
  label: string
  /** 다음 경계가 몇 시이고 그때 무엇이 되는가. */
  next: string
}

export function sessionOf(now = new Date()): Session {
  const mins = now.getHours() * 60 + now.getMinutes()
  const open = OPEN_AT.hour * 60 + OPEN_AT.minute
  const close = CLOSE_AT.hour * 60 + CLOSE_AT.minute
  if (mins < open) return { key: 'before', label: '개장 전', next: '09:00 개장' }
  if (mins < close) return { key: 'during', label: '장중', next: '15:30 장 마감' }
  return { key: 'after', label: '장 마감 뒤', next: '내일 09:00 개장' }
}

/** 본보기 머리의 `26.11.03 07:32` 꼴. */
export function clockLabel(now = new Date()): string {
  const p = (n: number) => `${n}`.padStart(2, '0')
  return `${`${now.getFullYear()}`.slice(2)}.${p(now.getMonth() + 1)}.${p(now.getDate())} ${p(now.getHours())}:${p(now.getMinutes())}`
}

/* ══ 읽는 시간 — **세어서** 적는다 ═══════════════════════════════════════════════
 * 본보기는 「읽는 시간 4분」을 적는다. 우리가 그 수를 지어내면 거짓말이므로, 화면에 실제로
 * 서는 글자를 세고 분당 속도를 **같이 적는다**. 속도는 가정이고, 글자 수는 측정이다.
 */
export const READ_CHARS_PER_MIN = 500

export type ReadTime = { chars: number; minutes: number; perMinute: number }

/** 공백을 뺀 글자 수. 글이 하나도 없으면 **0분**이다(1분으로 올리지 않는다 — 없는 글에
 *  읽는 시간을 붙이면 그것도 지어낸 수다). */
export function readingTime(texts: readonly string[]): ReadTime {
  let chars = 0
  for (const t of texts) chars += t.replace(/\s+/g, '').length
  return {
    chars,
    minutes: chars === 0 ? 0 : Math.max(1, Math.round(chars / READ_CHARS_PER_MIN)),
    perMinute: READ_CHARS_PER_MIN,
  }
}

/* ══ 세 칸 — 「내림 · 보합 · 오름」 ══════════════════════════════════════════════
 * 아침 판의 전망과 저녁 판의 실현을 **같은 칸**으로 가른다. 둘이 다른 자로 재면 채점이
 * 성립하지 않는다. 문턱은 한 곳(`BAND_BP`)에 있고, **카드에는 복사돼 실린다** —
 * 문턱을 나중에 고쳐도 옛 카드는 옛 문턱으로 채점된다(`scoreCard`).
 */
export type Band = 'down' | 'flat' | 'up'

/** 보합으로 볼 폭(bp). 2bp 는 **사전에 고정한 값**이고 자료에서 고른 수가 아니다. */
export const BAND_BP = 2

/** bp 변화 → 세 칸. 못 잰 값은 **보합이 아니다**(`null`). */
export function bandOf(deltaBp: number | null | undefined, threshold = BAND_BP): Band | null {
  if (deltaBp == null || Number.isNaN(deltaBp)) return null
  if (deltaBp <= -threshold) return 'down'
  if (deltaBp >= threshold) return 'up'
  return 'flat'
}

/** 수가 어디로 갔나 — 값에 붙는 말. */
export const BAND_WORD: Record<Band, string> = { down: '내림', flat: '보합', up: '오름' }

/** 아침 판이 적는 말. 「우호」는 **원화 금리가 내릴 쪽**이라는 뜻이다. */
export const STANCE_WORD: Record<Band, string> = { down: '우호', flat: '중립', up: '비우호' }

/** 저녁 판이 적는 말. 금리가 내렸으면 채권은 강세다. */
export const CLOSE_WORD: Record<Band, string> = { down: '강세', flat: '보합', up: '약세' }

/* ══ 야간 스냅샷 — `public/data/today_snapshot.json` ══════════════════════════════
 * ★ **어젯밤 미 종가가 아침에 있다.** `bbg_data.timeseries` 의 `inserted_at` 이 UTC 라서
 *   `trade_date = d` 행(= d 의 종가)이 KST d+1 07:20 에 들어온다. 이 사실을 리포의 두 자리가
 *   다르게 적고 있었고, `scripts/dump_today.py` 머리가 imx-brief 글과 대사해 확정했다.
 * ★ 색(`good`)과 그 **까닭**을 덤프가 칸마다 싣는다 — 화면이 색을 고르지 않는다.
 */
export type SnapRow = {
  id: string
  label: string
  /** 큰 수 여섯에 드나. 덤프가 고른다 — 화면이 id 목록을 또 들고 있으면 둘이 갈린다. */
  big: boolean
  ticker: string
  source: string
  unit: string
  /** 변화의 단위. 금리는 bp · 가격·지수는 % · 달러원은 원. **한 칸에 섞지 않는다.** */
  deltaUnit: string
  now: number | null
  prev: number | null
  prevDate: string | null
  delta: number | null
  deltaPct: number | null
  good: Good
  /** 왜 이 색인가(또는 왜 색이 없는가). 화면이 그대로 적는다. */
  goodWhy: string
  what: string
  asof: string
  ageDays: number | null
  insertedUtc: string | null
  insertedKst: string | null
}

export type SnapSource = {
  id: string
  file: string
  rows: number | null
  min: string
  max: string
  cadence: string
  ageDays: number | null
  level: string
  note: string
}

export type TodaySnapshot = {
  generated: string
  today: string
  store: {
    table: string
    asof: string
    collectedUtc: string | null
    collectedKst: string
    note: string
  }
  sources: SnapSource[]
  absent: Gap[]
  overnight: { asof: string; rows: SnapRow[] }
  kr: { rows: SnapRow[] }
}

export const SNAPSHOT_FILE = 'public/data/today_snapshot.json'
export const SNAPSHOT_SOURCE = 'public/data/today_snapshot.json (scripts/dump_today.py)'
export const SNAPSHOT_HOWTO = 'python scripts/dump_today.py --write'

const GOODS: readonly Good[] = ['up', 'down', 'none']

/** 모양만 본다. `good` 이 우리가 아는 셋이 아니면 **조용히 'none' 으로 떨어뜨리지 않고**
 *  파일 전체를 못 읽은 것으로 본다 — 색을 기계가 멋대로 고르면 그게 조용한 결함이다. */
export function readSnapshot(): TodaySnapshot | null {
  const file = path.join(process.cwd(), SNAPSHOT_FILE)
  let data: TodaySnapshot
  try {
    data = JSON.parse(fs.readFileSync(file, 'utf8')) as TodaySnapshot
  } catch {
    return null
  }
  const rows = [...(data.overnight?.rows ?? []), ...(data.kr?.rows ?? [])]
  if (!data.store || rows.length === 0) return null
  if (rows.some((r) => !GOODS.includes(r.good))) return null
  return data
}

/* ══ 큰 수를 몇 개까지 세우나 ══════════════════════════════════════════════════════
 *
 * **본보기를 눈으로 보고 고친 수다**(2026-11-03, `scratchpad/stockeasy/shots/`):
 *   · `home_s0` — 24px 급 큰 수가 **둘**(코스피·코스닥). 나머지는 전부 작은 글씨 띠다.
 *   · `brief338_s0` · `close337_s0` — 브리핑 머리에는 큰 수가 **하나도 없다.** 제목이
 *     제일 크고, 스냅샷은 **탭 안의 타일 여섯**으로 들어가 있다(20px 급).
 * 우리는 **여섯을 24px 로** 머리에 세우고 있었다. 여섯이 같은 크기로 서면 「이 화면의 답이
 * 무엇인가」가 안 갈린다 — 캐논 §세 층 ①도 「큰 수 **서넛**」이라 적는다.
 *
 * ★ **자르는 게 아니라 내린다.** 띠에서 빠진 계열은 바로 아래 야간 표로 간다. 그래서
 *   `bigRows` 와 `detailRows` 는 **한 벌로** 나눈다 — 둘을 따로 거르면 어느 쪽에도 안 드는
 *   계열이 조용히 사라진다(시험이 「합이 전부다」를 못박는다).
 * ★ 어느 계열이 띠에 설 **자격**이 있나는 덤프(`big`)가 정하고, **몇 개까지**는 화면의 몫이다.
 */
export const HEADLINE_MAX = 4

export const bigRows = (s: TodaySnapshot): SnapRow[] =>
  s.overnight.rows.filter((r) => r.big).slice(0, HEADLINE_MAX)

export const detailRows = (s: TodaySnapshot): SnapRow[] => {
  const up = new Set(bigRows(s).map((r) => r.id))
  return s.overnight.rows.filter((r) => !up.has(r.id))
}

/** 큰 수 여섯 → `components/HeadlineStrip` 이 읽는 모양.
 *
 *  ★ 변화의 단위를 **눈썹에** 적는다. 그 띠는 수준의 단위만 그리므로, bp 와 % 가 한 줄에
 *    서면 어느 칸이 어느 단위인지 사라진다. 컴포넌트를 고치지 않고 글자로 푼다. */
export function snapHeadlines(s: TodaySnapshot): Headline[] {
  return bigRows(s).map((r) => ({
    key: r.id,
    eyebrow: `${r.label} · Δ${r.deltaUnit}`,
    level: r.now,
    unit: r.unit,
    d1: r.delta,
    good: r.good,
    digits: r.unit === '%' ? 3 : 2,
  }))
}

/* ══ 장마감 큰 수 넷 ════════════════════════════════════════════════════════════
 * 커브 화면의 셋(`lib/curve.ts::headlines` — 국고 3Y · 10Y · 3s10s)을 **그대로 쓰고**
 * 「금리 내린 테너 수」를 더한다. 같은 수를 두 번 짜지 않는다.
 *
 * ★ 첫 판은 **국채선물 가격 둘**을 더해 여섯이었다. 본보기를 눈으로 보고 뺐다(위
 *   `HEADLINE_MAX` 의 까닭) — 그 둘은 **「요인 · 선물」 탭의 국채선물 표**에 가격·내재금리·
 *   저평가 여섯 줄로 이미 선다. 띠에서 빼는 것은 **지우는 것이 아니라 한 번만 적는 것**이다.
 */
export function closeHeadlines(u: Universe): Headline[] {
  const fut = (label: string): Headline | null => {
    const r = u.rows.find((x) => x.label === label)
    if (!r) return null
    return {
      key: r.id,
      eyebrow: `${label} · Δ가격`,
      level: r.now,
      unit: r.unit,
      d1: r.deltas.d1,
      /* 한 표에 가격·내재금리·저평가가 섞여 있어 행마다 좋/나쁨이 다르다 — 정본은 `lib/curve`. */
      good: futuresGood(r.label),
      digits: 2,
    }
  }
  const t = tenorTally(u)
  const count: Headline = {
    key: 'tenor-down',
    eyebrow: `금리 내린 테너 · 국고 ${t.n}칸 중`,
    level: t.down,
    unit: '칸',
    /* 어제의 「내린 칸 수」를 안 들고 있다 ⇒ 변화는 **0 이 아니라 못 잰 것**이다. */
    d1: null,
    good: 'none',
    digits: 0,
  }
  /* `fut` 은 남겨 둔다 — 다음 사람이 「선물이 띠에 있었나」를 물을 때 **없앤 게 아니라
     옮겼다**를 코드가 말해야 한다. 쓰지 않는다는 것을 `void` 로 적는다. */
  void fut
  return [...headlines(u), count]
}

/* ══ 금리 내린 테너 수 — 본보기의 「상승·하락 종목수」 ═════════════════════════════
 * ★ 「0」과 「못 잰 것」을 섞지 않는다: `d1` 이 `null` 인 칸은 `absent` 로 따로 센다.
 *   셋을 더해 `n` 이 되는지는 시험이 못박는다.
 */
export type TenorTally = { n: number; down: number; up: number; flat: number; absent: number }

export function tenorTally(u: Universe): TenorTally {
  const govt = u.rows.filter((r) => r.kind === 'govt')
  const t: TenorTally = { n: govt.length, down: 0, up: 0, flat: 0, absent: 0 }
  for (const r of govt) {
    const d = r.deltas.d1
    if (d == null || Number.isNaN(d)) t.absent += 1
    else if (d < 0) t.down += 1
    else if (d > 0) t.up += 1
    else t.flat += 1
  }
  return t
}

/* ══ 테너 × 상품 격자 — 본보기의 「주도주·업종」 ══════════════════════════════════
 * 지표물이 6~8개라 「상위 10」이 성립하지 않는다(DESIGN_onedesk §3 의 버리는 칸 ①).
 * 축을 **상품 × 테너**로 바꾸면 성립한다.
 *
 * ★ 칸은 **전일 대비 bp 하나**다. 수준을 같은 격자에 올리면 국고(%)와 스프레드(bp)가 한
 *   격자에 섞인다 — 레거시 계약상 **변화분은 어느 kind 든 bp** 이므로 변화만 그린다.
 * ★ 상품 이름은 **마지막 토막을 떼어** 만든다. 기존 `tenorOf` 는 첫 토막을 떼므로
 *   「회사 AAA 10Y」가 「AAA 10Y」가 된다 — 등급이 상품의 일부인 행에서 깨진다.
 */
export function splitLabel(label: string): { product: string; tenor: string } {
  const parts = label.trim().split(/\s+/)
  if (parts.length < 2) return { product: label.trim(), tenor: '' }
  return { product: parts.slice(0, -1).join(' '), tenor: parts[parts.length - 1] as string }
}

/** 행 하나가 **무엇인지** 보고 좋/나쁨을 고른다. 한 격자에 kind 가 섞이므로 행마다 다르다.
 *
 *  · 국고·크레딧 — 금리와 **국고 대비 스프레드**는 내리면 채권 강세다(`credit/curve` 선례).
 *  · BSS · 퓨처스왑 — 「싸냐 비싸냐」(RV)다. 좁혀지는 게 좋은지는 **스왑 포지션을 알아야**
 *    말할 수 있고 우리는 그걸 모른다 ⇒ 색을 안 입힌다.
 *  · 국채선물 — 가격·내재금리·저평가가 섞여 있어 `lib/curve::futuresGood` 이 가른다. */
export function rowGood(row: UniverseRow): Good {
  if (row.kind === 'futures') return futuresGood(row.label)
  if (row.kind === 'govt' || row.kind === 'credit') return 'down'
  return 'none'
}

/* ══ 우리가 보는 크레딧 — 여덟 ════════════════════════════════════════════════════
 *
 * [OWNER 2026-11-03] 「우리가 보는 크레딧은 **국고채 · 통안채 · 공사채 AAA · 산금채 AAA ·
 *   은행채 AAA · 카드채 AA+ · 캐피탈채 AA- · 회사채 AAA** 의 각 테너들만 확인하고 나머지는
 *   별로 관심 없음.」 (`CLAUDE.md` §우리가 보는 크레딧 — 여덟)
 *
 * ★ **섹터가 아니라 섹터+등급이 한 칸이다.** 「은행채」가 아니라 「은행채 AAA」다 —
 *   등급을 떼면 다른 물건이 섞인다.
 * ★ 이름은 **덤프(`public/data/credit_curve.json`)의 것**을 쓴다. 레거시 `/api/universe` 는
 *   같은 물건을 「특수」·「기타금융」처럼 짧게 부르고, 두 이름이 한 사이트에 섞이면 사람이
 *   다른 물건으로 읽는다. 매핑은 **여기 한 곳**이다.
 *
 * ⚠ `/api/universe` 의 「회사 AA−」는 **U+2212 빼기표**이고 덤프의 「회사채 AA-」는 ASCII
 *   하이픈이다. 눈으로는 같은 글자라 **키를 손으로 베끼면 조용히 안 맞는다** — 그래서 키에
 *   이스케이프를 적어 둔다. 모르는 이름은 **버리지 않고 제 이름 그대로** 쓴다(아래 참조).
 */
export const CREDIT_NAME: Readonly<Record<string, string>> = {
  /*  ★★★ 값을 **손으로 적지 않는다** — `lib/sectors.ts` 의 `DUMP_LABELS` 가 정본이다.
      같은 글자를 두 자리에 적으면 한 자리는 반드시 낡는다(CLAUDE.md 「값은 한 곳에만」).
      ⚠ 여기 글자는 **화면에 쓰는 이름이 아니라 덤프와 짝짓는 열쇠**다. 화면에 쓰는 이름은
        `sectorLabel(code)` 이고 그쪽이 「특은채」다 [OWNER 2026-11-04]. */
  국고: DUMP_LABELS.KTB,
  통안: DUMP_LABELS.MSB,
  산금: DUMP_LABELS.KDB,
  특수: DUMP_LABELS.SPB,
  은행: DUMP_LABELS.BD,
  카드: DUMP_LABELS.CARD,
  기타금융: DUMP_LABELS.OFB,
  '회사 AAA': DUMP_LABELS.CB1,
  '회사 AA+': '회사채 AA+',
  '회사 AA': '회사채 AA',
  '회사 AA−': '회사채 AA-',
  '회사 A': '회사채 A',
}

/** 레거시 이름 → 덤프 이름. **모르는 이름은 그대로 돌려준다** — 새 섹터가 생겨도 조용히
 *  사라지지 않게. 사라지면 읽는 사람은 그런 섹터가 있다는 것조차 모른다. */
export function creditName(product: string): string {
  return CREDIT_NAME[product] ?? product
}

/** 오너가 「본다」고 적은 여덟. **덤프 이름**으로 적는다 — 비교하는 쪽도 그 이름을 쓴다. */
export const CREDIT_EIGHT: readonly string[] = [
  DUMP_LABELS.KTB,
  ...SECTOR_CODES.map((c) => DUMP_LABELS[c]),
]

/** 이 화면이 **그리는** 크레딧인가.
 *
 * [OWNER 2026-11-03 「지워」] 회사채 AA+·AA·AA-·A 넷은 **화면에서도 덤프에서도 뺀다.**
 * 첫 판은 접어 뒀는데 오너가 정정했다 — **거르개 뒤에 숨겨 두는 것도 아니다**(`CLAUDE.md`
 * §우리가 보는 크레딧 — 여덟). 숨긴 것은 다음 사람이 다시 꺼내 놓기 때문이다.
 * 되돌리려면 `CREDIT_EIGHT` 한 줄이면 된다 — 그 한 줄이 **오너 결정이 적힌 자리**다.
 *
 * ★ **BSS·퓨처스왑은 크레딧이 아니다.** 스왑스프레드와 선물스왑이라 오너 목록의 대상이
 *   아니고, 「목록에 없다」를 이유로 내리면 **다른 물건을 크레딧 자로 자르는** 것이 된다.
 */
export function gridKeeps(kind: UniverseRow['kind'], name: string): boolean {
  if (kind !== 'credit' && kind !== 'govt') return true
  return CREDIT_EIGHT.includes(name)
}

export type GridCell = { label: string; now: number | null; d1: number | null; pct: number | null }
export type GridRow = {
  id: string
  label: string
  unit: string
  good: Good
  cells: (GridCell | null)[]
}
export type TenorGrid = {
  tenors: string[]
  rows: GridRow[]
  /** 오너 결정으로 **안 그린** 이름들. 화면은 이것을 「못 그리는 것」에 한 줄로 적는다 —
   *  자료를 숨겨 두는 게 아니라 **범위를 말하는 것**이다. 자료에서 세므로 안 낡는다. */
  dropped: string[]
}

/** 격자에 드는 kind — 변화분이 bp 로 비교되는 것만. 선물(가격)은 제 표에 선다. */
export const GRID_KINDS: readonly UniverseRow['kind'][] = ['govt', 'credit', 'bss', 'futuresswap']

export function tenorGrid(u: Universe, kinds: readonly UniverseRow['kind'][] = GRID_KINDS): TenorGrid {
  const tenors: string[] = []
  const order: string[] = []
  const dropped: string[] = []
  const by = new Map<string, { row: UniverseRow; tenor: string }[]>()

  for (const r of u.rows) {
    if (!kinds.includes(r.kind)) continue
    const { product, tenor } = splitLabel(r.label)
    if (!tenor) continue
    /* ★ 오너 결정으로 안 그리는 행. **테너 열도 이 행에서 받지 않는다** — 뺀 행에만 있는
       테너가 열로 남으면 전 행이 `·` 인 유령 열이 선다. */
    const name = creditName(product)
    if (!gridKeeps(r.kind, name)) {
      if (!dropped.includes(name)) dropped.push(name)
      continue
    }
    if (!tenors.includes(tenor)) tenors.push(tenor)
    if (!by.has(product)) {
      by.set(product, [])
      order.push(product)
    }
    by.get(product)?.push({ row: r, tenor })
  }

  return {
    tenors,
    dropped,
    rows: order.map((product) => {
      const list = by.get(product) ?? []
      const head = list[0]?.row as UniverseRow
      /* id 는 **레거시 이름**(자리 식별자)이고 label 은 **덤프 이름**(사람이 읽는 이름)이다.
         둘을 같게 두면 이름을 고치는 순간 키가 바뀌어 리액트가 행을 갈아 끼운다. */
      const name = creditName(product)
      return {
        id: product,
        label: name,
        unit: head.unit,
        good: rowGood(head),
        cells: tenors.map((tn) => {
          const hit = list.find((x) => x.tenor === tn)
          if (!hit) return null
          return {
            label: hit.row.label,
            now: hit.row.now,
            d1: hit.row.deltas.d1,
            pct: hit.row.range1y?.pct ?? null,
          }
        }),
      }
    }),
  }
}

/* ══ 레인지 돌파 — 본보기의 「52주 신고가」 ════════════════════════════════════════
 * 주식은 신고가가 한 줄로 성립하지만 지표물 122개는 **1년 레인지 안의 자리**(`range1y.pct`)
 * 가 같은 질문의 답이다. 「돌파」라고 부르지 않고 **가장자리에 든 칸**이라고 적는다 —
 * 레거시가 주는 것은 돌파 여부가 아니라 자리다.
 */
export const EDGE_PCT = 10

export type EdgeRow = {
  id: string
  label: string
  unit: string
  now: number | null
  d1: number | null
  pct: number
  min: number
  max: number
  good: Good
  side: 'high' | 'low'
}

/** 1년 레인지의 위·아래 `edge`% 안에 든 칸. 가장자리에 가까운 순. */
export function rangeEdges(u: Universe, limit = 8, edge = EDGE_PCT): EdgeRow[] {
  const out: EdgeRow[] = []
  for (const r of u.rows) {
    const g = r.range1y
    if (!g || g.pct == null) continue
    /* 격자와 **같은 범위**를 본다. 한 화면에서 한 표는 회사채 AA 를 그리고 옆 표는 안 그리면
       읽는 사람은 둘 중 어느 쪽이 이 화면의 범위인지 알 수 없다(오너 결정은 화면 전체다). */
    if (!gridKeeps(r.kind, creditName(splitLabel(r.label).product))) continue
    const side: 'high' | 'low' | null = g.pct >= 100 - edge ? 'high' : g.pct <= edge ? 'low' : null
    if (!side) continue
    out.push({
      id: r.id,
      label: r.label,
      unit: r.unit,
      now: r.now,
      d1: r.deltas.d1,
      pct: g.pct,
      min: g.min,
      max: g.max,
      good: rowGood(r),
      side,
    })
  }
  return out
    .sort((a, b) => Math.min(a.pct, 100 - a.pct) - Math.min(b.pct, 100 - b.pct))
    .slice(0, limit)
}

/* ══ 크레딧 섹터 — 본보기의 「섹터 성과 · 수혜/경계」 ══════════════════════════════
 * DTS 의 `z` 는 **「평소보다 얼마나 벌어졌나」**이고 좋/나쁨이 아니다. 그래서 「수혜/경계」
 * 라고 부르지 않고 **벌어진 쪽 / 좁혀진 쪽**이라고 적는다. 이름을 그대로 옮기면 화면이
 * 없는 판단(「이쪽을 사라」)을 말하게 된다.
 */
export type DtsSides = { wide: DtsItem[]; tight: DtsItem[] }

export function dtsSides(d: DtsResponse, limit = 5): DtsSides {
  const byRank = dtsByRank(d)
  return { wide: byRank.slice(0, limit), tight: [...byRank].reverse().slice(0, limit) }
}

/* ══ 수급 — 본보기의 「외국인 · 기관 · 개인」 ══════════════════════════════════════
 * 원화 국고·통안 현물의 11분류 중 **셋**을 큰 수로 올린다. 선물 투자자별이 아니라 현물이고,
 * 자료가 `public/data/flow_daily.json`(일별)이라 **장중에는 안 움직인다** — 그 사실을
 * 화면이 적는다(T+1).
 */
export const FLOW_THREE = ['외국인', '은행', '보험+기금'] as const

export type FlowOne = { investor: string; value: number | null; absent: boolean }

/** 최근일(`cum.cols[0]`) 기준 셋. 분류 이름이 파일에 없으면 **0 이 아니라 못 잰 것**이다. */
export function flowThree(f: FlowDaily): { col: FlowCumCol | null; rows: FlowOne[]; unit: string } {
  const col = f.cum?.cols?.[0] ?? null
  return {
    col,
    unit: f.unit,
    rows: FLOW_THREE.map((name) => {
      const row = f.cum?.rows?.find((r) => r.investor === name)
      const v = row?.values?.[0]
      return { investor: name, value: v == null ? null : v, absent: !row }
    }),
  }
}

/* ══ 사전등록 카드 — 아침 판을 **파일에서** 읽는다 ════════════════════════════════
 * 쓰는 쪽은 `scripts/dump_today_card.py` 다. 여기서는 **읽고 채점만** 한다 —
 * 화면이 카드를 만들 수 있으면 「아침에 적었다」가 증명되지 않는다.
 */
export type CardRule = {
  id: string
  thresholdBp: number
  says: string
  judge: string
  why: string
  inputId: string
  judgeId: string
}

export type Card = {
  date: string
  writtenAt: string
  /** 개장 뒤에 적혔나. 적혔으면 **채점하지 않는다**(사후에 적은 전망은 전망이 아니다). */
  late: boolean
  prereg: boolean
  openAt: string
  rule: CardRule
  stance: string
  stanceBand: Band | null
  input: {
    us10yDeltaBp: number | null
    us2yDeltaBp: number | null
    asof: string
    collectedKst: string
    source: string
  }
  base: {
    asof: string | null
    govt10y: number | null
    govt3y: number | null
    source: string
    why: string | null
  }
}

export const CARD_DIR = 'public/data/today_cards'
export const CARD_SOURCE = 'public/data/today_cards/<YYYYMMDD>.json (scripts/dump_today_card.py)'
export const CARD_HOWTO = 'python scripts/dump_today_card.py --write'

/** 우리가 채점할 수 있는 규칙. 모르는 규칙은 **초록으로 떨어지지 않고** 판정 보류다
 *  (상황판의 `other` 와 같은 규율 — 새 글자가 들어와도 조용해지지 않게). */
export const KNOWN_RULES: readonly string[] = ['us10y-sign-v1']

function cardFile(stamp: string): string {
  return path.join(process.cwd(), CARD_DIR, `${stamp}.json`)
}

export function readCard(stamp: string): Card | null {
  try {
    return JSON.parse(fs.readFileSync(cardFile(stamp), 'utf8')) as Card
  } catch {
    return null
  }
}

/** 최근 카드들(새것 먼저). 없으면 빈 배열 — 「0장」과 「폴더를 못 읽음」을 섞지 않으려고
 *  폴더가 없을 때도 빈 배열을 주고, 화면은 `CARD_HOWTO` 를 적는다. */
export function readCards(limit = 60): Card[] {
  const dir = path.join(process.cwd(), CARD_DIR)
  let names: string[]
  try {
    names = fs
      .readdirSync(dir)
      .filter((n) => /^\d{8}\.json$/.test(n))
      .sort()
      .reverse()
      .slice(0, limit)
  } catch {
    return []
  }
  const out: Card[] = []
  for (const n of names) {
    const c = readCard(n.replace(/\.json$/, ''))
    if (c) out.push(c)
  }
  return out
}

export type Verdict = 'hit' | 'miss' | 'withheld'

export type Scored = {
  verdict: Verdict
  label: string
  /** 왜 이 판정인가. 보류면 **무엇이 없어서** 보류인가. */
  why: string
  stanceBand: Band | null
  stanceLabel: string
  actualBand: Band | null
  actualBp: number | null
  thresholdBp: number
  closeAsof: string | null
  date: string
  /** 실현값을 **어디서** 얻었나. 같은 칸에 두 출처가 섞이므로 화면이 적는다. */
  how: 'live' | 'chain' | 'none'
}

/** 카드 하나를 그날 종가로 채점한다.
 *
 * ★ 문턱을 **카드에서 읽는다**(`card.rule.thresholdBp`). 모듈 상수를 쓰면 문턱을 고친 날
 *   과거 점수가 전부 바뀐다 — 그건 사후에 규칙을 갈아 채점하는 것이다.
 * ★ 보류 사유를 **이름으로** 말한다. 「채점 못 함」을 「빗나감」에 섞으면 적중률이 거짓이 된다.
 */
export function scoreCard(card: Card, u: Universe | null): Scored {
  const threshold = card.rule?.thresholdBp ?? BAND_BP
  const stanceLabel = card.stance || '(못 적음)'
  const base: Omit<Scored, 'verdict' | 'label' | 'why' | 'actualBand' | 'actualBp' | 'how'> = {
    stanceBand: card.stanceBand ?? null,
    stanceLabel,
    thresholdBp: threshold,
    closeAsof: u?.asof ?? null,
    date: card.date,
  }
  const hold = (why: string): Scored => ({
    ...base,
    verdict: 'withheld',
    label: '판정 보류',
    why,
    actualBand: null,
    actualBp: null,
    how: 'none',
  })

  if (!KNOWN_RULES.includes(card.rule?.id ?? ''))
    return hold(`모르는 판정 규칙 ${card.rule?.id ?? '없음'}.`)
  if (card.late)
    return hold(`${card.openAt} 개장 뒤 기록 — 채점 제외.`)
  if (card.stanceBand == null) return hold('아침 칸 비어 있음.')
  if (!u) return hold('종가 미수신 — 레거시 :8200.')
  if (u.asof !== card.date)
    return hold(`카드 ${card.date} · 지금 종가 ${u.asof} — 그 날 종가 대기.`)

  const g10 = u.rows.find((r) => r.kind === 'govt' && tenorOf(r.label) === '10Y')
  const actualBp = g10?.deltas.d1 ?? null
  const actualBand = bandOf(actualBp, threshold)
  if (actualBand == null)
    return hold('국고 10Y 전일 대비 미수신.')

  const hit = actualBand === card.stanceBand
  return {
    ...base,
    verdict: hit ? 'hit' : 'miss',
    label: hit ? '적중' : '빗나감',
    why: `아침 칸 ${STANCE_WORD[card.stanceBand]} · 종가 국고 10Y ${BAND_WORD[actualBand]} (문턱 ${threshold}bp · 레거시 전일 대비)`,
    actualBand,
    actualBp,
    how: 'live',
  }
}

/* ★★ **지난 카드도 채점된다 — 카드 사슬로.**
 *
 * 레거시(`/api/universe`)는 **가장 최근 종가 하나**만 준다. 그것만 쓰면 어제 카드만 채점되고
 * 그 전은 영영 「보류」로 남아서, 쌓이는 판정이 없다(= 사전등록 레인이 아니다).
 *
 * 그런데 카드가 **그날 아침의 기준선**(= 전 영업일 종가)을 들고 있다. 그러니 d 일 카드의
 * 실현값은 **d+1 일 카드의 기준선 − d 일 카드의 기준선**이다. 두 카드가 이미 파일로 남아
 * 있으므로 **새 자료를 모으지 않고** 과거 전부를 센다.
 *
 * ⚠ 날짜 대사가 필수다 — `next.base.asof === card.date` 가 아니면 그 사이에 휴장이 끼었거나
 *   아침 레거시가 안 섰다는 뜻이다. 그때 차를 그대로 쓰면 **이틀치 변화를 하루로** 읽는다.
 * ⚠ 수준은 % 라 차에 100 을 곱해 bp 로 만든다. 레거시 `deltas.d1` 과 소수 아래에서 미세하게
 *   다를 수 있어 `how` 로 **어디서 온 수인지** 적는다(한 칸에 두 출처를 말없이 섞지 않는다).
 */
export function scoreFromNext(card: Card, next: Card | null): Scored {
  const threshold = card.rule?.thresholdBp ?? BAND_BP
  const base = {
    stanceBand: card.stanceBand ?? null,
    stanceLabel: card.stance || '(못 적음)',
    thresholdBp: threshold,
    closeAsof: next?.base.asof ?? null,
    date: card.date,
  }
  const hold = (why: string): Scored => ({
    ...base,
    verdict: 'withheld' as Verdict,
    label: '판정 보류',
    why,
    actualBand: null,
    actualBp: null,
    how: 'none',
  })

  if (!KNOWN_RULES.includes(card.rule?.id ?? ''))
    return hold(`모르는 판정 규칙 ${card.rule?.id ?? '없음'}.`)
  if (card.late) return hold(`${card.openAt} 개장 뒤 기록 — 채점 제외.`)
  if (card.stanceBand == null) return hold('아침 칸 비어 있음.')
  if (!next) return hold('다음 영업일 카드 없음 — 그날 종가 미수집.')
  if (next.base.asof !== card.date)
    return hold(
      `다음 카드 기준선 ${next.base.asof ?? '없음'} ≠ ${card.date} — 휴장 또는 아침 레거시 미수신.`,
    )
  if (card.base.govt10y == null || next.base.govt10y == null)
    return hold('두 카드 중 한쪽의 국고 10Y 기준선 없음.')

  const actualBp = Math.round((next.base.govt10y - card.base.govt10y) * 100 * 10) / 10
  const actualBand = bandOf(actualBp, threshold)
  if (actualBand == null) return hold('실현값 미산출.')
  const hit = actualBand === card.stanceBand
  return {
    ...base,
    verdict: hit ? 'hit' : 'miss',
    label: hit ? '적중' : '빗나감',
    why: `아침 칸 ${STANCE_WORD[card.stanceBand]} · 종가 국고 10Y ${BAND_WORD[actualBand]} (문턱 ${threshold}bp · 카드 사슬로 센 값)`,
    actualBand,
    actualBp,
    how: 'chain',
  }
}

/** 카드 묶음을 한 번에. **그날 종가가 손에 있으면 레거시로**, 없으면 **카드 사슬로** 센다.
 *  `cards` 는 새것 먼저 들어온다(`readCards`) — 사슬의 「다음 날」은 **앞 칸**이다. */
export function scoreMany(cards: readonly Card[], u: Universe | null): Scored[] {
  return cards.map((c, i) =>
    u && u.asof === c.date ? scoreCard(c, u) : scoreFromNext(c, cards[i - 1] ?? null),
  )
}

/* ★ 표본이 모자라면 **적중률을 안 적는다.**
 *
 * 이 리포의 선례를 그대로 쓴다 — `scan/ta` 칩 실험실이 「독립관측 20 미만이면 수를 안 낸다」
 * 로 멈춘다. 하루 한 장이라 20장이면 20영업일이고, 그보다 적은 수로 적중률을 적으면
 * 화면이 「이 규칙은 맞는다」를 말하게 된다. 수는 **센 것만** 적는다(장수·적중·빗나감·보류). */
export const MIN_JUDGED = 20

export type CardTally = {
  cards: number
  hit: number
  miss: number
  withheld: number
  judged: number
  /** 적중률(%). 표본이 `MIN_JUDGED` 미만이면 **`null`** 이다. */
  rate: number | null
  rateWhy: string
}

export function cardTally(scored: readonly Scored[]): CardTally {
  const hit = scored.filter((s) => s.verdict === 'hit').length
  const miss = scored.filter((s) => s.verdict === 'miss').length
  const withheld = scored.filter((s) => s.verdict === 'withheld').length
  const judged = hit + miss
  const enough = judged >= MIN_JUDGED
  return {
    cards: scored.length,
    hit,
    miss,
    withheld,
    judged,
    rate: enough ? Math.round((hit / judged) * 1000) / 10 : null,
    rateWhy: enough
      ? `판정 ${judged}일 · 사전등록 카드만 · 보류 ${withheld}일 제외.`
      /* 코이핀 식 — **명사로 끝낸다.** 앞판은 「판정 0일 < 최소 20일 — 적중률 미산출.」. */
      : `판정 ${judged} / 최소 ${MIN_JUDGED}`,
  }
}

/* ══ 한 줄 — 기계가 수를 나열한다 ════════════════════════════════════════════════
 * 본보기의 헤드라인은 인과와 전망을 담지만 우리는 그 인과를 재지 않았다. 그래서 이 줄은
 * **수의 나열 + 두 수의 부호 비교**까지만 말한다. 「~ 전망」을 쓰지 않는다.
 */
function bpWord(delta: number | null | undefined, digits = 1): string {
  if (delta == null || Number.isNaN(delta)) return '못 잼'
  const b = bandOf(delta, 0.05)
  const abs = Math.abs(delta).toFixed(digits)
  if (b === 'flat') return '보합'
  return `${abs}bp ${b === 'down' ? '내림' : '오름'}`
}

export function premarketLine(snap: TodaySnapshot | null, u: Universe | null): string {
  const us10 = snap ? snap.overnight.rows.find((r) => r.id === 'us10y') : null
  const g10 = u ? u.rows.find((r) => r.kind === 'govt' && tenorOf(r.label) === '10Y') : null
  const a = us10 ? bandOf(us10.delta, BAND_BP) : null
  const b = g10 ? bandOf(g10.deltas.d1, BAND_BP) : null
  const left = us10 ? `어젯밤 미 10Y ${bpWord(us10.delta)}` : '어젯밤 미 10Y 미수신'
  const right = g10 ? `어제 국고 10Y ${bpWord(g10.deltas.d1)}` : '어제 국고 10Y 미수신'
  let tail = ''
  if (a && b) tail = a === b ? ' · 같은 쪽' : ' · 반대 쪽'
  return `${left} · ${right}${tail}`
}

export function closeLine(u: Universe | null): string {
  if (!u) return '종가 미수신'
  const t = tenorTally(u)
  const g10 = u.rows.find((r) => r.kind === 'govt' && tenorOf(r.label) === '10Y')
  const g3 = u.rows.find((r) => r.kind === 'govt' && tenorOf(r.label) === '3Y')
  const steep =
    g10?.deltas.d1 == null || g3?.deltas.d1 == null ? null : g10.deltas.d1 - g3.deltas.d1
  const steepWord =
    steep == null
      ? '3s10s 는 못 잼'
      : `3s10s ${Math.abs(steep).toFixed(1)}bp ${steep > 0 ? '확대' : steep < 0 ? '축소' : '그대로'}`
  return `국고 ${t.n}칸 중 내림 ${t.down} · 오름 ${t.up} · 10Y ${bpWord(g10?.deltas.d1)} · ${steepWord}`
}

/** 저녁 톤 — 국고 10Y 의 전일 대비를 아침 판과 **같은 문턱**으로 가른다. */
export function closeTone(u: Universe | null): { band: Band | null; label: string; why: string } {
  const g10 = u ? u.rows.find((r) => r.kind === 'govt' && tenorOf(r.label) === '10Y') : null
  const band = bandOf(g10?.deltas.d1, BAND_BP)
  return {
    band,
    label: band ? CLOSE_WORD[band] : '못 잼',
    why: band
      /* 「아침 판과 같은 자」는 계보다 — 톤 패널 주석으로 내렸다(2026-11-04). */
      ? `10Y 전일 대비 · 문턱 ${BAND_BP}bp`
      : '10Y 전일 대비 미수신',
  }
}

/* ══ 장 시작 전에 알아야 할 넷 — 본보기의 「4가지」 ════════════════════════════════
 * ★ **항상 넷이다.** 자료가 없으면 칸을 지우지 않고 「무엇을 못 읽었다」를 적는다 —
 *   칸이 사라지면 읽는 사람은 그 조건을 «본 적이 없다»는 사실조차 모른다.
 */
export type Lede = { id: string; text: string; source: string }

export function premarketLedes(args: {
  snap: TodaySnapshot | null
  u: Universe | null
  cal: Calendar | null
  card: Card | null
  todayIso: string
}): Lede[] {
  const { snap, u, cal, card, todayIso } = args
  const us10 = snap ? snap.overnight.rows.find((r) => r.id === 'us10y') : null
  const us2 = snap ? snap.overnight.rows.find((r) => r.id === 'us2y') : null
  const g10 = u ? u.rows.find((r) => r.kind === 'govt' && tenorOf(r.label) === '10Y') : null
  const t = u ? tenorTally(u) : null
  const today = cal ? cal.events.filter((e) => e.date === todayIso) : []
  const next = cal ? nextEvents(cal, todayIso, 1)[0] : undefined

  return [
    {
      id: 'overnight',
      text:
        snap && us10 && us2
          ? `미 10Y ${bpWord(us10.delta)} · 2Y ${bpWord(us2.delta)} · ${snap.overnight.asof} 종가.`
          : '미 금리 미수신 — 스냅샷 덤프 없음 또는 계열 빔.',
      source: snap ? `${snap.store.table} · 수집 KST ${snap.store.collectedKst}` : SNAPSHOT_HOWTO,
    },
    {
      id: 'yesterday',
      text:
        u && g10 && t
          ? `국고 10Y ${level(g10.now, 3)}% ${bpWord(g10.deltas.d1)} · ${t.n}칸 중 내림 ${t.down} · ${u.asof}.`
          : '국고 종가 미수신 — 레거시 :8200 무응답.',
      source: u ? `sauron-v2 :8200 /api/universe · ${u.asof}` : 'sauron-v2 :8200 /api/universe',
    },
    {
      id: 'calendar',
      text: !cal
        ? '일정 덤프 없음.'
        : today.length > 0
          ? `오늘 ${today.length}건 — ${today.map((e) => `${e.who} ${e.title}`).join(' · ')}.`
          : next
            ? `오늘 0건 · 다음 D-${next.dn} ${next.date} ${next.who} ${next.title}.`
            : '오늘 이후 일정 없음.',
      source: cal ? `${CALENDAR_SOURCE} · ${cal.generated}` : CALENDAR_SOURCE,
    },
    {
      id: 'card',
      text: !card
        ? '아침 판 미기록 — 저녁 채점 없음.'
        : card.late
          ? `아침 판 «${card.stance}» · ${card.writtenAt.slice(11, 16)} 기록 (${card.openAt} 개장 뒤) — 채점 제외.`
          : `아침 판 «${card.stance}» · 저녁 종가로 채점. ${card.rule.judge}`,
      source: card ? CARD_SOURCE : CARD_HOWTO,
    },
  ]
}

/* ══ 어제 한국 시장 — **문장이 아니라 이름과 수** ════════════════════════════════
 *
 * [OWNER 2026-11-04] 「더 극단적으로 깎아라, 아직 투박하다」.
 *
 * 앞판은 **산문 세 문장**이었다(「2026-11-02 국고 3Y 3.740% (3.0bp 오름) · 10Y … 오름 8.」).
 * 두 가지가 틀렸다:
 *   ① **바로 아래 표가 같은 수를 다시 적었다.** 국고 3Y·10Y·전일 대비·칸 세기가 전부 표에
 *      있다 ⇒ 국고 문장은 **덤**이지 근거가 아니다. 그래서 **뺀다.**
 *   ② 남은 둘(주식 · 수급)은 그 화면 어디에도 없는 수인데 **문장에 묻혀 있었다.** 코이핀은
 *      같은 것을 `Name / Last / Chg` 세 칸으로 세운다 ⇒ **이름과 수**로 돌려 세운다.
 *
 * 못 읽은 재료는 **빼지 않는다** — 칸을 남기고 값만 「미수신」이다(코이핀 `ecal` 의 `-`).
 * 말끝은 명사다(`lib/today.test.ts` 의 WET 시험이 이 함수의 값을 훑는다).
 */
export type KrFact = { k: string; v: string }

export function yesterdayKr(args: {
  u: Universe | null
  snap: TodaySnapshot | null
  flow: FlowDaily | null
}): KrFact[] {
  const { snap, flow } = args
  const out: KrFact[] = []

  /* 주식 — 야간 스냅의 한국 칸. 야간 상세표(`detailRows`)는 `overnight` 만 그리므로
     KOSPI·KOSDAQ 이 서는 자리가 이 화면에 여기뿐이다. */
  if (snap) {
    for (const r of snap.kr.rows) {
      out.push({
        k: r.label,
        v: `${level(r.now, 2)}${r.delta == null ? ' · 못 잼' : ` · ${r.delta > 0 ? '+' : ''}${r.delta.toFixed(2)}%`}`,
      })
    }
  } else {
    out.push({ k: '주식', v: '미수신' })
  }

  /* 수급 — 국고·통안 **현물** 순매수. 단위와 T+1 은 칸 이름이 진다. */
  if (flow) {
    const three = flowThree(flow)
    for (const r of three.rows) {
      out.push({
        k: `${r.investor} (${flow.unit})`,
        v: r.value == null ? '못 잼' : signedLike(r.value),
      })
    }
  } else {
    out.push({ k: '수급', v: '미수신' })
  }

  return out
}

/** 산문 안에 들어가는 수 — 음수는 빼기표다[job5 2026-11-06]. 서식 정본은 `lib/format`,
 *  여기서는 그걸 **부르기만** 한다(글 안에서 쓰려고 한 줄 감쌌다). */
function signedLike(v: number): string {
  return signed(v, 0)
}

/* ══ 일정 — 오늘 것과 다음 것 ═════════════════════════════════════════════════════ */
export function todayEvents(cal: Calendar, todayIso: string): CalEvent[] {
  return cal.events.filter((e) => e.date === todayIso)
}

/** 본보기 일정표의 열 중 **우리에게 없는 것**. 비워 두면 「없는 일정」으로 읽힌다. */
export const CAL_GAPS: Gap[] = [
  {
    id: 'importance',
    label: '중요도',
    reason:
      '원천(fed_calendar · bls_schedule)에 중요도 열 없음.',
  },
  {
    id: 'consensus',
    label: '예상치 · 이전치',
    reason:
      '이 덤프에 컨센서스 없음 — 일정만. 서프라이즈 계열은 다른 레인(surprise-beta).',
  },
]
