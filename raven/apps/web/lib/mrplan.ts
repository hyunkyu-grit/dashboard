import fs from 'node:fs'
import path from 'node:path'
import { toSampleSigma } from '@/lib/scan'

/* MR 계획면의 자료 모양 — **읽기만 한다.**
 *
 * 왜 파일인가: `/api/mr/plan` 은 **노브를 사실상 안 받는다**(조건이 서버에 박혀 응답에
 * 실려 온다) ⇒ 덤프로 족하다. 사용자가 돌리는 화면은 **MR 전략실**(`/api/mr/strategy`,
 * 노브 열 개)이고 그건 라이브 프록시로 간다.
 *
 * ★ **셈이 사는 자리는 저쪽이다** — `backend/app/main.py::_mr_leg` → `mrbacktest.simulate`.
 *   그 함수는 `/strategy`·`/book`·`/optimize`·`/plan` **넷이 공유**한다. 스프레드 손익을
 *   여기서 다시 셈하면 같은 전략의 성적이 두 자리에서 갈린다 — **두 번째 판본 금지.**
 *
 * ★ **기준일이 셋이다**(`asof.bss`·`fut`·`irs`). 화면이 날짜 하나로 묶으면 나머지가
 *   거짓말이 된다(`CLAUDE.md` §덤프는 같은 날이 아니다).
 *
 * ★ **돈은 만원**(덤프가 원에서 바꿨다) · **수준·밴드·캐리는 bp**. 화면이 또 나누지 않는다.
 */

/** 다리 하나 — 「긴 쪽 / 짧은 쪽」의 수준. */
export type MrLeg = { name: string; v: number | null }

/** 밴드를 지나면 치는 자리. `reached` 는 **오늘 이미 닿았나**다. */
export type MrTrigger = {
  dir: number
  side: string
  level: number | null
  /** 방향 이름 — 「플래트너」·「스티프너」. */
  short: string
  /** 그 방향으로 칠 때 두 다리를 어떻게 잡나. */
  legs: string
  /** 지금 값에서 그 문턱까지. 음수면 **이미 지났다**. */
  gap: number | null
  reached: boolean
}

/** 한 방향의 **진입·청산·손절** 세 자리. */
export type MrLevel = {
  dir: number
  side: string
  short: string
  legs: string
  entry: number | null
  exit: number | null
  stop: number | null
  entryGap: number | null
  entryReached: boolean
}

export type MrPerf = {
  from: string
  to: string
  days: number | null
  /** **만원.** */
  totalPnl: number | null
  maxDrawdown: number | null
  winRate: number | null
  numTrades: number | null
  calmar: number | null
  cdarRatio: number | null
  ddEpisodes: number | null
  /** 손익을 넷으로 가른 것 — 전부 **만원**. */
  split: Record<string, number | null>
}

export type MrCarryRoll = {
  horizonY: number | null
  /** 전부 **bp**. */
  carryBp: number | null
  rollBp: number | null
  thetaBp: number | null
  costBp: number | null
  /** 방향마다 「수렴으로 벌 bp − 캐리·롤로 낼 bp = 남는 bp」. */
  byDir: { dir: number; short: string; convergeBp: number | null; carryRollBp: number | null; netBp: number | null }[]
}

export type MrPlanRow = {
  rank: number | null
  id: string
  label: string
  kind: string
  defn: string
  /** 수준의 단위 — 거의 `bp`. */
  unit: string
  asof: string
  v: number | null
  d1: number | null
  dUnit: string
  ma: number | null
  upper: number | null
  lower: number | null
  z: number | null
  pctB: number | null
  width: number | null
  /** ⚠ 거짓이면 **엔진 근사**다 — 실가격이 아니다. 화면이 그 사실을 적는다. */
  real: boolean
  state: { kind?: string; days?: number }
  /** 격자가 고른 조건. `cells` 는 **그 격자의 칸 수** — 화면이 「144칸 중 1위」를 적을 때
   *  이 수를 읽는다(손으로 적으면 격자가 바뀐 날 한 자리가 조용히 낡는다). */
  cond: {
    lookback?: number
    entryZ?: number
    exitZ?: number
    stopZ?: number
    entryMode?: string
    cells?: number
  }
  legs: MrLeg[]
  levels: MrLevel[]
  triggers: MrTrigger[]
  triggerBlocked: string | null
  /** 늘 `null` 이다 — 계획면은 북을 안 읽는다(덤프의 `absent` 가 그 사실을 적는다). */
  position: unknown | null
  perf1y: MrPerf | null
  carryRoll: MrCarryRoll | null
}

