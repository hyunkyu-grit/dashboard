import { biggestMove } from '@/components/charts/stretch'

/* 브리핑 전시물의 **게이트** — 그림을 내보내기 전에 통과해야 하는 것들.
 *
 * [OWNER 2026-11-04 명세] 「Exhibit gates (shared generator)」 네 조항:
 *   ① Freshness — `last_data_ts` 가 장 마감보다 이르면 **stale**
 *      (미국장 07:00 KST · 국채 장외 15:30 · 국채선물 15:45)
 *   ② Subtitle 과 note 는 **한 `window` 필드**에서 나온다
 *   ③ 글과 그림에 **둘 다** 나오는 값은 **0.1bp / 0.01%** 안에서 맞아야 한다.
 *      어긋나면 게이트 실패이고 **둘을 다 적는다**
 *   ④ 커브 막대의 제목은 **가장 많이 움직인 구간에서 생성**한다 — 자유 글 금지
 *   ⑤ 계열은 **마지막 공통 시각**에서 끝난다(장중 전시물은 예외)
 *
 * ★★★ 왜 게이트인가. 이 리포가 네 번 앓은 병이 「화면이 조용히 틀리는 것」이다 —
 *   오류도 안 나고 빈칸도 아니고 **그럴듯한 수**가 선다. 글에 「10년 −4bp」라 적고 그림이
 *   −2bp 를 그리면 둘 다 멀쩡해 보이는데 **하나는 거짓**이다. 눈으로는 안 잡힌다.
 *   ⇒ 게이트가 **수로** 잡고, 실패하면 **둘을 다 적어** 어느 쪽이 틀렸는지 사람이 고른다.
 *   ⚠ 실패를 **숨기지 않는다.** 게이트가 터지면 그림을 안 내보내는 것이 아니라, 안 맞는다는
 *     것을 화면에 적는다 — 「고요한 실패」가 틀린 수보다 나쁘다.
 *
 * ⚠ 텔레그램 쪽(명세의 「Telegram (where sent): drop it, one footer line」)은 **범위 밖**이다.
 *   보내는 코드는 `02_apps/imx-brief/*.py` 에 있고 이 세션은 그걸 고치지 않는다.
 *   ⇒ 여기 게이트는 **웹만** 판정한다. 텔레그램 판정이 필요해지면 그 리포에서 한다.
 */

/* ══ ① 신선도 ═══════════════════════════════════════════════════════════════ */

export type SessionId = 'us' | 'ktb' | 'ktbFutures'

export type Session = {
  label: string
  /** 마감 시각(KST). */
  close: string
  /**
   * 그 장의 **거래일**이 브리핑 날짜에서 며칠 떨어져 있나.
   *
   * ⚠ 이 수가 0 이 아닌 자리가 있어서 따로 적는다. 미국장은 **KST 20:00~07:00** 이라
   *   07:00 에 끝나는 장의 거래일은 **그 전날**이다. 0 으로 두면 미국 계열이 **늘 stale**
   *   로 찍힌다 — 실측으로 bbg UST 는 11-04 아침에 11-03 까지 들고 있다.
   */
  tradeDateOffset: number
}

export const SESSIONS: Record<SessionId, Session> = {
  us: { label: '미국장', close: '07:00', tradeDateOffset: -1 },
  ktb: { label: '국채 장외', close: '15:30', tradeDateOffset: 0 },
  ktbFutures: { label: '국채선물', close: '15:45', tradeDateOffset: 0 },
}

export type Freshness = {
  stale: boolean
  /** 마지막 자료의 날짜(·시각). */
  lastAt: string
  /** 그 장이 끝났어야 하는 날짜·시각. */
  expectedAt: string
  /**
   * 화면에 적을 글자. 「stale」이라고만 적지 않는다 — **멈춘 날짜**를 적는다
   * ([OWNER 2026-11-03] 멈춘 피드 결정과 같은 처방).
   */
  label: string | null
  /** 며칠 뒤처졌나. 0 이면 제날이다. */
  behindDays: number
}

/** `YYYY-MM-DD` 에 날수를 더한다. **달력 날수**다 — 영업일이 아니다(그건 장이 정한다). */
function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** `2026-11-03` → `2026-11-03 15:45` · `2026-11-03 15:45` → 그대로. 비교할 수 있게 만든다. */
function stamp(dateOrTs: string, fallbackTime: string): string {
  const t = dateOrTs.trim()
  if (/\d{2}:\d{2}/.test(t)) return t.replace('T', ' ').slice(0, 16)
  return `${t.slice(0, 10)} ${fallbackTime}`
}

