# -*- coding: utf-8 -*-
"""TS 로더와 파이썬 로더가 **같은 답**을 주는지 센다.

    uv run tools/check_registry_parity.py

★★★ **왜 있나.** 레지스트리를 JSON 으로 옮긴 까닭은 「웹과 브리프가 같은 것을 읽는다」인데,
  **읽는 코드가 둘**이다(`apps/web/lib/registry.ts` · `tools/registry.py`). 자료가 하나라도
  **푸는 방법이 갈리면** 같은 물음에 두 답이 나온다 — 실제로 한 번 갈렸다: 파이썬 쪽
  `direction()` 이 `kinds.*.direction` 의 **열쇠**(`rate`)를 그대로 돌려줬고 TS 는 그걸
  풀어 `down-good` 을 줬다. 둘 다 「맞다」고 보고하면서.

  ⇒ **값 하나를 두 로더로 읽어 비교한다.** 이것이 「JSON 한 파일」의 수락 기준이다.

⚠ 같은 JSON 을 두 번 파싱하는 것을 비교하는 게 아니다 — **각 로더의 공개 함수**를 부른다.
  파싱만 비교하면 푸는 쪽의 갈림을 못 본다(그게 실제로 난 결함이다).

⚠ **아직 못 재는 자리 하나 — 영어 레이블 되돌림.** 두 로더 다 `label ?? labelKo` 로 눕히는데
  지금 `label` 이 **전부 `null`** 이라 두 식이 같은 값을 준다 ⇒ 한쪽의 되돌림을 지워도
  **안 걸린다**(심은 결함으로 확인했다). 영어 레이블이 **하나라도** 들어오는 날 이 자가
  그 자리를 보게 되므로, 그때 플랜트를 다시 돌려라.
"""

from __future__ import annotations

import json
import os
import pathlib
import shutil
import tempfile
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
WEB = ROOT / 'apps' / 'web'
sys.path.insert(0, str(ROOT / 'tools'))
from scope import guard, require  # noqa: E402  — 「훑을 것이 0 이면 rc 2」

import registry as PY  # noqa: E402


def ts_side() -> dict:
    """TS 로더를 **vitest 안에서** 부른다 — `@/` 별칭과 JSON import 가 거기서만 풀린다.

    ★★★ **탐침은 리포 밖에 쓴다** [5.5 S4b · 5.4 실측]. 앞 판은 이 파일을
      `apps/web/lib/_parity_probe.test.ts` 로 **감시되는 나무 안에** 썼다가 지웠다.
      그런데 `apps/web/vitest.config.ts` 의 `include` 가 **`lib/**/*.test.ts`** 다 ⇒
      그 사이에 `pnpm test` 가 돌면 그 파일을 **집어 들고**, 곧 지워지므로
      `Cannot find module '…/lib/_parity_probe.test.ts'` 로 **한 문항이 깨진다.**
      5.4 에서 실제로 났다(106 파일 중 1 실패) — 그리고 그 실패는 **내 코드와 무관한**
      경합이라, 다음 사람이 엉뚱한 자리를 뒤진다.
    ⇒ 탐침과 그 산출물을 **시스템 임시 폴더**에 둔다. 리포 안에는 **아무것도** 안 생긴다.
    ⚠ vitest 의 명령줄 인자는 **`include` 위의 거르개**다(실측 2026-11-30:
      `.parity/probe.test.ts` 를 넘기면 `No test files found` + `filter`·`include` 를
      찍는다) ⇒ 바깥 파일을 돌리려면 **제 config** 가 필요하다. 그 config 는 앱의
      config 를 **들여와** `include` 와 `root` 만 덮는다 — 별칭을 베껴 적으면
      그쪽이 바뀌는 날 이 자가 조용히 다른 것을 재게 된다.
    """
    tmp = pathlib.Path(tempfile.mkdtemp(prefix='argus-parity-'))
    t = tmp / 'probe.test.ts'
    outfile = tmp / '_parity_ts.json'
    #   ★ config 는 **앱 안**이고 커밋돼 있다(그 파일 머리에 까닭이 있다) —
    #     임시 폴더에 두면 vite 가 그 옆에 `.vite-temp` 를 만들고 거기서 `vitest` 를
    #     못 찾는다(실측 2026-11-30 `ERR_MODULE_NOT_FOUND`). ⇒ 리포에 **전이 파일 0**.
    cfg = WEB / 'vitest.parity.config.mts'
    require(cfg.exists(), '대사 탐침 config', f'{cfg} 가 없다 — 커밋된 파일이다')
    body = (
        "import fs from 'node:fs'\n"
        "import { it } from 'vitest'\n"
        "import { allIds, asGood, changeDecimalsOf, coarsestPrecisionOf, decimalsOf, entry, kindOf, staleAfterBusinessDays } from '@/lib/registry'\n"
        "it('dump', () => {\n"
        "  const out: Record<string, unknown> = {}\n"
        "  for (const id of allIds()) {\n"
        "    const e = entry(id)\n"
        "    const k = kindOf(id)\n"
        "    out[id] = { label: e.label ?? e.labelKo, decimals: decimalsOf(id), unit: k.unit,\n"
        "      changeDecimals: changeDecimalsOf(id),\n"
        "      signed: k.signed, direction: k.direction, good: asGood(k.direction),\n"
        "      primarySource: e.primarySource, overrideReason: e.override?.reason ?? null,\n"
        "      sources: e.sources.join(','), coarsest: coarsestPrecisionOf(id) }\n"
        "  }\n"
        "  out['__globals__'] = {\n"
        "    stale_daily: staleAfterBusinessDays('daily'),\n"
        "    stale_weekly: staleAfterBusinessDays('weekly'),\n"
        "    stale_monthly: staleAfterBusinessDays('monthly'),\n"
        "  }\n"
        #   ★ **절대 경로로 쓴다** — vitest 가 `root` 로 cwd 를 옮기면
        #     상대 경로가 엉뚱한 자리에 떨어지고, 그러면 「못 읽었다」로 죽는다.
        "  fs.writeFileSync(" + json.dumps(str(outfile)) + ", JSON.stringify(out), 'utf8')\n"
        "})\n"
    )
    t.write_text(body, encoding='utf-8', newline='\n')
    try:
        #   탐침 경로는 **환경변수**로 넘긴다 — config 가 없으면 터진다(그 파일의 규율).
        env = {**os.environ, 'ARGUS_PARITY_PROBE': str(t)}
        r = subprocess.run(['npx', 'vitest', 'run', '--config', cfg.name,
                            '--reporter=dot'],
                           cwd=str(WEB), capture_output=True, text=True,
                           encoding='utf-8', errors='replace', shell=True, env=env)
        if not outfile.exists():
            print((r.stdout or '')[-1500:])
            print((r.stderr or '')[-1500:])
            raise SystemExit('⛔ TS 쪽을 못 읽었다')
        return json.loads(outfile.read_text(encoding='utf-8'))
    finally:
        #   ⚠ 리포 안에는 아무것도 안 만들었으므로 치울 것이 **임시 폴더뿐**이다.
        shutil.rmtree(tmp, ignore_errors=True)


