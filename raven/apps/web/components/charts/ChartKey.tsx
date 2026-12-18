'use client'

/* 색 열쇠 — **범례를 ECharts 에서 빼내 HTML 로 옮긴 것.**
 *
 * 오너 지적: 「범례 11개가 한 줄을 다 먹는다」. ECharts 범례는 캔버스 안에 사느라
 * 그림의 높이를 **44px 나** 가져갔고(`grid.bottom`), 11칸이면 그래도 모자라 `type:'scroll'`
 * 로 잘렸다 — 잘린 범례는 「없는 계열」을 만든다.
 *
 * 코이핀 실측이 같은 문제를 이렇게 푼다: 범례를 **지울 수 있는 칩**으로 그림 **위**에 두고,
 * 선 그림에는 범례 대신 **오른쪽 끝 값 배지**를 붙인다. 칩은 캔버스 밖이라 그림의 높이를
 * 한 픽셀도 안 가져간다.
 *
 * ── 2026-11-03 복제판 — 점+글자를 **테두리 칩**으로 ──────────────────────────
 * [OWNER 2026-11-03] 「코이핀이랑 생긴 거를 거의 카피캣 뜬다고 생각하고 복제」.
 * 앞판은 **점 + 글자**였고 계열 열이면 **두 줄로 접혀** 패널마다 약 36px 를 먹었다
 * (수급 화면 패널 셋이 전부). 저쪽(`corp`·`gyld` 둘 다 **같은 모양**)을 재서 맞춘다:
 *   · 흰 알약에 1px 연회색 테두리 · 높이 **`--row-chip`(28px)**
 *     ⚠ 2026-11-12 까지 `--row-colhead` 를 썼고 이 줄은 그것을 「20px」이라 적고 있었다.
 *     그 토큰은 **표 머리 40px** 이다 — 칩이 40px 로 서 있었고, 글이 틀린 탓에 아무도
 *     그것을 결함으로 안 봤다. 값을 적을 때는 **토큰을 다시 읽어라**.
 *   · **왼쪽 끝에 세로 색 막대**가 테두리에 붙어 선다. ⚠ 인계문은 「색 네모」라 적었는데
 *     `side_by_side.png` 를 4배로 재 보니 `corp` 도 `gyld` 와 같은 **세로 막대**다 —
 *     글로 적힌 말이 아니라 **잰 것**을 따른다.
 *   · 이름 · 켠 칩에는 연회색 ×
 * ★ **한 줄로 두고 넘치면 가로로 민다.** 접으면 높이가 들쭉날쭉해져 패널 셋의 격자 줄이
 *   흔들린다 — 저쪽도 한 줄이다. 말줄임이 아니라 **스크롤**이라 글자는 한 자도 안 잘린다.
 *
 * ★ 칩은 **누를 수 있다.** 11분류가 쌓이면 하나를 빼고 보는 것이 읽는 방법이다.
 * ★ 색만으로 말하지 않는다 — 꺼진 칩은 **막대가 비고 글자가 흐려진다**(색각 이상에서도
 *   켜짐/꺼짐이 보인다).
 */

export type ChartKeyItem = {
  name: string
  color: string
  /** 토글 열쇠. 안 주면 `name` 이 열쇠다(이름이 겹칠 수 있는 곳만 준다). */
  id?: string
}

