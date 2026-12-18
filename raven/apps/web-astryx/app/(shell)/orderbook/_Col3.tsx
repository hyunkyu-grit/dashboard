/* 오른쪽 단 — **고른 종목**. ① Depth 사다리 ② All Quotes(하루 전체) ③ Intraday.
 *
 * ★ 세 판 다 머리에 **종목 이름과 만기**를 적는다 — 고른 것이 바뀌었는지 눈으로 알아야 한다.
 * ★ Depth 는 **TTL 안에 살아 있는 호가**의 금리 레벨별 건수다. 사이즈 합은 **문면에 적힌
 *   것만**(`sizeSource` 가 stated·implied·oddlot·bare) — 기본값은 수가 아니라 상수라 안 센다.
 * ★ All Quotes 는 하루 전체이고 `atMp`·`noLevel` 도 **보인다**(순위에만 안 든다) — 「값 없는
 *   호가가 있었다」는 사실이 트레이더에게 쓸모가 있다.
 * ★ 줄 높이 — Depth 24 · All Quotes 26 [목업 2026-11-24].
 */
import {VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Panel} from '@/src/ui/shell/Panel'
import {GridTable, useBoxH, useRows, type GridCol} from './_Grid'
import {Cell, NA, SideBar, SideDot, ageInk, ageText, num, quoteTip} from './_fmt'
import type {Book, Issue, Quote} from './_types'

export const DEPTH_ROW_H = 24
export const ALL_ROW_H = 26
export const HEAD_H = 26

function head(iss: Issue | null): string {
  if (iss == null) return 'no issue selected'
  return `${iss.short ?? iss.code}, ${iss.maturity ?? 'maturity unknown'}`
}

/* ── Depth ─────────────────────────────────────────────────────────────────── */

type Lvl = {y: number; nb: number; no: number; sb: number | null; so: number | null}

export function Depth({book, iss}: {book: Book; iss: Issue | null}) {
  const live = book.quotes.filter(
    (q) => q.kind === 'quote' && q.code === iss?.code && q.ageSec <= book.ttlSec
      && q.y != null,
  )
  const m = new Map<number, Lvl>()
  for (const q of live) {
    const y = q.y as number
    const r = m.get(y) ?? {y, nb: 0, no: 0, sb: null, so: null}
    const sz = q.sizeEok ?? null
    if (q.side === 'BID') {
      r.nb += 1
      if (sz != null) r.sb = (r.sb ?? 0) + sz
    } else if (q.side === 'OFFER') {
      r.no += 1
      if (sz != null) r.so = (r.so ?? 0) + sz
    }
    m.set(y, r)
  }
  const rows = [...m.values()].sort((a, b) => a.y - b.y)
  const n = useRows('ob-depth', DEPTH_ROW_H, HEAD_H, 7)
  const shown = rows.slice(0, n)
  const mx = Math.max(1, ...rows.map((r) => Math.max(r.nb, r.no)))
  const bestBid = iss?.bestBidY ?? null
  const bestOffer = iss?.bestOfferY ?? null

  const cols: GridCol[] = [
    {key: 'bids', header: '매수호가', align: 'end',
     cell: (r: Lvl) => (
       <>
         {r.sb == null ? null : (
           <Text hasTabularNumbers type="supporting">{`${num(r.sb, 0)}억`}</Text>
         )}
         <Text hasTabularNumbers>{r.nb || NA}</Text>
         <SideBar v={r.nb} max={mx} side="bid" w={40} />
       </>
     )},
    {key: 'y', header: '금리', w: 96, align: 'center',
     cell: (r: Lvl) => (
       <>
         <Text hasTabularNumbers>{r.y.toFixed(3)}</Text>
         {/*  ★ 락이면 **한 줄에 둘 다** 선다 — 먼저 걸린 쪽만 적으면 「best bid 가 없다」로
           *    읽힌다(실측 11-24 오늘 책: 3.590 에 둘이 같이 섰는데 「best offer」만 섰다). */}
         {r.y === bestOffer && r.y === bestBid ? (
           <Text type="supporting" color="secondary">lock, both sides</Text>
         ) : r.y === bestOffer ? (
           <Text type="supporting" color="secondary">best offer</Text>
         ) : r.y === bestBid ? (
           <Text type="supporting" color="secondary">best bid</Text>
         ) : null}
       </>
     )},
    {key: 'offers', header: '매도호가',
     cell: (r: Lvl) => (
       <>
         <SideBar v={r.no} max={mx} side="offer" w={40} />
         <Text hasTabularNumbers>{r.no || NA}</Text>
         {r.so == null ? null : (
           <Text hasTabularNumbers type="supporting">{`${num(r.so, 0)}억`}</Text>
         )}
       </>
     )},
  ]
  const tip = (r: Lvl) =>
    `At ${r.y.toFixed(3)}% there ${r.nb === 1 ? 'is 1 bid' : `are ${r.nb} bids`}` +
    `${r.sb == null ? ' with no size stated' : `, ${r.sb} 억 stated`} and ` +
    `${r.no === 1 ? '1 offer' : `${r.no} offers`}` +
    `${r.so == null ? ' with no size stated' : `, ${r.so} 억 stated`}.`

  return (
    <Panel
      id="ob-depth"
      title={`호가 깊이 · ${head(iss)}${rows.length > shown.length ? ` · ${rows.length - shown.length} more` : ''}`}
      source={`live book, quotes younger than ${Math.round(book.ttlSec / 60)} min${iss?.lock ? ' · Lock' : ''}`}
      info="One row per yield level. The bar length is the number of quotes at that level; stated size is added beside the count only when a dealer gave it."
      fill
    >
      {iss == null ? (
        <Text type="supporting" color="secondary">
          Select an issue in Consensus, the ranking or the treemap.
        </Text>
      ) : rows.length === 0 ? (
        <Text type="supporting" color="secondary">
          This issue has no live quote in the book.
        </Text>
      ) : (
        <GridTable cols={cols} rows={shown} rowH={DEPTH_ROW_H} headH={HEAD_H}
                   rowKey={(r) => r.y.toFixed(3)} rowTip={tip} />
      )}
    </Panel>
  )
}

