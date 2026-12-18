/* 다음 실행까지 — **순수 자**.
 *
 * ★★★ **예약 시각은 창고에 없다. 그러나 지어내는 것도 아니다.** 앞 판은 「예약 시각은 작업
 *   스케줄러에 있어 적지 않는다」라 적고 `Next run` 칸을 비웠다. 그 둘 사이에 세 번째 길이
 *   있다 — **리포가 그 스케줄을 등록하는 코드를 들고 있다**:
 *
 *     `apps/web/scripts/register_dump_tasks.ps1:71`  월~금
 *     `… :97,99,101`                                 08:45 · 16:10 · 22:45
 *
 *   ⇒ 그 수는 **[OWNER 2026-11-10] 「그대로」** 로 못 박힌 수이고 등록 스크립트가 정본이다.
 *     여기 적는 것은 **사본이 아니라 읽기**가 되도록 파일과 줄을 같이 적는다 — 스케줄이
 *     바뀌면 저 파일과 이 상수가 어긋나고, `guards/scan-momentum.test.ts` 가 **그 어긋남을
 *     센다**(ps1 에서 시각을 긁어 와 대사한다).
 *
 * ⚠ **휴장일은 못 뺀다** — 작업은 월~금에 돌고 공휴일 표를 안 본다(스케줄러도 안 본다).
 *   그래서 이 자도 안 본다: 화면이 말하는 것은 「**작업이 다음에 깨어나는 때**」이고
 *   「자료가 다음에 차는 때」가 아니다. 그 둘은 다른 사실이다.
 */

/** 예약 시각 — `register_dump_tasks.ps1:97,99,101`. 월~금(`:71`). */
export const DUMP_TIMES = ['08:45', '16:10', '22:45'] as const

/** 다음 실행 한 벌. 못 셈하면 `null` — 0 으로 메우지 않는다. */
export type NextRun = {
  /** `08:45` — 그 실행의 시각. */
  at: string
  /** 오늘이 아니면 며칠 뒤인가(0 = 오늘). */
  inDays: number
  /** 남은 분. */
  minutes: number
}

/** `HH:MM` → 자정부터의 분. 꼴이 아니면 `null`. */
function mins(hhmm: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm)
  if (!m) return null
  return Number(m[1]) * 60 + Number(m[2])
}

/**
 * `now` 다음에 오는 예약 실행. 월~금만 돌므로 금요일 밤이면 **월요일**이 나온다.
 *
 * ★ 같은 분이면 **다음 것**이다(이미 지난 것으로 본다) — 「0분 남음」이 영영 안 뜬다.
 */
export function nextRun(now: Date, times: readonly string[] = DUMP_TIMES): NextRun | null {
  const slots = times.map(mins).filter((x): x is number => x != null)
  if (slots.length === 0) return null
  const nowMin = now.getHours() * 60 + now.getMinutes()
  //   오늘부터 이레를 본다 — 월~금만 도므로 주말이 끼면 최대 사흘을 건너뛴다.
  for (let d = 0; d < 7; d++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d).getDay()
    if (day === 0 || day === 6) continue
    for (const s of [...slots].sort((a, b) => a - b)) {
      if (d === 0 && s <= nowMin) continue
      const hh = String(Math.floor(s / 60)).padStart(2, '0')
      const mm = String(s % 60).padStart(2, '0')
      return {at: `${hh}:${mm}`, inDays: d, minutes: d * 1440 + s - nowMin}
    }
  }
  return null
}

/** `5시간 19분` · `47분`. 날이 넘으면 날도 적는다. */
export function remainWord(minutes: number): string {
  const d = Math.floor(minutes / 1440)
  const h = Math.floor((minutes % 1440) / 60)
  const m = minutes % 60
  const parts: string[] = []
  if (d > 0) parts.push(`${d}일`)
  if (h > 0) parts.push(`${h}시간`)
  //   분은 **늘 적는다** — 「3시간」만 적으면 3시간 59분인지 3시간 0분인지 모른다.
  parts.push(`${m}분`)
  return parts.join(' ')
}
