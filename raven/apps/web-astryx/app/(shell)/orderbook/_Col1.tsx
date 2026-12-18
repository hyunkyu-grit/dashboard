/* 왼쪽 단 — **합의**. ① Consensus(정적 줄) ② Curve(민평 대비 bp).
 *
 * ★★★ **줄이 정적이다.** 테너마다 **지표물과 직전 지표물**을 늘 세우고(그 테너의
 *   지표지정을 바로 앞서 들고 있던 종목 — `ontherun_schedule`), 통안 지표·직전도 세운다.
 *   호가가 없으면 `MP` 만 차고 나머지는 **빈칸**이다 — 줄이 사라지면 트레이더가
 *   「오늘 2년이 안 나왔다」를 못 읽는다.
 * ★ `Cons %` = `mp + shift/100` 이고 `shift` 는 **칸**의 수다. 같은 칸의 두 종목은 같은
 *   `Move bp` 를 받는다.
 * ★ 조용한 구간에는 흐름을 **붙들고**(`held`) 그 사실을 머리와 범례에 적는다. 붙든 동안
 *   커브 선은 **점선**이다. 60분을 넘기면 `null`.
 * ★ `<1Y` 는 제 호가가 없으면 **빈칸**이다(보간을 안 받는다) — 그 칸 보간 오차가 5.28bp 였다.
 */
import {useState} from 'react'
import * as stylex from '@stylexjs/stylex'
import {VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Panel} from '@/src/ui/shell/Panel'
import {TipBox, TipNote} from '@/src/ui/chart/ChartTip'
import {GridTable, useBoxH, useRows, type GridCol} from './_Grid'
import {CenterBar, NA, ShareBar, num} from './_fmt'
import type {Book, Issue} from './_types'

/*  말풍선 자리 — **좌표만** 런타임이다(`SeriesChart` 의 `tipStyle` 과 같은 꼴).
 *  주의. 동적 StyleX 에 **줄임 속성**(`padding`·`margin`·`border`)을 쓰지 않는다.
 *    그 선언은 조용히 사라진다(`.claude/rules/raven-ui.md` · `tools/check_dyn_style.py`).
 *  커서를 가리면 제 커서에 쫓겨 깜박이므로 `pointerEvents` 를 끈다. */
/*  오른쪽 끝에서는 **반대쪽으로 넘긴다.** 안 넘기면 상자 밖으로 나가 잘린다.
 *  `SeriesChart` 의 `flipTip` 과 `Candles` 가 같은 일을 한다. 그 둘은 제 폭
 *  상수를 쓰므로 여기서도 제 폭(`TIP_W`)으로 센다.
 *  이 그림에서 특히 중요하다. 20Y 와 30Y 표식이 `width='100%'` svg 의 오른쪽
 *  끝에 서고, 데스크가 가장 자주 누르는 자리가 거기다. */
const TIP_W = 260
const TIP_GAP = 12
const tipStyle = stylex.create({
  frame: {position: 'relative'},
  at: (x: number, y: number, left: boolean) => ({
    position: 'absolute',
    insetBlockStart: y + TIP_GAP,
    insetInlineStart: left ? x - TIP_W - TIP_GAP : x + TIP_GAP,
    pointerEvents: 'none',
    maxWidth: TIP_W,
    zIndex: 1,
  }),
})

/** 목업의 줄 높이 — Consensus 27 · 머리 26. 이 탭에 35px 빽빽 줄은 없다. */
export const ROW_H = 27
export const HEAD_H = 26

