import { todayStamp } from '@/lib/format'
import fs from 'node:fs'
import path from 'node:path'

import { readCreditCurve } from './credit'
import type { CurveHist } from './curve'
import { flagOf, inCountries } from './flag'
import type { Good } from './format'
import {
  CURVE_PAIRS,
  FLY_LEGS,
  IRS_TENORS,
  MOM_WINDOWS,
  type FactorCell,
  type NativeUnit,
  type Pt,
  crossSeries,
  curveBp,
  deltaOf,
  factorGrid,
  fillForward,
  flyBp,
  pickFirstLive,
} from './homefi'
import { readFxBbg } from './fx'
import { readMacroBbg } from './macro'
import { readGlobalDay, toStory } from './news'
import { readRisk } from './risk'

/* 홈 — **코이핀 `NOW` 격자를 원화 FICC 로.** [OWNER 2026-11-04 명세]
 *
 * ══ 이 파일이 하는 일 ════════════════════════════════════════════════════════
 * 덤프를 **고르고 줄 세운다.** 파생 수를 여기서 짓지 않는다 — 짓는 자리는
 * `lib/homefi.ts`(순수 · 시험 붙음)이고, 여기는 **파일을 읽어 그 함수에 넣는** 자리다.
 * 둘을 한 파일에 두면 시험이 `node:fs` 를 끌고 와야 하고, 그러면 수를 못 건다.
 *
 * ══ ★★★ 기준일이 패널마다 다르다 — 묶지 않는다 ══════════════════════════════
 * 실측 2026-11-04. 홈이 읽는 덤프 다섯의 기준일이 **셋**이다:
 *
 *   `curve_hist`   2026-11-03   ① 국내 금리 · ③ 스프레드 · ⓒ 팩터 · Ⓑ 그림
 *   `risk`         2026-11-03   ② 커브·플라이(IRS) · ⓒ 의 CD 91일
 *   `macro_bbg`    11-02~11-03  ⓓ 나라 × 테너 (줄마다 다르다 — 줄마다 한 원천이라서)
 *   `fx_bbg`       2026-11-02   ⑤ 환율 · ⑥ 원자재
 *   `credit_curve` 2026-11-02   ④ 크레딧 — `credit_matrix` 범위가 **늘 하루 늦다**
 *
 * ⇒ 화면 머리에 날짜 하나로 묶으면 **둘은 거짓말이 된다.** 패널마다 제 기준일을 적는다.
 * ⇒ 그리고 **기준일이 다른 덤프끼리 빼지 않는다.** 파생의 두 다리는 같은 파일·같은 날에서
 *   온다. 위험한 자리가 하나뿐이었다 — ⓒ 의 캐리(국고 − CD 91일)는 파일이 둘이라
 *   `homeFactors` 가 **날짜 교집합의 마지막 날**에서 세고 그 날짜를 패널에 적는다.
 * ⚠ 크레딧의 하루 늦음은 **덤프 실패가 아니다.** 원천 범위가 그렇다 — 고치려 들지 않는다.
 */

/* ══════════════════════════════════════════════════════════════════════════════
 * 선 — 화면이 받는 모양
 * ══════════════════════════════════════════════════════════════════════════════ */

/** 수준을 어떻게 찍나. [OWNER 2026-11-03] 「금리는 3자리까지 · bp 는 필요없어도 1자리」 */
export type LevelKind = 'rate' | 'bp' | 'px'

/**
 * 계열의 **전선 모양**. 날짜 글자를 줄마다 싣지 않는다 — 달력을 한 번 싣고 **번호로** 가리킨다.
 * (실측: 날짜를 줄마다 싣자 홈 한 장의 전송량이 세 배였다. 같은 750개 글자가 스무 번 간다.)
 */
export type WireSeries = { cal: string; v: (number | null)[]; native: NativeUnit }

/** 표 패널 한 줄. 명세의 공통 열 — `이름 | 수준 | 변화 | (선택) 변화 %`. */
export type FiccRow = {
  /** 화면 전체에서 **유일**해야 한다(그림의 고르개 열쇠다). `패널:줄` 로 짓는다. */
  id: string
  label: string
  /**
   * 그림 범례·배지에 설 이름. 안 적으면 `label` 이다.
   *
   * ★ 왜 따로 있나(실측 2026-11-04): 스프레드 표의 줄 이름은 `1Y`·`3Y` 인데 뜻은 **묶음
   *   머리**(`스왑스프레드`·`FSW`)가 들고 있다. 그 이름이 그림으로 가면 칩이 `3Y` 하나라
   *   **무엇의 3Y 인지 사라진다** — 표에서 짧은 것이 그림에서도 짧으면 안 되는 자리다.
   */
  chartLabel?: string
  /** 덧열의 값들 — `FiccPanel.extraHeads` 와 **같은 길이·같은 순서**다. */
  extras?: (number | null)[]
  now: number | null
  /** 수 뒤 작은 꼬리. `%` · `bp` · `원/달러`. */
  unit: string
  kind: LevelKind
  /** `px` 일 때의 고정 소수 자리. 금리·bp 는 `lib/format.ts` 가 정한다. */
  digits: number
  delta: number | null
  deltaUnit: string
  /** 변화 % — 가격·환율만. `null` 이면 그 칸은 `-` 다. */
  deltaPct: number | null
  /** 어느 쪽이 우리에게 좋은가. **반드시 적는다**(기본값에 기대면 거꾸로 칠해진다). */
  good: Good
  /** 그림에 올릴 계열. 없으면 **체크박스가 안 선다** — 가진 것만 내건다. */
  series: WireSeries | null
}

export type FiccGroup = { id: string; label: string | null; rows: FiccRow[] }

export type FiccPanel = {
  id: string
  title: string
  /** 이 패널 **제** 기준일. 화면 머리에 하나로 묶지 않는다. */
  asof: string | null
  /** 어디서 온 수인가 + 부호의 방향. 한 줄, 명사로 끝낸다. */
  source: string
  /** 덧열의 머리들. 비었으면 덧열을 안 세운다. 줄의 `extras` 와 같은 순서다. */
  extraHeads?: string[]
  deltaHead: string
  /** 변화 % 열을 세우나. */
  pct: boolean
  /** 머리 날짜 옆 부제(명세 A5 「동일 만기 국고 대비」). */
  sub?: string
  /** `false` 면 「수준」 열을 안 세운다 — 테너 열이 수준을 들고 있는 판(Credit). */
  level?: boolean
  groups: FiccGroup[]
}

/* ── 달력 묶기 ─────────────────────────────────────────────────────────────── */

/** 같은 날짜 배열을 **한 번만** 싣는다. 열쇠는 그 배열 자체에서 나온다. */
class Calendars {
  private byKey = new Map<string, string>()
  readonly bag: Record<string, string[]> = {}
  private n = 0

  put(dates: readonly string[]): string {
    const key = `${dates.length}:${dates[0] ?? ''}:${dates[dates.length - 1] ?? ''}`
    const had = this.byKey.get(key)
    if (had) return had
    const id = `c${this.n++}`
    this.byKey.set(key, id)
    this.bag[id] = [...dates]
    return id
  }
}

function wire(cal: Calendars, dates: readonly string[], pts: readonly Pt[], native: NativeUnit): WireSeries {
  return { cal: cal.put(dates), v: pts.map((p) => p.v), native }
}

/* ── 작은 것들 ─────────────────────────────────────────────────────────────── */

/** `3Y` → 3 · `1.5Y` → 1.5 · `6M` → 0.5. 못 읽으면 `null`(지어내지 않는다). */
export function yearsOf(tenor: string): number | null {
  const m = /^(\d+(?:\.\d+)?)([YM])$/.exec(tenor.trim())
  if (!m) return null
  const v = Number(m[1])
  if (!Number.isFinite(v)) return null
  return m[2] === 'M' ? v / 12 : v
}

