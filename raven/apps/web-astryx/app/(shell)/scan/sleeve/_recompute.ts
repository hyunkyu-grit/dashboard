/* 지난 60거래일을 **지금 규칙으로 다시 셈한다** — 순수 자 하나.
 *
 * [OWNER 2026-12-02 5.1] 「실행 기록 backfill: recompute the last 60 trading days of
 *   close-based evaluations with the live rules (20/60/200 trend, Macroeconomics Signal,
 *   50/50 blend from 1.2) as type "재계산" with the recompute timestamp, one row per date
 *   plus a FLIP row on each state change. Live runs keep RUN/FLIP/WARN/DATA and append
 *   after; never mix types; 재계산 tooltip says recomputed, not observed live.
 *   **Missing input = DATA row, no guessing.**」
 * [OWNER 2026-12-02 5.2] 「Signal history strip … Same data as 5.1.」
 *
 * ── ★★★ 「다시 셈한다」와 「그날 봤다」는 **다른 사실이다** ────────────────────
 * `scan_ta_runs.json` 의 줄들은 **작업이 그때 돌면서 안 사실**이다(`dump_scan_ta.py::
 * log_run` · RUN·WARN·DATA). 이 파일이 내는 줄은 **오늘 종가 배열로 과거를 되셈한 것**이고,
 * 그 둘을 한 꼴로 적으면 기록이 거짓이 된다. 그래서:
 *   · 꼬리표가 **`재계산`** 이고 live 의 넷(RUN·FLIP·WARN·DATA)과 섞이지 않는다.
 *   · 시각 칸에 **날짜만** 선다(`2026-12-01`) — 시·분을 적으면 「그 시각에 돌았다」로
 *     읽힌다. live 줄은 시·분이 있으므로 두 꼴이 눈으로 갈린다.
 *   · 되셈한 시각은 **말풍선**이 적는다(`tip`). 그 시각은 종가 덤프의 `generated` 다 —
 *     지어낸 수가 아니고, 다시 그려도 **안 움직인다**(매 렌더 `Date.now()` 를 쓰면
 *     기준선과 스크린샷이 매번 어긋난다).
 *
 * ── ⚠ **창이 덜 찬 구간을 0 으로 메우지 않는다** ──────────────────────────────
 * 실측 2026-12-02: 종가 창이 **250봉**이고 SMA_200 은 200봉이 차야 선다 ⇒ 마지막 60일 중
 * **앞쪽 9일은 「장기 200일」이 비어 있다**(60거래일을 다 채우려면 259봉이 필요하다).
 * 그 9일은 **DATA 줄**로 적고 띠에서도 빈 칸이다 — 「매도」로 적으면 없는 판정을 지어낸다.
 *
 * ── 규칙은 **다시 안 적었다** ────────────────────────────────────────────────
 * 20/60/200 판정은 `apps/web/lib/trendsig.ts::trendHistory`(= `momentumView` 와 같은
 * `sigOf`·`strengthOf`)가 내고, 50/50 혼합은 **엔진**이 낸다(`signals.history` · 1.2).
 * 이 파일은 **둘을 날짜로 잇고 줄로 적을 뿐**이다.
 *
 * ⚠ **상품을 섞지 않는다.** 20/60/200 과 `합성` 은 **국채선물**(3선·10선)이고 50/50 혼합은
 *   **IRS par**(3Y·10Y)다. 테너가 같아도 다른 물건이다 — 줄과 말풍선이 그것을 적는다
 *   (`_Monitor.tsx` 가 「Combined 50/50 을 선물 표에 안 섞는다」라 적어 둔 그 까닭).
 */

/* ⚠⚠ **값 import 는 `@/lib/format` 하나다 — 늘리지 마라.**
 *   이 파일을 `'use client'` 인 둘(`_Strip.tsx`·`_Log.tsx`)이 **값으로** 들여온다
 *   (`BACKFILL_DAYS`·`ROW_WORD`). 그래서 여기에 값 import 를 더하면 그 모듈이 **브라우저
 *   묶음에 들어간다.** `@/lib/trendsig` 는 `stdev` 때문에 `@/lib/risk` 를 들고 그 파일에
 *   **`node:fs` 가 있다** ⇒ 터보팩이 죽는데 오류문에 `fs` 가 한 번도 안 나온다
 *   (`TurbopackInternalError: Failed to write app endpoint` + 500 · 이 리포가 **세 번**
 *   밟았고 `calc-import-allowance.json` 의 `_입구에_넣는_기준` 이 그 함정을 적어 뒀다).
 * ⇒ 기간 목록(20·60·200)은 **서버가 건네준다**(`windows` 인자) — 이 파일이 `MOM_WINDOWS` 를
 *   값으로 부르지 않는다. `import type` 은 빌드에서 사라지므로 안전하다. */
