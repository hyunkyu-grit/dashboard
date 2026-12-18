/* 레지스트리 **두 로더 대사**의 탐침만 돌리는 config [5.5 S4b].
 *
 * ★★★ **왜 따로 있나.** `tools/check_registry_parity.py` 는 TS 로더를 vitest 안에서
 *   불러야 한다(`@/` 별칭과 JSON import 가 거기서만 풀린다). 앞 판은 그 탐침을
 *   `lib/_parity_probe.test.ts` 로 **감시되는 나무 안에** 쓰고 지웠다. 그런데
 *   `vitest.config.ts` 의 `include` 가 `lib/**\/*.test.ts` 다 ⇒ 그 사이에 `pnpm test`
 *   가 돌면 그 파일을 **집어 들고**, 곧 지워지므로 `Cannot find module …` 로 **한 문항이
 *   깨진다.** 5.4 에서 실제로 났고(106 파일 중 1 실패) 그 실패는 **코드와 무관한 경합**
 *   이라 다음 사람이 엉뚱한 자리를 뒤진다.
 *
 * ★ **왜 config 는 앱 안에 있나 — 밖에서는 안 된다.** 임시 폴더에 config 를 두면
 *   vite 가 그 옆에 `.vite-temp` 를 만들고 거기서 `vitest` 를 못 찾는다(실측
 *   2026-11-30: `ERR_MODULE_NOT_FOUND: Cannot find package 'vitest' imported from
 *   C:\Users\<user>\node_modules\.vite-temp\…`). ⇒ **config 는 앱 안 · 탐침은 밖.**
 *   이 파일 이름은 `*.test.ts` 가 **아니므로** `pnpm test` 가 집을 수 없다 — 그것이
 *   경합을 없애는 자리다.
 *
 * ★ 별칭·환경을 **베껴 적지 않는다** — 앱 config 를 들여와 `include` 만 덮는다.
 *   베끼면 저쪽이 바뀌는 날 이 자가 조용히 다른 것을 재게 된다(2026-11-20 에 별칭
 *   한 줄이 없어 시험 12개가 조용히 사라진 적이 있다).
 *
 * ⚠ 탐침 경로는 **환경변수**로 온다. 없으면 **터진다** — 비우고 돌면 「0 파일」이
 *   되고, 0 파일의 대사는 **늘 통과**다(이 리포가 「울리지 않는 자」라 부르는 것).
 */
import {mergeConfig} from 'vitest/config'
import base from './vitest.config'

const probe = process.env.ARGUS_PARITY_PROBE
if (!probe) {
  throw new Error(
    'ARGUS_PARITY_PROBE 가 없다 — 탐침 경로를 주지 않으면 0 파일로 돌고 ' +
      '0 파일의 대사는 늘 통과다. tools/check_registry_parity.py 가 넘긴다.',
  )
}

export default mergeConfig(base, {
  test: {
    /* 탐침 **하나만** 돈다. 앱의 `include` 는 덮인다. */
    include: [probe.replaceAll('\\', '/')],
    exclude: [],
  },
})
