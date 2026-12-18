/*  ★ 2026-11-12 [OWNER §0 ③] 탐색 10 → 4 — 이 파일은 옛 `scan/plan` 의 몸통을 **그대로**
    옮긴 것이다(지우기이지 짓기가 아니다). 옛 주소는 307 로 여기 온다. */
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { MISSING, costLabel, signed, toneClass, type Good } from '@/lib/format'
import {
  asofText,
  bandStatHelpPerRow,
  bandStatLabelPerRow,
  ENGINE_SIGMA_NOTE,
  MR_PLAN_FILE,
  MR_PLAN_HOWTO,
  type MrPlanRow,
  readMrPlan,
} from '../_data'

/** 1년 손익 열의 각주 — 백엔드가 「화면 각주가 적는다」라 한 그 문장 (DEFS-LOCK D5). */
const PLAN_PNL_FOOTNOTE =
  '1년 손익 — 조건을 고른 창과 성과를 잰 창이 **같다**(둘 다 1년). 그래서 이 수는 격자에서 가장 좋았던 칸의 값이고 **성과가 아니라 선택의 산물**이다. 표본밖 기대값이 아니다.'

/** 그 줄의 창·밴드 한 줄 — 줄마다 다르므로 칸이 진다. */
function rowBandHelp(r: MrPlanRow): string {
  const w = r.cond?.lookback
  const k = r.cond?.entryZ
  if (typeof w !== 'number' || typeof k !== 'number') return ENGINE_SIGMA_NOTE
  return bandStatHelpPerRow(w, k)
}

/* 탐색 › MR 계획 — **「오늘 무엇을, 어디서, 어느 쪽으로 치나」** 한 질문.
 *
 * [OWNER 2026-11-10] 「모멘텀부터 시뮬레이션까지 쭉 가자」. 그 둘째.
 *
 * ── `scan/mr`(MR 보드)와 무엇이 다른가 ───────────────────────────────────────
 * 보드는 **지금 상태**를 답한다(무엇이 밴드 밖에 섰나 · 수준 · z · %B). 계획면은 거기에
 * **칠 자리**를 더한다 — 방향마다 **진입·청산·손절** 세 레벨, 수렴으로 벌 bp 에서
 * 캐리·롤로 낼 bp 를 뺀 **남는 bp**, 그리고 1년 성적으로 매긴 **순위**.
 * ⇒ 같은 자료의 다른 질문이라 **탭을 늘렸다**([OWNER 2026-11-09] 「양이 넘치면 탭에
 *   양을 늘리면 그만임」). 보드를 고쳐 쓰지 않는다 — 둘 다 보는 때가 다르다.
 *
 * ── ★★★ 셈은 저쪽이 한다 — 두 번째 판본 금지 ──────────────────────────────
 * 스프레드 손익의 정본은 `backend/app/main.py::_mr_leg` → `mrbacktest.simulate` 이고
 * 그 함수를 `/strategy`·`/book`·`/optimize`·`/plan` **넷이 공유**한다. 여기서 다시
 * 셈하면 같은 전략의 성적이 두 자리에서 갈린다.
 *
 * ── 규율 ──────────────────────────────────────────────────────────────────────
 * · **기준일이 셋이다**(BSS·선물·IRS). 하나로 묶지 않는다 — `asofText` 가 다르면 셋을 적는다.
 * · **돈은 만원 · 수준과 캐리는 bp.** 환산은 덤프가 한 번만 했다.
 * · **`real=false` 는 엔진 근사다** — 실가격이 아니라고 화면이 적는다.
 * · **색은 좋/나쁨 축** — z·%B·수준은 「싸냐 비싸냐」라 `good='none'`(색 없음),
 *   손익만 `good='up'`. 포지션을 모르면서 방향에 색을 입히면 화면이 판단을 지어낸다.
 */


/** 변화 한 칸 — **부호 + 칠**(글리프 없음 · [OWNER 2026-11-05 C3]). */
function Chg({
  v,
  good,
  digits = 2,
}: {
  v: number | null | undefined
  good: Good
  digits?: number
}) {
  if (v == null || !Number.isFinite(v)) {
    return <span className="text-[var(--color-fg-muted)]">{MISSING}</span>
  }
  return <span className={`sr-tnum ${toneClass(v, good)}`}>{signed(v, digits)}</span>
}

