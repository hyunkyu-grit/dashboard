# -*- coding: utf-8 -*-
"""게이트(`tools/gate.py`)가 **울 수 있나** — 심은 결함 다섯.

    uv run tools/prove_gate.py

★★★ **왜 있나.** 게이트가 조용히 통과시키면 그 뒤 모든 커밋이 미검증으로 쌓인다 — 실제로
  `pnpm verify` 가 `ea101d4` 부터 빨갰고 아무도 안 돌렸다. 그래서 게이트 자신을 센다.

심는 것 **다섯**:
  ① 허용목록에 **없는** 검사가 빨개지면 실패하나 (게이트의 본업)
  ② 허용된 항목이 **끝난 이정표**에 매여 있으면 실패하나 (허용목록 영구화 방지)
  ③ 허용목록을 **비우면** 알려진 빨강 둘이 게이트를 깨나 (허용이 진짜 쓰이고 있나)
  ④ **사람이 읽는 요약**을 바꿔도 통과하나 (게이트가 그걸 안 읽는지)
  ⑤ **기계가 읽는 줄**을 바꾸면 죽나 (계약이 계약인지)
     ★ ④⑤ 가 **한 쌍**이다 — 겨눔 규칙대로 **한쪽만** 깬다. 앞 판은 이 자리를 「출력 꼴」
       하나로 보고 세 번 헛디뎠다; 기계용 줄이 생기면서 **두 쪽이 갈렸고** 그래서 잡힌다.

되돌리기는 **바이트 + sha256** 이다.
"""

from __future__ import annotations

import hashlib
import json
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
GATE = ROOT / 'tools' / 'gate.py'
ALLOW = ROOT / 'tools' / 'gate_allowlist.json'
EOL = ROOT / 'tools' / 'check_eol.py'
VP = ROOT / 'tools' / 'verify_plan.py'


def run_gate() -> tuple[int, str]:
    r = subprocess.run([sys.executable, str(GATE)], cwd=str(ROOT), capture_output=True,
                       text=True, encoding='utf-8', errors='replace')
    return r.returncode, (r.stdout or '') + (r.stderr or '')


def swap(path: pathlib.Path, find: str, repl: str, want_rc: int, want_text: str, name: str) -> bool:
    raw = path.read_bytes()
    before = hashlib.sha256(raw).hexdigest()
    text = raw.decode('utf-8')
    if find not in text:
        print(f'  MISS {name}  ← 앵커를 못 찾았다 ({path.name})')
        return False
    try:
        path.write_bytes(text.replace(find, repl, 1).encode('utf-8'))
        rc, out = run_gate()
        ok = rc == want_rc and want_text in out
        print(f'  {"OK  " if ok else "FAIL"} {name}  (rc {rc}, 기대 {want_rc})')
        if not ok:
            for ln in [x for x in out.splitlines() if x.strip()][-4:]:
                print(f'       {ln[:110]}')
        return ok
    finally:
        path.write_bytes(raw)
        if hashlib.sha256(path.read_bytes()).hexdigest() != before:
            raise SystemExit(f'⛔ 되돌리기 실패: {path}')


def main() -> int:
    rc, _ = run_gate()
    if rc != 0:
        print(f'⛔ 깨끗한 상태에서 이미 빨갛다(rc {rc})')
        return 2
    print('깨끗한 상태 초록 확인. 결함 5개를 하나씩 심는다.\n')

    ok = 0

    # ① 허용목록 밖의 검사를 깨뜨린다 — `check_eol.py` 가 늘 1 을 돌려주게.
    ok += swap(
        EOL,
        "    if not hard:\n        print('\\n✓ **기계가 글자로 읽는 파일에 CRLF 0**')\n        return 0",
        "    if not hard:\n        print('심은 결함')\n        return 1",
        1, '게이트 빨강', '허용목록 밖의 검사가 빨개짐 → 실패',
    )

    # ② 끝난 이정표에 매인 항목이 남아 있다.
    d = json.loads(ALLOW.read_text(encoding='utf-8'))
    ok += swap(
        ALLOW,
        '"token-step": false',
        '"token-step": true',
        2, '끝난 이정표에 매인 허용 항목', '이정표가 끝났는데 허용 항목이 남음 → 실패',
    )

    # ③ 허용목록을 비우면 알려진 빨강 둘이 게이트를 깬다(허용이 진짜 쓰이고 있나).
    empty = dict(d)
    empty['allow'] = []
    ok += swap(
        ALLOW,
        ALLOW.read_text(encoding='utf-8'),
        json.dumps(empty, ensure_ascii=False, indent=1) + '\n',
        1, '게이트 빨강', '허용목록을 비우면 알려진 빨강이 깬다',
    )

    # ── ④⑤ [OWNER 2026-11-05 ③] 기계용 줄이 계약이다 — **한쪽만** 깨는 플랜트 둘
    #   ④ 사람이 읽는 요약을 바꿔도 게이트는 **통과해야** 한다(그걸 안 읽으므로).
    ok += swap(
        VP,
        '/{len(CHECKS)} 통과',
        '/{len(CHECKS)} 개 OK',
        0, '게이트 초록', '사람 요약을 바꿔도 통과 (게이트는 JSON 만 읽는다)',
    )
    #   ⑤ 기계용 줄의 **표시**를 바꾸면 게이트가 **죽어야** 한다.
    ok += swap(
        VP,
        'VERIFY_PLAN_JSON ',
        'VERIFY_PLAN_OUT ',
        1, 'VERIFY_PLAN_JSON', '기계용 줄 표시를 바꾸면 게이트가 죽는다',
    )

    rc, _ = run_gate()
    print(f'\n{ok}/5 잡혔다 · 복구 후: {"초록" if rc == 0 else f"⛔ 빨강(rc {rc})"}')
    return 0 if ok == 5 and rc == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
