/* 홈(원화 FICC)이 쓰는 **파생 수** — 순수 함수만. 파일을 안 읽는다.
 *
 * ══ 왜 이 파일이 따로 있나 ═══════════════════════════════════════════════════
 * 캐논 둘이 서로 당긴다:
 *   · 「화면은 셈하지 않는다」 — 셈은 `lib/` 한 곳
 *   · 「계산 모듈·커브 빌더·PnL 코드를 고치지 않는다」 — 남의 레인
 * 홈이 필요로 하는 수 중 **덤프에 없는 것**이 있다(IRS 커브 여섯·플라이 넷 · 캐리·롤·
 * 모멘텀 · 정규화 · 엔원 교차). 그걸 `lib/risk.ts`·`lib/curve.ts` 에 끼워 넣으면 위험 탭과
 * 커브 탭의 수가 같이 바뀐다 ⇒ **홈 옆에 작은 순수 선택자**로 두고 시험을 붙인다.
 * `lib/homefi.test.ts` 가 단위와 부호를 못박는다.
 *
 * ⚠ **덤프에 있는 것은 여기서 다시 셈하지 않는다.** 스왑스프레드(`bondswap`)와 FSW
 *   (`futureswap`)는 `curve_hist.json::matrix` 에 이미 있고 레거시 `:8200` 과 수가 맞는다.
 *   아래 `swapSpreadBp` 는 **정의를 못박고 덤프와 대사하는** 자리이지 화면이 쓰는 수가
 *   아니다(화면은 `lib/home.ts::homeSpread` 가 덤프에서 고른다).
 *
 * ⚠ **단위를 한 곳에서 환산한다.** 커브 수준은 `%` 이고 커브·플라이·스프레드는 `bp` 다.
 *   `× 100` 을 화면에 적기 시작하면 한 자리는 반드시 잊는다(`lib/risk.ts` 머리의 경고).
 */

/** 시계열 한 점. `v` 가 `null` 이면 **못 잰 날**이다 — 0 이 아니다. */
export type Pt = { t: string; v: number | null }

/** 수준(%)을 bp 로. 커브·플라이·스프레드가 전부 이 자를 쓴다. */
const BP = 100

/* ══════════════════════════════════════════════════════════════════════════════
 * 선형 보간 — **KRX 가 선형을 쓴다**
 * ══════════════════════════════════════════════════════════════════════════════ */

/**
 * 같은 날 커브 **안에서** 선형 보간. `xs` 는 오름차순 만기(년), `ys` 는 그 수준.
 *
 * ★ **왜 선형인가** — [OWNER 2026-11-04] 「보간기는 **선형보간**이야. **KRX가 선형보간을
 *   사용하거든**」. 고른 까닭이 「매끄러워서」가 아니라 **시장 관례**라서, 다음 사람이
 *   스플라인으로 「개선」하면 그때부터 우리 롤다운이 거래소와 다른 수가 된다.
 *
 * ⛔ **안 하는 것을 적어 둔다**(안 적으면 다음 사람이 늘린다):
 *   · **외삽을 안 한다.** `x` 가 `xs` 의 양 끝 밖이면 `null` 이다 — 1Y 밑과 50Y 위는 모른다.
 *   · **같은 날 커브 안에서만** 쓴다. 시간축 보간(빠진 날 메우기)은 `fillForward` 의 몫이다.
 *   · **로그 보간이 아니다.** 수익률을 바로 잇는다(할인계수를 안 만든다 — 가격기가 아니다).
 *   · 못 잰 마디(`null`)는 **없는 마디**로 치고 양옆의 «값이 있는» 마디를 잇는다.
 */
