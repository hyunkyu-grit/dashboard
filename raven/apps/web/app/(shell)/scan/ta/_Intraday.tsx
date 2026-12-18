/*  ★ 2026-11-12 [OWNER §0 ③] 탐색 10 → 4 — 이 파일은 옛 `scan/intraday` 의 몸통을 **그대로**
    옮긴 것이다(지우기이지 짓기가 아니다). 옛 주소는 307 로 여기 온다. */
import { Candles } from '@/components/charts/Candles'
import { EmptyState } from '@/components/EmptyState'
import { HeadlineStrip } from '@/components/HeadlineStrip'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { signed } from '@/lib/format'
/* ⚠ 셈(`@/lib/scan`)을 **직접 부르지 않는다** — `guards/calc-import.test.ts` ②가 「새 파일의
   허용량은 0」이다. 창구는 `scan/_data` 다(그 파일 머리 ★). */
import {
  GOOD,
  readScanIntraday,
  SCAN_INTRADAY_HOW,
  SCAN_INTRADAY_SOURCE,
  stalest,
  statusOf,
} from '../_data'

/* 탐색 › 분봉 — **장중에 무엇이 어떻게 움직였나.**
 *
 * ── 왜 `scan/bars`(일봉) 와 다른 화면인가 ─────────────────────────────────────
 * [OWNER 2026-11-09] OHLC 박자는 「**일봉 + 1분봉까지**」다. 같은 묶음(`scan`)에 두지만
 * **다른 화면**이다. 까닭 둘:
 *   ① **창은 안 구른다** [OWNER 2026-11-09] 「창에서 스크롤하는거 싫은데 … 상단탭에 양을
 *      늘리면 그만임」. 일봉 화면은 이미 띠 + 전폭 패널 **둘**로 한 뷰포트를 채운다
 *      (`scan/bars` 머리: 3년과 10년을 한 축에 겹치면 103 대 109 라 한쪽이 납작해져 각자
 *      한 줄을 받는다). 분봉 둘을 얹으면 그 화면이 넘친다 ⇒ **화면을 늘린다.**
 *   ② **같은 지표를 분봉으로 재면 다른 수가 나온다**(`ia.ts` 의 그 경고가 이 자리다).
 *      섞으면 트레이더가 두 패널의 수를 더해 틀린 수를 얻는데 화면이 까닭을 안 준다.
 *
 * ── 화면이 말해야 하는 사실 — **거래량이 일봉과 다르다** ──────────────────────
 * 실측 2026-11-09: 분봉의 `max(고)`·`min(저)` 는 일봉표와 **0.0 차**인데 **거래량 합은
 * 적다**(세션마다 0 ~ −6,668계약). 분봉에 안 들어간 체결(장종료 단일가 밖 · 협의대량)이
 * 일봉에만 있다. 덤프가 세고(`volumeGap`) **패널 출처 줄이 그 수를 적는다** —
 * 「두 자리에서 수가 갈린다」를 화면이 스스로 말하는 자리다. 숨기면 다음 사람이 분봉을
 * 일봉으로 접어 쓴다.
 *
 * ── 색 ────────────────────────────────────────────────────────────────────────
 * 캔들은 **녹색·빨간색 그대로**다 [OWNER 2026-11-09] — 일봉과 같은 부품이고 같은 까닭이다
 * (국채선물은 **가격**이라 오르면 좋다 · `GOOD.price`). 거래량 막대는 **중립 한 색**이다
 * (레벨에는 좋/나쁨을 안 입힌다 — `charts/Candles.tsx` 머리 ⚠).
 *
 * ── 세션 폭 ───────────────────────────────────────────────────────────────────
 * 띠의 둘째 칸은 **그 세션의 고−저**(가격 포인트)다. `good='none'` 이다 — 폭이 큰 것이
 * 좋은지 나쁜지는 **포지션을 알아야** 말할 수 있고 화면이 지어내지 않는다.
 */


export async function IntradayPanels() {
  const d = readScanIntraday()
  if (!d) {
    return (
      <Panel title="탐색 › 분봉" status="empty">
        <EmptyState
          kind="source-down"
          what="국채선물 1분봉 — 시 · 고 · 저 · 종 과 거래량"
          source={SCAN_INTRADAY_SOURCE}
          detail={SCAN_INTRADAY_HOW}
        />
      </Panel>
    )
  }

  const worst = stalest(d.sources)
  /* 마지막 세션 = 창의 끝. 덤프가 **날짜순**으로 싣는다(`session_rows` 가 정렬한다). */
  const last = (inst: (typeof d.instruments)[number]) =>
    inst.sessions.length ? inst.sessions[inst.sessions.length - 1] : null

  const headlines = d.instruments.flatMap((i) => {
    const s = last(i)
    return [
      {
        key: `${i.id}-c`,
        eyebrow: `${i.label} 세션 종가`,
        level: s?.c ?? null,
        unit: '',
        /* 세션 안 변화 = 종 − 시. **가격**이라 오르면 좋다(`GOOD.price`) — 규약이
           「가격·순매수는 `good='up'` 을 **반드시** 적어라」고 못 박은 자리다. */
        d1: s?.c == null || s?.o == null ? null : s.c - s.o,
        good: GOOD.price,
        digits: 2,
        dDigits: 2,
      },
      {
        key: `${i.id}-range`,
        eyebrow: `${i.label} 세션 폭`,
        level: s?.range ?? null,
        unit: '',
        d1: null,
        /* 폭은 좋/나쁨이 없다 — 색을 안 입힌다(머리 §세션 폭). */
        good: GOOD.unknown,
        digits: 2,
      },
    ]
  })

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <HeadlineStrip items={headlines} />
      <div className="min-h-0 flex-1">
        <PanelGrid rows={2}>
          {d.instruments.map((inst) => {
            const b = inst.intraday
            const s = last(inst)
            /* 출처 줄에 **거래량 차**를 적는다(머리 §화면이 말해야 하는 사실).
               `null` 이면 그 날 일봉이 아직 안 찼다는 뜻이라 그 꼬리를 아예 안 붙인다 —
               「0」과 「못 잼」을 섞지 않는다. */
            const gap =
              s?.volumeGap == null
                ? ''
                : ` · 거래량 일봉 대비 ${signed(s.volumeGap)}계약`
            return (
              <Panel
                key={`${inst.id}-min`}
                /* ★ **전폭이다.** 일봉과 같은 까닭 — 1/3 폭은 오너가 코이핀을 F12 로 재서
                   센 그 35% 다(`guards/candle-koyfin.test.ts`). */
                span="full"
                fill
                title={`${inst.label} 1분봉`}
                source={`${inst.table} · ${b.from}~${b.asof} · ${b.sessions}세션 ${signed(b.window)}분${gap}`}
                status={statusOf(worst?.level)}
              >
                <Candles
                  label={`${inst.label} 1분`}
                  dates={b.dates}
                  bars={b.bars}
                  order={b.order}
                  times={b.times}
                  volume={b.volume}
                />
              </Panel>
            )
          })}
        </PanelGrid>
      </div>
    </div>
  )
}