/**
 * 전시물이 **묵었나.**
 *
 * `lastAt` 이 그 장의 마감보다 이르면 묵은 것이다. 날짜만 온 계열(일별 종가)은 그 날의
 * 마감 시각에 찍힌 것으로 본다 — 일별 자료에 15:45 를 지어 붙이는 것이 아니라, **같은
 * 눈금으로 비교하기 위해** 둘을 같은 모양으로 만드는 것이다.
 *
 * ⚠ 장중에는 **거의 늘 묵은 것으로 찍힌다.** 그게 맞다 — 15:45 전에 장마감 판을 보면
 *   그 판의 수는 **어제 것**이다. 기존 `lib/today.ts` 도 그렇게 적는다
 *   (「장마감 판은 아침에 봐도 어제 종가를 보여 주고, 그렇게 적는다」). 게이트의 일은
 *   그것을 **보이게** 하는 것이다.
 */
export function freshness(
  session: SessionId,
  /** 브리핑이 다루는 날 — `YYYY-MM-DD`. */
  briefDate: string,
  /** 그 전시물이 들고 있는 마지막 자료 — `YYYY-MM-DD` 또는 `YYYY-MM-DD HH:MM`. */
  lastDataAt: string | null | undefined,
): Freshness {
  const s = SESSIONS[session]
  const expectedDate = addDays(briefDate, s.tradeDateOffset)
  const expectedAt = `${expectedDate} ${s.close}`

  if (!lastDataAt) {
    return {
      stale: true,
      lastAt: '–',
      expectedAt,
      label: '자료 없음',
      behindDays: Number.NaN,
    }
  }

  const lastAt = stamp(lastDataAt, s.close)
  const stale = lastAt < expectedAt
  const lastDate = lastAt.slice(0, 10)
  const behindDays = Math.round(
    (Date.parse(`${expectedDate}T00:00:00Z`) - Date.parse(`${lastDate}T00:00:00Z`)) / 86_400_000,
  )
  return {
    stale,
    lastAt,
    expectedAt,
    //   건조하게, 명사로 끝낸다(`rules/frontend.md` 말투).
    label: stale ? `마지막 자료 ${lastAt}` : null,
    behindDays,
  }
}

/* ══ ② 창(window) — 부제와 주석이 **한 자리**에서 나온다 ═══════════════════════ */

export type Window = {
  /** 사람이 읽는 창 — `20영업일` · `09:00~15:45`. */
  label: string
  /** 창 안에서 값이 뜻하는 것 — `시작점 대비 bp` 처럼. */
  basis: string
}

/**
 * 부제와 주석을 **한 창에서** 짓는다.
 *
 * 왜: 앞선 화면들이 제목에 「20영업일」, 주석에 「최근 한 달」을 따로 적어 **서로 달랐다.**
 * 같은 수를 두 자리에 적으면 한 자리는 반드시 낡는다(CLAUDE.md).
 */
export function windowText(w: Window): { subtitle: string; note: string } {
  return {
    subtitle: w.label,
    note: `${w.label} · ${w.basis}`,
  }
}

/* ══ ③ 글 ↔ 그림 대사 ════════════════════════════════════════════════════════ */

/** 단위마다 다른 허용 오차 — 명세의 「0.1bp / 0.01%」. */
export const TOLERANCE = { bp: 0.1, pct: 0.01 } as const

export type MatchRow = {
  /** 무엇을 대사하나 — `국고 10Y 변화`. */
  what: string
  unit: keyof typeof TOLERANCE
  /** 글(브리핑 본문)에 적힌 수. 글에 없으면 `null` — 그러면 **대사 대상이 아니다**. */
  inText: number | null
  /** 그림이 그린 수. */
  inExhibit: number | null
}

export type MatchResult = {
  ok: boolean
  /** 어긋난 줄만. 통과하면 빈 목록이다. */
  failures: {
    what: string
    unit: string
    inText: number
    inExhibit: number
    diff: number
    tolerance: number
  }[]
  /** 실제로 대사한 줄 수. 0 이면 **통과가 아니라 「안 쟀다」** 다. */
  checked: number
}

/**
 * 글과 그림에 **둘 다** 나온 값이 맞는지 센다.
 *
 * ⚠ 한쪽만 있는 줄은 **세지 않는다** — 글에만 있는 수를 그림이 안 그리는 것은 흔하고
 *   결함이 아니다. 「둘 다 있는데 다르다」만 결함이다.
 * ⚠ `checked === 0` 은 통과가 아니다. 호출하는 쪽이 **그 수를 같이 적는다** — 「0건 통과」를
 *   「통과」로 읽으면 대사기가 꺼져 있어도 초록이 된다(이 리포가 세 번 밟았다).
 */
