import fs from 'node:fs'
import path from 'node:path'

/* PD 인수 보정의 자료 모양 — **읽기만 한다.**
 *
 * [OWNER 2026-11-10] 「국고채권에서 **은행이랑 금융투자가 40 60 정도를 PD로 소화**함」.
 *
 * 현물 표(`ktb_investor`)는 **유통시장만** 담는다(주체 합이 0 인 완결 회계 · 실측 96.8%).
 * 입찰에서 **받은** 물량이 없으니 PD 인 금융투자·은행은 **푸는 쪽만** 보여 늘 순매도처럼
 * 선다. 공급을 더해 줘야 그 줄이 뜻을 가진다.
 *
 * ★ 셈은 전부 덤프(`scripts/dump_flow_pd.py`)가 한다 — 누적까지. 화면은 고르고 서식만 입힌다.
 * ★ 산술의 정본은 v2 `backend/app/{ktb_issuance,flow}.py` 다 — **두 번째 판본 금지.**
 */

/** 하루 한 줄 — 전부 **억원**. */
export type FlowPdRow = {
  date: string
  /** 그날 발행시장 공급(경쟁+비경쟁−매입). 입찰이 없는 날은 0. */
  supply: number | null
  /** 유통시장 순매수 — 받은 쪽이 안 보이는 수. */
  fiFlow: number | null
  bkFlow: number | null
  /** 공급 중 그 주체 몫(배분 가정). */
  fiTake: number | null
  bkTake: number | null
  /** 유통 + 받은 것 = **보정 후**. */
  fiAdj: number | null
  bkAdj: number | null
  /** 창 안 누적 — 이 질문의 답은 **누적에서만** 보인다. */
  fiCum: number | null
  fiAdjCum: number | null
  bkCum: number | null
  bkAdjCum: number | null
}

/**
 * **가정과 사실을 가르는 칸** [OWNER 2026-10-20].
 *
 * 「둘이 나눠 받는다」는 **제도**이고, 「60」은 **가정**이다 — 누가 얼마를 받았는지는
 * 공표되지 않는다. 화면은 이 둘을 **갈라 적어야** 한다. 섞어 적으면 가정이 사실로 읽힌다.
 */
export type FlowPdBasis = {
  split: { value: string; kind: string; why: string }
  share: { value: number; kind: string; why: string; owner: string }
  supplyDefn: string
}

export type FlowPd = {
  generated: string
  today: string
  asof: string
  unit: string
  window: number
  from: string
  to: string
  source: { cash: string; auction: string; engine: string }
  basis: FlowPdBasis
  counted: { days: number; cashDays: number; auctionDays: number; pending: number }
  /** 교환 입찰의 상쇄가 깨진 날 — **비어 있어야** 공급 셈이 안전하다. */
  exchangeGap: Record<string, number>
  rows: FlowPdRow[]
  absent: { id: string; label: string; reason: string }[]
}

export const FLOW_PD_FILE = 'public/data/flow_pd.json'
export const FLOW_PD_HOWTO = 'python scripts/dump_flow_pd.py --write'

/* ⚠ 파일이 없는 것은 **예외가 아니다.** 덤프를 아직 안 뜬 PC 에서는 정상이다. */
export function readFlowPd(): FlowPd | null {
  const file = path.join(process.cwd(), FLOW_PD_FILE)
  let text: string
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch {
    return null
  }
  const d = JSON.parse(text) as FlowPd
  if (!Array.isArray(d.rows) || !d.basis || !d.source) return null
  return d
}
