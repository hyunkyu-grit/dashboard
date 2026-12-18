import type {ScreenStatus} from '@/lib/ia'
import {type CmdtyGroup,
  FX_BBG_SOURCE,
  type FxBbg,
  badge,
  pickSources,
  readFxBbg,
  stalest,
  statusOf} from './_data'

/* 원자재 네 화면이 **같은 원천·같은 기준일 줄**을 적게 하는 자리.
 *
 * ★ 옛 `_CmdtyGroup.tsx` 의 읽기 쪽을 그대로 받았다 — 글자(`badge(...)`)까지 같다.
 *   같은 줄이 네 화면에 서므로 한 벌로 둔다(두 벌을 두면 한 벌이 반드시 낡는다).
 */
export type CmdtyView = {d: FxBbg; source: string; status: ScreenStatus}

export const CMDTY_SOURCE = FX_BBG_SOURCE

export function readCmdty(): CmdtyView | null {
  const d = readFxBbg()
  if (!d) return null
  const src = pickSources(d.sources, ['bbg_timeseries'])
  return {
    d,
    source: badge(stalest(src), `${d.commodity.window}영업일 창`),
    status: statusOf(stalest(src)?.level),
  }
}

export function groupOf(d: FxBbg, id: string): CmdtyGroup | null {
  return d.commodity.groups.find((g) => g.id === id) ?? null
}