export function matchGate(rows: readonly MatchRow[]): MatchResult {
  const failures: MatchResult['failures'] = []
  let checked = 0
  for (const r of rows) {
    if (r.inText == null || r.inExhibit == null) continue
    if (!Number.isFinite(r.inText) || !Number.isFinite(r.inExhibit)) continue
    checked++
    const tol = TOLERANCE[r.unit]
    const diff = Math.abs(r.inText - r.inExhibit)
    /* ★★★ **부동소수점이 게이트를 거짓으로 터뜨린다.** 시험이 잡았다(2026-11-04):
         `|1.23 − 1.24|` 은 `0.01` 이 아니라 **`0.010000000000000009`** 라, 허용치 `0.01` 을
         아슬하게 넘어 **멀쩡한 값이 실패로 찍혔다.** 그러면 사람이 게이트를 안 믿게 되고,
         안 믿는 게이트는 꺼진 게이트다.
       고치는 법: **허용치 자신의 자릿수**로 둘을 정수로 올려 비교한다. 자릿수를 따로
         적지 않고 허용치에서 끌어내므로 수가 두 자리에 살지 않는다(0.1→1자리·0.01→2자리).
       ⚠ `>` 다. 딱 0.1bp 차는 **통과**다 — 명세가 「to 0.1bp」라 적었다. */
    const dec = Math.max(0, Math.round(-Math.log10(tol)))
    const scale = 10 ** dec
    if (Math.round(diff * scale) > Math.round(tol * scale)) {
      failures.push({
        what: r.what,
        unit: r.unit,
        inText: r.inText,
        inExhibit: r.inExhibit,
        diff,
        tolerance: tol,
      })
    }
  }
  return { ok: failures.length === 0, failures, checked }
}

/** 어긋난 것을 **둘 다 적는다** — 어느 쪽이 틀렸는지는 사람이 고른다. */
export function matchText(m: MatchResult): string | null {
  if (m.ok) return null
  return m.failures
    .map(
      (f) =>
        `${f.what}: 글 ${f.inText}${f.unit} ↔ 그림 ${f.inExhibit}${f.unit} ` +
        `(차 ${f.diff.toFixed(3)}, 허용 ${f.tolerance})`,
    )
    .join(' · ')
}

/* ══ ④ 커브 막대 제목 — 생성한다, 적지 않는다 ═════════════════════════════════ */

/**
 * 「가장 많이 움직인 구간」으로 제목을 **짓는다.**
 *
 * [OWNER 2026-11-04 명세] 「Curve-bar titles are generated from the largest-moving bucket;
 * **never free text**」.
 *
 * 왜: 손으로 적은 제목은 **자료가 바뀌어도 안 바뀐다.** 「10년 주도」라 적어 둔 다음 날
 * 3년이 가장 많이 움직여도 제목은 그대로다 — 그러면 제목이 거짓말을 한다.
 *
 * ⚠ 전부 `null` 이면 **제목을 안 짓는다**(`null`). 「0bp 주도」로 적지 않는다.
 */
export function curveBarTitle(
  base: string,
  rows: readonly { label: string; value: number | null | undefined }[],
): string | null {
  const top = biggestMove(rows)
  if (!top) return null
  const dir = top.value < 0 ? '하락' : top.value > 0 ? '상승' : '보합'
  const mag = Math.abs(top.value).toFixed(1)
  return `${base} — ${top.label} ${dir} 주도 ${mag}bp`
}

/* ══ ⑤ 마지막 공통 시각 ══════════════════════════════════════════════════════ */

/**
 * 계열 여럿이 **같은 시각에서 끝나게** 자른다.
 *
 * [OWNER 2026-11-04 명세] 「Series end on the last common timestamp, **except intraday
 * exhibits**」.
 *
 * 왜: 한 계열만 하루 더 길면 그림의 오른쪽 끝에서 **한 계열만 움직인 것처럼** 보인다.
 * 실제로는 다른 계열이 아직 안 온 것이다 — 「0 과 아직 못 잼을 섞지 않는다」의 그림판.
 *
 * ⚠ 장중 전시물은 **예외**다(명세). 장중은 계열마다 마지막 틱 시각이 몇 분 다를 수 있고,
 *   거기서 잘라 내면 멀쩡한 자료를 버린다. 장중은 자리순 격자가 같다는 것만 보면 된다.
 */
export function lastCommonAt(
  series: readonly { at: readonly string[] }[],
): string | null {
  if (series.length === 0) return null
  const sets = series.map((s) => new Set(s.at))
  const first = series[0]
  if (!first) return null
  let best: string | null = null
  for (const t of first.at) {
    if (!sets.every((s) => s.has(t))) continue
    if (best === null || t > best) best = t
  }
  return best
}

/** 마지막 공통 시각까지 자른다. 그 시각이 없으면 **빈 계열** — 지어내지 않는다. */
export function clipToCommon<T>(
  at: readonly string[],
  values: readonly T[],
  until: string | null,
): { at: string[]; values: T[] } {
  if (until === null) return { at: [], values: [] }
  const keep: number[] = []
  for (let i = 0; i < at.length; i++) {
    const a = at[i]
    if (a !== undefined && a <= until) keep.push(i)
  }
  return {
    at: keep.map((i) => at[i] as string),
    values: keep.map((i) => values[i] as T),
  }
}