/* ★★★ **열 폭은 «재서» 짓는다 — 2026-12-02 (레인 F 공유 배치).**
 *
 * ── 무엇이 고장나 있었나 ────────────────────────────────────────────────────
 * `종목` 칸이 **잘렸다**: `BM`/`Prev` 배지가 종목 코드 옆에서 상자 밖으로 5~29px 나갔고
 * (실측 레인 E: 아홉 줄 · 두 창 모두) `_Grid.tsx` 의 칸이 `overflow:hidden` 이라 **조용히**
 * 깎였다. 말줄임은 이 리포에서 **금지**다(`CLAUDE.md`).
 *
 * ── 뿌리: 폭이 아니라 **배분**이었다 ────────────────────────────────────────
 * 띄워 놓고 열마다 글자 상자(ink)를 쟀다(실측 2026-12-02 · 1920×911):
 *
 *     열              트랙   머리ink  칸ink   need   slack
 *     테너             46    21.1    41.8    41.8   +4.2
 *     종목(1fr)        70    21.1    89.0    89.0  **-19.0**   ← 배지가 잘린 자리
 *     민평             54    21.1    37.8    37.8  +16.2
 *     변화             58    21.1    58.0    58.0    0.0
 *     컨센서스          56    42.2    38.1    42.2  +13.8
 *     분산             46    21.1    29.1    29.1  +16.9
 *     딜러             30    21.1    17.5    21.1   +8.9
 *     매수호가 비중      74    66.3    79.2    79.2   **-5.2**
 *     매수 · 매도 의향   46    75.3    40.3    75.3  **-29.3**  ← **머리**가 넘친다
 *     ────────────────────────────────────────────────────────
 *     need 합 473.5 + 틈 48 = **521.5**  ≤  bodyW **528**
 *
 * ⇒ 아홉 열이 **들어간다.** 모자란 셋이 53.5 를 못 받고 여유 다섯에 60 이 놀고 있었다.
 *   ⇒ 여유에서 걷어 모자란 쪽에 준다. 폭 합(트랙 예산 480)은 **안 건드린다** —
 *     좁은 창의 행동(`WIDE_PX` 로 열을 빼는 길)이 그대로 유지된다.
 *
 * ── 왜 수를 여기 모으나 ────────────────────────────────────────────────────
 * 열 정의에 흩어 적으면 다음 사람이 한 열만 고치고 **합을 안 센다**(그렇게 생긴 고장이
 * 바로 위 표다). 한 자리에 모으고 `guards/orderbook-col-fit.test.ts` 가 **ink 와 대사**한다.
 * ⚠ **마지막 하나(`매수 · 매도 의향`)는 이 배치가 못 닫았다** — 그 열은 **칸이 아니라
 *   머리**가 넘친다(머리 75.3 ↔ 칸 40.3). 닫는 길은 ⒜ 이름표를 줄이거나
 *   (`docs/LABEL_RULE.md` 가 정본 · 이 레인 밖) ⒝ 머리를 두 줄로 흘리거나(머리 키
 *   26→34 ⇒ 본문 **한 줄**을 잃는다 · 승인 목업의 12줄이 11줄이 된다) ⒞ 판을 넓히거나
 *   (승인 목업의 1051/808 배분을 바꾼다) 다. 셋 다 **오너 결정**이라 적어만 둔다.
 *   ⇒ 그 열은 아래에서 **지금 폭을 유지**한다(더 좁히면 넘침이 커진다).
 */
const CW = {
  /** need 41.8 — `MSB 10Y` 까지 들어간다. */
  tenor: 46,
  /** need 37.8 — `3.671`. 54 → 44 (여유 16.2 를 걷었다). */
  mp: 44,
  /** need 58.0 — `CenterBar(26)` + 틈 4 + `+1.5`. 여유 0 이라 **안 건드린다.** */
  move: 58,
  /** need 42.2(머리 `컨센서스`) — 56 → 50. */
  cons: 50,
  /** need 29.1 — `0.77`. 46 → 36. */
  disp: 36,
  /** need 21.1(머리 `딜러`) — 30 → 26. 칸은 세 자리까지 들어간다. */
  dlr: 26,
  /** need 79.2 — `ShareBar(38)` + 틈 4 + `100%`. 74 → **80**(모자랐다). */
  bid: 80,
  /** need 75.3 = **머리**. 칸은 40.3 뿐이다 — 위 ⚠ 의 오너 결정 대기. */
  axe: 46,
} as const

