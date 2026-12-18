import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { HeadlineStrip } from '@/components/HeadlineStrip'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { PctBar } from '@/components/PctBar'
import { level, MISSING, signed } from '@/lib/format'
import {
  GOOD,
  MACRO_BBG_SOURCE,
  badge,
  pickSources,
  readMacroBbg,
  readMacroCore,
  stalest,
  statusOf,
} from '../_data'
import { Spark } from '../_Spark'

/* 매크로 › 금통위 — **「한국 정책금리가 지금 어디고 시장은 어떻게 보나」** 한 질문.
 *
 * ── 어디서 왔나 (2026-11-09) ──────────────────────────────────────────────────
 * 이 화면은 패널 **다섯**이었고 1440×900 에서 본문 **1,611px** 을 넘겼다(25화면 중 최악).
 * [OWNER 2026-11-09] 「**창에서 스크롤하는거 싫은데**, 양이 너무 많다 > 그러면 상단탭이나
 * 좌측탭에 **양을 늘리면 그만임**」 ⇒ 질문으로 **셋**으로 갈랐다. 1440×900 에 드는 패널
 * 줄은 **둘**이다(`--panel-row-min` 316 × 2 + 틈 ≤ 본문 796).
 *   · `macro/fomc`   「다음 FOMC 에서 무엇을 하나」 — 결과별 확률 · FF 암묵 경로
 *   · `macro/mpc`    「한국 정책금리가 지금 어디고 시장은 어떻게 보나」 (이 화면)
 *   · `macro/mpclog` 「금통위는 지금까지 어떻게 결정해 왔나」 — 결정 원장 전수
 * ⛔ **패널은 하나도 안 지웠다.** 다섯이 셋·둘·하나로 자리만 옮겼다.
 * ⚠ **왜 길어졌나** — 이 화면은 2026-11-09 에 되살아났다. FF 선물 **계약월**(`2026-11`)을
 *   `CurveChart` 에 넘기는데 ECharts 범주축 시절엔 고르게 섰고, 같은 날 LWC 만기축으로
 *   옮기면서 안 읽혀 **축만 남은 빈 그림**이 됐다(아무 검사도 안 울렸다). `curveAxis.ts` 가
 *   `YYYY-MM` 을 달력 월로 읽게 고쳐 **그림이 생겼고** 1,611px 은 그 결과다. *
 * ── 계보는 화면에 없다 (2026-11-03 · 저쪽 레인이 적어 둔 사실) ─────────────────
 * 접는 패널 **일곱**(방법과 한계 · 대사 둘 · 피처 정의 · 잘라낸 꼬리 · 못 그리는 것 ·
 * 원천)을 뺐다. 글은 `docs/removed-panels/sweep3-macro-cal-curve.md` 에 그대로 있고,
 * 모으는 자리는 `docs/GAPS.md` 다([OWNER 2026-11-09] 「화면에서 빼고 **문서로만**」).
 * 화면에 남은 것은 머리의 출처 한 줄과 **수 띠**(대사 적중·|오차|)다 — **수는 남는다.**
 * ⚠ 저쪽 글의 「답·근거」 목록은 **이 merge 에서 낡았다** — FF 선물 암묵 경로는
 *   `macro/fomc`, 금통위 결정 원장은 `macro/mpclog` 로 갔다. 이 화면에 남은 근거는
 *   **한국 기준금리 · CD 스왑 · 톤** 셋이다. 낡은 목록을 그대로 들이면 다음 사람이
 *   그 글을 믿고 없는 패널을 찾는다.
 *
 * ── 왜 이 둘이 한 질문인가 ────────────────────────────────────────────────────
 * 「지금 어디」가 기준금리이고 「시장은 어떻게 보나」가 CD 스왑이다(확률이 아니라 **수준**이다).
 * 톤은 **그 둘을 읽는 눈금**이다 — 같은 동결이 매파도 0.4 에서와 0.8 에서 다른 뜻이다.
 * 과거 회의의 **원장 전수**는 「어떻게 결정해 왔나」라는 다른 질문이라 `macro/mpclog` 로 갔고,
 * 미 쪽은 `macro/fomc` 다. 정책금리의 **국제 비교**는 `macro/policy` 가 답한다.
 *
 * ── 색 ───────────────────────────────────────────────────────────────────────────
 * 정책금리·스왑은 금리라 `GOOD.rate`. **CD 스프레드·매파도·서프라이즈는 `GOOD.unknown`** —
 * 매파도가 오르는 게 우리에게 좋은지는 포지션이 말하고 화면은 포지션을 모른다.
 * CD 스프레드는 CD 베이시스가 섞여 있어 좋/나쁨 축이 없다.
 */

