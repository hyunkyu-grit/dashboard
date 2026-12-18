import fs from 'node:fs'
import path from 'node:path'

/* **국고채 월간 순발행** — 승인 목업 `CAL_Mof` 「Net KTB Issuance」의 자료와 셈.
 *
 * [OWNER 2026-12-01 11:10 · `OWNER_RULES` §7.1] 「`CAL_Mof` 「Net KTB Issuance」 →
 *   **묶은 막대 + 순발행 표식**」 · 목업 머리 「조원, 월간」.
 *
 * ── 왜 이 덤프인가 (다른 둘로는 원리상 못 그린다) ───────────────────────────
 * 이 판은 수 **셋**이 한 달에 다 있어야 한다 — 발행 · 상환(+바이백) · 순발행.
 *  · `issuance.json` 은 **테너별 누적**이다(달 축이 없다).
 *  · `ktb_redemption.json` 은 **올해 테너별**이다(달 축이 없다 — 실측: 열쇠 `byTenor`).
 *  · `cal_supply.json::realized` 는 **날짜 × 계열**로 `iss`·`mat`·`net` 셋을 다 들고 온다.
 * ⇒ 셋이 다 있는 자리가 여기뿐이다. 발행만 있는 자료로 「순발행」을 그리면 상환이 0 인
 *   것처럼 읽혀 **부호가 틀린 그림**이 된다.
 *
 * ★★★ **단위를 두 갈래로 유도했다** [`OWNER_RULES` §3 「단위는 두 갈래로 따로 유도해
 *   확인한 뒤에 싣는다」 — 덤프 머리글이 양쪽 다 「만원」이라 적어 한 열이 10,000× 틀릴
 *   뻔한 사고가 있었다]:
 *     ① 덤프의 `unit` 글자가 「원천 단위 그대로(**억원**)」라 적는다.
 *     ② 수의 크기로 되짚는다 — 국고 한 달 발행이 10만~20만 이면 **억원**이다
 *        (조원이면 10만조, 만원이면 10억원/달이 되어 둘 다 말이 안 된다).
 *   ⇒ 억원이고, 조원으로 보이려면 **÷ 10,000** 이다(1조 = 10,000억).
 *
 * ⚠ **덤프에 91일만 있다**(실측 2026-12-01: `2026-09-01 ~ 2026-11-30`) ⇒ **온전한 달이
 *   셋**이다. 목업은 일곱 달(`6월`~`12월E`)을 그렸지만 그 수는 **예시 값**이고(브리프
 *   「목업의 수는 예시다 — 하나도 베끼지 않는다」) 막대 수는 **자료가 정한다**.
 * ⚠ **반 달은 안 싣는다** — 덤프가 달의 일부만 덮은 달을 그리면 그 달이 「발행이 적었다」로
 *   읽힌다. 첫 달·끝 달이 온전한지 **날짜로** 확인하고 아니면 뺀다.
 * ⚠ 앞날(`forward`)은 **안 싣는다** — 그 블록의 `iss` 가 전부 0 이다(실측). 만기만 있는
 *   달을 순발행 막대로 그리면 「대량 순상환」이라는 없는 사실이 선다.
 *
 * ⚠ 이 자는 **덤프를 읽는 둘째 자리**다(정본은 `apps/web/lib/calendar.ts`). 거기로 옮기는
 *   일을 **통합자에게 큐에 넣었다** — 그 파일은 이 일꾼의 것이 아니다.
 */

const SUPPLY_FILE = 'public/data/cal_supply.json'
/** 뜨는 법 — 없을 때 화면이 적는 글자. */
export const SUPPLY_HOWTO = 'python scripts/dump_cal_supply.py --write'
/** 이 판이 보는 계열 — 국고채 하나다. */
const SERIES = '국고'
/** 억원 → 조원. 1조 = 10,000억(위 ★★★ 의 두 갈래 유도). */
const EOK_PER_JO = 10_000

type RealizedRow = {date: string; series: string; iss: number | null; mat: number | null; net: number | null}
type SupplyDump = {asof?: string; realized?: RealizedRow[]; source?: {table?: string}}

/** 한 달 — 조원. 목업의 막대 하나가 이 줄이다. */
export type NetMonth = {
  id: string
  /** `9월` — 가로축 이름표. */
  label: string
  /** 발행(+) — 영선 위 막대. */
  issJo: number
  /** 상환 + 바이백(−) — 영선 아래 막대. **부호를 음수로** 담는다. */
  matJo: number
  /** 순발행 — 검은 표식과 값 이름표. */
  netJo: number
  /** 그 달에 덮인 영업일 수 — 말풍선이 적는다(온전함의 근거). */
  days: number
}

export type NetIssuance = {
  months: NetMonth[]
  asof: string | null
  table: string | null
}