/* `종목` 은 `1fr` 이라 **남는 폭을 받는다**: 480 − (46+44+58+50+36+26+80+46) = **94**.
 * 칸 need 89.0 이므로 **+5**. 그 89 는 **자료의 최악**이다 — 덤프의 정적 줄 19개에서
 * `short` 가 가장 긴 것이 **여덟 글자**(`28-07-02`·`27-09-01`…)이고 배지는 `Prev`(넷)가
 * 가장 길다. ⚠ 레인 A 의 교훈(「폭 측정의 정의역에 서체가 든다」)은 **이 열에 안 걸린다** —
 * 내용이 숫자·하이픈·라틴뿐이라 **한글 폴백으로 넓어지는 글자가 하나도 없다**. 한글이 드는
 * 열(`딜러` 머리·`매수호가 비중` 머리)은 머리 ink 로 쟀고 거기에 여유를 뒀다. */
/** 이 폭 아래에서는 꾸밈 열을 접는다(1440 에서 고정 열 합이 상자를 넘었다 — 실측). */
const WIDE_PX = 470

/** 정적 줄의 **순서** — 잔존 짧은 쪽부터, 테너 안에서는 지표물이 직전보다 먼저.
 *
 * ★★★ 까닭: 정적 줄이 **20** 인데 1920×911 에 **12** 가 선다. 덤프가 주는 순서(KTB 먼저,
 *   그다음 통안)대로 자르면 **잘리는 쪽이 늘 통안**이었다 — 「안 보이는 것」이 상품 하나로
 *   쏠리면 그건 자른 것이 아니라 **빠뜨린 것**이다. 잔존으로 섞으면 꼬리에 남는 것이
 *   **가장 긴 테너**(30Y·50Y)가 되고, 그건 데스크가 덜 보는 쪽이다.
 * ★ 테너 안에서 지표물이 먼저인 것은 잔존 순서와 **일부러 어긋난다** — 직전지표물이 늘
 *   더 짧아서 그냥 잔존으로 세우면 Prev 가 BM 위에 선다. 사람이 읽는 순서는 BM→Prev 다.
 * ★ 묶음은 테너 이름으로 묶는다(`tenorLabel`) — 잔존은 날마다 움직이지만 그 이름은 안 움직인다.
 */
function staticOrder(rows: readonly Issue[]): Issue[] {
  const key = new Map<string, number>()
  for (const r of rows) {
    const t = String(r.tenorLabel ?? r.code)
    const ttm = r.ttmYears ?? 99
    //   묶음의 자리 = **그 테너 지표물의 잔존**. 지표물이 없으면 가장 긴 줄로 둔다.
    if (r.bench || !key.has(t)) key.set(t, r.bench ? ttm : Math.max(key.get(t) ?? 0, ttm))
  }
  return [...rows].sort((a, b) => {
    const ta = String(a.tenorLabel ?? a.code)
    const tb = String(b.tenorLabel ?? b.code)
    const d = (key.get(ta) ?? 99) - (key.get(tb) ?? 99)
    if (Math.abs(d) > 1e-9) return d
    if (ta !== tb) return ta < tb ? -1 : 1
    return (a.bench ? 0 : 1) - (b.bench ? 0 : 1)
  })
}

