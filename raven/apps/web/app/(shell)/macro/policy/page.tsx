import { Flag } from '@/components/Flag'
import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { PctBar } from '@/components/PctBar'
import { SeriesPane, type SeriesRow } from '@/components/charts/SeriesPane'
import { level, MISSING } from '@/lib/format'
import {
  GOOD,
  MACRO_BBG_SOURCE,
  badge,
  pickSources,
  readMacroBbg,
  stalest,
  statusOf,
} from '../_data'
import { Spark } from '../_Spark'

/* 매크로 › 정책 — **「정책금리와 기대인플레가 어디 있나」** 한 질문.
 *
 * ── 어디서 왔나 (2026-11-09) ──────────────────────────────────────────────────
 * `macro/global` 의 패널 둘이다 — 「정책금리 이력과 수준」과 「미 기대인플레(BEI) 이력과
 * 수준」. [OWNER 2026-11-09] 「창에서 스크롤하는거 싫은데 … 상단탭에 양을 늘리면
 * 그만임」으로 여덟 패널짜리 `macro/global`(본문 2,199px 넘침)을 네 화면으로 갈랐다.
 *
 * 둘이 한 질문인 까닭: **명목금리의 두 다리**다. 정책금리는 중앙은행이 못박은 실질 쪽
 * 바닥이고 BEI 는 시장이 박은 물가 쪽이다. 둘을 떼 놓으면 「명목이 왜 여기 있나」가
 * 두 화면으로 갈린다. 정책 **결정문·톤**은 `macro/mpc` 가, **앞으로의 기대 경로**는
 * `macro/moves` 의 OIS 기간구조가 답한다 — 묻는 것이 달라서 안 합쳤다.
 *
 * ── 이력과 수준을 **한 패널로** (2026-11-04 결정을 그대로 물려받는다) ───────────
 * 앞 판은 「정책금리 이력」(그림)과 「정책금리 — 수준과 마지막 변경」(표)이 **따로** 섰고
 * BEI 도 같은 모양으로 갈려 있었다 — 패널 넷이 실은 **두 자료**다. 머리 둘 + 여백 둘 +
 * 틈 둘이 줄어든다.
 * ⚠ 「단위가 셋이라 패널을 나눈다」는 앞 판의 까닭은 **여전히 맞다** — 나누는 자리가
 *   「이력 대 수준」이 아니라 **「% 대 bp」**였다. 이 화면의 두 패널은 둘 다 % 다.
 * ⚠ **계단선은 사실의 모양이다** — 정책금리는 바뀐 날에만 점이 있다. 점 간격이 주간~118일
 *   (금통위)이라 직선으로 이으면 「두 달에 걸쳐 서서히 올랐다」로 읽힌다.
 *
 * ── 색 ───────────────────────────────────────────────────────────────────────────
 * 정책금리는 금리라 `GOOD.rate`(내리면 채권 강세). **BEI 는 `GOOD.unknown`** — 기대인플레가
 * 오르는 게 우리에게 좋은지는 포지션이 말하고 우리는 포지션을 모른다(`lib/macro.ts` 머리 ★★).
 */

export const dynamic = 'force-dynamic'

