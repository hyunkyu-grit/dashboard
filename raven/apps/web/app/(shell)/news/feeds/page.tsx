import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { MISSING, todayStamp } from '@/lib/format'
import { GLOBAL_SOURCE, countryKo, dayInventory, feedOk, readGlobalDay } from '../_data'
import { MetaRow } from '../_parts'

/* 뉴스 › 피드 — **수집기가 어디서 받아오고 어디가 막혔나.**
 *
 * 2026-11-09 에 두 화면에서 모였다([OWNER] 「**창에서 스크롤하는거 싫은데** … 상단탭이나
 * 좌측탭에 **양을 늘리면 그만임**」):
 *   · 피드 생사 + 막힌 까닭 — `news/live`(1,601px 넘침)에서 왔다
 *   · 날짜별 수집물 재고 — `news/archive`(2,981px 넘침)의 **접힌 원장**이었다
 * 둘이 한 질문이다 — 「수집이 돌고 있나」. 원장을 「접거나 **다른 화면으로**」가
 * `rules/frontend.md` §세 층의 말이고, 여기서는 **다른 화면**을 골랐다 ⇒ 접기를 폈다.
 *
 * ★ **피드 상태 글자는 수집기가 적은 그대로다.** 우리가 고쳐 적으면 새 상태가 생겼을 때
 *   조용히 정상으로 읽힌다. 준 것과 남긴 것을 따로 두는 까닭도 같다: 50건을 받아 0건을
 *   남긴 피드는 죽은 것이 아니라 그날 걸릴 기사가 없던 것이다.
 * ★ 실패한 피드의 까닭은 **글자째** 보인다 — 자르면 어디서 막혔는지 사라진다.
 * ★ 재고의 `-` 는 **그날 파일 없음**이고 0 이 아니다.
 */

export const dynamic = 'force-dynamic'

/** 피드 표에 적는 글자. 원천이 `OK`·`실패`·`얼어붙음` 으로 주므로 **번역하지 않는다.** */
const FEED_HEAD = ['나라', '매체', '섹션', '준 것', '남긴 것', '상태', '가장 새 글', '적어 둔 것']

export default async function NewsFeedsPage() {
  const { stamp } = todayStamp()
  const day = readGlobalDay(stamp)
  const days = dayInventory()
  const bad = day ? day.raw.feeds.filter((f) => !feedOk(f)) : []

  return (
    <PanelGrid rows={2}>
      {/* ── 피드 생사 ─────────────────────────────────────────────────────── */}
      <Panel
        title="피드 — 어디서 받아왔나"
        /* 파일 이름만 — 경로째면 머리(높이 고정)에서 접혀 삐져나온다(2026-11-11 글자 가드 `news/live` 와 같은 자리). */
        source={
          day
            ? `${day.file.split('/').pop()} · feeds ${day.raw.feeds.length} · 막힘 ${bad.length}`
            : GLOBAL_SOURCE
        }
        status={!day ? 'empty' : bad.length > 0 ? 'partial' : 'live'}
      >
        {!day ? (
          <EmptyState kind="source-down" what="피드 생사" source={GLOBAL_SOURCE} />
        ) : (
          <div className="flex flex-col gap-2">
            <table className="sr-table">
              <thead>
                <tr>
                  {FEED_HEAD.map((h) => (
                    <th key={h} className={h === '준 것' || h === '남긴 것' ? 'sr-num' : undefined}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {day.raw.feeds.map((f) => (
                  <tr key={`${f.cc}-${f.media}-${f.section}`}>
                    <td>{countryKo(f.cc)}</td>
                    <td>{f.media}</td>
                    <td>{f.section}</td>
                    {/* 준 것·남긴 것은 **수준**이다 — 색을 입히지 않는다. */}
                    <td className="sr-num">{f.n}</td>
                    <td className="sr-num">{f.kept}</td>
                    <td className={feedOk(f) ? undefined : 'text-[var(--color-fg)]'}>{f.state}</td>
                    <td className="sr-tnum">
                      {f.newest ?? <span className="text-[var(--color-fg-muted)]">{MISSING}</span>}
                    </td>
                    <td className="text-[var(--color-fg-muted)]">{f.note || MISSING}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {/* 표 칸은 줄바꿈이 안 되므로 막힌 까닭은 목록으로 따로 둔다. */}
            {bad.length > 0 && (
              <ul className="flex flex-col gap-1">
                {bad.map((f) => (
                  <li key={`bad-${f.cc}-${f.media}-${f.section}`} className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-strong">
                      {f.state} · {f.media} {f.section}
                    </span>
                    <span className="text-label sr-mono text-[var(--color-fg-muted)]">{f.url}</span>
                    <span className="text-label text-[var(--color-fg-muted)]">
                      {f.note || '적어 둔 까닭 없음'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Panel>

      {/* ── 날짜별 수집물 재고 ─────────────────────────────────────────────── */}
      <Panel
        title="날짜별 수집물 — 어느 날이 남아 있나"
        source={`imx-brief data/<YYYYMMDD> · 폴더 ${days.length}`}
        status={days.length === 0 ? 'empty' : 'partial'}
      >
        {days.length === 0 ? (
          <EmptyState kind="source-down" what="수집물 폴더" source="imx-brief data/<YYYYMMDD>" />
        ) : (
          <div className="flex flex-col gap-2">
            <MetaRow items={[`${MISSING} = 파일 없음 · 0 아님`]} />
            <table className="sr-table">
              <thead>
                <tr>
                  <th>날</th>
                  <th className="sr-num">받은 기사</th>
                  <th className="sr-num">관련</th>
                  <th className="sr-num">번역됨</th>
                  <th>아침 브리프</th>
                </tr>
              </thead>
              <tbody>
                {days.map((d) => (
                  <tr key={d.stamp}>
                    <td className="sr-tnum">{d.stamp}</td>
                    <td className="sr-num">
                      {d.items ?? <span className="text-[var(--color-fg-muted)]">{MISSING}</span>}
                    </td>
                    <td className="sr-num">
                      {d.relevant ?? <span className="text-[var(--color-fg-muted)]">{MISSING}</span>}
                    </td>
                    <td className="sr-num">
                      {d.translated ?? <span className="text-[var(--color-fg-muted)]">{MISSING}</span>}
                    </td>
                    <td>{d.brief ? '있음' : '없음'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </PanelGrid>
  )
}
