'use client'

import { useState } from 'react'

import { Flag } from '@/components/Flag'
import { Sheet } from '@/components/Sheet'
import { MISSING } from '@/lib/format'
import type { EconCard, EconSeries } from '@/lib/calendar'

/* 달력 카드를 **누르면 뜨는 창** — 그 지표의 과거 회차가 쭉 선다.
 *
 * [OWNER 2026-11-04] 「누르거나 어떻게 했을 때 인터랙션들도 다 있거든? 예를 들면
 * **매크로나 캘린더에서 누르면 그 과거 이력들이 쭉 나오는 거야… 창 하나가 위에 새로 떠서**」
 *
 * ══ 왜 이제야 되나 ═══════════════════════════════════════════════════════════
 * 창 부품(`components/Sheet.tsx`)은 먼저 섰지만 **띄울 과거가 없었다** — 달력 덤프가
 * ±7일 69건뿐이었다. 2026-11-04 에 수집 레인이 22달(5,449행)로 백필했고 계열 **64개**가
 * 생겼다. 그 레인이 찾은 함정 둘을 여기 적어 둔다. 둘 다 조용한 종류다:
 *   ① **`eventId` 는 계열 번호가 아니라 «회차» 번호다.** 미 실업수당: 10-15=558719 ·
 *      10-22=559167 · 10-29=559749. 그걸로 묶으면 모든 묶음이 한 회차가 되고, 화면에서
 *      그 결함은 「아직 안 쌓였다」와 구별이 안 된다. 열쇠는 `source|cc|접미 뗀 이름` 이고
 *      **덤프가 짓는다**(`card.seriesKey`).
 *   ② Investing 이 **200행에서 꼬리를 조용히 자른다.** 원천 문서에 「상한 없음」이라
 *      적혀 있었고 그게 틀렸다 — 첫 백필이 네 조각 모두 꼬리를 잃었다.
 *
 * ══ 「97개 중 48」을 적는다 ═══════════════════════════════════════════════════
 * 덤프가 열쇠마다 회차를 **끊는다**(파일 크기). 끊었다는 사실을 숨기지 않으려고
 * `rounds`(있는 것)와 `shown`(실은 것)을 **둘 다** 싣는다 — 코이핀 `Displaying 1-9 out
 * of 101 charts` 와 같은 자리다. 수는 **덤프가 센다**(캐논 「화면은 셈하지 않는다」).
 *
 * ⚠ 계열이 없는 카드도 **누를 수 있다.** 그때 창은 「이력 미수집」을 적는다 —
 *   눌러도 아무 일이 없으면 고장과 구별이 안 된다.
 */
export function EventSheet({
  card,
  series,
  onClose,
}: {
  card: EconCard | null
  series: EconSeries | null
  onClose: () => void
}) {
  if (card == null) return null
  const cap =
    series && series.rounds > series.shown ? `${series.rounds}회 중 ${series.shown}` : null
  return (
    <Sheet
      open
      onClose={onClose}
      title={card.eventKo ?? card.event}
      source={[card.country, cap, series?.shownFrom && `${series.shownFrom} ~ ${series.shownTo}`]
        .filter(Boolean)
        .join(' · ')}
    >
      {series == null || series.points.length === 0 ? (
        /* 「이력이 0회」와 「열쇠가 안 붙었다」는 다른 사실이다 — 글자로 가른다. */
        <p className="text-body text-[var(--color-fg-muted)]">
          {card.seriesKey == null ? '이력 열쇠 없음' : '이력 미수집'}
        </p>
      ) : (
        <table className="sr-table" aria-label={`${card.event} 과거 회차`}>
          <thead>
            <tr>
              <th scope="col">
                <span className="flex items-center gap-1">
                  <Flag cc={card.cc} />
                  날짜
                </span>
              </th>
              <th className="sr-num" scope="col">
                실제
              </th>
              <th className="sr-num" scope="col">
                컨센서스
              </th>
              <th className="sr-num" scope="col">
                전기
              </th>
            </tr>
          </thead>
          <tbody>
            {series.points.map((r) => (
              <tr key={r.date}>
                <td className="sr-tnum">{r.date}</td>
                {/* 원천 글자 그대로 — 단위가 붙어 있다(`2.9%` · `676K`). 숫자로 바꾸지 않는다. */}
                <td className="sr-num">{r.actual || MISSING}</td>
                <td className="sr-num">{r.consensus || MISSING}</td>
                <td className="sr-num">{r.previous || MISSING}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Sheet>
  )
}

/** 어느 카드가 눌렸나를 들고 있는 작은 상태. 화면이 직접 `useState` 를 쓰면
 *  서버 컴포넌트에서 못 쓴다 — 이 조각이 경계를 맡는다. */
export function useEventSheet() {
  const [id, setId] = useState<string | null>(null)
  return { id, open: setId, close: () => setId(null) }
}
