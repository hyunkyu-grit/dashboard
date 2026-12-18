import { COUNTRIES } from '@/lib/flag'
import { ko } from '@/lib/koNum'
import { EmptyState } from '@/components/EmptyState'
import { HeadlineStrip } from '@/components/HeadlineStrip'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import {
  GOOD,
  MACRO_BBG_SOURCE,
  badge,
  cellAt,
  curveSeries,
  pickSources,
  readMacroBbg,
  stalest,
  statusOf,
} from '../_data'
import { GlobalPick } from '../_parts'

/* 매크로 › 커브 — **「세계 금리가 어디 있나」** 한 질문.
 *
 * ── 세 층 (프런트 규약 「한 화면은 한 질문」) ────────────────────────────────────
 *   답   — 미 10Y · 한국 10Y · 미 10Y BEI · 미 10Y−2Y 를 큰 수로.
 *   근거 — 고르개 한 벌 — 왼쪽에서 고른 나라의 커브와 테너 단면 · 정책금리 · 지표.
 *   계보 — **화면에 없다**(2026-11-03). 출처 한 줄과 기준일만 패널 머리에 남는다.
 *
 * ── ★★★ 2026-11-09: 이 화면이 **넷**이 됐다 ────────────────────────────────────
 * [OWNER 2026-11-09] 「창에서 스크롤하는거 싫은데, 양이 너무 많다 > 그러면 상단탭이나
 * 좌측탭에 **양을 늘리면 그만임**」. 실측(1440×900) 본문 **2,199px** 넘침 · 패널 여덟.
 *
 * 1440×900 에서 한 뷰포트에 드는 패널 줄은 **둘**이다(`--panel-row-min` 316 × 2 + 틈 =
 * 644 ≤ 본문 796). 여덟을 **질문별로** 네 화면에 나눴다:
 *   · 여기(`global`)  — 나라 고르개 + 커브 + 단면. **코이핀 세 칸 틀 하나가 한 뷰포트**다
 *   · `macro/moves`   — 나라 × 테너 전일 변화 · 정책기대 OIS 기간구조
 *   · `macro/policy`  — 정책금리 이력과 수준 · 미 기대인플레 BEI
 *   · `macro/decomp`  — 미 ACM 분해 · 미 10년 대 원화 10년 · 미 커브 스프레드
 * ⛔ **패널을 지워서 초록을 얻지 않았다.** 여덟이 그대로 여덟이고 자리만 옮겼다.
 * ⚠ 옛 주소(`macro/global`)는 그대로 살아 있어 되보내기가 필요한 죽은 주소가 없다.
 *
 * ★ 큰 수 띠는 **격자 밖**이다(`scan/ta` 와 같은 자리). `PanelGrid rows={N}` 은 explicit
 *   줄을 `1fr` 로 나누는데 띠도 한 줄로 세어져 **띠 혼자 뷰포트의 1/N** 을 받고 안이 희게
 *   빈다. 띠를 밖으로 내면 그 높이가 고르개 틀로 간다.
 *
 * ── 2026-11-03: Koyfin 틀 ────────────────────────────────────────────────────
 * [OWNER] 「코이핀처럼 공간을 오밀조밀하게」. 이 화면이 그 틀을 증명하는 둘 중 하나다(다른
 * 하나는 `curve/curve`). 앞판의 「8개국 커브 그림」과 「나라 × 테너 수준 표」는 같은 자료였다 —
 * 둘을 **`GlobalPick`**(`../_parts.tsx`) 하나로 합쳤다: 왼쪽 나라 표에서 고르면 오른쪽 위 커브와
 * 아래 단면이 그 나라 것으로 바뀌고, 기본(「다섯 나라 겹쳐」)은 앞판 그대로다.
 * ⚠ 2026-11-04 에 여덟 → **다섯**이 됐다([OWNER] 프랑스·이탈리아·호주 제외) — 수를 글자로
 *   적는 자리를 같이 고쳐야 한다. 실측 2026-11-09: 덤프 `curves.matrix` 가 미국·한국·일본·
 *   유로존·영국 **다섯**이다 — 여섯째는 없다.
 *
 * ── 원시형 넷 중 무엇인가 (프런트 규약 「디자인 시스템」 규칙 1) ──────────────────
 * 커브 묶음은 **①「열 고르는 표」**다 — 그 축이 `GlobalPick` 의 나라 표다.
 * ⛔ **②「히트맵」으로 안 갔고, 까닭을 적는다.** 다섯 나라 수준을 한 색계단에 올리면 일본이
 *   통째로 연하고 영국이 통째로 진해 **「나라 차」만 보이고 「커브 모양」이 안 보인다.**
 *   커브는 선으로 읽는 물건이다. 축을 갈아 끼울 자리가 아니라 **원시형이 안 맞는 자리**다.
 *
 * ── 색 ───────────────────────────────────────────────────────────────────────────
 * 수익률·정책금리는 금리라 `GOOD.rate`. **BEI·커브 기울기는 `GOOD.unknown`** — 기대인플레가
 * 오르는 게 우리에게 좋은지는 포지션이 말하고 우리는 포지션을 모른다(`lib/macro.ts` 머리 ★★).
 */

