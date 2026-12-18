'use client'

import { useId, useState } from 'react'

/* 탭 — **길이를 가르는 연장**이다.
 *
 * 왜 있나: 브리핑은 길어진다. 본보기(장전 판)도 야간 블록을 탭 다섯으로 가르고, 우리 쪽
 * 검사(`tools/check_routes.py --layout`)는 **3,000px 를 넘으면 경고**한다. 패널을 세로로
 * 쌓으면 「오늘」이 한 화면에 한 질문을 답하는 화면이 아니라 두루마리가 된다.
 *
 * ★ 안 고른 탭은 `hidden` 으로 둔다 — `display:none` 이라 **문서 높이에 안 더해진다**.
 *   그래서 탭으로 가르는 것이 길이 검사에 실제로 듣는다(숨겨도 Ctrl+F 는 못 찾지만, 접는
 *   `<Panel fold>` 와 달리 여기 드는 것은 **계보가 아니라 내용**이라 그 대가를 받는다).
 *
 * ★ 왜 라우트가 아닌가: `lib/ia.ts` 가 라우트 정본이고 그 파일은 이 세션 소유가 아니다.
 *   `page.tsx` 를 더하면 `check_routes.py` 가 **「나브에 안 뜨는 화면」으로 센다**(실패로
 *   센다 — orphan 은 bad 와 같이 더해진다). 그래서 탭은 한 라우트 안의 상태다.
 *
 * ★ `<button>` 이다. `div` + onClick 으로 만들면 탭이 키보드에서 사라진다.
 */
/* `right` — **고른 판의 머리표를 탭과 «같은 줄»에 세운다.**
 *
 * 실측(2026-11-03, 1440): 판 전환 탭 줄이 1240px 폭에 두 글자짜리 탭 둘만 두고 32px 를
 * 통째로 먹었고, 바로 아래 줄이 다시 머리표(시각·기준일·읽는 시간)였다. 머리가 세 줄이면
 * 첫 수가 화면 아래로 밀린다. 둘을 한 줄로 합치면 줄 하나(44px)가 돌아오고 빈 오른쪽이 찬다.
 * 판마다 기준일이 다르므로 `right` 는 **고른 판의 것**만 그린다. */
export type Pane = { id: string; label: string; node: React.ReactNode; right?: React.ReactNode }

export function Tabs({
  panes,
  label,
  initial,
  fill = false,
}: {
  panes: Pane[]
  /**
   * **고른 판이 남은 높이를 받는다.** 안에 선 것이 「높이를 받아야」 그려지는 물건일 때 켠다.
   *
   * ⛔ 왜 필요한가(실측 2026-11-04, 브리핑 레인): 이 부품의 뿌리와 판 상자에 높이가 없어서
   *   `height:100%` 로 선 3열 틀이 **내용 높이**로 섰다. 화면 아래 30%가 통째로 비고 그림이
   *   최솟값 88px 로 쪼그라들었는데 — **자가 「빈 바닥 0」으로 통과시켰다**(틀 «안에서»
   *   쟀으므로). 높이 사슬은 한 칸만 끊겨도 끝까지 안 내려간다.
   * ⚠ 표만 든 판에는 켜지 마라. 표는 내용 높이로 서야 짧은 표가 안 늘어난다.
   */
  fill?: boolean
  /** 이 탭 묶음이 무엇을 고르는 것인지 — 스크린리더가 읽는다. */
  label: string
  initial?: string
}) {
  const base = useId()
  const first = panes[0]?.id ?? ''
  const [on, setOn] = useState(initial && panes.some((p) => p.id === initial) ? initial : first)

  return (
    <div className={`flex min-w-0 flex-col gap-3 ${fill ? 'h-full min-h-0' : ''}`}>
      <div
        role="tablist"
        aria-label={label}
        className="rounded-panel flex min-w-0 shrink-0 items-stretch gap-0 overflow-x-auto border border-[var(--color-hairline)] bg-card px-1"
        style={{ height: 'var(--row-control)' }}
      >
        {panes.map((p) => {
          const sel = p.id === on
          return (
            <button
              key={p.id}
              type="button"
              role="tab"
              id={`${base}-t-${p.id}`}
              aria-selected={sel}
              aria-controls={`${base}-p-${p.id}`}
              onClick={() => setOn(p.id)}
              className={[
                'text-strong flex items-center whitespace-nowrap px-3',
                sel
                  ? 'border-b-2 border-[var(--color-accent)] text-[var(--color-fg)]'
                  : 'text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]',
              ].join(' ')}
            >
              {p.label}
            </button>
          )
        })}
        {panes.find((p) => p.id === on)?.right ? (
          <div className="ml-auto flex min-w-0 items-center gap-2 pr-2 pl-3">
            {panes.find((p) => p.id === on)?.right}
          </div>
        ) : null}
      </div>

      {panes.map((p) => (
        <div
          key={p.id}
          role="tabpanel"
          id={`${base}-p-${p.id}`}
          aria-labelledby={`${base}-t-${p.id}`}
          hidden={p.id !== on}
          className={`flex min-w-0 flex-col gap-3 ${fill ? 'min-h-0 flex-1' : ''}`}
        >
          {p.node}
        </div>
      ))}
    </div>
  )
}
