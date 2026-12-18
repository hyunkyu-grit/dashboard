import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { LineageRow, PanelGrid } from '@/components/PanelGrid'
import { PctBar } from '@/components/PctBar'
import { level, signed, MISSING } from '@/lib/format'
import {
  GOOD,
  MACRO_CORE_SOURCE,
  badge,
  pickSources,
  readMacroCore,
  stalest,
  statusOf,
} from '../_data'
import { Spark } from '../_Spark'

/* 매크로 › 한국 — **「한국 거시가 어디쯤인가」** 한 질문.
 *
 * ── 어디서 왔나 (2026-11-09) ──────────────────────────────────────────────────
 * `macro/dash` 의 패널 넷이다 — 거시 지표 OECD 빈티지 · 국제수지 · 대외 대사 · 공표 엠바고.
 * [OWNER 2026-11-09] 「창에서 스크롤하는거 싫은데 … 상단탭에 양을 늘리면 그만임」으로
 * 아홉 패널짜리 `dash`(1440×900 본문 **2,866px** 넘침)를 네 화면으로 갈랐다. 넷이 한 질문에
 * 답하므로 한 화면이다: 셋 다 **한국** 통계이고 엠바고는 그 셋의 **원장**이다.
 *
 * ── 세 층 ────────────────────────────────────────────────────────────────────
 *   답   — OECD 빈티지 표(줄 하나) · 「개정폭」이 이 화면의 고유한 수다.
 *   근거 — 국제수지 · 대외 대사(원화 × 달러 × 환율).
 *   계보 — **공표 엠바고**를 `LineageRow` 에서 **접는다**(규약 「계보는 접거나 다른 화면으로」).
 *          닫힌 `<details>` 는 머리 한 줄이라 뷰포트를 거의 안 먹고, Ctrl+F 는 닫힌 내용도 찾는다.
 *
 * ── 엠바고를 «버리지 않는» 까닭 ──────────────────────────────────────────────────
 * ECOS 의 `date` 는 관측 기간이고 공표 시각이 아니다. 「날짜만 보고 그리지 않았다」는
 * 주장은 **화면에 증거가 있어야** 주장이다. 그래서 공표 증명 원장이 남는다 — 매일 볼 것이
 * 아니므로 접히고, 어느 통계를 왜 보류했는지는 열면 읽는 사람이 직접 센다.
 *
 * ── 색 ───────────────────────────────────────────────────────────────────────
 * 전부 `GOOD.unknown` 이다. [OWNER 2026-11-02] 색은 「우리에게 좋은가」를 뜻하는데 **성장·
 * 물가·수지가 오르는 게 우리에게 좋은지는 포지션이 말하고 우리는 포지션을 모른다.**
 * 수준(레벨)에는 아예 색을 안 입힌다 — 색은 변화의 것이다.
 */

export const dynamic = 'force-dynamic'

const PROOF_LABEL: Record<string, string> = {
  schedule: '공표 일정 조인',
  'market-daily': '그날 장의 관측치',
  unscheduled: '공표 행 없음 — 보류',
}