export function interpLinear(
  xs: readonly number[],
  ys: readonly (number | null)[],
  x: number,
): number | null {
  if (!Number.isFinite(x)) return null
  /* 값이 있는 마디만 남긴다 — 못 잰 마디를 0 으로 읽으면 커브가 바닥을 친다. */
  const ns: { x: number; y: number }[] = []
  const n = Math.min(xs.length, ys.length)
  for (let i = 0; i < n; i++) {
    const xi = xs[i]
    const yi = ys[i]
    if (xi == null || yi == null || !Number.isFinite(xi) || !Number.isFinite(yi)) continue
    ns.push({ x: xi, y: yi })
  }
  if (ns.length === 0) return null
  ns.sort((a, b) => a.x - b.x)
  const first = ns[0] as { x: number; y: number }
  const lastN = ns[ns.length - 1] as { x: number; y: number }
  /* 축 밖 — **외삽하지 않는다.** 끝 값을 늘여 주면 그 수가 어디서 왔는지 화면이 못 말한다. */
  if (x < first.x || x > lastN.x) return null
  for (let i = 1; i < ns.length; i++) {
    const a = ns[i - 1] as { x: number; y: number }
    const b = ns[i] as { x: number; y: number }
    if (x > b.x) continue
    if (b.x === a.x) return b.y
    return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x)
  }
  return lastN.y
}

/* ══════════════════════════════════════════════════════════════════════════════
 * 커브 · 플라이 — **IRS** 에서
 * ══════════════════════════════════════════════════════════════════════════════ */

/** 홈이 쓰는 IRS 마디 넷. `risk.json::swap.tenors` 에 여덟이 있고 그중 넷이다. */
export const IRS_TENORS = ['6M', '9M', '1Y', '3Y', '5Y', '10Y'] as const
export type IrsTenor = (typeof IRS_TENORS)[number]

/**
 * 커브 **아홉**. 명세의 여섯(1Y·3Y·5Y·10Y 에서 4C2) + **단기 셋**.
 *
 * ★★★ [OWNER 2026-11-12] 「**6m 9m 가 궁금한 건 … Curve Fly BSS 에서** 궁금한거임」.
 *   `risk.json::swap` 이 `6M`·`9M` 을 **이미 싣고 있다**(테너 여덟: 6M 9M 1Y 1.5Y 2Y
 *   3Y 5Y 10Y) ⇒ 같은 파일·같은 날짜라 바로 선다.
 *
 * ⛔ **여섯 테너의 모든 조합을 세우지 않았다.** 6C2 = **15쌍** · 6C3 = **20플라이** = 35줄이고
 *   지금 열 줄짜리 패널이 **세 배 반**이 된다(상자가 구른다 · 「한 화면은 한 질문」).
 *   그래서 **단기가 다리로 들어간 줄만** 더한다 — 단기 커브를 보는 사람이 실제로 보는
 *   `6Ms9Ms`·`6Ms1s`·`9Ms1s` 와 그 셋을 묶는 플라이 하나다.
 *   ⇒ 더 넓히는 것은 **오너 결정**이고, 넓히는 자리는 이 배열 둘이다.
 */
export const CURVE_PAIRS: readonly { id: string; short: IrsTenor; long: IrsTenor }[] = [
  /* 단기 — 2026-11-12 에 더한 셋.
     ★ 이름은 **달이면 단위를 달고 해면 숫자만** 단다(`6Ms1s`) — [OWNER 2026-11-12]
       「그냥 6s라고 해버리면 헷갈리니까 **6Ms1s** 이런식으로」. `6s` 로 적으면 6년으로
       읽힌다(바로 아래 줄이 `5s10s` 다). 달에만 `M` 이 붙으므로 둘이 안 섞인다. */
  { id: '6Ms9Ms', short: '6M', long: '9M' },
  { id: '6Ms1s', short: '6M', long: '1Y' },
  { id: '9Ms1s', short: '9M', long: '1Y' },
  { id: '1s3s', short: '1Y', long: '3Y' },
  { id: '1s5s', short: '1Y', long: '5Y' },
  { id: '1s10s', short: '1Y', long: '10Y' },
  { id: '3s5s', short: '3Y', long: '5Y' },
  { id: '3s10s', short: '3Y', long: '10Y' },
  { id: '5s10s', short: '5Y', long: '10Y' },
]

/** 플라이 **다섯** — 명세의 넷(4C3) + 단기 하나(`6Ms9Ms1s`). 까닭·이름 규칙은 위 ⛔·★ 와 같다. */
export const FLY_LEGS: readonly { id: string; a: IrsTenor; m: IrsTenor; b: IrsTenor }[] = [
  { id: '6Ms9Ms1s', a: '6M', m: '9M', b: '1Y' },
  { id: '1s3s5s', a: '1Y', m: '3Y', b: '5Y' },
  { id: '1s3s10s', a: '1Y', m: '3Y', b: '10Y' },
  { id: '1s5s10s', a: '1Y', m: '5Y', b: '10Y' },
  { id: '3s5s10s', a: '3Y', m: '5Y', b: '10Y' },
]

