/* v2 상품 카탈로그와 기준일 — **읽기만 한다.** 서버에서만 부른다.
 *
 * 왜 한 자리인가: 시뮬레이션과 백테스트가 **같은 목록**을 쓴다. 두 벌을 두면 한 벌이
 * 반드시 낡는다(이 리포가 사삿본으로 여러 번 겪은 그것).
 *
 * ⚠ **클라이언트에서 부르지 마라** — 이 모듈은 `:8200` 을 서버에서 친다. 브라우저가
 *   직접 치면 CORS·오리진을 브라우저가 알아야 한다. 화면이 쓸 것은 BFF(`/api/v2/…`)다.
 */

const UPSTREAM = process.env.ARGUS_V2_BASE ?? 'http://127.0.0.1:8200'

/** 카탈로그 한 줄. `kind` 는 **갈래**(outright·spread·fly·cashbond·assetswap·futures…). */
export type V2Instrument = {
  id: string
  label: string
  kind: string
  /** 지표물인가 — 데스크가 치는 것이 거의 그쪽이라 먼저 세운다. */
  key: boolean
}

/**
 * 상품 카탈로그 — **갈래별로 묶여** 온다(`{outright:[…], spread:[…], …}`).
 * 평평하게 펴되 **갈래를 잃지 않는다** — 「3Y」가 아웃라이트인지 현물채인지 못 가르면
 * 엉뚱한 것을 친다. 실측 2026-11-10: 여덟 갈래 · **281개**.
 */
export async function fetchCatalog(): Promise<V2Instrument[]> {
  const r = await fetch(`${UPSTREAM}/api/instruments`, {
    signal: AbortSignal.timeout(30_000),
    cache: 'no-store',
    headers: { accept: 'application/json' },
  })
  if (!r.ok) throw new Error(`상품 목록을 못 받았어요 (${r.status})`)
  const d = (await r.json()) as Record<string, { id: string; label?: string; key?: boolean }[]>
  const out: V2Instrument[] = []
  for (const [kind, list] of Object.entries(d)) {
    if (!Array.isArray(list)) continue
    for (const x of list) {
      if (!x?.id) continue
      out.push({ id: x.id, label: x.label ?? x.id, kind, key: Boolean(x.key) })
    }
  }
  out.sort((a, b) => Number(b.key) - Number(a.key))
  return out
}

/**
 * 시세의 **마지막 관측일**. 우리 달력의 「오늘」이 아니다.
 *
 * ⛔ 실측 2026-11-10: 오늘(11-10)을 기준일로 보냈더니 엔진이
 *   「2026-11-10 is after the last observation (2026-11-09)」로 거절했다.
 *   ⇒ ★ **날짜를 지어내지 마라.** 못 받으면 `null` 을 주고 화면이 그 사실을 적는다.
 */
export async function lastObservation(): Promise<string | null> {
  try {
    const r = await fetch(`${UPSTREAM}/api/market-data/range`, {
      signal: AbortSignal.timeout(30_000),
      cache: 'no-store',
      headers: { accept: 'application/json' },
    })
    if (!r.ok) return null
    const d = (await r.json()) as { max_date?: string }
    return d.max_date ?? null
  } catch {
    return null
  }
}
