import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { v2 } from '../_data'
import { CURVE_DUMP, type DtsResponse, readCreditCurve } from '../_data'
import { SECTOR_CODES, missingSectors, sectorLabel } from '../_data'
import { type CreditSector, CreditTab } from './CreditTab'

/* 커브 › 크레딧 — 상단 「크레딧」 셋을 합친 자리.
 *
 * 자료 둘:
 *   · `credit_curve.json` — 섹터 **코드**별 테너 열셋. 수준 · 국고 대비 · d1/d5/d21 · 1년 자리.
 *   · 레거시 `/api/lab/creditdts` — 벌어짐(`z`)과 평소(`meanBp`).
 *
 * ⚠ 둘의 기준일이 **다르다**(덤프가 하루 늦다 — 구조적). 그래서 **DTS 의 `nowBp` 는 안 쓴다** —
 *   쓰면 같은 스프레드가 한 화면에 36.7 과 36.1 로 두 번 선다(명세가 집어낸 바로 그 결함).
 *   비율과 평소만 가져오고 **열 머리에 그 날짜를 적는다.**
 *
 * ⚠ DTS 는 지운 등급 넷(CB2~CB5)을 아직 보낸다. **코드로 거르므로** 화면에 안 선다 —
 *   이름으로 걸렀으면 또 샜다.
 */

export const dynamic = 'force-dynamic'

const LIST_TENORS = ['1Y', '3Y', '5Y', '10Y'] as const
/** 등급·섹터 간 쌍 — 명세의 기본 목록(config list). 코드 × 코드 × 보이는 이름. */
const PAIRS: readonly [string, string, string][] = [
  ['CARD', 'BD', '카드AA+ − 은행채'],
  ['OFB', 'CARD', '캐피탈AA- − 카드AA+'],
  ['CB1', 'SPB', '회사채AAA − 공사채'],
]
const SECTION_TENORS = [
  '3M',
  '6M',
  '9M',
  '1Y',
  '1.5Y',
  '2Y',
  '2.5Y',
  '3Y',
  '5Y',
  '7Y',
  '10Y',
] as const

