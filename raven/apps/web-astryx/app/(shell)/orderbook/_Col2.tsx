/* 가운데 단 — **무엇을 살까**. ① Cheap Offers 순위 ② Quote Thickness 트리맵.
 *
 * ★★★ 데스크는 **사기만** 한다 ⇒ 기본은 Offers 이고 **`vs Cons bp` 내림**(가장 싼 것부터).
 *   Bids 로 넘기면 **오름**(가장 공격적인 비드부터)이고 막대는 **늘 중립 회색**이다 —
 *   비드가 공격적인 것은 우리에게 좋/나쁨이 아니다(포지션을 알아야 하는 말이다).
 *
 * ★★★ **모집단은 «살아 있는 책» 이다**(TTL 30분 · (딜러,종목,방향) 마지막 하나).
 *   앞 판은 「나이 ≤5분」으로 잘랐고 그건 **살아 있는 호가를 화면에서 지우는** 것이었다.
 *   고르는 일은 **자료 층**(`orderbook_core.live_book_quotes` → `rank: true`)이 한다 —
 *   화면이 다시 접으면 규칙이 두 벌이 되고 언젠가 갈라진다.
 *
 * ★★★ **잡음 띠 1.0bp.** 자의 오차가 MAE **0.92bp**(`<1Y` 제외)이므로 1bp 안쪽 차이는
 *   뜻이 없다 ⇒ 그 안에서는 막대가 **회색**이다. 숫자는 그대로 선다 — 가리는 것이 아니라
 *   **없는 신호를 칠하지 않는** 것이다. 문턱은 덤프가 싣는다(`book.noiseBp`).
 */
import * as stylex from '@stylexjs/stylex'
import {useState} from 'react'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {Panel} from '@/src/ui/shell/Panel'
import {GridTable, useRows, type GridCol} from './_Grid'
import {Cell, CenterBar, NA, ageInk, ageText, consNote, num, quoteTip, tint} from './_fmt'
import type {Book, Quote, Thick} from './_types'

export const ROW_H = 28
export const HEAD_H = 26
const WIDE_PX = 560

/* ★★★ **열 폭은 «재서» 짓는다 — 2026-12-02 (레인 F 공유 배치).** 까닭과 방법은
 * `_Col1.tsx` 의 같은 자리에 길게 적었다(한 번만 적는다). 여기 실측만 남긴다
 * (1920×911 · 띄워 놓고 Range 로 글자 상자):
 *
 *     열              트랙   머리ink  칸ink    need    slack
 *     종목(1fr)        46    21.1     57.2     57.2  **-11.2**  ← 배지가 잘린 자리
 *     만기 (년)        84    43.1     81.5     81.5    +2.5
 *     금리             58    21.1     37.8     37.8   +20.2
 *     민평 대비        76    45.2     29.1     45.2   +30.8
 *     컨센서스 대비    108    66.3     77.1     77.1   +30.9
 *     z                40     5.9     37.8     37.8    +2.2
 *     딜러            100    21.1    122.7    122.7  **-22.7**  ← 딜러 이름이 잘린 자리
 *     Size 억          54    36.1     26.2     36.1   +17.9
 *     경과             44    21.1     29.4     29.4   +14.6
 *     ───────────────────────────────────────────────────────────
 *     need 합 525 + 틈 48 = **573**  ≤  bodyW **658**  ⇒ **85px 가 놀고 있었다**
 *
 * ★★★ **딜러 열은 «오늘 그려진 것» 이 아니라 «자료의 최악» 으로 잡는다**
 *   [레인 A 의 교훈: 폭 측정의 정의역에 **서체와 자료**가 든다].
 *   오늘 보이는 최악은 `NH Global채권Sales`(ink 122.7)인데 **덤프에는 더 긴 것이 있다** —
 *   `코리아에셋증권/채권금융본부`(한글 13 + `/`) · `상상인증권 FICC 금융팀` ·
 *   `교보증권 채권트레이딩파트`. 한글은 이 서체 크기에서 글자당 약 10.6px 이므로
 *   13글자 이름이 **약 142px** 다 ⇒ **152** 로 잡는다(+10). 보이는 것만 재면
 *   스크롤을 내린 다음 줄에서 다시 잘린다.
 */
const CW = {
  /** need 81.5 — `2028-12-10`. 84 → 88 (여유 2.5 는 너무 얇다). */
  mat: 88,
  /** need 37.8 — `3.690`. 58 → 44. */
  y: 44,
  /** need 45.2(머리 `민평 대비`) — 76 → 52. */
  vsmp: 52,
  /** need 77.1 — `CenterBar` + 수. 108 → 84. */
  vscons: 84,
  /** need 37.8 — `+2.05`. 40 → 42. */
  z: 42,
  /** need 142(자료 최악의 한글 이름) — 100 → **152**. 위 ★★★. */
  dealer: 152,
  /** need 36.1(머리 `Size 억`) — 54 → 42. */
  size: 42,
  /** need 29.4 — `10m`. 44 → 36. */
  age: 36,
} as const

