import { DUMP_LABELS, sectorLabel } from '@/lib/sectors'
import fs from 'node:fs'
import path from 'node:path'
import { readCreditCurve } from './credit'

/* 브리핑 점수판의 **줄** — 명세가 못박은 것만, 그 차례로.
 *
 * [OWNER 2026-11-04 명세] 「장마감 Col B scoreboard, **these rows only**: KTB 1Y, 3Y, 5Y,
 * 10Y (yield %, chg bp); credit 3Y spread over KTB for 공사채, 특은채, 은행채, 카드 AA+,
 * 캐피탈 AA-, 회사채 AAA (bp, chg bp); USDKRW; KOSPI; KOSDAQ (level, chg %).」
 *
 * ⇒ **4 + 6 + 3 = 13줄.** 「these rows only」라 더하지도 빼지도 않는다. 시험이 수와 이름을
 *   둘 다 잡는다(`briefRows.test.ts`) — 수만 잡으면 이름이 바뀌어도 초록이다.
 *
 * ★ 「특은채」 = **산금채 AAA** 다. [OWNER 2026-11-04] 「특은채가 산금채임」.
 *   ⚠ **정정 2026-11-04** — 화면 글자는 **「특은채」** 다. 오너가 뒤에 「one code-to-label
 *   map used everywhere, **including the brief scoreboard**: KDB shows 특은채」라고 못
 *   박았다(아래 `CREDIT_SIX`). 이 줄은 그 전에 적혀서 **반대로** 말하고 있었다 —
 *   글이 코드보다 낡으면 다음 사람이 **글을 믿고 되돌린다**. 덤프와 짝짓는 열쇠만
 *   「산금채 AAA」로 남는다(`DUMP_LABELS`).
 *
 * ⚠ **기준일이 줄마다 다르다.** 실측 2026-11-04: `curve_hist` 11-03 · `credit_curve` 11-02 ·
 *   `fx_bbg` 11-02 · `today_snapshot` 제 줄마다. 그래서 줄에 `asof` 를 **같이 싣는다** —
 *   화면이 묶어서 하나로 적으면 나머지는 거짓말이 된다(CLAUDE.md 「덤프는 같은 날이 아니다」).
 */

export type ScoreUnit = '%' | 'bp' | '원' | 'pt'

export type ScoreRow = {
  /** 화면에 적는 이름. 시험이 이 글자를 본다. */
  label: string
  /** 묶음 — 점수판이 줄 사이에 가는 선을 넣는 자리다. */
  group: '국고' | '크레딧' | '시장'
  /** 수준. 크레딧은 「국고 대비 bp」가 수준이다. */
  level: number | null
  levelUnit: ScoreUnit
  levelDigits: number
  /** 전일 대비. */
  delta: number | null
  deltaUnit: ScoreUnit
  deltaDigits: number
  /** 우리에게 좋은가 — 색이 이걸 따른다. 수의 부호가 아니다. */
  good: 'up' | 'down' | 'none'
  /** 이 줄의 기준일. 줄마다 다르다. */
  asof: string | null
  /** 어느 파일에서 왔나. 출처 줄이 읽는다. */
  from: string
}

const KTB_TENORS = ['1Y', '3Y', '5Y', '10Y'] as const

/** 시장 세 줄 — 명세의 차례대로. 덤프의 `daily.series` id 와 **같은 글자**다. */
const MARKET_THREE = ['usdkrw', 'kospi', 'kosdaq'] as const
/** 덤프를 못 읽어도 줄은 선다 — 그때 쓸 이름. */
const MARKET_LABEL: Record<(typeof MARKET_THREE)[number], string> = {
  usdkrw: '달러원',
  kospi: 'KOSPI',
  kosdaq: 'KOSDAQ',
}

