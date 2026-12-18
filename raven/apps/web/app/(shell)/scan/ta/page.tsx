import { InnerTabs, pickView } from '../_parts'
import { RuleTest } from './_Rule'
import { BarsPanels } from './_Bars'
import { IntradayPanels } from './_Intraday'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { LineageRow, PanelGrid } from '@/components/PanelGrid'
import { PctBar } from '@/components/PctBar'
import { MISSING, RANGE_POS_DEF, RANGE_POS_WORD, signed, level } from '@/lib/format'
import { badge, byGroup, countOrigins, member, stalest, statusOf, RULE_INDICATORS } from '../_data'
import { SCAN_TA_HOW, SCAN_TA_SOURCE, readScanTa } from '../_data'

/* 탐색 › 기술지표 — **지금 무엇이 신호인가.**
 *
 * ── 앞 판에서 둘이 바뀌었다 (2026-11-09) ────────────────────────────────────────
 * ① 「자연어 단어로 쌓아서 트레이더가 테스트할 수 있게」가 원래 지시였고 그래서 화면이
 *    셋을 했다(보이고 · 재고 · **올려 본다**). [OWNER 2026-11-09] 「블록 쌓아서 테크니컬
 *    테스트해보는 것 **폐기**」로 셋째가 없어졌다 ⇒ 이 화면은 **보이고 재는** 둘만 한다.
 * ② **캔들 둘과 큰 수 띠가 `scan/bars` 로 나갔다.** 전폭 캔들 패널 둘과 지표 30종 표가
 *    한 뷰포트에 못 들어가 1440×900 에서 **1,107px 넘쳤다**([OWNER] 「창에서 스크롤하는거
 *    싫은데 … 탭에 양을 늘리면 그만임」). 패널을 지우는 길은 없다 — **화면을 늘렸다.**
 *    ★ 가른 축은 «질문»이다: 저쪽은 **무엇이 어떻게 움직였나**, 이쪽은 **지금 무엇이
 *      신호인가**. 캔들은 움직임 그 자체이고 지표표는 그 움직임의 «해석»이다.
 *
 * ── 이 화면의 「답」은 지표표 자신이다 ──────────────────────────────────────────
 * 큰 수 띠(종가·내재수익률)가 **가격의 사실**이라 캔들 쪽으로 갔다. 여기서 답 층을 다시
 * 지으려고 띠를 복제하지 않는다 — 같은 수를 두 자리에 적으면 한 자리가 반드시 낡는다.
 *
 * ── 수를 화면이 손으로 적지 않는다 ──────────────────────────────────────────────
 * 종 수는 `scan_ta.json` 의 `families`(= 덤프의 `len(catalog)`)에서 **읽는다.** 손으로 적으면
 * 종이 늘거나 줄 때 한 자리가 조용히 낡는다(「37파일」로 적었다가 틀린 전례:
 * `dump_macro_common.store_count`). 2026-11-03 에 종이 30 → 12 로 줄었고 이 화면은
 * **한 글자도 안 고쳐도** 맞았다 — 그게 수를 안 적는 까닭이다.
 *
 * ── 2026-11-09: 고가·저가를 읽는 종 18개가 **돌아왔다** ────────────────────────
 * [OWNER 2026-11-09] 「고가·저가를 읽는 종을 전부 뺐다 > **이 결정 되돌릴게**」. 12 → 30종.
 * 까닭도 되살린 목록도 **덤프 머리에만** 적는다(`scripts/dump_scan_ta.py`) — 화면은 지금
 * 있는 것만 세우고 지운 것도 되살린 것도 설명하지 않는다.
 * ★ 이 화면은 그때도 **한 글자도 안 고쳐도** 맞았다(수를 `families` 에서 읽으므로).
 *
 * ── 말투·계보 [OWNER 2026-11-03] ────────────────────────────────────────────────
 * 「코이핀이랑 생긴 거를 거의 카피캣 뜬다고 생각하고 복제」 ⇒ **설명하는 문단을 두지 않는다.**
 * 패널마다 달려 있던 안내 `<p>` 와 「이 화면이 못 그리는 것」 접기 패널을 뺐다. 남는 것은
 * 표와 **패널 머리 오른쪽 한 줄**(출처·기준일)이다. 못 그리는 것의 목록은 버린 것이 아니라
 * `scan_ta.json` 의 `absent` 에 그대로 있다.
 * ⚠ **모으는 자리가 `today/status` 라고 적혀 있었는데 그 임시가 닫혔다** —
 *   [OWNER 2026-11-09] 「화면에서 빼고 **문서로만**」. UI 에 그 칸을 두지 않는다.
 *
 * ── 색 ────────────────────────────────────────────────────────────────────────
 * [OWNER 2026-11-02] 색은 「우리에게 좋은가」다. **이 화면에는 색이 없다.** 지표 값과
 * 1년 자리는 전부 「싸냐 비싸냐 · 어디 있나」이고 좋/나쁨이 아니다 — 포지션을 알아야
 * 말할 수 있는 것을 화면이 지어내지 않는다.
 * ⚠ 색이 서던 칸 하나(선물 내재수익률의 전일 변화 · `GOOD.rate`)는 **띠와 함께**
 *   `scan/bars` 로 갔다. 여기서 되살리지 마라 — 그 수는 가격의 사실이다.
 */

