import { CurveChart } from '@/components/charts/CurveChart'
import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { HeadlineStrip } from '@/components/HeadlineStrip'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { PctBar } from '@/components/PctBar'
import { level, MISSING, signed } from '@/lib/format'
import {
  type FfLeg,
  GOOD,
  MACRO_BBG_SOURCE,
  badge,
  pickSources,
  readMacroBbg,
  stalest,
  statusOf,
  targetRange,
} from '../_data'

/* 매크로 › FOMC — **「다음 FOMC 에서 무엇을 하나」** 한 질문.
 *
 * ── 어디서 왔나 (2026-11-09) ──────────────────────────────────────────────────
 * `macro/mpc` 의 패널 둘이다 — 「다음 FOMC 결과별 확률」과 「FF 선물 암묵 EFFR 경로」.
 * [OWNER 2026-11-09] 「**창에서 스크롤하는거 싫은데**, 양이 너무 많다 > 그러면 상단탭이나
 * 좌측탭에 **양을 늘리면 그만임**」. 실측 1440×900 에서 옛 `macro/mpc` 가 본문 **1,611px**
 * 을 넘겼고(패널 다섯), 1440×900 에 드는 패널 줄은 **둘**이다(`--panel-row-min` 316 × 2 +
 * 틈 ≤ 본문 796). ⇒ 질문으로 셋으로 갈랐다. **패널은 하나도 안 지웠다** — 자리만 옮겼다.
 *   · `macro/fomc`   「다음 FOMC 에서 무엇을 하나」 — 결과별 확률 · FF 암묵 경로 (이 화면)
 *   · `macro/mpc`    「한국 정책금리가 지금 어디고 시장은 어떻게 보나」
 *   · `macro/mpclog` 「금통위는 지금까지 어떻게 결정해 왔나」 — 원장 전수
 *
 * 둘이 한 질문인 까닭: **같은 자료의 두 면**이다. 확률은 다음 회의 하나를 결과별로 쪼갠
 * 것이고 경로는 그 열두 달을 늘어놓은 것이다 — 아래 표의 「그 달 회의」 열이 둘을 잇는다.
 *
 * ── 정책 확률은 **우리 계산**이다 ────────────────────────────────────────────────
 * [OWNER] 「선물확률은 무조건 CME FedWatch」. 그 말은 **공식판이 정본**이라는 뜻이고,
 * 우리가 못 센다는 뜻은 아니다. FF1~FF12 가 이 집 창고에 2020년부터 있다.
 * ⚠⚠ **그래서 「CME 와 같다」고 적지 않는다.** 수 띠가 「정본 CME FedWatch」와 **과거 대사
 *   적중 n/N · |오차| 평균·최대**를 같이 세운다. 방법(`fed.method`)과 한계(`fed.limits`)는
 *   뷰 모델에 그대로 있고 `/api/macro` 가 낸다 — 화면에서만 뺐다.
 *
 * ── 원시형 넷 중 무엇인가 (프런트 규약 「디자인 시스템」) ────────────────────────
 * 확률은 **③ 조건부 분포**다. 막대 하나로 찍지 않고 **결과마다 한 행**을 세워 분포로
 * 보인다. 「무엇의 분포 안인가」는 과거 회의 대사가 말한다 — 같은 계산을 과거 회의 전날마다
 * 돌려 실제 결정과 맞춰 본 것이다.
 * ⛔ **앞으로의 회의별 분포는 못 짓는다** — 원천의 FOMC 행이 2026-12 에서 끝나 그 뒤
 *   회의 날짜가 없다. 날짜를 지어내면 확률이 통째로 틀리므로 비워 두고 까닭을 적는다.
 * 표는 하나로 두고 **열 정의를 자료로** 둔다(`FF_COLS`) — 규칙 2.
 *
 * ── 색 ───────────────────────────────────────────────────────────────────────────
 * FF 암묵금리·목표 상단은 금리라 `GOOD.rate`. **확률과 암묵 변화폭은 `GOOD.unknown`** —
 * 인상 확률이 오르는 게 우리에게 좋은지는 포지션이 말하고 화면은 포지션을 모른다.
 */

export const dynamic = 'force-dynamic'

/** 한 칸짜리 패널은 머리가 ≈400px 다 — `badge()` 의 **폴더 경로**가 안 들어간다.
 *  파일 이름만 남긴다(이 리포에 같은 이름의 parquet 이 둘이 아니다). 넘쳐서 안 보이는
 *  글자는 잘린 글자이고, 그건 「말줄임 금지」가 막는 바로 그것이다. */
