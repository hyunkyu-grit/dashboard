import fs from 'node:fs'
import path from 'node:path'
import type {Good} from '@/lib/format'
import {readFxBbg} from './_data'
import type {RowSpec, UnitToken} from './_spec'

/* 두 덤프 → **화면 한 줄**. 서버에서만 돈다.
 *
 * ★★★ **화면은 셈하지 않는다.** 여기도 셈하지 않는다 — 덤프의 칸을 **고르고 이름을 붙여**
 *   한 꼴로 맞추는 것뿐이다. 수를 만드는 자리는 `scripts/dump_fx_{bbg,funding}.py` 다.
 *   (1D·1W·1M·1Y·범위·월간이 전부 거기서 온다. 여기서 뺀 수는 **하나도 없다**.)
 *
 * ★★★ **날짜 축을 서버가 짓는다.** `SeriesChart` 는 `dates` 하나와 그 길이에 맞춘
 *   `values` 를 받는다(`curve/rates/page.tsx` 와 같은 모양). 줄마다 달력이 다를 수 있으므로
 *   (bbg 는 어제까지 · krw-crs 는 9월) **합집합** 위에 세우고 없는 날은 `null` 이다.
 *   ⛔ 0 으로 메우지 않는다 — 없던 급락을 그린다.
 *
 * ⚠ `_data.ts`·`_read.ts`·`_GroupCard.tsx`·`_Lineage.tsx` 는 **이 탭 밖에서 17곳이 들여온다**
 *   (admin/data-status · macro 다섯 · news 둘 · scan 둘) ⇒ 한 자도 안 고친다. 새로 필요한
 *   것은 이 파일에 둔다.
 */

/** 화면 한 줄 — 서버가 짓고 클라이언트가 **읽기만** 한다. */
export type FiccRow = {
  id: string
  label: string
  group: string
  unit: UnitToken
  digits: number
  good: Good
  /** 수준. 낡았거나 못 받았으면 `null` 이고 칸이 `-` 가 된다. */
  last: number | null
  /** 변화 넷. `changeUnit` 이 `%` 면 백분율, `bp` 면 bp 다(덤프가 그렇게 준다). */
  d1: number | null
  d1w: number | null
  d1m: number | null
  d1y: number | null
  changeUnit: '%' | 'bp'
  /*  **연초 대비** — 전년 **마지막 거래일** 종가 대비 % [R-9b].
   *  ⚠ `d1y` 와 다르다: 저쪽은 **열두 달 전** 대비이고 이쪽은 **올해 들어** 얼마나다.
   *  ⚠ 닻 날짜를 같이 든다(`ytdAt`) — 전년 말은 **12-31 이 아니다**(휴장이면 없고
   *    계열마다 다르다). 그 날짜를 안 보이면 읽는 사람이 「12-31 대비」로 읽는다.
   *  ⚠ `null` 은 **전년에 이력이 없다**는 뜻이고 0 이 아니다(올해 상장한 계열). */
  ytd: number | null
  ytdAt: string | null
  /** 1년 범위 안의 자리(%). 창은 **250영업일**이고 덤프가 그렇게 쟀다. */
  rangePct: number | null
  rangeText: string
  asof: string | null
  /** 낡은 줄 — **값을 안 그린다**(오너 규칙 3-6). 덤프가 판정했다. */
  stale: boolean
  /** 줄 이름 뒤의 꼬리 — 낡은 줄의 **내용 기준일**이 여기 선다(2026-11-25). */
  staleTail: string | null
  /**
   * `Last` 칸에 **수 대신** 설 글자. 지금은 「덤프에 없는 줄」 하나에만 쓴다.
   *
   * ★★★ **2026-11-25 에 낡은 줄이 이 자리를 떠났다** [OWNER #10 「show the CRS content
   *   date as an as-of note, not inside the value cell」]. 그 전([OWNER 2026-11-20 3-6 ·
   *   11-24])은 값 자리에 기준일을 세웠는데, 날짜가 수 자리에 서면 그 열이 「수」로 안
   *   읽힌다 ⇒ 기준일은 `staleTail`(이름 옆)로 갔다.
   *   ⚠ 값 칸이 `-` 인 것은 **그대로**다 — 규칙 3-6「낡은 값을 오늘 수인 양 세우지
   *     않는다」는 살아 있고, 바뀐 것은 날짜가 **어디 서나**뿐이다.
   */
  lastText: string | null
  /** 하루 **절대** 변화 — 원자재 탭의 `Chg 1D` 열. 덤프의 `abs1d` 이고 없으면 `null`. */
  abs1d: number | null
  /** S4c [ChgCell] 1주·1달 **절대** 변화 — 덤프의 `abs1w`·`abs1m`. FX·원자재 둘 다 싣는다
   *  (펀딩 줄은 이미 bp 가 절대값이라 `null`). `abs1y` 는 덤프에 **없다** — 1Y 칸은
   *  퍼센트 한 줄로 남는다(값을 지어내지 않는다). */
  abs1w: number | null
  abs1m: number | null
  /** 그림에 설 값. 공유 날짜 축과 **같은 길이**. 못 서면 `null`. */
  history: readonly (number | null)[] | null
  /** 월간 변화 열둘 — `{달, 값, 끝달인가}`. 단위는 `changeUnit`. */
  monthly: readonly {m: string; v: number | null; partial: boolean}[]
  /** 줄 전체의 ⓘ. 원천·파생 까닭·반복 경고가 여기로 온다. */
  tip: string | null
  /** 그림에 올릴 수 있나. 낡거나 이력이 없으면 `false`. */
  pickable: boolean
}

