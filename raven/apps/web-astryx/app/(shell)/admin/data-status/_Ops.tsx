import {VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Absent} from '@/src/ui/shell/Absent'
import {MISSING, level, signed} from '@/lib/format'
import {GOOD, readMacroCore} from '@/app/(shell)/macro/_data'
import {countCommodity} from '../../fx/_data'
import {readCmdty} from '../../fx/_read'
import {GroupCard} from '../../fx/_GroupCard'
import {RepeatTable, type RepeatRow} from '../../fx/_Lineage'
import {
  EmbargoTable,
  ReconTable,
  type EmbargoRowView,
  type ReconRowView,
} from '../../macro/korea/_Tables'

/* FIX › 대사 › **계보·대사 묶음** — FICC·GLOBAL 화면에서 옮겨 왔다 [OWNER 2026-11-20 2단계].
 *
 * 옮긴 넷 — 전부 「우리 수와 원천의 수가 같나」이고 트레이더가 매일 볼 것이 아니다:
 *   · `fx/ags` 「원자재 — 직전과 값이 같은 계열」(낡은 값 탐지기)
 *   · `fx/ags` 「대사 — 덤프가 센 계열 ↔ 화면이 센 줄」
 *   · `macro/korea` 「대외 대사 — 원화 × 달러 × 환율」(잔차 한 줄)
 *   · `macro/korea` 「공표 엠바고 — 무엇을 왜 보류했나」
 * ★ **셈은 옛 자리의 것을 그대로** 부른다(`countCommodity` · `readMacroKorea` · 같은 표 부품) —
 *   두 번째 판본을 지으면 같은 물음의 수가 두 자리에서 갈린다.
 * ★ 전부 **접어 둔다**(`defaultOpen={false}`) — 대사는 「평소엔 안 보고 틀렸을 때 연다」.
 */

/** 공표 증명 꼬리표 — 옛 `macro/korea/page.tsx` 의 그 지도 **글자까지 그대로**.
 *  ⚠ 옮기면서 내가 한 번 다른 낱말(「일정·공표·없음」)로 적었다 — 그러면 같은 칸이 다른 말을
 *    하고 값 관문이 「글자가 바뀌었다」로 잡는다. 옮길 때 제일 쉽게 새는 자리다. */
const PROOF_LABEL: Record<string, string> = {
  schedule: '공표 일정 조인',
  'market-daily': '그날 장의 관측치',
  unscheduled: '공표 행 없음 · 보류',
}

export function OpsSection() {
  const cmdty = readCmdty()
  const kr = readMacroCore()

  const c = cmdty?.d.commodity ?? null
  const tally = c ? countCommodity(c) : null
  const watch = c?.repeats ?? null
  const rare: RepeatRow[] = (watch?.rare ?? []).map((r): RepeatRow => ({
    key: r.ticker,
    label: r.label,
    ticker: r.ticker,
    prevAt: r.prevAt ?? null,
    asof: r.asof ?? null,
    now: r.now,
    repeatRate: r.repeatRate,
  }))

  const reconRows: ReconRowView[] = (kr?.dash.recon.rows ?? []).map((r): ReconRowView => ({
    key: r.id,
    label: r.label,
    period: `${r.period} 대 ${r.yearAgo}`,
    krwText: level(r.krwYoY, 2),
    usdText: level(r.usdYoY, 2),
    fxText: level(r.fxYoY, 2),
    impliedText: level(r.impliedKrwYoY, 2),
    residual: r.residual,
    note: `${r.label}: ${r.oecdSource} 대 ${r.bopSource} · 환율 ${r.fxLabel} ${level(
      r.fxYear,
      2,
    )} 에서 ${level(r.fxNow, 2)} 로.`,
  }))
  const embRows: EmbargoRowView[] = (kr?.embargo.rows ?? []).map((r): EmbargoRowView => ({
    key: r.statCode,
    statCode: r.statCode,
    statName: r.statName,
    proof: PROOF_LABEL[r.proof] ?? r.proof,
    lastRelease: r.lastRelease ?? MISSING,
    used: r.usedOnThisScreen ? '쓴다' : r.used ? '증명됨 · 안 씀' : '보류',
    detail: r.detail,
  }))

  return (
    <VStack gap={2}>
      <GroupCard
        id="fix.repeats"
        title={
          watch
            ? `원자재 · 직전과 값이 같은 계열 ${signed(watch.sameAsPrev)} / ${signed(watch.checked)}`
            : '원자재 · 직전과 값이 같은 계열'
        }
        icon="lineage"
        summary={`${watch?.asof ?? ''} 기준`}
        defaultOpen={false}
      >
        <VStack gap={2}>
          {rare.length === 0 ? (
            <Absent
              kind="no-data"
              what="평소와 다르게 직전과 같은 값인 계열"
              detail={
                watch
                  ? `직전과 같은 값 ${watch.sameAsPrev}개 전부 평소에도 자주 같은 계열 · 그 0.00 은 안 움직인 것.`
                  : '덤프 미수신'
              }
            />
          ) : (
            <RepeatTable rows={rare} />
          )}
          {watch && (
            <Text type="supporting" color="secondary">
              {`평소 중복 비율 ${level(watch.rareThreshold * 100, 0)}% 밑인 계열만 · 문턱은 판정이 아니라 자리`}
            </Text>
          )}
        </VStack>
      </GroupCard>

      <GroupCard
        id="fix.cmdtytally"
        title="대사 · 덤프가 센 계열 ↔ 화면이 센 줄"
        icon="lineage"
        summary={`덤프 ${cmdty?.d.generated ?? MISSING}`}
        defaultOpen={false}
      >
        <Text type="supporting" color="secondary">
          {c && tally
            ? `덤프 ${signed(c.series)} · 화면 묶음 ${signed(tally.groups)} · 줄 ${signed(tally.rows)} · ` +
              `수준이 표시된 줄 ${signed(tally.live)} · 기간 ${c.from ?? MISSING} ~ ${c.asof ?? MISSING}`
            : '원자재 덤프 미수신'}
        </Text>
      </GroupCard>

      <GroupCard
        id="macro.recon"
        title="대외 대사 · 원화 × 달러 × 환율"
        icon="lineage"
        summary="oecd_vintage × ecos × DEXKOUS"
        defaultOpen={false}
      >
        {reconRows.length === 0 ? (
          <Absent kind="no-data" what="원화 × 달러 × 환율 잔차" />
        ) : (
          <ReconTable rows={reconRows} good={GOOD.unknown} />
        )}
      </GroupCard>

      <GroupCard
        id="macro.embargo"
        title="공표 엠바고 · 무엇을 왜 보류했나"
        icon="lineage"
        summary="ecos.parquet × bok_schedule.parquet · 공표 증명된 계열만"
        defaultOpen={false}
      >
        {embRows.length === 0 ? (
          <Absent kind="no-data" what="보류한 계열" />
        ) : (
          <EmbargoTable rows={embRows} />
        )}
      </GroupCard>
    </VStack>
  )
}
