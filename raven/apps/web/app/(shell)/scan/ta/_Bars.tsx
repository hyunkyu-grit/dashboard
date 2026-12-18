/*  ★ 2026-11-12 [OWNER §0 ③] 탐색 10 → 4 — 이 파일은 옛 `scan/bars` 의 몸통을 **그대로**
    옮긴 것이다(지우기이지 짓기가 아니다). 옛 주소는 307 로 여기 온다. */
import { Candles } from '@/components/charts/Candles'
import { EmptyState } from '@/components/EmptyState'
import { HeadlineStrip } from '@/components/HeadlineStrip'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { signed } from '@/lib/format'
/* ⚠ 셈(`@/lib/scan`)을 **직접 부르지 않는다** — `guards/calc-import.test.ts` ②가 「새 파일의
   허용량은 0」이고 그 원장은 줄기만 한다. 창구는 `scan/_data` 다(그 파일 머리 ★). */
import { GOOD, SCAN_TA_HOW, SCAN_TA_SOURCE, readScanTa, stalest, statusOf } from '../_data'

/* 탐색 › 일봉 — **무엇이 어떻게 움직였나.**
 *
 * ── 왜 `scan/ta` 에서 갈라 나왔나 (2026-11-09) ───────────────────────────────────
 * [OWNER 2026-11-09] 「창에서 스크롤하는거 싫은데 … 상단탭이나 좌측탭에 양을 늘리면
 * 그만임」. `scan/ta` 가 1440×900 에서 **1,107px 넘쳤다.**
 *
 * 산수가 분명했다: 전폭 캔들 패널 **둘**(각자 한 줄을 받는다 — 3년과 10년을 한 축에
 * 겹치면 수준이 103 대 109 라 한쪽이 납작해진다)과 지표 **30종** 표가 한 뷰포트에 못
 * 들어간다. 패널을 지우는 길은 없다(내용은 다 남긴다) ⇒ **화면을 늘렸다.**
 *
 * ★ 가른 축은 «질문»이다(`frontend.md` §화면 구성 「한 화면은 한 질문」):
 *     이 화면 — **무엇이 어떻게 움직였나** (캔들 + 종가·내재 띠)
 *     `scan/ta` — **지금 무엇이 신호인가** (지표 30종이 지금 어디 있나)
 *   「절반씩 자르기」가 아니다. 캔들은 움직임 그 자체이고 지표표는 그 움직임의 «해석»이다.
 *
 * ── 큰 수 띠가 이 화면에 선 까닭 ────────────────────────────────────────────────
 * 띠가 적는 것은 종가와 내재수익률 — **가격의 사실**이다. 캔들과 같은 질문에 답하므로
 * 이쪽에 둔다. `scan/ta` 의 답은 지표표 자신이다.
 * ★ 띠는 **격자 밖**이다(2026-11-03 레인 4 실측). `PanelGrid rows={N}` 이 explicit 줄을
 *   `1fr` 로 나누는데 띠도 한 줄로 세어져 **띠 혼자 뷰포트의 1/N**(1440×1000 에서 212px,
 *   글은 60px)을 받고 안이 150px 희게 빈다.
 *
 * ── 색 ────────────────────────────────────────────────────────────────────────
 * 캔들은 **녹색·빨간색 그대로**다 [OWNER 2026-11-09] — 국채선물은 가격이라 오르면 좋고
 * (`GOOD.price`), 그래서 「우리에게 좋은 건 초록」과 「오르면 초록」이 **이 화면에서만**
 * 같은 쪽을 본다. 금리 화면에서 같은 색을 쓰면 거꾸로다.
 * 띠의 변화는 선물 내재수익률이라 `GOOD.rate`(내리면 채권 강세라 좋다)를 쓴다 — 같은
 * 패널에서 글리프와 색이 어긋나는 것이 정상이다(`frontend.md` §좋/나쁨 색).
 */


export async function BarsPanels() {
  const d = readScanTa()
  if (!d) {
    return (
      <Panel title="탐색 › 일봉" status="empty">
        <EmptyState
          kind="source-down"
          what="국채선물 일봉 — 시 · 고 · 저 · 종 과 거래량"
          source={SCAN_TA_SOURCE}
          detail={SCAN_TA_HOW}
        />
      </Panel>
    )
  }

  const worst = stalest(d.sources)
  const headlines = d.instruments.flatMap((i) => [
    {
      key: `${i.id}-px`,
      eyebrow: `${i.label} 종가`,
      level: i.close,
      unit: '',
      d1: null,
      good: GOOD.unknown,
      digits: 2,
    },
    {
      key: `${i.id}-y`,
      eyebrow: `${i.label} 내재수익률`,
      level: i.y,
      unit: '%',
      /* 롱 선물이 번 bp = −Δ금리. 금리의 변화로 되돌려 적어야 색이 금리 규약을 따른다. */
      d1: i.retBpD1 == null ? null : -i.retBpD1,
      good: GOOD.rate,
      digits: 3,
    },
  ])

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <HeadlineStrip items={headlines} />
      <div className="min-h-0 flex-1">
        <PanelGrid rows={2}>
          {d.instruments.map((inst) => (
            <Panel
              key={`${inst.id}-candle`}
              /* ★★★ **전폭이다.** [OWNER 2026-11-04] 가 코이핀을 F12 로 재서 준 수:
                 `CURV`(082719) 는 1919×908 창에서 머리띠 아래 851px 중 **그림 패널
                 483px(57%)** 이고 캔버스가 435px 다. 우리 앞판이 **35%** 였고 그게 오너가
                 센 차이다(`guards/curve-koyfin.test.ts`). 첫 판은 `span={1}` 이라 1/3 폭 ·
                 250px 로 **정확히 그 35% 를 다시 지었다** — 같은 결함을 두 번 짓지 않는다. */
              span="full"
              /* 그림은 **높이를 받아야** 그려진다 — 몸통이 상자를 채우게 켠다.
                 안 켜면 `.sr-panel-body` 높이가 내용이라 `h-full` 이 0 으로 풀린다. */
              fill
              title={`${inst.label} 일봉`}
              source={`${inst.table} · ${inst.ohlc.from}~${inst.ohlc.asof} · ${signed(inst.ohlc.window)}거래일`}
              status={statusOf(worst?.level)}
            >
              <Candles
                label={inst.label}
                dates={inst.ohlc.dates}
                bars={inst.ohlc.bars}
                order={inst.ohlc.order}
              />
            </Panel>
          ))}
        </PanelGrid>
      </div>
    </div>
  )
}
