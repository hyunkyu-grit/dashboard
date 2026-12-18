import fs from 'node:fs'
import {missingKey} from './calfmt'
import path from 'node:path'

/* 국고채 발행 통계의 자료 모양 — **읽기만 한다.**
 *
 * [OWNER 2026-11-10] 「국고채 발행 통계도 **캘린더로** 가야하고」.
 *
 * ★ 원천은 **한 표**(`infomax_API.ktb_auction_result`)이고 SQL 만 쓴다 ⇒ 덤프로 뜬다.
 *   이 레인은 `:8200` 이 필요 없다.
 *
 * ★★★ **구분마다 실리는 열이 다르다**(실측 최근 1년):
 *   · 경쟁        응찰률·낙찰금리·부분낙찰률 **다 있다** · 기관수 **없다**
 *   · 비경쟁Ⅱ·Ⅲ   금액과 기관수만 — 응찰 강도가 **없다**
 *   · 교환        거의 빈 칸 · **만기물도 비어 있다**
 *   ⇒ 한 표에 다 넣고 0 으로 채우면 「응찰률 0배」 같은 **거짓**이 생긴다.
 *     응찰 강도 표는 **경쟁입찰만** 세우고, 무엇이 비는지는 `absent` 가 이름으로 적는다.
 */

/** 경쟁입찰 한 회 — 금액은 **억원**, 금리는 **%**. */
export type AuctionRow = {
  date: string
  /** 교환 등은 **비어 있다**(원천이 안 준다). */
  tenor: string | null
  name: string
  offered: number | null
  bid: number | null
  /**
   * 응찰률 — 원천이 **%** 로 준다(303.0 = 3.03배). **배수로 바꾸지 않는다** —
   * 바꾸면 v2 화면과 수가 갈린다.
   */
  bidToCover: number | null
  stopYield: number | null
  lowYield: number | null
  highYield: number | null
  /** 꼬리에서 얼마나 잘렸나. **100 이면 그 가격에 다 받았다.** */
  partial: number | null
}

export type IssuanceGroup = { tenor: string; amount: number | null; times: number }
export type IssuanceKind = { kind: string; times: number; amount: number | null }

export type Issuance = {
  generated: string
  today: string
  asof: string
  unit: string
  year: string
  source: { table: string; rows: number; dates: number; min: string; max: string }
  recent: AuctionRow[]
  byTenor: IssuanceGroup[]
  byKind: IssuanceKind[]
  absent: { id: string; label: string; reason: string }[]
}

export const ISSUANCE_FILE = 'public/data/issuance.json'
export const ISSUANCE_HOWTO = 'python scripts/dump_issuance.py --write'

/* ⚠ 파일이 없는 것은 **예외가 아니다.** 덤프를 아직 안 뜬 PC 에서는 정상이다. */
/**
 * **화면이 읽는 열쇠 전부.** 하나라도 없으면 리더가 「없음」(`null`)을 돌린다.
 *
 * ★★★ 형 **바로 옆**에 둔다 — 칸을 더하면서 이 줄을 안 고치면, 다음 덤프 주기까지
 *   화면이 죽는다(2026-11-24 실측: 본 체크아웃의 `cal/moef` 가 그래서 500 이었다).
 * ⚠ 「값이 `null`」과 「열쇠가 없음」은 다르다 — 앞엣것은 답이고 뒤엣것만 막는다.
 */
export const ISSUANCE_KEYS = [
  'generated',
  'asof',
  'unit',
  'year',
  'source.table',
  'recent.[].date',
  'recent.[].tenor',
  'byTenor.[].tenor',
  'byTenor.[].amount',
  'byTenor.[].times',
  'byKind',
] as const

export function readIssuance(): Issuance | null {
  const file = path.join(process.cwd(), ISSUANCE_FILE)
  let text: string
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch {
    return null
  }
  let d: Issuance
  try {
    d = JSON.parse(text) as Issuance
  } catch {
    //  깨진 파일도 「없음」이다 — 화면이 안내를 그린다.
    return null
  }
  return missingKey(d, ISSUANCE_KEYS) == null ? d : null
}