/** 커브 = **긴 테너 − 짧은 테너**(bp). 우상향 커브에서 양수다. */
export function curveBp(short: number | null, long: number | null): number | null {
  if (short == null || long == null || !Number.isFinite(short) || !Number.isFinite(long)) return null
  return (long - short) * BP
}

/** 플라이 = **2 × 가운데 − 양 날개**(bp). 가운데가 볼록하면 양수다. */
export function flyBp(a: number | null, m: number | null, b: number | null): number | null {
  if (a == null || m == null || b == null) return null
  if (!Number.isFinite(a) || !Number.isFinite(m) || !Number.isFinite(b)) return null
  return (2 * m - a - b) * BP
}

/**
 * 스왑스프레드 = **IRS − 국고**(같은 테너, bp).
 *
 * ⚠ 화면은 이 함수를 **안 쓴다** — `curve_hist.json::matrix` 의 `bondswap` 묶음이 이미
 *   같은 정의로 실려 있고(`IRS − 현물`), 그 수가 레거시 `:8200` 과 맞는다. 여기 두는 까닭
 *   둘: ① **정의를 글자로 못박는다**(부호가 어느 쪽인지 다음 사람이 안 묻는다)
 *       ② 덤프와 **대사**한다 — 두 수가 갈리면 시험이 빨개진다.
 */
export function swapSpreadBp(irsPct: number | null, ktbPct: number | null): number | null {
  if (irsPct == null || ktbPct == null) return null
  if (!Number.isFinite(irsPct) || !Number.isFinite(ktbPct)) return null
  return (irsPct - ktbPct) * BP
}

/* ══════════════════════════════════════════════════════════════════════════════
 * 계열 — 앞메우기 · 끝 두 점
 * ══════════════════════════════════════════════════════════════════════════════ */

/** 앞으로 메울 수 있는 **최대 영업일**. 그 이상이면 선을 끊는다(명세). */
export const FILL_MAX = 2

/**
 * 빠진 날을 **앞 값으로** 메운다 — 최대 `max` 칸까지. 그 이상 이어지면 **메우지 않는다**.
 *
 * ★ 왜 한도가 있나: 하루 이틀 빈 것은 휴장·수집 누락이라 「그 값이 그대로였다」가 대체로
 *   맞다. 한 주가 비면 그건 **계열이 멈춘 것**이고, 메우면 그림이 평평한 선으로 「멈춤」을
 *   숨긴다 — 멈춘 피드를 못 보게 하는 것이 이 리포에서 되풀이된 결함이다.
 * ⚠ 앞의 값이 아직 **하나도 없으면** 안 메운다(뒤에서 끌어오지 않는다).
 */
export function fillForward(pts: readonly Pt[], max = FILL_MAX): Pt[] {
  const out: Pt[] = []
  let carry: number | null = null
  let run = 0
  for (const p of pts) {
    if (p.v != null && Number.isFinite(p.v)) {
      carry = p.v
      run = 0
      out.push({ t: p.t, v: p.v })
      continue
    }
    run += 1
    out.push({ t: p.t, v: carry != null && run <= max ? carry : null })
  }
  return out
}

/** 끝 두 점(값이 있는 마지막, 그리고 **그 바로 앞 칸**). 전일 변화가 이 둘에서 나온다.
 *
 *  ⚠ 「값이 있는 앞 점」이 아니라 **바로 앞 칸**이다. 건너뛴 날을 전일로 치면
 *    「하루 변화」가 실은 사흘 변화가 된다 — 그건 0 과 못 잼을 섞는 것과 같은 결함이다. */
export function lastTwo(pts: readonly Pt[]): { now: number | null; prev: number | null } {
  for (let i = pts.length - 1; i >= 0; i--) {
    const v = pts[i]?.v
    if (v == null || !Number.isFinite(v)) continue
    const p = i > 0 ? (pts[i - 1]?.v ?? null) : null
    return { now: v, prev: p != null && Number.isFinite(p) ? p : null }
  }
  return { now: null, prev: null }
}

