
import {Absent} from '@/src/ui/shell/Absent'
import {Panel} from '@/src/ui/shell/Panel'
import {bandStatLabel, bandStatLabelPerRow} from '@/lib/scan'
import {
  type MrHistPoint,
  asofText,
  mrBoard,
  mrHistories,
  mrZStats,
  readMrPlan,
} from '@/app/(shell)/scan/_data'
import {BETA_MIN_DAYS, type BoardRow, levelBeta, unitScale} from './_rows'
import type {MrChartPoint} from './_Z'
import {MrScreen} from './_Screen'
import {ModeTabs} from './_Mode'

/* 탐색 › MR — **한 화면**. 왼쪽 보드(25줄) · 오른쪽 위 고른 계열의 그림 · 오른쪽 아래 티켓.
 *
 * ── 서버가 하는 일은 **한 번**이다 ─────────────────────────────────────────
 *   `mrBoard()`      고정 20일 판의 z·%B·상태·수준 (:8200 라이브 · 표본 σ 로 옮긴 뒤)
 *   `readMrPlan()`   계열별 격자가 고른 조건과 진입·청산·손절·캐리·롤 (덤프 61KB)
 *   `mrHistories()`  25벌의 값+밴드 이력 → 어제 z · 1년 최소·최대 · 반감기
 * 그다음 **고르기는 클라이언트**가 한다(`_Screen.tsx`) — 줄을 누를 때마다 이 셋을 다시
 * 긷던 앞 판은 클릭 한 번에 중앙 1,143ms 였다(실측 2026-11-24).
 *
 * ⚠ **기준일이 셋이다**(BSS·선물·IRS) — 하나로 묶지 않는다.
 * ⚠ 판 고르개(`?m=plan`)는 **주소 그대로**다 — 그건 보드의 수 자체를 바꾸므로 서버가
 *   다시 그리는 것이 맞다. 고른 줄과는 다른 종류의 상태다.
 */
/** 레벨 베타의 **자** — 보드의 국채선물 10년 내재금리 줄. `_rows.ts::levelBeta` 머리 참조. */
const LEVEL_ID = 'FUT-KTB10'

