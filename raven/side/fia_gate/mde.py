"""MDE 규약 — 이 레인은 `krw-transmission-path` 의 정본을 **그대로** 쓴다.

정본: `01_research/krw-transmission-path/src/mde.py` (2026-10-28 통일).
거기에 적힌 사고의 요지: 레인이 쓰던 `1.645 × SE` 는 **단측 5% 임계값**(검정력 50%)
이지 관례적 MDE 가 아니었고, 그걸 「MDE」라 불러서 음성 결과가 실제보다 정보력 있어
보였다. 환산계수 1.70.

    MDE   = (1.96 + 0.8416) × SE = 2.802 × SE   ← 양측 5% · 검정력 80%
    임계값 = 1.645 × SE                          ← 단측 5% · 검정력 50%

**둘을 같이 찍는다.**

왜 복사해 적었나: 정본은 다른 리포(`01_research`)에 있어 import 경로가 이 리포 밖을
가리킨다. 그래서 수는 여기에 두고, **정본과 같은지는 기계가 대조한다** —
`tests/test_mde_matches_canon.py` 가 정본 파일을 읽어 K_MDE·K_CRIT 를 비교한다.
정본이 바뀌면 그 시험이 빨개진다. (같은 수를 두 자리에 적는 값은 대조시험으로 낸다.)
"""

from __future__ import annotations

#: 정본 파일 자리 — 대조시험이 읽는다.
CANON_PATH = (
    r"C:\Users\<user>\Desktop\Assistant\Project"
    r"\01_research\krw-transmission-path\src\mde.py"
)

Z_975 = 1.959963985
Z_80 = 0.8416212336

#: 관례적 MDE 계수 — 양측 5% · 검정력 80%
K_MDE = Z_975 + Z_80          # 2.8016

#: 단측 5% 임계값 계수 — 검정력 50%. 「유의한가」에만 쓴다.
K_CRIT = 1.645

#: 1.645 판 → 80% 판 환산계수
RATIO = K_MDE / K_CRIT        # 1.7030


def mde(se: float) -> float:
    """검정력 80% MDE."""
    return K_MDE * se


def crit(se: float) -> float:
    """단측 5% 임계값(검정력 50%)."""
    return K_CRIT * se


def fmt(se: float, nd: int = 3) -> str:
    """로그 한 토막 — 둘을 같이 적는다."""
    return f"MDE {K_MDE * se:.{nd}f} (crit {K_CRIT * se:.{nd}f})"


def readable(est: float, se: float, nd: int = 3) -> str:
    """추정치 + 두 자 — 음성을 읽을 때 쓸 한 줄."""
    return f"est {est:.{nd}f}  SE {se:.{nd}f}  " + fmt(se, nd)
