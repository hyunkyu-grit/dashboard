import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { HeadlineStrip } from '@/components/HeadlineStrip'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { level } from '@/lib/format'
import { GOOD, MACRO_BBG_SOURCE, readMacroBbg } from '../_data'

/* 매크로 › 금통위 원장 — **「금통위는 지금까지 어떻게 결정해 왔나」** 한 질문.
 *
 * ── 어디서 왔나 (2026-11-09) ──────────────────────────────────────────────────
 * `macro/mpc` 의 패널 하나다 — 「금통위 결정 원장」. [OWNER 2026-11-09] 「**창에서
 * 스크롤하는거 싫은데**, 양이 너무 많다 > 그러면 상단탭이나 좌측탭에 **양을 늘리면
 * 그만임**」으로 패널 다섯짜리 `macro/mpc`(본문 1,611px 넘침)를 셋으로 갈랐다.
 *
 * ★ **원장은 제 화면을 받는다** — `rules/frontend.md` 「원장은 접거나 **다른 화면으로**.
 *   사람이 매일 볼 것이 아니다」. 접어 두면 열 때마다 창이 길어지고, 지우면 사실이 사라진다.
 *   ⇒ 화면 하나에 표 하나이고 **패널 몸통에서 구른다**([OWNER 2026-11-03] 「상자 안 스크롤
 *   유지」 · 코이핀 `gyld` 가 6,896px 표를 677px 상자에 담는 그 모양).
 * ⛔ `PanelGrid` 의 `doc`(「이 화면은 진짜로 길어야 한다」) 탈출구를 **쓰지 않는다** — 그걸
 *   쓰면 본문이 자유롭게 구르고 그것이 바로 오너가 싫다고 한 창 스크롤이다. 원장이 길다는
 *   것은 **상자**가 받을 일이지 창이 받을 일이 아니다.
 *
 * ── 왜 톤과 안 합쳤나 ─────────────────────────────────────────────────────────
 * 톤(`macro/mpc` 의 둘째 패널)은 **최근 12회**를 읽는 눈금이고 여기는 **전수**다. 둘을
 * 한 화면에 세우면 같은 축(회의일)의 표가 둘 서서 어느 쪽이 답인지 안 보인다.
 * ⚠ `cal/decisions` 와 **다른 원천**이다 — 저쪽은 `mpc.csv`(23회)의 결정문 요지·가이던스
 *   문구이고 이 표는 `macro_bbg.json` 의 기준금리 계열 대사다. 수가 다른 것이 사실이다.
 *
 * ── 색 ───────────────────────────────────────────────────────────────────────────
 * 변동폭·기준금리 변화는 금리라 `GOOD.rate`(내리면 채권 강세). **CD 스왑 스프레드는
 * `GOOD.unknown`** — CD 베이시스가 섞여 있어 좋/나쁨 축이 없다.
 */

export const dynamic = 'force-dynamic'

export default async function MacroMpcLogPage() {
  const b = readMacroBbg()

  if (!b) {
    return (
      <PanelGrid rows={1}>
        <Panel title="매크로 › 금통위 원장" status="empty">
          <EmptyState
            kind="source-down"
            what="금통위 결정 원장 — 결정 · 변동폭 · 기준금리 전후 · 전날 CD 스왑"
            source={MACRO_BBG_SOURCE}
            detail="python scripts/dump_macro_bbg.py --write · 원격 MariaDB · BW_MYSQL_*"
          />
        </Panel>
      </PanelGrid>
    )
  }

  const bok = b.bok
  /* 고르기이지 셈이 아니다 — 원장은 오름차순이라 마지막이 가장 최근 회의다. */
  const last = bok.meetings[bok.meetings.length - 1] ?? null

  return (
    /* 큰 수 띠는 격자 **밖**이다 — 격자 줄로 세면 띠 혼자 뷰포트의 1/N 을 먹는다. */
    <div className="flex h-full min-h-0 flex-col gap-3">
      <HeadlineStrip
        items={[
          {
            key: 'move',
            eyebrow: last ? `마지막 회의 ${last.date} · ${last.decision ?? '원천에 비어 있음'}` : '마지막 회의',
            level: last?.baseMoveBp ?? null,
            unit: 'bp',
            d1: null,
            good: GOOD.rate,
            digits: 0,
          },
          {
            key: 'after',
            eyebrow: '그 뒤 기준금리',
            level: last?.baseAfter ?? null,
            unit: '%',
            d1: null,
            good: GOOD.rate,
            digits: 2,
          },
          {
            key: 'n',
            /* 회의 수는 세어 본 개수다 — 좋/나쁨도 ↗↘ 도 없다. */
            eyebrow: '원장 회의',
            level: bok.meetings.length,
            unit: '회',
            d1: null,
            good: GOOD.unknown,
            digits: 0,
          },
          {
            key: 'recon',
            eyebrow: `원천 변동폭 대사 일치 (전체 ${bok.recon.n}회)`,
            level: bok.recon.agree,
            unit: '회',
            d1: null,
            good: GOOD.unknown,
            digits: 0,
          },
        ]}
      />

      <div className="min-h-0 flex-1">
        <PanelGrid rows={1}>
          <Panel
            title={`금통위 결정 원장 ${bok.meetings.length}회`}
            source={`${bok.source ?? ''} · 대사 ${bok.recon.agree}/${bok.recon.n}`}
            status={bok.absent ? 'empty' : 'live'}
          >
            {bok.meetings.length === 0 ? (
              <EmptyState kind="source-down" what="금통위 결정 원장" source={bok.source} />
            ) : (
              <table className="sr-table">
                <thead>
                  <tr>
                    <th>회의일</th>
                    <th>결정</th>
                    <th className="sr-num">원천 변동폭 (bp)</th>
                    <th className="sr-num">기준금리 전 (%)</th>
                    <th className="sr-num">기준금리 후 (%)</th>
                    <th className="sr-num">계열 변화 (bp)</th>
                    <th>대사</th>
                    <th className="sr-num">전날 CD스왑 1Y (%)</th>
                    <th className="sr-num">기준금리 대비 (bp)</th>
                  </tr>
                </thead>
                <tbody>
                  {[...bok.meetings].reverse().map((r) => (
                    <tr key={r.date}>
                      <td className="sr-tnum">{r.date}</td>
                      <td>{r.decision ?? '원천에 비어 있음'}</td>
                      <td className="sr-num">
                        <DeltaCell delta={r.srcMoveBp} good={GOOD.rate} digits={0} />
                      </td>
                      <td className="sr-num">{level(r.baseBefore, 2)}</td>
                      <td className="sr-num">{level(r.baseAfter, 2)}</td>
                      <td className="sr-num">
                        <DeltaCell delta={r.baseMoveBp} good={GOOD.rate} digits={0} />
                      </td>
                      <td>{r.agree == null ? '못 셈' : r.agree ? '일치' : '어긋남'}</td>
                      <td className="sr-num">{level(r.swap1y, 3)}</td>
                      <td className="sr-num">
                        <DeltaCell delta={r.spreadBp} good={GOOD.unknown} digits={1} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        </PanelGrid>
      </div>
    </div>
  )
}
