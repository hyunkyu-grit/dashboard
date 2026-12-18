# -*- coding: utf-8 -*-
"""두 로더 대사기(`check_registry_parity.py`)가 **울 수 있나** — 심은 결함 셋.

    uv run tools/prove_registry_parity.py

★★★ 이 스크립트가 **대사기의 빈틈 하나를 찾았다**: 처음 판은 계열별 여섯 칸만 비교했고,
  묵음 문턱처럼 **계열마다 같은 수를 쓰는 전역 칸**은 둘이 같이 틀려서 안 보였다.
  그래서 대사기에 전역 비교를 더했다.

⚠ **패리티의 플랜트는 「한쪽만 깨는 것」이어야 한다.** JSON 값을 바꾸면 두 로더가 같이
  바뀌어 패리티는 원리상 조용하다 — 그 값은 `guards/registry.test.ts` 가 지킨다.
  첫 판에서 그걸 몰라 플랜트 둘을 잘못 겨눴고, 「심었는데 초록」이 가드 구멍인지
  플랜트 오류인지 **먼저 가르는** 규율이 그 자리를 벌었다.

되돌리기는 **바이트 단위**다(`read_bytes`/`write_bytes`).
"""
import pathlib
import subprocess
import sys

ROOT = pathlib.Path('.').resolve()
TOOL = ROOT / 'tools' / 'check_registry_parity.py'

PLANTS = [
    (
        '파이썬 쪽이 방향 열쇠를 안 푼다 (실제로 났던 결함)',
        ROOT / 'tools' / 'registry.py',
        "    got = d['direction'].get(key)",
        "    got = key  # 안 풀고 그대로",
    ),
    #   ── 보류: 영어 레이블이 들어오는 날 켜진다 ──────────────────────────────
    #   [OWNER 2026-11-05 ④] 「영어 레이블 펄은 **지우지 말고 보류로 표시**한다 —
    #     56개가 들어오면 켜진다.」
    #   지금은 `label` 이 전부 `null` 이라 두 로더의 `label ?? labelKo` 가 같은 값을 주고
    #   **원리상 안 걸린다**. 레이블이 하나라도 들어오면 이 펄이 **되돌림의 갈림**을 잡는다.
    #   ⚠ 그날 `PENDING` 을 `PLANTS` 로 옮기고 다시 돌려라 — 안 옮기면 그 자리는 영영
    #     안 재진다(「심지도 못했다」와 같은 꼴이다).
    #   (name, path, find, repl)
    #   ('파이썬 쪽이 영어 레이블을 무시한다',
    #    ROOT / 'tools' / 'registry.py',
    #    "    return e['label'] or e['labelKo']",
    #    "    return e['labelKo']  # 영어를 무시"),
    #
    #   ⚠ 앞 판의 둘째·셋째 플랜트는 **내가 잘못 겨눴다**:
    #     · 「영어 레이블 되돌림을 지운다」 — `label` 이 전부 `null` 이라 두 식이 같은 값을
    #       준다 ⇒ 원리상 지금은 못 잡는다(그 사실을 자의 머리말에 적었다).
    #     · 「JSON 의 `staleMultiple` 을 바꾼다」 — **두 로더가 같은 파일을 읽으니** 둘이
    #       같이 바뀌고 패리티는 원리상 조용하다. 그 값은 `guards/registry.test.ts` 가 지킨다.
    #     ⇒ 패리티의 플랜트는 **한쪽만 깨는 것**이어야 한다.
    (
        '파이썬 쪽 단위를 늘 빈 글자로 (한쪽만 깬다)',
        ROOT / 'tools' / 'registry.py',
        "    return str(kind(series_id)['unit'])",
        "    return ''  # 한쪽만 깬다",
    ),
    (
        '파이썬 쪽 묵음 문턱이 배수를 안 곱한다 (전역 칸 — 플랜트가 찾은 빈틈)',
        ROOT / 'tools' / 'registry.py',
        "    return int(span) * int(d['staleMultiple'])",
        "    return int(span)  # 배수를 안 곱한다",
    ),
]


def run() -> int:
    r = subprocess.run([sys.executable, str(TOOL)], cwd=str(ROOT),
                       capture_output=True, text=True, encoding='utf-8', errors='replace')
    return r.returncode


rc = run()
if rc != 0:
    print(f'⛔ 깨끗한 상태에서 이미 빨갛다(rc {rc})')
    raise SystemExit(2)
print(f'깨끗한 상태 초록 확인. 결함 {len(PLANTS)}개를 하나씩 심는다.\n')

caught = 0
for name, path, find, repl in PLANTS:
    raw = path.read_bytes()
    text = raw.decode('utf-8')
    if find not in text:
        print(f'  SKIP {name}  ← 심을 자리를 못 찾음 ({path.name})')
        continue
    try:
        path.write_bytes(text.replace(find, repl, 1).encode('utf-8'))
        rc = run()
        if rc == 1:
            print(f'  OK   {name}')
            caught += 1
        else:
            print(f'  FAIL {name}  ← rc {rc}')
    finally:
        path.write_bytes(raw)
        if path.read_bytes() != raw:
            print(f'  ⛔ 되돌리기 실패: {path}')
            raise SystemExit(3)

rc = run()
print(f'\n{caught}/{len(PLANTS)} 잡혔다 · 복구 후: {"초록" if rc == 0 else f"⛔ 빨강(rc {rc})"}')
