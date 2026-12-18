/* 원천 레지스트리를 **화면이 읽는 자리** — `apps/web/lib/sources.json` 한 장이 정본이다.
 *
 * ★★★ **웹이 그 파일을 읽은 적이 없었다** (실측 2026-11-25). 그 파일 머리말은
 *   「언어 중립 JSON 하나를 **웹이 import 하고** 파이썬(`tools/sources.py`)과
 *   Huginn 이 같은 파일을 읽는다」라 적어 두었는데, 읽는 쪽은 파이썬 둘뿐이었다
 *   (`grep` 으로 TS 소비자 **0**). 그래서 `econ-calendar` 의 `sourceLabel`
 *   (「Investing.com / TradingEconomics (스크레이퍼)」)이 레지스트리에 **있는데도**
 *   CALENDAR 화면에는 한 번도 안 섰다 — [D1] 「원천 라벨을 화면에 적는다」가 지켜지지
 *   않고 있었고, 아무도 그걸 재지 않았다.
 *
 * ⚠ **글자를 화면에 베껴 적지 않는다.** 여기를 지나야 레지스트리가 바뀔 때 화면이 따라온다.
 * ⚠ 없는 자를 물으면 `null` 이다 — 빈 글자를 돌려주면 「라벨이 없는 원천」과
 *   「이름을 잘못 쳤다」가 같은 얼굴이 된다.
 */
import registry from '@/lib/sources.json'

type SourceEntry = {
  id: string
  loc?: string
  status?: string
  /** 사람이 읽는 원천 이름 — 화면 출처 줄에 그대로 선다. 없는 원천이 더 많다. */
  sourceLabel?: string
  notes?: string
  accept?: string
}

const BY_ID = new Map<string, SourceEntry>(
  ((registry as {sources?: SourceEntry[]}).sources ?? []).map((s) => [s.id, s]),
)

/** 그 원천의 **사람이 읽는 이름**. 레지스트리에 없거나 라벨이 없으면 `null`. */
export function sourceLabel(id: string): string | null {
  return BY_ID.get(id)?.sourceLabel ?? null
}

/** 그 원천의 상태(`live` · `stale-by-design` · `frozen` · `dead`). 없으면 `null`. */
export function sourceStatus(id: string): string | null {
  return BY_ID.get(id)?.status ?? null
}