export const dynamic = 'force-dynamic'

async function TaPanels() {
  const d = readScanTa()
  if (!d) {
    return (
      <Panel title="탐색 › 기술지표" status="empty">
        <EmptyState
          kind="source-down"
          what="국채선물 일봉 기술지표 · 자연어 칩 실험실"
          source={SCAN_TA_SOURCE}
          detail={SCAN_TA_HOW}
        />
      </Panel>
    )
  }

  const origins = countOrigins(d.catalog)
  const worst = stalest(d.sources)
  const redGuards = d.guards.filter((g) => !g.passed)

  /* 격자 한 줄이다 — 지표표가 높이를 다 받고 **상자 안에서** 구른다.
     [OWNER 2026-11-03] 「상자 안 스크롤 유지」 · [OWNER 2026-11-09] 「창은 안 구른다」.
     ⚠ 접힌 원장 패널들은 머리 높이만 차지한다(`fold`) — 펴면 그 안에서 구른다. */
  return (
    <PanelGrid rows={1}>
      <Panel
        title={`지표 ${d.families}종 — 지금 자리`}
        /* 출처·기준일·출처 셈 한 줄. 설명 문단 대신 머리 오른쪽에 붙인다(코이핀).
           「종가만 N/M」 — [OWNER 2026-11-03] 거래량·미결제는 남겼지만 구성 계열엔 없다.
           그 사실을 화면이 적되 **수는 덤프가 센다**(`counted.closeOnlyFamilies`). */
        /* ⚠ 종목 asof 를 여기 또 적지 않는다 — `badge()` 가 이미 원천의 마지막 날을 적어서
           같은 날짜가 세 번 찍혔다(실측 2026-11-03 스크린샷). 같은 수를 두 자리에 적으면
           한 자리는 반드시 낡거나 지금처럼 그냥 겹친다. */
        source={badge(
          worst,
          `종가만 ${d.counted.closeOnlyFamilies} · 구성 계열 ${d.counted.spreadFamilies} · 우리 코드 ${origins.ours} · 라이브러리 ${origins.library} · 여기서 잼 ${origins.here}`,
        )}
        status={statusOf(worst?.level)}
      >
        <table className="sr-table">
          <thead>
            <tr>
              <th>묶음</th>
              <th>지표</th>
              <th>수식</th>
              <th className="sr-num">창</th>
              {d.instruments.map((i) => (
                <th key={`${i.id}-h`} className="sr-num">
                  {i.label}
                </th>
              ))}
              {d.instruments.map((i) => (
                <th key={`${i.id}-r`} className="sr-num" title={RANGE_POS_DEF}>
                  {i.label} {RANGE_POS_WORD}
                </th>
              ))}
              <th>구현이 사는 곳</th>
            </tr>
          </thead>
          <tbody>
            {byGroup(d.catalog).flatMap((g) =>
              g.rows.map((c, i) => {
                const per = d.instruments.map((inst) => {
                  const f = inst.families.find((x) => x.id === c.id)
                  return { inst, f, head: f ? member(f) : null }
                })
                return (
                  <tr key={c.id}>
                    <td className="text-[var(--color-fg-muted)]">{i === 0 ? g.group : ''}</td>
                    <td>{c.label}</td>
                    <td className="text-label text-[var(--color-fg-muted)]">{c.formula}</td>
                    <td className="sr-num">{c.lookback}</td>
                    {per.map((p) => (
                      <td key={`${c.id}-${p.inst.id}-v`} className="sr-num">
                        {/* 수준은 잉크다 — 색을 입히지 않는다 */}
                        {p.head == null
                          ? MISSING
                          : `${level(p.head.value, p.head.digits)}${p.head.unit}`}
                      </td>
                    ))}
                    {per.map((p) => (
                      <td key={`${c.id}-${p.inst.id}-r`} className="sr-num">
                        <PctBar pct={p.f?.range?.pct} />
                      </td>
                    ))}
                    {/* 출처는 종류만 보이고(우리 코드 · 라이브러리 · 여기서 잼) 파일 경로는 얹으면 뜬다. */}
                    <td className="text-label text-[var(--color-fg-muted)]" title={c.origin}>
                      {c.origin.split(' — ')[0]}
                    </td>
                  </tr>
                )
              }),
            )}
          </tbody>
        </table>
      </Panel>

      {/* ⛔ **칩 실험실을 지웠다 — 2026-11-09.** [OWNER] 「블록 쌓아서 테크니컬
          테스트해보는 것 폐기」. 여기 있던 것은 「칩을 말로 쌓아 과거에 올리는」 칸이고
          `scan/screener`·`scan/backtest` 와 한 몸이었다 — 셋을 같이 뺐다.
          ★ **지표 자체는 남는다.** 이 화면은 지표 30종이 **지금 어디 있나**를 읽고,
            일봉 캔들은 `scan/bars` 가 그린다. 폐기한 것은 그것을 쌓아 **전략을 테스트하던
            문법**이다. */}

      {/* ── 계보 — 종마다 내는 수 «전부»는 원장이지 답이 아니다. 접어서 맨 아래 한 줄. ─── */}
      <LineageRow>
      {d.instruments.map((inst) => (
        <Panel
          key={inst.id}
          fold
          title={`${inst.label} 전수`}
          source={`${inst.table} · ${inst.asof} · ${signed(inst.obs)}일`}
        >
          <table className="sr-table">
            <thead>
              <tr>
                <th>묶음</th>
                <th>지표</th>
                <th>수</th>
                <th className="sr-num">값</th>
                <th>단위</th>
                <th className="sr-num">관측</th>
                <th>정의역</th>
                <th>적어 둔 것</th>
              </tr>
            </thead>
            <tbody>
              {byGroup(inst.families).flatMap((g) =>
                g.rows.flatMap((f, fi) =>
                  f.members.map((m, mi) => (
                    <tr key={`${f.id}-${m.key}`}>
                      <td className="text-[var(--color-fg-muted)]">
                        {fi === 0 && mi === 0 ? g.group : ''}
                      </td>
                      <td>{mi === 0 ? f.label : ''}</td>
                      <td>{m.label}</td>
                      <td className="sr-num">{level(m.value, m.digits)}</td>
                      <td className="text-label text-[var(--color-fg-muted)]">{m.unit}</td>
                      <td className="sr-num">{signed(m.obs)}</td>
                      <td className="sr-tnum text-label text-[var(--color-fg-muted)]">
                        {f.bounded && m.key === f.headline
                          ? `${f.bounded[0]} ~ ${f.bounded[1]}`
                          : ''}
                      </td>
                      <td className="text-label text-[var(--color-fg-muted)]">
                        {mi === 0 ? f.note : ''}
                      </td>
                    </tr>
                  )),
                ),
              )}
            </tbody>
          </table>
        </Panel>
      ))}

      {/* ⛔ **「칩이 정확히 무엇인가」 원장을 지웠다 — 2026-11-09.** [OWNER] 「블록 쌓아서
          테크니컬 테스트해보는 것 폐기」. 칩이 없어졌으니 그 원장도 과녁이 없다.
          ★ **지표 원장은 아래에 그대로 있다** — 종마다 무엇을 읽고 어디서 왔는지는
            여전히 적힌다. 지운 것은 «낱말로 쌓는 문법»의 사전이다. */}
      <Panel
        fold
        title="가드 원장 — 무엇을 재고 무엇이 울렸나"
        source={`${d.guards.length}개 · 떨어진 것 ${redGuards.length}개`}
        status={redGuards.length ? 'partial' : 'live'}
      >
        <table className="sr-table">
          <thead>
            <tr>
              <th>가드</th>
              <th>기대</th>
              <th>실측</th>
              <th>결과</th>
            </tr>
          </thead>
          <tbody>
            {d.guards.map((g) => (
              <tr key={g.name}>
                <td>{g.name}</td>
                <td className="text-label text-[var(--color-fg-muted)]">{g.expect}</td>
                <td className="sr-tnum text-label text-[var(--color-fg-muted)]">{g.got}</td>
                <td>{g.passed ? '통과' : '떨어짐'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>

      {d.dataDefects.length > 0 && (
        <Panel
        fold
          title="원천이 자기 자신과 모순인 자리"
          source={`${d.dataDefects.length}건 · 수를 고치지 않았다`}
          status="partial"
        >
          <table className="sr-table">
            <thead>
              <tr>
                <th>종목</th>
                <th>표</th>
                <th>무엇이</th>
                <th className="sr-num">행</th>
                <th className="sr-num">최대 이탈</th>
                <th>날</th>
              </tr>
            </thead>
            <tbody>
              {d.dataDefects.map((x) => (
                <tr key={x.id}>
                  <td>{x.instrument}</td>
                  <td className="sr-mono text-label">{x.table}</td>
                  <td>{x.label}</td>
                  <td className="sr-num">{signed(x.rows)}</td>
                  <td className="sr-num">{x.worst == null ? MISSING : level(x.worst, 4)}</td>
                  <td className="sr-tnum text-label text-[var(--color-fg-muted)]">
                    {x.dates.join(' · ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}

      {/* 「이 화면이 못 그리는 것」(2026-11-03) 과 「원천」 표(2026-11-03 레인 4) 는 뺐다 —
          계보이지 화면 내용이 아니다(캐논 §계보 — 코이핀에 그 칸이 없다). 목록은
          `scan_ta.json` 의 `absent` · `sources` 에 그대로 있고, 패널 머리 오른쪽의
          `badge(worst, …)` 가 **가장 낡은 원천 한 줄**을 이미 적는다. 전문은
          `docs/removed-panels/sweep4-scan-risk-fx-today.md`. */}
      </LineageRow>
    </PanelGrid>
  )
}

/* ── 안쪽 전환 ([OWNER 2026-11-12 §0 ③] 상단 4 × 안쪽 패널) ───────────────────────────
 * 주소 쿼리 `v` 가 보기를 고른다. 새 부품 없음 · 클라이언트 상태 없음 · 창 스크롤 0. */
/* 목업 16 — 규칙 테스트가 기본 보기. 셈은 `/api/scan?part=rule`. */
function RulePanels() {
  const d = readScanTa()
  const insts = (d?.instruments ?? []).map((i) => ({ id: i.id, label: i.label }))
  return <RuleTest insts={insts} indicators={RULE_INDICATORS.map((x) => ({ id: x.id, label: x.label }))} />
}

const VIEWS = [{ id: 'rule', label: '규칙 테스트' }, { id: 'ta', label: '지표' }, { id: 'bars', label: '일봉' }, { id: 'intraday', label: '분봉' }] as const

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ v?: string | string[] }>
}) {
  const v = pickView(VIEWS, (await searchParams).v)
  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <InnerTabs base="/scan/ta" views={VIEWS} current={v} />
      <div className="min-h-0 flex-1">
        {v === 'bars' ? <BarsPanels /> : v === 'intraday' ? <IntradayPanels /> : v === 'ta' ? <TaPanels /> : <RulePanels />}
      </div>
    </div>
  )
}