/**
 * 금리 줄의 **변화율(%)**. 수준은 `%`, 변화는 `bp` 라 단위를 맞춰야 한다 —
 * `prev = now - d/100` 이고 답은 `(d/100) / prev * 100`.
 *
 * ⚠ **bp 수준(스프레드·커브)에는 쓰지 않는다.** 그쪽 분모는 0 을 지나고 한 자리 수라
 *   변화율이 터진다(BSS 1Y `-9.8 -> -5.9` = +40%). 그래서 그 패널들은 `pct: false` 다.
 */
/**
 * **bp 수준** 줄의 변화율(%) — 스프레드·커브·플라이·크레딧.
 *
 * 수준도 변화도 `bp` 라 단위를 맞출 일이 없다: `변화 ÷ |전일| × 100`.
 * ★ 분모에 **절댓값**을 쓴다. 안 쓰면 음수 스프레드에서 부호가 뒤집힌다 —
 *   BSS 1Y 가 `−9.8 → −5.9`(+3.9bp **올랐다**)인데 `3.9/−9.8` 은 **−39.8%** 로 나와
 *   화살표(↗)와 %의 부호가 서로 다른 말을 한다. 글리프·색은 `delta` 가 정하므로
 *   %도 **같은 방향**을 가리켜야 한다.
 * ⚠ **작은 분모에서 수가 크다** — 위 예가 +39.8% 다. 그게 사실이고 숨기지 않는다.
 *   전일이 정확히 0 이면 `null`(화면은 `-`) — 0 으로 나누지 않는다.
 */
/** 스프레드형 % 의 분모 하한(bp). 감사 2026-11-12: `9M 1.7bp ↗1.5 → 750.00%`(prev 0.2bp).
 *  명세 A7 「|prev| < 5bp 면 `-`」. 금리형(`pctOfRate`)은 분모가 % 라 가드가 없다. */
export const PCT_MIN_PREV_BP = 5

export function pctOfBp(now: number | null, d1Bp: number | null): number | null {
  if (now == null || d1Bp == null) return null
  const prev = now - d1Bp
  if (Math.abs(prev) < PCT_MIN_PREV_BP) return null
  return (d1Bp / Math.abs(prev)) * 100
}

export function pctOfRate(now: number | null, d1Bp: number | null): number | null {
  if (now == null || d1Bp == null) return null
  const prev = now - d1Bp / 100
  if (prev === 0) return null
  return (d1Bp / 100 / prev) * 100
}

function pointsOf(dates: readonly string[], values: readonly (number | null)[] | null): Pt[] {
  if (!values) return []
  const n = Math.min(dates.length, values.length)
  const out: Pt[] = []
  for (let i = 0; i < n; i++) out.push({ t: dates[i] as string, v: values[i] ?? null })
  return out
}

function readCurveHistHere(): CurveHist | null {
  try {
    return JSON.parse(
      fs.readFileSync(path.join(process.cwd(), 'public', 'data', 'curve_hist.json'), 'utf8'),
    ) as CurveHist
  } catch {
    /* 까닭을 지어내지 않는다 — 아는 사실은 「못 읽었다」 하나다. */
    return null
  }
}

const EMPTY_PANEL = (id: string, title: string, source: string): FiccPanel => ({
  id,
  title,
  asof: null,
  source,
  deltaHead: '변화',
  pct: false,
  groups: [],
})

/* ══════════════════════════════════════════════════════════════════════════════
 * ① Fixed Income — 국고 1Y · 3Y · 5Y · 10Y
 * ══════════════════════════════════════════════════════════════════════════════ */

/** 명세: 「KTB 1Y·3Y·5Y·10Y **만**」. 줄 목록이 범위 전부다. */
export const FI_TENORS = ['1Y', '3Y', '5Y', '10Y'] as const

export function homeFixedIncome(cal: Calendars): FiccPanel {
  const h = readCurveHistHere()
  if (h === null) return EMPTY_PANEL('fi', 'Fixed Income', 'public/data/curve_hist.json')
  const dates = h.govt.dates
  const rows: FiccRow[] = []
  for (const t of FI_TENORS) {
    const node = h.govt.tenors.find((x) => x.id === t)
    if (!node) continue
    rows.push({
      id: `fi:${t}`,
      label: `국고 ${t}`,
      now: node.now,
      unit: '%',
      kind: 'rate',
      digits: 3,
      /* 변화는 **언제나 bp** 다(수준이 % 라도). */
      delta: node.changes?.d1 ?? null,
      deltaUnit: 'bp',
      /* ★ [OWNER 2026-11-12] 「변화는 **절대값(bp, 가격)이랑 변화율을 같이**」(코이핀 홈).
         수준이 % 이므로 변화율은 **수준 대비**다 — bp 를 % 로 내려 전일 수준으로 나눈다. */
      deltaPct: pctOfRate(node.now, node.changes?.d1 ?? null),
      good: 'down',
      series: wire(cal, dates, fillForward(pointsOf(dates, node.values)), '%'),
    })
  }
  return {
    id: 'fi',
    title: 'Fixed Income',
    asof: h.govt.tenors[0]?.asof ?? null,
    source: 'curve_hist.json · govt',
    deltaHead: '변화 bp',
    /* % 열을 **켠다** — 수준이 금리(`rate`)라 분모가 3% 대이고 0 을 지나지 않는다. */
    pct: true,
    groups: [{ id: 'ktb', label: '국고', rows }],
  }
}

/* ══════════════════════════════════════════════════════════════════════════════
 * ② Curve and Fly — **IRS** 1Y · 3Y · 5Y · 10Y
 * ══════════════════════════════════════════════════════════════════════════════ */

/** 그림에 싣는 IRS 이력의 길이(영업일). 다른 덤프가 **3년**이라 거기에 맞춘다.
 *
 *  ★ `risk.json::swap` 은 2016년부터 2,667일을 들고 있다. 전부 싣지 않는 까닭 둘:
 *    ① 기간 단추의 윗칸은 **가장 긴 계열**이 켠다 — IRS 만 10년이면 「10Y」가 켜지고
 *      눌렀을 때 국고 선은 3년에서 끊긴다. 한 그림 안에서 탭이 계열마다 다른 뜻이 된다.
 *    ② 전송량. 열 줄 × 2,667점이 홈 한 장에 얹힌다.
 *  ⚠ **덤프를 자르는 것이 아니다** — 홈 그림이 보는 창만 자른다. 위험 탭은 그대로 쓴다. */
export const IRS_WINDOW = 750

type IrsPanel = { asof: string | null; dates: string[]; by: Map<string, Pt[]> }

function readIrs(): IrsPanel | null {
  const r = readRisk()
  if (r === null) return null
  const s = r.swap
  const from = Math.max(0, s.dates.length - IRS_WINDOW)
  const dates = s.dates.slice(from)
  const by = new Map<string, Pt[]>()
  for (const t of IRS_TENORS) {
    const i = s.tenors.indexOf(t)
    if (i < 0) continue
    by.set(t, fillForward(pointsOf(dates, (s.levels[i] ?? []).slice(from))))
  }
  return { asof: s.asof, dates, by }
}

/** 두 계열을 날마다 묶어 새 계열을 만든다. 축은 **같은 덤프의 같은 날짜 배열**이다. */
function combine(legs: readonly (Pt[] | undefined)[], f: (vs: (number | null)[]) => number | null): Pt[] {
  const first = legs[0]
  if (!first) return []
  return first.map((p, i) => ({ t: p.t, v: f(legs.map((l) => l?.[i]?.v ?? null)) }))
}

