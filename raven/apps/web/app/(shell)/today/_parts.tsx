import { cache } from 'react'
import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PctBar } from '@/components/PctBar'
import { type Universe, v2 } from './_data'
import type { DtsResponse } from '@/lib/credit'
import type { FlowDaily } from '@/lib/flow'
import { MISSING, signed, level } from '@/lib/format'
import {
  type BriefBlock,
  type Calendar,
  CALENDAR_SOURCE,
  type CalEvent,
  type Card,
  CARD_HOWTO,
  CARD_SOURCE,
  dtsSides,
  type EdgeRow,
  flowThree,
  type Lede,
  eventRows,
  type ReadTime,
  type Scored,
  type Session,
  type SnapRow,
  type TenorGrid,
  todayEvents,
} from './_data'

/* 「오늘」 두 판이 같이 쓰는 조각들.
 *
 * `components/` 에 올리지 않은 까닭은 `cal/_parts.tsx` 머리에 적힌 것과 같다 — 이 조각들은
 * **이 탭의 말투**다. 「판」·「아침 판」·「판정 보류」 같은 낱말은 브리핑 화면의 어휘이고,
 * 공용으로 올리면 다른 탭이 끌어 쓰다가 이 탭 사정에 맞춰 고칠 때 남의 화면이 조용히 바뀐다.
 *
 * App Router 에서 `page`·`route`·`layout` 이 아닌 파일은 라우트가 아니다 — 밑줄은 읽는
 * 사람에게 「여기 들어올 길은 없다」를 말하는 표지다.
 */

/* ══ 배지 — 색을 **지어내지 않는다** ═════════════════════════════════════════════
 *
 * 램프에 경보색이 없다. 있는 빨강(`--sr-bad`)은 「우리에게 나쁘다」 전용이고 캐논이
 * 「방향색은 변화분에만」이라 적었으므로, 판정·톤에 그 색을 쓰면 가드가 잡는 바로 그 오용이
 * 된다. `today/status` 화면이 같은 자리에서 쓴 방법을 그대로 쓴다 — **있는 것으로 가른다**:
 *   눈에 띄어야 하는 것(빗나감) = 강조 **채움** · 보통(적중·톤) = 강조 **테두리** ·
 *   못 잰 것(보류) = 약한 테두리. 낱말이 뜻을 들고 있고 배지는 자리를 들고 있다.
 *
 * ⚠ 가드 `direction-color` 가 「브랜드색이 숫자 자리에 있나」를 **줄 단위로** 본다.
 *   그래서 이 클래스 글자는 숫자 클래스(`sr-num`·`sr-tnum`)와 **같은 줄에 두지 않는다.**
 */
/*  11px — 칩 글자(나라·세션 이름)는 단위·코드가 아니라 8 을 못 쓴다(2026-11-11 글자 가드 `today/home`). */
const CHIP = 'rounded-control text-legal inline-flex items-center gap-1 border px-1'
const CHIP_PLAIN = 'border-[var(--color-line-strong)] text-[var(--color-fg-secondary)]'
const CHIP_MARK = 'border-[var(--color-accent)] text-[var(--color-accent)]'
const CHIP_FILL = 'border-[var(--color-accent)] bg-[var(--color-accent-wash)] text-[var(--color-accent)]'

export function Chip({ kind, children }: { kind: 'plain' | 'mark' | 'fill'; children: React.ReactNode }) {
  const cls = kind === 'fill' ? CHIP_FILL : kind === 'mark' ? CHIP_MARK : CHIP_PLAIN
  return <span className={`${CHIP} ${cls}`}>{children}</span>
}

/* ══ 계보 한 토막 — 패널 **안**에서 접는다 ════════════════════════════════════════
 *
 * 실측 2026-11-03: `today/home` 은 **글자의 62.8%가 산문**이었다(우리 5화면 평균 28.1%,
 * Valley·Koyfin 은 사실상 0). 그 몫의 큰 덩이가 **표 머리 «위»의 설명 문단**이었다 —
 * 「이 칸은 전일 대비 bp 예요 …」가 표보다 먼저 서면, 답을 보러 온 사람이 설명을 먼저 읽는다.
 *
 * ★ **지우지 않는다.** 이 리포의 규약은 「못 그리는 것을 적는다」이고 그 글은 사실이다.
 *   **자리를 옮긴다** — 표 «아래», 접은 채로. 캐논 §세 층 ③ 「출처·원장·못 그리는 것은
 *   맨 아래, 접는다. 계보이지 내용이 아니다」가 가리키는 바로 그 자리다.
 *
 * 왜 `<details>` 인가: `components/Panel.tsx` 의 `fold` 와 같은 까닭이다 — 키보드로 열리고
 * **Ctrl+F 가 닫힌 내용도 찾는다**(브라우저가 연다). 상태(useState)로 감추면 글이 DOM 에서
 * 사라져 검색에서도 사라진다. 그건 옮기는 게 아니라 지우는 것이다.
 *
 * 왜 `Panel fold` 를 겹쳐 쓰지 않나: 패널 안의 패널은 테두리가 둘이 되어 「상자 안의 상자」가
 * 된다(`Panel.tsx` 머리). 여기 필요한 것은 상자가 아니라 **한 줄짜리 손잡이**다.
 *
 * ⚠ 과녁은 32px(`--row-control`) 이다 — 캐논의 하한 24px 를 램프 안의 수로 넘긴다.
 */
