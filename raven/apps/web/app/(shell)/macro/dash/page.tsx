import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { ECON_COLUMNS } from '@/lib/econCols'
import { ko } from '@/lib/koNum'
import { COUNTRIES } from '@/lib/flag'
import {
  MACRO_ECON_SOURCE,
  badge,
  pickSources,
  readMacroBbg,
  readMacroEcon,
  stalest,
  statusOf,
} from '../_data'
import { EconTable } from './EconTable'
import { IndTables } from './IndTables'

/* 매크로 › 세계 — **「세계 지표가 어디쯤인가」** 한 질문.
 *
 * ── 2026-11-04: 코이핀 `ECON` 복제가 이 화면의 머리가 됐다 ──────────────────────
 * 실물 `C:\Users\<user>\Desktop\koyfin\스크린샷 2026-11-04 082612.png`
 * (World Economic Dashboard): **제목 한 줄 + 나라 × 지표 표 하나**가 화면 전부다.
 * 저쪽은 19나라이고 **우리는 다섯**이다 — [OWNER 2026-11-04] 「글로벌 매크로에서도 미국
 * 한국 일본 유로존(독일) 영국 호주가 끝이야. 더 보여줄 필요가 없어.」 도메인 층이라
 * ★ **여섯이 아니라 다섯이다.** 같은 날 늦게 [OWNER] 「그럼 호주 빼버리자 걍」이 왔고,
 *   2026-11-05 에 되살릴지 재 봤다 — 호주는 지금 원천만으로 **13칸 중 6**만 차고
 *   빈 일곱이 **전부 새 원천(ABS/RBA)** 을 요구한다 ⇒ **다섯으로 확정**.
 *   ⚠ 이 수를 글로 적지 마라. 아래 머리 문자열은 `COUNTRIES.length` 로 **센다**.
 * 코이핀이 19를 보인다는 것은 근거가 안 된다(`scripts/dump_macro_econ.py::COUNTRIES`).
 * 그 표를 `EconTable` 이 그린다(자료는 `scripts/dump_macro_econ.py`).
 *
 * ⛔ **`HeadlineStrip` 을 안 세웠다 — 까닭을 적는다.** 캐논은 「답 층에 큰 수 서넛」이라
 *   적었고 이 화면에는 그게 없다. 코이핀 ECON 에도 없다: 표 **첫 화면 자체가 답**이고,
 *   그 위에 수 넷을 또 세우면 「미국 CPI 3.7」이 표의 같은 칸과 두 번 선다. 디자인 층에서는
 *   실측이 캐논을 이긴다(OWNER 2026-11-03).
 *
 * ── ★★★ 2026-11-09: 이 화면이 **넷**이 됐다 ────────────────────────────────────
 * [OWNER 2026-11-09] 「창에서 스크롤하는거 싫은데, 양이 너무 많다 > 그러면 상단탭이나
 * 좌측탭에 **양을 늘리면 그만임**」. 실측(1440×900) 본문 **2,866px** 넘침 · 패널 아홉.
 *
 * 1440×900 에서 한 뷰포트에 드는 패널 줄은 **둘**이다 — `--panel-row-min` 316px × 2 +
 * 틈 12 = 644 ≤ 본문 796(900 − 상단바 48 − 하위탭 32 − 본문 여백 24). 셋을 세우면
 * 972px 로 **176px 가 넘친다.** ⇒ 아홉 패널을 **질문별로** 네 화면에 둘씩 나눴다:
 *   · 여기(`dash`)  — 나라 × 지표 한 표 · 지표 × 지역
 *   · `macro/ind`   — 지역 전용 경제지표(공통 표 밖)
 *   · `macro/korea` — 한국 OECD 빈티지 · 국제수지 · 대외 대사 · 공표 엠바고 원장
 *   · `macro/fin`   — 원화 시장금리 · 미 금융여건
 * ⛔ **패널을 지워서 초록을 얻지 않았다.** 아홉이 그대로 아홉이고 자리만 옮겼다.
 * ⚠ 옛 주소(`macro/dash`)는 그대로 살아 있어 되보내기가 필요한 죽은 주소가 없다.
 *
 * ── 무엇을 합쳤나 [OWNER 2026-11-03 「합칠 수 있는 거는 합칠까」] ───────────────
 * `macro/global` 에 있던 **경제지표 두 패널**(지표 × 지역 · 지역 전용)을 이리로 **옮겼다.**
 * 저쪽 물음은 「세계 금리가 어디로 가나」이고 물가·PMI·실업률은 그 답이 아니다. 2026-11-09 에
 * 그 둘이 다시 두 화면(`dash`·`ind`)으로 갈렸지만 **탭은 하나**다 — 금리 쪽으로 돌아간 것이 아니다.
 *
 * ── 이 화면에서 색을 쓰지 않는 까닭 ──────────────────────────────────────────────
 * [OWNER 2026-11-02] 색은 「우리에게 좋은가」를 뜻한다. 그런데 **CPI 가 오르는 게 우리에게
 * 좋은지 우리는 모른다** — 포지션에 달렸고 우리는 포지션을 모른다. 실업률·산업생산·
 * 선행지수도 같다 ⇒ 거시 지표 칸은 전부 `GOOD.unknown`('none') 이고 글리프와 수만 선다.
 */