export function homeCurveFly(cal: Calendars): FiccPanel {
  const irs = readIrs()
  if (irs === null) return EMPTY_PANEL('cf', 'Curve and Fly', 'public/data/risk.json')

  const row = (id: string, label: string, pts: Pt[]): FiccRow => ({
    id,
    label,
    now: pts.length > 0 ? (pts[pts.length - 1]?.v ?? null) : null,
    unit: 'bp',
    kind: 'bp',
    digits: 1,
    delta: deltaOf(pts),
    deltaUnit: 'bp',
    deltaPct: pctOfBp(pts.length > 0 ? (pts[pts.length - 1]?.v ?? null) : null, deltaOf(pts)),
    /* ★★★ **[OWNER 2026-11-12] 「무조건 유리한게 초록색, 불리한게 빨간색」** — 회색을 없앴다.
       축은 **롱 플래트너 기준**이다: 커브가 좁혀지면(음수) 유리 ⇒ `good='down'`.
       ⚠ 이것은 **규약을 덮은 것**이다 — `rules/frontend.md` 는 「커브 기울기는 좋/나쁨이
       없으므로 색을 안 입힌다」이고, 그 조항이 포지션을 모른다는 사실에 기대고 있었다.
       오너가 포지션 기준을 정해 줬으므로 이제 말할 수 있다. 등록: `docs/RULE_CHANGES.md`.
       ⛔ **그 기준을 패널 머리(`source`)에 적지 마라 — 2026-11-12 에 해 보고 되돌렸다.**
       머리가 **두 줄로 접히고** 상자 밖으로 넘친다(실측: Credit·Curve and Fly 둘 다).
       `CLAUDE.md` 가 이미 적어 둔 자리다 — 「패널 머리에 적으면 줄이 길어져 상자 밖으로
       넘친다(실측 1920)」. 적을 자리가 필요하면 **묶음 머리**다(`Spread` 가 그 모양이다). */
    good: 'down',
    series: wire(cal, irs.dates, pts, 'bp'),
  })

  const curve = CURVE_PAIRS.map((p) =>
    row(
      `cf:${p.id}`,
      p.id,
      combine([irs.by.get(p.short), irs.by.get(p.long)], (v) => curveBp(v[0] ?? null, v[1] ?? null)),
    ),
  )
  const fly = FLY_LEGS.map((f) =>
    row(
      `cf:${f.id}`,
      f.id,
      combine([irs.by.get(f.a), irs.by.get(f.m), irs.by.get(f.b)], (v) =>
        flyBp(v[0] ?? null, v[1] ?? null, v[2] ?? null),
      ),
    ),
  )

  return {
    id: 'cf',
    title: 'Curve and Fly',
    asof: irs.asof,
    /* ⚠ **IRS** 다. 덤프의 `matrix` 커브·플라이는 **국고·크레딧** 줄이라 쓸 수 없다 —
       이름이 같고 물건이 다른 자리다(명세가 IRS 라고 못박았다). */
    source: 'risk.json · swap (IRS 제로커브)',
    deltaHead: '변화 bp',
    /* ★★★ **% 열을 세운다** — [OWNER 2026-11-12] 「변화 bp 랑 % 도 왜 도대체 커브 플라이랑
       이런거에는 안 넣어주니」. 앞 판(같은 날)에 내가 「bp 줄은 분모가 작아 수가 터진다」며
       **빼 두었다.** 그 사실은 참이지만(아래 ⚠) 뺄 까닭은 아니었다 — 오너가 보겠다고 한
       수를 내가 대신 가렸다.
       ⚠ 0 을 지나는 줄에서는 변화율이 크게 나온다. 그게 참이고, 전일이 **정확히 0** 일
       때만 `-` 다(`pctOfBp`). */
    pct: true,
    groups: [
      { id: 'curve', label: 'Curve', rows: curve },
      { id: 'fly', label: 'Fly', rows: fly },
    ],
  }
}

/* ══════════════════════════════════════════════════════════════════════════════
 * ③ Spread — 스왑스프레드 · FSW. **덤프의 부호 그대로**
 * ══════════════════════════════════════════════════════════════════════════════ */

/**
 * 스왑스프레드(BSS)를 세울 테너. 덤프 `bondswap` 의 `bsw-{테너}-KTB` 가 그 줄이다.
 *
 * ★★★ [OWNER 2026-11-12] 「6m 9m 가 궁금한 건 … **Curve Fly BSS 에서** 궁금한거임」
 *   ⇒ **`6M`·`9M` 을 더했다.** 셀이 덤프에 없어서 `dump_curve_hist.py::BSW_TENORS` 도
 *   같이 고쳤다(다섯 → 일곱). 실측 2026-11-12: 둘 다 **750/750 꽉 찬** 이력이다
 *   (`bsw-6M-KTB` 10.2bp · `bsw-9M-KTB` 1.7bp) — 자료가 없어서 안 세웠던 것이 아니라
 *   앞 판이 「데스크가 안 부른다」고 **짐작해서** 뺐던 것이다.
 * ⚠ 덤프를 안 돌리면 이 둘이 `-` 로 선다 — 화면과 덤프가 **같이** 가야 한다.
 */
export const SWAP_SPREAD_TENORS = ['6M', '9M', '1Y', '3Y', '5Y', '10Y'] as const
/** FSW 가 서는 테너. 국채선물이 3년·10년 둘뿐이라 둘이다. */
export const FSW_TENORS = ['3Y', '10Y'] as const

export function homeSpread(cal: Calendars): FiccPanel {
  const h = readCurveHistHere()
  if (h === null) return EMPTY_PANEL('sp', 'Spread', 'public/data/curve_hist.json')
  const m = h.matrix
  const dates = m.dates
  const cells = m.cells

  const row = (id: string, label: string, chartLabel: string, ids: readonly string[]): FiccRow => {
    /* **있는 필드 먼저** 고른다. 값이 없으면 `null` 이고 화면이 `-` 를 둔다. */
    const c = pickFirstLive(cells, ids)
    const pts = c ? fillForward(pointsOf(dates, c.values)) : []
    return {
      id,
      label,
      chartLabel,
      now: c?.now ?? null,
      unit: 'bp',
      kind: 'bp',
      digits: 1,
      delta: c?.changes?.d1 ?? null,
      deltaUnit: 'bp',
      deltaPct: pctOfBp(c?.now ?? null, c?.changes?.d1 ?? null),
      /* 스프레드가 좁혀지면 리시버에 유리 ⇒ 내리면 초록. [OWNER 2026-11-12] */
      good: 'down',
      series: pts.length > 0 ? wire(cal, dates, pts, 'bp') : null,
    }
  }

  /* ★ 그림 이름이 **`BSS`** 다 — [OWNER 2026-11-12] 「BSS로 고치자」. 앞 이름 「스왑 3Y」는
     IRS 3Y **수준**으로 읽혔는데 이 줄은 **IRS − 국고 스프레드**다(검산: `bsw-3Y-KTB.now`
     −2.2bp = IRS 3.605 − 국고 3.627). 이름만 바꿨고 수는 그대로다. */
  const bsw = SWAP_SPREAD_TENORS.map((t) => row(`sp:bsw-${t}`, `BSS ${t}`, `BSS ${t}`, [`bsw-${t}-KTB`]))
  const fsw = FSW_TENORS.map((t) => row(`sp:fsw-${t}`, `FSW ${t}`, `FSW ${t}`, [`fsw-${t}-KTB`]))
  const asof = cells.find((c) => c.id === 'bsw-3Y-KTB')?.asof ?? null

  return {
    id: 'sp',
    title: 'Spread',
    asof,
    /* 부호의 방향을 적는다 — [OWNER 2026-11-04] 「**IRS - 국고가 맞음**」. */
    source: 'curve_hist.json · matrix',
    deltaHead: '변화 bp',
    pct: true,
    groups: [
      /* 부호의 방향을 **묶음 머리에** 적는다 — [OWNER 2026-11-04] 「IRS - 국고가 맞음」.
         패널 머리에 적으면 줄이 길어져 상자 밖으로 넘친다(실측 1920). */
      { id: 'bsw', label: 'BSS IRS−국고', rows: bsw },
      { id: 'fsw', label: 'FSW IRS−선물', rows: fsw },
    ],
  }
}

