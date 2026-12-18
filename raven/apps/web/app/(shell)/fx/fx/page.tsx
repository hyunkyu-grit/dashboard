import { Spark } from '../_Spark'
import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { HeadlineStrip } from '@/components/HeadlineStrip'
import { Panel } from '@/components/Panel'
import { LineageRow, PanelGrid } from '@/components/PanelGrid'
import { PctBar } from '@/components/PctBar'
import { MISSING, signed, level } from '@/lib/format'
import {
  badge,
  FX_BBG_SOURCE,
  FX_GOOD,
  fxHeadlines,
  joWon,
  MACRO_FX_SOURCE,
  pickSources,
  rangeText,
  readFxBbg,
  readMacroFx,
  stalest,
  statusOf,
} from '@/lib/data'

/* FX · 원자재 › 달러원 — **「달러원이 얼마이고 달러가 어디로 가나」 한 질문.**
 *
 * ── ★★★ 2026-11-09 — FX 한 화면을 **탭 셋**으로 갈랐다 ───────────────────────
 * [OWNER 2026-11-09] 「**창에서 스크롤하는거 싫은데**, 양이 너무 많다 > 그러면 상단탭이나
 * 좌측탭에 **양을 늘리면 그만임**」. 앞 판은 달러원·대사·달러지수·트리맵·통화 추이·통화 27·
 * 실효환율 15 를 세로로 쌓아 1440×900 에서 본문이 **2,611px** 넘쳤다. **지운 패널 0** —
 * 질문으로 갈랐다:
 *   · 이 화면 `fx/fx`   달러원(서울·뉴욕) · 두 쪽 대사 · 달러지수 — **달러원이 얼마인가**
 *   · `fx/ccy`          통화 추이(고르는 그림) · 통화 27 — **다른 통화는 어디로 가나**
 *   · `fx/reer`         GDP 트리맵 · 실질실효환율 15 — **나라 사이에서 어디 서 있나**
 * ⚠ 옛 주소는 **안 죽었다** — `fx/fx` 가 그대로 첫 탭이라 되보낼 자리가 없다.
 *
 * ── 이 화면의 질문과 답 ──────────────────────────────────────────────────────────
 * 질문은 「달러원이 얼마이고 달러가 어디로 가나」다. 그런데 **첫 답이 두 개**다 —
 * 서울 종가와 뉴욕 종가. 그 사실이 답의 일부이므로 머리에 **둘 다** 세운다.
 *
 * [인계 지시] 「서울/뉴욕 둘을 같이 보이거나, 하나를 고르고 왜 그걸 골랐는지 화면이
 * 적게 하라」 ⇒ **둘 다** 고르고, 고를 근거가 없다는 것을 수로 적는다:
 *   겹치는 날 1,617 · 절대차 평균 1.04원 · 최대 34.84원 · **똑같은 날은 4일뿐**.
 *   신선도도 다르다 — bbg 는 11-02, FRED DEXKOUS 는 10-23(9영업일 차).
 * 어느 쪽이 「맞다」가 아니라 **재는 것이 다르다.** 그래서 같은 칸에 섞지 않고 이름에
 * 어느 쪽인지 적는다. 대사 패널이 두 수가 벌어진 날을 직접 보인다.
 *
 * ── 색이 거의 없는 까닭 ──────────────────────────────────────────────────────────
 * [OWNER 2026-11-02] 색은 「우리에게 좋은가」를 뜻한다. **원화가 약해지는 게 우리에게
 * 좋은가?** 포지션에 달렸고 우리는 포지션을 모른다. 달러지수·실효환율도 같다.
 * ⇒ 이 화면의 변화 칸은 전부 `FX_GOOD`('none') 이고 글리프(↗↘)와 수만 선다.
 *
 * ── KRX 선물 거래대금을 접은 까닭 ───────────────────────────────────────────────
 * 프런트 규약 「한 화면은 한 질문」. KRX 선물 거래대금은 이 화면의 질문(달러·통화)이
 * 아니라 국내 파생 수급의 수다. 수를 **지우지 않고** 맨 아래 접은 칸으로 내렸다 —
 * 지우면 「원천이 없다」로 읽히고, 위에 두면 한 화면이 두 질문에 답한다.
 */