/** 전일 변화. 단위는 들어온 계열의 단위 그대로다(수준이 bp 면 bp). */
export function deltaOf(pts: readonly Pt[]): number | null {
  const { now, prev } = lastTwo(pts)
  if (now == null || prev == null) return null
  return now - prev
}

/* ══════════════════════════════════════════════════════════════════════════════
 * 교차환율 — **받은 수와 우리가 낸 수를 섞지 않는다**
 * ══════════════════════════════════════════════════════════════════════════════ */

/**
 * 엔원(100엔당) = **달러원 ÷ 달러엔 × 100**.
 *
 * [OWNER 2026-11-04] 「명세가 없으면 **달러엔으로 해주시고**」 — 창고에 `JPYKRW` 티커가
 * 없어 한 번 `-` 로 두려 했는데 오너가 셈하라고 정했다.
 *
 * ⚠ **파생이라는 것이 화면에 적혀야 한다.** 원천이 직접 주는 엔원과 몇 전 어긋난다 —
 *   받은 수와 우리가 낸 수를 섞지 않는 것이 「0 과 못 잼을 안 섞는다」의 짝이다.
 * ⚠ 한쪽이 `null` 이면 **결과도 `null`** 이다. 0 으로 메우면 환율이 0 원이 된다.
 */
export const CROSS_PER = 100

export function crossKrwPer100(usdkrw: number | null, usdjpy: number | null): number | null {
  if (usdkrw == null || usdjpy == null) return null
  if (!Number.isFinite(usdkrw) || !Number.isFinite(usdjpy) || usdjpy === 0) return null
  return (usdkrw / usdjpy) * CROSS_PER
}

/**
 * 두 계열의 **날짜 교집합**에서 날마다 교차를 셈한다. 한쪽만 있는 날은 **버린다**.
 *
 * ⚠ 변화율을 빼서 어림하지 않는다(`+0.94% − 0.27% ≈ +0.67%`). 오늘은 맞아떨어지지만
 *   변화가 커지면 어긋나고, 어긋나는 날 아무 오류도 안 난다.
 */
export function crossSeries(usdkrw: readonly Pt[], usdjpy: readonly Pt[]): Pt[] {
  const jpy = new Map(usdjpy.map((p) => [p.t, p.v]))
  const out: Pt[] = []
  for (const p of usdkrw) {
    if (!jpy.has(p.t)) continue
    out.push({ t: p.t, v: crossKrwPer100(p.v, jpy.get(p.t) ?? null) })
  }
  return out
}

/* ══════════════════════════════════════════════════════════════════════════════
 * 정규화 — **단위가 정한다. 사람이 고르지 않는다**
 * ══════════════════════════════════════════════════════════════════════════════ */

/** 계열의 **원래** 단위. 정규화 모드를 이것이 정한다. */
export type NativeUnit = '%' | 'bp' | 'px'
/** 정규화 뒤 **그려지는** 단위. 축이 이것으로 갈린다. */
export type NormUnit = 'bp' | '%'

/**
 * 금리·스프레드 → **bp 변화**(창 첫날 대비) · 가격·환율 → **% 변화**.
 *
 * ★ 사용자가 고르는 설정이 아니다. 「수익률을 % 수익률로 정규화」는 뜻이 없는 수이고
 *   (수준이지 수익률이 아니다), 「유가를 bp 로」도 마찬가지다. 섞인 그림에서 단위가
 *   사람 손에 달리면 **같은 선이 날마다 다른 뜻**이 된다.
 */
export function normUnitOf(u: NativeUnit): NormUnit {
  return u === 'px' ? '%' : 'bp'
}

/**
 * 창 **첫날 대비**로 다시 눕힌다. 첫날이 0 이다.
 *
 *   `%`(금리 수준)  → `(v − v0) × 100` bp
 *   `bp`(스프레드)  → `v − v0`          bp
 *   `px`(가격·환율) → `(v / v0 − 1) × 100` %
 *
 * ⚠ 기준(`v0`)은 **창 안에서 값이 있는 첫 점**이다. 창 밖의 값을 기준으로 삼으면
 *   「전부 0 에서 출발」이 깨진다. 기준이 없으면(창이 통째로 빔) 계열이 통째로 `null` 이다.
 * ⚠ `px` 에서 기준이 0 이면 나눌 수 없다 — 그 계열도 `null` 이다(∞ 를 안 그린다).
 */