export function Consensus({
  book,
  sel,
  onPick,
  bodyW,
  group,
}: {
  book: Book
  sel: string | null
  onPick: (code: string) => void
  bodyW: number
  group: 'ALL' | 'KTB' | 'MSB'
}) {
  const rows = staticOrder(
    book.issues.filter(
      (r) => (r.bench || r.prevBench) && (group === 'ALL' || r.group === group),
    ),
  )
  const n = useRows('ob-consensus', ROW_H, HEAD_H, 12)
  const shown = rows.slice(0, n)
  const wide = bodyW >= WIDE_PX
  const held = book.buckets.find((b) => b.shiftSource === 'held')

  const all: GridCol[] = [
    {key: 'tenor', header: '테너', w: CW.tenor,
     cell: (r: Issue) => <Text type="supporting">{r.tenorLabel ?? NA}</Text>},
    {key: 'issue', header: '종목',
     cell: (r: Issue) => (
       <>
         <Text textWrap="nowrap">{r.short ?? r.code}</Text>
         <Text type="supporting" color="secondary">{r.bench ? 'BM' : 'Prev'}</Text>
       </>
     )},
    {key: 'mp', header: '민평', w: CW.mp, align: 'end',
     cell: (r: Issue) => <Text hasTabularNumbers>{num(r.mp, 3)}</Text>},
    {key: 'move', header: '변화', w: CW.move, align: 'end',
     cell: (r: Issue) => (
       <>
         {wide ? <CenterBar v={r.moveBp} cap={10} w={26} /> : null}
         <Text hasTabularNumbers>{num(r.moveBp, 1, true)}</Text>
       </>
     )},
    /*  ★★★ S4c [LABEL_RULE 2026-11-30] **먼저 네 머리를 글자 폭대로 넓혔다가 되돌렸다**
        (실측: `shots1920.py` — `Issue` 열이 **12~16px** 로 눌려 이름이 옆 칸과 겹쳐
        보였다). 이 격자는 **아홉 칸이 전부 고정 px + `Issue` 하나만 `1fr`** 이라
        (`_Grid.tsx::GridTable`), 고정 칸을 머리 글자만큼 넓히면 그 px 를 전부 `Issue`
        열에서 빼앗아 온다 ⇒ **폭은 옛 영어 수 그대로 둔다**(옮긴 것은 글자뿐).
        ⚠⚠ **되돌린 뒤에도 1280 폭에서 같은 겹침이 또 났다** — 옛 영어 수(`Tenor`·
        `MP %`·`Cons %`·`Dlr`·`Bid share`·`Axe B/S`) 그대로 재 보니 `Issue` 열이
        **20px** 였다(`move`·`disp` 가 좁은 창에서 빠지는데도). ⇒ **이것은 S4c 가 만든
        결함이 아니다** — 아홉 칸 고정폭 격자가 1280 에서 영어 머리일 때도 이미
        `Issue` 를 거의 지우고 있었다(실측, 폭 수는 이 커밋 전과 **한 글자도 안 바뀜**).
        번역은 그 자리를 더 나쁘게 만들지 않았을 뿐 — **고치지도 않았다**(범위 밖).
        「Dlr」→「딜러」·「Cons %」→「컨센서스」·「Bid share」→「매수호가 비중」·
        「Axe B/S」→「매수 · 매도 의향」 넷은 이 폭에서 **머리 글자만** 접힌다(칸이
        `overflow:hidden` 이라 안전하게 잘린다 — `Issue` 처럼 넘치지 않는다).
        **QUEUED TO INTEGRATOR** 둘: ① 머리 글자 접힘(번역이 만든 것) ② `Issue` 열이
        좁은 창에서 늘 눌리는 것(번역 전부터 있던 것, 1280 에서 실측). 단을 넓히거나
        (30:37:32 재배분) `Issue` 에 최소폭을 주는 길은 오너의 「탭을 늘린다」와
        맞물려 있다.
        ★★★ **2026-12-02 (레인 F) — ②는 닫혔고 ①은 반만 닫혔다.** 이 글의 결론
        (「폭은 옛 영어 수 그대로 둔다」)은 **머리를 «넓히는» 쪽을 막은 것**이고 그 뜻은
        그대로 유효하다. 닫은 길은 **반대 방향**이다: 수 열들의 **여유를 재서 걷어**
        `Issue` 에 줬다(ink 실측은 이 파일 머리의 `CW` 표). ⇒ `Issue` 는 70 → **94**
        (need 89) · `매수호가 비중` 74 → **80**(need 79.2) 로 **잘림이 사라졌다.**
        ⬜ 남은 ①: `매수 · 매도 의향` 의 **머리**가 29px 넘친다(머리 75.3 ↔ 칸 40.3).
        그것은 폭 배분으로 못 닫는다 — 이름표·머리 키·판 폭 중 하나를 바꿔야 하고
        셋 다 **오너 결정**이다(`CW` 머리말의 ⚠ ⒜⒝⒞). */
    {key: 'cons', header: '컨센서스', w: CW.cons, align: 'end',
     cell: (r: Issue) => <Text hasTabularNumbers weight="medium">{num(r.consY, 3)}</Text>},
    {key: 'disp', header: '분산', w: CW.disp, align: 'end',
     cell: (r: Issue) => <Text hasTabularNumbers>{num(r.dispersionBp, 2)}</Text>},
    {key: 'dlr', header: '딜러', w: CW.dlr, align: 'end',
     cell: (r: Issue) => <Text hasTabularNumbers>{r.nDealer ?? NA}</Text>},
    {key: 'bid', header: '매수호가 비중', w: wide ? CW.bid : 44,
     cell: (r: Issue) => (
       <>
         {wide ? <ShareBar v={r.bidShare} w={38} /> : null}
         <Text hasTabularNumbers>
           {r.bidShare == null ? NA : `${Math.round(r.bidShare * 100)}%`}
         </Text>
       </>
     )},
    /*  ✅ **머리를 줄였다 — `의향`** [OWNER 2026-12-02 7.3] 「Shorten … Tooltip keeps the
        full meaning」. 앞 판의 `매수 · 매도 의향` 은 **머리가 29px 넘쳤다**(머리 75.3 ↔
        칸 40.3)이고 이 판의 폭 예산은 꽉 차 있어 **폭으로는 못 닫는 자리**였다(그래서
        2026-12-02 밤의 열 폭 재배분이 CLIP 23→1 까지 줄이고 이 하나를 남겼다).
        ⇒ 뜻은 `headerTip` 이 든다. 말줄임(`…`)이 아니라 **더 짧은 이름표**다. */
    {key: 'axe', header: '의향', w: CW.axe, align: 'end',
     headerTip: '매수 · 매도 의향 · 좌: 매수(Bid) 의향 건수 · 우: 매도(Ask) 의향 건수',
     cell: (r: Issue) => (
       <Text hasTabularNumbers>
         {r.axeBuy == null && r.axeSell == null ? NA : `${r.axeBuy ?? 0}/${r.axeSell ?? 0}`}
       </Text>
     )},
  ]
  const cols = all.filter((c) => wide || !['move', 'disp'].includes(c.key))

  const tip = (r: Issue) =>
    `${r.short ?? r.code} is the ${r.bench ? 'current' : 'prior'} benchmark for ` +
    `${r.tenorLabel ?? 'its tenor'}, maturing ${r.maturity ?? 'on an unknown date'}. ` +
    (r.mp == null
      ? 'It has no MP for the reference date, so nothing can be compared.'
      : `MP ${r.mp.toFixed(3)}% on ${book.mpRefDate}` +
        (r.consY == null
          ? '; its bucket has no shift right now, so consensus is blank.'
          : `, consensus ${r.consY.toFixed(3)}% after a bucket shift of ` +
            `${num(r.moveBp, 1, true)} bp` +
            (r.shiftSource === 'held'
              ? ` held since ${r.heldSince}.`
              : ` (${r.shiftSource}).`))) +
    (r.nDealer == null
      ? ' No dealer is quoting it in the live book.'
      : ` ${r.nDealer} dealer${r.nDealer === 1 ? '' : 's'} in the live book` +
        (r.bidShare == null
          ? '.'
          : `, ${Math.round(r.bidShare * 100)}% of them showing a bid.`))

  return (
    <Panel
      id="ob-consensus"
      title={
        '합의' +
        (rows.length > shown.length ? ` · ${rows.length - shown.length} more` : '') +
        (held?.heldSince ? ` · held since ${held.heldSince}` : '')
      }
      source={`book ${book.bookAt} · shift window ${book.window} min · live book ${Math.round(book.ttlSec / 60)} min`}
      info={`Every tenor's current and prior benchmark is listed whether or not it has a quote. Cons % = MP (${book.mpRefDate} close) + the bucket's median quote-versus-MP shift. Move bp is the bucket shift, not this issue's own. A shift held through a quiet period is marked and the curve line is dashed; a shift is held for at most ${book.holdMaxMin} minutes and after that the bucket has no shift rather than a stale one. Under 1Y a shift is shown only when it comes from that bucket's own quotes. Bid share is dealers bidding over all dealers quoting in the live book; Axe B/S counts quotes with a side but no level; a blank cell means nothing was quoted.`}
      fill
    >
      <GridTable
        cols={cols}
        rows={shown}
        rowH={ROW_H}
        headH={HEAD_H}
        rowKey={(r) => r.code}
        selected={(r) => r.code === sel}
        onPick={(r) => onPick(r.code)}
        rowTip={tip}
      />
    </Panel>
  )
}