/** 명세의 여섯 — 왼쪽이 명세의 글자, 오른쪽이 덤프·화면의 글자. */
const CREDIT_SIX: readonly { spec: string; dump: string }[] = (
  ['SPB', 'KDB', 'BD', 'CARD', 'OFB', 'CB1'] as const
).map((c) => ({
  /*  ★★★ **보여 주는 글자는 한 지도에서만 나온다** [OWNER 2026-11-04] —
      「one code-to-label map used everywhere, including the brief scoreboard:
       KDB shows 특은채, not 「산금채 AAA」」.
      앞판은 여기에 「산금채 AAA」를 손으로 적었고, 그래서 **같은 물건이 브리핑과 커브에서
      다른 이름**으로 섰다. `dump` 는 덤프와 짝짓는 열쇠라 그대로 두고, `spec`(=화면 글자)을
      지도에서 뽑는다. */
  spec: sectorLabel(c),
  dump: DUMP_LABELS[c],
}))

type GovtTenor = {
  id: string
  now: number | null
  changes?: Record<string, number | null>
  values?: (number | null)[]
}
type CurveHist = {
  today?: string
  generated?: string
  govt: { dates: string[]; tenors: GovtTenor[] }
}

function readJson<T>(name: string): T | null {
  const file = path.join(process.env.ARGUS_WEB_DIR ?? process.cwd(), 'public', 'data', `${name}.json`)
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as T
  } catch {
    /* 까닭을 지어내지 않는다. 우리가 아는 사실은 「못 읽었다」 하나다. */
    return null
  }
}

export function readCurveHist(): CurveHist | null {
  return readJson<CurveHist>('curve_hist')
}

/* ── 장중 선물 — 새 덤프 ──────────────────────────────────────────────────── */

export type IntradayPoint = { t: string; px: number; dPx: number; bp: number | null }
export type IntradayTenor = {
  id: string
  label: string
  table: string
  asof: string
  anchor: string
  anchorPx: number
  sessionClose: string
  lastT: string
  lastPx: number
  lastBp: number | null
  unit: 'bp' | '가격점'
  slope: { bpPerPoint: number; r2: number; worstResidBp: number; pairs: number } | null
  points: IntradayPoint[]
  notes: string[]
}
export type DailySeries = {
  id: string
  label: string
  ticker: string
  unit: string
  digits: number
  /** 창 안 변화를 **무엇으로** 내나 — 금리는 `bp`, 가격·환율은 `pct`. */
  mode: 'pct' | 'bp'
  /** 그 모드의 단위 글자. 화면이 짐작하지 않는다. */
  changeUnit: string
  base: number | null
  values: (number | null)[]
  last: number | null
  asof: string | null
  prev: number | null
  prevAt: string | null
  chg1d: number | null
  why: string | null
}
export type DailyBlock = {
  dates: string[]
  sessions: number
  basis: string
  series: DailySeries[]
}
export type BriefIntraday = {
  generated: string
  today: string
  asof: string | null
  anchor: string
  sessionClose: string
  tenors: IntradayTenor[]
  daily: DailyBlock | null
  sources: { id: string; file: string; rows: number | null; range: string | null; note: string }[]
  absent: { id: string; label: string; reason: string }[]
}

export const BRIEF_INTRADAY_SOURCE =
  'public/data/brief_intraday.json (scripts/dump_brief_intraday.py)'

export function readBriefIntraday(): BriefIntraday | null {
  return readJson<BriefIntraday>('brief_intraday')
}

/* ── 점수판 ──────────────────────────────────────────────────────────────── */

/**
 * 장마감 점수판의 **열세 줄**. 없는 줄은 값이 `null` 인 채로 **자리를 지킨다.**
 *
 * ⚠ 값이 없으면 줄을 빼지 않는다 — 빼면 「오늘은 그게 없었다」가 「그런 줄이 없다」로
 *   읽힌다. 명세도 「render "-" in that cell」이라 적었다.
 */