export function ChartKey({
  items,
  hidden,
  onToggle,
  note,
  wrap = false,
}: {
  items: ChartKeyItem[]
  /** 꺼진 계열의 열쇠. 비어 있으면 전부 켜짐. */
  hidden: ReadonlySet<string>
  onToggle: (key: string) => void
  /** 열쇠 오른쪽에 붙는 한 줄 — 단위·구간처럼 그림이 말 못 하는 것. */
  note?: string
  /**
   * 줄을 **접을 것인가.** 기본은 접지 않는다(한 줄 + 가로 밀기) — 범례가 그 일이다.
   *
   * ⚠ **고르개로 쓸 때는 접어야 한다.** `fx/fx` 는 통화 **스물다섯**을 칩으로 고르는데
   *   한 줄에 열이 서고 열다섯이 스크롤 뒤로 숨는다 — 범례는 「지금 그린 것」이라 숨어도
   *   되지만, 고르개가 숨으면 **고를 수 있다는 사실 자체**가 안 보인다. 둘은 같은 모양에
   *   다른 일이다. 그래서 꼭지로 가른다(부품을 둘로 가르지 않는다).
   */
  wrap?: boolean
}) {
  return (
    /* ⚠ 아래 여백(`pb-1`)을 **뗐다** — 줄 사이 8px 은 부르는 쪽의 `gap-2` 가 준다.
       둘 다 주면 12px 이 되고, 그게 실측에서 재진 「두 줄 사이 6px + 칩 패딩」의 뿌리다. */
    <div className="flex min-w-0 items-center gap-2">
      {/* 안 접으면 넘치는 만큼 **가로로 민다**(칩은 안 줄어든다). */}
      <div
        className={[
          'flex min-w-0 items-center gap-1.5',
          wrap ? 'flex-wrap' : 'flex-nowrap overflow-x-auto',
        ].join(' ')}
      >
        {items.map((it) => {
          const key = it.id ?? it.name
          const off = hidden.has(key)
          return (
            <button
              key={key}
              type="button"
              onClick={() => onToggle(key)}
              aria-pressed={!off}
              /* ★ 세로 패딩을 **뗐다**(2026-11-12). 칩이 20px 이라고 믿을 때 24 과녁을
                 맞추려고 둔 것인데, 칩은 실제로 40px 이었고 이제 **28px** 이라 그 자체로
                 24 를 넘는다. 패딩이 남아 있으면 줄 높이가 칩보다 4px 더 크다. */
              className="text-body flex shrink-0"
              style={{ color: off ? 'var(--color-fg-muted)' : 'var(--color-fg)' }}
            >
              {/* 보이는 칩 — 높이는 램프의 `--row-colhead`(코이핀 실측 ≈20px). */}
              <span
                className="rounded-control flex items-center border border-[var(--color-hairline)] whitespace-nowrap"
                style={{
                  height: 'var(--row-chip)',
                  /* 왼쪽은 **색 막대가 가장자리**라 여백이 없다 — 여백은 이름이 든다. */
                  paddingRight: 'var(--chip-pad-x)',
                  lineHeight: 1,
                }}
              >
                {/* 왼쪽 끝 세로 색 막대 — 테두리에 **붙어** 선다(저쪽과 같은 자리).
                    ★ 2026-11-04 폭 3 → **4**. 코이핀 `082311` 의 `Dow Jones ×` 칩을 1:1
                    스크린샷에서 픽셀로 셌더니 `(252,115,53)` 이 x=662~665 **4칸**이고,
                    그 왼쪽에 테두리 픽셀이 **없다**(막대가 곧 왼쪽 가장자리다 — 우리도 같다).
                    `w-1` 은 램프의 간격 4px 이라 날 치수가 하나 줄었다. */}
                <span
                  aria-hidden="true"
                  /* 막대는 칩 **높이 전체**를 지난다 — `items-center` 아래서는 `self-stretch`
                     만으로 안 늘어나므로 높이를 직접 준다. */
                  className="w-1 h-full shrink-0"
                  style={{
                    background: off ? 'transparent' : it.color,
                    boxShadow: off ? 'inset 0 0 0 1px var(--color-line-strong)' : 'none',
                  }}
                />
                <span
                  className="flex items-center"
                  style={{ paddingLeft: 'var(--chip-pad-x)' }}
                >
                  {it.name}
                </span>
                {/* 켠 칩에는 ×(끄기) — 저쪽과 같은 자리다. 칩 전체가 토글이라 ×는 표시다. */}
                {off ? null : (
                  <span
                    aria-hidden="true"
                    /* × 는 **고정 과녁**(16px)이고 이름과 6px 띄운다 — 명세 §2. */
                    className="ml-1.5 flex shrink-0 items-center justify-center text-[var(--color-fg-muted)]"
                    style={{ width: 'var(--chip-close)', height: 'var(--chip-close)' }}
                  >
                    ×
                  </span>
                )}
              </span>
            </button>
          )
        })}
      </div>
      {note && (
        <span className="text-legal shrink-0 text-[var(--color-fg-muted)]">{note}</span>
      )}
    </div>
  )
}
