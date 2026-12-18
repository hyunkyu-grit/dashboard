import { Candles } from '@/components/charts/Candles'
import { Panel } from '@/components/Panel'
import { MISSING, level, signed, toneClass } from '@/lib/format'
import { readScanTa } from '../../(shell)/scan/_data'
import { SpecProbe } from './SpecProbe'

/* 홈 목업 — **코이핀 명세를 지켰는지 재는 장.** 2026-11-09.
 *
 * [OWNER 2026-11-09] 「이거 거의 박아놓지 그래? 근데 그전에 지금 니 말을 믿을려면
 * 이 명세대로 일단 홈화면 목업 만들어서 띄워봐」.
 *
 * ── 왜 앱 «안»인가 (따로 HTML 이 아니라) ────────────────────────────────────
 * ★★★ 목업을 따로 짓자면 색·치수를 **베껴 적어야** 하는데, 그게 바로 캐논이 막는 것이다
 *   (「문서에 hex 를 옮겨 적지 않는다 — 같은 수를 두 자리에 적으면 한 자리는 반드시 낡는다」).
 *   베낀 값으로 「명세를 지켰다」를 보이면 **증명이 아니라 그림**이다. 진짜 토큰·진짜 부품·
 *   진짜 덤프 위에 세워야 지켰는지가 드러난다. `/tokens` 가 선 자리와 같다.
 *
 * ── 왜 `(shell)` 밖인가 ─────────────────────────────────────────────────────
 * 제품 화면이 아니다. `lib/ia.ts` 에 넣으면 나브에 서고, 안 넣고 `(shell)` 안에 두면
 * `check_routes.py` 의 「나브에 안 뜨는 화면」으로 센다. 개발용 장은 `/tokens` 처럼 밖에 둔다.
 *
 * ── 이 장이 따르는 틀 ───────────────────────────────────────────────────────
 * 코이핀 **틀 ①「세 칸 틀」**(`rules/frontend.md` 의 표, 로그인 뒤 실측):
 *   왼쪽 고르는 표 · 오른쪽 위 시계열 · 오른쪽 아래 행렬 또는 순위.
 * 거기에 홈의 **세 층**(답 → 근거 → 계보)과 **한 뷰포트**를 겹친다.
 *
 * ⚠ **색만 우리 것이다** — [OWNER 2026-11-03] 「색은 우리가 맞고 … 거의 카피캣 뜬다고
 *   생각하고 복제」. 금리가 내리면 ↘ 가 초록이다(강세라 좋다).
 */

export const dynamic = 'force-dynamic'

/* 머리띠 — 스탁이지 포맷의 「글로벌 지표 띠」(`rules/frontend.md`).
   목업이라 수는 덤프에서 오는 것만 쓴다 — 지어낸 수를 띄우면 이 장이 거짓말이 된다. */
