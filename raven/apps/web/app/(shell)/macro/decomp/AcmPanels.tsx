import { CurveChart } from '@/components/charts/CurveChart'
import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { level, MISSING } from '@/lib/format'
import type { ScreenStatus } from '@/lib/ia'
import { GOOD, acmGood, curveSeries, type MacroCore } from '../_data'
import { Spark } from '../_Spark'

/* 미 국채 ACM 분해 — **`macro/decomp` 의 두 패널.**
 *
 * ══ 어디 있었나 ══════════════════════════════════════════════════════════════
 * 2026-11-04 `macro/transmission` → `macro/global` 로 합쳐졌고, 2026-11-09 에
 * `macro/global` 이 여덟 패널로 1440×900 본문 **2,199px** 를 넘겨 네 화면으로 갈리면서
 * 이 둘이 `macro/decomp`(「미 10Y 는 무엇으로 쪼개지나」)로 왔다. [OWNER 2026-11-09]
 * 「창에서 스크롤하는거 싫은데 … 상단탭에 양을 늘리면 그만임」.
 * ⚠ **합친 것을 되돌린 것이 아니다.** 2026-11-04 의 까닭(「ACM 은 OIS·BEI 와 같은
 *   쪼개기의 같은 가족이라 한 탭이어야 한다」)은 그대로다 — 탭은 여전히 `macro` 하나이고
 *   갈린 것은 **화면**이다. 같은 가족 셋(OIS·BEI·ACM)이 이제 형제 탭 셋에 선다.
 *
 * ══ 다섯 → 둘로 깎았다 (2026-11-04) ═════════════════════════════════════════
 * 앞 판 패널 다섯 중 **셋이 같은 자료의 다른 모양**이었다:
 *   ⛔ 「전일 대비 변화 (bp)」 그림 — 아래 표의 `(bp)` 세 줄과 **같은 수**다.
 *   ⛔ 「10년 성분 추이 (250 영업일)」 — 줄이 `ACMY`·`ACMRNY`·`ACMTP` 셋인데 그건 아래
 *      「미 10년 분해 대 원화 10년」 표의 `us10`·`us10rny`·`us10tp` 와 **같은 세 계열**이다.
 *      ⇒ 두 표를 한 표로 합치고 **추이 칸을 열로 붙였다**(원화 10Y 는 그 입방체에 없어
 *      추이가 `-` 다 — 0 이 아니라 못 잼).
 *   ⛔ 「만기별 성분 — 수준과 변화」가 따로 서 있었다 — 위 그림과 축이 같아 한 패널로 넣었다.
 *
 * ── 안 바꾼 것 ───────────────────────────────────────────────────────────────
 * ⚠ 이 화면은 `krw-transmission-path` 레인의 **2×2 경로행렬(미 기대충격 1bp → 원화 10Y 의
 *   ΔEXP/ΔTP 배분)을 다시 재지 않는다.** 원화 일별 금리가 ECOS 에 2025-08-28 부터
 *   286일뿐이라 회귀 계수를 이 자료로 낼 수 없다. 낼 수 없는 수를 내면 그럴듯한 틀린 수가
 *   되고, 레인의 계수와 갈려도 아무도 모른다 ⇒ **분해된 수준만** 보인다.
 * ⚠ **대사는 항등식이다.** `ACMY = ACMRNY + ACMTP` 라서 열을 잘못 집었으면 기계가 안다 —
 *   덤프가 만기 열 전부에서 최대 오차를 재서 넘기고 패널 머리가 그 수를 찍는다. 0 이 아니면
 *   그림이 아니라 **열 고르기**가 틀린 것이다.
 * ⚠ **색** — 합(`ACMY`)은 수익률이라 내리면 좋다(`GOOD.rate`). **성분(위험중립·기간프리미엄)은
 *   좋/나쁨이 없다**(`GOOD.unknown`) — 기간프리미엄이 오르는 게 좋은지는 포지션이 말한다.
 *   고르는 자리는 `lib/macro.ts::acmGood` 한 곳이다.
 * ⚠ 단위가 둘이라(수준 % · 변화 bp) 그림은 **수준만** 그린다. 한 축에 올리면 bp 의 폭이
 *   축을 지배해 커브가 평평한 직선이 된다(`curveSeries` 가 단위가 섞이면 던진다).
 *
 * ══ 왜 덤프를 «받나» — 조각인데 제가 안 읽는다 ═══════════════════════════════
 * `macro_core.json` 은 **715KB** 라 조각이 한 번 더 읽으면 파싱이 두 배가 된다
 * (`tools/check_routes.py` 의 느림 문턱이 2초다). 페이지가 이미 읽으므로 **프롭으로
 * 받는다.** 한쪽이 없을 때 이 칸만 안 서는 성질은 그대로다 — 페이지가 `{d && …}` 로 건다.
 */