/* ── All Quotes ────────────────────────────────────────────────────────────── */

const SIDE_TEXT: Record<string, string> = {BID: 'Bid', OFFER: 'Offer', SWAP: 'Swap'}

function sideLabel(q: Pick<Quote, 'side' | 'kind'>): string {
  const base = q.side ? SIDE_TEXT[q.side] : 'No side'
  if (q.kind === 'noLevel') return `${base}, no level`
  if (q.kind === 'atMp') return `${base} at MP`
  if (q.kind === 'axe') return `${base}, axe`
  if (q.kind === 'inquiry') return `${base}, enquiry`
  return base
}

export function AllQuotes({
  book,
  iss,
  bodyW,
}: {
  book: Book
  iss: Issue | null
  bodyW: number
}) {
  const rows = book.quotes
    .filter((q) => q.code === iss?.code)
    .sort((a, b) => (a.t < b.t ? 1 : -1))
  const n = useRows('ob-all', ALL_ROW_H, HEAD_H, 9)
  const shown = rows.slice(0, n)
  const wide = bodyW >= 440
  const all: GridCol[] = [
    {key: 't', header: '시각', w: 62,
     cell: (q: Quote) => (
       <Cell ink={ageInk(q.ageSec, book.ageSteps)}>{q.t}</Cell>
     )},
    {key: 'dealer', header: '딜러',
     cell: (q: Quote) => (
       <Cell ink={ageInk(q.ageSec, book.ageSteps)} mono={false}>{q.dealer ?? NA}</Cell>
     )},
    {key: 'side', header: '방향', w: 100,
     cell: (q: Quote) => (
       <>
         <SideDot side={q.side ?? null} />
         <Text textWrap="nowrap" type="supporting">{sideLabel(q)}</Text>
       </>
     )},
    {key: 'y', header: '금리', w: 58, align: 'end',
     cell: (q: Quote) => (
       <Cell ink={ageInk(q.ageSec, book.ageSteps)}>{num(q.y, 3)}</Cell>
     )},
    {key: 'vc', header: '컨센서스 대비', w: 100, align: 'end',
     cell: (q: Quote) => (
       <Cell ink={ageInk(q.ageSec, book.ageSteps)}>{num(q.vsConsBp, 1, true)}</Cell>
     )},
    {key: 'sz', header: 'Size 억', w: 52, align: 'end',
     cell: (q: Quote) => (
       <Cell ink={ageInk(q.ageSec, book.ageSteps)}>{q.sizeEok == null ? NA : num(q.sizeEok, 0)}</Cell>
     )},
    {key: 'age', header: '경과', w: 42, align: 'end',
     cell: (q: Quote) => (
       <Cell ink={ageInk(q.ageSec, book.ageSteps)}>{ageText(q.ageSec)}</Cell>
     )},
  ]
  const cols = all.filter((c) => wide || c.key !== 'vc')
  return (
    <Panel
      id="ob-all"
      title={`전체 호가 · ${head(iss)}${rows.length > shown.length ? ` · ${rows.length - shown.length} more` : ''}`}
      source="하루 전체 · 최신 먼저"
      info="Every message for this issue today, including quotes with a side but no level and quotes made at MP. Those two are shown but never ranked."
      fill
    >
      {iss == null ? (
        <Text type="supporting" color="secondary">Select an issue to see its quotes.</Text>
      ) : rows.length === 0 ? (
        <Text type="supporting" color="secondary">No message for this issue today.</Text>
      ) : (
        <GridTable cols={cols} rows={shown} rowH={ALL_ROW_H} headH={HEAD_H}
                   rowKey={(q) => String(q.id)} rowTip={quoteTip} />
      )}
    </Panel>
  )
}

