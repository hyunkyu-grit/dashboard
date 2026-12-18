import { Spark } from '../_Spark'
import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { LineageRow, PanelGrid } from '@/components/PanelGrid'
import { PctBar } from '@/components/PctBar'
import { MISSING, signed, level } from '@/lib/format'
import {
  badge,
  FX_BBG_SOURCE,
  FX_GOOD,
  GDP_SOURCE,
  pickSources,
  rangeText,
  readFxBbg,
  stalest,
  statusOf,
  treemapGdpTotal,
  trillionUsd,
} from '@/lib/data'

/* FX · 원자재 › 실효환율 · 지도 — **「나라 사이에서 통화가 어디 서 있나」 한 질문.**
 *
 * ★ 2026-11-09 — `fx/fx` 에서 갈라 나왔다([OWNER] 「창에서 스크롤하는거 싫은데 … 상단탭에
 *   양을 늘리면 그만임」). **지운 패널 0.** 두 패널이 같은 물음의 두 자다: 트리맵은 **오늘의
 *   움직임을 나라 크기로** 재고, 실효환율은 **실질 수준이 평소 어디쯤인지**를 잰다. 둘 다
 *   「한 통화를 다른 나라들과 견주면」이라 한 화면이고, 「달러원이 얼마인가」(`fx/fx`)와는
 *   다른 질문이다.
 *
 * ── 트리맵 ───────────────────────────────────────────────────────────────────────
 * [OWNER] 「트리맵은 GDP 또는 거래량으로 해서 사이즈 가늠」.
 *   크기 = 나라 GDP(연간) · 색 = **달러 대비 그 통화**의 변화율(일별).
 *
 * ★★ 색이 읽는 수가 호가의 변화가 **아니다.** `EURUSD` 가 오르면 유로가 **강해지고**
 *    `USDKRW` 가 오르면 원화가 **약해진다.** 호가의 %를 그대로 칠하면 강세 칸과 약세 칸이
 *    같은 색이 된다 ⇒ `lib/fx.ts::ccy_change` 가 호가 방향을 맞춘 뒤 색에 넘긴다.
 * ★ **나라 하나에 칸 하나.** 중국은 역외(CNH)·역내(CNY) 호가가 둘인데 나라는 하나라서
 *   그대로 두면 중국 GDP 가 두 번 세어져 면적이 두 배가 된다. 어느 쪽을 왜 뺐는지
 *   접은 매칭 표가 적는다.
 * ★ **달러 칸이 없다.** 기준 통화라 달러 대비 제 변화가 정의되지 않는다 — 0 이 아니다.
 * ★ 크기와 색이 **다른 창고·다른 기준일**에서 온다(GDP 는 연간 GMD, 변화는 일별 bbg)
 *   ⇒ 패널 머리에 **두 기준일을 같이** 적는다. 하나만 적으면 면적도 오늘 수로 읽힌다.
 */

export const dynamic = 'force-dynamic'