export function rebase(pts: readonly Pt[], u: NativeUnit): Pt[] {
  let base: number | null = null
  for (const p of pts) {
    if (p.v != null && Number.isFinite(p.v)) {
      base = p.v
      break
    }
  }
  const dead = base == null || (u === 'px' && base === 0)
  return pts.map((p) => {
    if (dead || p.v == null || !Number.isFinite(p.v)) return { t: p.t, v: null }
    const b = base as number
    if (u === 'px') return { t: p.t, v: (p.v / b - 1) * BP }
    if (u === 'bp') return { t: p.t, v: p.v - b }
    return { t: p.t, v: (p.v - b) * BP }
  })
}

/**
 * 그림에 설 **축 목록**. 하나면 한 축, 둘이면 **왼쪽 bp · 오른쪽 %**.
 *
 * ⛔ bp 와 % 를 **한 축에 올리지 않는다.** 「3bp 올랐다」와 「3% 올랐다」가 같은 높이에
 *   서면 그림이 거짓말을 한다. 순서를 고정하는 까닭도 같다 — 날마다 좌우가 바뀌면
 *   어제 본 그림과 오늘 본 그림을 못 견준다.
 */
export const AXIS_ORDER: readonly NormUnit[] = ['bp', '%']

export function normAxes(units: readonly NativeUnit[]): NormUnit[] {
  const seen = new Set(units.map(normUnitOf))
  return AXIS_ORDER.filter((u) => seen.has(u))
}

/* ══════════════════════════════════════════════════════════════════════════════
 * FI 팩터 — 캐리 · 롤 · 모멘텀. **셋 다 양수 = 롱 포지션에 유리**
 * ══════════════════════════════════════════════════════════════════════════════ */

/** 캐리를 재는 기간(개월). 명세의 `× 3/12` 가 이것이다. */
export const CARRY_MONTHS = 3
const MONTHS_PER_YEAR = 12

/**
 * 캐리 = `(수익률 − 조달금리) × 3/12`, bp.
 *
 * ⚠ 조달금리는 **CD 91일**이다. RP 익일물이 이 리포 어디에도 없어서 고른 것이고,
 *   고른 사실을 **패널 머리에 적는다**(화면이 「무엇으로 조달했나」를 말해야 한다).
 * ⚠ 수익률과 조달금리는 **같은 날**이어야 한다 — 부르는 쪽이 날짜를 맞춰서 넘긴다.
 */
export function carryBp(yieldPct: number | null, fundingPct: number | null): number | null {
  if (yieldPct == null || fundingPct == null) return null
  if (!Number.isFinite(yieldPct) || !Number.isFinite(fundingPct)) return null
  return (yieldPct - fundingPct) * BP * (CARRY_MONTHS / MONTHS_PER_YEAR)
}

/** 롤다운이 내려가는 거리(년). 3개월 = 0.25년 — 캐리와 같은 기간이라 둘을 더해 읽을 수 있다. */
export const ROLL_YEARS = 0.25

/**
 * 롤 = `수익률(T) − 수익률(T − 0.25Y)`, bp. **오늘 커브 안에서** 선형 보간한다.
 *
 * 우상향 커브에서 **양수**다(짧은 쪽이 낮으니 시간이 가면 수익률이 내려간다 = 평가익).
 * 축 밖(`T − 0.25` 가 가장 짧은 마디보다 짧다)이면 **`null`** 이다 — 외삽을 안 한다.
 */
export function rollBp(
  years: readonly number[],
  levels: readonly (number | null)[],
  t: number,
): number | null {
  const here = interpLinear(years, levels, t)
  const down = interpLinear(years, levels, t - ROLL_YEARS)
  if (here == null || down == null) return null
  return (here - down) * BP
}

