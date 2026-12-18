'use client'

import {Table, pixel, proportional} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {Absent} from '@/src/ui/shell/Absent'
import {Panel} from '@/src/ui/shell/Panel'
import {DENSE} from '../_density'
import {TAG_WORD, type LogRow, type RunEvent, logRows} from './_events'
import {BACKFILL_DAYS} from './_recompute'

/* 「실행 기록」 — 목업의 `Event Log`(판 제목은 `LABEL_RULE` §2 로 한글이다).
 *
 * ★★★ **진짜 실행 이력에서만 선다.** 줄의 원천은 `scan_ta_runs.json` 이고 그것은 작업이
 *   돌 때마다 **제가 아는 사실만** 덧쓴 파일이다(`dump_scan_ta.py::log_run`).
 *   파일이 아직 없으면 **빈 상태**가 선다 — 자리를 메우려고 `generated` 를 사건처럼
 *   적지 않는다(`docs/rebuild/spec/scan.md` §5 #6 이 그것을 「없는 사건을 지어내는 것」이라
 *   부른다. 그 판정은 지금도 맞고, **원천을 만들어서** 닫는다).
 *
 * ★ 「monospace」는 이 리포에서 **표 숫자 자리 고정**(`hasTabularNumbers`)이다 —
 *   `ORDERBOOK` 의 `_fmt.tsx:41` 이 그 이름으로 그 뜻을 쓴다. 서체를 새로 싣지 않는다
 *   ([OWNER 2026-11-04] 「self-hosted Paperlogy · 구글 폰트 안 쓴다」).
 * ★ **최신 먼저** — `logRows` 가 정렬한다. 화면이 다시 정렬하지 않는다.
 */

/** 꼬리표 열의 폭 — **정의역**이다.
 *
 *  ★ 2026-12-02 에 정의역이 **늘었다**: 다섯째 꼬리표 `재계산`(한글 석 자)이 `WARN`·`FLIP`
 *    (라틴 넉 자)보다 넓다 — 한글 글자가 라틴보다 넓기 때문이다. 56 으로 두면 접힌다.
 */
const TAG_W = 72

export function EventLog({
  events,
  source,
  how,
}: {
  events: readonly RunEvent[] | null
  /** 어디서 올 자료인가 — 빈 상태가 그대로 적는다. */
  source: string
  /** 아직 없을 때 **무엇을 돌리면 생기나**. */
  how: string
}) {
  const rows: LogRow[] = logRows(events)

  const cols: TableColumn<LogRow>[] = [
    {
      key: 'when',
      header: '시각',
      /*  ★ 폭은 **정의역**이다 — live 는 `12-01 08:56`, 되셈은 `2026-12-01`(5.1). 실측으로
          고쳤다: 96 은 `check_hscroll` 이 +3 으로 빨갰다(필요 99). 「오늘 값」이 아니라
          그 열이 담을 수 있는 가장 넓은 값이다. 열 자리 수가 같아 104 가 둘 다 든다. */
      width: pixel(104),
      renderCell: (r) => (
        /*  ★ 되셈한 줄은 **제 말풍선**을 들고 온다 — 「그날 돌아서 본 것이 아니다」와
            되셈한 시각이 거기 적힌다(`_recompute.ts` · 5.1). live 줄은 기본문이다. */
        <Tooltip content={r.tip ?? `${r.when} — ${TAG_WORD[r.tag] ?? r.tag}. ${r.msg}`}>
          <Text hasTabularNumbers textWrap="nowrap">
            {r.when}
          </Text>
        </Tooltip>
      ),
    },
    {
      key: 'tag',
      header: '꼬리표',
      width: pixel(TAG_W),
      renderCell: (r) => (
        <Tooltip content={`${r.tag} · ${TAG_WORD[r.tag] ?? '작업이 적은 꼬리표'}`}>
          <Text hasTabularNumbers textWrap="nowrap">
            {r.tag}
          </Text>
        </Tooltip>
      ),
    },
    {
      key: 'msg',
      header: '내용',
      /*  ★ 비례 열이 하나 있어야 표가 상자를 따라간다 — 열이 전부 고정이면 좁은 폭에서
          표가 상자를 넘친다(`_Monitor.tsx` 의 `다음 조건` 열과 같은 까닭). */
      width: proportional(1, {minWidth: 320}),
      renderCell: (r) => <Text type="supporting">{r.msg}</Text>,
    },
  ]

  return (
    <Panel
      title="실행 기록"
      source={`최신 먼저 · 줄 ${rows.length}`}
      info={`꼬리표가 둘로 갈린다. live(RUN · WARN · DATA)는 작업이 한 번 돌 때마다 그 실행이 아는 사실을 덧쓴 것이고 시각이 시·분까지 표시된다. 재계산은 지난 ${BACKFILL_DAYS}거래일의 종가를 지금 규칙으로 다시 셈한 줄이라 날짜만 적히고, 그날 돌려서 본 것이 아니다. 날짜마다 한 줄이고 신호가 뒤집힌 날마다 FLIP 줄이 따른다. 못 받은 입력은 DATA 줄이고 0 으로 메우지 않는다. 추세 판정은 화면 쪽 평가기 한 곳(종가 대 SMA 20 / 60 / 200)이 하고 작업이 다시 셈하지 않는다. 출처: ${source}`}
      fill
    >
      {rows.length === 0 ? (
        <Absent kind="no-data" what="작업 실행 기록" source={source} detail={how} />
      ) : (
        <Table
          data={rows}
          columns={cols}
          idKey="id"
          density="compact"
          dividers="rows"
          hasHover
          xstyle={DENSE.table}
        />
      )}
    </Panel>
  )
}
