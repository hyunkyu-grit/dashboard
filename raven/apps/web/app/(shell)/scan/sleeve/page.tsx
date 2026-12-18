import { EmptyState } from '@/components/EmptyState'
import { InnerTabs, pickView } from '../_parts'
import { Momentum } from './_Momentum'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { type Good, MISSING, signed, toneClass } from '@/lib/format'
import {
  MOMENTUM_SLEEVE_FILE,
  MOMENTUM_SLEEVE_HOWTO,
  readMomentumSleeve,
  readScanTa,
  momentumView,
  SCAN_TA_SOURCE,
  SCAN_TA_HOW,
  type SleeveSignalRow,
  sleeveAgeDays,
} from '../_data'

/* 탐색 › 모멘텀 슬리브 — **「오늘 뭘 치나」** 한 질문.
 *
 * [OWNER 2026-11-10] 「모멘텀부터 시뮬레이션까지 쭉 가자」.
 *
 * ── ★ 이 화면은 «진입 신호»가 아니다 ─────────────────────────────────────────
 * 사전등록된 북(IRS 50/50 슬리브 · 2026-09-15 동결)은 **매일 크기가 바뀌는 연속 북**이다.
 * 그래서 여기 적는 수는 「들어가라/나와라」가 아니라 **어제와의 차이**, 곧 리밸런싱
 * 주문표다. v2 가 그 자리에 적어 둔 말이 정확하다 — 「목표가 아니라 어제와의 차이예요.
 * **1억 미만은 호가 단위와 수수료를 못 이겨서 주문을 안 내요.**」
 *
 * ── 왜 덤프인가 ──────────────────────────────────────────────────────────────
 * **사용자 노브가 0 개**다(v2 `MomentumPage` 「숫자는 전부 서버가 끝낸다」) ⇒ 파라미터
 * 공간이 닫혀 있어 덤프 시각에 한 번 받으면 된다. 라이브 프록시가 필요한 것은 노브가
 * 열린 화면(MR 전략실)과 입력을 보내는 화면(시뮬레이션)뿐이다.
 *
 * ── ★★★ 부호 — 이 자리에서 틀리면 화면이 거꾸로 말한다 ──────────────────────
 * v2 의 계열은 **−bp** 로 저장돼 `signal: +1` 이 **리시브**다. 「금리가 오르나 내리나」는
 * **`rate`(= −signal)** 를 본다. 저쪽이 두 수를 **둘 다** 주므로 **우리가 안 뒤집는다**.
 * 색은 좋/나쁨 축이라 금리 칸은 `good='down'`(내리면 좋다), 손익 칸은 `good='up'` 이다.
 *
 * ── 규율 ──────────────────────────────────────────────────────────────────────
 * · **화면은 셈하지 않는다** — 주문·밴드·증거금·합성·성과는 전부 서버가 낸다.
 * · **0 과 못 잼을 섞지 않는다** — 못 잰 칸은 `-`.
 * · **채점 전은 수를 비우지 않는다** — 이 북은 동결·채점 중이라 수를 적어도 된다.
 *   채점 전이면 그 사실을 **글자로** 적는다(`사전등록 레인만` 규약).
 */

export const dynamic = 'force-dynamic'

/**
 * 변화 한 칸 — **부호 + 칠**(글리프 없음).
 *
 * ⛔ `DeltaCell` 을 쓰지 않는다 — [OWNER 2026-11-05 C3] 가 화살표 글리프를 금지했고
 *   `guards/delta-shape.test.ts` 가 **새 파일의 허용량을 0** 으로 둔다.
 * ⛔ `components/prim/Delta` 도 못 쓴다 — 그것은 **레지스트리 계열**만 그린다
 *   (`Reading` 을 받아 방향·소수를 꺼낸다). 슬리브 계열은 레지스트리 밖이고
 *   그 미완은 `docs/DECISIONS.md` ⬜5 다.
 * ⇒ `flow/intraday` 가 만난 같은 벽이고 그 화면이 고른 길을 따른다 —
 *   색 이름을 짓는 곳은 `lib/format` 한 곳이므로 규약은 그대로 지킨다.
 */
function Chg({
  v,
  good,
  digits = 2,
}: {
  v: number | null | undefined
  /** 어느 쪽이 **우리에게** 좋은가. `'none'` 이면 색을 안 입힌다. */
  good: Good
  digits?: number
}) {
  if (v == null || !Number.isFinite(v)) {
    return <span className="text-[var(--color-fg-muted)]">{MISSING}</span>
  }
  return <span className={`sr-tnum ${toneClass(v, good)}`}>{signed(v, digits)}</span>
}

