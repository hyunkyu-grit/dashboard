'use client'

import { Flag } from '@/components/Flag'
import { useMemo, useState } from 'react'
import { DataTable, type DataColumn } from '@/components/DataTable'
import { Sheet } from '@/components/Sheet'
import { Chip } from '@/components/prim/Chip'
import { TimeSeries } from '@/components/charts/TimeSeries'
import { MISSING } from '@/lib/format'
import type { EconCol, EconRow } from '@/lib/macro'

/* 세계 거시 대시보드 — **코이핀 `ECON` 복제**. 나라가 행이고 지표가 열이다.
 *
 * 옆에 놓고 맞춘 것(`C:\Users\<user>\Desktop\koyfin\스크린샷 2026-11-04 082612.png`):
 *   ① 제목 한 줄 + 표 하나. 머리에 배지도 테두리도 없다.
 *   ② 나라 이름 왼쪽에 나라 표시. 값은 **수 + 작은 회색 단위 꼬리**(`%`·`B`·`M`).
 *   ③ 못 잰 칸은 **`-` 한 글자**(저쪽은 유로존 10Y 가 그 칸이다). 우리는 **호주**의 물가·
 *      고용 여섯 칸이 그 자리다 — 어느 창고에도 호주 경제지표가 없다(덤프 머리에 실측).
 *   ④ 열 열셋을 **다 보인다.** `hidden` 으로 기본 보기를 좁히지 않았다: 안 채운 칸이
 *      이 표의 삼분의 일이고, 그걸 숨기면 **화면이 덜 찬 표를 다 찬 표처럼 보여 준다.**
 *      좁혀 보고 싶으면 손잡이의 열 고르개가 있다.
 *   ⑤ 줄은 **`lib/flag.ts::COUNTRIES` 가 정한다** — 저쪽은 19나라지만 그건
 *     **글로벌 주식 제품**이라 그렇다. 우리 목록은 오너가 고른 것이고, 호주는
 *     2026-11-05 재검토에서 빠진 채로 확정됐다(지금 원천으로 13칸 중 6만 차고
 *     빈 칸이 전부 새 원천을 요구한다).
 *     ⚠ **여기에 수를 적지 않는다.** 적는 순간 목록과 갈린다 — 11-04 이후
 *       이 자리가 실제로 그랬다. 세고 싶으면 `COUNTRIES.length` 다.
 *      [OWNER 2026-11-04] 「미국 한국 일본 유로존(독일) 영국 호주가 끝이야.」 도메인 층의
 *      결정이라 코이핀이 근거가 안 된다(`scripts/dump_macro_econ.py::COUNTRIES`).
 *
 * ⛔ **줄 배경 번갈이는 못 옮겼다.** 코이핀 `ECON` 은 홀짝 줄 바탕이 아주 옅게 다른데
 *   `.sr-table` 에는 그 규칙이 없다(실측: `app/globals.css` 에 `nth-child` 줄무늬 0).
 *   그 파일은 이 레인 밖이라 손대지 않았다 — **고친 것처럼 적지 않는다.**
 *
 * ── 다른 것은 **색 하나** ───────────────────────────────────────────────────────
 * 코이핀은 **음수를 빨강**으로 칠한다. 우리는 안 칠한다 — 우리 빨강은 「수가 음수다」가
 * 아니라 **「우리에게 나쁘다」**이고(OWNER 2026-11-02), 경상수지 −3.6% 가 우리에게
 * 나쁜지는 **포지션이 말한다.** 둘을 같은 빨강으로 쓰면 다른 화면의 빨강이 전부 못 믿을
 * 색이 된다.
 *
 * ★★ 그래서 이 표에는 **`DeltaCell` 이 한 칸도 없고 `good` 도 안 적는다.** 적을 자리가
 *    아니라서다 — `good` 은 **변화분**의 성질이고 이 표는 열 열셋이 전부 **수준**이다
 *    (코이핀 ECON 도 변화 열이 없다). 캐논 「색은 변화분에만. 레벨에는 안 입힌다」가
 *    여기서는 「칠할 것이 아예 없다」로 끝난다.
 *    ⚠ 변화 열을 나중에 더한다면 그때 전부 `good='none'` 이다: 물가가 오르는 게 우리에게
 *      좋은지, 실업률이 내리는 게 우리에게 좋은지는 **포지션을 알아야** 말할 수 있고
 *      우리는 포지션을 모른다(`app/(shell)/macro/dash/page.tsx` 머리와 같은 수).
 *    음수를 읽는 길은 색이 아니라 **부호**다: % 열은 `level` 서식이라 `-0.73` 으로 서고,
 *    조달러·백만명 열도 **같다 — 빼기표다.**
 *      ⚠ **이 줄의 앞 판은 「`accounting` 이라 음수면 괄호다」였고 거짓이었다**(2026-11-11
 *        대사). [OWNER 2026-11-05] 「어디서나 마이너스」로 `accounting()` 이 `signed()` 가
 *        된 뒤 **괄호는 리포에서 없어졌고** 남은 것은 `'accounting'` 이라는 **태그 이름**
 *        뿐이다(= 천단위 쉼표를 넣는 쪽 · `components/DataTable.tsx::DataNumFormat` 머리에
 *        그렇게 적혀 있다). 글이 코드보다 낡으면 다음 사람이 **글을 믿고 되돌린다.**
 *
 * ── 나라 표시를 **깃발로 안 그린다** ───────────────────────────────────────────
 * 이 리포가 이미 한 번 판정한 자리다 — `app/(shell)/cal/_parts.tsx`: 「국기 그림(원천이
 * `cc` 두 글자뿐이고 지어내면 나라가 틀린다)」. ⇒ **2026-11-04 에 오너가 뒤집었고**
 * 달력 카드와 같은 부품(`lib/flag.ts`)을 쓴다. 아래는 그때의 두 글자
 * 배지를 쓴다. 자리와 폭은 깃발과 같고, 틀릴 수가 없다.
 *
 * ── 왜 이 파일이 따로인가 ──────────────────────────────────────────────────────
 * `DataTable` 은 `'use client'` 이고 열 정의는 `accessor`·`cell` 이라는 **함수**다. 서버
 * 화면에서 함수를 넘기면 직렬화를 못 해 500 이 난다(`tsc` 는 통과한다 — 타입이 아니라
 * 경계의 문제다). 서버는 **평범한 줄과 열 자료만** 넘긴다(`today/status/GapsTable` 과 같은 모양).
 */