export function closeScoreboard(): ScoreRow[] {
  const ch = readCurveHist()
  const cc = readCreditCurve()

  const govtAsof = ch?.govt.dates.at(-1) ?? null
  const byTenor = new Map((ch?.govt.tenors ?? []).map((t) => [t.id, t]))

  const rows: ScoreRow[] = KTB_TENORS.map((tn) => {
    const t = byTenor.get(tn)
    return {
      label: `국고 ${tn}`,
      group: '국고',
      level: t?.now ?? null,
      levelUnit: '%',
      levelDigits: 3,
      delta: t?.changes?.d1 ?? null,
      deltaUnit: 'bp',
      deltaDigits: 1,
      //   금리가 내리면 강세라 **좋다**(`rules/frontend.md` 좋/나쁨 축).
      good: 'down',
      asof: govtAsof,
      from: 'curve_hist.json',
    }
  })

  const creditTypes = new Map((cc?.types ?? []).map((t) => [t.label, t]))
  /*  `spec`(명세 글자)은 **여기서 안 쓴다** — 뽑아만 두고 버리고 있었다(2026-11-11 린트).
      짝짓는 열쇠는 `dump` 이고, 명세 글자는 `CREDIT_SIX` 안에 남아 가드가 대사한다. */
  for (const { dump } of CREDIT_SIX) {
    const t = creditTypes.get(dump)
    const pt = t?.pts.find((p) => p.tenor === '3Y')
    rows.push({
      //   덤프 글자를 쓴다 — 오너 목록의 이름이다. 명세 글자는 `CREDIT_SIX` 가 들고 가드가 쓴다.
      label: dump,
      group: '크레딧',
      level: pt?.vsBaseBp ?? null,
      levelUnit: 'bp',
      levelDigits: 1,
      delta: pt?.vsBaseD1Bp ?? null,
      deltaUnit: 'bp',
      deltaDigits: 1,
      //   스프레드가 좁아지면 크레딧 강세라 **좋다**.
      good: 'down',
      asof: cc?.asof ?? null,
      from: `credit_curve.json · 3Y ${cc?.baseLabel ?? '국고'} 대비`,
    })
  }

  /* ★★★ 시장 세 줄은 **새 덤프의 `daily` 블록 하나**에서 온다.
     왜 `fx_bbg`·`today_snapshot` 을 안 쓰나 — 실측 2026-11-04 에 둘이 **11-02 에 멈춰
     있었고** 창고는 11-03 까지였다. 같은 날로 맞대면 값이 **정확히 0.00 차**라 원천이
     갈린 게 아니라 **날짜가 갈린** 것이었는데, 표가 11-02 를 보이고 그림이 11-03 까지
     그리면 KOSPI 가 **−3.59% 차**로 어긋나 명세의 대사 게이트가 터진다.
     ⇒ 표와 그림이 한 블록을 읽는다. 「같은 수를 두 자리에서 내지 않는다」. */
  const daily = readBriefIntraday()?.daily ?? null
  const bySid = new Map((daily?.series ?? []).map((x) => [x.id, x]))
  for (const sid of MARKET_THREE) {
    const d = bySid.get(sid)
    rows.push({
      label: d?.label ?? MARKET_LABEL[sid],
      group: '시장',
      level: d?.last ?? null,
      levelUnit: (d?.unit ?? (sid === 'usdkrw' ? '원' : 'pt')) as ScoreUnit,
      levelDigits: d?.digits ?? 2,
      delta: d?.chg1d ?? null,
      deltaUnit: (d?.changeUnit ?? '%') as ScoreUnit,
      deltaDigits: 2,
      /* ⚠ 셋 다 **좋/나쁨이 없다.** 원화가 약해지는 것이, 주가가 오르는 것이 우리 북에
         좋은지는 포지션을 알아야 말할 수 있고 화면이 그걸 지어내지 않는다. `dump_today.py`
         도 KOSPI 에 같은 까닭을 적어 뒀다 — 「주가는 우리 포지션이 아니에요」. */
      good: 'none',
      asof: d?.asof ?? null,
      from: `brief_intraday.json · ${d?.ticker ?? '창고'}`,
    })
  }

  return rows
}

/** 명세가 못박은 줄 이름 — 시험이 읽는다. 화면과 **같은 차례**다. */
export function closeScoreboardLabels(): string[] {
  return [
    ...KTB_TENORS.map((t) => `국고 ${t}`),
    ...CREDIT_SIX.map((c) => c.dump),
    ...MARKET_THREE.map((s) => MARKET_LABEL[s]),
  ]
}

/** 명세의 글자 ↔ 덤프의 글자 짝. 「특은채 = 산금채」가 여기 한 자리에만 산다. */
export function creditNameMap(): readonly { spec: string; dump: string }[] {
  return CREDIT_SIX
}

/* ── 장전 점수판 ─────────────────────────────────────────────────────────── */

