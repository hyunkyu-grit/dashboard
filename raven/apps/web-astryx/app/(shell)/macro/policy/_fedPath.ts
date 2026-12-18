/* **FOMC 회의별 사슬** — FF1~FF12 월평균에서 회의마다의 「회의후 금리」를 푼다.
 *
 * ★★★ **셈을 새로 짓지 않았다.** 식은 덤프가 이미 글자로 들고 있는 것
 * (`macro_bbg.fed.method`)이고 이 모듈은 그것을 **회의 여럿에 이어 붙였을 뿐**이다.
 *   30일 FF 선물은 그 달 일별 EFFR 의 **달력일 평균**에 결제된다. 회의가 D일이고 그 달이
 *   N일이면 `평균 = (D·회의전 + (N−D)·회의후) / N` 이므로
 *        **회의후 = (N·평균 − D·회의전) / (N − D)**
 *   새 금리는 결정 **다음 날**부터 듣는다(그래서 분자의 가중이 D 와 N−D 다).
 *   계단 확률은 `k = 변화폭 / 0.25` 에서 `floor(k)` 에 `1−소수부`, 그 다음 계단에 `소수부`.
 *
 * ★★★ **대조로 증명한다** — 덤프는 **회의 하나**(가장 가까운 것)를 제 손으로 푼다.
 *   이 모듈이 그 회의에서 덤프와 **같은 수**를 내지 않으면 `fedPathSelfCheck()` 가
 *   그 사실을 돌려주고 화면이 표 대신 그 말을 세운다. 실측 2026-11-26: 회의후
 *   4.14773 ↔ 4.14773(차 −0.0003bp) · 26.8bp · 25bp 92.9% / 50bp 7.1% — **같다**.
 *
 * ⚠ **왜 화면 쪽에 있나.** 사슬을 덤프로 옮기는 것이 옳고 그 일은 `docs/SHARED_QUEUE.md`
 *   에 올려 뒀다. 이 레인은 `apps/web-astryx` 밖을 안 건드린다는 전제라 여기 둔다 —
 *   대신 **덤프와 대조하는 자**를 같이 둬서 두 벌이 갈리면 화면이 먼저 안다.
 */

/** FOMC **결정일**. [OWNER 2026-11-26 · 연준 2026-11-12 보도자료의 2027년 수정 일정]
 *
 * ⚠ **2027-10-26/27 회의는 여기 없다** — 그 회의에는 **정책 결정이 없다**(오너 지시).
 *   날짜를 넣으면 사슬이 그 달에 계단을 하나 지어낸다.
 * ⚠ **2027년 12월 회의는 없다.** 그 다음은 2028-01-26 이고 FF 스트립 밖이라 안 적는다.
 * ⚠ 이 목록이 `store_clean/fed_calendar.parquet` 보다 **앞선다** — 그 창고는 아직
 *   2026-12-09 에서 끝난다(덤프의 `absent.fomc-2027`). 창고가 따라오면 이 상수를 지우고
 *   `fed.path` 를 그대로 쓰면 된다.
 */
export const FOMC_DECISIONS: readonly string[] = [
  '2026-12-09',
  '2027-01-27',
  '2027-03-17',
  '2027-04-28',
  '2027-06-09',
  '2027-07-28',
  '2027-09-15',
  '2027-11-17',
]

/** 남은 날이 그 달의 이 비율보다 적으면 **다음 달 계약을 그대로** 회의후로 쓴다.
 *  덤프 `fed.method` 의 그 조항이고 수도 거기 글자와 같다(「25%」). */
const TAIL_MIN = 0.25

export type StripLeg = {month: string; implied: number | null; d1w: number | null}

export type MeetingRow = {
  meeting: string
  /** 그 달 계약이 FF1~FF12 안에 있나. 밖이면 수를 **하나도** 적지 않는다. */
  inStrip: boolean
  /** 회의전 금리 — 앞 회의의 회의후(첫 회의는 EFFR). */
  pre: number | null
  /** 회의후 금리(내재). */
  post: number | null
  /** 이 회의에서 가격에 든 변화(bp). */
  bp: number | null
  /** EFFR 대비 누적(bp). */
  cumBp: number | null
  /** 1주 전 스트립으로 같은 사슬을 풀어 뺀 값(bp). */
  d1wBp: number | null
  /** 계단 둘과 확률 — `[[계단bp, %], [계단bp, %]]`. */
  steps: [number, number][] | null
  /** 어떻게 풀었나 — 말풍선이 이 글자를 적는다. */
  how: string
}