export function AcmPanels({
  t,
  status,
  source,
}: {
  t: MacroCore['transmission']
  status: ScreenStatus
  /** 패널 머리 오른쪽 한 줄 — 페이지가 신선도 배지까지 지어 넘긴다. */
  source: string
}) {
  /* 추이 칸이 읽을 세 계열. 표의 `id` 와 **같은 열쇠**로 둔다 — 줄과 추이가 어긋나면
     「스티프닝」이 「플래트닝」으로 읽힌다. 원화 10Y 는 이 입방체에 없어 열쇠가 없다. */
  const hist: Record<string, { t: string; v: number | null }[]> = {
    us10: t.series.map((p) => ({ t: p.t, v: p.y })),
    us10rny: t.series.map((p) => ({ t: p.t, v: p.rny })),
    us10tp: t.series.map((p) => ({ t: p.t, v: p.tp })),
  }

  return (
    <>
      {/* ★ **전폭이다.** 표가 성분 여섯 줄 × 만기 열이라 1/3 칸에서는 가로 스크롤 뒤로
          열이 숨는다(규약 「표가 넓으면 전폭」). 2026-11-04 에 `span={2}` 로 줄여 봤다가
          되돌린 기록이 있다 — 그때 까닭은 줄 짜임이었고, 지금 까닭은 **줄 둘짜리 화면의
          첫 줄**이라는 것이다(아래 줄이 `1 + 2` 로 꽉 찬다). */}
      <Panel
        title={`미 국채 ACM 분해 — 만기 프로파일 · ${t.asof}`}
        source={`${source} · ACMY = ACMRNY + ACMTP · 항등식 오차 ${t.identityWorstBp ?? MISSING}bp`}
        status={status}
      >
        {/* 수준(%)만 그린다 — 변화(bp)는 아래 표의 `(bp)` 줄이다. */}
        <CurveChart tenors={t.tenors} series={curveSeries(t.levels)} height={160} />
        <table className="sr-table mt-2">
          <thead>
            <tr>
              <th>성분</th>
              {t.tenors.map((x) => (
                <th key={x} className="sr-num">
                  {x}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.levels.map((l) => (
              <tr key={`lv-${l.id}`}>
                <td>{`${l.label} 수준 (%)`}</td>
                {l.points.map((p, i) => (
                  <td key={`${l.id}-lv-${t.tenors[i]}`} className="sr-num">
                    {level(p, 3)}
                  </td>
                ))}
              </tr>
            ))}
            {t.deltas.map((l) => (
              <tr key={`dl-${l.id}`}>
                <td>{`${l.label} (bp)`}</td>
                {l.points.map((p, i) => (
                  <td key={`${l.id}-dl-${t.tenors[i]}`} className="sr-num">
                    <DeltaCell delta={p} good={acmGood(l.id)} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>

      <Panel
        span={1}
        title={`미 10년 분해 대 원화 10년 · ${t.pair?.asof ?? ''}`}
        /* ⚠ 한 칸짜리 패널(448px)의 출처 줄은 **짧게**. 앞서 「… · 미·한 달력 · 추이
           250영업일」로 적었더니 머리 밖으로 넘쳐 글자가 잘렸다(실측 2026-11-04 ·
           `components/Panel.tsx` 머리에 같은 경고가 있다). 「미·한 달력」이 뜻하던 것 —
           두 나라의 휴장일이 달라 겹치는 날만 센다 — 은 `겹친 날` 이라는 낱말이 이미 말한다. */
        source={t.pair ? `겹친 날 ${t.pair.overlapDays} · 추이 250일` : '겹친 날 0'}
        status={status}
      >
        {t.pair ? (
          <table className="sr-table">
            <thead>
              <tr>
                <th>계열</th>
                <th className="sr-num">수준 (%)</th>
                <th className="sr-num">전일 (bp)</th>
                <th>추이</th>
              </tr>
            </thead>
            <tbody>
              {t.pair.rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.label}</td>
                  <td className="sr-num">{level(r.now, 3)}</td>
                  <td className="sr-num">
                    <DeltaCell
                      delta={r.d1}
                      good={r.id === 'us10tp' || r.id === 'us10rny' ? GOOD.unknown : GOOD.rate}
                    />
                  </td>
                  <td>
                    {/* 열쇠가 없는 줄(원화 10Y)은 `Spark` 가 `-` 를 찍는다 — 0 이 아니다. */}
                    <Spark points={hist[r.id] ?? []} label={`${r.label} 250 영업일 추이`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <EmptyState
            kind="no-data"
            what="미 ACM 과 원화 금리가 겹치는 날"
            source="nyfed_acm.parquet × ecos.parquet 817Y002"
          />
        )}
      </Panel>
    </>
  )
}
