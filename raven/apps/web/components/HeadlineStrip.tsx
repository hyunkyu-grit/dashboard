import { DeltaCell } from '@/components/DeltaCell'
import type { Headline } from '@/lib/curve'
import { bp, level as fmtLevel, MISSING, rate } from '@/lib/format'

/** 수준의 글자 — [OWNER 2026-11-03] 수 표기 규칙.
 *
 * `fmt` 를 **안 적은 칸은 글자가 한 자도 안 바뀐다**(예전 고정 자리 그대로). 한꺼번에
 * 바꾸지 않는 까닭: 이 띠를 쓰는 화면이 열여섯이고 대부분 다른 레인의 것이라, 규칙을
 * 통째로 갈면 그 레인들이 모르는 사이에 글자가 바뀐다. 칸이 **스스로 규칙을 말할 때만**
 * 새 규칙을 쓴다. 옮길 자리 목록은 이 레인의 보고에 있다. */
function levelText(h: Headline): string {
  /* 못 잰 칸의 글자는 `lib/format.ts` 의 `MISSING` 하나다(2026-11-03 · 코이핀 복제). */
  if (h.level == null) return MISSING
  if (h.fmt === 'rate') return rate(h.level)
  if (h.fmt === 'bp') return bp(h.level)
  return fmtLevel(h.level, h.digits)
}

/* 화면 머리의 큰 수 — 한 화면이 답하는 질문을 세 칸으로.
 *
 * 생김새는 [OWNER 2026-11-02] 「강약조절은 Balyasny 랑 동일하게」. 그쪽을 실측해 보니
 * 위계를 만드는 수단이 **크기와 중량이 벌어지는 폭**이지 색도, 테두리도, 카드도 아니었다
 * (본문 15px/400 옆에 표제 64px/700 · 한 면에 글자색 둘 · 강조색은 2~3%).
 * 그래서 여기도 그 방법만 가져온다:
 *   · 칸을 카드로 만들지 않는다 — 테두리도 그림자도 없다. **면 하나에 간격으로** 나눈다.
 *   · 글자색은 둘뿐이다 — 눈썹은 muted, 수는 잉크.
 *   · 크기는 24px/700 대 11px/600 으로 벌린다.
 * 크기 자체는 Balyasny 를 안 따른다. 그쪽은 데스크가 아니고, 22/26px 행은 따로 잰 수다.
 *
 * 캐논:
 *   · **수준에는 색이 없다.** 색은 변화의 것이고, 변화는 `DeltaCell` 이 그린다.
 *   · 단위는 숫자에 붙이지 않고 옆에 둔다 — 열로 설 때 숫자만 정렬되어야 한다.
 *   · 「0」과 「아직 못 잰다」는 다르다. 수준이 `null` 이면 가운뎃점이고 0.000 이 아니다.
 */
export function HeadlineStrip({
  items,
  wrap = false,
}: {
  items: Headline[]
  /**
   * **칸마다 제 상자**로 서고 좁아지면 접힌다 — 브리핑 두 판의 요약 카드 셋이 이 모양이다.
   *
   * [OWNER 2026-11-04 명세] 「3 summary cards: `grid-template-columns: repeat(auto-fit,
   * minmax(min(100%, 280px), 1fr))`」. 기본(`false`)은 한 상자에 머리카락선으로 가른
   * 코이핀식 값 띠이고, 그건 **창이 안 접히는** 화면의 모양이다.
   *
   * ★ 왜 새 부품을 안 짓나: 수 서식 규칙(`fmt`·`digits`)과 변화 칸이 **여기** 있다.
   *   베껴 가면 같은 수가 두 자리에서 다르게 찍힌다 — 이 리포가 네 번 겪은 병이다.
   */
  wrap?: boolean
}) {
  if (wrap) {
    return (
      <div className="brief-cards">
        {items.map((h) => (
          <div
            key={h.key}
            className="bg-card rounded-panel flex min-w-0 flex-col gap-0.5 border border-[var(--color-hairline)] px-3 py-2"
          >
            <div className="sr-eyebrow">{h.eyebrow}</div>
            <div className="flex items-baseline gap-1">
              <span className="text-stat-lg sr-tnum text-[var(--color-fg)]">{levelText(h)}</span>
              <span className="text-label text-[var(--color-fg-muted)]">{h.unit}</span>
            </div>
            <div className="text-body">
              <DeltaCell
                delta={h.d1}
                good={h.good}
                digits={h.dDigits ?? (h.digits === 0 ? 0 : 1)}
              />
            </div>
          </div>
        ))}
      </div>
    )
  }
  return (
    /* ★ 칸이 폭을 **나눠 가진다**(`flex-1 basis-0`). 자연폭으로 두면 왼쪽에 몰리고 오른쪽
       550px 가 빈다(1440 실측). 칸 사이는 세로 머리카락선 — Koyfin 의 값 띠가 그 모양이다. */
    <div className="bg-card rounded-panel flex gap-4 px-4 py-3">
      {items.map((h) => (
        <div
          key={h.key}
          className="flex min-w-0 flex-1 basis-0 flex-col gap-0.5 border-l border-[var(--color-hairline)] pl-4 first:border-l-0 first:pl-0"
        >
          <div className="sr-eyebrow">{h.eyebrow}</div>
          <div className="flex items-baseline gap-1">
            {/* 수준은 잉크. `text-stat-lg` 가 24px/700 이다 — 램프 밖 수를 적지 않는다. */}
            <span className="text-stat-lg sr-tnum text-[var(--color-fg)]">{levelText(h)}</span>
            <span className="text-label text-[var(--color-fg-muted)]">{h.unit}</span>
          </div>
          <div className="text-body">
            {/* 자리 수를 «반드시» 넘긴다 — 기본값 1 이 계약 수를 `7,992.0` 으로 만든다. */}
            <DeltaCell
              delta={h.d1}
              good={h.good}
              digits={h.dDigits ?? (h.digits === 0 ? 0 : 1)}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
