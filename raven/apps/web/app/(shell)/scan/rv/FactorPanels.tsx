import { Decomp } from '../../curve/factor/_Decomp'
import { Loadings } from '../../curve/factor/_Loadings'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/src/ui/shell/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { MISSING, signed, level } from '@/lib/format'
import {
  FACTOR_HOWTO,
  FACTOR_SOURCE,
  decompFit,
  decompRows,
  dumpStatus,
  readRiskFactor,
  seoulToday,
} from '../_data'

/* 팩터 분해 — 커브를 PCA 로 **레벨 · 스팁 · 커브** 셋으로 쪼갠다.
 *
 * ⚠ **2026-11-06 — `risk/loss` 에서 `scan/rv` 로 옮겼다**([OWNER] 「three PCA panels
 *   mounted on scan」). `risk/loss` 자체는 nav 에서 나갔다(`Scenario` 가 `risk/paper`
 *   만 남긴다) — 아래 셈과 import 는 그대로다, 마운트되는 화면만 바뀌었다.
 *
 * ── 왜 표를 손으로 쓰나 (`DataTable` 을 안 쓴다) ──────────────────────────────
 * 두 표 다 **행·열이 자료에서 나온다** — 로딩표는 열이 `blk.tenors`(테너 수가 창마다
 * 다르다), 분해표는 열이 `d.decomposition.parts`(요인 수). `DataTable` 의 전제는
 * 「열 정의가 고정값」이라 자료가 열 수를 정하는 자리에는 안 맞는다(`scan/rv/page.tsx`
 * 의 섹터×테너 히트맵과 같은 까닭).
 *
 * ══ 왜 부품 파일인가 (2026-11-04) ═════════════════════════════════════════════
 * [OWNER 2026-11-04] 「합치면 되죠」 ⇒ `risk/factor` 를 `risk/손실·헤지` 로 합쳤다.
 * 한 파일에 쏟아붓지 않고 **부품으로 뗀 까닭**: 두 화면이 서로 다른 덤프를 읽는데
 * (`risk.json` ↔ `risk_factor.json`) 한 함수 안에 두면 같은 이름(`d`)이 부딪히고,
 * 블라인드 치환으로 이름을 바꾸다 **조용히 다른 덤프를 읽는 칸**이 생긴다.
 * ⇒ 조각이 **제 덤프를 제가 읽는다.** 한쪽이 없어도 그 칸만 안 선다.
 *
 * ⛔ 깎은 것 둘 — 글은 안 버렸다:
 *   · 답 문장(`factorSentence`) — 바로 아래 표를 글로 다시 읽어 주는 층이라 뺐다.
 *     [E]·[F] 에서 뺀 것과 같은 까닭이고 코이핀 `corp`·`fi` 에 그 층이 없다.
 *   · 「부호와 스케일 규약」 패널 — **로딩 패널의 출처 줄로 옮겼다.** 고유벡터 부호는
 *     ±가 임의라 규약을 안 적으면 다음에 다시 돌렸을 때 뒤집혀도 아무도 모른다.
 *     그림은 멀쩡해 보이고 「스티프닝」이 「플래트닝」으로 읽힌다 — 지울 글이 아니다.
 *
 * ── 색 ──────────────────────────────────────────────────────────────────────
 * 설명력(%)은 **좋/나쁨이 아니다.** 커브가 평행하게 움직이는 비중이 높은 게 우리에게
 * 좋은지는 포지션을 알아야 말할 수 있다. 분해 표의 bp 칸만 변화분이고, 그 칸도 요인
 * **기여도**라 `good='none'` 이다.
 * ── 두 수를 섞지 않는다 ────────────────────────────────────────────────────
 * 「설명력」은 전체 표본의 분산 비중이고 「적합도」는 **이번 한 주**다. 패널을 나눈다.
 */

