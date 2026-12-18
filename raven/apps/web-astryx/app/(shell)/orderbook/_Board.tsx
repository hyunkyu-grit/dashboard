'use client'

/* ORDERBOOK — 세 단 판. **이 파일이 이 탭의 클라이언트 경계**다(아래 판들은 그 안이다).
 *
 * ★ 60초마다 `orderbook.json` 을 다시 받는다 — 덤프가 1분 작업이라 그보다 자주 받을 것이 없다.
 * ★ 고르기는 **`code`** 로 한다(`isin` 은 JSON 에 안 싣는다 — 크기). 한 날 안에서 유일하다.
 * ★ 단 비율 30 : 37 : 32 · 간격 12 · 판 높이는 목업 그대로 [2026-11-24]:
 *     ① Consensus 418 고정 · Curve 나머지
 *     ② Cheap Offers 나머지 · Quote Thickness 236 고정
 *     ③ Depth 248 · All Quotes 나머지 · Intraday 216
 *   ⚠ **목업의 「약」 안에서 두 번 어긋난다 — 줄 수를 맞추려면 산수가 그렇다**(실측 11-24):
 *     · Depth 250(목업 약 236) — 24px 줄 **일곱** + 머리 26 + 카드 54 + 쿠션 2 = 250.
 *     · Intraday 208(목업 약 216) — 셋째 단에 쓸 수 있는 높이가 **775** 인데 Depth 250 과
 *       All Quotes 290(26px 줄 **여덟**)과 간격 24 를 합치면 772 다. 남는 8px 을 그림에서
 *       빌렸다 — 그림은 `useBoxH` 로 제 상자를 재니 8px 이 줄어도 안 넘친다.
 *     ⇒ 「줄 일곱·여덟」이 목업의 **요구**이고 판 높이는 그 결과다. 거꾸로 맞추면
 *       두 판이 한 줄씩 모자란다.
 * ★ **단마다 폭을 재서 판에 넘긴다** — 열 접기를 창 폭이 아니라 **제 상자**로 정한다.
 */
import * as stylex from '@stylexjs/stylex'
import {useCallback, useEffect, useMemo, useRef, useState} from 'react'
import {Badge} from '@astryxdesign/core/Badge'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {Consensus, Curve} from './_Col1'
import {CheapOffers, Thickness} from './_Col2'
import {AllQuotes, Depth, Intraday} from './_Col3'
import type {Book} from './_types'

const REFRESH_MS = 60_000
/** 장중에 이만큼 조용하면 **수로** 적고 판을 흐린다 — 「초록불 하나로는 거짓말이 가능하다」. */
const SILENT_MIN = 10
const H_CONSENSUS = 418
const H_THICK = 236
const H_DEPTH = 250
const H_INTRA = 208

function nowHm(): number {
  const d = new Date()
  return d.getHours() * 60 + d.getMinutes()
}

function minsSince(hhmmss: string | null, nowM: number): number | null {
  if (!hhmmss) return null
  const [h, m] = hhmmss.split(':').map(Number)
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null
  return nowM - (h * 60 + m)
}

/** 지금 시각(분) — **붙은 뒤에만**. 렌더 중에 시계를 읽으면 서버와 글자가 달라져
 *  수화가 깨진다(실측: dev 배지 「1 Issue」 = hydration failed · 트리 전체 재생성). */
function useNowM(): number | null {
  const [m, setM] = useState<number | null>(null)
  useEffect(() => {
    setM(nowHm())
    const id = setInterval(() => setM(nowHm()), 30_000)
    return () => clearInterval(id)
  }, [])
  return m
}