/* `종목` 은 `1fr` ⇒ 610 − (88+44+52+84+42+152+42+36) = **70**. 칸 need 57.2 이므로 **+12.8**.
 * 그 57.2 는 `26-5` + `Prev` 이고 호가 코드는 여덟 글자까지 간다(`28-07-02`) ⇒ 약 65 ·
 * 내용이 **숫자·하이픈·라틴뿐**이라 한글 폴백으로 넓어지지 않는다. */

/*  줄 이름 칸이 **안 줄고 안 는다** — `flex: 0 0 <토큰>` 의 앞 둘.
    폭 자체는 `Stack.width` 프롭이 든다. */
const col2 = stylex.create({
  rowName: {flexGrow: 0, flexShrink: 0},
})

export function CheapOffers({
  book,
  sel,
  onPick,
  group,
  bodyW,
}: {
  book: Book
  sel: string | null
  onPick: (c: string) => void
  group: 'ALL' | 'KTB' | 'MSB'
  bodyW: number
}) {
  const [side, setSide] = useState<'OFFER' | 'BID'>('OFFER')
  const [span, setSpan] = useState<'3Y' | 'ALL'>('3Y')
  const byCode = new Map(book.issues.map((r) => [r.code, r]))
  const wide = bodyW >= WIDE_PX
  const NOISE = book.noiseBp ?? 1.0

  const inBook = book.quotes.filter((q) => q.rank && q.side === side)
  const rows = inBook
    .filter((q) => {
      if (group !== 'ALL' && q.group !== group) return false
      const iss = q.code ? byCode.get(q.code) : undefined
      if (span === '3Y' && (iss?.ttmYears ?? 99) > 3) return false
      return true
    })
    .sort((a, b) => {
      const av = a.vsConsBp ?? null
      const bv = b.vsConsBp ?? null
      if (av == null && bv == null) return a.ageSec - b.ageSec
      if (av == null) return 1
      if (bv == null) return -1
      return side === 'OFFER' ? bv - av : av - bv
    })
  const n = useRows('ob-cheap', ROW_H, HEAD_H, 16)
  const shown = rows.slice(0, n)
  const cap = Math.max(2, ...rows.map((r) => Math.abs(r.vsConsBp ?? 0)))

  const mat = (q: Quote) => (q.code ? (byCode.get(q.code)?.maturity ?? null) : null)
  const tagOf = (q: Quote) => {
    const i = q.code ? byCode.get(q.code) : undefined
    return i?.bench ? 'BM' : i?.prevBench ? 'Prev' : ''
  }

  const all: GridCol[] = [
    {key: 'issue', header: '종목',
     cell: (q: Quote) => (
       <>
         <Cell ink={ageInk(q.ageSec, book.ageSteps)} mono={false}>{q.code ?? NA}</Cell>
         {tagOf(q) ? (
           <Text type="supporting" color="secondary">{tagOf(q)}</Text>
         ) : null}
       </>
     )},
    {key: 'mat', header: '만기 (년)', w: CW.mat,
     cell: (q: Quote) => (
       <Cell ink={ageInk(q.ageSec, book.ageSteps)}>{mat(q) ?? NA}</Cell>
     )},
    {key: 'y', header: '금리', w: CW.y, align: 'end',
     cell: (q: Quote) => (
       <Cell ink={ageInk(q.ageSec, book.ageSteps)}>{num(q.y, 3)}</Cell>
     )},
    {key: 'vsmp', header: '민평 대비', w: CW.vsmp, align: 'end',
     cell: (q: Quote) => (
       <Cell ink={ageInk(q.ageSec, book.ageSteps)}>{num(q.vsMpBp, 1, true)}</Cell>
     )},
    {key: 'vscons', header: '컨센서스 대비', w: wide ? CW.vscons : 92,
     cell: (q: Quote) => (
       <>
         <CenterBar
           v={q.vsConsBp}
           cap={cap}
           w={wide ? 44 : 30}
           /*  ★ 비드는 늘 중립 · 매도도 **잡음 띠 안이면 중립**이다. */
           neutral={side === 'BID' || Math.abs(q.vsConsBp ?? 0) < NOISE}
           /*  ★ 자가 **제 칸 호가**로 선 것이 아니면 속을 비운다(말풍선이 어느 대체값인지
            *    문장으로 적는다 · `_fmt.consNote`). */
           outlined={q.consSource != null && q.consSource !== 'bucket'}
         />
         <Cell ink={ageInk(q.ageSec, book.ageSteps)}>{num(q.vsConsBp, 1, true)}</Cell>
       </>
     )},
    {key: 'z', header: 'z', w: CW.z, align: 'end',
     cell: (q: Quote) => (
       <Cell ink={ageInk(q.ageSec, book.ageSteps)}>{num(q.z, 2, true)}</Cell>
     )},
    {key: 'dealer', header: '딜러', w: CW.dealer,
     cell: (q: Quote) => (
       <Cell ink={ageInk(q.ageSec, book.ageSteps)} mono={false}>{q.dealer ?? NA}</Cell>
     )},
    {key: 'size', header: 'Size 억', w: CW.size, align: 'end',
     cell: (q: Quote) => (
       <Cell ink={ageInk(q.ageSec, book.ageSteps)}>{q.sizeEok == null ? NA : num(q.sizeEok, 0)}</Cell>
     )},
    {key: 'age', header: '경과', w: CW.age, align: 'end',
     cell: (q: Quote) => (
       <Cell ink={ageInk(q.ageSec, book.ageSteps)}>{ageText(q.ageSec)}</Cell>
     )},
  ]
  const cols = all.filter((c) => wide || !['vsmp', 'mat'].includes(c.key))

  const word = side === 'OFFER' ? 'offers' : 'bids'
  return (
    <Panel
      id="ob-cheap"
      title={side === 'OFFER' ? 'Cheap 매도호가' : '공격적 매수호가'}
      source={`${rows.length} of ${inBook.length} live ${word}${rows.length > shown.length ? `, ${rows.length - shown.length} more` : ''}`}
      info={`The population is the live book: every quote still inside the ${Math.round(book.ttlSec / 60)}-minute TTL, one row per dealer, issue and side with the latest kept. vs Cons bp = this quote's yield minus the consensus for its bucket, rebuilt without this dealer's own quotes on this issue; positive means cheap for a buyer. The bar stays grey inside ${NOISE} bp because the yardstick's own error is 0.92 bp. Offers are sorted cheapest first; bids are sorted most aggressive first and stay grey, because an aggressive bid is neither good nor bad for us.`}
      fill
      actions={
        <HStack gap={2}>
          <SegmentedControl value={side} onChange={(v: string) => setSide(v as 'OFFER' | 'BID')}
                            size="sm" label="방향">
            <SegmentedControlItem value="OFFER" label="매도호가" />
            <SegmentedControlItem value="BID" label="매수호가" />
          </SegmentedControl>
          <SegmentedControl value={span} onChange={(v: string) => setSpan(v as '3Y' | 'ALL')}
                            size="sm" label="만기">
            <SegmentedControlItem value="3Y" label="3Y 이하" />
            <SegmentedControlItem value="ALL" label="만기 전체" />
          </SegmentedControl>
        </HStack>
      }
    >
      {rows.length === 0 ? (
        <Text type="supporting" color="secondary">
          {`No ${side === 'OFFER' ? 'offer' : 'bid'} is live in the book for this filter.`}
        </Text>
      ) : (
        <GridTable
          cols={cols}
          rows={shown}
          rowH={ROW_H}
          headH={HEAD_H}
          rowKey={(q) => String(q.id)}
          selected={(q) => q.code === sel}
          onPick={(q) => q.code && onPick(q.code)}
          rowTip={quoteTip}
        />
      )}
    </Panel>
  )
}