export const dynamic = 'force-dynamic'

export default function FxPage() {
  const d = readFxBbg()
  const mfx = readMacroFx()

  if (!d) {
    return (
      <Panel title="FX · 원자재 › 달러원" status="empty">
        <EmptyState
          kind="source-down"
          what="달러원(서울·뉴욕) · 달러지수"
          source={FX_BBG_SOURCE}
          detail="python scripts/dump_fx_bbg.py --write"
        />
      </Panel>
    )
  }

  const bbgSrc = pickSources(d.sources, ['bbg_timeseries'])
  const fredSrc = pickSources(d.sources, ['fred'])
  const krw = d.fx.krw

  /* KRX 선물 — 다른 창고다. 없으면 없다고만 말한다. */
  const fut = mfx?.fx.futures ?? null
  const futSrc = mfx ? pickSources(mfx.sources, ['krx_fut']) : []

  const two = [krw.seoul, krw.ny]

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* ── 답 ── 큰 수 띠는 **격자 밖**이다(2026-11-03 레인 4). */}
      <HeadlineStrip items={fxHeadlines(d)} />
      <div className="min-h-0 flex-1">
        <PanelGrid rows={2}>
          {/* ── 근거 ── */}
          <Panel
            span={2}
            title="달러원 — 서울 종가 · 뉴욕 종가"
            /* 두 원천의 기준일 + 더 낡은 쪽의 판정. 「원천」 표를 뺀 자리를 이 한 줄이 받는다. */
            source={`bbg ${krw.seoul.asof ?? ''} · fred ${krw.ny.asof ?? ''} · ${badge(stalest(fredSrc))}`}
            status="partial"
          >
            <table className="sr-table">
              <thead>
                <tr>
                  <th>계열</th>
                  <th className="sr-mono">원천</th>
                  <th>기준일</th>
                  <th className="sr-num">수준 (원/달러)</th>
                  <th className="sr-num">전 영업일 (원)</th>
                  <th className="sr-num">전 영업일 (%)</th>
                  <th className="sr-num">1개월 (%)</th>
                  <th className="sr-num">1년 (%)</th>
                  <th className="sr-num">1년 레인지 자리</th>
                  {/* 자리만으로는 **무엇의** 자리인지 모른다 — 양 끝을 옆에 적는다 */}
                  <th className="sr-num">1년 범위 (최저 ~ 최고)</th>
                  <th>추이 (250일)</th>
                </tr>
              </thead>
              <tbody>
                {two.map((r) => (
                  <tr key={r.id}>
                    <td>{r.label}</td>
                    <td className="sr-mono text-label">{r.source}</td>
                    <td className="sr-tnum">{r.asof ?? MISSING}</td>
                    {/* 수준은 잉크다 */}
                    <td className="sr-num">{level(r.now, 2)}</td>
                    {/* 원화가 약해지는 게 좋은지는 포지션이 말한다 — 색 없이 글리프만 */}
                    <td className="sr-num">
                      <DeltaCell delta={r.abs1d} good={FX_GOOD} digits={2} />
                    </td>
                    <td className="sr-num">
                      <DeltaCell delta={r.chg1d} good={FX_GOOD} digits={2} />
                    </td>
                    <td className="sr-num">
                      <DeltaCell delta={r.chg1m} good={FX_GOOD} digits={2} />
                    </td>
                    <td className="sr-num">
                      <DeltaCell delta={r.chg1y} good={FX_GOOD} digits={2} />
                    </td>
                    <td className="sr-num">
                      <PctBar pct={r.range?.pct} />
                    </td>
                    <td className="sr-num">{rangeText(r.range, 2)}</td>
                    <td>
                      <Spark points={r.series} label={`${r.label} 250일 추이`} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {/* 덤프의 `note`·`recon.why` 산문은 2026-11-03 레인 4 에서 화면에서 뺐다 —
                글은 `public/data/fx_bbg.json` 에 그대로 있다(말리려면 `scripts/dump_fx_bbg.py`). */}
            <ul className="mt-2 flex flex-col gap-1">
              {two.map((r) => (
                <li key={`${r.id}-note`} className="text-label text-[var(--color-fg-muted)]">
                  {r.label} · 관측 {signed(r.obs)}개 · {r.from} 부터
                </li>
              ))}
            </ul>
          </Panel>

          {/* 「얼마나 다른가」와 「언제 가장 벌어졌나」는 같은 대사의 두 토막이라 한 패널이다. */}
          <Panel span={1} title="서울 − 뉴욕 대사" source={`겹치는 날 ${signed(krw.recon.overlapDays)}`}>
            <table className="sr-table">
              <thead>
                <tr>
                  <th>센 것</th>
                  <th className="sr-num">값</th>
                  <th>단위</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>겹치는 날</td>
                  <td className="sr-num">{signed(krw.recon.overlapDays)}</td>
                  <td className="text-label text-[var(--color-fg-muted)]">일</td>
                </tr>
                <tr>
                  <td>서울 − 뉴욕 평균</td>
                  <td className="sr-num">{level(krw.recon.meanDiff, 4)}</td>
                  <td className="text-label text-[var(--color-fg-muted)]">원</td>
                </tr>
                <tr>
                  <td>절대차 평균</td>
                  <td className="sr-num">{level(krw.recon.meanAbsDiff, 4)}</td>
                  <td className="text-label text-[var(--color-fg-muted)]">원</td>
                </tr>
                <tr>
                  <td>절대차 최대</td>
                  <td className="sr-num">{level(krw.recon.maxAbsDiff, 2)}</td>
                  <td className="text-label text-[var(--color-fg-muted)]">원</td>
                </tr>
                <tr>
                  <td>두 수가 똑같은 날</td>
                  <td className="sr-num">{signed(krw.recon.sameDays)}</td>
                  <td className="text-label text-[var(--color-fg-muted)]">일</td>
                </tr>
                <tr>
                  <td>서울에는 있고 뉴욕이 아직 안 온 날</td>
                  <td className="sr-num">{signed(krw.recon.seoulOnlyAfterNy.length)}</td>
                  <td className="text-label text-[var(--color-fg-muted)]">일</td>
                </tr>
              </tbody>
            </table>
            <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
              뉴욕 미수신:{' '}
              <span className="sr-mono">{krw.recon.seoulOnlyAfterNy.join(' · ')}</span> (0 아님)
            </p>
            <p className="sr-eyebrow mt-3 mb-1">가장 벌어진 날</p>
            <table className="sr-table">
              <thead>
                <tr>
                  <th>날</th>
                  <th className="sr-num">서울</th>
                  <th className="sr-num">뉴욕</th>
                  <th className="sr-num">차 (원)</th>
                </tr>
              </thead>
              <tbody>
                {krw.recon.worst.map((w) => (
                  <tr key={w.t}>
                    <td className="sr-tnum">{w.t}</td>
                    <td className="sr-num">{level(w.seoul, 2)}</td>
                    <td className="sr-num">{level(w.ny, 2)}</td>
                    {/* 두 원천의 차 — 「좋은 차」가 없으므로 색을 안 입힌다 */}
                    <td className="sr-num">
                      <DeltaCell delta={w.diff} good={FX_GOOD} digits={2} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>

          <Panel
            title="달러지수"
            source={badge(stalest(bbgSrc))}
            status={statusOf(stalest(bbgSrc)?.level)}
          >
            <table className="sr-table">
              <thead>
                <tr>
                  <th>계열</th>
                  <th className="sr-mono">티커</th>
                  <th>기준일</th>
                  <th className="sr-num">수준</th>
                  <th>단위</th>
                  <th className="sr-num">전 영업일 (%)</th>
                  <th className="sr-num">1개월 (%)</th>
                  <th className="sr-num">1년 (%)</th>
                  <th className="sr-num">1년 레인지 자리</th>
                  <th className="sr-num">1년 범위 (최저 ~ 최고)</th>
                  <th>추이 (250일)</th>
                </tr>
              </thead>
              <tbody>
                {d.fx.dollar.map((r) => (
                  <tr key={r.ticker}>
                    <td>{r.label}</td>
                    <td className="sr-mono text-label">{r.ticker}</td>
                    <td className="sr-tnum">{r.asof ?? MISSING}</td>
                    <td className="sr-num">{level(r.now, r.digits ?? 3)}</td>
                    <td className="text-label text-[var(--color-fg-muted)]">{r.unit}</td>
                    <td className="sr-num">
                      <DeltaCell delta={r.chg1d} good={FX_GOOD} digits={2} />
                    </td>
                    <td className="sr-num">
                      <DeltaCell delta={r.chg1m} good={FX_GOOD} digits={2} />
                    </td>
                    <td className="sr-num">
                      <DeltaCell delta={r.chg1y} good={FX_GOOD} digits={2} />
                    </td>
                    <td className="sr-num">
                      <PctBar pct={r.range?.pct} />
                    </td>
                    <td className="sr-num">{rangeText(r.range, 2)}</td>
                    <td>
                      <Spark points={r.series} label={`${r.label} 250일 추이`} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="mt-2 flex flex-col gap-1">
              <li className="text-label text-[var(--color-fg-muted)]">
                연준 무역가중 광범위 지수는 다른 창고 · 기준일도 다름 —
                섞지 않음
              </li>
            </ul>
          </Panel>

          {/* ── 계보 — 접는다. 접는 것은 계보이지 답이 아니다. 맨 아래 한 줄. ── */}
          <LineageRow>
            <Panel
              fold
              title="KRX 선물 거래대금 (다른 질문)"
              source={fut ? `${fut.asof} 정규장 · ${fut.days}일 이력` : MACRO_FX_SOURCE}
              status={fut ? 'live' : 'empty'}
            >
              {!fut ? (
                <EmptyState
                  kind="source-down"
                  what="KRX 선물 거래대금"
                  source="public/data/macro_fx.json (scripts/dump_macro_fx.py)"
                />
              ) : (
                <>
                  <table className="sr-table mt-2">
                    <thead>
                      <tr>
                        <th>자산군</th>
                        <th>상품</th>
                        <th className="sr-num">거래대금 (조원)</th>
                        <th className="sr-num">거래량 (계약)</th>
                        <th className="sr-num">미결제 (계약)</th>
                        <th>대표 월물</th>
                        <th className="sr-num">종가</th>
                        <th className="sr-num">전일 (%)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {fut.groups.flatMap((g) =>
                        g.children.map((c, i) => (
                          <tr key={`${g.name}-${c.name}`}>
                            <td className="text-[var(--color-fg-muted)]">
                              {i === 0 ? g.name : ''}
                            </td>
                            <td>{c.name}</td>
                            <td className="sr-num">{signed(joWon(c.size), 3)}</td>
                            <td className="sr-num">{signed(c.volume)}</td>
                            <td className="sr-num">{signed(c.openInterest)}</td>
                            <td className="text-label">{c.contract}</td>
                            <td className="sr-num">{level(c.close, 2)}</td>
                            {/* 자산군이 통화·금리·주식에 걸쳐 있어 어느 쪽이 좋은지 다르다 */}
                            <td className="sr-num">
                              <DeltaCell delta={c.chgPct} good={FX_GOOD} digits={2} />
                            </td>
                          </tr>
                        )),
                      )}
                    </tbody>
                  </table>
                  <p className="text-label mt-1 text-[var(--color-fg-secondary)]">
                    캘린더 스프레드 {signed(fut.excluded.calendarSpreads)}행 · 거래대금 0 인 상품{' '}
                    {signed(fut.excluded.zeroTurnoverProducts)}개 · 야간장{' '}
                    {signed(fut.excluded.nightSessionRows)}행을 뺀 수 · {fut.excluded.why} · 원천{' '}
                    {badge(stalest(futSrc))}
                  </p>
                </>
              )}
            </Panel>

            {/* ⚠ 「직전과 값이 같은 계열」 원장은 **`fx/ccy` 에 있다** — 그것은 통화 27
                **전체**를 세는 원장이고, 이 화면은 그중 달러원 둘만 본다. 같은 수를 두
                화면에 적으면 한 자리는 반드시 낡는다. */}
          </LineageRow>
        </PanelGrid>
      </div>
    </div>
  )
}