import type {TrendDay} from '@/lib/trendsig'
import {MISSING, level, signed} from '@/lib/format'
import type {SleeveBlendDay} from '@/lib/data'
import type {RunEvent} from './_events'

/** 되셈하는 창 — **60거래일** [OWNER 2026-12-02 5.1]. 달력일이 아니다. */
export const BACKFILL_DAYS = 60

/** 기간 이름 — 말풍선과 띠의 줄 이름이 **같은 지도**를 본다. */
export const WIN_WORD: Record<number, string> = {20: '단기 20일', 60: '중기 60일', 200: '장기 200일'}

/** 띠의 줄 이름 — 머리글은 짧게 [OWNER 2026-12-02 5.2] 「four rows (20일, 60일, 200일, 합성)」. */
export const ROW_WORD: readonly string[] = ['20일', '60일', '200일', '합성']

/** 되셈한 하루 — **한 계약**의 것. */
export type ReDay = {
  date: string
  close: number | null
  /** 기간마다 그날의 신호. 차례는 `MOM_WINDOWS`(20 · 60 · 200). */
  states: ('매수' | '매도' | null)[]
  /** `(매수 − 매도) / 3`. 셈은 `trendsig` 가 한다. */
  strength: number | null
  /** 어제와 **달라진** 기간들. 띠의 구분선과 FLIP 줄이 같이 쓴다. */
  flips: {n: number; from: string; to: string}[]
}

export type ReContract = {
  id: string
  /** 「3선」·「10선」 — `LABEL_RULE` 이 허락한 짧은 이름. */
  short: string
  /** 짝지은 IRS 테너 — **같은 물건이 아니다**(말풍선이 그렇게 적는다). */
  tenor: string
  days: ReDay[]
}

export type Recompute = {
  contracts: ReContract[]
  /** 실행 기록에 붙일 **재계산·FLIP·DATA** 줄. live 줄과 섞지 않는다. */
  events: RunEvent[]
  /** 되셈한 거래일 수(창보다 짧을 수 있다). */
  days: number
  /** 되셈한 시각 — 종가 덤프의 `generated`. */
  at: string
  /** 기간 목록(20 · 60 · 200) — **서버가 `MOM_WINDOWS` 에서 건넨 것**을 그대로 들고 간다. */
  windows: readonly number[]
}

/** 계약 → 짝지은 IRS 테너. 테너가 같을 뿐 **상품이 다르다**. */
const TENOR: Record<string, string> = {ktb3: '3Y', ktb10: '10Y'}

/** 혼합 한 날을 **낱말 + 수**로. 금리 공간이라 음수가 리시브다(`_blend.ts` 머리말). */
function blendWord(v: number | null | undefined): string {
  if (v == null) return MISSING
  return `${v < 0 ? '리시브' : v > 0 ? '페이' : '중립'} ${signed(v, 3)}`
}

export type ReInst = {
  id: string
  short: string
  /** 종가 창의 날짜 — `closes` 와 **같은 길이**여야 한다. */
  dates: readonly string[]
  closes: readonly (number | null)[]
  /** `lib/trendsig.ts::trendHistory` 가 낸 것. 화면이 규칙을 다시 적지 않는다. */
  trend: readonly TrendDay[]
}

/**
 * 되셈 한 바퀴 — 계약별 띠(5.2)와 실행 기록 줄(5.1)을 **한 자리에서** 낸다.
 *
 * ⚠ `history`(엔진의 혼합 이력)가 없으면 **날마다** DATA 를 적지 않는다 — 그것은
 *   **원천 하나가 없는 사실**이라 줄 하나다. 날짜별 DATA 는 **날짜별로 빈 칸**에만 쓴다
 *   (60줄이 같은 말을 하면 기록이 그 말로 가득 차 나머지가 안 보인다 · `log_run` 머리말의
 *   「직전 실행에서 그대로인 DATA 는 다시 안 적는다」와 같은 판단이다).
 */
