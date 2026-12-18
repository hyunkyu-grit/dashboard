import type {CalDay, CalItem, CalWeek} from './_WeekCal'

/* **이번 주**의 월~금 다섯 칸을 짓는다 — **세 탭이 같이 쓴다**.
 *
 * 승인 목업 `CAL_Week` 「This Week」· `CAL_Mof` 「MOEF Operations」· `CAL_Bok`
 * 「BOK Operations」가 **같은 격자**다.
 * ⚠ **줄이 둘에서 하나로 줄었다** [OWNER 2026-12-02 3.1] 「Remove the 다음 주 row on all
 *   three tabs; this week only (월~금). Drop the row-label column if it is the only row.
 *   Give freed height to panels below.」 — 12-02 10:00 의 이 지시가 같은 날 아침의
 *   「rows 이번 주 / 다음 주」보다 **늦다**(`OWNER_RULES` §0 선후). 그리고 그 지시는
 *   [OWNER 2026-11-04] 「한 주가 한 화면 · 밑에 내릴 필요도 없어」와 **다시 같아졌다**.
 *
 * ★ **주는 월요일로 묶는다.** 달로 묶으면 한 주가 두 달에 걸칠 때 칸이 쪼개진다
 *   (`lib/calendar.ts::weeklyAbsorb` 가 같은 까닭으로 `mondayOf` 를 쓴다).
 * ★ **주말을 안 세운다** — 국고·한은 운영과 국내 지표가 평일에만 선다. 토·일 칸을 두면
 *   격자의 2/7 이 영영 빈다(목업 셋 다 닷새다).
 * ⚠ 항목이 **없는 날도 칸이 선다**(목업의 `11-23` 이 그렇다) — 날짜 줄만 있는 빈 칸이다.
 *   그 칸을 빼면 요일이 어긋나 「수요일에 입찰」이 화요일 자리에 선다. 칸은 **제 내용만큼
 *   높으므로**(`_WeekCal` 의 ★) 빈 날이 큰 회색 블록이 되지 않는다.
 */

/** 하루를 더한 `YYYY-MM-DD`. */
function addDays(iso: string, n: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
}

/** 그 날이 든 주의 **월요일**. 일요일은 **앞 주**로 본다(ISO 주). */
export function mondayOf(iso: string): string {
  const dow = new Date(`${iso}T00:00:00Z`).getUTCDay()
  return addDays(iso, -((dow === 0 ? 7 : dow) - 1))
}

/** `2026-11-24` → `11-24` — 날 칸의 머리. */
export function md(iso: string): string {
  return iso.slice(5)
}

/** 날짜가 붙은 항목 하나. 같은 날에 여럿이면 칸에 쌓인다. */
export type DatedItem = {date: string; item: CalItem}

/**
 * 한 주 × 닷새 칸 — 항목을 날짜로 꽂는다.
 *
 * ★ 창 밖(지난 주·다음 주)의 항목은 **버린다** — 이 판의 물음이 「이번 주에 무엇이
 *   있나」이고, 밖의 것을 칸 없이 들고 있으면 수가 안 맞는 것처럼 보인다.
 * ★ **오늘 강조는 여기서 정한다** — 세 탭이 이 함수를 지나므로 강조가 하나다.
 * ⚠ 이름이 `thisWeek` 가 아니다 — `cal/bok/page.tsx` 에 같은 이름의 지역 변수
 *   (`WeekAbsorb`)가 이미 있다. 이름이 겹치면 **조용히 그것을 부른다**.
 * ⚠ 돌려주는 것은 **길이 1 인 배열**이다 — `WeekCal` 의 자료 꼴(`CalWeek[]`)을 안 바꾼다.
 *   줄이 하나면 그 부품이 **이름표 칸을 안 세운다**(거기 적힌 ★).
 */
export function weekGrid(todayIso: string, items: readonly DatedItem[]): CalWeek[] {
  const mon = mondayOf(todayIso)
  const byDate = new Map<string, CalItem[]>()
  for (const c of items) {
    const xs = byDate.get(c.date) ?? []
    xs.push(c.item)
    byDate.set(c.date, xs)
  }
  const week = (start: string, rel: string): CalWeek => {
    const days: CalDay[] = []
    for (let i = 0; i < 5; i++) {
      const date = addDays(start, i)
      days.push({
        date,
        md: md(date),
        isToday: date === todayIso,
        items: byDate.get(date) ?? [],
      })
    }
    return {rel, days}
  }
  return [week(mon, '이번 주')]
}

/** 억원 → `2.4조` 꼴. `null` 이면 `null`(칸에 `n/a` 가 선다 — 0 이 아니다). */
export function joText(eok: number | null | undefined): string | null {
  if (eok == null || !Number.isFinite(eok)) return null
  return `${(eok / 10_000).toFixed(1)}조`
}
