import { Flag } from '@/components/Flag'
import type { EconCard, EconDay, EconWeek } from '@/lib/calendar'
import { MISSING, directionGlyph, signed } from '@/lib/format'

/* 캘린더 세 화면이 같이 쓰는 조각.
 *
 * `components/` 에 두지 않은 까닭: 이것들은 **이 탭의 말투**다. 공용으로 올리면 다른 탭이
 * 끌어 쓰고, 그때 이 탭의 사정에 맞춰 고치면 남의 화면이 조용히 바뀐다. 넷째 탭이 쓰면 올린다.
 *
 * App Router 에서 `page`·`route`·`layout` 이 아닌 파일은 라우트가 아니다 — 밑줄은 읽는
 * 사람에게 「여기 들어올 길은 없다」를 말하는 표지다.
 *
 * ── 2026-11-03 에 **없앤 것 셋** ──────────────────────────────────────────────
 * `Sources` · `Gaps` · `Note` 를 지웠다. 앞 둘은 **계보**라 화면에서 뺐고(`rules/frontend.md`
 * 「계보 — 화면에서 뺀다」), `Note` 는 그 계보를 설명하는 산문의 그릇이었다. 글은 안 버렸다 —
 * `docs/removed-panels/sweep3-macro-cal-curve.md` 에 통째로 옮겼다.
 * ⚠ 되살리고 싶으면 **그릇이 아니라 자리**를 먼저 정해라. 그릇만 되살리면 다음 사람이
 *   같은 산문을 같은 자리에 다시 쓴다.
 */

/* ══ 사실 띠 ══════════════════════════════════════════════════════════════════
 *
 * 원천이 몇 행인지 · 어디까지인지 · 몇 개가 비었는지. 패널 머리의 출처 배지는 한 줄짜리라
 * 이 수들이 안 들어간다. 「수가 이상할 때 어디를 봐야 하나」가 데스크 도구의 첫 질문이므로
 * 표 위에 사실을 깔아 둔다.
 *
 * ★ `null` 은 **0 이 아니다.** 못 잰 칸은 `MISSING` 한 글자로 비우고 색도 주지 않는다.
 */
