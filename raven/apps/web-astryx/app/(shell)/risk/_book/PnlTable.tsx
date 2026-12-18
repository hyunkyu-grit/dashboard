/* ⚠ `'use client'` 를 **여기 안 적는다** — 경계는 부모 탭(`backtest/_Book.tsx` · `sim/_Sim.tsx`)이 진다.
 *   여기 적으면 Next 가 이 파일을 진입점으로 보고 함수 prop 을 「직렬화 가능해야 한다」며 경고한다
 *   (`_book/BookPanel.tsx` 머리에 같은 글이 있다). */
import {Table, proportional} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {MISSING, signed} from '@/lib/format'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {type PnlParts, hasColumn, linesWithoutSplit} from '@/lib/scenariopnl'
import {PNL_MONEY_COL, PNL_NAME_COL} from '@/lib/scenariobook'
import {ChgCell} from '@/src/ui/data/ChgCell'

/* **줄·다리 손익 분해** — 백테스트와 시뮬이 같은 표를 쓴다.
 *
 * ── 왜 열이 늘었나 (2026-11-23 감사) ───────────────────────────────────────
 * 옛 판은 엔진의 `lines[]` 를 읽었다. 그 블록은 `backtest.py::_p1_from_legpart` 가
 * **조달을 캐리에 접고 풀투파를 롤다운에 접은** 판이라, 채권 줄의 조달 −28,093 만원이
 * 화면 어디에도 없었다. 이제 `positions[]`(원본)에서 읽고 **조달·풀투파가 제 열**이다.
 * 그리고 `_p1_num(None) → 0.0` 때문에 선물의 캐리가 **0 으로** 떴다 — 지금은 `n/a` 다.
 *
 * ── 열 너비 ──────────────────────────────────────────────────────────────
 * ⛔ **고정 픽셀을 쓰지 않는다.** 옛 판은 8열 808px 고정이라 1440 패널(690px)에서
 *   「합계」와 「낙폭 기여」가 **통째로 잘려 있었다**(가로 스크롤도 없이). 비례 열은
 *   패널을 **원리상** 못 넘는다.
 */
/* ⛔⛔⛔ **이 표가 «원»을 적으면서 머리에 «만원»이라 쓰고 있었다 — 10,000× 다.**
 *
 * 실측 2026-12-01 (B9 대사가 잡았다 · `CB:KTB:3Y` 매수 100억 · 2025-11-28~2026-11-30):
 *     엔진 `positions[0].carry` = **300,638,356** (원)
 *     화면 「캐리」 칸         = **300,638,356**      ← 패널 머리는 `P&L by row (만원)`
 * 즉 화면이 엔진 값을 **그대로** 찍고 있었고, 머리글만 만원이라 적었다.
 *
 * ★ 까닭: `lib/scenariopnl::pnlParts` 는 **엔진 값을 옮기기만 한다**(「여기서 수를 만들지
 *   않는다」가 그 파일의 규율이다 — 맞는 규율이다). 나누는 일은 **그리는 쪽**의 몫인데
 *   이 표만 그걸 안 했다. 옆의 모든 표는 제 자리에서 `/10_000` 을 한다
 *   (`_Book.tsx::manwon` · `_Sim.tsx::manwon` · `Waterfall` 의 `b.u / 10_000`).
 *
 * ★★★ **두 갈래로 확인했다**(`OWNER_RULES` §3 「단위는 두 갈래로 따로 유도해 확인」):
 *   ① 엔진 300,638,356원 ÷ 10,000 = **30,064 만원** = 3.0억원.
 *   ② 손으로: 국고채 3Y 100억을 표면금리 **2.99%** 로 한 해 들면 캐리가 **약 3.0억원**이다.
 *   둘이 맞는다 ⇒ 엔진은 **원**이고 이 칸은 **÷10,000** 이 있어야 한다.
 * ⚠ 이 표는 백테스트 「분해」와 시뮬 「다리」 **둘 다** 쓴다 — 한 자리를 고치면 둘 다 낫는다.
 */
const WON_PER_MANWON = 10_000

/**
 * 만원 손익 한 칸.
 *
 * ⛔⛔ **`ofRate={false}` 로 두면 둘째 줄에 `-` 가 선다 — 그 하이픈이 B6 의 그것이다.**
 *   [OWNER 2026-12-01 10:28 B6] 가 「결과 목록의 **엉뚱한 하이픈**」을 지적했는데,
 *   같은 하이픈이 이 표에도 **열 아홉 칸 전부**에 서 있었다(실측 스샷 2026-12-01).
 *   `ChgCell` 은 `ofRate=false` 면 % 줄을 **반드시** 세우고, `pct` 가 없으면 거기
 *   `MISSING`(`-`)을 적는다. 그런데 **「%를 못 셈했다」와 「% 줄이 있다」는 다른 일**이다:
 *   `OWNER_RULES` §2.2 는 「**% 가 없으면 절대가 색을 받는다**」이고, 못 셈한 `-` 는
 *   % 줄이 아니라 **빈자리**다 — 그 상태에서는 절대도 % 도 색을 못 받아 **아무것도
 *   안 칠해졌다**(실측: 숫자는 검정, 화살표만 빨강).
 *   ⇒ 줄별 분해에는 % 의 밑변(그 줄의 명목)이 `PnlParts` 에 **없다** ⇒ % 줄을 **안 세운다**.
 *     그러면 §2.2 대로 **절대가 색을 받는다**(목업의 금리·bp 판 143칸이 그 꼴이다).
 * ⬜ 이름(`ofRate`)이 「금리라서」를 뜻하는데 여기서는 「% 의 밑변이 없어서」다 —
 *   `ChgCell` 에 그 뜻을 가를 꼭지가 없다. **공유 부품이라 이 레인이 못 고친다**:
 *   `docs/SHARED_QUEUE.md` 「ChgCell: % 밑변이 없는 돈 칸」에 남겼다.
 */
