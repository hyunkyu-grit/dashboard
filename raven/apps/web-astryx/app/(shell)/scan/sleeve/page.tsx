import {Absent} from '@/src/ui/shell/Absent'
import {Panel} from '@/src/ui/shell/Panel'
import {
  SCAN_TA_RUNS_HOW,
  SCAN_TA_RUNS_SOURCE,
  SCAN_TA_SOURCE,
  momentumView,
  readMomentumSleeve,
  readScanTa,
  readScanTaRuns,
  MOMENTUM_SLEEVE_FILE,
  MOM_WINDOWS,
  trendHistory,
} from '@/app/(shell)/scan/_data'
import {regimeSince} from './_blend'
import {Monitor, type MonInst} from './_Monitor'
import {SignalBlock, type SleeveSignalData} from './_Signals'
import {recompute} from './_recompute'
import {HistoryStrip} from './_Strip'
import {ActionPanel} from './_Action'

/* 탐색 › Momentum — **한 화면**에 신호 체계 **둘**.
 *
 * ★★★ 속탭(`?v=mom` / `?v=sleeve`)을 합쳤다 [OWNER 2026-11-23]. 둘은 **다른 신호**이므로
 *   합치면서 **갈라 보이게** 뒀다:
 *     왼쪽  선물 추세 — 국채선물 **종가** 대 SMA 20 / 60 / 200 (셈은 `lib/trendsig.ts`)
 *     오른쪽 IRS 슬리브 — **IRS par 금리** macross 합성 20/40/60/120/250 (셈은 :8200)
 *   한 화면에 있다고 같은 신호가 아니다 — 제목 둘이 그 사실을 적는다.
 *
 * ★★★ **2026-12-01 — 배치를 승인된 목업으로 갈았다.** 목업은 `Main.dc.html` 이고
 *   `canvas.json` 의 판 이름이 **「B - SCAN Momentum」** 이다(이름이 Main 이라 홈처럼
 *   보였을 뿐이다 · 오너 승인 2026-11-24). 틀은 **상태 줄 + 2×2 표 넷**이고 **그림이
 *   하나도 없다** — 이 화면이 「기계의 출력처럼」 읽히는 장치가 바로 그것이다.
 *   ⇒ 앞 판의 **선물 카드 둘 · 큰 SMA 그림 · 시나리오 · IRS 슬리브 주문**은 목업에
 *     자리가 없어 화면에서 내렸다. 자세한 차이와 까닭은 `docs/rebuild/spec/scan.md` §0.9.
 *   ⚠ `_Sleeve.tsx`·`_Momentum.tsx`·`_Ladder.tsx`·`_Ruler.tsx` 는 **지우지 않았다** —
 *     되살리는 것이 오너 결정이고, 지우면 `momentum_sleeve` 의 열쇠들이 소비자를 잃어
 *     `check_dump_consumers` 에 **내가 안 만든 빨강**이 생긴다.
 *
 * ⛔ **시나리오에 주문 금액이 없다** [OWNER D4]. `/api/momentum/sleeve` 는 인자를 하나도
 *   안 받고(`v2 backend/app/main.py:3461`) 사이징은 거시 다리·증거금 배분기·로트 반올림을
 *   지나므로 덤프만으로 되짚을 수 없다(실측: 합성 0.4691 → 4.28억, 0.519 → 1.70억 —
 *   스칼라도 DV01 역가중도 안 맞는다). ⇒ 가정 신호를 받는 엔드포인트가 생기기 전까지
 *   시나리오는 **신호 수만** 적는다. 지어내지 않는다.
 */
export const dynamic = 'force-dynamic'

/** 짧은 이름표 — [OWNER] 「3선 / 10선」(`docs/LABEL_RULE.md` 가 `LKTB` 를 금지하고 이 둘을 허락한다). */
const SHORT: Record<string, string> = {ktb3: '3선', ktb10: '10선'}