/*  ★★★ **수를 글로 적지 않는다.** 이 화면의 빈 상태는 「나라 여섯 × 지표 열셋」
    이라고 **글자로** 적혀 있었고, 2026-11-04 에 호주가 빠진 뒤로 **거짓말**이 됐다.
    ⇒ 나라 수는 `lib/flag.ts::COUNTRIES`, 지표 수는 `lib/econCols.ts` 에서 **센다**. */

export const dynamic = 'force-dynamic'

export default async function MacroDashPage() {
  /* ★ 원천이 둘이고 서로 모른다. 하나가 죽으면 그 패널만 비어야 한다. */
  const e = readMacroEcon()
  const b = readMacroBbg()
  const indSrc = b ? pickSources(b.sources, ['bbg_ind']) : []

  return (
    /* 위가 답(나라 × 지표), 아래가 근거(지표 × 지역). 넘치는 표는 패널 몸통에서 구른다
       [OWNER 2026-11-03 「상자 안 스크롤 유지」]. */
    <PanelGrid rows={2}>
      {e ? (
        <Panel
          title="세계 거시 대시보드"
          /* 계보는 한 줄이다. 「일부」는 `status` 가 출처 줄 맨 앞에 세운다 —
             테두리 배지를 안 쓴다(`guards/panel-head`). */
          source={`나라 ${e.rows.length} × 지표 ${e.cols.length} · 채운 칸 ${e.fill.filled}/${e.fill.cells} · bbg + bis_cbpol + oecd_vintage + GMD ${e.gmd.year ?? ''}`}
          status={e.fill.filled < e.fill.cells ? 'partial' : 'live'}
        >
          <EconTable cols={e.cols} rows={e.rows} />
          {/* 건조하게 — 명사로 끝낸다. 「왜 비었나」는 칸마다 다르고 `absent` 가 들고 있다.
              ⚠ 수를 **손으로 적지 않는다.** 앞 판이 「월간 여섯」이라 적었고 실제는
              다섯이었다 — 열이 바뀌어도 그 글자는 안 바뀐다. 덤프가 세고 여기는 잇는다. */}
          <p className="text-label mt-1 text-[var(--color-fg-muted)]">
            열마다 박자가 하나다 —{' '}
            {Object.entries(e.cadences)
              .map(([k, n]) => `${k} ${n}`)
              .join(' · ')}
            . 연평균으로 월간 칸을 메우지 않는다.
          </p>
        </Panel>
      ) : (
        <Panel title="세계 거시 대시보드" status="empty">
          <EmptyState
            kind="source-down"
            what={`나라 ${ko(COUNTRIES.length)} × 지표 ${ko(ECON_COLUMNS.length)}`}
            source={MACRO_ECON_SOURCE}
            detail="python scripts/dump_macro_econ.py --write"
          />
        </Panel>
      )}

      {b ? (
        <Panel
          title="경제지표 — 지표 × 지역 · 수준과 직전 발표 대비"
          source={badge(
            stalest(indSrc),
            `${b.indicators.common.length}지표 × ${b.indicators.regions.length}지역 · 기준일 = 원천 첫 등장일`,
          )}
          status={statusOf(stalest(indSrc)?.level)}
        >
          <IndTables regions={b.indicators.regions} rows={b.indicators.common} />
        </Panel>
      ) : (
        <Panel title="경제지표 — 지표 × 지역" status="empty">
          <EmptyState
            kind="source-down"
            what="지표 × 지역 — 수준과 직전 발표 대비"
            source="macro_bbg.json indicators"
            detail="python scripts/dump_macro_bbg.py --write"
          />
        </Panel>
      )}
    </PanelGrid>
  )
}
