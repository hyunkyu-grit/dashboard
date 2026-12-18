/* 레거시(sauron-v2) 응답 타입 — **손으로 적은 거울이다.**
 *
 * ⚠ 이건 임시다. 레거시 라우트 56개가 전부 `-> dict` 라 OpenAPI 스키마가 없고,
 * sauron-v2 프런트는 이 거울을 **999줄** 손으로 적고 있다. 필드명 하나가 바뀌면
 * 런타임에만 터진다.
 *
 * 단계 3 에서 레거시에 `response_model` 을 붙이고 `@hey-api/openapi-ts` 로 생성해 이 파일을
 * 지운다. 그때까지는 **쓰는 것만** 적는다 — 999줄을 또 베끼면 같은 병을 하나 더 만든다.
 */

export type Freshness = {
  table: string
  asof: string
  ageBusinessDays: number
  /** current(0) · behind(1) · stale(2+) — KR 영업일 기준. 요청마다 서버가 다시 잰다. */
  level: 'current' | 'behind' | 'stale'
}

export type UniverseRow = {
  id: string
  label: string
  kind: 'govt' | 'credit' | 'bss' | 'futures' | 'futuresswap'
  unit: string
  /** 수준. **색을 입히지 않는다** — 색은 변화의 것이다. */
  now: number | null
  /** 변화분(bp). 여기에만 방향색이 붙는다. */
  deltas: { d1: number | null; mtd: number | null; ytd: number | null }
  basisValues: { d1: number | null; mtd: number | null; ytd: number | null }
  /** 1년 레인지 안의 자리. 주간 리포트 [A] 의 「백분위」가 이것. */
  range1y: { min: number; max: number; avg: number; pct: number } | null
  sortKey: number[]
  quoted: boolean
  movePct: number | null
  key: boolean
}

/** 왜 비었는지를 **이름으로** 말하는 계약. 화면이 「그냥 빈 칸」을 그리지 않게 한다. */
export type Absent = { id: string; label: string; reason: string }

export type Universe = {
  asof: string
  rows: UniverseRow[]
  sources: Record<string, Freshness>
  absent: Absent[]
}

export class UpstreamDown extends Error {}

/** 서버 컴포넌트에서 부른다. 실패를 삼키지 않는다 — 화면이 「모름」을 그려야 하므로. */
export async function v2<T>(path: string, init?: RequestInit): Promise<T> {
  const base = process.env.ARGUS_V2_BASE ?? 'http://127.0.0.1:8200'
  const r = await fetch(`${base}/api/${path}`, {
    ...init,
    cache: 'no-store',
    signal: AbortSignal.timeout(60_000),
    headers: { accept: 'application/json' },
  }).catch(() => {
    throw new UpstreamDown(path)
  })
  if (!r.ok) throw new UpstreamDown(`${path} ${r.status}`)
  return (await r.json()) as T
}