export const dynamic = 'force-dynamic'

export default async function MacroGlobalPage() {
  const b = readMacroBbg()

  if (!b) {
    return (
      <Panel title="매크로 › 커브" status="empty">
        {/*  ★ **화면에 뜨는 글이라 수를 센다.** 「다섯」이라 적어 두면 목록이
             바뀌는 날 거짓이 된다 — `macro/dash` 와 `lib/ia.ts` 가 실제로 그랬다. */}
        <EmptyState
          kind="source-down"
          what={`${ko(COUNTRIES.length)} 나라 커브 · 테너 단면`}
          source={MACRO_BBG_SOURCE}
          detail="python scripts/dump_macro_bbg.py --write · 원격 MariaDB · BW_MYSQL_*"
        />
      </Panel>
    )
  }

  const curveSrc = pickSources(b.sources, ['bbg_curves'])

  const us = b.curves.matrix.find((m) => m.id === 'us')
  const kr = b.curves.matrix.find((m) => m.id === 'kr')
  const bei10 = b.bei.rows.find((r) => r.id === 'USGGBE10 Index')
  const us10 = us ? cellAt(us.cells, '10Y') : null
  const us2 = us ? cellAt(us.cells, '2Y') : null
  const kr10 = kr ? cellAt(kr.cells, '10Y') : null
  /* 기울기는 **덤프가 센 수의 차**가 아니라 두 칸의 차다 — 자리계산이라 화면에서 해도 된다.
     집계(평균·합)는 `lib/macro.ts` 와 덤프에만 있다(캐논). */
  const slope =
    us10?.level == null || us2?.level == null ? null : (us10.level - us2.level) * 100

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <HeadlineStrip
        items={[
          {
            key: 'us10',
            eyebrow: `미 10Y (${us?.asof ?? ''})`,
            level: us10?.level ?? null,
            unit: '%',
            d1: us10?.d1 ?? null,
            good: GOOD.rate,
            digits: 3,
          },
          {
            key: 'kr10',
            eyebrow: `한국 10Y (${kr?.asof ?? ''})`,
            level: kr10?.level ?? null,
            unit: '%',
            d1: kr10?.d1 ?? null,
            good: GOOD.rate,
            digits: 3,
          },
          {
            key: 'bei10',
            eyebrow: '미 10Y 기대인플레',
            level: bei10?.now ?? null,
            unit: '%',
            d1: bei10?.d1 ?? null,
            /* 기대인플레가 오르는 게 좋은가 — 포지션이 말한다. 색을 안 입힌다. */
            good: GOOD.unknown,
            digits: 3,
          },
          {
            key: 'slope',
            eyebrow: '미 10Y − 2Y',
            level: slope,
            unit: 'bp',
            /* 기울기의 전일 변화 = 두 테너 변화의 차. 기울기는 좋/나쁨이 없다. */
            d1:
              us10?.d1 == null || us2?.d1 == null ? null : Number((us10.d1 - us2.d1).toFixed(1)),
            good: GOOD.unknown,
            digits: 1,
          },
        ]}
      />
      <div className="min-h-0 flex-1">
        {/* 줄 하나 — 고르개 틀이 남은 높이를 다 받는다. 넘치는 표는 패널 몸통에서 구른다. */}
        <PanelGrid rows={1}>
          <GlobalPick
            axis={b.curves.axis}
            matrix={b.curves.matrix}
            levels={b.curves.levels}
            allSeries={curveSeries(b.curves.levels)}
            policy={b.policy.rows}
            regions={b.indicators.regions}
            indicators={b.indicators.common}
            source={badge(stalest(curveSrc), `테너 합집합 ${b.curves.axis.length}`)}
            status={statusOf(stalest(curveSrc)?.level)}
          />
        </PanelGrid>
      </div>
    </div>
  )
}
