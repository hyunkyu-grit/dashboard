import {VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {MISSING, level, signed} from '@/lib/format'
import {byGroup, readScanTa} from '@/app/(shell)/scan/_data'
import {plain} from '@/src/ui/shell/plain'
import {GroupCard} from '../../fx/_GroupCard'
import {
  DefectTable,
  FullTable,
  GuardTable,
  type DefectRow,
  type FullRow,
  type GuardRow,
} from './_TaTables'

/* 지표 **원장** — 전수 · 가드 · 원천 모순. [OWNER 2026-11-20 2단계] 로 화면에서 빠져
 * **FIX › 대사**가 그린다(`admin/data-status?v=recon`). 파일은 그 화면 옆에 둔다 — 줄을
 * 짓는 셈이 그 표들과 한 몸이라 떼면 두 자리에서 갈린다.
 *
 * 옮긴 것 넷:
 *   · 3년·10년 국채선물 **전수**(종마다 내는 수 전부 · 100줄 ×2)
 *   · **가드 원장** — 무엇을 재고 무엇이 울렸나(151개)
 *   · **원천이 자기 자신과 모순인 자리**(4건 · 수는 안 고친다)
 * ★★★ **2026-11-23 — SCAN 의 Rule Test 탭이 통째로 빠졌다.** 그래서 「지표 N종 — 지금
 *   자리」 표를 그리던 화면이 없고, 이 원장 셋만 남는다. 파일도 SCAN 에서 **여기로**
 *   옮겼다 — 그리는 화면 옆에 둔다.
 */
export function TaAuditSection() {
  const d = readScanTa()
  if (!d) return null

  const guardRows: GuardRow[] = d.guards.map((g) => ({
    key: g.name,
    name: g.name,
    expect: g.expect,
    got: g.got,
    passed: g.passed ? '통과' : '떨어짐',
  }))

  const defectRows: DefectRow[] = d.dataDefects.map((x) => ({
    key: x.id,
    instrument: x.instrument,
    table: x.table,
    label: x.label,
    rows: signed(x.rows),
    worst: x.worst == null ? MISSING : level(x.worst, 4),
    dates: x.dates.join(' · '),
  }))

  const redGuards = d.guards.filter((g) => !g.passed)

  return (
    <VStack gap={2}>
      {/*  계보 — 종마다 내는 수 **전부**는 원장이지 답이 아니다. 접어서 아래로. */}
      {d.instruments.map((inst) => {
        const rows: FullRow[] = byGroup(inst.families).flatMap((g) =>
          g.rows.flatMap((f, fi) =>
            f.members.map((m, mi) => ({
              key: `${f.id}-${m.key}`,
              group: fi === 0 && mi === 0 ? g.group : '',
              family: mi === 0 ? f.label : '',
              member: m.label,
              value: level(m.value, m.digits),
              unit: m.unit,
              obs: signed(m.obs),
              bounded:
                f.bounded && m.key === f.headline ? `${f.bounded[0]} ~ ${f.bounded[1]}` : '',
              note: mi === 0 ? (plain(f.note) ?? '') : '',
            })),
          ),
        )
        return (
          <GroupCard
            key={inst.id}
            id={`scan.full.${inst.id}`}
            title={`${inst.label} 전수`}
            icon="lineage"
            summary={`${inst.table} · ${inst.asof} · ${signed(inst.obs)}일`}
            defaultOpen={false}
          >
            <FullTable rows={rows} />
          </GroupCard>
        )
      })}

      <GroupCard
        id="scan.guards"
        title="가드 원장 · 무엇을 재고 무엇이 울렸나"
        icon="lineage"
        summary={`${d.guards.length}개 · 떨어진 것 ${redGuards.length}개`}
        defaultOpen={false}
      >
        <GuardTable rows={guardRows} />
      </GroupCard>

      {d.dataDefects.length > 0 ? (
        <GroupCard
          id="scan.defects"
          title="원천이 자기 자신과 모순인 자리"
          icon="lineage"
          summary={`${d.dataDefects.length}건 · 수를 고치지 않았다`}
          defaultOpen={false}
        >
          <DefectTable rows={defectRows} />
        </GroupCard>
      ) : (
        <Text type="supporting" color="secondary">
          원천이 자기 자신과 모순인 자리 0건
        </Text>
      )}
    </VStack>
  )
}
