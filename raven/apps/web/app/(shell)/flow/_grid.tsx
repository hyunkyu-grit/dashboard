import { Fragment } from 'react'

import { DeltaCell } from '@/components/DeltaCell'
import { PctBar } from '@/components/PctBar'
import { signed, MISSING, type Good } from '@/lib/format'

/* 수급 탭의 표 — **열 정의를 자료로 둔다.**
 *
 * 왜 있는가: `.claude/rules/frontend.md` 「디자인 시스템 — 원시형 넷에 축을 갈아 끼운다」 가
 * 2026-11-03 실측으로 「39화면이 전부 `<table>` 을 손으로 쓴다」를 적었다. 규칙 ②는
 * 「표 원시형이 생기기 전에는 `sr-table` 규약을 지키되 **열 정의를 자료로 두어라**(배열로
 * 넘기면 나중에 부품으로 옮긴다)」다. 수급 넷(장중·잔고·대차·해외)이 표를 네 번 손으로
 * 쓰면 그게 **39번 지은 것과 같은 실수**이므로, 네 화면이 이 한 자리를 같이 쓴다.
 *
 * ★★★ **`good` 을 타입이 강제한다.** `guards/delta-good` 은 「`<DeltaCell>` 에 `good=` 이
 *   적혔나」를 **글자로** 센다. 그 호출이 이 파일 한 줄로 모이면 글자 검사는 한 번만 보고
 *   지나가므로, 칸의 뜻을 적는 자리가 **열 정의**로 옮겨 간다. 그래서 `kind: 'delta'` 에는
 *   `good` 을 **필수 필드**로 박았다 — 안 적으면 `npx tsc --noEmit` 이 거부한다. 기본값에
 *   기대는 길이 없어진 것이고, grep 보다 센 강제다(가드의 글자 검사는 그대로 살아 있다).
 *
 * ★★ **레벨에는 색이 없다.** `kind: 'ink'` 와 `kind: 'delta'` 를 **타입으로** 갈라서,
 *   수준(잔량·계약수·개수)을 변화 셀에 넣는 길을 막는다. 캐논 「색은 변화분에만」.
 *
 * ★ **「0」과 「아직 못 잰다」를 섞지 않는다.** 값 함수가 `null` 을 주면 `-` 를 찍는다 —
 *   `0` 으로 메우지 않는다. `signed()` 도 `null` 에 빈 문자열을 주므로 여기서 글리프를 찍는다.
 *
 * 규약: 모든 표에 `sr-table` · 숫자 열은 `sr-num`(머리도 같은 쪽) · 기계 식별자만 `sr-mono` ·
 * 말줄임 없음 · 셀에 인라인 치수 없음.
 */

type Base = {
  /** React 키이자 열 식별자. */
  id: string
  /** 열 머리. **단위를 여기 적는다** — 셀의 숫자에 붙이지 않는다. */
  head: string
}

export type FlowCol<R> =
  /** 글자 칸. 이름·코드·구간. 색이 없다. */
  | (Base & {
      kind: 'text'
      of: (r: R) => string
      /** 기계 식별자(ISIN·코드·계열명)인가 — `sr-mono` 는 여기에만. */
      mono?: boolean
      /** 부차 정보인가 — 흐린 잉크. */
      muted?: boolean
    })
  /** 수준·개수 칸. **잉크다** — 좋/나쁨도 ↗↘ 도 없다. 음수는 `signed` 의 빼기표. */
  | (Base & {
      kind: 'ink'
      of: (r: R) => number | null
      digits?: number
      muted?: boolean
    })
  /** 변화분 칸. **`good` 이 필수다.** 색·글리프·무부호는 `DeltaCell` 이 한 벌로 준다.
   *  바탕 틴트는 **안 깐다** — 이 넷은 목록형 표이고, 틴트는 행렬의 것이다
   *  (`components/DeltaCell.tsx` 머리의 세 자리 표). */
  | (Base & {
      kind: 'delta'
      of: (r: R) => number | null
      /**
       * 이 수가 어느 쪽으로 가면 **우리에게** 좋은가. 타입이 필수로 박혀 있다.
       *   순매수·매수잔량 → `'up'` ([OWNER] 「매수에는 초록색, 매도에는 붉은색」)
       *   금리·수익률     → `'down'`
       *   대차잔량·해외 포지셔닝 → `'none'` — 우리 북을 모르니 판단을 지어내지 않는다
       */
      good: Good
      digits?: number
    })
  /** 분포 안의 자리. 규칙 ④ 「분포는 막대가 아니다」 — 수와 막대를 같이 준다. */
  | (Base & {
      kind: 'pct'
      of: (r: R) => number | null
      digits?: number
    })