export default function FxReerPage() {
  const d = readFxBbg()

  if (!d) {
    return (
      <Panel title="FX · 원자재 › 실효환율 · 지도" status="empty">
        <EmptyState
          kind="source-down"
          what="GDP 트리맵 · 실질실효환율 15"
          source={FX_BBG_SOURCE}
          detail="python scripts/dump_fx_bbg.py --write"
        />
      </Panel>
    )
  }

  const bbgSrc = pickSources(d.sources, ['bbg_timeseries'])
  const gdpSrc = pickSources(d.sources, ['gdp'])
  const pairs = d.fx.pairs
  const match = pairs.gdpMatch

  const gdpTotal = treemapGdpTotal(pairs.rows)
  /* GDP 를 맞춘 줄만, 큰 쪽부터. **지우지 않는다** — 못 맞춘 줄은 아래 계보 표가 까닭과
     함께 적는다(`match.unmatched`). */
  const sized = pairs.rows
    .filter((r) => r.inTreemap && r.gdpUsd != null)
    .sort((a, b) => (b.gdpUsd ?? 0) - (a.gdpUsd ?? 0))

  return (
    <PanelGrid rows={2}>
      {/* ⛔ **트리맵을 표로 바꿨다 — 2026-11-09.** [OWNER 2026-11-09] 「다섯으로 줄이기 …
          국가간 관련해서 알아야하는건 다 이거 5개로 일단은 제한」으로 통화가 27 → **4줄**이
          됐고, 트리맵 칸이 **3**이 됐다(달러는 기준이라 칸이 없고, 유로 지역은 GMD 에 집계가
          없다 — 아래 계보 표가 적는다).
          ★ 캐논이 이미 이 자리를 정해 뒀다(`frontend.md` §코이핀 ⛔): 「트리맵·순위·1분
            갱신은 우리 여덟 개짜리 세계에서 **빈 그림**이 된다. 그건 취향이 아니라 **산수**다.」
            세 칸을 면적으로 견주는 그림은 같은 수를 적은 표보다 **덜** 읽힌다.
          ★ **수는 하나도 안 버렸다** — GDP · 합 · 못 맞춤이 표와 출처 줄과 아래 계보에
            그대로 있고, **달러 대비 변화는 `fx/ccy`(통화) 표**가 적는다. 트리맵이 둘을 한
            그림에 실었던 것은 면적과 색이라는 **두 채널**이 있어서였다 — 표에는 그 채널이
            없으므로 두 자리에 같은 수를 적는 쪽이 아니라 **제 화면에 두는 쪽**을 골랐다.
          ⚠ 색계단(`ladder`)은 트리맵의 자였다 — 그림이 없어졌으니 그 수도 화면에서 뺐다.
            덤프(`fx_bbg.json::colorLadder`)에는 그대로 있다.
          ⚠ 나라를 다시 열면(오너 말의 「일단은」) 이 결정도 다시 본다. **되돌리는 자리는
            이제 `git log` 다** — 2026-11-09 에 ECharts 를 떼면서 `lib/fx.ts::currencyTreemap`
            과 `components/charts/Treemap.tsx` 를 **지웠다**(부르는 화면이 0 이라 visx 로
            옮기지 않았다 · 소비자 0 인 부품을 지운 선례가 `Surface.tsx` 다). 앞 판의 이
            줄은 「둘 다 지우지 않았다」였고 **그 날 그대로 낡았다** — 글이 코드보다 낡으면
            다음 사람이 글을 믿고 되돌린다. */}
      {d.gdp == null || sized.length === 0 ? (
        <Panel title="나라 크기와 통화 변화" status="empty">
          <EmptyState
            kind="not-built"
            what="나라 GDP 와 달러 대비 통화 변화"
            source={GDP_SOURCE}
            detail={
              d.absent.find((a) => a.id === 'gdp')?.reason ??
              'GDP 를 맞춘 통화 0 — 크기를 거래량으로 되돌리지 않음'
            }
          />
        </Panel>
      ) : (
        <Panel
          title={`나라 크기 — ${d.gdp.year}년 명목 GDP`}
          /* ⚠ **달러 대비 변화를 여기 적지 않는다** — 그 수는 `fx/ccy`(통화) 표가 적고,
             같은 수를 두 자리에 적으면 한 자리는 반드시 낡는다. 트리맵이 둘을 한 그림에
             실었던 것은 **면적과 색**이라는 두 채널이 있어서였고, 표에는 그 채널이 없다. */
          source={`GDP ${d.gdp.dataset} ${d.gdp.year} ${signed(trillionUsd(gdpTotal), 1)}조달러 · 줄 ${signed(match.inTreemap)} · 못 맞춤 ${signed(match.unmatched.length)} · 달러 대비 변화는 통화 화면`}
          status={statusOf(stalest(gdpSrc)?.level)}
        >
          <table className="sr-table">
            <thead>
              <tr>
                <th>나라</th>
                <th>통화</th>
                <th className="sr-num">{d.gdp.year}년 GDP (조달러)</th>
              </tr>
            </thead>
            <tbody>
              {sized.map((r) => (
                <tr key={r.ticker}>
                  <td>{r.country}</td>
                  <td>{r.label}</td>
                  <td className="sr-num">{level(trillionUsd(r.gdpUsd), 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}

      <Panel
        title={`실질실효환율 ${signed(d.fx.reer.rows.length)} (공표 수준)`}
        source={badge(
          stalest(bbgSrc),
          `수준 ${d.fx.reer.levelAsof ?? ''} · 창고가 찍은 마지막 ${d.fx.reer.asof ?? ''}`,
        )}
        status={statusOf(stalest(bbgSrc)?.level)}
      >
        <table className="sr-table">
          <thead>
            <tr>
              <th>나라</th>
              <th className="sr-mono">티커</th>
              {/* 날짜가 둘이다 — 수준이 선 날과 창고가 찍은 날. 하나만 적으면
                  10-22 에 공표된 수가 11-02 의 수로 읽힌다. */}
              <th>이 수준이 선 날</th>
              <th>직전 수준이 선 날</th>
              <th className="sr-num">지수</th>
              <th className="sr-num">직전 공표 대비 (지수)</th>
              <th className="sr-num">직전 공표 대비 (%)</th>
              <th className="sr-num">12계단 전 대비 (%)</th>
              <th className="sr-num">레인지 자리</th>
              <th className="sr-num">범위 (최저 ~ 최고)</th>
              <th className="sr-num">공표 수준 / 원행</th>
              <th>추이 (공표 수준)</th>
            </tr>
          </thead>
          <tbody>
            {d.fx.reer.rows.map((r) => (
              <tr key={r.ticker}>
                <td>{r.label}</td>
                <td className="sr-mono text-label">{r.ticker}</td>
                <td className="sr-tnum">{r.levelSince ?? MISSING}</td>
                <td className="sr-tnum">{r.prevSince ?? MISSING}</td>
                <td className="sr-num">{level(r.now, 2)}</td>
                {/* 실효환율이 오르는 게 우리에게 좋은지는 포지션이 말한다 — 색 없이 글리프만 */}
                <td className="sr-num">
                  <DeltaCell delta={r.absPrev} good={FX_GOOD} digits={2} />
                </td>
                <td className="sr-num">
                  <DeltaCell delta={r.chgPrev} good={FX_GOOD} digits={2} />
                </td>
                <td className="sr-num">
                  <DeltaCell delta={r.chg1y} good={FX_GOOD} digits={2} />
                </td>
                <td className="sr-num">
                  <PctBar pct={r.range?.pct} />
                </td>
                <td className="sr-num">{rangeText(r.range, 2)}</td>
                <td className="sr-num">
                  {signed(r.obs)} / {signed(r.rawRows)}
                </td>
                <td>
                  <Spark points={r.series} label={`${r.label} 실질실효환율 공표 수준 추이`} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
          원행 {signed(d.fx.reer.rawRows)} → 공표 수준 {signed(d.fx.reer.levels)}
        </p>
      </Panel>

      {/* ── 계보 — 접는다. GDP 매칭은 트리맵의 계보라 이 화면에 선다. ── */}
      <LineageRow>
        <Panel
          fold
          title={`GDP 매칭 ${signed(match.matched)}/${signed(match.pairs)}`}
          source={`못 맞춤 ${signed(match.unmatched.length)} · 칸 ${signed(match.inTreemap)} · ${d.gdp ? `${d.gdp.dataset} ${d.gdp.year}` : GDP_SOURCE}`}
        >
          <p className="text-label text-[var(--color-fg-secondary)]">
            ISO3 {signed(match.iso3Asked)}개를 물음 · GDP 쪽에 없던 코드{' '}
            {match.iso3MissingInGdp.length === 0 ? (
              '없음'
            ) : (
              <span className="sr-mono">{match.iso3MissingInGdp.join(' · ')}</span>
            )}{' '}
            · 못 맞춘 통화도 표에는 남김
          </p>
          {match.unmatched.length > 0 && (
            <table className="sr-table mt-2">
              <thead>
                <tr>
                  <th>통화</th>
                  <th className="sr-mono">티커</th>
                  <th>나라</th>
                  <th className="sr-mono">ISO3</th>
                  <th>까닭</th>
                </tr>
              </thead>
              <tbody>
                {match.unmatched.map((u) => (
                  <tr key={u.ticker}>
                    <td>{u.label}</td>
                    <td className="sr-mono text-label">{u.ticker}</td>
                    <td>{u.country}</td>
                    <td className="sr-mono text-label">{u.iso3 ?? MISSING}</td>
                    <td className="text-label text-[var(--color-fg-muted)]">{u.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {d.gdp && (
            <ul className="mt-2 flex flex-col gap-1">
              <li className="text-label text-[var(--color-fg-muted)]">
                {d.gdp.indicator} · {d.gdp.dataset} · 기준 {d.gdp.year}년(실측 끝 ·{' '}
                {d.gdp.isForecast ? '예측' : '예측 아님'}) · 비교용 {d.gdp.prevYear}년 · 원천 단위{' '}
                {d.gdp.sourceUnit} → {d.gdp.unit} · 나라 {signed(d.gdp.countries)}/
                {signed(d.gdp.countriesAsked)} · 릴리스 {d.gdp.release} · 받은 날 {d.gdp.fetched}
              </li>
              <li className="text-label text-[var(--color-fg-muted)]">
                유로 지역 물음 <span className="sr-mono">{d.gdp.euroArea.asked.join(' · ')}</span> ·
                없는 나라 <span className="sr-mono">{d.gdp.euroArea.missing.join(' · ')}</span>
              </li>
            </ul>
          )}
        </Panel>
      </LineageRow>
    </PanelGrid>
  )
}