/** 상자 폭을 잰다 — 열 접기가 창이 아니라 **제 자리**를 보고 정하게. */
function useW(ref: React.RefObject<HTMLDivElement | null>, ssr: number): number {
  const [w, setW] = useState(ssr)
  useEffect(() => {
    const el = ref.current
    if (el == null) return
    const read = () => setW(el.clientWidth)
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return w
}

/*  세 단이 **서로를 밀어내지 않게** — 플렉스 자식의 기본 `min-width:auto` 는 내용보다
    못 줄어서, 한 단이 넓어지면 옆 단을 밀어낸다(이 리포가 겪은 그 병).
    ⚠ Stack 프롭에 `minWidth` 가 **없다**(`width`·`height`·`maxWidth`·`minHeight` 뿐) ⇒
      이 한 값만 정적 StyleX 로 넘긴다. 날 `style` 이 아니라 컴파일되는 규칙이다. */
const board = stylex.create({
  shrinkable: {minWidth: 0},
})

export function Board({initial}: {initial: Book | null}) {
  const [book, setBook] = useState<Book | null>(initial)
  const [group, setGroup] = useState<'ALL' | 'KTB' | 'MSB'>('ALL')
  const [sel, setSel] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    const pull = async () => {
      try {
        const r = await fetch('/data/orderbook.json', {cache: 'no-store'})
        if (!r.ok) return
        const j = (await r.json()) as Book
        if (alive) setBook(j)
      } catch {
        /* 까닭을 지어내지 않는다 — 다음 회차에 다시 받는다. 화면은 받은 마지막 책을 든다. */
      }
    }
    const id = setInterval(() => void pull(), REFRESH_MS)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [])

  const onPick = useCallback((c: string) => setSel((p) => (p === c ? p : c)), [])
  const nowM = useNowM()

  const boxRef = useRef<HTMLDivElement | null>(null)
  const c1Ref = useRef<HTMLDivElement | null>(null)
  const c2Ref = useRef<HTMLDivElement | null>(null)
  const c3Ref = useRef<HTMLDivElement | null>(null)
  const W = useW(boxRef, 1848)
  const w1 = Math.round((W - 24) * 0.3)
  const w2 = Math.round((W - 24) * 0.37)
  /*  판이 보는 폭 = 단 폭 − 카드 테두리·물받이(실측 48px). */
  const b1 = useW(c1Ref, w1) - 48
  const b2 = useW(c2Ref, w2) - 48
  const b3 = useW(c3Ref, W - 24 - w1 - w2) - 48

  const iss = useMemo(
    () => (book && sel ? (book.issues.find((r) => r.code === sel) ?? null) : null),
    [book, sel],
  )

  if (book == null) {
    return (
      <VStack gap={2}>
        <Text>No book for today yet.</Text>
        <Text type="supporting" color="secondary">
          The parser has not produced orderbook.json. It runs every minute from 08:20; the
          first run of the day lands shortly after the messenger opens.
        </Text>
      </VStack>
    )
  }

  const inSession = nowM != null && nowM >= 9 * 60 && nowM <= 15 * 60 + 45
  const silent = nowM == null ? null : minsSince(book.lastMsgTime, nowM)
  const stale = inSession && silent != null && silent > SILENT_MIN
  const noSource = book.rooms.filter((r) => r.source == null)
  const holiday = book.quotes.length === 0 && book.rooms.every((r) => r.nMsg === 0)

  if (holiday) {
    return (
      <VStack gap={2}>
        <Text>{`No messenger traffic on ${book.day}; the desk treats this as a holiday.`}</Text>
        <Text type="supporting" color="secondary">
          {`MP reference is still ${book.mpRefDate}. Nothing is inferred from an empty day.`}
        </Text>
      </VStack>
    )
  }

  return (
    <VStack gap={3} height="100%">
      {/* ── 거르개 줄 — 한 줄 ─────────────────────────────────────────────── */}
      <HStack gap={3} vAlign="center">
        <SegmentedControl value={group} onChange={(v: string) => setGroup(v as 'ALL' | 'KTB' | 'MSB')}
                          size="sm" label="묶음">
          <SegmentedControlItem value="ALL" label="전체" />
          <SegmentedControlItem value="KTB" label="KTB" />
          <SegmentedControlItem value="MSB" label="MSB" />
        </SegmentedControl>
        <Tooltip content="These are over-the-counter messenger quotes. Every one of them is indicative: a dealer can walk away from it.">
          <Badge label="장외 · 참고 호가" />
        </Tooltip>
        <StackItem size="fill">
          <HStack gap={3} hAlign="end" vAlign="center">
            <Tooltip content={`The book, the shift, the ranking and the treemap are all as of ${book.bookAt}. The dump reparses the whole day every minute, so on a live day this is never more than about a minute behind the messenger.`}>
              <Text type="supporting" color="secondary">
                {`Quotes as of ${book.bookAt}, refreshed every 1 min`}
              </Text>
            </Tooltip>
            {/*  ★★★ **어느 MP 인지를 말풍선이 적는다** — 2026-11-25 [OWNER #13].
                 `book.mpSource` 는 덤프가 늘 싣던 칸인데 **화면이 한 번도 안 읽었다**.
                 국고와 통안이 **서로 다른 창고**에서 온다(국고는 민평, 통안은 3사평균 T-1)
                 ⇒ 「MP 2026-11-24 close」만 보면 두 쪽이 같은 자에서 온 것처럼 읽힌다. */}
            <Tooltip content={`Every comparison is against the mark-to-market price dated ${book.mpRefDate}, which is the prior close. Same-day MP is published after the close, so using it during the session would be look-ahead. KTB marks come from ${book.mpSource.ktb}; MSB marks come from ${book.mpSource.msb}. The two are different stores, so a KTB and an MSB quote are not measured against the same yardstick.`}>
              <Text type="supporting" color="secondary">{`MP ${book.mpRefDate} close`}</Text>
            </Tooltip>
            <Tooltip content={`${book.cheapCount} live ${book.cheapCount === 1 ? 'offer sits' : 'offers sit'} at least ${book.cheapBp} bp cheap against a consensus built from its own maturity bucket's quotes, which is the only kind this count includes. A further ${book.cheapExcluded} ${book.cheapExcluded === 1 ? 'offer clears' : 'offers clear'} the threshold against an interpolated, whole-curve or held consensus and ${book.cheapExcluded === 1 ? 'is' : 'are'} left out, because there the yardstick's own error is close to the threshold. The threshold is twice the measured error of the bucket-sourced yardstick (0.92 bp). There is no alert; this is a plain count.`}>
              <Text type="supporting">
                {`Offers above +${book.cheapBp} bp: ${book.cheapCount}`}
              </Text>
            </Tooltip>
            {book.rooms.map((r) => (
              <Tooltip
                key={r.name}
                content={
                  r.source === 'log'
                    ? `${r.name} came from its own log file in the live folder, ${r.nMsg} messages, last at ${r.lastTime}.`
                    : r.source === 'sql'
                      ? `${r.name} has no log file for ${book.day}, so its raw messages were read from the SQL table and put through the same parser: ${r.nMsg} messages, last at ${r.lastTime}.`
                      : `${r.name} produced nothing today from either source. Anything it would have quoted is missing from this screen.`
                }
              >
                <Text type="supporting" color={r.source == null ? undefined : 'secondary'}>
                  {`${r.name} ${r.lastTime ?? 'no source'}${r.source === 'sql' ? ' (sql)' : ''}`}
                </Text>
              </Tooltip>
            ))}
            <Tooltip content={`A quote leaves the book ${Math.round(book.ttlSec / 60)} minutes after it arrived. Measured: 93.3% of a dealer's repeats on a government bond come within that window.`}>
              <Text type="supporting" color="secondary">
                {`Quotes leave the book after ${Math.round(book.ttlSec / 60)} min`}
              </Text>
            </Tooltip>
            <Tooltip content="These messages named a sector we recognise but no issue we could resolve, so they carry no yield and are not ranked.">
              <Text type="supporting" color="secondary">{`Unidentified issue ${book.unidentified}`}</Text>
            </Tooltip>
          </HStack>
        </StackItem>
      </HStack>

      {stale ? (
        <Text type="supporting">
          {`The feed has been silent for ${silent} minutes during session hours; the panels below are dimmed because nothing has arrived to change them.`}
        </Text>
      ) : null}
      {noSource.length ? (
        <Text type="supporting">
          {`${noSource.map((r) => r.name).join(' and ')} has no source for ${book.day}; quotes from that room are missing.`}
        </Text>
      ) : null}

      {/* ── 세 단 ─────────────────────────────────────────────────────────── */}
      <StackItem size="fill">
        <VStack ref={boxRef} height="100%" xstyle={board.shrinkable}>
          <HStack gap={3} height="100%" vAlign="stretch">
            <StackItem>
              <VStack ref={c1Ref} width={w1} height="100%" xstyle={board.shrinkable}>
                <VStack gap={3} height="100%">
                  <StackItem>
                    <VStack height={H_CONSENSUS}>
                      <Consensus book={book} sel={sel} onPick={onPick} bodyW={b1} group={group} />
                    </VStack>
                  </StackItem>
                  <StackItem size="fill">
                    <Curve book={book} sel={sel} onPick={onPick} />
                  </StackItem>
                </VStack>
              </VStack>
            </StackItem>
            <StackItem>
              <VStack ref={c2Ref} width={w2} height="100%" xstyle={board.shrinkable}>
                <VStack gap={3} height="100%">
                  <StackItem size="fill">
                    <CheapOffers book={book} sel={sel} onPick={onPick} group={group} bodyW={b2} />
                  </StackItem>
                  <StackItem>
                    <VStack height={H_THICK}>
                      <Thickness book={book} sel={sel} onPick={onPick} />
                    </VStack>
                  </StackItem>
                </VStack>
              </VStack>
            </StackItem>
            <StackItem size="fill">
              <VStack ref={c3Ref} height="100%" xstyle={board.shrinkable}>
                <VStack gap={3} height="100%">
                  <StackItem>
                    <VStack height={H_DEPTH}>
                      <Depth book={book} iss={iss} />
                    </VStack>
                  </StackItem>
                  <StackItem size="fill">
                    <AllQuotes book={book} iss={iss} bodyW={b3} />
                  </StackItem>
                  <StackItem>
                    <VStack height={H_INTRA}>
                      <Intraday book={book} iss={iss} />
                    </VStack>
                  </StackItem>
                </VStack>
              </VStack>
            </StackItem>
          </HStack>
        </VStack>
      </StackItem>
    </VStack>
  )
}