export default async function CreditPage() {
  const d = readCreditCurve()
  if (!d) {
    return (
      <Panel title="커브 › 크레딧" status="empty">
        <EmptyState kind="source-down" what="섹터 커브" source={CURVE_DUMP} />
      </Panel>
    )
  }

  let dts: DtsResponse | null = null
  try {
    dts = await v2<DtsResponse>('lab/creditdts')
  } catch {
    /* 까닭을 지어내지 않는다 — 벌어짐 열이 `-` 로 서고 그 사실이 「i」에 적힌다. */
  }
  const dtsOf = (code: string, tenor: string) =>
    dts?.items.find((i) => i.sector === code && i.tenor === tenor) ?? null

  const byCode = new Map(d.types.map((t) => [t.code, t]))
  const missing = missingSectors(d.types)

  const sectors: CreditSector[] = SECTOR_CODES.map((code) => {
    const t = byCode.get(code)
    const pt = (tn: string) => t?.pts.find((p) => p.tenor === tn) ?? null
    return {
      code,
      label: sectorLabel(code),
      rows: LIST_TENORS.map((tn) => {
        const p = pt(tn)
        const z = dtsOf(code, tn)
        return {
          tenor: tn,
          spread: p?.vsBaseBp ?? null,
          chgs: {
            d1: p?.vsBaseD1Bp ?? null,
            d5: p?.vsBaseD5Bp ?? null,
            d21: p?.vsBaseD21Bp ?? null,
            mtd: p?.vsBaseMTDBp ?? null,
          },
          widen: z?.z ?? null,
          mean: z?.meanBp ?? null,
          yield: p?.level ?? null,
          /*  명세: 「"1Y" and "3Y" are **spread** percentiles; "금리 3Y" is the 3Y percentile
              of the **all-in yield**」. 2026-11-12 까지 이 칸이 **수준**의 자리를 「1년 자리」로
              세우고 있었다 — 스프레드와 수준은 다른 수다. 이제 셋을 가른다. */
          pct: p?.spreadRange1y?.pct ?? null,
          pct3y: p?.spreadRange3y?.pct ?? null,
          yield3y: p?.range3y?.pct ?? null,
        }
      }),
      section: SECTION_TENORS.map((tn) => pt(tn)?.vsBaseBp ?? null),
      levels: SECTION_TENORS.map((tn) => pt(tn)?.level ?? null),
    }
  })

  /* ── 등급·섹터 간 — [OWNER 커브 명세] 「Add a group at the bottom, 등급·섹터 간, with these
     rows by default (config list): 카드AA+ − 은행채, 캐피탈AA- − 카드AA+, 회사채AAA − 공사채.
     Same columns; 금리 3Y shows "-"」.
     ★ 코드로 잇는다(CARD·BD·OFB·CB1·SPB) — 이름으로 이으면 라벨이 바뀌는 날 샌다.
     ★ 스프레드와 변화는 **두 섹터 칸의 차**다 — 국고 대비끼리 빼면 국고가 상쇄돼 섹터 간
       스프레드가 된다. 벌어짐·평소·수준·백분위는 쌍에 대해 **원천이 없다** ⇒ `-`
       (DTS 는 섹터 단위이고 덤프의 레인지는 섹터 수준 위에서만 선다). 지어내지 않는다. */
  const pairs: CreditSector[] = PAIRS.flatMap(([a, b, label]) => {
    const ta = byCode.get(a)
    const tb = byCode.get(b)
    if (!ta || !tb) return []
    const pt = (t: typeof ta, tn: string) => t.pts.find((p) => p.tenor === tn) ?? null
    const diff = (x: number | null | undefined, y: number | null | undefined) =>
      x == null || y == null ? null : Math.round((x - y) * 10) / 10
    return [
      {
        code: `${a}-${b}`,
        label,
        rows: LIST_TENORS.map((tn) => {
          const pa = pt(ta, tn)
          const pb = pt(tb, tn)
          return {
            tenor: tn,
            spread: diff(pa?.vsBaseBp, pb?.vsBaseBp),
            chgs: {
              d1: diff(pa?.vsBaseD1Bp, pb?.vsBaseD1Bp),
              d5: diff(pa?.vsBaseD5Bp, pb?.vsBaseD5Bp),
              d21: diff(pa?.vsBaseD21Bp, pb?.vsBaseD21Bp),
              mtd: diff(pa?.vsBaseMTDBp, pb?.vsBaseMTDBp),
            },
            widen: null,
            mean: null,
            yield: null,
            pct: null,
            pct3y: null,
            yield3y: null,
          }
        }),
        //   단면 그림에는 안 선다 — 쌍은 선이 아니라 **두 선의 거리**다.
        section: SECTION_TENORS.map(() => null),
        levels: SECTION_TENORS.map(() => null),
      },
    ]
  })

  /* 단면에서 빠지는 섹터 — 테너를 다 못 채운 것(명세: 통안). **적어야** 뺀 것이 보인다. */
  const thin = sectors
    .filter((s) => s.section.filter((v) => v != null).length < SECTION_TENORS.length)
    .map((s) => `${s.label} ${s.section.filter((v) => v != null).length}/${SECTION_TENORS.length}`)

  /* MTD 는 **전월 마지막 영업일** 대비다 — 덤프가 그 날짜를 적어 준다(없으면 못 센 것). */
  const mtdFrom = d.lags?.find((l) => l.id === 'mtd')?.from ?? null

  const c = d.counts
  const info = [
    `원천 ${c.bondTypes} / ${c.bondTypesInSource} 종 (뺀 것 ${c.droppedTypes.join(' · ')})`,
    `못 잰 칸 ${c.zeroCells.toLocaleString('ko-KR')} / ${c.totalCells.toLocaleString('ko-KR')} (${(
      (c.zeroCells / c.totalCells) *
      100
    ).toFixed(1)}% · 「원천 0.000 = 못 잼」)`,
    dts
      ? `벌어짐 — 창 ${dts.window}일 · 바닥 ${dts.floorBp}bp · 기준 ${dts.asof} · ${dts.basis}`
      : '벌어짐 — 레거시 DTS 에 닿지 못했다',
    mtdFrom ? `MTD — 전월 마지막 영업일 ${mtdFrom} 대비` : 'MTD — 전월 영업일이 표에 없어 못 센다',
    `덤프 ${d.generated}`,
    missing.length ? `못 받은 코드 ${missing.join(' · ')}` : '못 받은 코드 없음',
  ].join(' · ')

  return (
    <div className="cv-root">
      <CreditTab
        sectors={sectors}
        pairs={pairs}
        sectionTenors={[...SECTION_TENORS]}
        asof={d.asof}
        dtsAsof={dts?.asof ?? null}
        info={info}
        mtdFrom={mtdFrom}
        sectionNote={
          thin.length
            ? `단면에서 뺀 것 ${thin.length}: ${thin.join(' · ')} — 테너를 다 못 채운 섹터는 선을 안 긋는다`
            : '섹터 일곱 모두 테너 열하나를 채운다'
        }
      />
    </div>
  )
}
