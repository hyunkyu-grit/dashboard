'use client'

import {HStack, VStack} from '@astryxdesign/core/Layout'
import {Table, pixel} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {MISSING, costLabel, level, signed} from '@/lib/format'
import type {MrCarryRoll, MrLevel, MrPlanRow} from '@/lib/data'
import {DENSE} from '../_density'
import {ChgCell} from '@/src/ui/data/ChgCell'

/* **거래 티켓** — 고른 계열 하나에 「어디서 어느 쪽으로, 얼마를 걸고 얼마를 노리나」.
 *
 * ── 옛 계획면에서 **빠진 것**과 그 까닭 ──────────────────────────────────────
 * · 11열짜리 「괴리도 순위」 표 — 보드가 그 자리를 한다(한 화면에 두 순위를 두지 않는다).
 * · 「통합 감시」 — 보드 가족 머리줄이 「밴드 밖 N」으로 같은 것을 적는다.
 * · 「1위 1년 성적」 패널 — **순위의 근거가 아니다**(아래 ★★★). 회색 한 줄로 내렸다.
 *
 * ── ★★★ 인샘플 손익은 «성과»가 아니다 ───────────────────────────────────────
 * `mrplan.py:79·92` 가 `GRID_SPAN == PLAN_SPAN == '1y'` 다 — **조건을 고른 창과 성과를 잰
 * 창이 같다.** 그래서 25줄이 **전부** 양수다(실측 2026-11-23). 그 수를 순위에 쓰면
 * 「격자에서 가장 좋았던 칸」을 「잘 되는 전략」으로 읽게 된다 ⇒ **회색 한 줄**로만 적고
 * 보드의 정렬 열쇠는 `|z|` 다.
 *
 * ── 「근사」는 **손익 회계**의 말이다 ─────────────────────────────────────────
 * `real: false` 는 계열이 근사라는 뜻이 **아니다** — `_mr_real_accounting`
 * (`v2 backend/app/main.py:1832`)이 `kind not in (bss, fut, fsw)` 면 바로 거짓을 돌려주는
 * 것이고, 뜻은 **「손익을 실가격으로 안 쟀다」**(명목 × Δ스프레드)이다. 계열 이름 옆에
 * 붙이면 「이 계열이 근사」로 읽히므로 **티켓 안 손익 줄**로 옮겼다.
 */

type LevelRow = MrLevel & Record<string, unknown> & {id: string; cr?: MrCarryRoll['byDir'][number]}