/* ══════════════════════════════════════════════════════════════════════════════
 * ④ Credit — 3Y 국고 대비 bp
 * ══════════════════════════════════════════════════════════════════════════════ */

/**
 * 명세의 **여섯 줄, 이 순서**. 왼쪽이 명세의 이름, 오른쪽이 덤프의 종별 코드다.
 *
 * ⚠ 명세의 「특은채」가 덤프에 그 이름으로 없다. [OWNER 2026-11-04] 「**특은채가
 *   산금채임**」 — 그래서 `KDB`(산금채 AAA)로 세운다. **화면 글자는 「산금채 AAA」**다:
 *   오너 원장(`CLAUDE.md` 「크레딧 여덟」)이 그 이름으로 적혀 있고, 화면만 다른 이름을
 *   쓰면 두 자리가 갈린다.
 * ⚠ 국고채·통안채는 **안 세운다** — 이 패널은 「국고 대비」라 국고 자신은 줄이 아니다.
 */
export const CREDIT_ROWS: readonly string[] = ['SPB', 'KDB', 'BD', 'CARD', 'OFB', 'CB1']
/**
 * 기준 테너 — **변화 열과 체크박스 계열**이 서는 자리.
 *
 * ⚠ 2026-11-17 까지 `3Y` 였다. [OWNER 2026-11-17] 「여기서 **6개월 9개월 3년 테너 떼고**
 *   좌우로 움직이는 거 없애주기」 ⇒ 남는 테너 열이 `1Y` 하나다. 그러면 변화 열도 **1Y** 여야
 *   한다 — 보이는 수준은 1Y 인데 변화만 3Y 면 두 칸을 나란히 읽는 사람이 **없는 관계**를
 *   읽는다(「31.8 이 −0.4 움직였다」로 보이는데 그 −0.4 는 34.7 쪽 수다).
 * ★ 이 상수는 **두 앱이 같이** 쓴다(새 앱이 `@/lib` 을 공유한다) ⇒ 값이 함께 바뀌어
 *   스냅샷 패리티는 그대로다. 되돌리는 자리는 이 한 줄이다.
 */
export const CREDIT_TENOR = '1Y'
/**
 * 덧열의 테너. 열마다 **따로** 센다 — 하나가 비어도 나머지는 선다.
 *
 * ⚠ **2026-11-12 에 `6M`·`9M` 을 여기 넣었다가 뺐다.** [OWNER] 「6m 9m가 궁금한 건
 *   공사채 크레딧 부분이 아니라, **Curve Fly BSS 에서** 궁금한거임」 — 내가 자리를
 *   잘못 잡았다. 크레딧 덤프에 그 테너가 **있기는 하다**(13테너 · 빈 칸 0)므로 되살리는
 *   것은 이 배열에 두 글자를 더하는 일이다. 지금은 **안 넣는다** — 안 물은 열이다.
 */
/**
 * 홈 Credit 패널의 테너 열.
 *
 * ⚠ 명세 A5 는 `종별 | 6M | 9M | 1Y | 3Y | 변화 bp | %` 였고 2026-11-17 까지 그랬다.
 *   [OWNER 2026-11-17] 「**6개월 9개월 3년 테너 떼고** 좌우로 움직이는 거 없애주기」 ⇒
 *   열이 넷에서 **하나**로 줄어 표가 가로로 안 밀린다. 명세보다 이 지시가 위다.
 * ★ 덤프에는 13테너가 **그대로 있다**(빈 칸 0) — 되살리는 것은 이 배열에 글자를 더하는 일이다.
 */
export const CREDIT_EXTRA_TENORS: readonly string[] = ['1Y']
/** Global Yields — 이보다 많이 뒤진 줄은 10Y 변화를 `-` 로 둔다(영업일). */
export const GY_STALE_DAYS = 2

/**
 * 그림에 올릴 수 있는 테너. 「이력이 없다」가 **이 덤프에 대해서만** 참이었다 —
 * `curve_hist.json::matrix` 에 파생으로 들어 있다:
 *
 *   `종별T − 국고T` = `bsw-T-KTB` − `bsw-T-{code}`   (둘 다 `IRS T − X` 라 IRS 가 약분된다)
 *
 * 전수 검산(여섯 줄 × 1Y·3Y = 12칸, 소수 첫째까지 일치 · 길이 750일):
 * SPB 1Y 34.9/3Y 36.3 · KDB 26.1/29.1 · BD 33.6/38.5 · CARD 51.6/57.5 · OFB 59.6/72.4 ·
 * CB1 45.2/49.2 — `credit_curve.vsBaseBp` 와 같다.
 * ⚠ **6M·9M 은 `bsw` 셀이 없다** ⇒ 표의 열은 서지만 그림에는 못 올린다. 수준 열이 3Y 이므로
 *   체크박스는 **3Y 계열**을 올린다.
 */
const CREDIT_SERIES_TENORS: readonly string[] = ['1Y', '3Y']

export function homeCredit(cal: Calendars): FiccPanel {
  const c = readCreditCurve()
  if (c === null) return EMPTY_PANEL('cr', 'Credit', 'public/data/credit_curve.json')
  const by = new Map(c.types.map((t) => [t.code, t]))
  const at = (code: string, tenor: string) => by.get(code)?.pts.find((p) => p.tenor === tenor) ?? null

  /* 덧열을 **열마다** 세어서 정한다. 한 열이라도 반쯤 차면 그 열만 뺀다 — 반쯤 찬 열은
     읽는 사람이 「그 줄만 자료가 없다」가 아니라 「그 줄이 0 이다」로 읽는다. */
  /* 한 종별이라도 값이 있으면 열을 세운다 — 없는 칸은 `-` 다(열을 통째로 빼면 명세 열이 사라진다). */
  const liveTenors = CREDIT_EXTRA_TENORS.filter((t) =>
    CREDIT_ROWS.some((code) => at(code, t)?.vsBaseBp != null),
  )

  /* 파생 이력 — 같은 덤프(`curve_hist.matrix`)의 두 셀을 **같은 날짜 배열**에서 뺀다. */
  const h = readCurveHistHere()
  const dates = h?.matrix.dates ?? []
  const cellOf = (id: string) => h?.matrix.cells.find((x) => x.id === id) ?? null
  function derived(code: string, tenor: string): Pt[] {
    if (!h || !CREDIT_SERIES_TENORS.includes(tenor)) return []
    const base = cellOf(`bsw-${tenor}-KTB`)
    const leg = cellOf(`bsw-${tenor}-${code}`)
    if (!base || !leg) return []
    return fillForward(
      combine(
        [pointsOf(dates, base.values), pointsOf(dates, leg.values)],
        (v) => (v[0] == null || v[1] == null ? null : v[0] - v[1]),
      ),
    )
  }

  const rows: FiccRow[] = CREDIT_ROWS.map((code) => {
    const p = at(code, CREDIT_TENOR)
    const pts = derived(code, CREDIT_TENOR)
    return {
      id: `cr:${code}`,
      label: by.get(code)?.label ?? code,
      chartLabel: `${by.get(code)?.label ?? code} ${CREDIT_TENOR}`,
      extras: liveTenors.map((t) => at(code, t)?.vsBaseBp ?? null),
      now: p?.vsBaseBp ?? null,
      unit: 'bp',
      kind: 'bp',
      digits: 1,
      delta: p?.vsBaseD1Bp ?? null,
      deltaUnit: 'bp',
      deltaPct: pctOfBp(p?.vsBaseBp ?? null, p?.vsBaseD1Bp ?? null),
      /* 스프레드가 좁혀지면 크레딧 롱에 유리 ⇒ 내리면 초록. [OWNER 2026-11-12] */
      good: 'down',
      /* ★ 체크박스가 **선다** — [OWNER 2026-11-12] 「체크박스는 지금 크레딧에는 들어가야」.
         앞 판은 「`credit_curve.json` 에 일별 배열이 없다」로 `null` 을 뒀는데, 그 문장은
         **그 덤프에 대해서만** 참이었다(위 `CREDIT_SERIES_TENORS` 주석의 검산). */
      series: pts.length > 0 ? wire(cal, dates, pts, 'bp') : null,
    }
  })

  return {
    id: 'cr',
    title: 'Credit',
    asof: c.asof,
    /* ⚠ 앞 머리글 「`3Y` 국고 대비」는 **3Y 열에만 맞고 덧열에는 안 맞았다** — 각 테너가
       **같은 테너** 국고와 비교된다(은행채 AAA 13테너 전수 검산 일치, 2026-11-11).
       [OWNER 2026-11-12] 「이것도 ㅇㅇ」 */
    source: 'credit_curve.json · 동일 만기 국고 대비',
    sub: '동일 만기 국고 대비',
    extraHeads: liveTenors.map((t) => t),
    deltaHead: '변화 bp',
    pct: true,
    level: false,
    groups: [{ id: 'cr', label: '종별', rows }],
  }
}