export async function MrPanels({selected, mode}: {selected: string | null; mode: 'fixed' | 'plan'}) {
  const mr = await mrBoard()
  if (!mr.ok) {
    return (
      <Panel title="SCAN › MR" status="empty">
        {/*  개발용 글자를 뺐다 [OWNER 2026-12-01 15:30] — `scan/rv` 와 같은 꼴이었다. */}
        <Absent
          kind={mr.down ? 'source-down' : 'no-data'}
          what="BSS · 퓨처스왑 · IRS 커브 · 플라이 볼린저"
        />
      </Panel>
    )
  }

  const {rows, params} = mr.data
  const plan = readMrPlan()
  const planBy = new Map((plan?.rows ?? []).map((r) => [r.id, r]))

  /*  ★ 이력 25벌을 **한꺼번에** 긷는다 — 줄마다 기다리면 25번 왕복이다.
      저쪽이 `(window, k)` 조합마다 캐시하므로 스물다섯이 같은 캐시를 때린다. */
  const hist = await mrHistories(
    rows.map((r) => r.id),
    params.window,
    params.k,
  )

  /*  두 판 — 고정 20일(보드 응답)과 계열별 격자(계획 덤프). **섞지 않는다**:
      같은 `IRC-2Y-3Y` 가 고정판에서 z −2.10, 계열별 판에서 −2.98 이다(창이 20 ↔ 120). */
  const perPlan = mode === 'plan'
  /*  ★ **레벨 자** — 보드가 이미 긷는 `FUT-KTB10`(국채선물 10년 내재금리) 한 벌이다.
      없으면 그 열은 통째로 `null` 이다(0 으로 메우지 않는다 · `_rows.ts::levelBeta` 머리). */
  const levelPts = (hist.get(LEVEL_ID)?.points ?? []).map((p) => ({t: p.t, v: p.v}))
  const boardRows: BoardRow[] = rows.map((r) => {
    const p = planBy.get(r.id)
    const h = hist.get(r.id)
    const st = h ? mrZStats(h.points as MrHistPoint[], params.k) : null
    const src = perPlan && p ? p : r
    return {
      id: r.id,
      label: r.label,
      kind: r.kind,
      defn: r.defn,
      unit: r.unit,
      v: src.v,
      d1: src.d1,
      z: src.z,
      //   ⚠ 두 원천의 꼴이 다르다 — 보드는 `{kind,days}` 필수, 계획 덤프는 둘 다 선택이다.
      state: {kind: src.state?.kind ?? '', days: src.state?.days ?? null},
      zy: st?.yesterday ?? null,
      zMin: st?.min ?? null,
      zMax: st?.max ?? null,
      halfLife: st?.halfLife ?? null,
      levelBeta: h
        ? levelBeta(
            h.points.map((p) => ({t: p.t, v: p.v})),
            levelPts,
            unitScale(r.unit),
          )
        : null,
      family: '',
    }
  })

  const first =
    boardRows.find((r) => r.id === selected) ??
    [...boardRows].sort((a, b) => Math.abs(b.z ?? 0) - Math.abs(a.z ?? 0))[0] ??
    null
  const firstId = first?.id ?? ''
  /*  첫 그림의 점은 **이미 손에 있다**(위에서 25벌을 긷는다) — 다시 긷지 않는다. */
  const firstPoints: MrChartPoint[] = (hist.get(firstId)?.points ?? []).map((p) => {
    const sd = p.ma == null || p.up == null ? null : (p.up - p.ma) / params.k
    return {
      t: p.t,
      v: p.v,
      z: sd == null || !(sd > 0) || p.ma == null ? null : (p.v - p.ma) / sd,
    }
  })

  const meta = [
    `${rows.length}행 · 가족 다섯 · |z| 순 · 표본 σ`,
    `기준일 ${asofText(mr.data.asof)}`,
    perPlan
      ? `계열별 격자 · 창·밴드가 줄마다 다르다${plan ? '' : ' · 덤프 없음'}`
      : `고정 ${params.window}일 · 밴드 ${params.k}σ`,
    /*  ★ **z 자리 띠의 범례** [OWNER 2026-11-25 「legend for the white dot」]. 그 띠는
        `aria-hidden` 그림이라(`_Strip.tsx` 머리) 안에 글자를 못 넣는다 ⇒ 머리줄이 읽는다. */
    'z 자리: 찬 점 = 오늘 · 빈 점 = 어제 · 음영 = ±2σ 밴드 · 가는 선 = 1년 최소~최대',
  ]

  /*  ★ 머리줄을 **패널 안으로** 넣는다 [OWNER 2026-11-24 — 창은 1920x911].
       실측: 본문 863px 중 패널이 718px 뿐이고 위 머리줄이 145px 을 먹었다. 보드 25줄이
       834px 이라 그 자리가 있어야 한다. 고르개는 패널 머리의 `actions`, 메타는 출처 줄. */
  return (
    <MrScreen
      rows={boardRows}
      plan={plan?.rows ?? []}
      k={params.k}
      zLabel={perPlan ? bandStatLabelPerRow('z') : bandStatLabel('z', params.window, params.k)}
      initialId={firstId}
      initialPoints={firstPoints}
      boardSource={meta.join(' · ')}
      boardInfo={
        '밴드 밖으로 나간 계열과 그 z, 반감기, 상태. 수준은 계열 단위(bp 또는 %). ' +
        '레벨 베타 = 일별 변화의 회귀 기울기 cov(Δ계열, Δ레벨) ÷ var(Δ레벨)이고, ' +
        `레벨은 보드의 국채선물 10년 내재금리(${LEVEL_ID}) 줄이다. 둘 다 bp 로 맞춘다. ` +
        `창은 이 보드가 읽는 이력 전부(같은 날짜끼리만 짝짓고 짝이 ${BETA_MIN_DAYS}일 미만이면 안 적는다). ` +
        '0.5 이상이면 붉다. 그만큼 이 신호가 금리 수준에 끌려다닌다는 뜻이다.'
      }
      modeTabs={<ModeTabs mode={mode} selected={firstId} />}
    />
  )
}