export type NoMeetingCheck = {
  month: string
  /** 그 달 계약의 암묵 평균(%). */
  contract: number
  /** 사슬이 말하는 그 달의 수준(%). */
  chained: number
  /** 계약 − 사슬, bp. */
  residBp: number
  /** 이 달이 사슬의 **입력**인가(월말 회의의 다음 달) — 그러면 잔차는 늘 0 이고 검산이 아니다. */
  isInput: boolean
}

const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()
const nextMonth = (m: string) => {
  const y = Number(m.slice(0, 4))
  const mm = Number(m.slice(5, 7))
  return mm === 12 ? `${y + 1}-01` : `${y}-${String(mm + 1).padStart(2, '0')}`
}

/** 사슬의 **첫 회의전 금리**(닻) — 덤프(`dump_macro_bbg.py::solve`)와 **같은 규칙**이다.
 *
 * ★★★ [OWNER 2026-11-26 U4] 「seed from the first strip leg's implied rate, the same anchor
 *   the dump uses (this matches the CME FedWatch convention when the current month has no
 *   meeting)」. 괄호가 **까닭**이고 조건은 덤프가 들고 있다:
 *     기본은 **EFFR**. 다만 **앞달(FF1 의 달)에 남은 회의가 없으면** 그 달 계약의
 *     암묵 평균을 닻으로 쓴다 — 그 달은 회의가 없어 평균이 **곧 그 달의 금리**다.
 * ⚠ 무조건 앞달 계약으로 바꾸면 **앞달에 회의가 있는 달**에서 덤프와 또 갈린다. 그 달
 *   평균은 회의 전·후가 섞인 수라 「회의전 금리」가 아니다 ⇒ 조건을 같이 옮긴다.
 * ⚠ 1주 전 사슬도 **같은 자**를 쓴다 — `level` 이 1주 전 수준을 주므로 닻도 1주 전
 *   앞달 계약이 된다(계약 하나의 주간 변화를 그대로 쓰면 가중이 빠져 틀린다).
 * 실측 2026-11-25: 덤프 `anchor = "FF 2026-11 계약 3.8775%"` ↔ EFFR 3.88 — 0.25bp 차이고
 *   회의후로 0.35bp 번져 자가 빨갰다(허용 0.05bp).
 */
function anchorOf(
  meetings: readonly string[],
  effr: number,
  front: string | null,
  level: (m: string) => number | null,
): number {
  if (!front) return effr
  if (meetings.some((d) => d.slice(0, 7) === front)) return effr
  const c0 = level(front)
  return c0 == null ? effr : c0
}