/* ★ 2026-11-09 — **화면 둘로 갈렸다.** 앞 판은 패널 셋(로딩 둘 + 분해 하나)을 `scan/rv` 에
 * 통째로 얹었고, 그 화면이 1440×900 에서 본문을 **3,657px** 넘겼다([OWNER] 「창에서
 * 스크롤하는거 싫은데 … 상단탭에 양을 늘리면 그만임」). 패널은 **하나도 안 지웠다**:
 *   `part='loadings'` → `scan/factor`(설명력·로딩, 창 둘)
 *   `part='decomp'`   → `scan/decomp`(최근 변화를 셋으로)
 * 「설명력」은 전체 표본의 분산 비중이고 「분해」는 **이번 창**이다 — 애초에 다른 물음이라
 * 패널이 둘이었고, 이제 화면도 둘이다.
 *
 * ⚠ **격자를 여기서 짠다.** 줄 수(`rows`)는 창이 둘인지 하나인지에 달렸고 그것을 아는
 *   것은 덤프를 읽은 이 부품뿐이다 — 화면이 `rows={2}` 를 손으로 적으면 `recent` 가 없는
 *   날 빈 줄 하나가 뷰포트의 절반을 먹고 앉는다. */
export function FactorPanels({ part }: { part: 'loadings' | 'decomp' }) {
  const d = readRiskFactor()
  /*  ⚠ 앞 판은 `null` 을 돌려줬다 — 패널 하나였을 때는 「그 칸만 안 선다」가 맞았지만
      이제 **화면 전체**라 빈 화면이 된다. 빈 화면은 「없다」가 아니라 「고장」으로 읽힌다. */
  if (d === null) {
    return (
      <Panel title="탐색 › 팩터" status="empty">
        <EmptyState
          kind="source-down"
          what="커브 PCA — 설명력 · 로딩 · 최근 변화 분해"
          source={FACTOR_SOURCE}
          detail={FACTOR_HOWTO}
        />
      </Panel>
    )
  }

  const today = seoulToday()
  const status = dumpStatus(d, today)
  const rows = decompRows(d)
  const fit = decompFit(d)
  const blocks = [
    { id: 'full', label: `전체 (${d.full.obs}일)`, blk: d.full },
    ...(d.recent ? [{ id: 'recent', label: `최근 ${d.recentDays}일`, blk: d.recent }] : []),
  ]

  if (part === 'loadings') {
    //   목업 02 — 한 판 + 창 토글. 창 둘은 서버가 읽어 넘기고 고르기는 클라이언트가 한다.
    return (
      <PanelGrid rows={1}>
        <Loadings
          blocks={blocks.map((b) => ({ id: b.id, label: b.id === 'full' ? '전체' : `${d.recentDays}일`, blk: b.blk }))}
          info={`${d.signRule.join(' · ')} · ${d.scaleRule}`}
          status={status}
        />
      </PanelGrid>
    )
  }
  return (
    <PanelGrid rows={1}>
      <Panel
        title={`최근 ${d.decomposition.window}영업일 변화를 셋으로 쪼갰다`}
        source={fit == null ? '적합도 미산출' : `세 요인 ${level(fit, 1)}% 설명`}
        info="직교 사영(추정 아님) · 행마다 전체 변화 = 세 기여 + 잔차 · 적합도는 이번 창 · 위 설명력은 전체 표본"
        status={status}
        fill
      >
        {d.decomposition.total === null ? (
          <EmptyState kind="no-data" what="분해할 창 부족" source={FACTOR_SOURCE} />
        ) : (
          /*  그리는 부분만 **클라이언트 부품**이다 — Astryx `Table` 의 `renderCell` 이
              함수 프롭이라 서버 부품에서는 못 쓴다(`_Decomp.tsx` 머리말). */
          <Decomp
            rows={rows}
            parts={d.decomposition.parts.map((pt) => pt.name)}
            scores={d.decomposition.parts.map((pt) => pt.score)}
          />
        )}
      </Panel>
    </PanelGrid>
  )
}