export default function ScanSleevePage() {
  const d = readScanTa()
  if (!d || d.instruments.length === 0) {
    return (
      <Panel title="탐색 › Momentum" status="empty">
        {/*  `SCAN_TA_HOW`(뜨는 법 = 셸 명령)를 뺐다 [OWNER 2026-12-01 15:30].
         *    상수 자체는 산다 — `/admin/data-status` 가 **거기선 내용으로** 쓴다. */}
        <Absent kind="no-data" what="국채선물 추세 신호와 전환 가격" source={SCAN_TA_SOURCE} />
      </Panel>
    )
  }

  const insts: MonInst[] = d.instruments.map((i) => {
    const closes = i.ohlc.bars.map((b) => b[3] ?? null)
    const view = momentumView(closes)
    return {
      id: i.id,
      label: i.label,
      //   짧은 이름 — [OWNER] 「3선 / 10선」. ⛔ `LKTB` 같은 줄임말은 금지다.
      short: SHORT[i.id] ?? i.label,
      view,
      /*  ★ 국면 시작은 **여기(서버)** 에서 센다 — 날짜 배열을 클라이언트로 안 보낸다
          (250×2 벌이고 쓰는 곳은 칸 하나다). 셈은 순수 자 하나에 있다. */
      since: regimeSince(view.regime, i.ohlc.dates),
    }
  })

  /*  ★ 덤프는 **여기(서버)** 에서 읽는다 — `_Signals.tsx` 는 `Table` 때문에
      `'use client'` 라 `node:fs` 를 못 쓴다. 읽은 것은 plain JSON 이라 경계를 건넌다. */
  /*  ★★★ **덤프를 통째로 안 넘긴다.** `perf`(연손익·샤프·낙폭)를 같이 넘기면
      화면에 안 그려도 **RSC 페이로드에 실려** devtools 에서 복구된다 —
      하드 룰의 뜻은 「질의도 안 한다」이지 「UI 에서만 숨긴다」가 아니다.
      ⚠ 2026-12-02 에 `legs`·`minTicket` 이 더해졌다 — 개정 1 §1(3) 이 「포지션·주문은
        **보여 준다**」로 가른 쪽이고(가리는 것은 채점된 손익뿐이다) 5.3 이 그 수를 쓴다. */
  const sleeveDump = readMomentumSleeve()
  const sleeveData: SleeveSignalData | null = sleeveDump
    ? {signals: sleeveDump.signals, absent: sleeveDump.absent, asof: sleeveDump.asof}
    : null

  /*  ── 되셈 — **지난 60거래일을 지금 규칙으로** [OWNER 2026-12-02 5.1 · 5.2] ───────
   *  ★ 여기(서버)에서 돈다: 종가 배열 250×2 를 클라이언트로 보내지 않고 **결과만** 보낸다.
   *  ★ 규칙은 **다시 안 적었다** — `trendHistory` 가 `momentumView` 와 같은 `sigOf` 를 쓴다.
   *  ⚠ 되셈한 **시각**은 종가 덤프의 `generated` 다. `Date.now()` 를 쓰면 매 렌더 바뀌어
   *    기준선·스크린샷이 늘 어긋나고, 무엇보다 **그 시각에 뭘 한 것이 아니다**. */
  const re = recompute(
    d.instruments.map((i) => {
      const closes = i.ohlc.bars.map((b) => b[3] ?? null)
      return {
        id: i.id,
        short: SHORT[i.id] ?? i.label,
        dates: i.ohlc.dates,
        closes,
        trend: trendHistory(closes),
      }
    }),
    sleeveDump?.signals.history ?? null,
    d.generated.slice(0, 16).replace('T', ' '),
    //   기간 목록을 **서버에서** 건넨다 — 받는 쪽이 `'use client'` 라 `@/lib/trendsig` 를
    //   값으로 못 본다(그 모듈이 `node:fs` 를 들고 있다 · `_recompute.ts` 머리말).
    MOM_WINDOWS.map((w) => w.n),
  )

  /*  서버 부품을 **노드로** 넘긴다 — 함수는 못 넘기지만 JSX 는 넘어간다. 슬리브는 덤프를
      읽으므로 서버에 있어야 하고, 배치는 클라이언트 쪽(`Momentum`)이 쥔다. */
  /*  상태 줄의 낱말 — 덤프가 **원천마다 신선도**를 들고 온다(`level`). 지어내지 않는다. */
  const worst = d.sources.reduce<string>(
    (acc, x) => (x.level === 'stale' ? 'stale' : acc === 'stale' ? acc : x.level === 'behind' ? 'behind' : acc),
    'current',
  )
  const FRESH: Record<string, string> = {current: '정상', behind: '뒤처짐', stale: '멈춤'}

  return (
    <Monitor
      insts={insts}
      asof={d.instruments[0]?.asof ?? d.today}
      generated={d.generated.slice(0, 16).replace('T', ' ')}
      freshWord={FRESH[worst] ?? worst}
      themes={sleeveData?.signals.themes ?? []}
      themeAsOf={sleeveData?.signals.themes?.[0]?.asof ?? '-'}
      signal={<SignalBlock d={sleeveData} />}
      /*  ★ 신호 이력 띠 — 5.2. 되셈 결과를 그대로 받는다(판이 다시 셈하지 않는다). */
      strip={
        <HistoryStrip
          contracts={re.contracts}
          windows={re.windows}
          history={sleeveDump?.signals.history ?? null}
          at={re.at}
          source={`${SCAN_TA_SOURCE} · ${MOMENTUM_SLEEVE_FILE}`}
        />
      }
      /*  ★ 오늘 칠 것 — 5.3. 사이징은 **엔진이 낸 `legs`** 다(화면이 밴드를 다시 안 잰다). */
      action={
        <ActionPanel
          legs={sleeveDump?.legs ?? []}
          history={sleeveDump?.signals.history ?? null}
          rows={sleeveData?.signals.rows ?? []}
          minTicket={sleeveDump?.minTicket ?? null}
          asof={sleeveDump?.asof ?? d.today}
          source={MOMENTUM_SLEEVE_FILE}
        />
      }
      /*  ★ 실행 기록 — **두 꼴이 한 판에** 선다 [OWNER 2026-12-02 5.1]:
          되셈한 줄(`재계산`·`FLIP`·`DATA` · 날짜만)과 live 줄(작업이 적은 것 · 시·분까지).
          섞이지 않게 **꼬리표와 시각 꼴**이 가르고, 정렬은 `logRows` 한 곳이 한다
          (최신 먼저이므로 같은 날의 live 줄이 되셈 줄 **위**에 선다 = 「append after」).
          ⚠ live 파일이 없어도 되셈 줄이 있으므로 판이 빈 상태로 서지 않는다 — 그 사실은
            판의 ⓘ 가 적는다(지어낸 사건이 아니라 **되셈한 줄**이다). */
      runEvents={[...re.events, ...(readScanTaRuns()?.events ?? [])]}
      runSource={SCAN_TA_RUNS_SOURCE}
      runHow={SCAN_TA_RUNS_HOW}
    />
  )
}