/** 한 벌의 월평균으로 사슬을 푼다. `level(month)` 가 없으면 `null` 을 준다. */
function solve(
  meetings: readonly string[],
  effr: number,
  level: (m: string) => number | null,
  front: string | null,
): {rows: {meeting: string; pre: number | null; post: number | null; how: string}[]} {
  const rows: {meeting: string; pre: number | null; post: number | null; how: string}[] = []
  let pre: number | null = anchorOf(meetings, effr, front, level)
  for (const iso of meetings) {
    const m = iso.slice(0, 7)
    const avg = level(m)
    if (avg == null || pre == null) {
      rows.push({meeting: iso, pre, post: null, how: 'FF1~FF12 밖 · 그 달 계약이 없다'})
      /*  ★★★ **사슬을 여기서 끊는다** [OWNER 2026-12-08 밤 · 같은 원칙: 없는 값은 빈칸이고
          **지어내지 않는다**]. 앞 판은 `pre` 를 그대로 들고 다음 회의로 갔고, 그러면 그
          회의의 「회의전」이 **한 칸 건너뛴 묵은 수**가 된다 — 실측(2027-04 를 비워 심어서):
          2027-06-09 의 bp 가 9.29 → **18.83** · 누적이 76.79 → **79.65** 로 섰다. 둘 다
          **지어낸 수**다. 빈 달 뒤의 회의는 회의전을 **모르는 것이 사실**이다. */
      pre = null
      continue
    }
    const y = Number(iso.slice(0, 4))
    const mo = Number(iso.slice(5, 7))
    const day = Number(iso.slice(8, 10))
    const n = daysIn(y, mo)
    const tail = n - day
    const nm = nextMonth(m)
    const nmHasMeeting = meetings.some((x) => x.slice(0, 7) === nm)
    const nmAvg = level(nm)
    let post: number
    let how: string
    if (tail / n < TAIL_MIN && !nmHasMeeting && nmAvg != null) {
      /*  ★ 월말 회의 — 남은 날이 적어 분모가 작고 잡음이 커진다. 덤프의 조항 그대로
          **다음 달 계약을 그대로** 회의후로 쓴다. ⚠ 그러면 그 다음 달은 사슬의
          «입력»이 되므로 잔차 검산에서 빠진다(`noMeetingChecks` 가 그렇게 표시한다). */
      post = nmAvg
      how = `${nm} 계약을 그대로 · 남은 날 ${tail}/${n} < 25% 이고 다음 달에 회의가 없다`
    } else {
      post = (n * avg - day * pre) / tail
      how = `${m} 계약 가중 ${tail}/${n}`
    }
    rows.push({meeting: iso, pre, post, how})
    pre = post
  }
  return {rows}
}

/** 변화폭(bp) → 계단 둘과 확률. `k = bp/25` 의 바닥과 그 다음 계단. */
export function stepProbs(bp: number): [number, number][] {
  const k = bp / 25
  const lo = Math.floor(k)
  const frac = k - lo
  return [
    [lo * 25, (1 - frac) * 100],
    [(lo + 1) * 25, frac * 100],
  ]
}

/** 회의별 줄. `strip` 은 덤프의 `fed.strip`, `effr` 는 `fed.effr`. */
export function fedMeetingRows(
  strip: readonly StripLeg[],
  effr: number | null,
  meetings: readonly string[] = FOMC_DECISIONS,
): MeetingRow[] {
  if (effr == null) return []
  const byMonth = new Map(strip.map((s) => [s.month, s]))
  const now = (m: string) => byMonth.get(m)?.implied ?? null
  /*  1주 전 사슬 — **같은 식을 1주 전 수준으로 한 번 더** 푼다. 계약 하나의 주간 변화를
      그대로 쓰면 가중(N/(N−D))이 빠져 틀린다. 덤프는 하루치(`afterD1Bp`)만 주므로
      주간은 여기서 낸다 — 이 사실이 말풍선에 적힌다. */
  const wk = (m: string) => {
    const s = byMonth.get(m)
    if (!s || s.implied == null) return null
    /*  ⚠ **`d1w` 가 없으면 「0bp」가 아니라 「못 잰다」다.** 덤프가 그 달을 1주 전 스트립
        **밖**에서 못 찾으면 `null` 을 싣고 `outOfStrip.d1w` 로 까닭까지 적는다
        (`dump_macro_bbg.py` — 「0 도 아니고 다른 달로 대신하지도 않는다」). 여기서 0 으로
        읽으면 그 달의 1주 전 수준이 **지어내지고**, 사슬이 `pre = post` 로 이어지므로
        그 뒤 모든 회의의 1W 열이 그 지어낸 수에서 파생된다. 실측 2026-12-07: 2027-11 이
        그 달이고(FF12 · 1주 전 앞달이 달라 밖) 마지막 회의의 1W 가 **−5.88bp** 로 섰다. */
    if (s.d1w == null) return null
    return s.implied - s.d1w / 100
  }
  //   앞달 = 스트립의 첫 다리(FF1). 닻의 조건이 그 달에 걸린다(`anchorOf`).
  const front = strip[0]?.month ?? null
  const anchor = anchorOf(meetings, effr, front, now)
  const a = solve(meetings, effr, now, front).rows
  const b = solve(meetings, effr, wk, front).rows
  return a.map((r, i) => {
    const w = b[i]
    if (r.post == null || r.pre == null) {
      return {meeting: r.meeting, inStrip: false, pre: null, post: null, bp: null,
              cumBp: null, d1wBp: null, steps: null, how: r.how}
    }
    const bp = (r.post - r.pre) * 100
    return {
      meeting: r.meeting,
      inStrip: true,
      pre: r.pre,
      post: r.post,
      bp,
      //   ★ 누적은 **닻 대비**다 — 첫 회의전 금리가 EFFR 이 아닐 수 있으므로(U4)
      //     `effr` 를 그대로 쓰면 첫 줄의 bp 와 누적이 어긋난다.
      cumBp: (r.post - anchor) * 100,
      d1wBp: w?.post == null ? null : (r.post - w.post) * 100,
      steps: stepProbs(bp),
      how: r.how,
    }
  })
}