export function Lineage({
  label,
  children,
}: {
  /** 무엇이 접혀 있나. 「자세히」 같은 말을 쓰지 않는다 — 열기 전에 알 수 있어야 한다. */
  label: string
  children: React.ReactNode
}) {
  return (
    <details className="min-w-0">
      <summary
        className="text-label flex cursor-pointer items-center text-[var(--color-fg-muted)]"
        style={{ height: 'var(--row-control)' }}
      >
        {label}
      </summary>
      <div className="flex min-w-0 flex-col gap-1 pb-1">{children}</div>
    </details>
  )
}

/** 계보 한 문단. 산문은 `.sr-prose`(400·물러난 색)를 쓴다 — 자료(500)와 갈라 두는 축이다. */
export function Note({ children }: { children: React.ReactNode }) {
  return <p className="sr-prose text-body">{children}</p>
}

/* ══ 판 머리 — 본보기의 「장전 | 중립 | 26.11.03 07:32 | 읽는 시간 4분」 ═════════════
 *
 * ★ 읽는 시간은 **세어서** 적는다. 본보기처럼 「4분」만 적으면 그 수가 측정인지 짐작인지
 *   알 수 없으므로, 글자 수와 분당 속도를 같이 적는다 — 속도는 가정이고 글자 수는 측정이다.
 */
export function BriefHead({
  phase,
  tone,
  toneKind,
  clock,
  asof,
  read,
  line,
}: {
  phase: string
  tone: string
  toneKind: 'plain' | 'mark'
  clock: string
  /** 이 판이 **어느 날 자료**인가. 시각과 기준일은 다른 수다 — 둘을 같이 적는다. */
  asof: string
  read: ReadTime
  line: string
}) {
  /* ★ `phase` 는 **안 그린다.** 판 이름은 바로 위 탭이 이미 고른 채로 들고 있고, 같은 글자를
     두 번 적으면 둘 중 하나는 반드시 낡는다. 받기는 받아 둔다 — 부르는 쪽의 뜻이 읽히게. */
  void phase
  void tone
  void toneKind
  void clock
  void asof
  void read
  /* 한 줄 — 기계가 수를 나열한 것이다. 인과도 전망도 적지 않는다.
     머리표(톤·시각·기준일·읽는 시간)는 **탭 줄**이 그린다(`BriefMeta`).

     ★ 크기를 올렸다(`text-title` 14 → `text-stat-lg` 24). 본보기를 눈으로 보고 고친 것이다
       (`scratchpad/stockeasy/shots/close337_s0`): 저쪽 브리핑은 **제목이 화면에서 제일 큰
       글자**이고 수는 그 아래 타일에 선다. 우리는 거꾸로 — 수 여섯이 24px 로 서고 답 문장이
       14px 였다. 그러면 「이 화면의 답」이 제일 작은 글자가 된다. 캐논 §위계(「크기와 중량에서
       나온다」)가 가리키는 자리도 여기다. */
  return <h1 className="text-stat-lg">{line}</h1>
}

/* 머리표 — **톤 · 시각 · 기준일 · 읽는 시간.** 좁으면 접힌다(`flex-wrap`).
 *
 * 탭 줄의 `right` 로도 들어간다(`_tabs.tsx` 의 까닭을 보라). 그래서 한 벌로 뽑아 둔다 —
 * 같은 머리표를 두 자리에 손으로 적으면 한 자리는 낡는다. */
export function BriefMeta({
  session,
  tone,
  toneKind,
  clock,
  asof,
  read,
}: {
  /** 지금 국면 — **판 고르기와 다른 수다.** `lib/today::sessionOf` 를 보라. */
  session: Session
  tone: string
  toneKind: 'plain' | 'mark'
  clock: string
  asof: string
  read: ReadTime
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      {/* 국면 — 점은 «상태»지 수가 아니다. 그래서 강조색을 쓰고 좋/나쁨 색은 안 쓴다. */}
      <span className="text-label flex items-center gap-1 whitespace-nowrap text-[var(--color-fg-secondary)]">
        <span
          aria-hidden
          className="inline-block size-1.5 rounded-full"
          style={{
            background:
              session.key === 'during' ? 'var(--color-accent)' : 'var(--color-fg-muted)',
          }}
        />
        {session.label} · 다음 {session.next}
      </span>
      <Chip kind={toneKind}>{tone}</Chip>
      <span className="text-label text-[var(--color-fg-muted)]">{clock}</span>
      <span className="text-label text-[var(--color-fg-muted)]">기준일 {asof}</span>
      {/* 앞판은 「읽는 시간 3분 · 본문 1,414자 ÷ 분당 500자」로 **재는 법까지** 적었다.
          [OWNER 2026-11-04] 「더 극단적으로 깎아라」 ⇒ 수만 남긴다. 재는 법은 계보라
          여기 주석으로 내린다 — `read.chars`(측정) ÷ `read.perMinute`(가정 500자/분),
          셈은 `lib/today.ts::readingTime` 한 곳이고 화면이 더하지 않는다. */}
      <span className="text-label text-[var(--color-fg-muted)]">읽는 시간 {read.minutes}분</span>
    </div>
  )
}