function Strip({ cells }: { cells: { label: string; value: string; d: number | null }[] }) {
  return (
    <div
      data-probe="strip"
      className="flex shrink-0 gap-2 border-b border-[var(--color-hairline)] bg-[var(--color-surface-card)] px-3 py-2"
    >
      {cells.map((c) => (
        <div key={c.label} className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-label text-[var(--color-fg-muted)]">{c.label}</span>
          <div className="flex items-baseline gap-2">
            <span className="text-stat sr-tnum">{c.value}</span>
            {/* 국채선물 **가격**이라 `good='up'` 이다 — 오르면 금리가 내려 강세다.
                기본값에 기대지 않는다(`guards/delta-good` 가 강제한다).
                ⚠ **부품 둘 중 어느 것도 못 썼다.** `DeltaCell` 은 [OWNER 2026-11-05 C3]
                  가 금지한 **글리프** 모양이라 새 파일에서 금지고(`guards/delta-shape`),
                  새 부품 `prim/Delta` 는 **레지스트리의 `Reading`** 을 받아 방향·소수를
                  거기서 가져오는데 선물 가격은 이 장에서 레지스트리 계열이 아니다.
                  ⇒ 승인된 함수(`lib/format`)로 직접 짓는다 — 색 **이름을 짓는 곳은 거기
                    한 곳**이므로 규약은 지켜지고, 글리프는 안 쓴다(C3).
                  ★ 이것이 **새 부품의 빈 자리**다: 레지스트리 밖 계열의 변화를 그릴 길이
                    아직 없다. 목업이 드러낸 사실이라 적어 둔다. */}
            {c.d == null ? (
              <span className="text-label text-[var(--color-fg-muted)]">{MISSING}</span>
            ) : (
              <span className={`text-label sr-tnum ${toneClass(c.d, 'up')}`}>
                {signed(c.d, 2)}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}

export default function MockHomePage() {
  const d = readScanTa()
  const k3 = d?.instruments.find((i) => i.id === 'ktb3') ?? null
  const k10 = d?.instruments.find((i) => i.id === 'ktb10') ?? null

  if (!d || !k3) {
    return (
      <main className="p-3">
        <p className="text-body">덤프 없음 — `python scripts/dump_scan_ta.py --write`</p>
      </main>
    )
  }

  /* 전일 대비는 **덤프의 봉**에서 센다(종가 − 전 종가). 화면이 셈하는 것이 아니라
     자료가 들고 있는 두 수의 차이고, 집계가 아니라 자리계산이다. */
  const d1 = (x: { ohlc: { bars: (number | null)[][] } } | null) => {
    const b = x?.ohlc.bars ?? []
    const now = b[b.length - 1]?.[3]
    const prev = b[b.length - 2]?.[3]
    return now != null && prev != null ? now - prev : null
  }

  const cells = [
    { label: '국채선물 3년', value: level(k3.close, 2), d: d1(k3) },
    { label: '국채선물 10년', value: level(k10?.close, 2), d: d1(k10) },
    { label: '3년 내재수익률', value: `${level(k3.y, 3)}%`, d: null },
    { label: '10년 내재수익률', value: `${level(k10?.y, 3)}%`, d: null },
    { label: '관측', value: `${k3.obs}일`, d: null },
  ]

  /* 왼쪽 고르는 표 — 코이핀 틀 ① 의 왼쪽 칸. 지표 열둘을 묶음별로 세운다. */
  const fams = k3.families.slice(0, 12)

  return (
    /* ① 바깥이 뷰포트다 — `overflow-hidden` 이라 창이 굴러갈 자리가 없다(`Shell` 과 같은 규율). */
    <main data-probe="shell" className="flex h-dvh flex-col overflow-hidden bg-[var(--color-bg)]">
      <Strip cells={cells} />

      {/* ② 가운데가 남는 높이를 다 가진다 — `min-h-0` 이 없으면 자식이 내용만큼 자라 ①을 뚫는다. */}
      <div className="flex min-h-0 flex-1 gap-2 p-2">
        {/* 왼쪽 — 고르는 표. 코이핀은 여기서 계열을 고르고 오른쪽이 바뀐다.
            ⚠ 폭을 **px 로 박지 않는다**(램프 밖 수가 된다) — 비율로 준다. */}
        <div className="grid min-h-0 min-w-0" style={{ flexGrow: 1 }}>
          <Panel title="지표" source={`${k3.asof} · ${fams.length}종`} fill>
            <table className="sr-table">
              <thead>
                <tr>
                  <th>지표</th>
                  <th className="sr-num">3년</th>
                  <th className="sr-num">10년</th>
                </tr>
              </thead>
              <tbody>
                {fams.map((f) => {
                  const m3 = f.members.find((m) => m.key === f.headline)
                  const m10 = k10?.families
                    .find((x) => x.id === f.id)
                    ?.members.find((m) => m.key === f.headline)
                  return (
                    <tr key={f.id}>
                      <td>{f.label}</td>
                      {/* 지표값은 **좋/나쁨이 없다** — 이격·RSI 는 싸냐 비싸냐라
                          `good='none'` 이고 색을 안 입힌다(캐논). */}
                      <td className="sr-num sr-tnum">{m3 ? level(m3.value, m3.digits) : MISSING}</td>
                      <td className="sr-num sr-tnum">
                        {m10 ? level(m10.value, m10.digits) : MISSING}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </Panel>
        </div>

        {/* 오른쪽 — 위가 시계열(그림이 가장 큰 칸), 아래가 대조표. */}
        <div className="flex min-h-0 min-w-0 flex-col gap-2" style={{ flexGrow: 3 }}>
          {/* ★ 비율을 **코이핀 수로 선언한다** — 57 : 43. 그러면 프로브가 재는 것은
              「내가 적은 수」가 아니라 「틈·안쪽 여백을 먹고도 그 비율이 남았나」다.
              여백이 비율을 갉아먹는 것이 실제로 자주 나는 결함이다. */}
          {/* ⚠ `flexBasis: 0` 이 **있어야** 비율이 비율이다. 기본값(`auto`)이면 바탕이
              내용 높이라 `flexGrow` 는 «남는 자리»만 나눈다 — 첫 판이 그래서 57 을 적고
              **73.3%** 가 나왔다(프로브가 잡았다). 적은 수와 그려진 수가 다른 전형이다. */}
          <div
            data-probe="fig"
            className="grid min-h-0 min-w-0"
            style={{ flexGrow: 57, flexBasis: 0 }}
          >
            <Panel
              title="국채선물 3년 일봉"
              source={`${k3.table} · ${k3.ohlc.from}~${k3.ohlc.asof} · ${k3.ohlc.window}거래일`}
              fill
            >
              <Candles
                label="국채선물 3년"
                dates={k3.ohlc.dates}
                bars={k3.ohlc.bars}
                order={k3.ohlc.order}
              />
            </Panel>
          </div>

          {/* 아래 — 명세 대조. 이 장의 요점이다: 「그렇게 보인다」가 아니라 **잰 수**. */}
          <div className="grid min-h-0 min-w-0" style={{ flexGrow: 43, flexBasis: 0 }}>
            <Panel
              title="명세 대조 — 브라우저가 잰다"
              source="목표는 전부 리포 안의 실측에서 온다 · 여기서 지어낸 수 0"
              fill
            >
              <SpecProbe />
            </Panel>
          </div>
        </div>
      </div>
    </main>
  )
}