/** 회의가 **없는** 달 — 사슬 수준과 그 달 계약의 잔차. 사슬이 맞는지 보는 자다. */
export function noMeetingChecks(
  strip: readonly StripLeg[],
  effr: number | null,
  meetings: readonly string[] = FOMC_DECISIONS,
): NoMeetingCheck[] {
  if (effr == null) return []
  const rows = fedMeetingRows(strip, effr, meetings)
  const postOf = new Map(rows.filter((r) => r.post != null).map((r) => [r.meeting.slice(0, 7), r.post as number]))
  const inputMonths = new Set(
    rows.filter((r) => r.how.includes('계약을 그대로')).map((r) => nextMonth(r.meeting.slice(0, 7))),
  )
  const out: NoMeetingCheck[] = []
  //   ★ 검산의 출발도 **닻**이다 [U4] — 앞달의 잔차가 `effr` 기준이면 닻과의 차
  //     (실측 0.25bp)만큼 엉뚱하게 뜬다. 사슬과 같은 자에서 출발해야 0 이 0 이다.
  let level = anchorOf(
    meetings,
    effr,
    strip[0]?.month ?? null,
    (m) => strip.find((x) => x.month === m)?.implied ?? null,
  )
  for (const s of strip) {
    if (s.implied == null) continue
    const p = postOf.get(s.month)
    if (p != null) {
      level = p
      continue // 회의가 있는 달은 평균이 섞여 있어 잔차에 뜻이 없다
    }
    out.push({month: s.month, contract: s.implied, chained: level,
              residBp: (s.implied - level) * 100, isInput: inputMonths.has(s.month)})
  }
  return out
}

/** **덤프와 대조** — 덤프가 제 손으로 푼 한 회의에서 같은 수가 나오나. */
export function fedPathSelfCheck(
  strip: readonly StripLeg[],
  effr: number | null,
  dumpNext: {meeting: string; after: number; deltaBp: number} | null,
): {ok: boolean; why: string} {
  if (!dumpNext) return {ok: true, why: '덤프가 회의를 하나도 안 풀었다. 댈 것이 없다'}
  const mine = fedMeetingRows(strip, effr).find((r) => r.meeting === dumpNext.meeting)
  if (!mine || mine.post == null) {
    return {ok: false, why: `덤프가 푼 ${dumpNext.meeting} 를 이 사슬이 못 푼다`}
  }
  const gap = Math.abs(mine.post - dumpNext.after) * 100
  return gap <= 0.05
    ? {ok: true, why: `${dumpNext.meeting} 회의후 ${mine.post.toFixed(5)} · 덤프와 ${gap.toFixed(3)}bp 안`}
    : {ok: false, why: `${dumpNext.meeting} 회의후가 덤프와 ${gap.toFixed(2)}bp 어긋난다 (${mine.post.toFixed(5)} ↔ ${dumpNext.after.toFixed(5)})`}
}

/** 1주 변화의 **출처** — 덤프에 「1주 전 회의후」가 없어 여기서 낸다.
 *  말풍선(칸)과 패널 ⓘ(머리)가 **같은 글자**를 쓴다 — 한 수를 두 자리에 적지 않는다. */
export const D1W_SOURCE =
  '1주 변화는 덤프에 없다. 같은 사슬을 1주 전 스트립(계약마다 d1w 를 뺀 수준)으로 한 번 더 풀어 ' +
  '회의후끼리 뺀 값이다. 계약 하나의 주간 변화를 그대로 쓰면 달력 가중이 빠져 틀린다.'