/** 명세의 장전 줄 — UST 셋 · 2s10s · 나스닥 · S&P500 · 브렌트. **일곱 줄.** */
const PRE_SEVEN = [
  { sid: 'ust-2y', label: 'UST 2Y', good: 'down' as const },
  { sid: 'ust-10y', label: 'UST 10Y', good: 'down' as const },
  { sid: 'ust-30y', label: 'UST 30Y', good: 'down' as const },
  //   2s10s 는 블록에 없고 **파생**이다 — 아래에서 짓는다.
  { sid: 'nasdaq', label: '나스닥', good: 'none' as const },
  { sid: 'spx', label: 'S&P500', good: 'none' as const },
  { sid: 'brent', label: '브렌트', good: 'none' as const },
]

/**
 * 장전 점수판 — 명세: 「UST 2Y/10Y/30Y, 2s10s, Nasdaq, S&P500, **named movers**, Brent」.
 *
 * ⚠ **「named movers」는 세우지 못한다.** 그건 아침 글의 **문장에서** 나오는 이름이고
 *   (`brief_final.txt`), 구조화된 자료가 아니다. 글에서 이름을 뽑아 표로 세우면 그 표는
 *   글이 바뀔 때마다 조용히 달라진다 — 「0 과 아직 못 잼을 섞지 않는다」의 글판이다.
 *   ⇒ 줄을 **안 만든다**(빈 줄로도 두지 않는다). 보고에 적는다.
 */
export function preScoreboard(): ScoreRow[] {
  const daily = readBriefIntraday()?.daily ?? null
  const bySid = new Map((daily?.series ?? []).map((x) => [x.id, x]))

  const rows: ScoreRow[] = []
  for (const spec of PRE_SEVEN.slice(0, 3)) {
    const d = bySid.get(spec.sid)
    rows.push({
      label: spec.label,
      group: '국고', // 묶음 이름은 「금리」 뜻으로 쓴다 — 점수판이 선을 그을 자리만 본다
      level: d?.last ?? null,
      levelUnit: '%',
      levelDigits: 3,
      delta: d?.chg1d ?? null,
      deltaUnit: 'bp',
      deltaDigits: 1,
      good: spec.good,
      asof: d?.asof ?? null,
      from: `brief_intraday.json · ${d?.ticker ?? '창고'}`,
    })
  }

  //   2s10s — 두 수준의 차. **같은 블록·같은 날**이라 섞이지 않는다.
  const two = bySid.get('ust-2y')
  const ten = bySid.get('ust-10y')
  rows.push({
    label: 'UST 2s10s',
    group: '국고',
    level:
      two?.last != null && ten?.last != null
        ? Math.round((ten.last - two.last) * 100 * 10) / 10
        : null,
    levelUnit: 'bp',
    levelDigits: 1,
    delta:
      two?.chg1d != null && ten?.chg1d != null
        ? Math.round((ten.chg1d - two.chg1d) * 10) / 10
        : null,
    deltaUnit: 'bp',
    deltaDigits: 1,
    /* ⚠ 커브 기울기는 **좋/나쁨이 없다** — 스팁이 좋은지 플랫이 좋은지는 포지션이 정한다
       (`rules/frontend.md`: 「커브 기울기 → `good='none'`」). */
    good: 'none',
    asof: ten?.asof ?? null,
    from: 'brief_intraday.json · 10Y − 2Y',
  })

  for (const spec of PRE_SEVEN.slice(3)) {
    const d = bySid.get(spec.sid)
    rows.push({
      label: spec.label,
      group: '시장',
      level: d?.last ?? null,
      levelUnit: (d?.unit ?? 'pt') as ScoreUnit,
      levelDigits: d?.digits ?? 2,
      delta: d?.chg1d ?? null,
      deltaUnit: (d?.changeUnit ?? '%') as ScoreUnit,
      deltaDigits: 2,
      good: spec.good,
      asof: d?.asof ?? null,
      from: `brief_intraday.json · ${d?.ticker ?? '창고'}`,
    })
  }

  return rows
}

/** 장전 줄 이름 — 시험이 읽는다. */
export function preScoreboardLabels(): string[] {
  return [
    'UST 2Y',
    'UST 10Y',
    'UST 30Y',
    'UST 2s10s',
    '나스닥',
    'S&P500',
    '브렌트',
  ]
}