export function MrTicket({row}: {row: MrPlanRow | null}) {
  if (!row) {
    return (
      <Text type="supporting" color="secondary">
        이 계열은 계획 덤프에 없다. 진입·청산·손절을 지어내지 않는다
      </Text>
    )
  }

  const levels: LevelRow[] = row.levels.map((lv) => ({
    ...lv,
    id: lv.short,
    cr: row.carryRoll?.byDir.find((b) => b.dir === lv.dir),
  }))
  const hit = levels.find((lv) => lv.entryReached)
  const cr = row.carryRoll

  const cols: TableColumn<LevelRow>[] = [
    /*  ★★★ 열 폭을 **잰 최악 글자**에서 뽑았다 [OWNER 2026-11-24 — 접힘 금지].
         실측 2026-11-24 (14px · 칸 패딩 12+8=20px · 계획 덤프 전수 25줄):
           방향 「벨리 리시브」 66 · 두 다리 「긴 쪽 리시브 · 짧은 쪽 페이」 **148**
           진입·청산·손절 「-24.05 · -21.38 · -24.95」 144 · 남는 「-18.19」 36
         ⚠ **머리글도 폭을 먹는다** — 첫 판에서 남는(bp) 를 값(36px)에 맞춰 60 으로
           줬더니 **머리글 「남는 (bp)」(55px + 패딩 20 = 75)**가 접혔다. 열 폭은
           `max(값 최악, 머리글) + 패딩` 이다.
         ⇒ 88 + 172 + 164 + 80 = **504px** 이 몸통 534px 안에 든다.
         ⚠ 앞 판은 두 다리가 **132px** 이라 `선물 내재금리 · KTB10 내재금리`(148px)가
           **두 줄로 접혔다** — 접힘 자가 리포 전체에서 잡은 유일한 빨강이었다.
         ⚠ `자리`(PosBar) 열을 **뺐다**: 80px 을 쥐고 있어 산수가 안 닫혔다(584 > 534).
           같은 세 수가 바로 옆 칸에 글자로 서고 「지금 어디쯤」은 위 그림이 그린다 —
           접힌 칸을 남기는 것보다 겹치는 그림을 빼는 쪽이다. */
    {
      key: 'short',
      header: '방향',
      width: pixel(88),
      /*  ★ 「표마다 말풍선」 [OWNER] — 검토가 이 표에 하나도 없다고 잡았다. */
      renderCell: (r) => (
        <Tooltip
          content={`${r.short} · 두 다리는 '${r.legs}'. 진입 · 청산 · 손절은 엔진이 낸 선이고 '남는' 은 지금 수준에서 진입선까지 남은 bp 다. 성적은 순위 근거가 아니다.`}
        >
          <Text>{r.short}</Text>
        </Tooltip>
      ),
    },
    {
      key: 'legs',
      header: '두 다리',
      width: pixel(172),
      renderCell: (r) => <Text color="secondary">{r.legs}</Text>,
    },
    {
      key: 'nums',
      header: '진입 · 청산 · 손절',
      //   세 수가 한 칸에 선다 — `-20.73 · 8.83 · -26.64` 가 148px 에서 접혔다(실측).
      width: pixel(164),
      align: 'end',
      renderCell: (r) => (
        <Text hasTabularNumbers color="secondary">
          {`${level(r.entry, 2)} · ${level(r.exit, 2)} · ${level(r.stop, 2)}`}
        </Text>
      ),
    },
    {
      key: 'netBp',
      header: '남는 (bp)',
      width: pixel(80),
      align: 'end',
      /*  남는 bp = 수렴 − 캐리·롤 — 클수록 좋다. 티켓에서 **색이 붙는 유일한 열**이다.
          bp 라 % 줄은 안 세운다(ofRate 기본값). */
      renderCell: (r) => (
        <ChgCell
          abs={r.cr?.netBp}
          absText={signed(r.cr?.netBp, 2) || MISSING}
          good="up"
        />
      ),
    },
  ]

  /*  ★★★ **보상 : 위험** [OWNER 2026-11-25 · 목업 `SCAN_MR` 의 `Reward : Risk`].
       보상 = |청산 − 진입| · 위험 = |진입 − 손절|. 엔진이 낸 세 수에서 **바로** 나오므로
       새 원천이 없다 — 화면이 셈하는 것이 아니라 세 수의 거리를 적는 것이다.
       ★ 어느 다리인가: 진입 조건에 **닿은** 쪽이 있으면 그쪽, 없으면 첫 줄. 티켓의 다른
         수(`수렴`·`반대 방향 진입`)가 이미 그 차례를 쓴다.
       ⚠ 위험이 0 이면 **안 적는다** — 나누면 ∞ 가 되고 그건 「위험이 없다」로 읽힌다. */
  const rr = hit ?? levels[0]
  const gap = (a: number | null, b: number | null) =>
    a == null || b == null ? null : Math.abs(a - b)
  const reward = rr == null ? null : gap(rr.exit, rr.entry)
  const risk = rr == null ? null : gap(rr.entry, rr.stop)

  /*  수 한 벌 — 이름과 값을 한 줄로. 표를 또 세우지 않는다(두 줄짜리 표는 성기다). */
  const facts: [string, string][] = [
    [
      '보상 : 위험',
      reward == null || risk == null || !(risk > 0)
        ? MISSING
        : `${level(reward / risk, 1)} : 1`,
    ],
    ['수렴', cr?.byDir[0]?.convergeBp == null ? MISSING : `${level(cr.byDir[0].convergeBp, 2)}bp`],
    ['3M 캐리+롤', cr?.thetaBp == null ? MISSING : `${signed(cr.thetaBp, 3)}bp`],
    [
      '규칙',
      `룩백 ${row.cond.lookback}일 · 진입 ${row.cond.entryZ}σ · 청산 ${row.cond.exitZ}σ · 손절 ${row.cond.stopZ}σ`,
    ],
    [
      '왕복 비용',
      cr?.costBp == null ? MISSING : costLabel(cr.costBp, 'per-trade-bp').text,
    ],
    [
      '반대 방향 진입',
      levels.length < 2 ? MISSING : `${level((levels[1] as LevelRow).entry, 2)}`,
    ],
  ]

  return (
    <VStack gap={2}>
      <HStack gap={3} wrap="wrap" vAlign="center">
        <Text>{row.defn}</Text>
        <Text hasTabularNumbers>{`${signed(row.v, 2)}${row.unit}`}</Text>
        {hit ? (
          <Text type="supporting">{`진입 조건 닿음 · ${hit.short}`}</Text>
        ) : (
          <Text type="supporting" color="secondary">
            진입 조건 안 닿음
          </Text>
        )}
      </HStack>

      <Table
        data={levels}
        columns={cols}
        idKey="id"
        density="compact"
        dividers="rows"
        xstyle={DENSE.table}
      />

      <HStack gap={4} wrap="wrap" vAlign="center">
        {facts.map(([name, val]) => (
          <HStack key={name} gap={1} vAlign="center">
            <Text type="supporting" color="secondary">
              {name}
            </Text>
            <Text type="supporting" hasTabularNumbers>
              {val}
            </Text>
          </HStack>
        ))}
      </HStack>

      {/*  ★★★ **순위 근거가 아니다** — 고른 구간과 잰 구간이 같다(`mrplan.py:92`).
           ⚠ **2026-12-01 에 맺는 문장을 걷었다** [OWNER 「Dashboard, not report: NO
           conclusion sentences inside panels」]. 앞 판은 「참고 (순위 근거 아님): 고른
           구간과 잰 구간이 같음 … 손익은 근사 (명목 × Δ스프레드 — 실가격 회계 아님)」
           라는 **두 줄짜리 문장**이었다. 까닭글은 **판 ⓘ** 로 갔고(`_Screen.tsx`), 여기
           남는 것은 **수**다 — 수는 다른 판에 없으므로 지우면 사실이 사라진다. */}
      <HStack gap={3} wrap="wrap" vAlign="center">
        <Text type="supporting" color="secondary" hasTabularNumbers>
          {`1년 손익 ${signed(row.perf1y?.totalPnl, 0) || MISSING}만원`}
        </Text>
        <Text type="supporting" color="secondary" hasTabularNumbers>
          {`손익/낙폭 ${signed(row.perf1y?.calmar, 2) || MISSING}`}
        </Text>
        {row.real ? null : (
          <Text type="supporting" color="secondary">
            손익 근사
          </Text>
        )}
      </HStack>
    </VStack>
  )
}