/* ══════════════════════════════════════════════════════════════════════════════
 * ⑤ Currency · ⑥ Commodities
 * ══════════════════════════════════════════════════════════════════════════════ */

type BbgLike = {
  id: string
  label: string
  ticker: string
  unit: string
  asof: string | null
  now: number | null
  chg1d: number | null
  abs1d: number | null
  digits?: number
  series: Pt[]
}

/**
 * 수 뒤에 **남길** 단위. [OWNER 2026-11-12] 「달러당 현지통화, 원/100엔, 달러/트로이온스,
 * 달러/배럴 … 이런거 없애주시고 … 최대한 깔끔하게」.
 *
 * ★ 지우는 기준을 「긴 글자」가 아니라 **「줄 이름이 이미 말하나」**로 둔다 — `USDKRW` 줄의
 *   「달러당 현지통화」는 이름이 이미 말하고, `WTI` 의 「달러/배럴」도 그렇다. 반면 `%` 와
 *   `bp` 는 **이름이 못 말한다**(같은 줄이 수준은 %, 변화는 bp 다) ⇒ 그 둘만 남긴다.
 * ⚠ 자료를 안 고친다 — 덤프의 `unit` 은 그대로고 **화면이 고르는** 것이다.
 */
const KEEP_UNITS = new Set(['%', 'bp'])

function priceRow(cal: Calendars, id: string, label: string, r: BbgLike, good: Good): FiccRow {
  const pts = fillForward(r.series)
  return {
    id,
    label,
    now: r.now,
    unit: KEEP_UNITS.has(r.unit) ? r.unit : '',
    kind: 'px',
    digits: r.digits ?? 2,
    /* 가격·환율은 **네이티브 + %** 둘 다 적는다(명세). */
    delta: r.abs1d,
    deltaUnit: r.unit,
    deltaPct: r.chg1d,
    /* ★★★ 앞 판은 여기서 `good='none'`(회색)이었다 — 「환·상품 포지션이 없어 못 말한다」.
       [OWNER 2026-11-12] 「**원화 강세가 좋은거 맞음**」이 그 축을 줬다 ⇒ 부르는 쪽이
       줄마다 적는다(`FX_ROWS.good`·`CMDTY_ROWS.good`). */
    good,
    series: pts.length > 0 ? wire(cal, pts.map((p) => p.t), pts, 'px') : null,
  }
}

/**
 * 명세의 여섯. **적힌 것 말고 더 넣지 않는다.**
 *
 * ★★★ **색의 축 하나 — 「달러가 세지면 원화에 불리」** [OWNER 2026-11-12] 「원화 강세가
 * 좋은거 맞음」. 줄마다 묻는 것은 **「이 수가 오르면 달러가 센 것인가」** 하나다:
 *   · `USDKRW`·`JPYKRW` ↑ = 원화 약세 ⇒ 불리(`down`)
 *   · `USDJPY`·`USDCNH`·`DXY` ↑ = 달러 강세 ⇒ 원화에 불리(`down`)
 *   · `EURUSD` ↑ = **달러 약세** ⇒ 원화에 유리(`up`) ← 이 한 줄만 부호가 반대다
 * ⚠ 뒤 셋은 **원화가 든 쌍이 아니다** — 「달러 강세가 원화에 불리」라는 전이를 한 번 거친다.
 *   그 전이가 깨지는 국면(원화만 따로 움직이는 날)이 있고, 그때 색은 쌍의 사실이 아니라
 *   **우리 축**을 말한다. 바꿀 일이 있으면 오너 결정이고 이 표만 고치면 된다.
 */
export const FX_ROWS: readonly { ticker: string; label: string; good: Good }[] = [
  { ticker: 'USDKRW Curncy', label: 'USDKRW', good: 'down' },
  /* JPYKRW 는 티커가 없다 — 아래에서 **파생**으로 세운다. */
  { ticker: 'EURUSD Curncy', label: 'EURUSD', good: 'up' },
  { ticker: 'USDJPY Curncy', label: 'USDJPY', good: 'down' },
  { ticker: 'USDCNH Curncy', label: 'USDCNH', good: 'down' },
  { ticker: 'DXY Index', label: 'DXY', good: 'down' },
]

export function homeCurrency(cal: Calendars): FiccPanel {
  const f = readFxBbg()
  if (f === null) return EMPTY_PANEL('fx', 'Currency', 'public/data/fx_bbg.json')
  const pool: BbgLike[] = [...f.fx.pairs.rows, ...f.fx.dollar, f.fx.krw.seoul]
  const find = (t: string) => pool.find((r) => r.ticker === t) ?? null

  const rows: FiccRow[] = []
  const krw = find('USDKRW Curncy')
  const jpy = find('USDJPY Curncy')

  for (const spec of FX_ROWS) {
    const r = find(spec.ticker)
    if (r) rows.push(priceRow(cal, `fx:${spec.ticker}`, spec.label, r, spec.good))
    /* 달러원 **바로 다음**이 엔원이다(명세 순서). */
    if (spec.ticker === 'USDKRW Curncy') rows.push(jpyKrwRow(cal, krw, jpy))
  }

  return {
    id: 'fx',
    title: 'Currency',
    asof: krw?.asof ?? null,
    /* **파생이라는 것을 화면이 말한다.** 원천이 직접 주는 엔원과 몇 전 어긋난다. */
    source: 'fx_bbg.json · JPYKRW = 달러원 ÷ 달러엔',
    deltaHead: '변화',
    pct: true,
    groups: [{ id: 'fx', label: '통화', rows }],
  }
}

/** 엔원(100엔당) — **받은 수가 아니라 우리가 낸 수**다. 날짜 교집합에서 날마다 셈한다. */
function jpyKrwRow(cal: Calendars, krw: BbgLike | null, jpy: BbgLike | null): FiccRow {
  const pts = krw && jpy ? fillForward(crossSeries(krw.series, jpy.series)) : []
  const now = pts.length > 0 ? (pts[pts.length - 1]?.v ?? null) : null
  const d = deltaOf(pts)
  const prev = now != null && d != null ? now - d : null
  return {
    id: 'fx:JPYKRW',
    label: 'JPYKRW',
    now,
    /* 단위 꼬리를 안 단다 — 줄 이름(`JPYKRW`)이 이미 말한다(`KEEP_UNITS` 주석). */
    unit: '',
    kind: 'px',
    digits: 2,
    delta: d,
    deltaUnit: '원',
    /* 두 변화율을 빼서 어림하지 않는다 — **다시 셈한 두 수**의 비다. */
    deltaPct: d != null && prev != null && prev !== 0 ? (d / prev) * 100 : null,
    /* 원화 약세 ⇒ 불리. `FX_ROWS` 의 축과 같다. */
    good: 'down',
    series: pts.length > 0 ? wire(cal, pts.map((p) => p.t), pts, 'px') : null,
  }
}

