import {VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Absent} from '@/src/ui/shell/Absent'
import {Panel} from '@/src/ui/shell/Panel'
import {MISSING, signed} from '@/lib/format'
import {
  FLOW_LENDING_FILE,
  FLOW_LENDING_HOWTO,
  readFlowLending,
} from '@/app/(shell)/flow/_data'
import {GroupCard} from '../../fx/_GroupCard'
import {MetaRow} from '../../news/_parts'
import {CrossTable, WorstTable, type CrossRow, type WorstRow} from './_Tables'

/* FIX › 자료 상태 › **대차** — 「우리 수와 원천의 수가 같나」 한 질문.
 *
 * ★ 2026-11-20 에 `page.tsx` 에서 **이 파일로** 옮겼다(내용 그대로) — 그 화면이 안쪽 보기
 *   둘(`대차` · `대사`)로 갈렸기 때문이다. 틀은 그대로 `table-collapsible`.
 * ★★ 이 화면은 **대사표**다 — 「맞나 틀리나」이지 「우리에게 좋은가」가 아니다 ⇒ 어긋남에도
 *   색을 안 입힌다(`_Tables.tsx` 머리).
 */
export function LendSection() {
  const d = readFlowLending()

  if (!d) {
    return (
      <Panel id="fix.cross" title="FIX › 대차 대사" status="empty">
        <Absent
          kind="not-built"
          what="대차 단위 대사(우리 억원 ↔ DB_FI) · 잔량 항등식(당일 − 전일 = 거래 − 상환)"
          source="infomax.국고통_*대차* 4종 · DB_FI(by ky).ktb_lending_balance → public/data/flow_lending.json"
          detail={`덤프 없음 (${FLOW_LENDING_FILE}) · 뜨는 법 ${FLOW_LENDING_HOWTO}`}
        />
      </Panel>
    )
  }

  const {source, cross, unit, day, recon} = d
  const num = (v: number | null | undefined, digits = 1) =>
    v == null ? MISSING : signed(v, digits)

  const crossRows: CrossRow[] = d.top.map((r) => ({
    key: `x-${r.code}`,
    code: r.code,
    name: r.name,
    bal: num(r.balance),
    dbfi: num(r.dbfi),
    frgn: num(r.frgn, 0),
  }))
  const worstRows: WorstRow[] = recon.worst.map((r) => ({
    key: `${r.code}-${r.date}`,
    code: r.code,
    date: r.date,
    bal: num(r.bal),
    prev: num(r.prev),
    trade: num(r.trade),
    repay: num(r.repay),
    gap: num(r.gap),
  }))

  return (
    <VStack gap={2} height="100%">
      {/*  메타 줄 — **명사로 끝낸다.** 단위비는 **측정값**이다: `국고통_당일대차잔량` ÷
           `ktb_lending_balance.balance` = 100.0000(표준편차 4e-15) ⇒ 원천은 백만원. */}
      <MetaRow
        items={[
          `대차 ${day.date} · ${unit}`,
          `종목 ${signed(day.codes)}`,
          `단위비 ${signed(source.unitRatio ?? null, 1)}`,
          `구간 ${source.min} ~ ${source.max}`,
          `대사 ${signed(recon.match)}/${signed(recon.cells)}칸 · ${recon.share}%`,
          `미수집 ${signed(d.absent.length)}`,
        ]}
      />

      <GroupCard
        id="fix.cross"
        title="대차 · 단위 대사 (우리 억원 ↔ DB_FI)"
        icon="lineage"
        summary={`${cross.table} · ${day.date} · ${unit}`}
      >
        <VStack gap={2}>
          <CrossTable rows={crossRows} unit={unit} />
          <Text type="supporting" color="secondary">
            {`우리 ÷ DB_FI = 1 이어야 함 · 원천 백만원을 억원으로 바꾼 나눗수 ÷${signed(
              source.unitRatio ?? null,
              1,
            )} · 외국인 보유는 대차 몫 아님(국고통_외국인_잔고수량 과 비 10,000.000)`}
          </Text>
        </VStack>
      </GroupCard>

      <GroupCard
        id="fix.recon"
        title={`대차 · 잔량 항등식 (${recon.share}% 일치)`}
        icon="corr"
        summary={`${recon.from} ~ ${recon.to} · ${signed(recon.cells)}칸`}
      >
        <VStack gap={2}>
          <WorstTable rows={worstRows} unit={unit} />
          {/*  건조한 한 줄. 긴 까닭은 주석으로:
               · 어긋나는 쪽은 잡음이 아니라 위 몇 종목이 매일 같은 만큼 벌린다 — 당일잔량이
                 0 인데 전일잔량이 그대로 남아 있고 거래·상환이 0 이다. 즉 **원천의
                 전일대차잔량 행이 0 으로 안 내려간 것**이고 우리 셈이 틀린 게 아니다.
               · `KRC035…` 는 원금이자분리채권이다. */}
          <Text type="supporting" color="secondary">
            {`${signed(recon.cells)}칸 중 ${signed(
              recon.match,
            )}칸 일치 · 식 당일 − 전일 = 거래 − 상환 · 어긋남 원천 전일잔량 · KRC035 원금이자분리`}
          </Text>
        </VStack>
      </GroupCard>
    </VStack>
  )
}