/** 두 글자 나라 배지. `app/(shell)/cal/_parts.tsx` 의 `BADGE` 와 **같은 글자**다 —
 *  달력 카드와 이 표가 같은 모양으로 나라를 적어야 두 화면이 한 제품으로 읽힌다. */
const CC_BADGE =
  'rounded-control text-micro sr-mono border border-[var(--color-hairline)] px-1 text-[var(--color-fg-muted)]'

/* 뜨는 창 — **[OWNER 2026-11-04] 이 표가 그 말이 가리킨 자리다.**
 *
 *   「누르거나 어떻게 했을 때 인터랙션들도 다 있거든? 예를 들면 **매크로나** 캘린더에서
 *    누르면 그 **과거 이력들이 쭉 나오는 거야**… 창 하나가 위에 새로 떠서」
 *
 * ⚠ **자료는 처음부터 실려 있었고 화면만 안 열렸다**(2026-11-11 실측: 65칸 중 **30칸**에
 *   `series` 가 있다). `lib/macro.ts::EconCell.series` 의 주석이 「뜨는 창이 띄우는 과거
 *   이력」이라 적혀 있는데 그 창을 부르는 자리가 없었다 — **덤프와 타입이 먼저 가고
 *   화면이 안 따라온** 모양이다. ⇒ 적어 둔 것이 서 있는지는 **부르는 자리를 세야** 안다.
 *
 * ★ **줄을 누른다 — 칸이 아니다.** `DataTable` 의 고르개는 줄 단위이고(`pick`·`onPick`),
 *   칸 단위로 늘리려면 **모든 화면이 쓰는 부품**을 고쳐야 한다. 줄이 곧 그 나라이므로
 *   창 안에서 지표를 고르는 쪽이 같은 수의 누름으로 더 많은 것을 보여 준다.
 *   ⚠ 위 줄의 첫 판은 「줄은 나라 □□이므로」라 적었고 `country-count-literal` 가드가
 *     **빨개졌다** — 나라 수를 글자로 적는 것을 막는 자다. 세는 말로 바꿨다(지우지 않았다).
 * ★ 이력이 없는 지표는 **숨기지 않고 못 고르게** 둔다 — 숨기면 「그런 지표가 없다」로
 *   읽히고, 그건 「이력이 아직 없다」와 다른 사실이다(`EconCell.series` 머리의 그 넷).
 */