export default async function MacroPolicyPage() {
  const b = readMacroBbg()

  if (!b) {
    return (
      <PanelGrid rows={1}>
        <Panel title="정책금리 · 기대인플레" status="empty">
          <EmptyState
            kind="source-down"
            what="정책금리 이력과 수준 · 미 기대인플레 BEI"
            source={MACRO_BBG_SOURCE}
            detail="python scripts/dump_macro_bbg.py --write · 원격 MariaDB · BW_MYSQL_*"
          />
        </Panel>
      </PanelGrid>
    )
  }

  const polSrc = pickSources(b.sources, ['bbg_policy'])
  const beiSrc = pickSources(b.sources, ['bbg_bei'])

  const policyHist: SeriesRow[] = b.policy.rows.map((r) => ({
    id: r.id,
    label: r.label,
    unit: r.unit,
    digits: 3,
    series: r.series,
    /* 정책금리는 **바뀐 날에만** 점이 있다 — 계단이 그 사실의 모양이다. */
    step: true,
  }))
  const beiHist: SeriesRow[] = b.bei.rows.map((r) => ({
    id: r.id,
    label: r.label,
    unit: r.unit,
    digits: 3,
    series: r.series,
  }))

  return (
    <PanelGrid rows={2}>
      <Panel
        title="정책금리 — 이력과 수준 (%)"
        source={badge(stalest(polSrc), '계단선 · 점 간격 주간~118일 · 마지막 변경 폭 bp')}
        status={statusOf(stalest(polSrc)?.level)}
      >
        <SeriesPane
          rows={policyHist}
          initial={['FDTR Index', 'KORP7DR Index']}
          height={160}
          attribution={false}
        />
        <table className="sr-table mt-2">
          <thead>
            <tr>
              <th>지역</th>
              <th className="sr-num">수준 (%)</th>
              <th>마지막 변경</th>
              <th className="sr-num">폭 (bp)</th>
              <th>2019년 이후</th>
            </tr>
          </thead>
          <tbody>
            {b.policy.rows.map((r) => (
              <tr key={r.id}>
                <td>
                  {/* 국기는 **덤프의 `cc`** 에서 온다 — 줄 id 가 블룸버그 티커라
                      (`EUORDEPO Index`) 화면이 나라를 유추하면 「지어내면 틀린다」에
                      걸린다. 덤프 원장이 글자로 들고 있는 것을 그대로 쓴다.
                      ⚠ 호주 줄은 **없다** — 창고에 RBA 정책금리 계열이 아예 없고,
                        호주 정책금리는 BIS 로 들어와 `macro/dash` 의 ECON 표에 선다. */}
                  <span className="flex items-center gap-1">
                    <Flag cc={r.cc} />
                    {r.label}
                  </span>
                </td>
                <td className="sr-num">{level(r.now, 3)}</td>
                <td className="sr-tnum">{r.changedAt ?? '표본 안에서 안 바뀜'}</td>
                <td className="sr-num">
                  <DeltaCell delta={r.lastMove} good={GOOD.rate} digits={0} />
                </td>
                <td>
                  <Spark points={r.series} label={`${r.label} 추이`} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
          기준일 {b.policy.rows[0]?.asof ?? MISSING}.
          {b.policy.rows.some((r) => r.note)
            ? ' ' +
              b.policy.rows
                .filter((r) => r.note)
                .map((r) => `${r.label}: ${r.note}`)
                .join(' · ')
            : ''}
        </p>
      </Panel>

      <Panel
        title="미 기대인플레이션 — 이력과 수준 (BEI, %)"
        source={badge(stalest(beiSrc), '명목에서 물가연동을 뺀 것 · 250영업일 · 일별')}
        status={statusOf(stalest(beiSrc)?.level)}
      >
        <SeriesPane
          rows={beiHist}
          initial={['USGGBE10 Index', 'USGGBE02 Index']}
          height={160}
          attribution={false}
        />
        <table className="sr-table mt-2">
          <thead>
            <tr>
              <th>테너</th>
              <th>기준일</th>
              <th className="sr-num">수준 (%)</th>
              <th className="sr-num">전일 (bp)</th>
              <th className="sr-num">1개월 (bp)</th>
              <th className="sr-num">1년 레인지 자리</th>
              <th>추이</th>
            </tr>
          </thead>
          <tbody>
            {b.bei.rows.map((r) => (
              <tr key={r.id}>
                <td>{r.label}</td>
                <td className="sr-tnum">{r.asof ?? MISSING}</td>
                <td className="sr-num">{level(r.now, 3)}</td>
                {/* 기대인플레가 오르는 게 좋은지는 포지션이 말한다 — 색 없음 */}
                <td className="sr-num">
                  <DeltaCell delta={r.d1} good={GOOD.unknown} />
                </td>
                <td className="sr-num">
                  <DeltaCell delta={r.d1m} good={GOOD.unknown} />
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
    </PanelGrid>
  )
}