function Money({v}: {v: number | null}) {
  const man = v == null ? null : v / WON_PER_MANWON
  return <ChgCell abs={man} absText={man == null ? MISSING : signed(man, 0)} good="up" ofRate />
}

export function PnlTable({
  rows,
  withDd,
  /** 「개시」 열을 세우나 — 시뮬에는 개시가 없다(잔차가 다른 뜻이다). */
  startupLabel = '개시',
}: {
  rows: readonly PnlParts[]
  withDd?: boolean
  startupLabel?: string
}) {
  /*  ★ **`n/a` 가 왜인지 적는다.** 합계 줄의 평행·기울기는 한 줄이라도 빠지면 `n/a` 인데
      (반쪽 합은 옆 칸의 금리 이동과 못 짝짓는다), 그냥 `-` 만 보면 「엔진이 고장났나」로
      읽힌다 ⇒ 몇 줄이 빠졌는지와 **어느 줄인지**를 같이 적는다. */
  const bodyLines = rows.filter((r) => !r.leg && r.id !== '__total')
  const missing = linesWithoutSplit(rows)
  const naSplit =
    missing.length > 0 && missing.length < bodyLines.length
      ? {text: `n/a (${missing.length}/${bodyLines.length}줄 분해 없음)`, who: missing.join(' · ')}
      : null
  type Row = PnlParts & Record<string, unknown>
  /*  ★★★ **돈 열은 비중이 같아야 한다.** Astryx 는 비례 열을 「가장 쪼들리는 열」에
      맞춰 늘리므로(`scenariobook::tableMinWidth`), 한 열만 비중을 낮추면 그 열이
      `min × Σp / p` 로 표 전체를 밀어낸다. 열 열 개에 0.56 하나만 섞어도 1440 에서
      표가 1,219px 이 된다(패널은 1,122). ⇒ 전부 1 이다. */
  const money = (key: string, header: string, of: (r: Row) => number | null): TableColumn<Row> => ({
    key,
    header,
    width: proportional(PNL_MONEY_COL.p, {minWidth: PNL_MONEY_COL.min}),
    align: 'end',
    renderCell: (r) => {
      const v = of(r)
      /* **`n/a` 는 0 이 아니다** — 선물의 캐리는 없는 것이지 0 이 아니다. */
      return <Money v={v} />
    },
  })

  /** 평행·기울기 칸 — 합계 줄에서는 **왜 없는지**까지 적는다. */
  const splitCol = (
    key: string,
    header: string,
    of: (r: Row) => number | null,
  ): TableColumn<Row> => ({
    ...money(key, header, of),
    renderCell: (r) => {
      const v = of(r)
      if (v == null && r.id === '__total' && naSplit) {
        return (
          <Tooltip content={`분해 없는 줄: ${naSplit.who}`}>
            <Text type="supporting" color="secondary">
              {naSplit.text}
            </Text>
          </Tooltip>
        )
      }
      return <Money v={v} />
    },
  })

  const columns: TableColumn<Row>[] = [
    {
      key: 'name',
      header: '줄 · 다리',
      width: proportional(PNL_NAME_COL.p ?? 1.8, {minWidth: PNL_NAME_COL.min ?? 150}),
      renderCell: (r) => (
        <Text color={r.leg ? 'secondary' : undefined}>{r.leg ? `  ${r.name}` : r.name}</Text>
      ),
    },
    money('carry', '캐리', (r) => r.carry),
    ...(hasColumn(rows, 'funding') ? [money('funding', '조달', (r) => r.funding)] : []),
    money('rolldown', '롤다운', (r) => r.rolldown),
    ...(hasColumn(rows, 'pullToPar') ? [money('pullToPar', '풀투파', (r) => r.pullToPar)] : []),
    money('rate', '금리 이동', (r) => r.rate),
    /*  ★ 평행·기울기는 **한 줄이라도 있으면** 세운다. 옛 판은 「전부 있어야」라서
        열두 줄 북에서 둘이 갈려 있어도 열이 통째로 사라졌다(실측 2/12). */
    ...(hasColumn(rows, 'rateParallel')
      ? [splitCol('par', '평행', (r) => r.rateParallel), splitCol('slope', '기울기', (r) => r.rateSlope)]
      : []),
    money('startup', startupLabel, (r) => r.startup),
    money('total', '합계', (r) => r.total),
    ...(withDd ? [money('dd', '낙폭 기여', (r) => r.dd)] : []),
  ]

  return (
    <Table
      data={rows as Row[]}
      columns={columns}
      idKey="id"
      density="compact"
      dividers="rows"
      hasHover
    />
  )
}
