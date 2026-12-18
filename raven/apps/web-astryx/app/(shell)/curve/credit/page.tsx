/* ★ **옮긴 화면 (2026-11-16 · `apps/web` → `apps/web-astryx`).** 읽기·셈·프롭은 그대로고
 *   바뀜 것은 셋뿐이다: 틀 클래스 → `VStack` · 옛 Tailwind 패널/빈상태 부품 → Astryx. */
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/Layout'
import { Panel } from '@/src/ui/shell/Panel'
/*  ★★★ **`v2cached` 다 — `v2` 가 아니다** [2026-12-02 레인 SPEED]. `lab/creditdts` 를
 *    요청마다 `:8200` 에서 긷던 동안 이 화면의 TTFB 가 **763 ms** 였고 그 중 **589 ms**
 *    가 그 한 번의 왕복이었다(실측 `_perf/2026-12-02/before.md`). 덤프 시각에 떠 둔
 *    것이 있으면 파일에서 읽고, 없으면 **살아 있는 `:8200`** 으로 떨어진다 ⇒ 아래
 *    `catch` 의 「벌어짐 열이 `-` 로 선다」는 길이 **그대로** 산다.
 *  ★ `asof` 가 `2026-12-01` 인 T-1 종가라 장중에 안 움직인다(`lib/v2cache.ts` 머리말). */
import { v2cached } from '@/lib/v2cache'
import { CURVE_DUMP, type DtsResponse, readCreditCurve } from '@/app/(shell)/curve/_data'
import { SECTOR_CODES, missingSectors, sectorLabel } from '@/app/(shell)/curve/_data'
/*  ⬜ **원천 스프레드 증인** — `curve_src.spreads`(TAB_WIRING CURVE › 스프레드 둘).
    화면의 수를 **안 간다**: `compare.verdict` 가 「안 바꾼다」라 적고 있고 까닭이 셋이다
    (2.5Y 위는 0.0bp 로 같다 · 2Y 아래는 원천이 통안을 뺀다 · 회사채는 원천이 AA 다).
    쓰는 자리는 **줄 말풍선 한 줄**이다(`DATA_MAP` 의 「증인으로만」). */
import { readCurveSrc, spreadWitness } from '../_src'

/*  ★★★ [OWNER 2026-11-17] 「**크레딧에서는 통안을 지우기**, 통안은 **RFR** 이라서
    국고채와 동일함」.
    ⇒ 통안(MSB)은 크레딧 **줄이 아니다**. 무위험 두 줄(국고채·통안채)은 호가 사다리의
      기준으로 남고, 「국고 대비 스프레드」를 묶는 이 화면에서는 뺀다 — RFR 끼리의 차는
      크레딧이 아니라 **같은 물건의 잡음**이다.
    ⚠ 공유 정본(`lib/sectors.ts::SECTOR_CODES`)은 **안 고친다** — 거기엔 호가 책·브리프가
      달려 있고(`lib/eight.ts`·가드) 통안은 그쪽에서 여전히 필요하다. 거르는 자리는
      **이 화면** 하나다. 되돌리려면 이 배열 한 줄이다.
    ⚠ 가드 `guards/curve-section.test.ts:277` 이 이미 MSB 를 예외로 빼 두었다 — 거기 적힌
      「통안은 다르다」가 이 결정의 앞선 흔적이다. */
