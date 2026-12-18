"""토큰·캐논이 어긋나면 **고친 그 자리에서** 알려 준다.

왜 훅인가: 같은 규칙을 산문으로 적어 두면 읽는 사람에 따라 지켜지고, 다음 달에는 안 지켜진다.
대사기를 끝에만 돌리면 어긋난 줄 한참 뒤에 발견한다. 쓰는 순간 보는 쪽이 싸다.

막지는 않는다(exit 0). 차단(exit 2)은 오탐 한 번에 작업이 멈추므로, 먼저 **말해 주기만** 하고
정말 못 참을 자리가 생기면 그때 올린다. 「범위를 좁게 잡지 않는다」의 반대편 — 세게 잡기 전에
울려는 보게 한다.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(os.environ.get("CLAUDE_PROJECT_DIR", Path(__file__).resolve().parents[2]))

# 이 중 하나라도 건드렸을 때만 돈다 — 모든 편집마다 돌면 느리고 시끄럽다
WATCHED = ("theme/", "globals.css", "DESIGN.md", "tools/contrast_grid.py")


def main() -> int:
    try:
        payload = json.load(sys.stdin)
    except Exception:
        return 0  # 훅이 입력을 못 읽었다고 작업을 막지 않는다

    path = str(
        (payload.get("tool_input") or {}).get("file_path")
        or (payload.get("tool_input") or {}).get("path")
        or ""
    ).replace("\\", "/")
    if not path or not any(w in path for w in WATCHED):
        return 0

    verify = ROOT / "tools" / "verify_plan.py"
    if not verify.exists():
        return 0
    try:
        r = subprocess.run(
            [sys.executable, str(verify)],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=25,
            cwd=str(ROOT),
        )
    except Exception:
        return 0
    if r.returncode == 0:
        return 0

    fails = [ln.strip() for ln in (r.stdout or "").splitlines() if "FAIL" in ln]
    print(
        "토큰 대사가 어긋났습니다 (`python tools/verify_plan.py`):\n"
        + "\n".join(f"  {f}" for f in fails[:6]),
        file=sys.stderr,
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