/* ── Curve ─────────────────────────────────────────────────────────────────── */

/** 로그 가로축 — 앱이 이미 쓰는 그 자(`curveAxis.logPos` 와 같은 모양). */
function logPos(y: number, lo: number, hi: number): number {
  const a = Math.log(Math.max(0.08, lo))
  const b = Math.log(Math.max(a + 0.01, hi))
  return (Math.log(Math.max(0.08, y)) - a) / (b - a)
}

const MIDS: Record<string, number> = {
  '<1Y': 0.5, '1-2Y': 1.5, '2-3Y': 2.5, '3-5Y': 4, '5-10Y': 7.5, '>10Y': 20,
}

export function Curve({
  book,
  sel,
  onPick,
}: {
  book: Book
  sel: string | null
  onPick: (c: string) => void
}) {
  const H = useBoxH('ob-curve', 196)
  const W = 520
  const PAD = {l: 38, r: 10, t: 12, b: 20}
  const byCode = new Map(book.issues.map((r) => [r.code, r]))
  const pts = book.quotes
    .filter((q) => q.rank && q.vsMpBp != null && q.code != null)
    .map((q) => ({q, iss: byCode.get(q.code as string)}))
    .filter((x) => x.iss?.ttmYears != null)
  const shiftPts = book.buckets
    .filter((b) => b.shiftBp != null)
    .map((b) => ({x: MIDS[b.bucket] ?? 1, v: b.shiftBp as number, b}))
    .sort((a, b) => a.x - b.x)
  const held = book.buckets.find((b) => b.shiftSource === 'held')
  const vals = [...pts.map((p) => p.q.vsMpBp as number), ...shiftPts.map((s) => s.v), 0]
  const lo = Math.min(...vals) - 1
  const hi = Math.max(...vals) + 1
  const xs = (ttm: number) => PAD.l + logPos(ttm, 0.25, 30) * (W - PAD.l - PAD.r)
  const ys = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo || 1)) * (H - PAD.t - PAD.b)

  /* ★★★ **말풍선을 `<title>` 에서 `TipBox` 로 옮겼다 (2026-12-17).**
   *
   * 무엇이 고장나 있었나. 점마다 SVG `<title>` 을 달고 있었다. 그것은 **브라우저가 제
   * 모양으로 1초쯤 뒤에** 띄우는 쪽지라 ① 이 앱의 말풍선 한 벌(`ChartTip`)과 모양이
   * 다르고 ② 손가락이 멈춰야 뜨고 ③ **말풍선을 세는 검사기가 못 본다**
   * (`check_tip.py::TIP_JS` 는 그림 위에 뜬 `.astryx-card` 를 센다). 그래서 이 그림은
   * 말풍선이 있는데도 「없음」으로 찍혔다.
   *
   * ⚠ 접근성을 **줄이지 않았다** — `<title>` 이 주던 이름을 `aria-label` 이 그대로 든다.
   *   점에 `role="img"` 를 **달지 않는다**: `check_tip.py::CHART_SEL` 이 `[role="img"]`
   *   를 「그림 하나」로 세므로, 달면 점 수백 개가 전부 그림으로 세어진다.
   *
   * ★ 자리는 **마우스 좌표**로 잡는다(SVG 좌표가 아니라). 이 `<svg>` 는
   *   `viewBox="0 0 520 H"` 에 `width="100%"` 라 가로가 **늘어나 있어서**, 사용자 단위를
   *   픽셀로 되돌리려면 배율을 또 재야 한다. 포인터 좌표는 이미 픽셀이다.
   */
  const [hover, setHover] = useState<
    {x: number; y: number; head: string; body: string; left: boolean} | null
  >(null)
  /*  기준 상자는 **`<svg>` 자신**이다. ref 를 따로 들 필요가 없다(`ownerSVGElement`).
      그 상자가 곧 위 `tipStyle.frame` 의 안쪽이라 두 좌표계가 같다. */
  const showTip =
    (head: string, body: string) => (e: React.MouseEvent<SVGElement>) => {
      const b = e.currentTarget.ownerSVGElement?.getBoundingClientRect()
      if (b == null) return
      const x = e.clientX - b.left
      setHover({
        x,
        y: e.clientY - b.top,
        head,
        body,
        left: x + TIP_W + TIP_GAP * 2 > b.width,
      })
    }
  const hideTip = () => setHover(null)

  return (
    <Panel
      id="ob-curve"
      title="커브 · 민평 대비 호가"
      source={`all maturities · live book ${Math.round(book.ttlSec / 60)} min${held?.heldSince ? ` · held since ${held.heldSince}` : ''}`}
      info={`Each point is one live quote plotted at its own deviation from MP. The solid line is the bucket shift (Consensus); it is dashed while the shift is being held through a quiet period, which lasts at most ${book.holdMaxMin} minutes. A point above the line is cheap for a buyer.`}
      fill
    >
      {pts.length === 0 && shiftPts.length === 0 ? (
        <Text type="supporting" color="secondary">
          No quote is live in the book right now.
        </Text>
      ) : (
        <>
          {/*  말풍선이 `position:absolute` 라 **기준 상자**가 필요하다. 그림은 그대로
               흐름에 있다. `SeriesChart` 가 쓰는 그 꼴이다(그 파일 :546). */}
          <VStack xstyle={tipStyle.frame}>
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img"
               aria-label="Quotes versus MP by maturity">
            <line x1={PAD.l} x2={W - PAD.r} y1={ys(0)} y2={ys(0)}
                  stroke="currentColor" strokeOpacity={0.45} strokeDasharray="4 3" />
            <text x={PAD.l + 2} y={ys(0) - 4} fontSize={9} fill="currentColor" opacity={0.6}>
              MP, prior close
            </text>
            {shiftPts.length > 1 && (
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth={1.6}
                strokeDasharray={held ? '5 4' : undefined}
                points={shiftPts.map((s) => `${xs(s.x)},${ys(s.v)}`).join(' ')}
              />
            )}
            {shiftPts.map((s) => (
              <circle
                key={s.b.bucket}
                cx={xs(s.x)}
                cy={ys(s.v)}
                r={3}
                fill="currentColor"
                aria-label={`Consensus for ${s.b.bucket} sits ${num(s.v, 1, true)} bp from MP, from ${s.b.nQuote} quotes by ${s.b.nDealer} dealers (${s.b.shiftSource}${s.b.heldSince ? `, held since ${s.b.heldSince}` : ''}).`}
                onMouseEnter={showTip(
                  `Consensus · ${s.b.bucket}`,
                  `${num(s.v, 1, true)} bp from MP, from ${s.b.nQuote} quotes by ${s.b.nDealer} dealers (${s.b.shiftSource}${s.b.heldSince ? `, held since ${s.b.heldSince}` : ''}).`,
                )}
                onMouseMove={showTip(
                  `Consensus · ${s.b.bucket}`,
                  `${num(s.v, 1, true)} bp from MP, from ${s.b.nQuote} quotes by ${s.b.nDealer} dealers (${s.b.shiftSource}${s.b.heldSince ? `, held since ${s.b.heldSince}` : ''}).`,
                )}
                onMouseLeave={hideTip}
              />
            ))}
            {pts.map(({q, iss}) => {
              const x = xs(iss?.ttmYears as number)
              const y = ys(q.vsMpBp as number)
              const on = sel != null && q.code === sel
              const tip =
                `${q.code}: ${q.side === 'OFFER' ? 'an offer' : 'a bid'} ` +
                `${num(q.vsMpBp, 1, true)} bp from MP at ${q.t}.` +
                (q.side === 'OFFER'
                  ? ' Above the consensus line means cheap for a buyer.'
                  : '')
              return q.side === 'OFFER' ? (
                <polygon
                  key={q.id}
                  points={`${x},${y - 4} ${x - 3.6},${y + 3} ${x + 3.6},${y + 3}`}
                  fill="var(--color-data-categorical-orange)" fillOpacity={on ? 1 : 0.72}
                  stroke={on ? 'currentColor' : 'none'} strokeWidth={0.8}
                  onClick={() => q.code && onPick(q.code)} cursor="pointer"
                  aria-label={tip}
                  onMouseEnter={showTip(`${q.code} · offer`, tip)}
                  onMouseMove={showTip(`${q.code} · offer`, tip)}
                  onMouseLeave={hideTip}
                />
              ) : (
                <circle key={q.id} cx={x} cy={y} r={3.2}
                        fill="var(--color-data-categorical-blue)" fillOpacity={on ? 1 : 0.72}
                        stroke={on ? 'currentColor' : 'none'} strokeWidth={0.8}
                        onClick={() => q.code && onPick(q.code)}
                        cursor="pointer"
                        aria-label={tip}
                        onMouseEnter={showTip(`${q.code} · bid`, tip)}
                        onMouseMove={showTip(`${q.code} · bid`, tip)}
                        onMouseLeave={hideTip} />
              )
            })}
            {[1, 2, 3, 5, 10, 20, 30].map((t) => (
              <text key={t} x={xs(t)} y={H - 6} fontSize={9} textAnchor="middle"
                    fill="currentColor" opacity={0.6}>{`${t}Y`}</text>
            ))}
            {[lo, (lo + hi) / 2, hi].map((v) => (
              <text key={v} x={2} y={ys(v) + 3} fontSize={9} fill="currentColor"
                    opacity={0.6}>{v.toFixed(0)}</text>
            ))}
          </svg>
          {hover == null ? null : (
            <VStack xstyle={tipStyle.at(hover.x, hover.y, hover.left)}>
              {/*  상자와 줄은 **한 벌**(`ChartTip`)이다. 자리만 여기서 잡는다. */}
              <TipBox head={hover.head}>
                <TipNote>{hover.body}</TipNote>
              </TipBox>
            </VStack>
          )}
          </VStack>
          <Text type="supporting" color="secondary">
            {`Orange triangle = live offer, blue circle = live bid, each at its own deviation from MP. An offer above the Consensus line is cheap for a buyer.${held?.heldSince ? ` The line is dashed because the shift is held since ${held.heldSince}.` : ''}`}
          </Text>
        </>
      )}
    </Panel>
  )
}