/*  ★★★ **통안(MSB)은 크레딧 줄이 아니다 - 2026-11-17 결정을 그대로 둔다.**
    2026-12-01 conform 에서 내가 이것을 **한 번 뒤집었다가 되돌렸다.** 기록으로 남긴다:
      · 뒤집은 근거 — 승인 목업(11-24)이 「통안채 vs 국고」를 **일곱 줄의 첫 줄**로 그리고,
        `OWNER_RULES` 7.1(12-01)이 「**7섹터** 토네이도」라 적는다. 둘 다 11-17 보다 늦다.
      · 되돌린 까닭(독립 검토가 짚었다) —
        (1) `OWNER_RULES` 6 의 「크레딧 여덟」은 **2026-11-03** 이라 11-17 보다 **이르다**
            ⇒ 0 (1) 로 11-17 을 못 이긴다. 내가 날짜를 거꾸로 읽었다.
        (2) 0 (2) 의 목업 우선은 「the approved mockup is **the layout** to build」 -
            **배치**의 우선이다. 11-17 은 배치가 아니라 **자료 범위** 결정이고 까닭이
            적혀 있다(「통안은 **RFR** 이라서 국고채와 동일함」). 그 까닭을 뒤집은 글이 없다.
        (3) 7.1 은 제 머리말이 「mock-2 목록에 한 줄씩 답한 것」이라 적는다 ⇒ 「7섹터」는
            **목업의 줄을 센 묘사**로 읽히지, 11-17 을 다시 연 판정으로 읽기 어렵다.
      · 실측이 11-17 의 까닭을 받친다: MSB 의 `vsBaseBp` 가 3M~3Y 에서
        `+6.5 -5.7 -9.7 -4.3 -4.6 +2.5 +6.5 +7.1` 로 **0 을 네 번 지나고** 늘 ±10bp 안인데,
        진짜 크레딧 줄은 +20~+66bp 다. 토네이도에 넣었더니 **가장 긴 막대이자 유일한 빨강**
        이 되어 잡음이 자의 눈금을 정했다(실측 스샷).
    ⇒ **여섯 줄로 세우고 오너에게 묻는다**(`docs/SHARED_QUEUE.md`). 되돌리려면 이 집합을
      비우는 한 줄이다. 「되돌릴 수 있게 적어 두는 것」이 0 이 시키는 것이다. */
const NOT_CREDIT = new Set(['MSB'])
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

/*  [OWNER 2026-11-16] 「크레딧에서 **최대 테너는 3년**」 — 5Y·10Y 를 안 내건다.
    덤프에는 그대로 있다. 이 줄이 「무엇을 보이나」의 유일한 자리다. */
/*  ★★★ **줄이 테너 둘 → 여덟이다** [OWNER 2026-12-01 15:15] 「Items 「\<sector\> \<tenor\>」
    for **3M 6M 9M 1Y 1.5Y 2Y 2.5Y 3Y**」 ⇒ 목록 테너 = 단면 테너 **같은 여덟**.
    ⚠ 둘이 갈라져 있던 앞 판에서는 말풍선(테너 여덟)이 긴 꼴 줄(테너 둘)을 못 찾아
      `1.5Y` 같은 칸의 벌어짐·평소가 조용히 빠졌다 — 한 배열로 묶어 그 자리를 없앴다. */
const LIST_TENORS = ['3M', '6M', '9M', '1Y', '1.5Y', '2Y', '2.5Y', '3Y'] as const
/** 처음 켜지는 줄 — [OWNER 2026-12-01 15:15] 「은행채 3Y and 캐피탈AA- 3Y」. **코드**로 짓는다. */
const DEFAULT_CHECKED = ['cr-BD-3Y', 'cr-OFB-3Y'] as const
/** 처음 펴지는 묶음 둘 — 「은행채 and 캐피탈AA- expanded, the rest collapsed」. */
const EXPANDED = new Set(['BD', 'OFB'])
/*  ⛔ **이 탭의 줄은 «국고 대비» 하나뿐이다** [OWNER 2026-12-02 · 레인 A].
    「등급·섹터 간」 묶음(카드AA+ − 은행채 · 캐피탈AA- − 카드AA+ · 회사채AAA − 공사채)을
    **자료를 짓는 자리에서** 걷었다 — 화면에서 숨기면 다음 사람이 도로 꺼낸다.
    ⇒ 모든 줄의 둘째 다리는 **같은 테너의 국고채**다(`credit_curve.base === 'KTB'`,
      `vsBaseBp = (섹터 수준 − 국고 수준) × 100`).
    지키는 자: `apps/web/guards/curve-credit-ktb.test.ts`. 되살리려면 오너 결정이다. */
