import { SeriesPane, type SeriesRow } from '@/components/charts/SeriesPane'
import { ChartAttribution } from '@/components/charts/TimeSeries'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { signed, level } from '@/lib/format'
/* ⚠ 셈(`@/lib/macro`)을 **직접 부르지 않는다** — `guards/calc-import.test.ts` ②가 「새
   파일의 허용량은 0」이고 그 원장은 줄기만 한다. 통로는 `lib/data.ts` 다.
   ⚠ 거기서 `GOOD`·`stalest`·`statusOf`·`badge` 는 `lib/macro` 와 `lib/scan` 에 **둘 다**
     있어 골라서 재수출돼 있다 — 와일드카드로 열면 어느 쪽 것인지 안 보인다. */
import { MACRO_FX_SOURCE, readMacroFx } from '@/lib/data'
import { Spark } from '../_Spark'

/* FX · 원자재 › 베이시스 이력 — **「베이시스가 어떻게 움직였나」 한 질문.**
 *
 * ── 왜 `fx/basis` 에서 갈라 나왔나 (2026-11-09) ──────────────────────────────────
 * [OWNER 2026-11-09] 「창에서 스크롤하는거 싫은데 … 상단탭이나 좌측탭에 **양을 늘리면
 * 그만임**」. `fx/basis` 가 1440×900 에서 **276px 넘쳤다.**
 * 가른 축은 질문이다 — 저쪽은 「**지금** 커브가 어디 있나」(CRS·IRS 커브 · 테너별 단면),
 * 이쪽은 「**어떻게 움직였나**」(250영업일 이력). 단면과 이력은 다른 물음이다.
 * ★ **지운 패널 0** — 이력 패널이 자리만 옮겼다.
 *
 * ── 덤프가 싣는 이력은 베이시스뿐이다 ──────────────────────────────────────────
 * `basisSeries` 에 테너 둘, 각 250영업일. **CRS·IRS 수준의 이력은 덤프에 없다**(테너별
 * 단면만 있다). 있는 것만 그리고 없는 것은 아래에 적는다 — 「0」과 「아직 못 잰다」를
 * 섞지 않는다.
 *
 * ── 이 화면은 낡았다. 그리고 그게 그림에 보인다 ────────────────────────────────
 * 원천이 `store_clean` 밖(`03_data/krw-crs/out/`)이고 **수동 투입**이다. 시계열이라
 * 선이 오른쪽 끝에서 멈추는 자리가 곧 기준일이다 — 낡음이 **그림의 모양**으로 드러난다.
 * ⚠ 기간 탭은 **마지막 점에서 거꾸로** 센다(오늘 기준이 아니다). 두 달 낡은 자료에
 *   「1개월」을 오늘 기준으로 재면 빈 창이 나오고, 빈 창은 「자료 없음」으로 읽힌다.
 *
 * ── 색 ────────────────────────────────────────────────────────────────────────
 * **베이시스는 스프레드라 좋/나쁨이 없다.** 벌어지는 게 좋은지는 어느 다리를 들고
 * 있는지에 달렸고 우리는 그걸 모른다 ⇒ 선은 계열색이고 방향색을 쓰지 않는다.
 */

export const dynamic = 'force-dynamic'