export function recompute(
  insts: readonly ReInst[],
  history: readonly SleeveBlendDay[] | null | undefined,
  at: string,
  windows: readonly number[],
): Recompute {
  const hist = new Map((history ?? []).map((h) => [h.date, h]))
  const contracts: ReContract[] = insts.map((i) => {
    const n = i.closes.length
    const from = Math.max(0, n - BACKFILL_DAYS)
    const days: ReDay[] = []
    for (let k = from; k < n; k++) {
      const now = i.trend[k]?.states ?? []
      const was = k > 0 ? (i.trend[k - 1]?.states ?? []) : []
      const flips = windows.flatMap((w, j) => {
        const a = was[j] ?? null
        const b = now[j] ?? null
        //   ⚠ 「없다 → 있다」는 **뒤집힘이 아니다**(창이 그날 찬 것이다).
        return a != null && b != null && a !== b ? [{n: w, from: a, to: b}] : []
      })
      days.push({
        date: i.dates[k] ?? '',
        close: i.closes[k] ?? null,
        states: [...now],
        strength: i.trend[k]?.strength ?? null,
        flips,
      })
    }
    return {id: i.id, short: i.short, tenor: TENOR[i.id] ?? MISSING, days}
  })

  //   ── 실행 기록 줄 — **날짜마다 한 줄** + 바뀐 기간마다 FLIP + 빈 칸마다 DATA ──
  const dates = contracts[0]?.days.map((d) => d.date) ?? []
  const events: RunEvent[] = []
  if (!history || history.length === 0) {
    /*  원천 하나가 없는 **사실**이다 — 날짜별로 60번 적지 않는다. */
    events.push({
      ts: dates[dates.length - 1] ?? at.slice(0, 10),
      tag: 'DATA',
      msg: '엔진의 50/50 혼합 이력(signals.history)이 덤프에 없다. 되셈한 줄에 혼합을 안 적는다',
      tip: '덤프가 그 칸을 들고 오기 전 판이다(python scripts/dump_momentum_sleeve.py --write · :8200 필요). 0 으로 메우지 않는다.',
    })
  }
  for (const date of dates) {
    const h = hist.get(date)
    const parts: string[] = []
    for (const c of contracts) {
      const d = c.days.find((x) => x.date === date)
      if (!d) continue
      const buys = d.states.filter((s) => s === '매수').length
      const live = d.states.filter((s) => s != null).length
      parts.push(`${c.short} 매수 ${buys}/${live} · 점수 ${signed(d.strength, 3)}`)
    }
    if (h) {
      parts.push(`거시 ${blendWord(h.macroRate)}`)
      for (const c of contracts) {
        parts.push(`IRS ${c.tenor} 50/50 ${blendWord(h.blendRate[c.tenor])}`)
      }
    }
    events.push({
      ts: date,
      tag: '재계산',
      msg: parts.join(' · '),
      tip: `${date} 종가를 지금 규칙으로 다시 셈한 것이다. 그날 작업이 돌아서 본 것이 아니다. 되셈한 시각 ${at}. 추세는 종가 대 SMA 20 / 60 / 200(국채선물), 50/50 은 엔진이 낸 IRS par 의 수다.`,
    })
    for (const c of contracts) {
      const d = c.days.find((x) => x.date === date)
      for (const f of d?.flips ?? []) {
        events.push({
          ts: date,
          tag: 'FLIP',
          msg: `${c.short} ${WIN_WORD[f.n] ?? `${f.n}일`} ${f.from} → ${f.to}`,
          tip: `${date} 종가에서 ${c.short} 의 ${WIN_WORD[f.n] ?? `${f.n}일`} 신호가 뒤집혔다(되셈). 규칙은 '종가 > SMA ${f.n}일 이면 매수'이고 그날 종가는 ${
            d?.close == null ? MISSING : level(d.close, 2)
          } 다.`,
        })
      }
      //   ★ 빈 칸은 **그 날짜의 사실**이라 날짜별로 적는다(창이 덜 찼다).
      const gaps = windows.filter((_n, j) => (d?.states[j] ?? null) == null)
      if (d && gaps.length > 0) {
        events.push({
          ts: date,
          tag: 'DATA',
          msg: `${c.short} ${gaps.map((n) => WIN_WORD[n] ?? `${n}일`).join(' · ')} 를 구하지 못했다. 종가 창이 그날까지 덜 찼다`,
          tip: `창이 ${insts[0]?.closes.length ?? 0}봉이라 긴 기간은 앞쪽 날짜에서 표시되지 못한다. 0 이나 '매도'로 메우지 않는다. '아직 구하지 못한다'와 '매도'는 다른 사실이다.`,
        })
      }
    }
  }
  return {contracts, events, days: dates.length, at, windows}
}