export const dynamic = 'force-dynamic'

export default async function MacroMpcPage() {
  const b = readMacroBbg()
  const d = readMacroCore()

  if (!b) {
    return (
      <PanelGrid rows={1}>
        <Panel title="매크로 › 금통위" status="empty">
          <EmptyState
            kind="source-down"
            what="한국 기준금리와 CD 스왑 · 금통위 톤"
            source={MACRO_BBG_SOURCE}
            detail="python scripts/dump_macro_bbg.py --write · 원격 MariaDB · BW_MYSQL_*"
          />
        </Panel>
      </PanelGrid>
    )
  }

  const bok = b.bok
  const m = d?.mpc ?? null
  const bokSrc = pickSources(b.sources, ['bbg_policy', 'bbg_swaps'])
  const mpcSrc = d ? pickSources(d.sources, ['bok_mpc_features']) : []
  /* 고르기이지 셈이 아니다 — 1년이 정책 기대를 가장 직접 읽는 자리다. */
  const cd1y = bok.swaps.find((r) => r.tenor === '1Y') ?? bok.swaps[0] ?? null
  const tone = m ? (m.recent[m.recent.length - 1] ?? null) : null

  return (
    /* 큰 수 띠는 격자 **밖**이다 — 격자 줄로 세면 띠 혼자 뷰포트의 1/N 을 먹는다. */
    <div className="flex h-full min-h-0 flex-col gap-3">
      <HeadlineStrip
        items={[
          {
            key: 'base',
            eyebrow: `한국 기준금리 (${bok.base.asof ?? ''})`,
            level: bok.base.now,
            unit: '%',
            d1: null,
            good: GOOD.rate,
            digits: 2,
          },
          {
            key: 'cd',
            eyebrow: cd1y ? `${cd1y.label} (${cd1y.asof ?? ''})` : 'CD 스왑',
            level: cd1y?.now ?? null,
            unit: '%',
            d1: cd1y?.d1 ?? null,
            good: GOOD.rate,
            digits: 3,
          },
          {
            key: 'spread',
            /* 스프레드는 CD 베이시스가 섞여 있어 좋/나쁨이 없다 — 색 없음 */
            eyebrow: cd1y ? `${cd1y.label} · 기준금리 대비` : '기준금리 대비',
            level: cd1y?.spreadBp ?? null,
            unit: 'bp',
            d1: null,
            good: GOOD.unknown,
            digits: 1,
          },
          {
            key: 'hawk',
            eyebrow: tone ? `의결문 매파도 (${tone.date})` : '의결문 매파도',
            level: tone?.values.hawkB ?? null,
            unit: '',
            d1: tone?.values.dhawkB ?? null,
            good: GOOD.unknown,
            digits: 2,
          },
        ]}
      />

      <div className="min-h-0 flex-1">
        <PanelGrid rows={2}>
          <Panel
            title="한국 — 기준금리와 CD 스왑"
            source={badge(stalest(bokSrc), 'CD 스왑 바닥 CD91 · 확률 아님')}
            status={statusOf(stalest(bokSrc)?.level)}
          >
            <table className="sr-table">
              <thead>
                <tr>
                  <th>계열</th>
                  <th>기준일</th>
                  <th className="sr-num">수준 (%)</th>
                  <th className="sr-num">기준금리 대비 (bp)</th>
                  <th className="sr-num">전일 (bp)</th>
                  <th className="sr-num">1개월 (bp)</th>
                  <th className="sr-num">1년 레인지 자리</th>
                  <th>추이</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{bok.base.label}</td>
                  <td className="sr-tnum">{bok.base.asof ?? MISSING}</td>
                  <td className="sr-num">{level(bok.base.now, 2)}</td>
                  <td className="sr-num" />
                  <td className="sr-num" />
                  <td className="sr-num" />
                  <td className="sr-num" />
                  <td>
                    <Spark points={bok.base.series} label="한국 기준금리 추이" />
                  </td>
                </tr>
                {bok.swaps.map((r) => (
                  <tr key={r.id}>
                    <td>{r.label}</td>
                    <td className="sr-tnum">{r.asof ?? MISSING}</td>
                    <td className="sr-num">{level(r.now, 3)}</td>
                    {/* 스프레드는 CD 베이시스가 섞여 있어 좋/나쁨이 없다 — 색 없음 */}
                    <td className="sr-num">
                      <DeltaCell delta={r.spreadBp} good={GOOD.unknown} digits={1} />
                    </td>
                    <td className="sr-num">
                      <DeltaCell delta={r.d1} good={GOOD.rate} />
                    </td>
                    <td className="sr-num">
                      <DeltaCell delta={r.d1m} good={GOOD.rate} />
                    </td>
                    <td className="sr-num">
                      <PctBar pct={r.range?.pct} />
                    </td>
                    <td>
                      <Spark points={r.series} label={`${r.label} 추이`} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>

          {m ? (
            <Panel
              title={`금통위 톤 — 최근 12회 (전체 ${m.meetings}회 · 톤 측정 ${m.measured}회)`}
              source={badge(stalest(mpcSrc), `기준 ${m.asof}`)}
              status={statusOf(stalest(mpcSrc)?.level)}
            >
              <div className="mb-2 flex flex-wrap items-end gap-4">
                {Object.entries(m.tally).map(([k, v]) => (
                  <div key={k} className="flex flex-col gap-0.5">
                    <span className="sr-eyebrow">{k}</span>
                    <span className="text-stat sr-tnum">{signed(v)}</span>
                  </div>
                ))}
                <div className="flex flex-col gap-0.5">
                  <span className="sr-eyebrow">마지막 회의</span>
                  <span className="text-stat sr-tnum">{m.latest.date}</span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="sr-eyebrow">그날 결정</span>
                  <span className="text-stat">{m.latest.decision ?? '못 읽음'}</span>
                </div>
              </div>
              <table className="sr-table">
                <thead>
                  <tr>
                    <th>회의일</th>
                    <th>결정</th>
                    <th className="sr-num">서프라이즈 (%p)</th>
                    <th className="sr-num">계단</th>
                    <th className="sr-num">의결문 매파도</th>
                    <th className="sr-num">매파도 변화</th>
                    <th className="sr-num">불확실성</th>
                    <th className="sr-num">채널 C 매파도</th>
                    <th className="sr-num">직전과 유사도</th>
                    <th>임시 회의</th>
                  </tr>
                </thead>
                <tbody>
                  {[...m.recent]
                    .reverse()
                    .slice(0, 12)
                    .map((r) => (
                      <tr key={r.date}>
                        <td className="sr-tnum">{r.date}</td>
                        <td>{r.decision ?? '못 읽음'}</td>
                        {/* 서프라이즈 부호는 「시장이 덜 받았다」이지 「좋다」가 아니다 — 색 없음 */}
                        <td className="sr-num">
                          <DeltaCell delta={r.surprise} good={GOOD.unknown} digits={4} />
                        </td>
                        <td className="sr-num">{level(r.surpriseRung, 0)}</td>
                        <td className="sr-num">{level(r.values.hawkB ?? null, 2)}</td>
                        <td className="sr-num">
                          <DeltaCell delta={r.values.dhawkB} good={GOOD.unknown} digits={2} />
                        </td>
                        <td className="sr-num">{level(r.values.uncB ?? null, 2)}</td>
                        <td className="sr-num">{level(r.values.hawkC ?? null, 2)}</td>
                        <td className="sr-num">{level(r.values.simB ?? null, 3)}</td>
                        <td>{r.emergency ? '임시' : ''}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
              <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
                서프라이즈 계단별 회의 수 —{' '}
                {Object.entries(m.rungs)
                  .map(([k, v]) => `계단 ${k}: ${v}회`)
                  .join(' · ')}
                . 계단 2 = 1년 IRS 변화(2016~) · 계단 3 = 기준금리 변화 · 계단 3 은
                WEAKLY-IDENTIFIED 라 둘을 섞지 않는다.
              </p>
            </Panel>
          ) : (
            <Panel title="금통위 톤" status="empty">
              <EmptyState
                kind="not-built"
                what="금통위 의결문 톤 — 매파도 · 불확실성 · 유사도"
                source="public/data/macro_core.json (scripts/dump_macro_core.py)"
                detail="python scripts/dump_macro_core.py --write 를 돌리면 생깁니다."
              />
            </Panel>
          )}
        </PanelGrid>
      </div>
    </div>
  )
}