export default function FxBasisHistPage() {
  const d = readMacroFx()
  const b = d?.basis

  if (!b) {
    return (
      <Panel title="FX · 원자재 › 베이시스 이력" status="empty">
        <EmptyState
          kind="source-down"
          what="CRS − IRS 베이시스 250영업일 이력"
          source={MACRO_FX_SOURCE}
        />
      </Panel>
    )
  }

  const basisHist: SeriesRow[] = Object.entries(b.basisSeries).map(([tenor, pts]) => ({
    id: tenor,
    label: `베이시스 ${tenor}`,
    unit: 'bp',
    digits: 2,
    series: pts,
  }))

  return (
    <PanelGrid rows={2}>
      {/* ★ 250영업일짜리 계열을 **120px 스파크라인**으로만 보여 주던 자리다. 이제 그림이
          본체이고 기간 탭이 붙는다 — 표는 그 아래에 수로 남는다(그림이 `role="img"` 로
          설 수 있는 근거이고, 같은 수가 글자로도 있어야 한다). */}
      <Panel
        span="full"
        title="베이시스 이력 (bp)"
        source={`${b.asof} 까지 · 250영업일 · 기준일 ${b.ageDays}일 전`}
        status="partial"
      >
        <SeriesPane
          rows={basisHist}
          height={240}
          emptyNote="덤프에 `basisSeries` 없음 — 이력 미수집."
        />
        <table className="sr-table mt-2">
          <thead>
            <tr>
              <th>테너</th>
              <th className="sr-num">최근 (bp)</th>
              <th className="sr-num">관측</th>
              <th>추이</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(b.basisSeries).map(([tenor, pts]) => (
              <tr key={tenor}>
                <td className="sr-tnum">{tenor}</td>
                <td className="sr-num">{level(pts[pts.length - 1]?.v ?? null, 2)}</td>
                <td className="sr-num">{signed(pts.length)}</td>
                <td>
                  <Spark points={pts} label={`${tenor} 베이시스 250일 추이`} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
          {/* ⚠ 화면 글자에 마크다운 별표를 쓰지 않는다(`guards/no-ellipsis`) — 주석에는
              써도 되고 **여기서는 그대로 찍힌다**. 가드가 잡아 줬다. */}
          기간 탭은 마지막 점({b.asof})에서 거꾸로 셈 (오늘 기준 아님) · 베이시스는 스프레드라
          선에 방향색 없음 · CRS·IRS 수준의 이력은 덤프에 없다 (테너별 단면만)
        </p>
      </Panel>

      {/* ★ `fx/basis` 에서 옮겨 왔다 — 2026-11-09. 쪼갠 뒤에도 저쪽이 1440 에서 147px
          넘쳤고, 이 패널이 적는 사실은 **기준일이 낡았다**는 것이다. 이 화면은 그것을
          **그림으로** 보여 준다(선이 오른쪽 끝에서 멈추는 자리) ⇒ 같은 질문의 칸이다.
          ⛔ 지우지 않았다 — 꼬리 사실(CRS 있고 IRS 없는 날)은 다른 데 없다. */}
      <Panel title="이 수가 낡았다" status="partial">
        <EmptyState
          kind="stale"
          what={`기준일 ${b.asof} — ${b.ageDays}일 전`}
          source="krw-crs 레인 · 수동 투입"
          detail="원천이 store_clean 밖 · 수동 투입이라 자동 갱신 없음"
        />
        {b.crsOnlyTail.length > 0 && (
          <p className="text-label text-[var(--color-fg-secondary)]">
            CRS 있고 IRS 없는 꼬리 {b.crsOnlyTail.length}일 —{' '}
            <span className="sr-mono">{b.crsOnlyTail.join(' · ')}</span> · 그날 베이시스는 0 이
            아니라 못 잰 것이라 기준일을 하루 앞으로
          </p>
        )}
        {/* ★ 「무엇의 이력이 없나」를 이름으로. 덤프가 베이시스만 싣는다는 사실이다. */}
        <EmptyState
          kind="not-built"
          what="CRS·IRS «수준»의 이력"
          source="krw-crs 레인 · 수동 투입"
          detail={
            /* ⚠ `.join(' · ')` 는 **구분자**다 — 못 잰 칸 글자(MISSING)가 아니다. 2026-11-03
               레인 4 가 가드를 초록으로 만들려고 통째 치환하다 이 한 곳에서 뜻을 바꿨고,
               다시 구분자로 되돌렸다. 가드 머리가 바로 이 둘을 가르라고 적어 둔 자리다. */
            `덤프 이력은 베이시스뿐 — basisSeries 에 ${Object.keys(b.basisSeries).join(' · ')} ` +
            `두 테너 · 각 250영업일. CRS·IRS 수준은 테너 ${b.tenors.length}개의 한 날 단면만 ` +
            `있어 선으로 못 그림. 원천에는 ${b.from} 부터 ${b.days}일 — 수집이 아니라 덤프의 일.`
          }
        />
        <ChartAttribution />
      </Panel>
    </PanelGrid>
  )
}