/** 유지 일수 — 「부호가 안 바뀌고 이어진 날」. 수에 좋/나쁨이 없어 **잉크**로 둔다. */
function Hold({ days }: { days: number | null | undefined }) {
  return (
    <span className="text-[var(--color-fg-muted)]">
      {days == null ? MISSING : `${signed(days)}일`}
    </span>
  )
}

/** 신호 한 칸 — **금리 방향**(`rate`)을 적는다. t 통계는 잉크로 옆에 둔다. */
function Cell({ row, lookback }: { row: SleeveSignalRow; lookback: number }) {
  const c = row.cells.find((x) => x.lookback === lookback)
  if (!c || c.rate == null) return <td className="sr-num">{MISSING}</td>
  return (
    <td className="sr-num">
      {/* 금리가 내리면 우리에게 좋다 ⇒ good="down". 기본값과 같지만 **적는 것이 규약**이다. */}
      <Chg v={c.rate} good="down" />
      <span className="ml-1 text-[var(--color-fg-muted)]">
        t {c.tstat == null ? MISSING : signed(c.tstat, 2)}
      </span>
    </td>
  )
}

function SleevePanels() {
  /* 동기다 — 덤프 파일을 읽는 것뿐이라 기다릴 것이 없다. */
  const d = readMomentumSleeve()

  if (!d) {
    return (
      <PanelGrid rows={1}>
        <Panel title="탐색 › 모멘텀 슬리브" status="empty">
          <EmptyState
            kind="not-built"
            what="주문표(만기물 × 어제와의 차이) · 추세 신호 격자 · 거시 테마 · 표본내 성과"
            source="sauron-v2 :8200 /api/momentum/sleeve → public/data/momentum_sleeve.json"
            detail={`덤프 없음 (${MOMENTUM_SLEEVE_FILE}) · 뜨는 법 ${MOMENTUM_SLEEVE_HOWTO}`}
          />
        </Panel>
      </PanelGrid>
    )
  }

  const { registry, legs, signals, perf, unit } = d
  const age = sleeveAgeDays(d)
  const trading = legs.filter((l) => l.trade).length

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* 메타 줄 — 코이핀의 `Displaying …` 자리. **명사로 끝낸다.**
          ⚠ 나이는 **달력일**이다(저쪽이 휴장 달력을 안 준다) — 글자로 그렇게 적는다. */}
      <div className="text-label flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[var(--color-fg-secondary)]">
        <span className="text-[var(--color-fg)]">{registry.book ?? '슬리브'}</span>
        <span>{registry.instrument}</span>
        <span>동결 {d.freeze}</span>
        <span>{d.scored ? '채점 중' : '채점 전'}</span>
        <span>
          기준일 {d.asof}
          {age == null ? '' : ` · ${signed(age)}일 전(달력)`}
        </span>
        <span>단위 {unit}</span>
        <span>
          주문 {signed(trading)} / {signed(legs.length)}
        </span>
      </div>

      <div className="min-h-0 flex-1">
        {/* ⚠ `rows` 를 안 준다 — 표가 두세 줄인데 높이를 반씩 나눠 주면 패널 밑이 크게
            빈다([OWNER] 「밑에 비어서도 안 되고」). 내용 높이로 세워도 이 화면은 창이
            안 구른다 — 재는 자는 `tools/check_scroll.py` 다. */}
        <PanelGrid>
          <Panel
            span={2}
            title="오늘 칠 것 — 어제와의 차이"
            source={`${d.source.table} · ${d.asof} · ${unit}`}
          >
            <div className="flex flex-col gap-1">
              {/* 「답」 — 스크롤 없이 보이는 큰 수 셋. */}
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <span className="text-stat sr-tnum">{signed(d.faceTotal, 2)}</span>
                <span className="text-label text-[var(--color-fg-muted)]">
                  목표 명목 {unit}
                </span>
                <span className="text-label text-[var(--color-fg-secondary)]">
                  증거금 {signed(d.marginNeed, 2)} / 한도 {signed(d.mrMargin, 2)} · 여유{' '}
                  {signed(d.headroom, 2)} · kMr {signed(d.kMr, 4)}
                </span>
                <span className="text-label ml-auto text-[var(--color-fg-muted)]">
                  최소 티켓 {signed(d.minTicket, 2)} · 밴드 {signed(d.bandFrac, 4)} ({d.bandFrom}~)
                </span>
              </div>

              {/* ★ **덤프가 세고도 아무도 안 읽던 다섯**을 적는다 — 2026-11-11.
                  `tools/check_dump_consumers.py` 가 `linked`·`mult`·`faceAfter`·`turnover` 를
                  **소비자 0** 으로 집었다. 다섯 다 **사이징의 사실**이라 바로 윗줄(명목·증거금·
                  티켓·밴드)과 같은 자리에 속한다 — 캐 놓고 안 그리면 「지었다」는 착각만 남는다.
                  ⚠ `linked` 가 거짓이면 **까닭(`linkedWhy`)을 적는다.** 「안 이어졌다」만 적으면
                    왜인지 알 길이 없고, 그건 이 리포가 금지한 「0 과 못 잼을 섞는」 모양이다. */}
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <span className="text-label text-[var(--color-fg-secondary)]">
                  배수 {signed(d.mult, 2)}× · 체결 후 명목 {signed(d.faceAfter, 2)} {unit} ·
                  회전 {signed(d.turnover, 2)} {unit}
                </span>
                <span className="text-label ml-auto text-[var(--color-fg-muted)]">
                  {d.linked
                    ? 'MR 한도에 이어짐'
                    : `MR 한도에 안 이어짐${d.linkedWhy ? ` — ${d.linkedWhy}` : ' — 까닭 미기재'}`}
                </span>
              </div>

              <table className="sr-table">
                <thead>
                  <tr>
                    <th>만기물</th>
                    <th className="sr-num">DV01 (원/bp)</th>
                    <th className="sr-num">어제 ({unit})</th>
                    <th className="sr-num">목표 ({unit})</th>
                    <th className="sr-num">차이 ({unit})</th>
                    <th className="sr-num">밴드 ({unit})</th>
                    <th className="sr-num">주문 ({unit})</th>
                    <th>친다</th>
                  </tr>
                </thead>
                <tbody>
                  {legs.map((l) => (
                    <tr key={l.tenor}>
                      <td>{l.tenor}</td>
                      {/* DV01 은 크기이지 좋/나쁨이 아니다 — 잉크로 둔다. */}
                      <td className="sr-num text-[var(--color-fg-muted)]">
                        {l.dv01 == null ? MISSING : signed(l.dv01)}
                      </td>
                      {/* 부호 있는 액면 — 리시브가 +다. 「좋다」가 아니므로 색을 안 입힌다. */}
                      <td className="sr-num">
                        <Chg v={l.prevSigned} good="none" />
                      </td>
                      <td className="sr-num">
                        <Chg v={l.signedFace} good="none" />
                      </td>
                      <td className="sr-num">
                        <Chg v={l.delta} good="none" />
                      </td>
                      <td className="sr-num text-[var(--color-fg-muted)]">
                        {l.band == null ? MISSING : signed(l.band, 2)}
                      </td>
                      <td className="sr-num">
                        <Chg v={l.order} good="none" />
                      </td>
                      <td className={l.trade ? '' : 'text-[var(--color-fg-muted)]'}>
                        {l.trade ? '친다' : '1억 미만'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {/* 건조한 한 줄. 까닭은 코드 주석으로 내렸다. */}
              <p className="text-label pt-1 text-[var(--color-fg-secondary)]">
                목표가 아니라 어제와의 차이 · 1억 미만은 호가 단위·수수료를 못 이겨 주문 없음 ·
                부호는 리시브 +
              </p>
            </div>
          </Panel>

          <Panel
            span={1}
            title="거시 테마"
            source={`${signals.themes.length}개 · 거시부호 ${signed(signals.macroRate, 2)}`}
          >
            <table className="sr-table">
              <thead>
                <tr>
                  <th>테마</th>
                  {/* ★ 머리는 **수와 같은 것**을 가리켜야 한다. 저쪽이 테마에는 `rate` 를
                      안 주므로 우리는 북 부호를 그대로 그린다 ⇒ 머리도 그렇게 적는다.
                      글자와 수가 다른 것을 가리키는 것이 가장 나쁜 결함이다. */}
                  <th className="sr-num">부호 (북)</th>
                  <th className="sr-num">유지</th>
                </tr>
              </thead>
              <tbody>
                {signals.themes.map((t) => (
                  <tr key={t.theme}>
                    <td>{t.theme}</td>
                    {/* ★ 테마의 `sign` 은 **북 규약**(+1 리시브)이다. 금리 방향은 그 반대이고,
                        저쪽이 테마에는 `rate` 를 안 실어 준다 ⇒ **화면이 뒤집지 않는다.**
                        부호 그대로 적고 머리에 「북 부호」라 쓴다 — 지어내지 않는 쪽이 맞다. */}
                    <td className="sr-num">
                      <Chg v={t.sign} good="none" digits={0} />
                    </td>
                    <td className="sr-num">
                      <Hold days={t.holdDays} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-label pt-2 text-[var(--color-fg-secondary)]">
              부호는 북 규약(+1 리시브) · 금리 방향은 그 반대 · 유지는 부호가 안 바뀐 날
            </p>
          </Panel>

          <Panel
            span={2}
            title={`추세 신호 — ${signals.signal ?? ''} · 룩백 ${signals.lookbacks.length}`}
            source={`금리 방향(= −신호) · t 통계 · ${d.asof}`}
          >
            <table className="sr-table">
              <thead>
                <tr>
                  <th>만기물</th>
                  <th className="sr-num">par (bp)</th>
                  {signals.lookbacks.map((lb) => (
                    <th key={lb} className="sr-num">
                      {lb}일
                    </th>
                  ))}
                  <th className="sr-num">합성</th>
                  <th className="sr-num">동의</th>
                  <th className="sr-num">유지</th>
                </tr>
              </thead>
              <tbody>
                {signals.rows.map((r) => (
                  <tr key={r.tenor}>
                    <td>{r.tenor}</td>
                    {/* par 금리는 **수준**이다 — 레벨에는 색을 안 입힌다(캐논). */}
                    <td className="sr-num text-[var(--color-fg-muted)]">
                      {r.rate == null ? MISSING : signed(r.rate, 2)}
                    </td>
                    {signals.lookbacks.map((lb) => (
                      <Cell key={lb} row={r} lookback={lb} />
                    ))}
                    <td className="sr-num">
                      <Chg v={r.compositeRate} good="down" digits={3} />
                    </td>
                    <td className="sr-num text-[var(--color-fg-muted)]">
                      {r.agree == null ? MISSING : `${signed(r.agree)}/${signed(r.of)}`}
                    </td>
                    <td className="sr-num">
                      <Hold days={r.holdDays} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-label pt-2 text-[var(--color-fg-secondary)]">
              칸은 금리 방향(= −신호) · 동의는 합성과 같은 부호인 룩백 수 · 색은 내리면 초록
            </p>
          </Panel>

          <Panel
            span={1}
            title="표본내 성과"
            source={
              perf.window?.start
                ? `${perf.window.start} ~ ${perf.window.end} · ${unit}`
                : `${unit}`
            }
          >
            <table className="sr-table">
              <thead>
                <tr>
                  <th>다리</th>
                  <th className="sr-num">연손익</th>
                  <th className="sr-num">연변동</th>
                  <th className="sr-num">MDD</th>
                  <th className="sr-num">샤프</th>
                </tr>
              </thead>
              <tbody>
                {perf.rows.map((r) => (
                  <tr key={r.leg}>
                    <td>{r.leg}</td>
                    {/* 손익은 오르면 좋다 ⇒ good="up". */}
                    <td className="sr-num">
                      <Chg v={r.annPnl} good="up" />
                    </td>
                    {/* 변동성·MDD 는 크기다 — 좋/나쁨이 아니라 잉크. */}
                    <td className="sr-num text-[var(--color-fg-muted)]">
                      {r.annVol == null ? MISSING : signed(r.annVol, 2)}
                    </td>
                    <td className="sr-num text-[var(--color-fg-muted)]">
                      {r.maxDrawdown == null ? MISSING : signed(r.maxDrawdown, 2)}
                    </td>
                    <td className="sr-num text-[var(--color-fg-muted)]">
                      {r.sharpe == null ? MISSING : signed(r.sharpe, 3)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-label pt-2 text-[var(--color-fg-secondary)]">
              {/* ⚠ **표본내**다 — 동결 이후 성적이 아니다. 그 둘을 안 섞는 것이 규약이다. */}
              표본내 ({perf.rows[0]?.days == null ? MISSING : signed(perf.rows[0].days)}일) ·
              동결 뒤 채점은 원장이 쌓인 뒤 · 적중 {signed(d.histHitDays)} / {signed(d.histDays)}
            </p>
          </Panel>
        </PanelGrid>
      </div>
    </div>
  )
}

/* ── 목업 15 「모멘텀」이 기본 보기다. 슬리브 주문 판은 `?v=sleeve` 로 남는다(오너 제품). ── */
const VIEWS = [{ id: 'mom', label: '추세 신호' }, { id: 'sleeve', label: '슬리브 주문' }] as const

function MomentumPanels() {
  const d = readScanTa()
  if (!d || d.instruments.length === 0) {
    return (
      <Panel title="탐색 › 모멘텀" status="empty">
        <EmptyState kind="source-down" what="국채선물 일봉 — 추세 신호와 전환 가격" source={SCAN_TA_SOURCE} detail={SCAN_TA_HOW} />
      </Panel>
    )
  }
  const insts = d.instruments.map((i) => {
    const closes = i.ohlc.bars.map((b) => b[3] ?? null)
    return { id: i.id, label: i.label, dates: i.ohlc.dates, closes, view: momentumView(closes) }
  })
  return <Momentum insts={insts} />
}

export default async function Page({ searchParams }: { searchParams: Promise<{ v?: string | string[] }> }) {
  const v = pickView(VIEWS, (await searchParams).v)
  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <InnerTabs base="/scan/sleeve" views={VIEWS} current={v} />
      <div className="min-h-0 flex-1">{v === 'sleeve' ? <SleevePanels /> : <MomentumPanels />}</div>
    </div>
  )
}
