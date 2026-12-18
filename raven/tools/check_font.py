"""싣는 서체가 «데스크 표»에 쓸 만한지 잰다.

왜 있나: `app/layout.tsx` 가 Paperlogy 를 고른 근거 셋이 전부 측정이다. 그 측정을 산문으로만
적어 두면 다음 사람이 서체를 갈 때 무엇을 다시 재야 하는지 모른다. 그래서 재는 쪽을 코드로 둔다.

    uv run tools/check_font.py          # 싣고 있는 것을 잰다
    uv run tools/check_font.py <경로>…   # 갈아탈 후보를 미리 잰다

무엇을 재나 — 셋 다 «틀리면 조용히 틀리는» 것들이다.

  ① 숫자 폭이 같은가
     표의 열이 떠는지를 가른다. 보통은 `tnum`(tabular figures) 피처로 맞추지만, 숫자가
     애초에 고정폭으로 설계된 글꼴이면 피처가 없어도 결과가 같다. **Paperlogy 가 그 경우다**
     — `tnum` 이 아예 없는데 숫자가 전부 600/900 이다. 그래서 `.sr-tnum` 의
     `font-variant-numeric` 은 지금 아무 일도 안 하고 서체가 대신한다.
     ⚠ `tnum` 도 없고 폭도 다른 서체로 갈면 **열이 떨기 시작하는데 아무도 경고를 안 준다.**

  ② 데스크가 실제로 쓰는 글자가 다 있는가
     특히 방향 글리프 ↗↘. 없으면 그 글자만 폴백 서체로 그려져 **한 칸 안에 두 서체가 서고
     베이스라인이 갈린다.** 폴백은 조용하다 — 오류도, 로그도 없다.

  ③ 한글 완성형 11,172자를 다 덮는가
     종목명·딜러명에 무슨 글자가 올지 모르는 제품이라 서브셋을 쓸 수 없다. 한 자라도
     빠지면 그 종목이 뜨는 날 그 칸만 다른 서체가 된다.

통과 기준을 못 맞추면 종료코드 1 로 죽는다.
"""

from __future__ import annotations

import sys
from pathlib import Path

from fontTools.ttLib import TTFont

HERE = Path(__file__).resolve().parent
SHIPPED = sorted((HERE.parent / "apps/web/app/fonts").glob("Paperlogy-*.woff2"))

HANGUL = range(0xAC00, 0xD7A4)  # 완성형 11,172자

# 화면에 실제로 서는 글자. 없으면 폴백이고, 폴백은 조용하다.
MUST: dict[str, str] = {
    "방향 글리프": "↗↘",
    "통화·단위": "₩%",
    "표 기호": "·–—()[]",
    "한글 종목": "국고채권통안증권산업금융공사주택저당",
    "라틴": "KTBMSBIRSCRSbpYNn",
    "숫자": "0123456789",
}


def check(path: Path) -> list[str]:
    """이 서체가 어긴 것들. 빈 목록이면 통과."""
    bad: list[str] = []
    with TTFont(path) as f:
        cmap = f.getBestCmap()
        #   cmap 이 없으면 글자→글리프 지도가 없다 ⇒ **못 재는 것**이고 통과가 아니다.
        if not cmap:
            raise SystemExit(f"⛔ {path.name}: cmap 이 없다 — 숫자 폭을 잴 수 없다")
        hmtx, upem = f["hmtx"], f["head"].unitsPerEm

        feats: set[str] = set()
        for tag in ("GSUB", "GPOS"):
            t = f[tag].table if tag in f else None
            if t and t.FeatureList:
                feats |= {r.FeatureTag for r in t.FeatureList.FeatureRecord}

        # ① 숫자 폭
        widths = [hmtx[cmap[ord(c)]][0] for c in "0123456789" if ord(c) in cmap]
        same = len(set(widths)) == 1
        if not (same or "tnum" in feats):
            bad.append(
                f"숫자 폭이 다르고({sorted(set(widths))}) `tnum` 도 없다 — 표의 열이 떤다"
            )

        # ② 꼭 있어야 하는 글자
        for name, s in MUST.items():
            miss = [c for c in s if ord(c) not in cmap]
            if miss:
                bad.append(f"{name} 없음: {''.join(miss)} — 그 글자만 폴백으로 그려진다")

        # ③ 한글 덮개
        have = sum(1 for cp in HANGUL if cp in cmap)
        if have != len(HANGUL):
            bad.append(f"한글 완성형 {have:,}/{len(HANGUL):,} — 빠진 글자가 뜨는 날 그 칸만 다른 서체")

        print(f"[{path.stem}]  글립 {len(cmap):,} · upem {upem}")
        print(f"   피처 {' '.join(sorted(feats)) or '없음'}")
        print(
            f"   숫자폭 {'전부 같음' if same else '다름'}"
            f" ({widths[0] if widths else '?'}/{upem})"
            f" · tnum {'있음' if 'tnum' in feats else '없음'}"
            f"{'  ← 피처 없이 서체가 대신한다' if same and 'tnum' not in feats else ''}"
        )
        print(f"   한글 완성형 {have:,}/{len(HANGUL):,}")
    return bad


def main() -> int:
    paths = [Path(a) for a in sys.argv[1:]] or SHIPPED
    if not paths:
        print("잴 서체가 없다. 경로를 주거나 apps/web/app/fonts 에 두어라.")
        return 1

    failed = 0
    for p in paths:
        if not p.exists():
            print(f"[{p}] 없는 파일")
            failed += 1
            continue
        for line in check(p):
            print(f"   ✗ {line}")
            failed += 1
        print()

    if failed:
        print(f"✗ {failed}건 — 이 서체로 표를 그리면 안 된다")
        return 1
    print(f"✓ {len(paths)}종 전부 통과 — 표에 써도 된다")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