/* ══ 번호 넷 — 본보기의 「장 시작 전에 알아야 할 4가지」 ═══════════════════════════
 *
 * ★ **출처 경로를 항목마다 달지 않는다.** 첫 판은 글 밑마다 `public/data/calendar.json
 *   (scripts/dump_calendar.py)` 같은 줄을 고정폭으로 붙였고, 실측에서 그 넷이 이 화면
 *   **모노 글자의 절반 이상**(225자 / 411자)이었다. 게다가 캐논이 「모노는 **기계 식별자**
 *   (코드·ISIN·해시)에만 — 경로·문장에 쓰지 마라」라고 적고 있으므로 자리도 모양도 틀렸다.
 *
 * ⇒ 경로는 **한 곳에 한 번**. 2026-11-03 레인 4 에서 그 한 곳이 **패널 머리 오른쪽**
 *   (`Panel source`)으로 내려갔다 — 계보 패널과 「항목별 원천」 표를 같이 없앴다.
 *
 * ⬜ 왜 `Panel` 머리의 `source` 자리가 아닌가 — **두 가지가 막는다.** 둘 다 고칠 자리가
 *   `components/Panel.tsx`(이 세션 소유 아님)라 여기 적어 둔다:
 *     ① 네 항목의 원천이 **서로 다른 파일 넷**인데 그 자리는 한 줄 `whitespace-nowrap` 이다.
 *        넷을 이어 붙이면 잘리고, 말줄임은 금지다.
 *     ② 그 자리의 글자가 **`sr-mono` 로 못 박혀 있다.** 경로·문장에 모노를 쓰지 않는다는
 *        캐논과 어긋나므로, 거기에 더 적을수록 모노 비중이 도로 오른다. 그래서 머리에는
 *        **기준 시각**만 두고(짧다) 경로는 계보로 내린다.
 */
export function Ledes({ items }: { items: Lede[] }) {
  return (
    <ol className="flex flex-col gap-1">
      {items.map((l, i) => (
        <li key={l.id} className="flex items-baseline gap-2">
          <span className="text-strong sr-tnum text-[var(--color-fg-muted)]">{i + 1}</span>
          {/* ★ **무엇에 대한 줄인가**를 눈썹으로 먼저 적는다. 본보기를 눈으로 보고 더한 것이다
              (`scratchpad/stockeasy/shots/brief338_s1`): 저쪽은 번호마다 「뉴욕증시」·「원자재」·
              「외환/채권」·「귀금속」을 글 앞에 달아, 네 줄을 **읽지 않고도** 무엇을 덮는지 알게
              한다. 우리는 번호만 있어서 넷을 다 읽어야 주제를 알았다. */}
          <span className="sr-eyebrow shrink-0">{LEDE[l.id]?.eyebrow ?? l.id}</span>
          <span className="sr-prose text-body min-w-0">{l.text}</span>
        </li>
      ))}
    </ol>
  )
}

/** 항목 id 를 사람 낱말로. `lib/today.ts` 가 id 를 정하고 **여기는 그것을 부르는 이름**이다.
 *
 * ⚠ 둘이 **다른 물건**이라 둘을 적는다(같은 것을 두 이름으로 적는 게 아니다):
 *   `eyebrow` — 글 **앞에** 서는 **갈래**다. 짧아야 하고, 뒤따르는 문장과 **겹치면 안 된다.**
 *     첫 판은 여기 「어젯밤 미 금리」를 넣었는데 바로 뒤 문장이 「어젯밤 미 금리는 …」으로
 *     시작해 같은 말이 두 번 섰다(1440 실측). 본보기도 갈래(「뉴욕증시」)와 머리글이 다르다.
 *   `label`   — 계보 표의 **행 이름**이다. 거기서는 문장이 옆에 없으므로 설명적이어야 한다.
 */
const LEDE: Record<string, { eyebrow: string; label: string }> = {
  overnight: { eyebrow: '미국', label: '어젯밤 미 금리' },
  yesterday: { eyebrow: '한국', label: '어제 국고 종가' },
  calendar: { eyebrow: '일정', label: '오늘 일정' },
  card: { eyebrow: '사전등록', label: '아침 판' },
}

/* ══ 야간 상세 — 본보기의 「값 · 변화율 · 한 줄 설명」 ═════════════════════════════
 *
 * ★ 「색의 까닭」은 **열이 아니다.** 첫 판은 문장 일곱을 표 안에 열로 세웠고 1440 에서
 *   **표 폭의 4분의 1**을 먹었다 — 수를 보러 온 눈이 매 행마다 문장을 지나야 했다.
 *   지우지 않는다(색이 «왜» 그 색인가는 이 리포가 책임지는 사실이다). **접어서 표 아래로.**
 *
 * ★ 「trade_date / inserted_at」 문단도 같다 — 표 «위»가 아니라 접은 계보로 내린다.
 *   그 글은 **기준일 열을 읽는 법**이라 이 표 옆이 제자리다. 계보 패널이 들고 있던 같은
 *   글은 지웠다 — 같은 글이 두 자리에 있으면 한 자리는 반드시 낡는다.
 */