/* ── Intraday ──────────────────────────────────────────────────────────────── */

export function Intraday({book, iss}: {book: Book; iss: Issue | null}) {
  const s = iss ? book.intraday[iss.code] : undefined
  const H = useBoxH('ob-intra', 150)
  const W = 540
  const PAD = {l: 44, r: 8, t: 10, b: 18}
  const vals = s
    ? [...s.bid, ...s.offer, ...s.cons, s.mp].filter((v): v is number => v != null)
    : []
  const lo = vals.length ? Math.min(...vals) - 0.01 : 0
  const hi = vals.length ? Math.max(...vals) + 0.01 : 1
  const xs = (i: number) =>
    PAD.l + (i / Math.max(1, (s?.t.length ?? 1) - 1)) * (W - PAD.l - PAD.r)
  const ys = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo || 1)) * (H - PAD.t - PAD.b)
  const step = (arr: (number | null)[]) => {
    const out: string[] = []
    let prev: number | null = null
    arr.forEach((v, i) => {
      if (v == null) return
      if (prev != null) out.push(`L${xs(i)},${ys(prev)}`)
      out.push(`${out.length ? 'L' : 'M'}${xs(i)},${ys(v)}`)
      prev = v
    })
    return out.join(' ')
  }
  return (
    <Panel
      id="ob-intra"
      title={`장중 · ${head(iss)}`}
      /*  ★ 머리 글이 길면 **두 줄이 되어 몸통이 16px 줄고** 그만큼 넘친다(실측 11-24).
       *    긴 설명은 ⓘ 로 옮기고 머리는 한 줄에 드는 만큼만 적는다. */
      source={`09:00–${book.bookAt} · 1-min steps`}
      info="The series is rebuilt by replaying the book minute by minute from 09:00. Best bid and best offer follow the same 30-minute book rules. The consensus line is the bucket shift applied to this issue's MP."
      fill
    >
      {iss == null ? (
        <Text type="supporting" color="secondary">
          Select an issue to see its intraday path.
        </Text>
      ) : s == null ? (
        <Text type="supporting" color="secondary">
          No intraday series for this issue; only benchmarks and prior benchmarks carry one.
        </Text>
      ) : (
        <VStack gap={1}>
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img"
               aria-label="Intraday best bid, best offer and consensus">
            {s.mp == null ? null : (
              <line x1={PAD.l} x2={W - PAD.r} y1={ys(s.mp)} y2={ys(s.mp)}
                    stroke="currentColor" strokeOpacity={0.4} strokeDasharray="4 3" />
            )}
            {s.cons[0] == null ? null : (
              <line x1={PAD.l} x2={W - PAD.r} y1={ys(s.cons[0] as number)}
                    y2={ys(s.cons[0] as number)} stroke="currentColor" strokeWidth={1.4} />
            )}
            <path d={step(s.bid)} fill="none" stroke="var(--color-data-categorical-blue)" strokeWidth={1.6} />
            <path d={step(s.offer)} fill="none" stroke="var(--color-data-categorical-orange)" strokeWidth={1.6} />
            {[lo, (lo + hi) / 2, hi].map((v) => (
              <text key={v} x={2} y={ys(v) + 3} fontSize={9} fill="currentColor"
                    opacity={0.6}>{v.toFixed(3)}</text>
            ))}
            {['09:00', '12:00', '15:00'].map((lbl) => {
              const i = s.t.indexOf(lbl)
              return i < 0 ? null : (
                <text key={lbl} x={xs(i)} y={H - 4} fontSize={9} textAnchor="middle"
                      fill="currentColor" opacity={0.6}>{lbl}</text>
              )
            })}
            <text x={PAD.l + 4} y={PAD.t + 9} fontSize={9} fill="currentColor" opacity={0.7}>
              blue = best bid · orange = best offer · solid = consensus · dashed = MP
            </text>
          </svg>
        </VStack>
      )}
    </Panel>
  )
}