/**
 * 명세의 넷. WTI · Brent · 금 · 천연가스.
 *
 * ★ **색의 축 — 「원자재가 오르면 인플레 압력, 채권에 불리」**([OWNER 2026-11-12] 의
 * 「무조건 유리한게 초록」을 원화 금리 북에 걸면 이 한 줄이다) ⇒ 넷 다 `down`.
 * ⚠ **금은 두 얼굴이다** — 인플레로도 오르고 위험회피로도 오른다(후자는 채권에 **유리**).
 *   한 축으로는 못 적으므로 다수 국면인 인플레 쪽에 맞췄다. 이 줄만 `none` 으로 되돌리는
 *   것도 말이 되는데, 오너 지시가 「무조건」이라 색을 뺀 칸을 두지 않았다.
 */
export const CMDTY_ROWS: readonly { ticker: string; label: string; good: Good }[] = [
  { ticker: 'CL1 Comdty', label: 'WTI', good: 'down' },
  { ticker: 'CO1 Comdty', label: 'Brent', good: 'down' },
  { ticker: 'GC1 Comdty', label: '금', good: 'down' },
  { ticker: 'NG1 Comdty', label: '천연가스', good: 'down' },
]

export function homeCommodities(cal: Calendars): FiccPanel {
  const f = readFxBbg()
  if (f === null) return EMPTY_PANEL('cm', 'Commodities', 'public/data/fx_bbg.json')
  const pool = f.commodity.groups.flatMap((g) => g.rows)
  const rows: FiccRow[] = []
  for (const spec of CMDTY_ROWS) {
    const r = pool.find((x) => x.ticker === spec.ticker)
    if (r) rows.push(priceRow(cal, `cm:${spec.ticker}`, spec.label, r, spec.good))
  }
  return {
    id: 'cm',
    title: 'Commodities',
    asof: f.commodity.asof,
    source: 'fx_bbg.json · commodity',
    deltaHead: '변화',
    pct: true,
    groups: [{ id: 'cm', label: '원자재', rows }],
  }
}

/* ══════════════════════════════════════════════════════════════════════════════
 * Ⓒ FI Factor Heatmap — 캐리 · 롤 · 모멘텀
 * ══════════════════════════════════════════════════════════════════════════════ */

/** 판의 줄 셋. 명세: Short = KTB 3Y · Mid = KTB 5Y · Long = KTB 10Y. */
export const FACTOR_ROWS: readonly { id: string; label: string; tenor: string }[] = [
  { id: 'short', label: 'Short', tenor: '3Y' },
  { id: 'mid', label: 'Mid', tenor: '5Y' },
  { id: 'long', label: 'Long', tenor: '10Y' },
]

export type FactorBoardRow = {
  id: string
  label: string
  tenor: string
  carry: FactorCell
  roll: FactorCell
  /** 창마다 한 칸. 토글은 **이 열만** 바꾼다. */
  mom: Record<string, FactorCell>
}

export type FactorBoard = {
  rows: FactorBoardRow[]
  /** 커브의 기준일. */
  asof: string | null
  /** 조달금리의 기준일 — **커브와 같은 날**이다(교집합의 마지막 날). */
  fundingAsof: string | null
  /** 조달금리가 무엇인가. 패널 머리에 적는다(명세). */
  funding: string
  source: string
}

/**
 * 3 × 3 판. **캐리의 두 다리를 같은 날로 맞춘다.**
 *
 * 국고는 `curve_hist.json`, 조달(CD 91일)은 `risk.json` 이라 파일이 둘이다. 날짜가 갈리면
 * 캐리가 하루 어긋나고 **어긋난 사실이 화면 어디에도 안 남는다** ⇒ 두 덤프의 날짜
 * 교집합에서 **마지막으로 둘 다 있는 날**까지만 세고, 그 날짜를 패널이 적는다.
 */
export function homeFactors(): FactorBoard | null {
  const h = readCurveHistHere()
  const r = readRisk()
  if (h === null || r === null) return null

  const dates = h.govt.dates
  const nodes = h.govt.tenors
    .map((t) => ({ years: yearsOf(t.id), values: t.values ?? [] }))
    .filter((x): x is { years: number; values: (number | null)[] } => x.years != null)
    .sort((a, b) => a.years - b.years)
  if (nodes.length === 0) return null

  const cd = new Map<string, number | null>()
  for (let i = 0; i < r.cd91.dates.length; i++) {
    cd.set(r.cd91.dates[i] as string, r.cd91.values[i] ?? null)
  }
  const funding = dates.map((d) => cd.get(d) ?? null)

  /* 마지막으로 **둘 다 있는 날**. 거기까지만 센다 — 그 뒤를 세면 캐리가 빈 칸이 된다. */
  let last = -1
  for (let i = funding.length - 1; i >= 0; i--) {
    if (funding[i] != null) {
      last = i
      break
    }
  }
  if (last < 0) return null
  const cut = last + 1

  const grid = MOM_WINDOWS.map((w) => ({
    key: w.key,
    rows: factorGrid(
      {
        dates: dates.slice(0, cut),
        years: nodes.map((n) => n.years),
        levels: nodes.map((n) => n.values.slice(0, cut)),
        funding: funding.slice(0, cut),
        rows: FACTOR_ROWS.map((x) => ({ ...x, years: yearsOf(x.tenor) ?? 0 })),
      },
      w.days,
    ),
  }))

  const base = grid.find((g) => g.key === '3M')?.rows ?? grid[0]?.rows ?? []
  const rows: FactorBoardRow[] = base.map((b, i) => ({
    id: b.id,
    label: b.label,
    tenor: b.tenor,
    carry: b.carry,
    roll: b.roll,
    mom: Object.fromEntries(grid.map((g) => [g.key, g.rows[i]?.mom ?? { bp: null, z: null, n: 0 }])),
  }))

  const at = dates[last] ?? null
  return {
    rows,
    asof: at,
    fundingAsof: at,
    funding: 'CD 91일',
    source: 'curve_hist.json · risk.json',
  }
}

/* ══════════════════════════════════════════════════════════════════════════════
 * Ⓓ Global Yields — 나라 **다섯**
 * ══════════════════════════════════════════════════════════════════════════════ */

/** 명세의 열. `2Y · 5Y · 10Y · 30Y` + `10Y 변화`. */
export const GY_TENORS = ['2Y', '5Y', '10Y', '30Y'] as const
/** 변화 열이 보는 테너. */
export const GY_DELTA_TENOR = '10Y'

/**
 * 두 `YYYY-MM-DD` 사이의 **영업일 수**(주말만 뺀다 · `from` 은 안 세고 `to` 는 센다).
 *
 * ⚠ **공휴일을 모른다** — 그래서 이 수는 「며칠 뒤」의 **상한**이다. 화면이 쓰는 데는
 *   그걸로 된다(「최신인가, 아닌가」와 「하루인가 이틀인가」를 가른다). 공휴일 달력을
 *   끌어들이면 줄마다 제 달력을 들어야 하고, 그건 이 칸이 값하는 일이 아니다.
 */
export function businessDaysBetween(from: string, to: string): number {
  const a = new Date(`${from}T00:00:00Z`)
  const b = new Date(`${to}T00:00:00Z`)
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime()) || b <= a) return 0
  let n = 0
  const d = new Date(a)
  while (d < b) {
    d.setUTCDate(d.getUTCDate() + 1)
    const w = d.getUTCDay()
    if (w !== 0 && w !== 6) n++
  }
  return n
}