export type FiccData = {
  rows: readonly FiccRow[]
  /** 공유 날짜 축(오래된 것부터). */
  dates: readonly string[]
  /** 패널 머리의 출처 한 줄. */
  source: string
  /** 가장 늦은 기준일 — 패널 머리에 적는다. */
  asof: string | null
  /** 낡은 줄이 있으면 그 까닭 한 줄(런북 가리키기). 없으면 `null`. */
  staleNote: string | null
  /**
   * 판 ⓘ 뒤에 설 **잰 자**의 한 줄 — 덤프가 「어떤 창으로 쟀나」를 적어 둔 칸들이다.
   *
   * ★ `fx_funding.rangeWindow`(1Y Range 를 몇 영업일로 쟀나)와 `stalePeriods`(몇 박자를
   *   넘기면 안 그리나)를 **화면이 읽는 자리**. 안 읽으면 덤프가 밤마다 캐고 아무도
   *   안 보는 칸이 되고, `tools/check_dump_consumers.py` 가 그걸 센다(실제로 빨개졌다).
   */
  method: string | null
}

type Pt = {t: string; v: number | null}

/* ── fx_funding.json ──────────────────────────────────────────────────────────── */

export const FX_FUNDING_SOURCE = 'public/data/fx_funding.json (scripts/dump_fx_funding.py)'

type FundingRow = {
  id: string
  label: string
  unit: string
  level: number | null
  d1: number | null
  d1w: number | null
  d1m: number | null
  d1y: number | null
  /** 1년 범위 — **수준 셋만**. 분위는 아래 곁열 `pct` 다(`macro_bbg`·`macro_core` 와
   *  같은 한 자리 규칙 · 2026-11-24). */
  range1y: {min: number; max: number; avg: number} | null
  /** 1년 범위 안의 자리 %. **곁열이다** — `range1y.pct` 는 없다. */
  pct: number | null
  asof: string | null
  stale: boolean
  staleBusinessDays: number
  staleText: string
  monthly: {m: string; bp: number | null; at: string; partial: boolean}[]
  series: Pt[]
  source: string
  note?: string
  legs?: {src: string; asof: string | null; obs: number}[]
}

export type FxFunding = {
  today: string
  window: number
  /** 잰 자의 상수 — 「1Y Range 를 몇 영업일로」·「몇 영업일 넘기면 안 그리나」. */
  guards?: {rangeWindow: number; stalePeriods: number}
  rows: FundingRow[]
  sources: {id: string; file: string; max: string; level: string}[]
  absent: {id: string; label: string; unlock: string; reason: string}[]
}

export function readFxFunding(): FxFunding | null {
  const file = path.join(process.cwd(), 'public', 'data', 'fx_funding.json')
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as FxFunding
  } catch {
    /* 까닭을 지어내지 않는다 — 아는 사실은 「못 읽었다」 하나다. */
    return null
  }
}

/* ── 모으기 ───────────────────────────────────────────────────────────────────── */

/** 덤프 줄 하나를 `{t,v}` 목록과 「표에 쓸 칸」으로 가른다. */
type Raw = {
  pts: Pt[]
  last: number | null
  d1: number | null
  d1w: number | null
  d1m: number | null
  d1y: number | null
  /** 하루 절대 변화 — 원자재만. 없으면 `null`. */
  abs1d: number | null
  /** S4c [ChgCell] 1주·1달 절대 변화. `abs1y` 는 덤프에 없다. */
  abs1w: number | null
  abs1m: number | null
  /** R-9b 연초 대비 — 원자재만 든다(다른 묶음의 덤프엔 없다). */
  ytd: number | null
  ytdAt: string | null
  changeUnit: '%' | 'bp'
  rangePct: number | null
  rangeText: string
  asof: string | null
  stale: boolean
  staleText: string
  monthly: {m: string; v: number | null; partial: boolean}[]
  tip: string | null
}