/** 모멘텀 창 — 토글 셋. **Momentum 열만** 바꾼다(캐리·롤은 3개월 고정). */
export const MOM_WINDOWS: readonly { key: string; label: string; days: number }[] = [
  { key: '1M', label: '1M', days: 21 },
  { key: '3M', label: '3M', days: 63 },
  { key: '6M', label: '6M', days: 126 },
]
/** 기본 창. 캐리·롤의 3개월과 같은 자리라 기본이 3M 이다. */
export const MOM_DEFAULT = '3M'

/**
 * 모멘텀 = `−(오늘 − N영업일 전)`, bp. **금리가 내렸을 때 양수**다(롱에 유리).
 *
 * ⚠ 부호를 뒤집는 것이 핵이다. 그냥 변화분을 쓰면 「금리가 올랐다 = 양수」가 되어
 *   같은 표의 캐리·롤과 **반대 방향**을 가리킨다 — 세 열을 나란히 읽을 수 없게 된다.
 */
export function momentumBp(values: readonly (number | null)[], days: number): number | null {
  const n = values.length
  if (n === 0 || days <= 0 || n <= days) return null
  const now = values[n - 1]
  const then = values[n - 1 - days]
  if (now == null || then == null || !Number.isFinite(now) || !Number.isFinite(then)) return null
  return -(now - then) * BP
}

/* ── z 점수 ─────────────────────────────────────────────────────────────────── */

/** z 를 세는 창(영업일). 「제 1년 일별 이력」이 이것이다. */
export const Z_LOOKBACK = 250
/** 이 미만이면 **색을 안 입힌다.** 수는 그대로 서고 칸이 `n<120` 을 적는다. */
export const Z_MIN_OBS = 120
/** 색이 포화하는 자리. 명세의 「±2 에서 자름」. */
export const Z_CLAMP = 2

/**
 * 제 이력 대비 z. 창은 **마지막 `Z_LOOKBACK` 관측**(오늘 포함)이다.
 *
 * 관측이 `Z_MIN_OBS` 미만이거나 표준편차가 0 이면 **`null`** 이다 — 0 이 아니다.
 * (표준편차 0 은 「늘 같은 값」이고, 그때 z 는 정의되지 않는다. 0 으로 두면 「평균이다」가
 *  되어 **못 재는 것과 평범한 것**이 한 색이 된다.)
 */
export function zScore(hist: readonly (number | null)[], v: number | null): number | null {
  if (v == null || !Number.isFinite(v)) return null
  const xs: number[] = []
  for (const x of hist) if (x != null && Number.isFinite(x)) xs.push(x)
  const win = xs.slice(-Z_LOOKBACK)
  if (win.length < Z_MIN_OBS) return null
  let s = 0
  for (const x of win) s += x
  const m = s / win.length
  let q = 0
  for (const x of win) q += (x - m) * (x - m)
  const sd = Math.sqrt(q / (win.length - 1))
  if (!Number.isFinite(sd) || sd === 0) return null
  return (v - m) / sd
}

/** 센 관측 수 — 화면이 `n<120` 을 적을지 고르는 자리. 「0」과 「아직 못 잼」을 가른다. */
export function zObs(hist: readonly (number | null)[]): number {
  let n = 0
  for (const x of hist) if (x != null && Number.isFinite(x)) n += 1
  return Math.min(n, Z_LOOKBACK)
}

/** ±`Z_CLAMP` 에서 자른 뒤 **−1~+1** 로 눕힌다. 색계단이 받는 수다. */
export function clampZ(z: number | null): number | null {
  if (z == null || !Number.isFinite(z)) return null
  const c = Math.max(-Z_CLAMP, Math.min(Z_CLAMP, z))
  return c / Z_CLAMP
}

/* ── 3 × 3 판 ──────────────────────────────────────────────────────────────── */

/** 한 칸 — 오늘 값(bp) · 제 이력 대비 z · 그 이력의 관측 수. */
export type FactorCell = { bp: number | null; z: number | null; n: number }

export type FactorRow = {
  id: string
  label: string
  tenor: string
  carry: FactorCell
  roll: FactorCell
  mom: FactorCell
}