/** 덤프 칸에서 **1년 범위만** 보는 좁은 창(`lib/macro.ts::MatrixCell` 을 안 건드리려고). */
type Range1yCell = {range1y?: {min: number; max: number; avg: number} | null}

export type YieldRow = {
  id: string
  label: string
  flagCc: string
  flag: string
  /** 한국 줄인가. **맨 위에 고정하고 눈에 띄게 가른다**(명세). */
  home: boolean
  asof: string | null
  /**
   * 이 줄이 **화면의 최신 날짜보다 며칠 뒤인가**(영업일). `0` 이면 최신이다.
   *
   * ★★★ 덤프의 `lagDays` 를 **쓸 수 없다** — 실측 2026-11-12 에 모든 줄이 `0` 이고
   *   영국(11-09)도 0 이다. 그 수는 「**그 원천 자신의** 최신 대비」라서 화면이 묻는
   *   「이 표의 최신 날짜 대비」가 아니다. ⇒ 줄들의 `asof` **최댓값**과 비교해 여기서 센다.
   */
  behind: number
  cells: { tenor: string; level: number | null }[]
  /**
   * 10Y 의 **1년 창**(최소·최대·평균). 덤프가 `pct` 를 내는 그 창 그대로다
   * (`scripts/dump_macro_bbg.py` 의 `range_pos` — 2026-11-23 에 `range1y` 로 같이 싣는다).
   * ⚠ **없으면 `null`** 이고 화면은 **아무것도 안 그린다** — `pct` 로 지어내지 않는다
   *   (분위는 자리만 알려 주고 양 끝의 «수준»을 모른다).
   */
  range10y: { min: number; max: number; avg: number } | null
  d10: number | null
  /**
   * 10Y 의 **변화율(%)** — `변화 ÷ 전일 수준 × 100`, 소수 둘.
   * 전일 수준을 못 내면(수준이나 변화가 없으면) `null` 이고 화면은 `-` 를 둔다.
   * ★ 셈은 `pctOfRate` 한 곳이다 — Fixed Income 의 % 열과 **같은 자**를 쓴다.
   */
  pct10: number | null
}

/* ⚠ 열 머리를 **자료로 넘긴다.** 화면은 `'use client'` 라 이 파일을 «값으로» 가져오면
   `node:fs` 가 브라우저 묶음에 끌려 들어가 빌드가 깨진다(2026-11-04 실측). 타입만 가져간다. */
export function homeYields(): {
  rows: YieldRow[]
  tenors: string[]
  deltaHead: string
  asof: string | null
  source: string
} {
  const m = readMacroBbg()
  const tenors = [...GY_TENORS]
  const deltaHead = `${GY_DELTA_TENOR} bp`
  if (m === null) return { rows: [], tenors, deltaHead, asof: null, source: 'public/data/macro_bbg.json' }

  /* 덤프는 유로존을 `de` 로 부른다. 이름과 기를 **한 자리에서** 맞춘다 —
     [OWNER 2026-11-04] 「「유로존」 — ECB 로 통일 · 유로존은 **유럽연합기**」. */
  const EUROZONE = new Map([['de', { cc: 'EU', label: '유로존' }]])

  const all = m.curves.matrix
    .filter((c) => inCountries(c.id) || inCountries(c.label))
    .map((c) => {
      const cc = EUROZONE.get(c.id)?.cc ?? c.id
      return {
        id: c.id,
        label: EUROZONE.get(c.id)?.label ?? c.label,
        flagCc: cc,
        flag: flagOf(cc),
        home: c.id === 'kr',
        asof: c.asof ?? null,
        cells: tenors.map((t) => ({
          tenor: t,
          level: c.cells.find((x) => x.tenor === t)?.level ?? null,
        })),
        d10: c.cells.find((x) => x.tenor === GY_DELTA_TENOR)?.d1 ?? null,
        /*  ★ 10Y 의 1년 범위 — 덤프가 주는 그대로 옮긴다(여기서 안 센다).
         *  ⚠ 덤프 타입 `MatrixCell`(`lib/macro.ts`)에는 아직 이 열이 **없다** — 그 파일은
         *    GLOBAL 레인도 쓰는 자리라 홈이 안 건드린다. 그래서 **여기서** 좁게 읽는다.
         *    그 레인이 `range1y` 를 쓰기 시작하면 타입에 넣고 이 단언을 지우면 된다. */
        range10y:
          (c.cells.find((x) => x.tenor === GY_DELTA_TENOR) as Range1yCell | undefined)?.range1y ??
          null,
      }
    })

  /* **한국이 맨 위**다. 나머지는 덤프 순서를 지킨다 — 이름순으로 다시 세우면 다음 사람이
     「왜 이 순서인가」를 덤프가 아니라 화면에서 찾게 된다. */
  const ordered = [...all.filter((r) => r.home), ...all.filter((r) => !r.home)]

  /* 지체를 **표 안에서** 센다(위 `behind` 주석). 기준은 줄들의 `asof` 최댓값이다. */
  const newest = ordered.reduce<string | null>((a, r) => (r.asof && (!a || r.asof > a) ? r.asof : a), null)
  const rows: YieldRow[] = ordered.map((r) => {
    const behind = r.asof && newest ? businessDaysBetween(r.asof, newest) : 0
    /* 2영업일 넘게 뒤진 줄은 변화를 **안 센다**(`-`) — 날짜가 그 까닭을 말한다(명세 A2). */
    const d10 = behind > GY_STALE_DAYS ? null : r.d10
    return {
      ...r,
      d10,
      behind,
      pct10: pctOfRate(r.cells.find((c) => c.tenor === GY_DELTA_TENOR)?.level ?? null, d10),
    }
  })

  /* 기준일이 줄마다 다르지만 머리에는 **가장 새 날 하나**만 적는다(명세 A2·B2) — 범위로 적으면
     어느 줄이 어느 날인지 못 가른다. 뒤진 줄은 제 날짜를 이름 옆에 단다. */
  const asof = newest

  return { rows, tenors, deltaHead, asof, source: 'macro_bbg.json · curves' }
}

/* ══════════════════════════════════════════════════════════════════════════════
 * Ⓐ Market News — 세 줄
 * ══════════════════════════════════════════════════════════════════════════════ */

/** 명세: 「3줄, 0줄로 접힘」. */
export const NEWS_ROWS = 3

/* ── 속보 거르개 — **FICC 와 주식만** [OWNER 2026-11-23] ─────────────────────
 *
 * 수집기(`imx-brief/brief/global_collect.py`)의 `relevant` 는 **피드 분류**를 믿는다.
 * 그래서 WSJ 「Markets」 RSS 로 들어온 `wsj.com/business/retail/james-bonds-bare-wrist-…`
 * (오메가 시계 기사)가 `relevant: true · section: 'Markets'` 로 홈 첫 줄에 섰다.
 * 수집기는 **다른 레인의 파일**이라 여기서 못 고친다 ⇒ 받는 쪽에서 두 겹으로 거른다.
 *
 *   ① **섹션** — 기사 주소의 구간. 피드 분류가 아니라 **발행처가 제 기사를 둔 자리**다.
 *      그 시계 기사는 분류가 `Markets` 여도 주소가 `/business/retail/` 이다.
 *   ② **낱말** — 남은 것에서 FICC(금리·크레딧·환·원자재·중앙은행·재정·지표)와
 *      주식(지수·업종·상장사·실적)을 가리키는 말이 하나라도 있나.
 *
 * ★ 왜 두 겹인가: 낱말만으로는 **못 거른다.** 「James **Bond**’s Bare Wrist」는 `bond` 를
 *   품고, 요약의 `brand` 도 걸린다. 반대로 섹션만으로는 `business` 안의 잡다한 기사를
 *   다 들인다. 한 겹씩은 둘 다 샌다 — 그래서 겹친다.
 * ⚠ **모자라면 모자란 대로 둔다.** 관련 기사가 둘이면 두 줄이고 0 이면 「관련 뉴스 없음」이다.
 *   천장(`NEWS_ROWS`)을 채우려고 관계없는 기사를 올리지 않는다.
 * ⬜ 더 나은 자리: 이미 한국어 제목을 짓는 LLM 호출(`imx-brief/brief/global_ko.py`)에
 *   **관련 꼬리표를 같은 호출에서** 받아 오는 것이다. 그 파일은 수집 레인 몫이라 안 건드렸다.
 */

