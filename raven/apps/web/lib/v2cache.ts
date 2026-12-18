import fs from 'node:fs'
import path from 'node:path'
import { v2 } from './api'

/**
 * `:8200` 응답을 **덤프 시각에 떠 둔 것**을 읽는다. 없으면 **살아 있는 `:8200`** 으로
 * 떨어진다 — 그래서 이 모듈을 끼우는 것은 **값을 바꿀 수 없다.**
 *
 * ★★★ **왜 생겼나 (실측 2026-12-02 · 레인 SPEED).** 화면 75개 중 **셋**이 서버 렌더
 *   도중에 `:8200` 을 기다렸고, 그 셋이 TTFB 표의 꼭대기를 다 차지했다:
 *     · `/scan/rv`      2,038 ms  — `rv/analysis`(886) + `rv/analysis?h=3`(1,083) + 첫 칸 이력
 *     · `/curve/credit`   763 ms  — `lab/creditdts`(589)
 *     · `/scan/mr`        511 ms  — `mr/board`(88) + `mr/history/*` 25벌(직렬 1,812)
 *   나머지 72개의 TTFB 중앙은 **64 ms** 다. 즉 느림은 우리 코드가 아니라 **대기**다.
 * ★★★ **나란히 불러도 안 빨라진다** — `/scan/rv` 는 `Promise.all` 로 둘을 같이 부르는데도
 *   TTFB 가 둘의 **합**에 앉는다(886+1,083 = 1,969 ≈ 실측 2,038) ⇒ 저쪽이 **한 번에
 *   하나**를 처리한다. 그러니 우리 쪽에서 「더 빨리 부르는」 길은 없다. 남는 길은
 *   **부르지 않는 것**이고, 그게 이 파일이다.
 *
 * ★★★ **왜 묵은 수를 보이지 않나 — 셋 다 T-1 종가다.** 실측 2026-12-02 15:4x:
 *   `rv/analysis.asof = {creditMatrix: 2026-12-01, irs: 2026-12-01}` ·
 *   `mr/board.asof = {bss/fut/irs: 2026-12-01}` · `lab/creditdts.asof = 2026-12-01`.
 *   `mr/board` 를 몇 분 사이에 두 번 떠서 sha256 이 **같았다**(`2e2a002a497ec560`).
 *   ⇒ 이 셋은 **장중에 안 움직인다.** 덤프 박자(08:45 · 16:10 · 22:45)로 뜨는 것이
 *     「덜 최신인 수」가 아니라 **같은 수**다. 이 리포의 다른 화면 전부가 이미 그 박자다.
 *   ⚠ 이 가정이 깨지는 날(저쪽이 장중 갱신을 시작하는 날) **고칠 자리는 덤프 박자**이고
 *     이 파일이 아니다. 지키는 자: `scripts/dump_v2_cache.py` 가 `asof` 를 같이 적어 두고,
 *     `_index.json` 의 `asof` 를 사람이 `check_asof` 와 견줄 수 있다.
 *
 * ★ **못 찾으면 살아 있는 쪽으로 떨어진다.** 새로 뜬 리포·덤프가 안 돈 아침·경로를
 *   오타 낸 날 — 전부 **느려지기만** 하고 수는 그대로다. 「조용히 다른 수」가 **원리상**
 *   안 생기는 것이 이 설계의 전부다.
 * ⚠ 그 대가: 배선이 끊겨도 **아무것도 빨개지지 않는다**(느려질 뿐). 그래서 끊김을
 *   세는 자리가 둘 있다 — `_index.json` 의 `paths` 수와 `after.md` 의 TTFB 다.
 */

/** 리포 안 — `public/data` 는 서버 cwd(`apps/web-astryx` 또는 `apps/web`) 기준이다. */
function dir(): string {
  return path.join(process.env.ARGUS_WEB_DIR ?? process.cwd(), 'public', 'data', 'v2_cache')
}

/**
 * `:8200` 경로 → 파일 이름. **`scripts/dump_v2_cache.py::slug` 와 같은 식**이어야 한다
 * (한쪽만 고치면 캐시를 영영 못 찾고 **조용히 느려진다** — 그 꼴을 막는 자가
 * `guards/v2cache-slug.test.ts` 다).
 */
export function slug(p: string): string {
  return `${p.replace(/[^A-Za-z0-9._-]+/g, '_')}.json`
}

/** 떠 둔 것의 봉투 — `payload` 가 `:8200` 이 준 몸통 **그대로**다. */
type Envelope<T> = { path: string; fetchedAt: string; payload: T }

/**
 * 떠 둔 것이 있으면 그것을, 없으면 `v2()` 를. **요청마다 파일을 다시 읽는다** —
 * 덤프가 돌면 **다시 띄우지 않아도** 그 자리에서 새 수가 선다(실측: 50KB 읽고 푸는 데
 * 1~2 ms 라 메모리 캐시를 둘 까닭이 없었다 · `after.md`).
 */
export async function v2cached<T>(p: string): Promise<T> {
  try {
    const raw = fs.readFileSync(path.join(dir(), slug(p)), 'utf8')
    const env = JSON.parse(raw) as Envelope<T>
    /*  ★★★ **빈 봉투는 「값 없음」이 아니라 「못 읽었다」다.** 덤프는 `write_text` 라
     *    원자적이지 않아서 **쓰는 중에** 요청이 닿으면 반쪽 파일을 읽을 수 있다(그때는
     *    `JSON.parse` 가 터져 아래 `catch` 로 간다). 그런데 `payload` 키만 없는 꼴은
     *    **안 터지고** `undefined` 를 돌려주고, 그러면 화면이 빈 칸이나 500 이 된다 —
     *    「0 과 아직 못 잰다를 섞지 않는다」가 깨지는 자리다. ⇒ 그것도 **못 읽은 것**으로
     *    세어 살아 있는 `:8200` 으로 떨어뜨린다. */
    if (env?.payload === undefined) throw new Error(`v2cache: payload 없는 봉투 ${p}`)
    return env.payload
  } catch {
    return v2<T>(p)
  }
}