export function SnapTable({
  rows,
  blockAsof,
}: {
  rows: SnapRow[]
  blockAsof: string
}) {
  return (
    <div className="flex min-w-0 flex-col">
      <table className="sr-table">
        <thead>
          <tr>
            <th>계열</th>
            {/* 단위는 **수 뒤 꼬리**다 — 열로 두면 한 글자가 열 하나를 먹는다(1440 실측).
                `HeadlineStrip` 과 같은 모양이라 화면 안에서 규약이 하나가 된다. */}
            <th className="sr-num">수준</th>
            <th className="sr-num">변화</th>
            <th>한 줄 설명</th>
            <th>기준일</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{r.label}</td>
              {/* 수준은 잉크다 — 색은 변화의 것이다. */}
              <td className="sr-num">
                {r.now == null ? MISSING : level(r.now, r.unit === '%' ? 3 : 2)}
                {r.now != null && (
                  <span className="text-label ml-1 text-[var(--color-fg-muted)]">{r.unit}</span>
                )}
              </td>
              <td className="sr-num">
                {/* `good` 과 그 까닭은 덤프가 칸마다 싣는다 — 화면이 색을 고르지 않는다. */}
                <span className="inline-flex items-baseline gap-1">
                  <DeltaCell delta={r.delta} good={r.good} digits={r.deltaUnit === 'bp' ? 1 : 2} />
                  {r.delta != null && (
                    <span className="text-label text-[var(--color-fg-muted)]">{r.deltaUnit}</span>
                  )}
                </span>
              </td>
              <td className="text-[var(--color-fg-secondary)]">{r.what}</td>
              <td className="sr-tnum">
                {r.asof}
                {r.asof !== blockAsof && <span className="text-legal"> (이 칸만 다른 날)</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {/* 덤프의 `store.note`(trade_date ↔ inserted_at 시차 설명 한 문단)를 **화면에서
          뺐다** — 접힌 자리라도 문단은 문단이다. 글은 덤프 `public/data/today_snapshot.json`
          의 `store.note` 에 그대로 있고, 뜻은 한 줄이다: **`trade_date` 는 그 거래일의
          종가**이고 `inserted_at` 은 UTC 라 당일 22:20 UTC(한국 다음날 07:20)에 들어온다.
          남기는 것은 **계열마다 좋/나쁨의 까닭**이고 그건 이 화면이 칠한 색의 근거다. */}
      <Lineage label={`색의 까닭 — 계열 ${rows.length}`}>
        <dl className="flex min-w-0 flex-col">
          {rows.map((r) => (
            <div key={r.id} className="flex items-baseline gap-2">
              <dt className="text-label shrink-0 text-[var(--color-fg-muted)]">{r.label}</dt>
              <dd className="sr-prose text-body min-w-0">{r.goodWhy}</dd>
            </div>
          ))}
        </dl>
      </Lineage>
    </div>
  )
}

/* ══ 브리프 본문 ══════════════════════════════════════════════════════════════════
 * `dangerouslySetInnerHTML` 을 쓰지 않는다 — 이 글은 모델이 쓴 글이고, 모델 출력에 브라우저
 * 실행 권한을 주는 셈이 된다. 조각은 `lib/today.ts::parseBrief` 가 만든다.
 */
export function Brief({ blocks }: { blocks: BriefBlock[] }) {
  return (
    <div className="flex flex-col gap-2">
      {blocks.map((block, bi) => (
        <div
          /* 덤프가 준 **글 한 벌**을 통째로 다시 그린다 — 줄을 끼우거나 자리를 바꾸는 길이 없고(서버 부품 · 상태 0), 같은 글자가 여러 줄에 서므로 글자를 키로 쓰면 **키가 겹친다**. 자리가 신원이다. */
          // biome-ignore lint/suspicious/noArrayIndexKey: 위 까닭
          key={bi}
          className="flex flex-col"
        >
          {block.map((line, li) => (
            <p
          /* 덤프가 준 **글 한 벌**을 통째로 다시 그린다 — 줄을 끼우거나 자리를 바꾸는 길이 없고(서버 부품 · 상태 0), 같은 글자가 여러 줄에 서므로 글자를 키로 쓰면 **키가 겹친다**. 자리가 신원이다. */
          // biome-ignore lint/suspicious/noArrayIndexKey: 위 까닭
              key={li}
              className={
                line.kind === 'section'
                  ? 'text-strong'
                  : line.kind === 'title'
                    ? 'text-title'
                    : 'sr-prose text-body'
              }
            >
              {line.spans.map((s, si) =>
                s.href ? (
                  <a
          /* 덤프가 준 **글 한 벌**을 통째로 다시 그린다 — 줄을 끼우거나 자리를 바꾸는 길이 없고(서버 부품 · 상태 0), 같은 글자가 여러 줄에 서므로 글자를 키로 쓰면 **키가 겹친다**. 자리가 신원이다. */
          // biome-ignore lint/suspicious/noArrayIndexKey: 위 까닭
                    key={si}
                    href={s.href}
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                  >
                    {s.text}
                  </a>
                ) : (
                  <span
          /* 덤프가 준 **글 한 벌**을 통째로 다시 그린다 — 줄을 끼우거나 자리를 바꾸는 길이 없고(서버 부품 · 상태 0), 같은 글자가 여러 줄에 서므로 글자를 키로 쓰면 **키가 겹친다**. 자리가 신원이다. */
          // biome-ignore lint/suspicious/noArrayIndexKey: 위 까닭
                    key={si}
                  >
                    {s.text}
                  </span>
                ),
              )}
            </p>
          ))}
        </div>
      ))}
    </div>
  )
}

/* ══ 일정 ═════════════════════════════════════════════════════════════════════════
 * 본보기 일정표의 열은 날짜시각 · 중요도 · 국가+이벤트 · 예상·이전 이다. 우리 원천에는
 * **중요도와 컨센서스가 없다** — 칸을 지우지 않고 `CAL_GAPS` 가 이름으로 말한다.
 */
export function EventPane({ cal, todayIso, limit }: { cal: Calendar | null; todayIso: string; limit: number }) {
  if (!cal)
    return (
      <EmptyState
        kind="no-data"
        what="캘린더 덤프 없음"
        source={CALENDAR_SOURCE}
        detail="python scripts/dump_calendar.py --write"
      />
    )
  const mine = todayEvents(cal, todayIso)
  /* ★ 표 **하나**다. 첫 판은 「오늘」과 「다음」을 표 둘로 갈랐는데 열이 똑같았고, 두 표를
     가르던 것이 이미 **`D-n` 열 안에** 있다(오늘은 0). 표가 둘이면 같은 자료를 두 번
     훑어야 하고 머리 두 줄이 더 선다 ⇒ `D-n` 으로 세로로 잇는다(코이핀 `ecal` 과 같은 축).
     잇는 셈은 `lib/today::eventRows` 한 곳이다 — 화면에서 이으면 오늘이 두 번 든다. */
  const rows = eventRows(cal, todayIso, limit)
  return (
    <div className="flex min-w-0 flex-col">
      {mine.length === 0 && (
        /* 「오늘 없음」은 **지우면 안 되는 사실**이다. 표에서 빠지면 읽는 사람은 오늘을
           본 적이 있는지조차 모른다. */
        /* 코이핀 `ecal` 의 `No Events for this day` 자리 — **명사로 끝낸다.**
           「오늘 없음」은 지우면 안 되는 사실이다(표에서 빠지면 오늘을 본 적이 있는지조차
           모른다). 앞판은 「오늘(2026-11-04) 이 덤프에 0건」이었다. */
        <p className="text-label text-[var(--color-fg-muted)]">{todayIso} 0건</p>
      )}
      <EventTable rows={rows} />
    </div>
  )
}

export function EventTable({ rows }: { rows: (CalEvent & { dn: number | null })[] }) {
  return (
    <table className="sr-table">
      <thead>
        <tr>
          <th className="sr-num">D-n</th>
          <th>날짜</th>
          <th className="sr-num">시각</th>
          <th>주체</th>
          <th>종류</th>
          <th>이벤트</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((e, i) => (
          <tr
            /* 자리(i)를 키에 **넣어야** 한다 — 덤프가 같은 사건을 두 줄로 들고 있어서 날짜·주체·제목만으로는 키가 겹친다. 2026-11-03 에 두 표를 이으며 실제로 겪었다. */
            // biome-ignore lint/suspicious/noArrayIndexKey: 위 까닭
            key={`${e.date}-${e.who}-${e.title}-${i}`}
          >
            {/* D-n 은 남은 날이지 변화분이 아니다 — 방향색을 입히지 않는다. */}
            <td className="sr-num">{e.dn === 0 ? '오늘' : e.dn == null ? MISSING : `D-${e.dn}`}</td>
            <td className="sr-tnum">{e.date}</td>
            <td className="sr-num">{e.time ? `${e.time} ${e.tz}` : MISSING}</td>
            <td>{e.who}</td>
            <td className="text-[var(--color-fg-muted)]">{e.kind}</td>
            <td>{e.title}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/* ══ 크레딧 섹터 — 본보기의 「수혜 N섹터 / 경계 N섹터」 ════════════════════════════
 * 이름을 바꿨다. DTS 의 `z` 는 「평소보다 얼마나 벌어졌나」이고 **싸냐 비싸냐**다 —
 * 「수혜/경계」로 적으면 화면이 「이쪽을 사라」는 없는 판단을 말한다.
 *
 * ★ **이 표 하나가 「오늘」을 느리게 만든다.** 실측(2026-11-03): `/api/universe` 0.06초 대
 *   `/api/lab/creditdts` 1.0~1.4초. 답(머리·큰 수·네 가지)을 그 뒤에 세우면 1초를 기다려야
 *   첫 글자가 뜬다 ⇒ 제 `Suspense` 안에서 **혼자 늦게 온다.** 답 층은 국고만 기다린다.
 * ★ 두 판(장전·장마감)이 같은 표를 쓰므로 `cache()` 로 **한 요청에 한 번만** 부른다.
 *   안 감싸면 같은 1.2초를 두 번 낸다.
 */
export const getDts = cache(async (): Promise<DtsResponse | null> => {
  try {
    return await v2<DtsResponse>('lab/creditdts')
  } catch {
    /* 까닭을 지어내지 않는다 — 화면은 「못 물어봤다」만 말한다. */
    return null
  }
})

/** 늦게 오는 패널. `Suspense` 의 자식이라 이 `await` 가 답 층을 막지 않는다. */
export async function SectorAsyncPanel({ title }: { title: string }) {
  const dts = await getDts()
  return (
    <Panel
      title={title}
      source={
        dts
          ? `sauron-v2 :8200 /api/lab/creditdts · ${dts.asof} · 창 ${dts.window}일`
          : 'sauron-v2 :8200 /api/lab/creditdts'
      }
      status={dts ? 'live' : 'empty'}
    >
      <SectorPane dts={dts} />
    </Panel>
  )
}

/** 기다리는 동안. 「없다」가 아니라 **아직 안 왔다**고 적는다 — 둘은 다른 말이다. */
export function SectorWaiting({ title }: { title: string }) {
  return (
    <Panel title={title} source="sauron-v2 :8200 /api/lab/creditdts" status="partial">
      <p className="text-label text-[var(--color-fg-muted)]">불러오는 중 — 레거시 약 1초</p>
    </Panel>
  )
}

export function SectorPane({ dts }: { dts: DtsResponse | null }) {
  if (!dts)
    return (
      <EmptyState
        kind="source-down"
        what="크레딧 섹터 — DTS"
        source="sauron-v2 :8200 /api/lab/creditdts"
      />
    )
  const { wide, tight } = dtsSides(dts, 5)
  return (
    /* ★ 표 **하나**다. 첫 판은 좌우로 표 둘(벌어진 쪽 · 좁혀진 쪽)을 세웠는데, 둘이 열이
       똑같고 머리만 달랐다 — 그러면 열이 아니라 **행의 값**이다. 「쪽」 열 하나로 접으면
       표가 둘에서 하나가 되고(두 판에 쓰이니 화면 전체로 **표 넷이 둘**이 된다), 같은
       z 자로 양쪽을 **한 번에** 읽는다. 1440 에서 반폭 표 둘은 열 다섯이 서로 눌린다. */
    <div className="flex min-w-0 flex-col">
      <table className="sr-table">
        <thead>
          <tr>
            <th>쪽</th>
            <th>섹터</th>
            <th>테너</th>
            <th className="sr-num">지금 bp</th>
            <th className="sr-num">평소 bp</th>
            <th className="sr-num">z</th>
          </tr>
        </thead>
        <tbody>
          {[
            { side: `평소보다 벌어진 쪽 ${wide.length}`, items: wide },
            { side: `평소보다 좁혀진 쪽 ${tight.length}`, items: tight },
          ].map(({ side, items }) =>
            items.map((it, i) => (
              <tr key={`${side}-${it.seriesId}`}>
                {/* 쪽 이름은 묶음을 **가로지르는 한 칸**이다(`rowSpan`). 같은 글자를 다섯 번
                    쌓으면 눈이 그 열을 안 읽고, 빈 칸으로 두면 「없는 값」과 구별이 안 된다. */}
                {i === 0 && (
                  <td className="text-strong align-top" rowSpan={items.length}>
                    {side}
                  </td>
                )}
                <td>{it.sectorLabel}</td>
                <td>{it.tenor}</td>
                <td className="sr-num">{signed(it.nowBp, 1)}</td>
                <td className="sr-num">{signed(it.meanBp, 1)}</td>
                {/* z 는 `good="none"` — 싸냐 비싸냐이고 좋냐 나쁘냐가 아니다. */}
                <td className="sr-num">
                  <DeltaCell delta={it.z} good="none" digits={3} />
                </td>
              </tr>
            )),
          )}
        </tbody>
      </table>
      {/* 「«평소»의 정의」 접기(`dts.basis` 한 문단)를 **뺐다.** 표가 `지금 bp` · `평소 bp` ·
          `z` 를 나란히 세우므로 정의는 **열 머리에 이미 있다** — 같은 말을 문단으로 또 적던
          자리다. 원문은 레거시 응답 `/api/lab/creditdts` 의 `basis` 에 그대로 있다. */}
    </div>
  )
}

/* ══ 테너 × 상품 — 본보기의 「주도주·업종」 ═══════════════════════════════════════
 *
 * ★ [OWNER 2026-11-03 「지워」] **행은 「우리가 보는 크레딧 여덟」 + BSS + 퓨처스왑**이다
 *   (`lib/today::CREDIT_EIGHT`). 회사채 AA+·AA·AA-·A 넷은 **접기에도 두지 않는다** —
 *   첫 판은 접어 뒀고 오너가 정정했다(「거르개 뒤에 숨겨 두는 것도 아니다」). 행 **13 → 10**.
 *   뺐다는 **사실**은 덤프의 `grid.dropped` 가 든다 — 화면에는 칸이 없다
 *   ([OWNER 2026-11-09] 「화면에서 빼고 문서로만」 · 입구는 `docs/GAPS.md`).
 * ★ 이름은 덤프 이름이다 — 「특수」가 아니라 **공사채 AAA**, 「기타금융」이 아니라 **캐피탈채 AA-**.
 */
export function GridPane({ grid }: { grid: TenorGrid }) {
  return (
    <div className="flex min-w-0 flex-col">
      <table className="sr-table">
        <thead>
          <tr>
            <th>상품</th>
            <th>수준 단위</th>
            {grid.tenors.map((t) => (
              <th key={t} className="sr-num">
                {t}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.rows.map((r) => (
            <tr key={r.id}>
              <td>{r.label}</td>
              <td className="text-[var(--color-fg-muted)]">{r.unit}</td>
              {r.cells.map((c, i) => (
                <td key={grid.tenors[i]} className="sr-num">
                  {c ? (
                    <DeltaCell delta={c.d1} good={r.good} />
                  ) : (
                    <span className="text-[var(--color-fg-muted)]">{MISSING}</span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {/* 꼬리 줄(「{asof} 전일 대비 bp · 수준은 커브 탭」)을 **뺐다** — 패널 제목이 이미
          「테너 × 상품 — 전일 대비 bp」이고 머리 `source` 가 기준일을 적는다. 같은 말이
          한 패널에 세 번 서던 자리다. 수준은 커브 탭(`curve/curve`)에 있다. */}
    </div>
  )
}

/* ══ 레인지 가장자리 — 본보기의 「52주 신고가」 ════════════════════════════════════ */
export function EdgePane({ rows, edge }: { rows: EdgeRow[]; edge: number }) {
  if (rows.length === 0)
    return (
      <EmptyState
        kind="no-data"
        what={`1년 레인지의 위·아래 ${edge}% 안에 든 칸 0`}
        source="sauron-v2 :8200 /api/universe · range1y"
      />
    )
  return (
    <div className="flex flex-col">
      <table className="sr-table">
        <thead>
          <tr>
            <th>칸</th>
            <th>쪽</th>
            <th className="sr-num">수준</th>
            <th>단위</th>
            <th className="sr-num">전일</th>
            <th className="sr-num">1년 레인지</th>
            {/* 「돌파 여부가 아니라 레인지 «안»의 자리」라는 뜻을 **열 머리가** 진다 —
                앞판은 표 밑에 그 한 문장을 따로 세웠다. */}
            <th className="sr-num">레인지 안 자리</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{r.label}</td>
              <td>{r.side === 'high' ? '위쪽' : '아래쪽'}</td>
              <td className="sr-num">{r.now == null ? MISSING : level(r.now, r.unit === '%' ? 3 : 2)}</td>
              <td className="text-[var(--color-fg-muted)]">{r.unit}</td>
              <td className="sr-num">
                <DeltaCell delta={r.d1} good={r.good} />
              </td>
              <td className="sr-num text-[var(--color-fg-muted)]">
                {level(r.min, 2)} – {level(r.max, 2)}
              </td>
              <td className="sr-num">
                <PctBar pct={r.pct} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/* ══ 수급 — 본보기의 「외국인 · 기관 · 개인」 ══════════════════════════════════════ */
export function FlowPane({ flow }: { flow: FlowDaily | null }) {
  if (!flow)
    return <EmptyState kind="no-data" what="수급 덤프" source="public/data/flow_daily.json" />
  const three = flowThree(flow)
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-3">
        {three.rows.map((r) => (
          <div key={r.investor} className="flex flex-col gap-0.5">
            <div className="text-label text-[var(--color-fg-secondary)]">
              {r.investor} ({three.unit})
            </div>
            <div className="text-stat sr-tnum">{r.value == null ? MISSING : signed(r.value)}</div>
            <div className="text-label">
              {/* 순매수는 오르면 좋다 ⇒ `good="up"`. 기본값 'down' 에 맡기면 거꾸로 칠해진다. */}
              <DeltaCell delta={r.value} good="up" digits={0} />
            </div>
          </div>
        ))}
      </div>
      <table className="sr-table">
        <thead>
          <tr>
            <th>주체</th>
            {flow.cum.cols.map((c) => (
              <th key={c.id} className="sr-num">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {flow.cum.rows.map((r) => (
            <tr key={r.investor}>
              <td>{r.investor}</td>
              {r.values.map((v, i) => (
                <td key={flow.cum.cols[i]?.id ?? i} className="sr-num">
                  <DeltaCell delta={v} good="up" digits={0} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {/* 패널 제목이 「수급 — 국고·통안 현물 주체별」이고 머리 `source` 가 기준일을 적는다.
          여기 남길 것은 **선물이 아니라는 사실**과 **T+1** 둘뿐이다. */}
      <p className="text-label text-[var(--color-fg-muted)]">현물 · T+1</p>
    </div>
  )
}

/* ══ 아침 판(사전등록 카드) ═══════════════════════════════════════════════════════ */
export function CardPane({ card }: { card: Card | null }) {
  if (!card)
    return (
      <EmptyState
        kind="not-computed"
        what="오늘 아침 판 없음"
        source={CARD_SOURCE}
        detail={CARD_HOWTO}
      />
    )
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Chip kind={card.stanceBand === 'flat' ? 'plain' : 'mark'}>{card.stance}</Chip>
        <Chip kind={card.prereg ? 'mark' : 'fill'}>
          {card.prereg ? `사전등록 (${card.openAt} 전)` : `개장 뒤 기록 — 채점 안 함`}
        </Chip>
        {/* 날짜·시각은 기계 식별자가 아니다 — 모노는 **규칙 id** 에만 붙인다(캐논 §글자). */}
        <span className="text-label sr-tnum text-[var(--color-fg-muted)]">
          {card.date} · 적은 시각 {card.writtenAt.slice(11, 19)} · 규칙{' '}
          <span className="sr-mono">{card.rule.id}</span>
        </span>
      </div>
      <dl className="flex flex-col gap-1">
        <Row k="무엇을 적었나">{card.rule.says}</Row>
        <Row k="어떻게 채점하나">{card.rule.judge}</Row>
        <Row k="왜 이 규칙인가">{card.rule.why}</Row>
        <Row k="본 것">
          야간 미 10Y {card.input.us10yDeltaBp == null ? '못 잼' : `${card.input.us10yDeltaBp}bp`} · 미 2Y{' '}
          {card.input.us2yDeltaBp == null ? '못 잼' : `${card.input.us2yDeltaBp}bp`} ({card.input.asof} 종가 ·
          수집 KST {card.input.collectedKst})
        </Row>
        <Row k="기준선">
          국고 10Y {card.base.govt10y == null ? '못 잼' : `${level(card.base.govt10y, 3)}%`} · 3Y{' '}
          {card.base.govt3y == null ? '못 잼' : `${level(card.base.govt3y, 3)}%`} ({card.base.asof ?? '못 읽음'})
          {card.base.why ? ` — ${card.base.why}` : ''}
        </Row>
      </dl>
    </div>
  )
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="text-label text-[var(--color-fg-muted)]">{k}</dt>
      {/* 라벨은 11px·500, 글은 12px·400. 둘이 같은 눈금이면 눈이 어디를 먼저 볼지 못 고른다. */}
      <dd className="sr-prose text-body">{children}</dd>
    </div>
  )
}

/* ══ ★ 장전 복기 — 이 화면의 핵 ═══════════════════════════════════════════════════
 *
 * 본보기의 장마감 판은 **그날 아침 자기 전망을 스스로 채점**한다(「빗나감」). 그것이 우리
 * 캐논의 사전등록 → 판정과 같은 물건이라 구조를 가져왔다. 다만 둘이 결정적으로 다르다:
 *
 *   본보기 — 같은 편집자가 아침 글과 저녁 글을 쓰므로 「아침에 이랬다」를 저녁에 적는다.
 *   우리   — **아침에 파일로 남긴 것만** 센다. 남은 게 없으면 칸을 비우고 까닭을 적는다.
 *            사후에 적은 전망은 전망이 아니다(그래서 `late` 카드는 채점하지 않는다).
 */
export function ReviewPane({
  scored,
  card,
  u,
}: {
  scored: Scored | null
  card: Card | null
  u: Universe | null
}) {
  if (!card || !scored)
    /* 빈 상태의 글은 **짧다.** 본보기(`scratchpad/stockeasy/shots/home_s0`)의 빈 칸은
       「오늘은 뚜렷한 주도주가 없어요 / 섹터 단위의 의미있는 움직임이 없어요」 **두 줄**이다.
       첫 판은 여기에 규약 설명과 명령줄까지 넣어 넉 줄이 답 층 바로 밑에 섰다. 규약 설명은
       **지우지 않고 밑으로** 내렸고, 명령줄은 **패널 머리 `source` 에 이미 있다**(중복이었다). */
    return (
      <div className="flex min-w-0 flex-col">
        <EmptyState
          kind="not-computed"
          what={`${u?.asof ?? '이 날'} 아침 판 미저장`}
          /* `source` 를 안 넘긴다 — 패널 **머리**가 이미 같은 경로를 적는다. 한 패널에 같은
             경로가 두 번 서면 한 자리는 반드시 낡는다. */
          detail={CARD_HOWTO}
        />
      </div>
    )
  const kind = scored.verdict === 'miss' ? 'fill' : scored.verdict === 'hit' ? 'mark' : 'plain'
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Chip kind={kind}>{scored.label}</Chip>
        <span className="text-body">
          아침 판 «{scored.stanceLabel}» · 종가 국고 10Y{' '}
          {scored.actualBp == null ? '못 잼' : `${scored.actualBp > 0 ? '+' : ''}${scored.actualBp.toFixed(1)}bp`}
        </span>
        {/* 날짜·문턱은 수다 — 모노(기계 식별자)가 아니라 `sr-tnum`(자리 고정)이 맞는 자다. */}
        {/* `카드 {날짜}` 를 뺐다 — 패널 제목이 「장전 복기 — <날짜> 아침 판 채점」이라 같은
            날짜가 한 패널에 두 번 서던 자리다(2026-11-04). */}
        <span className="text-label sr-tnum text-[var(--color-fg-muted)]">
          종가 {scored.closeAsof ?? '못 읽음'} · 문턱 {scored.thresholdBp}bp
        </span>
      </div>
      <p className="text-label text-[var(--color-fg-muted)]">{scored.why}</p>
    </div>
  )
}

/* ══ 지금까지 — **센 것만** 적는다 ════════════════════════════════════════════════ */
export function TallyPane({
  tally,
  rows,
}: {
  tally: { cards: number; hit: number; miss: number; withheld: number; judged: number; rate: number | null; rateWhy: string }
  rows: Scored[]
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-5 gap-3">
        <Stat label="남긴 판" n={tally.cards} />
        <Stat label="적중" n={tally.hit} />
        <Stat label="빗나감" n={tally.miss} />
        <Stat label="판정 보류" n={tally.withheld} />
        <div className="flex flex-col gap-0.5">
          <div className="text-label text-[var(--color-fg-secondary)]">적중률 (%)</div>
          <div className="text-stat sr-tnum">{tally.rate == null ? MISSING : tally.rate}</div>
        </div>
      </div>
      <p className="text-label text-[var(--color-fg-muted)]">{tally.rateWhy}</p>
      {rows.length > 0 && (
        <table className="sr-table">
          <thead>
            <tr>
              <th>날짜</th>
              <th>아침 판</th>
              <th>판정</th>
              <th className="sr-num">종가 10Y Δ</th>
              <th>까닭</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.date}>
                <td className="sr-tnum">{s.date}</td>
                <td>{s.stanceLabel}</td>
                <td>{s.label}</td>
                <td className="sr-num">
                  {/* 금리 변화다 — 내리면 채권 강세라 `good="down"`. */}
                  <DeltaCell delta={s.actualBp} good="down" />
                </td>
                <td className="text-[var(--color-fg-secondary)]">{s.why}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

function Stat({ label, n }: { label: string; n: number }) {
  return (
    <div className="flex flex-col gap-0.5">
      <div className="text-label text-[var(--color-fg-secondary)]">{label}</div>
      <div className="text-stat sr-tnum">{signed(n)}</div>
    </div>
  )
}

/* ══ 「이 화면이 못 그리는 것 · 원천」 패널은 2026-11-03 레인 4 에서 **없앴다** ══════
 *
 * [OWNER 2026-11-03] 「코이핀이랑 생긴 거를 거의 카피캣 뜬다고 생각하고 복제」 ·
 * `rules/frontend.md` §계보 「화면에서 뺀다 — 코이핀 어느 화면에도 그런 칸이 없다」.
 *
 * ★ **버린 게 아니다.** 전문은 `docs/removed-panels/sweep4-scan-risk-fx-today.md` 에 있고,
 *   동적인 목록(`cal.absent` · `u.absent` · `snap.absent` · `flow.absent` · `grid.dropped`)은 글로
 *   베끼지 않았다 — 베끼면 수가 두 자리에서 갈린다. 그 목록이 사는 자리:
 *     `public/data/calendar.json` · `/api/universe` 응답 · `public/data/today_snapshot.json`
 *     · `public/data/flow_daily.json` · `lib/today.ts::CREDIT_EIGHT`
 * ★ 같이 없앤 것: `LedeSources`(네 가지의 항목별 원천 표). 원천은 **패널 머리 오른쪽
 *   한 줄**로 내려갔다(`page.tsx` 의 「장 시작 전에 알아야 할 네 가지」 패널 `source`).
 * ✅ 모으는 자리가 정해졌다 — `docs/GAPS.md`([OWNER 2026-11-09] 「화면에서 빼고 문서로만」).
 *   캐논이 적어 뒀던 `today/status`(상황판)는 **임시였고 그 결정이 닫았다** ⇒ 화면이
 *   아니라 문서다. 세는 자는 `tools/check_gaps.py` 이고 위 다섯 파일을 읽는다.
 *   ⛔ 어느 화면에도 다시 세우지 마라.
 */