/** 국고 하루 — 발행·만기 **억원**. 카드 달력의 「만기 상환」 카드가 이것을 쓴다. */
export type KtbDay = {date: string; issEok: number | null; matEok: number | null}

/**
 * `from`~`to` 사이의 국고 일별 발행·만기.
 *
 * ★ 카드 달력은 **지난 날의 만기만** 세울 수 있다 — 덤프의 앞날 블록(`forward`)은 달
 *   묶음이고 날짜가 없다(그리고 `iss` 가 전부 0 이다) ⇒ 다음 주 칸에 만기 카드가 안 선다.
 *   그것이 **사실**이고, 0 으로 채우면 「다음 주에 만기가 없다」는 없는 예보가 된다.
 */
export function ktbDaily(from: string, to: string): KtbDay[] {
  const d = readSupply()
  if (d == null) return []
  return (d.realized ?? [])
    .filter((r) => r.series === SERIES && r.date >= from && r.date <= to)
    .map((r) => ({date: r.date, issEok: r.iss, matEok: r.mat}))
    .sort((a, b) => a.date.localeCompare(b.date))
}

/** 덤프를 읽는다. 아직 안 돌렸으면 `null` — **답**이고 고장이 아니다. */
function readSupply(): SupplyDump | null {
  let text: string
  try {
    text = fs.readFileSync(path.join(process.cwd(), SUPPLY_FILE), 'utf8')
  } catch (e) {
    const code = (e as NodeJS.ErrnoException)?.code
    if (code === 'ENOENT' || code === 'ENOTDIR') return null
    throw e // 권한·I/O 는 삼키지 않는다 — 삼키면 화면이 조용히 빈칸으로 선다
  }
  return JSON.parse(text) as SupplyDump
}

/** `2026-09` → `9월`. 해가 바뀌면 해를 같이 적는다(두 해가 한 축에 설 수 있다). */
function monthLabel(ym: string, withYear: boolean): string {
  const [y, m] = ym.split('-')
  const mm = String(Number(m))
  return withYear ? `${y.slice(2)}-${mm}월` : `${mm}월`
}

/** 그 달의 마지막 날(`2026-09` → 30). */
function lastDom(ym: string): number {
  const [y, m] = ym.split('-').map(Number)
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
}

/**
 * 국고 월간 발행·상환·순발행 — **온전한 달만**.
 *
 * ★ 「온전한 달」의 자 = 그 달의 **1일 이전**과 **마지막 날 이후**를 덤프가 덮는가.
 *   영업일만 오므로 날짜가 꼭 1 과 말일일 수는 없다 ⇒ 덤프의 처음·끝 날짜와 달의
 *   두 끝을 견준다(첫 줄이 9/1 이면 9월은 온전하다).
 */
export function netIssuance(): NetIssuance | null {
  const d = readSupply()
  if (d == null) return null
  const rows = (d.realized ?? []).filter((r) => r.series === SERIES && r.date)
  if (rows.length === 0) return null

  const dates = rows.map((r) => r.date).sort()
  const first = dates[0]
  const last = dates[dates.length - 1]

  const bag = new Map<string, {iss: number; mat: number; net: number; days: number}>()
  for (const r of rows) {
    const ym = r.date.slice(0, 7)
    const cur = bag.get(ym) ?? {iss: 0, mat: 0, net: 0, days: 0}
    //   ⚠ `null` 은 **안 더한다** — 0 으로 더하면 「그날 0 이었다」가 된다.
    if (r.iss != null) cur.iss += r.iss
    if (r.mat != null) cur.mat += r.mat
    if (r.net != null) cur.net += r.net
    cur.days += 1
    bag.set(ym, cur)
  }

  const months: NetMonth[] = []
  const yms = [...bag.keys()].sort()
  const years = new Set(yms.map((x) => x.slice(0, 4)))
  for (const ym of yms) {
    //   온전함 — 달의 두 끝을 덤프가 덮나.
    const coversStart = first <= `${ym}-01`
    const coversEnd = last >= `${ym}-${String(lastDom(ym)).padStart(2, '0')}`
    if (!coversStart || !coversEnd) continue
    const v = bag.get(ym) as {iss: number; mat: number; net: number; days: number}
    months.push({
      id: ym,
      label: monthLabel(ym, years.size > 1),
      issJo: v.iss / EOK_PER_JO,
      //   상환은 **아래로** 간다 ⇒ 부호를 음수로 담는다(그림이 다시 부호를 안 뒤집는다).
      matJo: -v.mat / EOK_PER_JO,
      netJo: v.net / EOK_PER_JO,
      days: v.days,
    })
  }
  return {months, asof: d.asof ?? null, table: d.source?.table ?? null}
}
