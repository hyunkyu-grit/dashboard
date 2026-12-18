import { describe, expect, it } from 'vitest'

/**
 * **패널 머리는 제목 하나 + 오른쪽 끝 한 줄이다.** 상태를 테두리 배지로 달지 않는다.
 *
 * 근거는 실측이다. 코이핀 12장(`C:\Users\<user>\Desktop\koyfin\`, 2026-11-04 오너 제공)에서
 * `082311` 한 화면의 패널 **15개 전부**가 「제목 글자 + 오른쪽 끝 작은 회색 아이콘」뿐이고
 * 상태 배지가 설 칸이 없다(`panelhead_usequity` 4배 확대). 우리는 제목 옆에 테두리 알약
 * (「일부」·「SOON」)을 달고 있었고, 그게 패널마다 서면서 머리가 세 토막이 됐다.
 *
 * ⚠ **지우는 게 아니라 옮기는 것이다.** 「일부」는 자료가 덜 찼다는 **사실**이고, 지우면
 *   화면이 덜 찬 표를 다 찬 표처럼 보여 준다. 테두리와 알약만 떼고 출처 줄 맨 앞에 세운다.
 *   저쪽에 없는 것은 「칸」이지 「사실」이 아니다.
 *
 * 글자가 아니라 **그려진 결과**를 본다 — `Panel` 은 훅이 없어서 그냥 부르면 원소가 나오고,
 * 그 `className` 이 화면에 나가는 글자다. 주석에 `border` 라고 적어 둬도 안 속는다.
 */
type El = { props?: { className?: string; children?: unknown } }

/** 원소 나무에서 **글자 `label` 하나만** 자식으로 가진 원소를 찾는다. */
function findByText(node: unknown, label: string): El | null {
  if (node == null || typeof node !== 'object') return null
  const el = node as El
  const kids = el.props?.children
  if (kids === label) return el
  const list = Array.isArray(kids) ? kids : [kids]
  for (const k of list) {
    const hit = findByText(k, label)
    if (hit) return hit
  }
  return null
}

async function panel(args: Record<string, unknown>): Promise<unknown> {
  const { Panel } = (await import('../components/Panel')) as { Panel: (p: never) => unknown }
  return Panel({ title: '시험 패널', children: null, ...args } as never)
}

describe('패널 머리', () => {
  it('상태를 **테두리 배지**로 달지 않는다', async () => {
    const tree = await panel({ status: 'partial', source: 'tbl · 2026-11-04' })
    const badge = findByText(tree, '일부')
    expect(badge, '「일부」 상태가 아예 사라졌다 — 지우는 게 아니라 옮기는 것이다').not.toBeNull()
    const cls = badge?.props?.className ?? ''
    expect(cls, `패널 머리에 테두리 배지를 달지 않는다: ${cls}`).not.toMatch(/\bborder\b/)
    expect(cls, `패널 머리에 테두리 배지를 달지 않는다 (둥근 알약): ${cls}`).not.toMatch(
      /\brounded-/,
    )
  })

  it('정상(`live`)은 아무 말도 안 한다 — 모든 패널에 배지를 달면 뜻이 없다', async () => {
    const tree = await panel({ status: 'live', source: 'tbl · 2026-11-04' })
    for (const w of ['일부', '빈칸', 'SOON'])
      expect(findByText(tree, w), `정상 패널에 「${w}」 가 섰다`).toBeNull()
  })

  it('출처는 그대로 선다 — 계보 한 줄은 코이핀도 적는다', async () => {
    const tree = await panel({ status: 'partial', source: 'tbl · 2026-11-04' })
    expect(findByText(tree, 'tbl · 2026-11-04'), '출처 줄이 사라졌다').not.toBeNull()
  })

  it('이 가드가 셀 대상이 실제로 있다 — 0 으로 통과하지 않는다', async () => {
    /* ★ `findByText` 가 깨지면 위 시험들이 「없다」로 **영영 초록**이 된다. 반드시 찾히는
     * 것 하나로 세는 쪽을 검사한다. */
    const tree = await panel({ status: 'live' })
    expect(findByText(tree, '시험 패널'), '제목조차 못 찾았다 — 세는 쪽이 깨졌다').not.toBeNull()
  })
})