/** 주소 구간 — 발행처가 **그 기사를 둔 자리**. NYT 는 `/2026/11/22/business/…` 라 날짜 셋을 건너뛴다. */
export function newsPathSegments(link: string): string[] {
  const path = link.replace(/^https?:\/\/[^/]+/i, '').split('?')[0] ?? ''
  const parts = path.split('/').filter(Boolean).map((x) => x.toLowerCase())
  return /^\d{4}$/.test(parts[0] ?? '') && parts.length >= 4 ? parts.slice(3) : parts
}

/** ① 들이지 않는 구간. 7일 실측에서 실제로 본 것(`movies`·`arts`·`dining`)에
 *  명세가 못박은 것(생활·소매·문화·스포츠·여행·음식·부동산 생활·오피니언)을 더했다. */
const NEWS_SECTION_DENY: ReadonlySet<string> = new Set([
  'arts', 'books', 'movies', 'theater', 'music', 'television', 'style', 'fashion',
  'lifestyle', 'life', 'well', 'health', 'dining', 'food', 'wine', 'recipes',
  'sports', 'sport', 'athletic', 'travel', 'magazine', 't-magazine',
  'realestate', 'real-estate', 'opinion', 'obituaries', 'crosswords', 'games',
  'puzzles', 'gift-guide', 'gifts', 'retail', 'personal-tech', 'automotive',
])

/** ② FICC·주식을 가리키는 말. 소문자로 비교한다. */
const NEWS_ALLOW: readonly string[] = [
  // 중앙은행·정책
  'fed', 'federal reserve', 'fomc', 'ecb', 'boj', 'bank of japan', 'bank of england',
  'pboc', 'central bank', 'rate cut', 'rate hike', 'interest rate', 'monetary policy',
  'policy rate', 'quantitative', 'basis point', 'bps',
  // 금리·채권·재정
  'treasury', 'treasuries', 'yield', 'yields', 'bond market', 'bonds', 'sovereign',
  'debt', 'deficit', 'auction', 'coupon', 'duration', 'curve', 'swap', 'repo',
  'credit spread', 'default', 'downgrade', 'savings bond',
  // 거시 지표
  'inflation', 'cpi', 'ppi', 'pce', 'payroll', 'jobless', 'unemployment', 'gdp',
  'recession', 'tariff', 'fiscal', 'budget',
  // 환·원자재
  'dollar', 'euro', 'yen', 'yuan', 'renminbi', 'won', 'currency', 'exchange rate',
  'oil', 'crude', 'wti', 'brent', 'opec', 'gold', 'copper', 'commodity', 'commodities',
  'natural gas',
  // 주식
  'stock', 'stocks', 'shares', 'equity', 'equities', 'index', 'nasdaq', 's&p',
  'dow jones', 'russell', 'earnings', 'revenue', 'guidance', 'ipo', 'buyback',
  'dividend', 'valuation', 'investors', 'rally', 'selloff', 'market',
]

/** 두 겹을 다 지난 기사만 — **순수 함수**(시험이 이 자를 바로 부른다). */
export function filterMarketNews<T extends { link: string; title: string; summary: string }>(
  items: readonly T[],
): T[] {
  return items.filter((it) => {
    const seg = newsPathSegments(it.link)
    //   첫 두 구간만 본다 — 셋째부터는 기사 제목의 슬러그다(`/business/retail/james-…`).
    if (seg.slice(0, 2).some((x) => NEWS_SECTION_DENY.has(x))) return false
    const hay = `${it.title} ${it.summary}`.toLowerCase()
    return NEWS_ALLOW.some((w) => hay.includes(w))
  })
}

/** 이 칸이 받는 **매체의 나라** — 미국 언론만(NYT·WSJ…) [OWNER 2026-11-23].
 *
 * ★★★ **`feedCc`(매체) 이지 `cc`(주제) 가 아니다.** `lib/news.ts::blockCc` 는 `scc ?? cc`
 *   라 「그 나라 **얘기**」를 고르는 열쇠이고, 여기서 묻는 것은 「그 나라 **신문**인가」다.
 *   실측 2026-11-23 으로 둘이 정확히 갈렸다: 1번 NYT 는 `scc='CN'`(중국 칩 얘기)라
 *   `blockCc` 로 **떨어지고**, 3번 Dagens industri 는 `scc='US'` 인 스웨덴어 기사라
 *   `blockCc` 로 **살아남는다** — 고르개를 바꾸려다 정반대로 고를 뻔한 자리다.
 * ⚠ 언어(`lang`)로 거르지 않는다. 「미국 매체」가 묻는 것이고 영어는 그 결과다.
 */
const NEWS_FEED_CC = 'US'

export type NewsLine = { id: string; title: string; media: string; hhmm: string | null; link: string }

export function homeNews(): { lines: NewsLine[]; asof: string | null; source: string } {
  const { stamp } = todayStamp()
  const day = readGlobalDay(stamp)
  if (day === null) return { lines: [], asof: null, source: 'imx-brief/data' }
  const relevant = day.raw.items
    .map((r) => toStory(r, day.ko))
    .filter((s) => s.relevant && s.feedCc === NEWS_FEED_CC)
  const lines = filterMarketNews(relevant)
    .slice(0, NEWS_ROWS)
    .map((s) => ({
      id: s.id,
      /* 번역이 있으면 번역, 없으면 원문. **빈 글자를 지어내지 않는다.** */
      title: s.koTitle ?? s.title,
      media: s.abbr || s.media,
      hhmm: s.hhmm,
      link: s.link,
    }))
  /* 기준일은 **날짜**다. 원천이 마이크로초까지 주지만 패널 머리는 날짜 한 자리다. */
  return { lines, asof: (day.raw.asof ?? '').slice(0, 10) || null, source: day.file }
}

/* ══════════════════════════════════════════════════════════════════════════════
 * 한 바퀴 — 화면이 부르는 단 하나
 * ══════════════════════════════════════════════════════════════════════════════ */

/** 그림이 기본으로 켜는 줄. 명세: KTB 3Y · KTB 10Y · 스왑스프레드 3Y. */
export const CHART_DEFAULT: readonly string[] = ['fi:3Y', 'fi:10Y', 'sp:bsw-3Y']

export type HomeBoardData = {
  panels: FiccPanel[]
  factors: FactorBoard | null
  yields: ReturnType<typeof homeYields>
  news: ReturnType<typeof homeNews>
  calendars: Record<string, string[]>
  chartDefault: string[]
}

export function homeBoard(): HomeBoardData {
  const cal = new Calendars()
  /* 순서가 곧 화면 배치다 — 왼쪽 열 셋, 오른쪽 열 셋. */
  const panels = [
    homeFixedIncome(cal),
    homeCurveFly(cal),
    homeSpread(cal),
    homeCredit(cal),
    homeCurrency(cal),
    homeCommodities(cal),
  ]
  return {
    panels,
    factors: homeFactors(),
    yields: homeYields(),
    news: homeNews(),
    calendars: cal.bag,
    chartDefault: [...CHART_DEFAULT],
  }
}