/*  단면 그림도 **3년까지**다 [OWNER 2026-11-16]. 긴 쪽을 자르면 3년 안쪽이 넓어져
    섹터 사이 간격이 실제로 보인다 — 10Y 가 있을 때는 그 한 점이 축을 다 먹었다. */
const SECTION_TENORS = ['3M', '6M', '9M', '1Y', '1.5Y', '2Y', '2.5Y', '3Y'] as const

export default async function CreditPage() {
  const d = readCreditCurve()
  if (!d) {
    return (
      <Panel title="Credit" status="empty">
        <Text type="supporting" color="secondary">{`${'섹터 커브'} · ${CURVE_DUMP}`}</Text>
      </Panel>
    )
  }

  let dts: DtsResponse | null = null
  try {
    dts = await v2cached<DtsResponse>('lab/creditdts')
  } catch {
    /* 까닭을 지어내지 않는다 — 벌어짐 열이 `-` 로 서고 그 사실이 「i」에 적힌다. */
  }
  const dtsOf = (code: string, tenor: string) =>
    dts?.items.find((i) => i.sector === code && i.tenor === tenor) ?? null

  const src = readCurveSrc()
  /*  증인 문장을 **서버가 미리 짓는다** — 함수를 클라이언트 부품에 넘길 수 없다
      (실측 2026-11-30: 넘겼더니 이 화면이 500 이었다). 열쇠는 `코드|테너`. */
  const witness: Record<string, string> = {}
  if (src) {
    for (const code of SECTOR_CODES) {
      //   ★ **테너 둘 → 여덟.** 표가 테너를 **열 축**으로 펴면서(승인 목업) 증인이 닿을
      //     칸이 여덟이 됐다 — TAB_WIRING 19·20 은 그대로 **줄 말풍선 한 줄**이고
      //     화면의 수를 안 간다(`_src.ts::spreadWitness` 머리말).
      for (const tn of SECTION_TENORS) {
        const w = spreadWitness(src, code, tn)
        if (w) witness[`${code}|${tn}`] = w
      }
    }
  }
  const byCode = new Map(d.types.map((t) => [t.code, t]))
  const missing = missingSectors(d.types)

  const sectors: CreditSector[] = SECTOR_CODES.filter((c) => !NOT_CREDIT.has(c)).map((code) => {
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
          /*  ★★★ **창을 3년 → 1년으로 옮겼다** [OWNER 2026-11-26 레인2 1.2 ·
              SHARED_QUEUE #16]. 까닭은 [OWNER 2026-11-25] 「Percentile window: stays 1
              year, as labelled」 — 레인 1 B6 가 스프레드의 1Y·3Y 열을 빼자 **남은 백분위가
              3년 하나**가 되어 그 결정과 어긋났다.
              ★ 「같은 줄 수 규약」 — `dump_credit_curve.RANGE_ROWS` **252**(1년)이고
                `range1y` 가 그 창이다. 다른 덤프의 1년 창은 250(`WINDOW`·`RANGE_WINDOW`)
                이다 — 영업일 셈이 원천마다 한두 날 다른 것이고 **같은 1년**이다.
              ⛔ `range3y` 열은 덤프에 **그대로 둔다** — 레거시 앱이 읽는다
                (`apps/web/app/(shell)/curve/credit/page.tsx:92-93`). 이 레인은 그 앱을
                안 건드리므로 열을 빼면 저쪽 칸이 조용히 `-` 가 된다.
              ★ 앞 판의 명세 인용(「"금리 3Y" is the 3Y percentile of the all-in yield」)은
                이 결정으로 **덮였다**. 수준의 백분위라는 것은 그대로고 **창만** 바뀐다. */
          yieldPct: p?.range1y?.pct ?? null,
          /*  ★ **수준이 스프레드면 백분위도 스프레드 것이다.** 앞 판은 `수준 bp` 열 옆에
              **올인 수준의** 1년 자리(`range1y`)를 세우고 있었다 — 두 수가 같은 줄에서
              서로 다른 양을 가리킨다. 덤프가 `spreadRange1y` 를 **이미 싣는다**(실측:
              섹터 여섯 × 테너 여덟 전부 값이 있다). 올인 쪽은 말풍선에 남긴다. */
          spreadPct: p?.spreadRange1y?.pct ?? null,
          /*  ★ 1년 범위 **전체**를 건넨다(최저·최고·평소·자리) — 이력 말풍선이 읽는다.
              덤프가 이미 싣는 블록이라 **새로 셈하는 수가 없다**. */
          spreadRange: p?.spreadRange1y ?? null,
          /*  ★ **일별 이력** — 덤프의 `hist.series[코드][테너]` 를 그대로 건넨다
              [OWNER 2026-12-02 항목 4 (b)]. 화면은 **셈하지 않는다**: 빼는 일은
              `dump_credit_curve.py` 의 `bp()` 한 자리에서 끝났고(오늘 칸 `vsBaseBp` 와
              **같은 함수**), 여기서 다시 빼면 같은 수를 두 자리에서 짓는 것이 된다.
              ⚠ 블록이 없는 덤프(이 결정 전에 뜬 것)면 `undefined` 이고, 그러면 줄이
                「고를 수 없음」으로 서고 판이 빈 상태를 적는다 — 0 으로 메우지 않는다. */
          history: d.hist?.series?.[code]?.[tn],
        }
      }),
      section: SECTION_TENORS.map((tn) => pt(tn)?.vsBaseBp ?? null),
    }
  })

  /* MTD 는 **전월 마지막 영업일** 대비다 — 덤프가 그 날짜를 적어 준다(없으면 못 센 것). */
  const mtdFrom = d.lags?.find((l) => l.id === 'mtd')?.from ?? null

  /*  ⛔ **운영 통계 둘을 ⓘ 에서 뺐다** [OWNER 2026-11-20 2단계] — 「원천 N/M 종(뺀 것 …)」과
      「못 잰 칸 77,415 / 666,224 (11.6%)」는 **대사**이지 이 표를 읽는 데 쓰는 말이 아니다.
      같은 수를 보는 자리는 FIX(`admin/data-status`)다. 남는 것은 벌어짐·MTD 의 **정의**와
      기준일뿐이다. */
  const info = [
    dts
      ? `벌어짐 · 창 ${dts.window}일 · 바닥 ${dts.floorBp}bp · 기준 ${dts.asof} · ${dts.basis}`
      : '벌어짐 · 레거시 DTS 에 닿지 못했다',
    mtdFrom ? `MTD · 전월 마지막 영업일 ${mtdFrom} 대비` : 'MTD · 전월 영업일이 표에 없어 못 센다',
    `덤프 ${d.generated}`,
    missing.length ? `못 받은 코드 ${missing.join(' · ')}` : '못 받은 코드 없음',
  ].join(' · ')

  return (
    <VStack gap={2} height="100%">
      <CreditTab
        sectors={sectors}
        witness={witness}
        sectionTenors={[...SECTION_TENORS]}
        histDates={d.hist?.dates}
        asof={d.asof}
        dtsAsof={dts?.asof ?? null}
        info={info}
        mtdFrom={mtdFrom}
        defaultChecked={[...DEFAULT_CHECKED]}
        /*  ★ 접는 자는 묶음의 **`label`** 로 센다(`DenseTable` 이 묶음을 이름으로 묶는다)
            ⇒ 코드를 여기서 글자로 푼다 — 화면은 그 지도를 안 들고 있다. */
        defaultCollapsed={sectors.filter((s) => !EXPANDED.has(s.code)).map((s) => s.label)}
      />
    </VStack>
  )
}
