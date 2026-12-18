'use client'

import { DeltaCell, Unit } from '@/components/DeltaCell'
import { MISSING, bp, level, rate } from '@/lib/format'
import type { FiccPanel, FiccRow } from '@/lib/home'

/* 홈의 표 패널 — **코이핀 `NOW` 의 패널 하나를 그대로 뜬다.**
 *
 * 실물(`C:\Users\<user>\Desktop\koyfin\스크린샷 2026-11-04 082311.png`)에서 센 것:
 *   · 줄머리에 **체크박스**가 있고, 그걸 켜면 가운데 큰 그림에 그 계열이 선다.
 *   · 묶음 이름이 **첫 열 머리를 겸한다**(`Major Indices & ETFs`). 묶음이 바뀌면 머리가 다시 선다.
 *   · 변화 칸은 **민무늬**다 — 바탕 틴트가 없다(틴트는 행렬의 것이다).
 *   · 단위는 수 뒤 **작은 회색 꼬리**(`4.406%` 의 `%`).
 *
 * ⚠ **우리가 다른 것은 색 하나다.** 코이핀은 「오르면 초록」, 우리는 「**우리에게 좋으면**
 *   초록」이다. 그래서 글리프(↗↘)를 남긴다 — 저쪽은 부호가 방향을 말하지만 우리 색은
 *   좋/나쁨이라 **방향을 실을 자리가 글리프뿐**이다.
 *
 * ★ 체크박스는 **계열이 있는 줄에만** 선다 — 못 올리는 칸에 세우면 눌러도 아무 일이 안 나고,
 *   그건 화면이 거짓말을 하는 것이다(「가진 것만 내건다」).
 *   ⚠ 여기 적혀 있던 「크레딧은 일별 배열이 없어 못 올린다」는 **2026-11-12 에 닫혔다** —
 *   이력이 `curve_hist.matrix` 에 파생으로 있었다(`lib/home.ts::CREDIT_SERIES_TENORS` 의
 *   검산). 크레딧 줄에도 체크박스가 선다 [OWNER 2026-11-12].
 */

/** 수 열 하나의 폭 — 수 열 전부가 66% 를 나눠 갖고 이름 열이 나머지(약 1/3)를 가진다.
 *  고정값(19%)이었을 때 Credit 의 수 열 여섯이 114% 가 되어 이름이 수에 깔렸다(2026-11-13);
 *  1440 폭에서 「공사채 AAA」가 서려면 이름 열이 100px 은 있어야 한다. */
function numCol(panel: FiccPanel): string {
  const n = (panel.extraHeads?.length ?? 0) + (panel.level === false ? 0 : 1) + 1 + (panel.pct ? 1 : 0)
  return `${Math.floor(66 / n)}%`
}

export function FiccTable({
  panel,
  picked,
  onToggle,
}: {
  panel: FiccPanel
  picked: ReadonlySet<string>
  onToggle: (id: string) => void
}) {
  const rows = panel.groups.reduce((n, g) => n + g.rows.length, 0)
  if (rows === 0) return null
  const NUM = numCol(panel)
  /* 열 수 — 체크 + 이름 + 덧열 여럿 + 수준 + 변화 + (%). 머리를 손으로 세지 않는다. */
  return (
    <table className="sr-table" aria-label={`${panel.title} — 수준과 전일 변화`}>
      {/* 고정 폭 — 체크 열은 CSS 가 정한 폭(상자 13 + 4 + 8), 수 열은 같은 폭, 이름이 나머지. */}
      <colgroup>
        <col style={{ width: 'calc(13px + var(--spacing-1) + var(--spacing-2))' }} />
        <col />
        {(panel.extraHeads ?? []).map((h) => (
          <col key={h} style={{ width: NUM }} />
        ))}
        {panel.level !== false && <col style={{ width: NUM }} />}
        <col style={{ width: NUM }} />
        {panel.pct && <col style={{ width: NUM }} />}
      </colgroup>
      {panel.groups.map((g) => (
        <tbody key={g.id}>
          <tr>
            {/* 체크 칸의 머리 — 글자가 없다. 읽는 기계에는 이름을 준다. */}
            <th scope="col">
              <span className="sr-only">그림에 올리기</span>
            </th>
            <th scope="col">{g.label ?? panel.title}</th>
            {(panel.extraHeads ?? []).map((h) => (
              <th className="sr-num" key={h} scope="col">
                {h}
              </th>
            ))}
            {panel.level !== false && (
              <th className="sr-num" scope="col">
                수준
              </th>
            )}
            <th className="sr-num" scope="col">
              {panel.deltaHead}
            </th>
            {panel.pct && (
              <th className="sr-num" scope="col">
                %
              </th>
            )}
          </tr>
          {g.rows.map((r) => (
            <Row
              key={r.id}
              row={r}
              panel={panel}
              on={picked.has(r.id)}
              onToggle={() => onToggle(r.id)}
            />
          ))}
        </tbody>
      ))}
    </table>
  )
}

/** 수준 한 칸. 금리는 `rate()`(3자리까지) · bp 는 `bp()`(1자리 고정) · 가격은 `level()`. */
function Level({ row }: { row: FiccRow }) {
  if (row.now == null) return <>{MISSING}</>
  const text = row.kind === 'rate' ? rate(row.now) : row.kind === 'bp' ? bp(row.now) : level(row.now, row.digits)
  return (
    <>
      {text}
      <Unit unit={row.unit} />
    </>
  )
}

function Row({
  row,
  panel,
  on,
  onToggle,
}: {
  row: FiccRow
  panel: FiccPanel
  on: boolean
  onToggle: () => void
}) {
  return (
    <tr>
      <td>
        {row.series ? (
          /* 과녁을 넓힌다 — 그림을 키우지 않고 **패딩을 음수 마진으로 받는다**
             (프런트 규약 「키보드」절). 상자는 13px 이고 누를 자리는 그보다 넓다. */
          <input
            type="checkbox"
            checked={on}
            onChange={onToggle}
            aria-label={`${row.label} 그림에 올리기`}
            className="-m-1 p-1 align-middle accent-[var(--color-accent)]"
          />
        ) : (
          /* 계열이 없는 줄 — **빈 칸**이다. 꺼진 체크박스를 세우면 「켤 수 있다」로 읽힌다. */
          <span className="sr-only">이력 없음</span>
        )}
      </td>
      <td>{row.label}</td>
      {/* 덧열 — 머리 목록이 길이를 정한다. 값이 모자란 줄은 `-` 다(0 이 아니다). */}
      {(panel.extraHeads ?? []).map((h, i) => {
        const v = row.extras?.[i] ?? null
        return (
          <td className="sr-num" key={h}>
            {v == null ? MISSING : bp(v)}
          </td>
        )
      })}
      {panel.level !== false && (
        <td className="sr-num">
          <Level row={row} />
        </td>
      )}
      <td className="sr-num">
        <DeltaCell
          delta={row.delta}
          good={row.good}
          digits={row.deltaUnit === 'bp' ? 1 : row.digits}
        />
      </td>
      {panel.pct && (
        <td className="sr-num">
          <DeltaCell delta={row.deltaPct} good={row.good} digits={2} />
        </td>
      )}
    </tr>
  )
}
