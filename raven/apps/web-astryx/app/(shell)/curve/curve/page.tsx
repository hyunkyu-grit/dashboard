import {Text} from '@astryxdesign/core/Text'
import {VStack} from '@astryxdesign/core/VStack'
import {CURVE_HIST_SOURCE, readCurveScreen} from '@/app/(shell)/curve/curve/_read'
import {readCurveSrc} from '../_src'
import {curvePcaModel} from '@/lib/curvePcaModel'
import {Panel} from '@/src/ui/shell/Panel'
import {CurveBoard} from './CurveBoard'

/* 커브 › 커브 — **국고 커브 한 판 + IRS 커브 트레이드의 PCA 적정가**.
 *
 * ★★★ **커브가 둘이다 — 섞으면 안 된다.** 위 줄은 **국고**(`curve_hist.govt` · 1Y~50Y)이고
 *   아래 줄은 **IRS**(`risk.json::swap`)다. 같은 화면에 서면 「3Y 가 표에선 +2.1bp 인데
 *   분해에선 +16bp」로 읽힌다 ⇒ **패널 출처 줄마다 어느 커브인지 적는다.**
 *
 * ★★★ **적합은 하나다** [OWNER 2026-12-01 13:30]. 아래 두 상자가 **같은 로딩·같은 평균·
 *   같은 잔차**를 본다(`lib/curvePcaModel.ts`). 둘이 따로 적합하면 「커브가 −1.8σ 인데
 *   2s10s 가 안 싸다」처럼 서로를 반박하는 두 수가 한 화면에 서고, 어느 쪽이 틀렸는지
 *   알 길이 없다.
 *   ⚠ 옛 판은 아래 두 판이 **덤프의 변화 PCA**(`risk_factor.json`)와 **화면의 수준 PCA**
 *     (`_pca.ts`)를 **따로** 봤다. 그 두 창구가 이 화면에서 **사라졌다** — `_pca.ts` 는
 *     `/curve/rates` 가 여전히 쓰므로 **지우지 않았다**(내 범위 밖이다).
 *
 * ★★★ **2026-12-02 — 테너를 «여덟에서 열넷»으로 열었다** [OWNER 4.2 「every KRW IRS
 *   tenor that has daily history in MySQL … never synthesize」].
 *   앞 판은 `risk.json::swap` 을 읽었고 그것은 레거시 `:8200 /api/surface3d` 를 지나며
 *   **테너 여덟**(6M 9M 1Y 1.5Y 2Y 3Y 5Y 10Y)만 줬다 — 명세의 7Y·15Y·20Y 가 **없었다.**
 *   ⇒ 까닭은 자료가 없는 것이 **아니었다**: `:8200` 이 읽는 `mkt_irs_close` 에도 열셋이
 *     있고(7Y 포함), `swap_hist` `PB@KRWIRSA5Q03C*` 에는 **열넷이 2,317거래일**로 있다.
 *     그 서버가 여덟만 **흘려주고** 있었을 뿐이다.
 *   ⇒ 이 화면만 `curve_src.json::irsHist` 로 옮겨 탄다. `risk.json::swap` 은 **한 바이트도
 *     안 고친다** — `curve/rates`·`spreads`·`vol`·홈이 같이 읽는 덤프이고, 그 넷의 수를
 *     이 판에서 움직이는 것은 범위 밖이다(보고에 공유 수리로 올렸다).
 *   ★ 두 덤프가 **같은 커브**임을 쟀다: 2026-12-01 에 겹치는 테너 **열에서 0.00bp**.
 *     안 재고 갈아탔으면 「한 줄에 원천이 둘」이 됐다(CLAUDE.md).
 *   ⛔ **3M·50Y 는 창고에 없다** — 어느 표에도 그 열이 없다. 덤프가 `absentTenors` 로 적고
 *     아래 상자가 **글자로 말한다**. 지어내지 않는다.
 *
 * 읽기는 전부 서버에서. 덤프 둘은 **서로 다른 파일**이라 한쪽이 없어도 다른 쪽은 선다.
 */
export const dynamic = 'force-dynamic'

/** 출처 한 줄 — 모형이 못 서면 화면이 이 글자를 적는다. */
const SWAP_SOURCE =
  'curve_src.json::irsHist (swap_hist PB@KRWIRSA5Q03C*) · ' +
  'python apps/web/scripts/dump_curve_src.py --write'

export default function CurveCurvePage() {
  const curve = readCurveScreen()
  const src = readCurveSrc()
  const irs = src?.irsHist ?? null
  /*  수준 행렬 → 두 상자가 쓰는 수 전부. 창(500영업일)보다 짧으면 `null` 이고 화면이
      「없는 idiom」으로 말한다 — 짧은 표본으로 요인을 지어내지 않는다. */
  const model = irs ? curvePcaModel(irs.levels, irs.tenors, irs.dates) : null

  if (!curve) {
    return (
      <Panel title="Curve">
        <Text type="supporting" color="secondary">
          {`국고 커브 이력 미수신 · ${CURVE_HIST_SOURCE}`}
        </Text>
      </Panel>
    )
  }

  /*  ★★★ **`height="100%"` 가 없으면 아래의 열 틀이 안 가둔다 — 실측 2026-11-20.**
      `Columns` 는 `height: 100%` 로 서는데 그 퍼센트가 **auto 높이 부모**에 걸리면
      아무것도 안 가두고 내용만큼 자란다(본문 상자가 253px 굴렀다). */
  return (
    <VStack gap={6} height="100%">
      <CurveBoard
        tenors={curve.tenors}
        lines={curve.lines.map((l) => ({
          id: l.id,
          label: l.label,
          used: l.used,
          values: l.readings.map((r) => r.value),
          decimals: l.readings.map((r) => r.decimals),
        }))}
        ranges={curve.ranges}
        asof={curve.asof}
        info={curve.info}
        pcaSource={SWAP_SOURCE}
        model={model}
        /*  창고에 **없는** 테너 — 상자가 그대로 적는다(「0」과 「못 받았다」를 안 섞는다). */
        absentTenors={irs?.absentTenors ?? []}
      />
    </VStack>
  )
}