/** 상태 — 밴드 **밖**인지 **되들어오는 중**인지. 글자가 그대로 사실이다. */
function State({ s }: { s: MrPlanRow['state'] }) {
  if (!s?.kind) return <span className="text-[var(--color-fg-muted)]">{MISSING}</span>
  return (
    <span className="text-[var(--color-fg-secondary)]">
      {s.kind}
      {s.days == null ? '' : ` ${signed(s.days)}일`}
    </span>
  )
}

export function PlanPanels() {
  /* 동기다 — 덤프 파일을 읽는 것뿐이라 기다릴 것이 없다. */
  const d = readMrPlan()

  if (!d) {
    return (
      <PanelGrid rows={1}>
        <Panel title="탐색 › MR 계획" status="empty">
          <EmptyState
            kind="not-built"
            what="괴리도 순위 · 방향별 진입·청산·손절 · 캐리/롤 뺀 남는 bp · 1년 성적"
            source="sauron-v2 :8200 /api/mr/plan → public/data/mr_plan.json"
            detail={`덤프 없음 (${MR_PLAN_FILE}) · 뜨는 법 ${MR_PLAN_HOWTO}`}
          />
        </Panel>
      </PanelGrid>
    )
  }

  const { params, rows, watch, unitMoney } = d
  const top = rows[0]
  /*  ⚠ **칸 수를 글자로 적지 않는다** — 격자 구성이 바뀌면 한 자리가 조용히 낡는다
      (`EXPLORE_SPEC.md` ① 의 그 결함). 응답의 `cond.cells` 를 읽는다. */
  const topCells = top?.cond?.cells ?? null
  const approx = rows.filter((r) => !r.real).length

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* 메타 줄 — **명사로 끝낸다.** 기준일은 다르면 셋을 다 적는다. */}
      <div className="text-label flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[var(--color-fg-secondary)]">
        <span className="text-[var(--color-fg)]">기준일 {asofText(d.asof)}</span>
        <span>창 {params.span}</span>
        <span>순위 {params.rankKey}</span>
        {/*  ★ **단위와 기준을 같이 적는다** (DEFS-LOCK D4, 2026-11-12). 리포에 `0.5` 가
             세 물건이었다 — bp·거래당(MR) · 틱·편도(추세 엔진) · bp·왕복(지표 레인).
             엔진에 넣는 값은 그대로 두고 **보여 줄 때만** 「bp 왕복」으로 옮긴다. */}
        <span title="MR 엔진의 비용 규약은 「거래 한 번 Nbp」다 [OWNER]. 왕복은 두 번이라 그 두 배다 — 「남는 bp」가 빼는 수가 이 왕복값이다.">
          비용 {params.costBp == null ? MISSING : costLabel(params.costBp, 'per-trade-bp').text}
        </span>
        <span>명목 {signed(params.notionalManPerBp, 0)}만원/bp</span>
        <span>캐리 {params.carry ? '켬' : '끔'}</span>
        <span>
          줄 {signed(d.total)} · 끝 {signed(d.done)} · 남음 {signed(d.pending)}
        </span>
        {/* ⚠ 「엔진 근사」를 수로 적는다 — 섞여 있으면 사람이 알아야 한다. */}
        {approx > 0 ? <span>엔진 근사 {signed(approx)}</span> : null}
        <span>돈 {unitMoney}</span>
      </div>

      <div className="min-h-0 flex-1">
        {/* ⚠ `rows` 를 **준다** — 순위표가 25줄이라 내용 높이로 두면 **창이 구른다**
            (실측 2026-11-10: 1440×900 에서 본문 505px 넘침). 줄 수를 주면 패널이
            제 높이를 받고 긴 표는 **상자 안에서** 구른다 — 창=금지 · 상자=허용
            ([OWNER 2026-11-03] 「상자 안 스크롤 유지」). */}
        <PanelGrid rows={2}>
          <Panel
            span={2}
            title={`괴리도 순위 — ${params.rankKey} 기준`}
            source={`${d.source.table} · ${signed(rows.length)}줄`}
          >
            <table className="sr-table">
              <thead>
                <tr>
                  <th className="sr-num">#</th>
                  <th>계열</th>
                  <th className="sr-num">수준</th>
                  <th className="sr-num">전일</th>
                  <th className="sr-num">평균</th>
                  {/* ★ 창·밴드가 **줄마다 다르다**(격자가 고른 조건) ⇒ 머리는 그 사실을
                      적고 줄별 수는 칸의 tooltip 이 진다 (DEFS-LOCK D3). */}
                  <th className="sr-num" title={`${bandStatLabelPerRow('z')} — (수준 − 중심선) ÷ 표본 σ(ddof=1). 창·밴드는 계열마다 다르다(격자가 고른 조건) — 칸에 손을 올리면 그 줄의 수가 뜬다. 보드의 z 와 **다른 창**이다.`}>
                    {bandStatLabelPerRow('z')}
                  </th>
                  <th className="sr-num" title={`${bandStatLabelPerRow('%B')} — (수준 − 아래밴드) ÷ (위 − 아래) × 100. 0~100 밖이 정상이다(밴드 밖). 표본 σ 로 옮긴 수다.`}>
                    {bandStatLabelPerRow('%B')}
                  </th>
                  <th title={ENGINE_SIGMA_NOTE}>상태</th>
                  <th
                    className="sr-num"
                    title="진입 문턱에 닿은 방향 수 / 거래할 수 있는 방향 수. 레벨은 엔진의 모집단 σ 밴드 그대로다 — 체결을 판정한 선이라 안 옮겼다."
                  >
                    닿은 문턱
                  </th>
                  <th
                    className="sr-num"
                    title={`채택 기준 — 연환산 손익 ÷ 최대낙폭. 이 수가 ${params.span} 창 격자에서 그 줄의 조건을 뽑았다.`}
                  >
                    calmar
                  </th>
                  {/*  ★★★ **「성과가 아니라 선택의 산물」을 머리가 적는다** (DEFS-LOCK D5).
                      고르는 창과 채점하는 창이 같아서(`v2:…/mrplan.py:79-92`) 이 수는
                      격자 1등의 값이다. 백엔드가 「화면 각주가 그 사실을 적는다」라고
                      적어 뒀는데 이관에서 그 문장이 빠져 있었다(`EXPLORE_SPEC.md` ③). */}
                  <th className="sr-num" title={PLAN_PNL_FOOTNOTE}>
                    1년 손익 ({unitMoney}) — 인샘플 최적, {signed(topCells)}칸 중 1위
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const reached = r.triggers.filter((t) => t.reached).length
                  return (
                    <tr key={r.id}>
                      <td className="sr-num text-[var(--color-fg-muted)]">{signed(r.rank)}</td>
                      <td>
                        {r.label}
                        {/* ⚠ 실가격이 아니면 **그 자리에서** 말한다. */}
                        {r.real ? null : (
                          <span className="ml-1 text-[var(--color-fg-muted)]">근사</span>
                        )}
                      </td>
                      {/* 수준은 레벨이다 — 색을 안 입힌다(캐논). */}
                      <td className="sr-num text-[var(--color-fg-muted)]">
                        {r.v == null ? MISSING : `${signed(r.v, 2)}${r.unit}`}
                      </td>
                      {/* 전일 변화는 「싸냐 비싸냐」라 좋/나쁨이 없다 ⇒ 색 없음. */}
                      <td className="sr-num">
                        <Chg v={r.d1} good="none" />
                      </td>
                      <td className="sr-num text-[var(--color-fg-muted)]">{signed(r.ma, 2)}</td>
                      {/* 줄의 창·밴드를 칸이 진다 — 머리에는 한 수를 적을 수 없다(D3). */}
                      <td className="sr-num" title={rowBandHelp(r)}>
                        <Chg v={r.z} good="none" />
                      </td>
                      <td
                        className="sr-num text-[var(--color-fg-muted)]"
                        title={rowBandHelp(r)}
                      >
                        {r.pctB == null ? MISSING : signed(r.pctB, 1)}
                      </td>
                      <td>
                        <State s={r.state} />
                      </td>
                      <td className="sr-num text-[var(--color-fg-muted)]">
                        {signed(reached)} / {signed(r.triggers.length)}
                      </td>
                      <td className="sr-num text-[var(--color-fg-muted)]">
                        {r.perf1y?.calmar == null ? MISSING : signed(r.perf1y.calmar, 2)}
                      </td>
                      {/* 손익은 오르면 좋다 ⇒ good="up". */}
                      <td className="sr-num">
                        <Chg v={r.perf1y?.totalPnl} good="up" digits={0} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </Panel>

          <Panel
            span={1}
            title={watch ? `통합 감시 — ${watch.label}` : '통합 감시'}
            /*  ★ **어느 판의 수인지 적는다** (DEFS-LOCK D3). 이 묶음은 보드와 **같은 함수**
                (`v2:…/mrbook.py::watch`)인데 밴드가 달라 **다른 수**가 나온다(실측 2026-11-11:
                보드 되들어오는 중 2 ↔ 계획 1). 그래서 어느 밴드 위에서 센 것인지를 적어야 한다. */
            source={
              watch
                ? `${signed(watch.n)}계열 · ${watch.asof} · 계열별 격자 밴드 위에서 센 수 — 보드의 고정 밴드판과 다른 수다`
                : ''
            }
          >
            {watch ? (
              <table className="sr-table">
                <tbody>
                  <tr>
                    <td>밴드 밖 (아래)</td>
                    <td className="sr-num">{signed(watch.outLow)}</td>
                  </tr>
                  <tr>
                    <td>밴드 밖 (위)</td>
                    <td className="sr-num">{signed(watch.outHigh)}</td>
                  </tr>
                  <tr>
                    <td>되들어오는 중</td>
                    <td className="sr-num">{signed(watch.reentry)}</td>
                  </tr>
                  <tr>
                    <td>안쪽</td>
                    <td className="sr-num">{signed(watch.inside)}</td>
                  </tr>
                  <tr>
                    <td>|z| 평균</td>
                    <td className="sr-num">{signed(watch.meanAbsZ, 2)}</td>
                  </tr>
                  <tr>
                    <td>가장 벌어진 것</td>
                    <td className="sr-num">
                      {watch.peak ? `${watch.peak.label} ${signed(watch.peak.z, 2)}` : MISSING}
                    </td>
                  </tr>
                  <tr>
                    <td>묵은 계열</td>
                    <td className="sr-num">{signed(watch.stale)}</td>
                  </tr>
                </tbody>
              </table>
            ) : (
              <p className="text-label text-[var(--color-fg-secondary)]">감시 묶음 없음</p>
            )}
          </Panel>

          {top ? (
            <Panel
              span={2}
              title={`1위 상세 — ${top.label} · ${top.defn}`}
              source={`조건 lb ${top.cond.lookback} · 진입 ${top.cond.entryZ}σ · 청산 ${top.cond.exitZ}σ · 손절 ${top.cond.stopZ}σ`}
            >
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <span className="text-stat sr-tnum">
                    {signed(top.v, 2)}
                    <span className="text-label ml-1 text-[var(--color-fg-muted)]">{top.unit}</span>
                  </span>
                  <span className="text-label text-[var(--color-fg-secondary)]">
                    z {signed(top.z, 2)} · 밴드 {signed(top.lower, 2)} ~ {signed(top.upper, 2)} ·
                    폭 {signed(top.width, 2)}
                  </span>
                  <span className="text-label text-[var(--color-fg-muted)]">
                    {top.legs.map((l) => `${l.name} ${signed(l.v, 4)}`).join(' · ')}
                  </span>
                </div>

                <table className="sr-table">
                  <thead>
                    <tr>
                      <th>방향</th>
                      <th>두 다리</th>
                      <th className="sr-num">진입</th>
                      <th className="sr-num">청산</th>
                      <th className="sr-num">손절</th>
                      <th className="sr-num">진입까지</th>
                      <th className="sr-num">수렴 (bp)</th>
                      <th className="sr-num">캐리·롤 (bp)</th>
                      <th className="sr-num">남는 (bp)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {top.levels.map((lv) => {
                      const cr = top.carryRoll?.byDir.find((b) => b.dir === lv.dir)
                      return (
                        <tr key={lv.short}>
                          <td>
                            {lv.short}
                            {lv.entryReached ? (
                              <span className="ml-1 text-[var(--color-fg-secondary)]">닿음</span>
                            ) : null}
                          </td>
                          <td className="text-[var(--color-fg-muted)]">{lv.legs}</td>
                          <td className="sr-num text-[var(--color-fg-muted)]">
                            {signed(lv.entry, 2)}
                          </td>
                          <td className="sr-num text-[var(--color-fg-muted)]">
                            {signed(lv.exit, 2)}
                          </td>
                          <td className="sr-num text-[var(--color-fg-muted)]">
                            {signed(lv.stop, 2)}
                          </td>
                          {/* 진입까지 남은 거리 — 음수면 이미 지났다. 좋/나쁨이 아니다. */}
                          <td className="sr-num">
                            <Chg v={lv.entryGap} good="none" />
                          </td>
                          <td className="sr-num text-[var(--color-fg-muted)]">
                            {signed(cr?.convergeBp, 2)}
                          </td>
                          <td className="sr-num">
                            <Chg v={cr?.carryRollBp} good="up" />
                          </td>
                          {/* ★ 「남는 bp」는 수렴에서 캐리·롤을 뺀 것 — 클수록 좋다. */}
                          <td className="sr-num">
                            <Chg v={cr?.netBp} good="up" />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                <p className="text-label pt-1 text-[var(--color-fg-secondary)]">
                  남는 bp = 수렴 − 캐리·롤 · 캐리 {signed(top.carryRoll?.carryBp, 3)}bp · 롤{' '}
                  {signed(top.carryRoll?.rollBp, 3)}bp · 세타{' '}
                  {signed(top.carryRoll?.thetaBp, 3)}bp · 비용{' '}
                  {top.carryRoll?.costBp == null
                    ? MISSING
                    : costLabel(top.carryRoll.costBp, 'per-trade-bp').text}
                </p>
              </div>
            </Panel>
          ) : null}

          {top?.perf1y ? (
            <Panel
              span={1}
              title="1위 1년 성적"
              source={`${top.perf1y.from} ~ ${top.perf1y.to} · ${unitMoney}`}
            >
              <table className="sr-table">
                <tbody>
                  <tr>
                    <td>손익</td>
                    <td className="sr-num">
                      <Chg v={top.perf1y.totalPnl} good="up" digits={0} />
                    </td>
                  </tr>
                  <tr>
                    <td>최대 낙폭</td>
                    <td className="sr-num text-[var(--color-fg-muted)]">
                      {signed(top.perf1y.maxDrawdown, 0)}
                    </td>
                  </tr>
                  <tr>
                    <td>calmar</td>
                    <td className="sr-num text-[var(--color-fg-muted)]">
                      {signed(top.perf1y.calmar, 2)}
                    </td>
                  </tr>
                  <tr>
                    <td>승률 · 거래</td>
                    <td className="sr-num text-[var(--color-fg-muted)]">
                      {top.perf1y.winRate == null
                        ? MISSING
                        : `${signed(top.perf1y.winRate * 100, 1)}% · ${signed(top.perf1y.numTrades)}건`}
                    </td>
                  </tr>
                  {/* 손익을 넷으로 가른 것 — 평가·캐리·롤·비용. 합이 위 손익이다. */}
                  {['mtm', 'carry', 'rolldown', 'funding', 'cost'].map((k) => (
                    <tr key={k}>
                      <td className="text-[var(--color-fg-secondary)]">{k}</td>
                      <td className="sr-num">
                        <Chg v={top.perf1y?.split?.[k]} good="up" digits={0} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-label pt-2 text-[var(--color-fg-secondary)]">
                {signed(top.perf1y.days)}영업일 · 낙폭 구간 {signed(top.perf1y.ddEpisodes)}회 ·
                승률은 거래 기준
              </p>
            </Panel>
          ) : null}
        </PanelGrid>
      </div>
    </div>
  )
}