export type MrWatch = {
  id: string
  label: string
  n: number | null
  outLow: number | null
  outHigh: number | null
  reentry: number | null
  inside: number | null
  meanAbsZ: number | null
  meanPctB: number | null
  peak: { id: string; label: string; z: number | null } | null
  asof: string
  stale: number | null
}

export type MrPlan = {
  generated: string
  today: string
  /** **셋이다.** 하나로 묶지 않는다. */
  asof: { bss?: string; fut?: string; irs?: string }
  unitMoney: string
  source: { table: string; engine: string }
  params: {
    span: string
    months: number | null
    rankKey: string
    costBp: number | null
    /** DV01 기준 명목 — **만원/bp**. */
    notionalManPerBp: number | null
    carry: boolean
  }
  total: number | null
  done: number | null
  pending: number | null
  rows: MrPlanRow[]
  watch: MrWatch | null
  excluded: unknown[]
  absent: { id: string; label: string; reason: string }[]
}

export const MR_PLAN_FILE = 'public/data/mr_plan.json'
export const MR_PLAN_HOWTO = 'python scripts/dump_mr_plan.py --write'

/* ⚠ 파일이 없는 것은 **예외가 아니다.** 덤프를 아직 안 뜬 PC 에서는 정상이다. */
export function readMrPlan(): MrPlan | null {
  const file = path.join(process.cwd(), MR_PLAN_FILE)
  let text: string
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch {
    return null
  }
  const d = JSON.parse(text) as MrPlan
  /* 모양만 본다. 수를 고치거나 빈 자리를 메우지 않는다. */
  if (!Array.isArray(d.rows) || !d.source || !d.params) return null
  /*  ★★★ **σ 규약을 여기서 한 번 옮긴다** (DEFS-LOCK D2, 2026-11-12).
      저쪽은 모집단 σ(ddof=0)로 z·%B 를 내고 RV 쪽은 표본 σ(ddof=1)다 — 한 화면이 두 z 를
      나란히 적고 있었다(`EXPLORE_SPEC.md` Step 3 §B). 까닭·식·안 옮기는 것 목록은
      `lib/scan.ts` 의 §σ 규약 머리에.
      ⚠ **창이 줄마다 다르다** — 격자가 고른 `cond.lookback` 이다. 그래서 줄마다 옮긴다.
      ⚠ `triggers`·`state`·`levels`(진입·청산·손절)는 **손대지 않는다** — 엔진이 체결을
        판정한 선이다. 그 사실은 화면의 라벨·tooltip 이 적는다(D3). */
  const rows = d.rows.map((r) => {
    const w = r.cond?.lookback
    if (typeof w !== 'number') return r
    const b = toSampleSigma(r, w)
    return { ...r, z: b.z, pctB: b.pctB, width: b.width, upper: b.upper, lower: b.lower }
  })
  return { ...d, rows }
}

/**
 * 기준일 셋을 **글자 하나**로 — 같으면 하나, 다르면 셋을 다 적는다.
 *
 * ⛔ 늘 하나로 묶지 않는다. 날짜가 **진짜로 다른 날**이 있고(원천 셋이 각자 찬다),
 *   그때 하나만 적으면 나머지 둘이 거짓말이 된다.
 */
export function asofText(a: MrPlan['asof']): string {
  const vals = [a.bss, a.fut, a.irs].filter(Boolean) as string[]
  const uniq = [...new Set(vals)]
  if (uniq.length === 0) return ''
  if (uniq.length === 1) return uniq[0] as string
  return `BSS ${a.bss ?? '-'} · 선물 ${a.fut ?? '-'} · IRS ${a.irs ?? '-'}`
}