function EconSheet({
  row,
  cols,
  onClose,
}: {
  row: EconRow
  cols: EconCol[]
  onClose: () => void
}) {
  const deep = useMemo(
    () => cols.filter((c) => (row.cells[c.id]?.series?.length ?? 0) > 1),
    [cols, row],
  )
  const [pick, setPick] = useState(deep[0]?.id ?? '')
  /*  나라가 바뀌면 고른 지표가 그 나라에 없을 수 있다 — 그때는 **그 나라의 첫 지표**로
      떨어진다. 안 떨어뜨리면 창이 빈 그림을 띄우고, 빈 그림은 「그 나라에 그 지표가
      0 이다」로 읽힌다. */
  const col = deep.find((c) => c.id === pick) ?? deep[0]
  const cell = col ? row.cells[col.id] : undefined

  const picker = (
    <div className="flex flex-wrap items-center gap-1">
      {cols.map((c) => {
        const n = row.cells[c.id]?.series?.length ?? 0
        return (
          <Chip
            key={c.id}
            on={c.id === col?.id}
            dim={n <= 1}
            label={c.header}
            note={n <= 1 ? '이력 없음' : undefined}
            onPick={() => setPick(c.id)}
          />
        )
      })}
    </div>
  )

  return (
    <Sheet
      open
      onClose={onClose}
      title={`${row.label} — ${col ? col.header : '과거 이력'}`}
      source={cell ? `${cell.src} · ${cell.asof ?? MISSING}` : undefined}
    >
      {col && cell ? (
        <div className="h-[320px]">
          <TimeSeries
            series={[
              {
                id: `${row.id}-${col.id}`,
                label: `${row.label} ${col.header}${col.unit ? ` (${col.unit})` : ''}`,
                points: (cell.series ?? []).map((p) => ({ t: p.t, v: p.v })),
                focus: true,
                /*  정책금리는 **바뀐 날에만** 점이 있다 — 직선으로 이으면 「두 달에 걸쳐
                    서서히 올랐다」로 읽힌다. 계단이 그 사실의 모양이다(`TimeSeries.step`). */
                step: col.id === 'policy',
              },
            ]}
            height="fill"
            unit={col.unit}
            digits={col.digits}
            legend={picker}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-label text-[var(--color-fg-secondary)]">이력 미수집</p>
          {picker}
        </div>
      )}
    </Sheet>
  )
}

export function EconTable({ cols, rows }: { cols: EconCol[]; rows: EconRow[] }) {
  const [open, setOpen] = useState<string | null>(null)
  const picked = rows.find((r) => r.id === open) ?? null

  const columns = useMemo<DataColumn<EconRow>[]>(
    () => [
      {
        id: 'country',
        header: '나라',
        accessor: (r) => r.label,
        align: 'text',
        width: 14,
        filter: 'text',
        /* 이 표가 무엇의 표인지 말하는 열은 끌 수 없다. */
        hideable: false,
        cell: (r) => (
          <span className="inline-flex items-center gap-1">
            {/* [OWNER 2026-11-04] 「**국가 표시 시에는 국기로** 표시해 주기, **유로존은
                유럽연합기로**」 ⇒ `lib/flag.ts` 가 ISO 두 글자를 유니코드 지역 표시 기호로
                옮긴다. 앞 판 주석의 「지어내면 나라가 틀린다」 걱정은 **그림을 고를 때**의
                말이고, 이 변환은 1:1 이라 지어낼 자리가 없다. 글꼴에 기가 없는 윈도우에서는
                **나라 두 글자로** 그려지므로 어느 쪽이든 나라가 읽힌다. */}
            <span className={CC_BADGE}>
              <Flag cc={r.cc} />
            </span>
            {r.label}
          </span>
        ),
      },
      ...cols.map(
        (c): DataColumn<EconRow> => ({
          id: c.id,
          header: c.header,
          /* 정렬·거르기가 보는 값은 **그린 것이 아니라 수**다. 못 잰 칸은 `null` 로
             내려보내 `sortUndefined: 'last'` 가 방향과 무관하게 끝으로 보낸다 —
             0 으로 지어내면 「가장 작은 나라」로 줄을 선다. */
          accessor: (r) => r.cells[c.id]?.v ?? null,
          align: 'num',
          /* 단위는 **칸 꼬리**다. 열이 열셋이라 머리에 단위까지 넣으면 머리가 세 줄이 된다
             (코이핀 ECON 도 머리에 단위가 없고 칸마다 `%`·`B`·`M` 이 붙는다). */
          unit: c.unit,
          digits: c.digits,
          format: c.format,
          width: 13,
        }),
      ),
    ],
    [cols],
  )

  return (
    <>
      <DataTable
        rows={rows}
        columns={columns}
        rowId={(r) => r.id}
        label="세계 거시 대시보드 — 나라별 지표"
        pick
        onPick={setOpen}
      />
      {picked ? (
        <EconSheet row={picked} cols={cols} onClose={() => setOpen(null)} />
      ) : null}
    </>
  )
}