/* 못 잰 칸의 글리프는 `lib/format.ts` 의 `MISSING` 하나다.
 *
 * ⛔ 앞 판은 여기에 `const DOT = '-'` 를 따로 두었다 — 같은 글자가 두 자리에 적혀 있었고
 *   캐논 「값은 한 곳에만」을 깼다(2026-11-03 에 레인 둘이 각자 고치다 한 행 안에서 글리프가
 *   둘이 된 일이 그 병이다). `guards/missing-glyph` 가 가운뎃점만 잡으므로 `-` 중복은
 *   검사에 안 걸린다 — 걸리지 않는 중복이라 손으로 지운다.
 * ⚠ 0 이 아니다 — 0 은 「샀다 판 게 0」이고 `MISSING` 은 「원천이 그 칸을 안 채웠다」다. */

function Cell<R>({ col, row }: { col: FlowCol<R>; row: R }) {
  if (col.kind === 'text') {
    const t = col.of(row)
    return <>{t === '' ? MISSING : t}</>
  }
  if (col.kind === 'pct') return <PctBar pct={col.of(row)} digits={col.digits ?? 1} />
  if (col.kind === 'delta') {
    /* 색·글리프·무부호 한 벌. `good` 은 열 정의가 들고 있고 타입이 그것을 필수로 만든다. */
    return <DeltaCell delta={col.of(row)} good={col.good} digits={col.digits ?? 0} />
  }
  const v = col.of(row)
  return <>{v == null ? MISSING : signed(v, col.digits ?? 0)}</>
}

/** 열 한 칸의 정렬·잉크 클래스. 머리와 셀이 **같은 함수**에서 나와야 어긋나지 않는다. */
function cls<R>(col: FlowCol<R>): string {
  const num = col.kind !== 'text' ? 'sr-num' : ''
  const mono = col.kind === 'text' && col.mono ? 'sr-mono' : ''
  const muted =
    (col.kind === 'text' || col.kind === 'ink') && col.muted
      ? 'text-[var(--color-fg-muted)]'
      : ''
  return [num, mono, muted].filter(Boolean).join(' ')
}

export function FlowTable<R>({
  cols,
  rows,
  keyOf,
  /** 합계·대사처럼 **본문과 다른 무게**로 설 행. 본문 뒤에 붙는다. */
  foot,
  /** 표 아래 한 줄. 「이 표를 어떻게 읽나」를 적는다. */
  note,
  /** 행을 고를 수 있나 — 규약의 `sr-table-pick`. */
  pick,
  /**
   * 행이 속한 **묶음 이름**. 값이 바뀌는 자리마다 회색 띠 한 줄이 들어간다.
   *
   * 코이핀 `corp` 실측(2026-11-03 · `scratchpad/koyfin_live/corp_순위알약.jpg`): 왼쪽 표가
   * `US CORP HIGH GRADE (MATURITY)` · `… (RATINGS)` · `US CORP HIGH YIELD` 세 띠로 갈려
   * 있고, 띠는 **회색 바탕 + 작은 글자 + 전폭 한 칸**이다. 「어느 묶음인가」를 열로 반복해
   * 적는 대신 띠로 한 번 적는 방법이고, `rules/frontend.md` 「코이핀을 복제한다」가 그걸
   * 베끼라고 적는다.
   *
   * 안 주면 띠가 없다 — 쓰는 화면만 바뀐다.
   */
  groupOf,
}: {
  cols: FlowCol<R>[]
  rows: R[]
  keyOf: (r: R) => string
  foot?: { key: string; row: R; label?: string }[]
  note?: React.ReactNode
  pick?: boolean
  groupOf?: (r: R) => string
}) {
  return (
    <>
      <table className={pick ? 'sr-table sr-table-pick' : 'sr-table'}>
        <thead>
          <tr>
            {cols.map((c) => (
              /* 표 머리는 **제 열과 같은 쪽**에 선다 — 숫자 열이면 머리도 `sr-num`. */
              <th key={c.id} className={c.kind === 'text' ? '' : 'sr-num'}>
                {c.head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            /* 묶음이 바뀌는 자리에만 띠. 「셈」이 아니라 **이웃과의 비교**다. */
            const g = groupOf?.(r)
            const band = g && (i === 0 || groupOf?.(rows[i - 1] as R) !== g) ? g : null
            return (
              <Fragment key={keyOf(r)}>
                {band && (
                  <tr>
                    <td
                      colSpan={cols.length}
                      className="text-micro bg-[var(--color-surface-2)] text-[var(--color-fg-secondary)]"
                    >
                      {band}
                    </td>
                  </tr>
                )}
                <tr>
                  {cols.map((c) => (
                    <td key={c.id} className={cls(c)}>
                      <Cell col={c} row={r} />
                    </td>
                  ))}
                </tr>
              </Fragment>
            )
          })}
          {foot?.map((f) => (
            <tr key={f.key}>
              {cols.map((c, i) => (
                <td key={c.id} className={`${cls(c)} ${i === 0 ? 'text-strong' : ''}`}>
                  {i === 0 && f.label ? f.label : <Cell col={c} row={f.row} />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {note && <p className="text-label pt-2 text-[var(--color-fg-secondary)]">{note}</p>}
    </>
  )
}