function fmtRange(r: {min: number; max: number} | null, digits: number): string {
  return r ? `${r.min.toFixed(digits)} ~ ${r.max.toFixed(digits)}` : ''
}

/** 낡음 — **덤프가 판정한다.** bbg 줄에는 그 칸이 없으므로 기준일을 공유 축의 끝과 견준다. */
function bbgStale(asof: string | null, newest: string | null): boolean {
  if (!asof || !newest) return false
  return asof !== newest
}

export function collect(specs: readonly RowSpec[]): FiccData {
  const bbg = readFxBbg()
  const fund = readFxFunding()

  /** 덤프에서 뽑은 날것 — 사전 차례대로. */
  const raws = new Map<string, Raw>()

  if (bbg) {
    const pool = [
      ...bbg.commodity.groups.flatMap((g) => g.rows),
      ...bbg.fx.pairs.rows,
      ...bbg.fx.dollar,
      ...((bbg as unknown as {fx: {crosses?: unknown[]}}).fx.crosses ?? []),
    ] as unknown as {
      id: string
      unit: string
      digits?: number
      now: number | null
      chg1d: number | null
      /** 하루·1주·1달 **절대** 변화 — S4c 실측(2026-11-30): FX·원자재 둘 다 싣는다
       *  (머리글의 옛 「FX 는 %만」은 **틀렸다** — `public/data/fx_bbg.json` 의 `USDKRW
       *  Curncy` 에도 `abs1d`·`abs1w`·`abs1m` 이 있다). `abs1y` 는 **어느 쪽에도 없다**. */
      abs1d?: number | null
      abs1w?: number | null
      abs1m?: number | null
      /** **연초 대비 %** 와 그 **닻 날짜** — R-9b 가 `dump_fx_bbg` 에 세웠다.
       *  원자재만 든다(FX 쪽 덤프엔 없다) ⇒ 선택이고, 옛 덤프에도 없으므로 `?? null`.
       *  ⚠ `chg1y`(열두 달 전 대비)와 **다른 수**다. 닻이 12-31 이 아닐 수 있다. */
      ytd?: number | null
      ytdAt?: string | null
      chg1w: number | null
      chg1m: number | null
      chg1y: number | null
      range: {min: number; max: number; pct: number | null} | null
      asof: string | null
      monthly?: {m: string; pct: number | null; partial: boolean}[]
      series: Pt[]
      repeatOfPrev?: boolean | null
      repeatRate?: number | null
      source?: string
      note?: string
      overlapDays?: number
    }[]
    const newest = pool.reduce<string | null>(
      (a, r) => (r.asof && (!a || r.asof > a) ? r.asof : a), null)
    for (const r of pool) {
      /*  ★ 「직전과 같은 값」 경고를 **줄의 ⓘ 로** 옮긴다 — 덤프가 세어 둔 사실이고
          화면이 다시 세지 않는다. [명세] EUR/USD 가 그 자리다. */
      const repeat = r.repeatOfPrev
        ? `직전 거래일과 같은 값이다. 평소 중복 ${((r.repeatRate ?? 0) * 100).toFixed(1)}%.`
          + ' 0.00 을 \'안 움직였다\'로 읽지 마세요.'
        : null
      const tip = [r.source, r.note, repeat].filter(Boolean).join(' · ') || null
      raws.set(r.id, {
        pts: r.series ?? [],
        last: r.now,
        d1: r.chg1d, d1w: r.chg1w ?? null, d1m: r.chg1m, d1y: r.chg1y,
        abs1d: r.abs1d ?? null,
        abs1w: r.abs1w ?? null,
        abs1m: r.abs1m ?? null,
        //   R-9b: 덤프가 셈한다. 없으면 `null` 이고 **0 이 아니다**.
        ytd: r.ytd ?? null,
        ytdAt: r.ytdAt ?? null,
        changeUnit: '%',
        rangePct: r.range?.pct ?? null,
        rangeText: fmtRange(r.range ?? null, r.digits ?? 2),
        asof: r.asof,
        stale: bbgStale(r.asof, newest),
        staleText: bbgStale(r.asof, newest) && r.asof ? `기준일 ${r.asof}` : '',
        monthly: (r.monthly ?? []).map((m) => ({m: m.m, v: m.pct, partial: m.partial})),
        tip,
      })
    }
  }

  if (fund) {
    for (const r of fund.rows) {
      const legs = (r.legs ?? [])
        .map((l) => `${l.src} 끝 ${l.asof ?? '-'}`)
        .join(' · ')
      const tip = [r.source, r.note, legs].filter(Boolean).join(' · ') || null
      raws.set(r.id, {
        pts: r.series ?? [],
        last: r.level,
        d1: r.d1, d1w: r.d1w, d1m: r.d1m, d1y: r.d1y,
        //   자금 줄에는 연초 대비가 **없다** — 그 덤프가 안 싣는다(원자재만 든다).
        ytd: null, ytdAt: null,
        abs1d: null,
        abs1w: null,
        abs1m: null,
        changeUnit: 'bp',
        rangePct: r.pct ?? null,
        rangeText: fmtRange(r.range1y ?? null, r.unit === 'bp' ? 1 : 3),
        asof: r.asof,
        stale: r.stale,
        staleText: r.staleText,
        monthly: r.monthly.map((m) => ({m: m.m, v: m.bp, partial: m.partial})),
        tip,
      })
    }
  }

  /*  공유 날짜 축 — **그림에 설 줄만** 모은다. 낡은 줄(krw-crs 9월)을 넣으면 축이
      2016 까지 늘어나 1Y 창이 뜻을 잃는다. */
  const dateSet = new Set<string>()
  for (const s of specs) {
    const raw = raws.get(s.id)
    if (!raw || raw.stale) continue
    for (const p of raw.pts) if (p.v != null) dateSet.add(p.t)
  }
  const dates = [...dateSet].sort()

  const rows: FiccRow[] = specs.map((s) => {
    const raw = raws.get(s.id)
    if (!raw) {
      //   **「없다」를 그대로 적는다** — 대체물을 넣지 않는다.
      return {
        ...s, last: null, d1: null, d1w: null, d1m: null, d1y: null, abs1d: null,
        abs1w: null, abs1m: null,
        changeUnit: 'bp', ytd: null, ytdAt: null, rangePct: null, rangeText: '', asof: null,
        stale: false, staleTail: null, lastText: '덤프에 없음',
        history: null, monthly: [],
        tip: '이 줄이 덤프에 없다. 화면이 값을 지어내지 않는다.', pickable: false,
      }
    }
    const byDate = new Map(raw.pts.filter((p) => p.v != null).map((p) => [p.t, p.v]))
    const history = raw.stale || byDate.size === 0
      ? null
      : dates.map((d) => byDate.get(d) ?? null)
    return {
      ...s,
      //   ★★★ **낡은 값을 오늘 수인 양 세우지 않는다** [오너 규칙 3-6]. 칸은 `-` 이고
      //     기준일이 줄 이름 뒤에 선다. 덤프는 값을 그대로 들고 있다.
      last: raw.stale ? null : raw.last,
      d1: raw.stale ? null : raw.d1,
      d1w: raw.stale ? null : raw.d1w,
      d1m: raw.stale ? null : raw.d1m,
      d1y: raw.stale ? null : raw.d1y,
      abs1d: raw.stale ? null : raw.abs1d,
      abs1w: raw.stale ? null : raw.abs1w,
      abs1m: raw.stale ? null : raw.abs1m,
      changeUnit: raw.changeUnit,
      ytd: raw.stale ? null : raw.ytd,
      ytdAt: raw.ytdAt,
      rangePct: raw.stale ? null : raw.rangePct,
      rangeText: raw.stale ? '' : raw.rangeText,
      asof: raw.asof,
      stale: raw.stale,
      /*  ★★★ 꼬리는 **월-일**이다. 이름 열의 천장이 136px(`DENSE_LABEL_CAP`)이고 그
          폭은 **줄 이름으로만** 재므로, 「기준일 2026-09-07」을 붙이면 이름이 두 줄로
          접혀 그 줄만 49px 이 됐다(실측 2026-11-23 · 네 줄 × 19px = 76px 을 잃었다).
          전체 날짜는 줄의 ⓘ 와 패널 머리가 적는다 — 사실을 안 잃는다. */
      /*  ★★★ **기준일이 값 칸에서 이름 옆으로 왔다** — 2026-11-25
          [OWNER #10 「show the CRS content date as an as-of note, not inside the value cell」].
          그 전 결정([OWNER 2026-11-20 3-6 · 11-24] 「낡은 줄은 값 자리에 기준일」)을
          **뒤집은 것**이고, 까닭은 값 칸에 날짜가 서면 **그 줄의 수를 아예 못 보기**
          때문이다 — CRS 1Y 는 3.855% 라는 실제 수가 있고 낡았을 뿐이다.
          ⇒ 수는 수 자리에, 낡음은 이름 옆 꼬리에. 변화 네 칸은 그대로 `-` 다
            (`raw.d1` 들이 이미 null — 낡은 값으로 변화를 지어내지 않는다).
          ⚠ 꼬리가 **길면 이름이 접힌다**(천장 136px · 실측 2026-11-23 에 「기준일
            2026-09-07」을 붙였다가 네 줄이 접혔다) ⇒ 접두어 없이 날짜만 적고,
            전체 까닭은 줄 ⓘ 와 묶음 머리가 든다. */
      /*  ⚠ **월-일만** 적는다 — 2026-11-26. 온 날짜(`2026-09-07`)를 붙였더니 이름 열
          천장(136px) 안에서 `CRS 3Y`·`Basis 1Y`·`Basis 3Y` 세 줄이 **두 줄로 접혔다**
          (실측 1920×1080 — 1920×911 에서는 그 줄들이 아예 안 서서 안 보였다).
          해는 **줄 ⓘ 가 든다**(「기준일 2026-09-07 — 원천이 멎었다」) — 사실을 안 잃는다. */
      staleTail: raw.stale && raw.asof ? raw.asof.slice(5) : null,
      lastText: null,
      history,
      monthly: raw.stale ? [] : raw.monthly,
      tip: raw.stale
        ? [`기준일 ${raw.asof ?? '-'} · 원천이 멎었다(docs/RUNBOOK_crs.md).`, raw.tip]
            .filter(Boolean).join(' · ')
        : raw.tip,
      //   고를 수 있는데 아무 일도 안 나는 체크칸을 두지 않는다(DenseTable 의 규율).
      pickable: history != null,
    }
  })

  const live = rows.filter((r) => !r.stale && r.asof)
  const asof = live.reduce<string | null>(
    (a, r) => (r.asof && (!a || r.asof > a) ? r.asof : a), null)
  const staleRows = rows.filter((r) => r.stale)
  /*  머리에 서는 한 줄 — **짧게**. 긴 문장은 머리에서도 접히고, 접힌 머리는 패널
      테두리를 키워 몸통 키를 줄인다. 자세한 글은 줄의 ⓘ 와 패널 ⓘ 가 적는다. */
  /*  ★★★ **경로를 여기 적으면 이 줄이 통째로 사라진다** [2026-12-01 리뷰 S1].
      `Panel` 은 `stripDevSource` 를 지나는데 그 정규식에 `[A-Za-z]+_[A-Za-z]` 가 있고
      `RUNBOOK_crs` 가 **거기 걸린다** ⇒ ` · ` 토막 하나가 통째로 걷혔다. 그래서 석 달
      묵은 `CRS 1Y`(기준일 09-07)를 머리가 **한 글자도 말하지 않고** 있었다.
      ⚠ 그 자는 고장이 아니다 — 감사 M12 「원천 식별자는 화면에 안 적고 ⓘ 뒤로」가
        시키는 일을 한 것이다. **고칠 것은 이 글이다**: 경로는 ⓘ 와 줄 말풍선이 들고
        머리는 **사람에게 하는 말**만 적는다. */
  const staleNote = staleRows.length === 0
    ? null
    : `낡은 줄 ${staleRows.length} (${staleRows[0]?.asof ?? '-'} 기준)`

  const srcs = [
    bbg ? 'fx_bbg.json' : null,
    fund ? 'fx_funding.json' : null,
  ].filter(Boolean).join(' + ')
  /*  ★★★ **머리 글자는 한글이다** [OWNER 2026-11-30 · `docs/LABEL_RULE.md` 머리].
      앞 줄에는 「머리 글자도 **영어**다 [OWNER 2026-11-23]」가 적혀 있었고 그 글은
      **D7 이고 대체됐다** — 「FICC, GLOBAL and ORDERBOOK use Korean to the same degree
      as the other tabs」. 낡은 글을 남겨 두면 다음 사람이 그 글을 믿고 되돌린다. */
  const g = fund?.guards
  const method = g
    ? `1년 자리는 ${g.rangeWindow}영업일 창에서 구한다. `
      + `${g.stalePeriods}영업일 동안 안 들어온 줄은 값을 안 그립니다.`
    : null
  return {rows, dates, source: `${srcs} · ${asof ?? '-'} 기준`, asof, staleNote, method}
}
