/* 부호 공간과 50/50 — **Momentum 화면의 산수는 이 파일 하나다.**
 *
 * ★★★ **왜 생겼나 (2026-12-02 · 레인 B).** 「부호」라는 한 머리글 아래에 **다른 두 부호
 *   공간**이 서 있었고 말풍선 글자는 하나였다. 실측:
 *
 *     `signals.rows[].cells[].rate` · `compositeRate` · `macroRate`   ← **금리 공간**
 *     `signals.themes[].sign` · `macroSign`                           ← **신호 공간**
 *
 *   둘은 **서로 부호가 반대다**(`sauron-v2 backend/app/sleeve.py:166` — `"rate": -signal`,
 *   주석 「화면이 칠할 값은 **금리** 방향이다」). 실측 대사: 테마 넷의 부호 평균
 *   `(−1 −1 +1 −1)/4 = −0.5` = `macroSign` **−0.5** ↔ `macroRate` **+0.5**.
 *   그런데 화면은 `macroRate`(+0.500)를 그리면서 테마 표와 **같은 말풍선**
 *   (「+1 이 리시브」)을 달고 있었다 ⇒ 신호 표에서 그 글자가 **뒤집혀 있었다.**
 *
 * ⇒ 그래서 수를 **낱말로** 적는다. 낱말로 적으면 공간을 틀리게 매핑할 **수가 없다** —
 *   매핑이 이 파일의 두 함수에만 있고, 수는 말풍선이 그대로 말한다.
 *
 * ── 부호의 뜻 ────────────────────────────────────────────────────────────────
 *   금리 공간: 음수 = 금리 내림 = **리시브** · 양수 = 금리 오름 = **페이**
 *   신호 공간: 양수 = **리시브** · 음수 = **페이**  (v2 계열이 −bp 라 부호가 뒤집힌다)
 *
 * ★ 이 낱말들은 **방향이지 좋/나쁨이 아니다** — [OWNER] 「리시브냐 페이냐」는 수취·지급의
 *   방향이고 `good:'none'` 이다. ⇒ 색을 안 입힌다(`CLAUDE.md` 「좋/나쁨 색은 «변화분»에만」).
 */

/** 못 잰 칸의 글자 — `lib/format.ts::MISSING` 과 **같은 글자**여야 한다. */
import {MISSING} from '@/lib/format'

/** 50/50 — 가중은 **판 제목이 적는 수**이고 `sleeve.py:257` 의 정의와 같다. */
export const BLEND_WEIGHT = 0.5

/** 부호 낱말 셋. 0 은 「중립」이다 — **「모름」이 아니다**(0 과 못 잼을 섞지 않는다). */
export type SignWord = '리시브' | '페이' | '중립' | typeof MISSING

/** **금리 공간**의 부호 → 낱말. 음수가 리시브다. */
export function rateWord(v: number | null | undefined): SignWord {
  if (v == null || Number.isNaN(v)) return MISSING
  return v < 0 ? '리시브' : v > 0 ? '페이' : '중립'
}

/** **신호 공간**의 부호 → 낱말. 양수가 리시브다. */
export function signalWord(v: number | null | undefined): SignWord {
  if (v == null || Number.isNaN(v)) return MISSING
  return v > 0 ? '리시브' : v < 0 ? '페이' : '중립'
}

/** 국면이 언제부터인가 — 시작한 날과 그 뒤 **거래일** 수. */
export type Since = {day: string; days: number; word: 'buy' | 'sell'}

/**
 * **국면 시작** — `MomView.regime`(SMA20 > SMA200 이면 `buy`)이 마지막으로 바뀐 날.
 *
 * ★★★ **「상태(매수 N/3) 가 시작된 날」이 아니다.** 그 물음은 **창고가 못 답한다** —
 *   `MomView` 는 `sma20`·`sma200` 만 배열로 주고 **SMA 60 이력이 없어** 과거의 세 기간
 *   신호를 되살릴 수 없다. 지어내는 대신 **창고가 답할 수 있는 물음**으로 바꿔 적고,
 *   머리글과 말풍선이 「국면」이라 적어 무엇의 시작인지 틀리게 읽히지 않게 한다.
 *
 * ★ 날수는 **거래일**이다(봉 수를 센다) — 달력일이 아니다. 두 수가 다른 것이 사실이다.
 * ⚠ 국면이 창 안에서 한 번도 안 바뀌었으면 **창의 첫날**이 아니라 `null` 이다
 *   (창이 짧아서 못 보는 것과 「그날 시작했다」는 다르다).
 */
export function regimeSince(
  regime: readonly ('buy' | 'sell' | null)[],
  dates: readonly string[],
): Since | null {
  const last = regime.length - 1
  const now = regime[last]
  if (now == null) return null
  for (let i = last; i >= 0; i--) {
    const v = regime[i]
    if (v == null) return null
    if (v !== now) {
      const at = i + 1
      return {day: dates[at] ?? '', days: last - at + 1, word: now}
    }
  }
  return null
}

/* ★★★ **`blend5050` 이 여기 있었다 — 2026-12-02 에 지웠다** [OWNER 2026-12-02 1.2]
 *   「the momentum engine publishes the blend key (same formula Lane B used, at close);
 *   scan/sleeve reads it; **remove the UI-side computation**.」
 *
 * 그 함수는 `0.5 * compositeRate + 0.5 * macroRate` 를 **화면 쪽에서** 유도했고, 머리말에
 * 까닭을 적어 뒀다 — 「상류가 그 열쇠를 **애초에 안 낸다**」. 진단은 맞았고 고칠 자리가
 * **상류**였다. 이제 엔진이 낸다:
 *
 *     sauron-v2 backend/app/sleeve.py::build_signals   (가지 `sleeve-blend-2026-12-02`)
 *       rows[].blend      신호 공간 (양수 = 리시브)
 *       rows[].blendRate  금리 공간 (음수 = 리시브)   ← 화면이 읽는 것
 *       history[]         종가 기준 **60거래일** (어제 값·변화를 다시 안 셈하게)
 *
 * ⇒ 가중 0.5/0.5 는 등록된 파라미터(`PREREG_sleeve_5050` W4)이고 **규칙이 사는 자리**가
 *   그 수를 쓴다. 화면이 같은 식을 또 들면 한 자리는 반드시 낡는다.
 * ★ `BLEND_WEIGHT` 는 **남는다** — 판 제목·말풍선이 적는 「0.5 / 0.5」라는 **글자**이고
 *   셈하는 수가 아니다(`apps/web/guards/sleeve-blend.test.ts` 가 셈이 안 돌아오는지 센다).
 * ⚠ 두 다리의 기준일이 다를 수 있다 — 가리지 않고 **부르는 쪽이 말풍선에 두 날짜를 같이**
 *   적는다(그 규율은 그대로다).
 */
