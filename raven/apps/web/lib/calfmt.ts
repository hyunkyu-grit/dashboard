/* 캘린더의 **순수한 자들** — 막대 자 · 빈칸 글자 · 색 방향 · 격자 줄 · 띠의 표준오차.
 *
 * ★★★ **이 모듈은 `node:fs` 를 안 탄다 — 그것이 존재 이유다.**
 *   `lib/calendar.ts` 와 `lib/calreact.ts` 는 둘 다 자료를 **읽는다**(`readText` ·
 *   `./risk` → `node:fs`). 그래서 클라이언트 조각이 거기서 **값**을 하나라도 들여오면
 *   Turbopack 이 「chunking context does not support external modules」로 터진다(실측
 *   2026-11-20 · `cal/_data.ts` 에서 같은 사고). 형(`import type`)은 지워지므로 괜찮고
 *   **값만 문제**다.
 *   ⇒ 화면과 셈이 **같은 자**를 쓰게 하려면 그 자가 읽지 않는 자리에 있어야 한다.
 *     여기 있는 것은 전부 순수 함수와 상수다 — 들이는 것은 형뿐이다.
 * ★ `lib/calendar.ts` 와 `lib/calreact.ts` 가 **이 모듈을 재수출한다** — 옛 이름이
 *   그대로 살아 있어서 `cal/_data.ts` 의 입구 하나(ratchet 1)가 안 늘어난다.
 */

import type { EconDay, ExtraKind } from './calendar'
import type { ReactFit } from './calreact'
/* ══ 막대 자 · 빈칸 글자 · 색 방향 ═════════════════════════════════════════
 *
 * [OWNER 2026-11-23] 「Bars scale to the column (or table) maximum, never to their own
 * value … Missing = "n/a", one per cell … Never shades of one hue for categories.」
 *
 * ★★★ **막대가 제 값을 자로 쓰면 길이가 늘 100%** 다(실측 2026-11-23: 다음 입찰 카드
 *   셋의 23,000·7,000·18,000 이 같은 길이였다). 자는 **열이나 표의 최댓값** 하나다 —
 *   그래서 값이 아니라 **자를 받는** 함수로 둔다.
 */

/** 열의 자 — 보이는 값들의 **절댓값 최대**. 전부 비면 `null`(막대를 안 그린다). */
export function barScale(values: readonly (number | null | undefined)[]): number | null {
  let m = 0
  for (const v of values) if (v != null && Number.isFinite(v)) m = Math.max(m, Math.abs(v))
  return m > 0 ? m : null
}

/** 막대 길이(%) — 자를 넘으면 **끝에서 멈춘다**(늘리면 옆 칸을 먹는다). */
export function barPct(value: number | null | undefined, scale: number | null): number | null {
  if (value == null || !Number.isFinite(value) || scale == null || scale <= 0) return null
  return Math.min(Math.abs(value) / scale, 1) * 100
}

/** 못 잰 칸의 글자. **한 칸에 하나**이고 `-` 가 아니다(그 글자는 구분자로 쓴다). */
/**
 * **덤프가 화면이 쓰는 칸을 다 들고 있나.** 없는 첫 열쇠를 돌려주고, 다 있으면 `null`.
 *
 * ★★★ 왜 있나 — 2026-11-24 에 본 체크아웃의 `cal/moef` 가 **500** 이었다. 파일은
 *   있었고 읽혔는데 **예약 덤프가 깐 것이 옛 판**이라 화면이 쓰는 칸이 없었고,
 *   읽는 쪽이 칸 **하나만** 보고 통과시켜 `undefined.toLocaleString()` 에서 터졌다.
 *   ⇒ 「파일이 있다」와 「쓸 수 있다」는 다른 물음이다. 이 자가 뒤엣것을 묻는다.
 * ★ 「없음」으로 돌리면 화면엔 이미 **「n/a + 뜨는 법」** 을 그리는 길이 있다.
 *   조용히 틀린 수보다 낫고, **시끄럽게 죽는 화면**보다는 훨씬 낫다.
 *
 * 길 적는 법 — `total.netEok` 처럼 점으로 잇고, 배열은 `[]` 를 끼운다
 * (`byTenor.[].netEok` = **모든** 칸이 그 열쇠를 들고 있어야 한다).
 * ⚠ 값이 `null` 인 것은 **있는 것**이다(「아직 못 잰다」는 답이다). 없는 것은
 *   `undefined`, 곧 열쇠 자체가 빠진 때뿐이다.
 */
