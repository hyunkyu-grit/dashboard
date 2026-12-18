"""레인 모듈을 import 할 수 있게 경로를 넣는다. 리포 밖은 건드리지 않는다."""

from __future__ import annotations

import sys
from pathlib import Path

LANE = Path(__file__).resolve().parents[1]
if str(LANE) not in sys.path:
    sys.path.insert(0, str(LANE))