def globals_side() -> dict:
    """계열 밖의 전역 칸 — 파이썬 로더가 **함수로** 내놓는 것만 센다."""
    return {
        'stale_daily': PY.stale_after_business_days('daily'),
        'stale_weekly': PY.stale_after_business_days('weekly'),
        'stale_monthly': PY.stale_after_business_days('monthly'),
    }


@guard
def main() -> int:
    ts = ts_side()
    PY.load(force=True)

    #   ★ **전역 칸을 빼먹었다 — 플랜트가 찾았다.** 처음엔 계열별 여섯 칸만 비교했고,
    #     `staleMultiple` 을 2 → 3 으로 바꾼 심은 결함이 **안 걸렸다**. 계열마다 같은 수를
    #     쓰는 칸(묵음 문턱·박자 폭)은 계열 비교로는 안 보인다 — 둘 다 같이 틀리기 때문이다.
    g_py = globals_side()
    g_ts = ts['__globals__']
    for k, want in g_py.items():
        got = g_ts.get(k)
        if got != want:
            print(f'✗ 전역 {k}: TS {got!r} ≠ 파이썬 {want!r}')
            bad_global = True
            break
    else:
        bad_global = False

    py_ids = set(PY.all_ids())
    #   ★ 두 로더가 **둘 다 비면** 집합이 같아서 통과한다 — 대사기의 가장 조용한
    #     고장이다(실측: `series` 를 비우니 rc 0). 셀 대상부터 요구한다.
    require(len(py_ids), '파이썬 로더가 읽은 계열')
    ts_ids = set(ts) - {'__globals__'}
    require(len(ts_ids), 'TS 로더가 읽은 계열')
    bad = 1 if bad_global else 0
    only_ts = sorted(ts_ids - py_ids)
    only_py = sorted(py_ids - ts_ids)
    if only_ts or only_py:
        print(f'✗ 계열 목록이 다르다 — TS 만: {only_ts[:5]} · 파이썬만: {only_py[:5]}')
        bad += 1

    for i in sorted(ts_ids & py_ids):
        t = ts[i]
        mine = {
            'label': PY.label(i),
            'decimals': PY.decimals(i),
            'changeDecimals': PY.change_decimals(i),
            'unit': PY.unit(i),
            'signed': PY.signed(i),
            'direction': PY.direction(i),
            'primarySource': PY.primary_source(i),
            'overrideReason': PY.override_reason(i),
            'sources': ','.join(PY.sources(i)),
            'coarsest': PY.coarsest_precision(i),
        }
        for key, want in mine.items():
            got = t.get(key)
            if got != want:
                print(f'✗ {i}.{key}: TS {got!r} ≠ 파이썬 {want!r}')
                bad += 1

    n = len(ts_ids & py_ids)
    if bad:
        print(f'\n⛔ {bad}건 갈렸다 ({n}계열 × 10칸 중) — 두 로더가 같은 답을 줘야 한다.')
        return 1
    print(f'✓ 두 로더가 **같은 답**이다 — {n}계열 × 10칸 = {n * 10}칸')
    return 0


if __name__ == '__main__':
    sys.exit(main())