export const NA = 'n/a'

export function missingKey(d: unknown, required: readonly string[]): string | null {
  const walk = (v: unknown, parts: readonly string[]): boolean => {
    if (parts.length === 0) return v !== undefined
    const head = parts[0] as string
    const rest = parts.slice(1)
    if (head === '[]') {
      //  빈 배열은 통과다 — 「줄이 없다」와 「칸이 없다」는 다른 일이다.
      return Array.isArray(v) && v.every((x) => walk(x, rest))
    }
    if (v == null || typeof v !== 'object') return false
    if (!(head in (v as Record<string, unknown>))) return false
    return walk((v as Record<string, unknown>)[head], rest)
  }
  for (const p of required) if (!walk(d, p.split('.'))) return p
  return null
}


/**
 * 수 한 칸의 글자. 0 은 **`0` 한 글자**이고 `+0` 이 아니다.
 *
 * @param signed 부호를 붙이나(변화량은 참, 수준은 거짓)
 */
export function cellText(
  v: number | null | undefined,
  digits = 0,
  signed = false,
  suffix = '',
): string {
  if (v == null || Number.isNaN(v)) return NA
  const body = Math.abs(v).toLocaleString('ko-KR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
  if (v === 0) return `0${suffix}`
  const sign = v < 0 ? '-' : signed ? '+' : ''
  return `${sign}${body}${suffix}`
}

/**
 * **유동성 효과**의 방향. 흡수가 늘면 빨강, 공급이 늘면 초록.
 *
 * ⚠ RP매입과 통안 중도환매는 **공급**이다 — 수가 늘면 유동성이 풀리므로 초록이다.
 *   둘을 흡수와 같은 자로 칠하면 색이 거꾸로 선다.
 */
export function liquidityGood(isSupply: boolean): 'up' | 'down' {
  return isSupply ? 'up' : 'down'
}

/** 입찰의 방향 — 응찰이 세면 좋고(초록), 민평보다 높게 낙찰되면 나쁘다(빨강). */
export const AUCTION_GOOD = { cover: 'up', tail: 'down', supply: 'down' } as const

/* ══ 주 격자의 **줄** ══════════════════════════════════════════════════════
 *
 * [OWNER 2026-11-23] 「each row is `time - kind tag - name - value` … auctions carry the
 * size and, when the result is in, 응찰배수 and vs the 6-auction average on a second,
 * muted line … unannounced BOK operations show 공고 전 … same-time groups marked with a
 * left rule」.
 *
 * ★★★ **종류 이름표와 순서가 여기 하나다.** 2026-11-23 까지 그 둘이 화면 조각
 *   (`_Week.tsx` 의 `KIND_KO`·`KIND_ORDER`)에 있었다 — 탭이 셋으로 늘면 같은 다섯을
 *   세 자리에 적게 되고 한 자리는 반드시 낡는다.
 * ★ 「화면은 셈하지 않는다」 — 같은 시각 묶기도, 값 서식도 여기서 끝낸다. 화면이 받는
 *   것은 **글자와 깃발**뿐이다.
 */

/** 격자 줄의 **종류 이름표**. */
export const KIND_KO: Record<ExtraKind, string> = {
  policy: '정책',
  auction: '입찰',
  bok: '한은',
  econ: '지표',
  holiday: '휴장',
}

/** 칸 안의 **순서** — 정책이 맨 위다(그날을 정하는 사건이다). */
export const KIND_ORDER: ExtraKind[] = ['policy', 'auction', 'bok', 'econ', 'holiday']

/** 격자 한 줄 — `시각 · 종류 · 이름 · 값`. 꼬리 줄은 종류가 **빈 글자**다. */
export type GridLine = {
  id: string
  /** `KIND_KO` 의 글자이거나, 꼬리 줄이면 빈 글자. */
  tag: string
  time: string
  name: string
  value: string
  /** 굵게 — 입찰·정책처럼 그날의 무게를 가진 줄. */
  isStrong: boolean
  /** 흐리게 — 꼬리 줄 · 「공고 전」 · 못 잰 값. */
  isMuted: boolean
  /** **같은 KST 시각**에 둘 이상 선 줄. 왼쪽 세로 선이 묶음을 묶는다. */
  isGrouped: boolean
  tip: string
  /** 색이 붙는 유일한 수 — 응찰배수의 6회 평균 대비. 없으면 `null` 이고 색도 없다. */
  delta: number | null
  /** 지표 줄의 계열 열쇠. 누르면 반응 판이 그 지표로 선다. 아니면 `null`. */
  seriesKey: string | null
}

export function gridLines(day: EconDay): GridLine[] {
  /*  같은 시각 묶음 — **시각이 빈 줄은 안 센다**. 모르는 것을 「같은 시각」이라 세면
      없는 동시성을 지어낸다(`daySense` 와 같은 자). */
  const byTime = new Map<string, number>()
  for (const c of day.cards) {
    if (!c.time) continue
    byTime.set(c.time, (byTime.get(c.time) ?? 0) + 1)
  }
  const out: GridLine[] = []
  for (const k of KIND_ORDER) {
    if (k === 'econ') {
      const asc = [...day.cards].sort((a, b) => a.time.localeCompare(b.time))
      for (const c of asc)
        out.push({
          id: c.id,
          tag: KIND_KO.econ,
          time: c.time,
          name: c.short,
          value: c.consensus ?? NA,
          isStrong: false,
          isMuted: c.consensus == null,
          isGrouped: (byTime.get(c.time) ?? 0) > 1,
          tip: `${c.short} - 예상 ${c.consensus ?? NA} - 전기 ${c.previous ?? NA}`,
          delta: null,
          seriesKey: c.seriesKey,
        })
      continue
    }
    for (const x of day.extra) {
      if (x.kind !== k) continue
      out.push({
        id: x.id,
        tag: KIND_KO[k],
        time: x.time ?? '',
        name: x.label,
        value: x.valueText ?? '',
        isStrong: k === 'auction' || k === 'policy',
        isMuted: x.assumed === true,
        isGrouped: false,
        tip: x.tip ?? x.label,
        delta: null,
        seriesKey: null,
      })
      if (x.sub == null) continue
      out.push({
        id: `${x.id}-sub`,
        tag: '',
        time: '',
        name: x.sub.name,
        value: x.sub.value,
        isStrong: false,
        isMuted: true,
        isGrouped: false,
        tip: `${x.label} - ${x.sub.name} - 6회 평균 대비 ${x.sub.value}`,
        delta: x.sub.delta,
        seriesKey: null,
      })
    }
  }
  return out
}

/**
 * 직선의 **±1 표준오차** — 그 z 에서 평균 반응을 얼마나 못 믿나.
 *
 *   se(ŷ|z) = σ · √(1/n + (z − z̄)² / Σ(z − z̄)²)
 *
 * ★ 잔차 분위 띠(`band`)와 **다른 띠**다. 저쪽은 「회차 하나가 어디 떨어지나」(예측
 *   구간)이고 이쪽은 「선 자체가 어디 있나」(평균의 구간)다. 목업이 그리는 것은
 *   **이쪽**이고 [OWNER] 「regression line and a ±1 SE band」가 그 말이다.
 * ★ 끝에서 벌어진다 — 자료가 가운데 몰려 있으면 ±3σ 에서 선을 거의 못 믿는다. 평행한
 *   띠로 그리면 그 사실이 사라진다.
 */
export function fitSeAt(fit: ReactFit, z: number): number | null {
  if (fit.sigma == null || fit.sxx <= 0 || fit.n <= 0) return null
  return fit.sigma * Math.sqrt(1 / fit.n + (z - fit.mx) ** 2 / fit.sxx)
}
