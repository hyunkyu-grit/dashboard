import {Text} from '@astryxdesign/core/Text'
import {Panel} from '@/src/ui/shell/Panel'
import {RowSnap} from '@/src/ui/shell/RowSnap'
import {FLOW_FUTURES_FILE, flowMonitorView} from '@/app/(shell)/flow/_data'
import {FlowBoard} from './FlowBoard'

/* 수급 — 읽기는 **전부 서버에서**. 셈·서식은 `apps/web` 것을 그대로 부른다.
 *
 * ★ 2026-11-23 에 **덮개 줄을 지웠다.** 앞 판은 머리에 「기준일 · 누적 기준 · 원천 셋」을
 *   한 줄로 깔았고 그 줄이 본문 상자를 **23px** 먹었다(실측: 수급 630 ↔ 보유 653).
 *   「누적 기준 2023-01-02」은 그 줄과 표 머리와 그림 머리에 **세 번** 섰다.
 *   ⇒ 기준일은 **패널마다 제 `source`** 에, 원천 글자는 **ⓘ 뒤**에 간다(코이핀의 그 자리).
 * ★ 조각이 쓰는 것은 **이미 다 센 수와 글자**다 — 클라이언트는 탭 창구를 못 들인다
 *   (그 입구가 `node:fs` 를 끌고 온다).
 */
export const dynamic = 'force-dynamic'

export default function FlowRecapPage() {
  const view = flowMonitorView()

  if (view.groups.length === 0) {
    return (
      <Panel title="수급" status="empty">
        <Text type="supporting" color="secondary">
          {`국채선물 투자자 모니터 · 덤프 없음 (${FLOW_FUTURES_FILE})`}
        </Text>
      </Panel>
    )
  }

  return (
    <>
      <FlowBoard view={view} />
      {/*  ★ **반 줄을 없앤다** — 구르는 패널의 키를 줄 경계에 맞춘다. 아무것도 안 그린다. */}
      <RowSnap />
    </>
  )
}