export function Facts({ items }: { items: { k: string; v: string | number | null }[] }) {
  return (
    <dl className="flex flex-wrap items-baseline gap-3">
      {items.map((f) => (
        <div key={f.k} className="flex items-baseline gap-1">
          <dt className="text-label text-[var(--color-fg-muted)]">{f.k}</dt>
          <dd className="text-strong sr-tnum">
            {f.v == null ? <span className="text-[var(--color-fg-muted)]">{MISSING}</span> : f.v}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/* ══ 주 단위 달력 — 코이핀 `ecal` 복제 ════════════════════════════════════════
 *
 * 옆에 놓고 맞춘 것(`scratchpad/koyfin_live/ecal_달력주단위.jpg`):
 *   ① **요일이 열**이다. 날짜가 행인 표가 아니다 — 「이번 주 언제가 바쁜가」가 열 높이로 보인다.
 *   ② 사건이 **카드**다. 카드 머리에 이름 · 나라 · 시각, 몸통에 **세 줄**(실제·컨센서스·전기).
 *   ③ 모르는 값은 **`-` 한 글자**다. 문장으로 설명하지 않고 칸을 지우지도 않는다.
 *   ④ 사건이 없는 요일도 **칸이 선다**(`No Events for this day`). 칸을 빼면 요일이 밀려
 *      월요일 아래 수요일이 서고, 「없다」가 화면에서 사라진다.
 *
 * ⛔ 안 가져온 것: 국기 그림(원천이 `cc` 두 글자뿐이고 지어내면 나라가 틀린다) ·
 *   시간대 고르개(우리 원천이 이미 KST 다) · 주 넘기는 화살표(수집기가 ±7일만 들고 와서
 *   넘길 주가 없다 — 단추를 세우면 누르는 사람이 「더 있는데 안 보인다」로 읽는다).
 *
 * ── 색 ────────────────────────────────────────────────────────────────────────
 * **없다.** 실제·컨센서스·전기는 전부 **수준**이고, 수준에는 색을 안 입힌다. 실제가
 * 컨센서스보다 높았다는 사실은 글리프(↗↘)로만 적는다 — 그게 우리에게 좋은지는 포지션이
 * 말하고 이 화면은 포지션을 모른다.
 */

/*  ★ 11px(`text-legal`) — 앞 판은 `text-micro`(8) 였다. 램프에서 8 은 **선언된 라틴 단위·코드
    배지 전용**인데(`prim/Unit`) 이 배지엔 나라 두 글자뿐 아니라 **시각**(`22:30`)이 서고 시각은
    단위도 코드도 아니다. 2026-11-11 글자 가드 `cal/events` 126건. 선언으로 피하지 않고 올린다. */
const BADGE = 'rounded-control text-legal border border-[var(--color-hairline)] px-1'

/** 카드 한 줄 — 왼쪽 이름표, 오른쪽 값. 값은 **글자 쪽**이다(`676K` 를 `676` 으로 쓰지 않는다). */
function CardRow({
  k,
  v,
  glyph,
}: {
  k: string
  v: string | null
  /** 숫자 쪽으로 잰 방향. 색은 안 붙는다. */
  glyph?: string
}) {
  return (
    <div className="h-(--row-body) flex items-center justify-between gap-1">
      <span className="text-label text-[var(--color-fg-muted)]">{k}</span>
      <span className="sr-tnum text-body">
        {v ?? <span className="text-[var(--color-fg-muted)]">{MISSING}</span>}
        {/* 글리프는 11px — 단위·코드가 아니라 8 을 못 쓴다(2026-11-11 글자 가드 `cal/events` 12건). */}
        {v != null && glyph ? (
          <span className="text-legal ml-0.5 text-[var(--color-fg-muted)]">{glyph}</span>
        ) : null}
      </span>
    </div>
  )
}

/** 누를 수 있으면 단추, 아니면 글. **모양은 같다.** */
function Box({ type, ...rest }: React.ComponentProps<'button'>) {
  return type ? <button type={type} {...rest} /> : <article {...rest} />
}

export function EventCard({ card, onPick }: { card: EconCard; onPick?: (id: string) => void }) {
  /* ★ **숫자 쪽으로 잰다.** 한 카드 안에서는 셋이 같은 단위라 뺄 수 있다 — 열로 모으면
     행마다 단위가 달라 못 모으는 바로 그 수다. 둘 중 하나가 없으면 글리프도 없다. */
  const vsConsensus =
    card.actualNum == null || card.consensusNum == null
      ? ''
      : directionGlyph(card.actualNum - card.consensusNum)

  return (
    /* 누를 수 있으면 `<button>` 이다 — `<article onClick>` 은 키보드로 못 닫는다.
       [OWNER 2026-11-04] 「누르면 과거 이력들이 쭉 나오는 거야」. 누를 수 없을 때는
       모양이 그대로여야 하므로 같은 클래스를 쓰고 태그만 바뀐다.
       ⚠ 과녁은 카드 전체라 24px 조항은 저절로 지켜진다(캐논). */
    <Box
      className="rounded-control flex flex-col border border-[var(--color-hairline)] bg-card px-1.5 py-1 text-left"
      {...(onPick ? { type: "button" as const, onClick: () => onPick(card.id) } : {})}
    >
      {/* 이름은 원천의 한국어가 있으면 그쪽, 없으면 원문. **한 글자도 자르지 않는다.**
          ★ 높이를 **두 줄로 맞춘다**(`min-h`). 한 줄짜리와 두 줄짜리가 섞이면 요일 열의
            카드가 세로로 어긋나고, 그게 [OWNER 2026-11-04] 「**박스가 얼라인이 안 맞는데
            굉장히 불편하고**」의 원인이었다. 자르는 게 아니라 **자리를 미리 비워 둔다** —
            말줄임 금지와 정렬을 둘 다 지키는 길은 이것뿐이다. */}
      <div className="text-strong min-h-(--row-head) leading-tight">
        {card.eventKo ?? card.event}
      </div>
      {/* ★ `flex-wrap` 을 **뺐다.** 좁은 열에서 배지가 두 줄로 접히면 그 카드만 높아진다.
          대신 원천 꼬리(`investing`·`te`)를 지웠다 — 그건 **원천 이름**이고 패널 머리의
          출처 줄이 이미 말한다. 코이핀 `ecal` 카드에도 공급자 이름이 없다. */}
      <div className="flex items-center gap-1 py-0.5">
        {/* 국기 **그림**(`public/flags/*.svg`). [OWNER 2026-11-04] 「국기를 그림으로」.
            앞 판은 유니코드 이모지였는데 윈도우 기본 글꼴에 글리프가 없어 `KR` **글자로**
            보였다. 그림이 없는 나라는 `<Flag>` 가 `null` 을 주고 코드 글자가 선다. */}
        <span className={`${BADGE} sr-mono flex items-center gap-1`}>
          <Flag cc={card.cc} />
          {card.cc}
        </span>
        <span className={`${BADGE} sr-tnum`}>{card.time}</span>
        {/* 한글은 11 아래로 못 간다(램프) — 8 이던 것을 올렸다(2026-11-11 `size-hangul` 66건). */}
        <span className="text-legal ml-auto text-[var(--color-fg-muted)]">
          중요도 {card.importance ?? MISSING}
        </span>
      </div>
      <CardRow k="실제" v={card.actual} glyph={vsConsensus} />
      <CardRow k="컨센서스" v={card.consensus} />
      <CardRow k="전기" v={card.previous} />
    </Box>
  )
}

/** 한 요일 칸. **사건이 없어도 선다** — 빠지면 요일이 밀린다. */
function DayColumn({
  day,
  collected,
  onPick,
}: { day: EconDay; collected: boolean; onPick?: (id: string) => void }) {
  return (
    /* ★ `h-full` + `min-h-0` — 일곱 칸이 **같은 높이**로 선다. 사건이 많은 날은 그 칸
       «안»에서 구르고[OWNER 「상자 안 스크롤 유지」], 적은 날은 아래가 빈다. 앞 판은
       칸마다 제 내용만큼 자라서 **격자가 계단처럼 어긋났고** 둘째 줄 카드가 패널 밖으로
       잘렸다. 코이핀 `ecal` 도 요일 열 높이가 같다(오너 제공 `082545`). */
    <div className="flex h-full min-h-0 min-w-0 flex-col gap-1">
      <div
        className={`h-(--row-colhead) flex items-center justify-center border-b ${
          day.today
            ? 'border-[var(--color-line-strong)] text-strong'
            : 'text-label border-[var(--color-hairline)] text-[var(--color-fg-muted)]'
        }`}
        aria-current={day.today ? 'date' : undefined}
      >
        <span className="sr-tnum">{day.label}</span>
      </div>
      {day.cards.length === 0 && day.extra.length === 0 ? (
        /* 「자료 없음」과 「미수집」은 다른 말이다 — 수집 창 안이면 0 건이고, 밖이면 아직 안 왔다. */
        <div className="text-label py-1 text-center text-[var(--color-fg-muted)]">
          {collected ? '자료 없음' : '미수집'}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
          {/* 입찰 예정·정책 회의 — [job3 2026-11-06]. `EventCard` 와 다른 모양이다(실제·
              컨센서스·전기가 없는 사건이라 그 세 줄을 억지로 채우지 않는다). */}
          {day.extra.map((x) => (
            <div
              key={x.id}
              className="rounded-control flex items-center gap-1 border border-[var(--color-hairline)] bg-card px-1.5 py-1"
            >
              <span className={`${BADGE} ${x.kind === 'policy' ? 'sr-mono' : ''}`}>
                {x.kind === 'auction' ? '입찰' : '정책'}
              </span>
              <span className="text-label leading-tight">{x.label}</span>
            </div>
          ))}
          {day.cards.map((c) => (
            <EventCard key={c.id} card={c} onPick={onPick} />
          ))}
        </div>
      )}
    </div>
  )
}

export function WeekGrid({
  week,
  window,
  onPick,
}: {
  week: EconWeek
  /** 카드를 누르면 부르는 것. 안 주면 카드가 **안 눌린다**(서버에서 그릴 때). */
  onPick?: (id: string) => void
  /** 수집 창. 이 밖의 요일은 「자료 없음」이 아니라 「미수집」이다. */
  window: { min: string | null; max: string | null }
}) {
  const collected = (date: string) =>
    window.min != null && window.max != null && date >= window.min && date <= window.max

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-1">
      <div className="h-(--row-colhead) flex items-baseline gap-2">
        {/* 이름이 먼저다 — 「11-02 ~ 11-08」만 적으면 그게 이번 주인지 지난 주인지
            날짜를 세어 봐야 안다. 이번 주 것만 굵다. */}
        <span className={week.current ? 'text-strong' : 'text-label'}>{week.rel}</span>
        <span className="text-label sr-tnum text-[var(--color-fg-muted)]">{week.label}</span>
        <span className="text-label ml-auto text-[var(--color-fg-muted)]">{week.count}건</span>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-7 items-stretch gap-1">
        {week.days.map((d) => (
          <DayColumn key={d.date} day={d} collected={collected(d.date)} onPick={onPick} />
        ))}
      </div>
    </section>
  )
}

/* ══ 「직전 N 회 대비」 한 칸 ══════════════════════════════════════════════════
 *
 * **부호 붙은 수**이고 색도 글리프도 없다. 셋 다 까닭이 있다:
 *   · 글리프 ⛔ — [OWNER 2026-11-05 C3] 「부호와 칠만 남는다」. 새 칸은 화살표를 안 쓴다.
 *   · 색 ⛔ — 이 차이에는 **좋/나쁨이 없다.** 응찰이 셌다는 것은 발행자에게 좋은 일이고
 *     데스크가 사는 쪽이면 가격이 비싸진 것이다 — 어느 쪽인지는 **포지션이 정하고 이
 *     화면은 포지션을 모른다.** 색을 입히면 화면이 없는 판단을 지어낸다.
 *   · 그래서 `DeltaCell`·`prim/Delta` 를 **안 쓴다.** 둘은 좋/나쁨 칠을 하는 부품이고
 *     `good='none'` 으로 꺼서 쓰면 「색이 있는 칸인데 마침 안 칠해진 것」으로 읽힌다.
 *     여기 필요한 것은 그냥 **부호 붙은 수**다.
 *
 * ★ `signed()` 는 양수에 `+` 를 안 붙인다(수준 서식기다). 변화 칸에서 `+` 가 없으면
 *   「2.5」가 수준으로 읽히므로 여기서 붙인다.
 */
export function PrevDelta({ value, digits = 1 }: { value: number | null; digits?: number }) {
  if (value == null) return <span className="text-[var(--color-fg-muted)]">{MISSING}</span>
  /*  ★ 부호와 수를 **한 글자열**로 만든다. JSX 로 둘로 나눠 두면 사이에 빈칸이 들어가
      `+ 0.24` 로 찍힌다(실측 2026-11-12 — 렌더를 봐야 나오는 결함이다). */
  return <span className="sr-tnum">{`${value > 0 ? '+' : ''}${signed(value, digits)}`}</span>
}