/**
 * 판이 받는 자료. **셋이 같은 날짜 축을 쓴다** — 그래야 칸끼리 더해 읽을 수 있다.
 *
 * ⚠ `funding` 은 `dates` 와 **같은 날로 맞춰서** 넘긴다. 국고가 11-03 이고 CD91 이 11-02 면
 *   캐리가 하루 어긋나고, 어긋난 사실이 화면 어디에도 안 남는다(부르는 쪽이 날짜 교집합을
 *   잡아서 넘기고, 그 날짜를 패널 머리에 적는다).
 */
export type FactorInput = {
  dates: readonly string[]
  /** 커브 마디(년) — 오름차순. */
  years: readonly number[]
  /** `levels[마디][날짜]` 수준(%). `curve_hist.govt.tenors[].values` 모양 그대로. */
  levels: readonly (readonly (number | null)[])[]
  /** 조달금리(%) — `dates` 와 같은 길이. */
  funding: readonly (number | null)[]
  /** 줄 셋 — Short · Mid · Long. */
  rows: readonly { id: string; label: string; tenor: string; years: number }[]
}

function cellOf(hist: readonly (number | null)[]): FactorCell {
  const bp = hist.length > 0 ? (hist[hist.length - 1] ?? null) : null
  return { bp, z: zScore(hist, bp), n: zObs(hist) }
}

/**
 * 3 × 3 판. **모멘텀 창만** 인자로 받는다 — 캐리·롤은 3개월 고정이라 토글이 안 건드린다.
 *
 * ★ 그 사실이 시험에 있다(`토글이 Carry·Roll 을 안 건드린다`). 한 열만 바꾸는 토글은
 *   말로는 쉬운데, 세 열을 한 번에 다시 세는 식으로 짜면 **창이 바뀔 때 셋 다 바뀐다** —
 *   그래도 화면은 멀쩡해 보인다.
 */
export function factorGrid(d: FactorInput, momDays: number): FactorRow[] {
  const nDates = d.dates.length
  /* 날짜 하나의 커브 한 벌. 마디마다 한 번만 훑는다. */
  const colAt = (k: number): (number | null)[] => d.levels.map((v) => v[k] ?? null)

  return d.rows.map((r) => {
    const carry: (number | null)[] = []
    const roll: (number | null)[] = []
    const yv: (number | null)[] = []
    for (let k = 0; k < nDates; k++) {
      const col = colAt(k)
      const y = interpLinear(d.years, col, r.years)
      yv.push(y)
      carry.push(carryBp(y, d.funding[k] ?? null))
      roll.push(rollBp(d.years, col, r.years))
    }
    const mom: (number | null)[] = []
    for (let k = 0; k < nDates; k++) {
      mom.push(momentumBp(yv.slice(0, k + 1), momDays))
    }
    return {
      id: r.id,
      label: r.label,
      tenor: r.tenor,
      carry: cellOf(carry),
      roll: cellOf(roll),
      mom: cellOf(mom),
    }
  })
}

/* ══════════════════════════════════════════════════════════════════════════════
 * 덤프에서 고르기 — **있는 필드 먼저**
 * ══════════════════════════════════════════════════════════════════════════════ */

/**
 * 후보 이름을 **적은 순서대로** 보고 **값이 든 첫 칸**을 고른다. 하나도 없으면 `null` 이고
 * 화면은 `-` 를 둔다.
 *
 * FSW 가 이 자리다 — `curve_hist.json::matrix` 에 `fsw-3Y-KTB`·`fsw-10Y-KTB` 가 **이미
 * 있고 부호도 정해져 있다**(`IRS − 국채선물 내재금리`). 새 선물 가격기를 짓지 않는다.
 * ⚠ 「이름이 있다」가 아니라 **「값이 있다」**로 고른다. 이 덤프는 못 센 칸을 `now: null` 에
 *   `why` 와 함께 싣는다(선언만 하고 영원히 빈 칸이 이 리포에서 두 번 났다).
 */
export function pickFirstLive<T extends { id: string; now: number | null }>(
  cells: readonly T[],
  ids: readonly string[],
): T | null {
  const by = new Map(cells.map((c) => [c.id, c]))
  for (const id of ids) {
    const c = by.get(id)
    if (c && c.now != null && Number.isFinite(c.now)) return c
  }
  return null
}