export default async function MacroKoreaPage() {
  const d = readMacroCore()

  if (!d) {
    return (
      <PanelGrid rows={1}>
        <Panel title="한국 거시 · 국제수지 · 대외 대사" status="empty">
          <EmptyState
            kind="source-down"
            what="OECD 빈티지 · 국제수지 · 원화 × 달러 × 환율 대사"
            source={MACRO_CORE_SOURCE}
            detail="python scripts/dump_macro_core.py --write"
          />
        </Panel>
      </PanelGrid>
    )
  }

  const kr = pickSources(d.sources, ['oecd_vintage'])

  return (
    <PanelGrid rows={2}>
      <Panel
        title="거시 지표 — OECD 빈티지 (한국)"
        source={badge(stalest(kr), `공표 회차 ${d.dash.kr.edition}`)}
        status={statusOf(stalest(kr)?.level)}
      >
        <table className="sr-table">
          <thead>
            <tr>
              <th>구역</th>
              <th>지표</th>
              <th>기간</th>
              <th className="sr-num">수준</th>
              <th>단위</th>
              <th className="sr-num">전월</th>
              <th className="sr-num">전년</th>
              <th className="sr-num">5년 레인지 자리</th>
              <th>추이 (60개월)</th>
              <th className="sr-num">개정폭 % (첫 회차 대비)</th>
              <th>개정 기간</th>
            </tr>
          </thead>
          <tbody>
            {d.dash.kr.rows.map((r) => (
              <tr key={r.id}>
                <td className="text-[var(--color-fg-muted)]">{r.group}</td>
                <td>{r.label}</td>
                <td className="sr-tnum">{r.period ?? MISSING}</td>
                {/* 수준은 잉크다 — 색을 입히지 않는다 */}
                <td className="sr-num">{level(r.now, 2)}</td>
                <td className="text-label text-[var(--color-fg-muted)]">{r.unit}</td>
                {/* 거시 지표는 오르는 게 좋은지 정해지지 않는다 — 색 없이 글리프만 */}
                <td className="sr-num">
                  <DeltaCell delta={r.d1m} good={GOOD.unknown} digits={2} />
                </td>
                <td className="sr-num">
                  <DeltaCell delta={r.d12m} good={GOOD.unknown} digits={2} />
                </td>
                <td className="sr-num">
                  <PctBar pct={r.range?.pct} />
                </td>
                <td>
                  <Spark points={r.series} label={`${r.label} 60개월 추이`} />
                </td>
                {/* 개정폭은 %다 — 수준의 차로 내면 한 열에 지수 포인트·%p·원이 섞인다 */}
                <td className="sr-num">
                  <DeltaCell delta={r.revision?.deltaPct} good={GOOD.unknown} digits={3} />
                </td>
                <td className="text-label text-[var(--color-fg-muted)]">
                  {r.revision
                    ? `${r.revision.period} · ${r.revision.editions}회차`
                    : '회차 1 · 미측정'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {d.dash.kr.rows.some((r) => r.outliers.length > 0) && (
          <ul className="mt-2 flex flex-col gap-1">
            {d.dash.kr.rows
              .filter((r) => r.outliers.length > 0)
              .map((r) => (
                <li key={r.id} className="text-label text-[var(--color-fg-muted)]">
                  {r.label}: 수집기가 의심한 달 {r.outliers.length}개 —{' '}
                  <span className="sr-mono">{r.outliers.join(' · ')}</span>
                </li>
              ))}
          </ul>
        )}
      </Panel>

      {d.dash.bop.ok ? (
        <Panel
          span={2}
          title="국제수지 — 공표 일정 조인을 지난 유일한 ECOS 통계"
          source={`ecos 301Y013 · 공표 ${d.dash.bop.release ?? MISSING} · 기간 ${d.dash.bop.asof ?? MISSING}`}
        >
          <table className="sr-table">
            <thead>
              <tr>
                <th>항목</th>
                <th>기간</th>
                <th className="sr-num">수준 (백만달러)</th>
                <th className="sr-num">전월</th>
                <th className="sr-num">전년동월</th>
                <th className="sr-num">5년 레인지 자리</th>
                <th>추이 (60개월)</th>
              </tr>
            </thead>
            <tbody>
              {d.dash.bop.rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.label}</td>
                  <td className="sr-tnum">{r.period}</td>
                  <td className="sr-num">{signed(r.now, 1)}</td>
                  {/* 수지가 늘어나는 게 우리에게 좋은지는 포지션이 말한다 — 색 없음 */}
                  <td className="sr-num">
                    <DeltaCell delta={r.d1m} good={GOOD.unknown} digits={1} />
                  </td>
                  <td className="sr-num">
                    <DeltaCell delta={r.d12m} good={GOOD.unknown} digits={1} />
                  </td>
                  <td className="sr-num">
                    <PctBar pct={r.range?.pct} />
                  </td>
                  <td>
                    <Spark points={r.series} label={`${r.label} 60개월 추이`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      ) : (
        <Panel span={2} title="국제수지" status="empty">
          <EmptyState
            kind="not-computed"
            what="경상수지 · 상품수지 · 서비스수지 · 본원소득수지"
            source="ecos.parquet 301Y013 × bok_schedule.parquet"
            detail={d.dash.bop.why}
          />
        </Panel>
      )}

      <Panel
        span={1}
        title="대외 대사 — 원화 × 달러 × 환율"
        source="oecd_vintage × ecos × DEXKOUS"
      >
        <table className="sr-table">
          <thead>
            <tr>
              <th>항목</th>
              <th>기간</th>
              <th className="sr-num">원화 전년동월 (%)</th>
              <th className="sr-num">달러 전년동월 (%)</th>
              <th className="sr-num">환율 전년동월 (%)</th>
              <th className="sr-num">환율로 환산한 원화 (%)</th>
              <th className="sr-num">잔차 (%p)</th>
            </tr>
          </thead>
          <tbody>
            {d.dash.recon.rows.map((r) => (
              <tr key={r.id}>
                <td>{r.label}</td>
                <td className="sr-tnum">
                  {r.period} 대 {r.yearAgo}
                </td>
                <td className="sr-num">{level(r.krwYoY, 2)}</td>
                <td className="sr-num">{level(r.usdYoY, 2)}</td>
                <td className="sr-num">{level(r.fxYoY, 2)}</td>
                <td className="sr-num">{level(r.impliedKrwYoY, 2)}</td>
                {/* 잔차는 「대사가 맞나」이고 좋/나쁨이 아니다 */}
                <td className="sr-num">
                  <DeltaCell delta={r.residual} good={GOOD.unknown} digits={2} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="mt-1 flex flex-col gap-1">
          {d.dash.recon.rows.map((r) => (
            <li key={`${r.id}-src`} className="text-label text-[var(--color-fg-muted)]">
              {r.label}: {r.oecdSource} 대 {r.bopSource} · 환율 {r.fxLabel}{' '}
              {level(r.fxYear, 2)} 에서 {level(r.fxNow, 2)} 로.
            </li>
          ))}
        </ul>
      </Panel>

      {/* 계보 — 접는다. 매일 볼 것이 아니고, 지우면 「날짜만 보고 그리지 않았다」의 증거가 없어진다. */}
      <LineageRow>
        <Panel
          fold
          title="공표 엠바고 — 무엇을 왜 보류했나"
          source="ecos.parquet × bok_schedule.parquet · 공표 증명된 계열만"
        >
          <table className="sr-table">
            <thead>
              <tr>
                <th>통계 코드</th>
                <th>통계</th>
                <th>공표 증명</th>
                <th>마지막 공표</th>
                <th>이 화면에서</th>
                <th>까닭</th>
              </tr>
            </thead>
            <tbody>
              {d.embargo.rows.map((r) => (
                <tr key={r.statCode}>
                  <td className="sr-mono">{r.statCode}</td>
                  <td>{r.statName}</td>
                  <td>{PROOF_LABEL[r.proof] ?? r.proof}</td>
                  <td className="sr-tnum">{r.lastRelease ?? MISSING}</td>
                  <td>{r.usedOnThisScreen ? '쓴다' : r.used ? '증명됨 · 안 씀' : '보류'}</td>
                  <td className="text-label text-[var(--color-fg-muted)]">{r.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      </LineageRow>
    </PanelGrid>
  )
}