/* ── Quote Thickness ───────────────────────────────────────────────────────── */

const ROWS: Thick['row'][] = ['<=3Y', '>3Y', 'MSB']

export function Thickness({
  book,
  sel,
  onPick,
}: {
  book: Book
  sel: string | null
  onPick: (c: string) => void
}) {
  const oneSided = book.issues.filter(
    (r) => r.widthBp == null && !r.lock && (r.bestBidY != null || r.bestOfferY != null),
  ).length
  const locks = book.thickness.filter((t) => t.lock).length
  const NOISE = book.noiseBp ?? 1.0
  //  칸 면적 = **폭이 좁을수록 크다**. 락은 폭 0 이 아니므로 가장 큰 칸을 받는다.
  const wOf = (t: Thick) => (t.lock ? 0.2 : Math.max(0.2, t.widthBp ?? 99))
  return (
    <Panel
      id="ob-thick"
      title="호가 두께"
      source={`two-sided ${book.thickness.length} · one-sided ${oneSided} left out · lock ${locks}`}
      info={`A cell grows as the bid-offer width narrows, so the biggest cells are the tightest issues. The tint says whether the mid is cheap (green) or rich (red) against the consensus, and there is no tint inside ${NOISE} bp because that is smaller than the yardstick's error.`}
      fill
    >
      {book.thickness.length === 0 ? (
        <Text type="supporting" color="secondary">
          No issue is two-sided in the book right now.
        </Text>
      ) : (
        <VStack gap={1} height="100%">
          {ROWS.map((rowKey) => {
            const cells = book.thickness.filter((t) => t.row === rowKey)
            const tot = cells.reduce((s, t) => s + 1 / wOf(t), 0) || 1
            return (
              /*  ★ 줄 셋이 **남은 높이를 나눠 갖는다** — 칸 높이를 셈하지 않는다. */
              <StackItem key={rowKey} size="fill">
                <HStack gap={1} vAlign="stretch" height="100%">
                {/*  줄 이름 칸 — **값이 전부 토큰**이라 면제 자격이 없다(2.5f).
                     `Stack.width` 는 「글자는 그대로」라 토큰을 그대로 받는다.
                     안 줄고 안 느는 것만 정적 StyleX 로 넘긴다(Stack 프롭에 없다). */}
                <VStack width="var(--spacing-11)" xstyle={col2.rowName}>
                  <Text type="supporting" color="secondary">{rowKey}</Text>
                </VStack>
                {cells.length === 0 ? (
                  <Text type="supporting" color="secondary">none</Text>
                ) : (
                  <HStack gap={1} vAlign="stretch">
                    {cells.map((t) => (
                      <Tooltip
                        key={t.code}
                        content={`${t.code}: bid-offer width ${t.lock ? 'is locked (both sides at the same yield)' : `${num(t.widthBp, 1)} bp`}, and the mid sits ${num(t.midVsConsBp, 1, true)} bp from consensus.${Math.abs(t.midVsConsBp ?? 0) < NOISE ? ' That is inside the noise band, so the cell is not tinted.' : ''}${consNote(t.consSource, t.midVsConsBp)}`}
                      >
                        <button
                          type="button"
                          onClick={() => onPick(t.code)}
                          // astryx-ok(data-driven): 칸의 **몫**(flex)이 호가 폭의 역수다 — 값이 자리를 정한다
                          style={{
                            all: 'unset',
                            cursor: 'pointer',
                            flex: `${Math.max(0.12, 1 / wOf(t) / tot)} 1 0`,
                            minWidth: 'var(--spacing-11)',
                            height: '100%',
                            padding: 'var(--spacing-1)',
                            borderRadius: 'var(--radius-inner)',
                            boxSizing: 'border-box',
                            background:
                              //  ★ 제 칸 호가로 낸 자일 때만 칠한다 — 대체값 칸은 민무늬로
                              //    둔다(틴트는 「얼마나 싸다」를 농도로 말하는데, 그 농도가
                              //    자기 오차보다 작으면 농도가 거짓말을 한다).
                              (t.consSource === 'bucket'
                                ? tint(t.midVsConsBp, 3, NOISE)
                                : undefined) ??
                              'color-mix(in srgb, currentColor 5%, transparent)',
                            outline: sel === t.code ? 'var(--border-width) solid currentColor' : 'none',
                          }}
                        >
                          {/*  ★ 칸 안은 **두 줄**이다 — 세 줄이면 줄 높이가 58 을 넘어
                            *    판(236)을 6px 넘겼다. 뺀 셋째 줄(vs Cons)은 **칸 색이
                            *    이미 말하고** 말풍선이 수까지 적는다. 글을 자르는 대신
                            *    («말줄임 금지») 중복을 지웠다. */}
                          <VStack gap={0}>
                            <Text type="supporting" textWrap="nowrap">{t.code}</Text>
                            <Text type="supporting" color="secondary" textWrap="nowrap">
                              {t.lock ? 'Lock' : `${num(t.widthBp, 1)} bp`}
                            </Text>
                          </VStack>
                        </button>
                      </Tooltip>
                    ))}
                  </HStack>
                )}
                </HStack>
              </StackItem>
            )
          })}
        </VStack>
      )}
    </Panel>
  )
}

/* ★ Thickness 의 **꼬리 글줄을 뗐다** (2026-11-24 실측). 판 머리의 `source` 가 이미 같은
 *   셈(two-sided · one-sided · lock)을 적고 있었고, 그 한 줄이 20px + 간격 6px 을 먹어
 *   칸 세 줄(52×3 + 간격 8 = 164)과 합쳐 **188 > 몸통 182** 로 넘쳤다. 같은 수를 두 자리에
 *   적던 것을 지운 것이라 잃은 것이 없다 — 잡음 띠 문구만 `source` 로 옮겼다. */