function shortBadge(s: { file: string; max: string } | null | undefined): string {
  if (!s) return ''
  return `${s.file.split('/').pop()} ${s.max}`
}

export default async function MacroFomcPage() {
  const b = readMacroBbg()

  if (!b) {
    return (
      <PanelGrid rows={1}>
        <Panel title="매크로 › FOMC" status="empty">
          <EmptyState
            kind="source-down"
            what="FOMC 정책 확률 · FF 선물 암묵 경로"
            source={MACRO_BBG_SOURCE}
            detail="python scripts/dump_macro_bbg.py --write · 원격 MariaDB · BW_MYSQL_*"
          />
        </Panel>
      </PanelGrid>
    )
  }

  const f = b.fed
  const ffSrc = pickSources(b.sources, ['bbg_ff', 'fed_calendar'])
  const next = f.next
  const best = next?.outcomes?.[0] ?? null

  /* ── FF 암묵 경로. 열 정의를 자료로 둔다(규칙 2). */
  const FF_COLS: {
    key: string
    head: string
    num?: boolean
    cell: (r: FfLeg) => React.ReactNode
  }[] = [
    { key: 'n', head: '계약', cell: (r) => <span className="sr-mono">{r.ticker}</span> },
    { key: 'month', head: '계약월', cell: (r) => <span className="sr-tnum">{r.month}</span> },
    {
      key: 'implied',
      head: '암묵 EFFR (%)',
      num: true,
      cell: (r) => <span className="sr-tnum">{level(r.implied, 4)}</span>,
    },
    {
      key: 'd1',
      head: '전일 (bp)',
      num: true,
      cell: (r) => <DeltaCell delta={r.d1} good={GOOD.rate} />,
    },
    {
      key: 'vs',
      head: '현 EFFR 대비 (bp)',
      num: true,
      /* 「지금보다 몇 bp 높게 보나」 — 금리라 내리면 채권 강세다. */
      cell: (r) => <DeltaCell delta={r.vsEffrBp} good={GOOD.rate} digits={1} />,
    },
    {
      key: 'mtg',
      head: '그 달 회의',
      cell: (r) => {
        const hit = f.path.find((p) => p.contract === r.month)
        return hit ? <span className="sr-tnum">{hit.meeting}</span> : ''
      },
    },
  ]

  /* 계약월을 x축으로 쓴다. **등간격이다** — 연속한 달이라 뭉칠 단기가 없다
     (`charts/curveAxis.ts` 가 `YYYY-MM` 을 **달력 월 가족**으로 읽어 선형으로 세운다).
     ⚠ 옛 주석은 「등간격 **범주축**이라」였고 그 전제가 2026-11-09 에 사라졌다 —
       `CurveChart` 가 ECharts 범주축에서 LWC 만기축으로 갔고 `2026-11` 이 테너로 안 읽혀
       이 패널이 **축만 남은 빈 그림**으로 떴다(아무 검사도 안 울렸다). 같은 날 들어간
       `throw` 가 그걸 화면 crash 로 바꿔 드러냈다. */
  const strip = f.strip.filter((r) => r.implied != null)

  return (
    /* 큰 수 띠는 격자 **밖**이다 — 격자 줄로 세면 띠 혼자 뷰포트의 1/N 을 먹고
       안이 희게 빈다(`scan/ta` 머리에 그 실측이 있다). */
    <div className="flex h-full min-h-0 flex-col gap-3">
      <HeadlineStrip
        items={[
          {
            key: 'p',
            eyebrow: next ? `다음 FOMC ${next.meeting} · ${best?.label ?? ''}` : '다음 FOMC',
            level: best?.p ?? null,
            unit: '%',
            /* 확률의 「전일 변화」는 안 잰다 — 두 날의 계약월이 다를 수 있다. */
            d1: null,
            good: GOOD.unknown,
            digits: 1,
          },
          {
            key: 'delta',
            eyebrow: '그 회의 암묵 변화폭',
            level: next?.deltaBp ?? null,
            unit: 'bp',
            d1: null,
            good: GOOD.unknown,
            digits: 1,
          },
          {
            key: 'fdtr',
            eyebrow: `미 FF 목표 상단 (${f.asof})`,
            level: f.targetHigh,
            unit: '%',
            d1: null,
            good: GOOD.rate,
            digits: 2,
          },
          {
            key: 'effr',
            eyebrow: `실효 EFFR (${f.asof})`,
            level: f.effr,
            unit: '%',
            d1: null,
            good: GOOD.rate,
            digits: 2,
          },
        ]}
      />

      <div className="min-h-0 flex-1">
        <PanelGrid rows={1}>
          <Panel
            span={1}
            title="다음 FOMC — 결과별 확률"
            source={shortBadge(stalest(ffSrc))}
            status={statusOf(stalest(ffSrc)?.level)}
          >
            {!next || !next.outcomes ? (
              <EmptyState
                kind="not-computed"
                what="다음 회의의 확률"
                source={MACRO_BBG_SOURCE}
                detail={
                  next?.why ?? '앞으로의 FOMC 날짜가 원천에 없거나 그 달 계약이 FF1~FF12 밖'
                }
              />
            ) : (
              <>
                <table className="sr-table">
                  <thead>
                    <tr>
                      <th>결과</th>
                      <th className="sr-num">계단 (bp)</th>
                      <th className="sr-num">그 뒤 목표 상단 (%)</th>
                      <th className="sr-num">확률</th>
                    </tr>
                  </thead>
                  <tbody>
                    {next.outcomes.map((o) => (
                      <tr key={o.rung}>
                        <td>{o.label}</td>
                        <td className="sr-num">{signed(o.rungBp)}</td>
                        <td className="sr-num">{level(o.targetHigh, 2)}</td>
                        {/* 확률은 수준이라 색을 안 입힌다. 막대는 `PctBar` 한 벌을 그대로 쓴다. */}
                        <td className="sr-num">
                          <PctBar pct={o.p} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {/* 산문을 **수 띠**로 바꿨다. 같은 사실을 명사로 적으면 글자 수가 1/4 이 되고
                    「우리 계산」·「CME 가 정본」이 수 옆에 선다 [OWNER 2026-11-03 「건조한 게 낫고」]. */}
                <dl className="mt-2 flex flex-wrap items-baseline gap-3">
                  {[
                    { k: '회의일', v: next.meeting },
                    { k: '목표 범위', v: `${targetRange(f)}%` },
                    { k: 'EFFR', v: `${f.effr}%` },
                    { k: '회의 전', v: `${level(next.before, 4)}%` },
                    { k: '회의 후', v: `${level(next.after, 4)}%` },
                    { k: '변화폭', v: `${next.deltaBp}bp` },
                    { k: '쓴 계약', v: next.how },
                    { k: '앞달', v: f.frontResolved ? f.frontHow : `${f.frontHow} · 못 가름` },
                    { k: '앵커', v: f.anchor },
                    { k: '대사', v: `${f.recon.hits}/${f.recon.n} · ${f.recon.hitRate}%` },
                    {
                      k: '|오차|',
                      v: `평균 ${f.recon.meanAbsErrBp}bp · 최대 ${f.recon.maxAbsErrBp}bp`,
                    },
                    { k: '정본', v: 'CME FedWatch' },
                  ].map((x) => (
                    <div key={x.k} className="flex items-baseline gap-1">
                      <dt className="text-label text-[var(--color-fg-muted)]">{x.k}</dt>
                      <dd className="text-strong sr-tnum">{x.v ?? MISSING}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </Panel>

          <Panel
            span={2}
            title="FF 선물 암묵 EFFR 경로 (%)"
            source={badge(stalest(ffSrc), `앞달 ${f.frontMonth} · 12개월 · 값은 암묵 월평균 EFFR`)}
            status={statusOf(stalest(ffSrc)?.level)}
          >
            {strip.length === 0 ? (
              <EmptyState kind="no-data" what="FF 선물 계열 없음" />
            ) : (
              <>
                <CurveChart
                  tenors={strip.map((r) => r.month)}
                  series={[
                    { name: '암묵 월평균 EFFR (%)', points: strip.map((r) => r.implied) },
                  ]}
                  height={160}
                />
                <table className="sr-table">
                  <thead>
                    <tr>
                      {FF_COLS.map((c) => (
                        <th key={c.key} className={c.num ? 'sr-num' : undefined}>
                          {c.head}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {f.strip.map((r) => (
                      <tr key={r.ticker}>
                        {FF_COLS.map((c) => (
                          <td key={c.key} className={c.num ? 'sr-num' : undefined}>
                            {c.cell(r)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </Panel>
        </PanelGrid>
      </div>
    </div>
  )
}
