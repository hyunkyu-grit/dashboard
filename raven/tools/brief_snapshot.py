# -*- coding: utf-8 -*-
"""텔레그램 브리프의 **찍힌 수**를 기준선으로 뜬다 — 화면과 같은 패리티 규칙.

    uv run tools/brief_snapshot.py --tag base          # 뜬다
    uv run tools/brief_snapshot.py --diff base after   # 비면 통과

[OWNER 2026-11-05 결정 8] 「오늘의 브리프 산출물을 기준선에 더한다. 화면과 같은 패리티 규칙.」

★★★ **왜 브리프까지 재나.** 헌법 A1① 은 「같은 뜻 같은 모양, **어디서나**」다. 브리프는
  별 트리(`02_apps/imx-brief`)의 파이썬이고 **제 레지스트리를 따로 들고 있다**
  (`brief/metrics.py::build_registry_from_rows`) — 그래서 레이블·소수·단위가 웹과
  **독립으로** 정해진다. 재지 않으면 웹을 고치는 날 브리프가 조용히 갈린다.

⚠ **브리프를 다시 돌리지 않는다.** 산출물이 이미 파일로 있다(`data/<YYYYMMDD>/brief_*.txt`).
  다시 돌리면 ① LLM 이 글을 다시 써서 **수가 아닌 것**이 바뀌고 ② 보내는 경로를 건드릴
  위험이 있다. 기준선은 **그날 실제로 나간 글**이어야 한다.

⚠ 「값」과 「렌더 글자」를 가른다(결정 6): 여기서 뜨는 것은 **렌더 글자**다 — 브리프는
  값을 따로 안 내놓는다. 그래서 브리프의 차이는 **등록된 규칙 변경으로만** 설명된다
  (`docs/RULE_CHANGES.md`).
"""

from __future__ import annotations

import argparse
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
BRIEF = ROOT.parent / 'imx-brief'
DIAG = ROOT / 'diag'

sys.path.insert(0, str(ROOT / 'apps' / 'web' / 'measure'))
from dumpid import StaleBaseline, stamp, verify  # noqa: E402

#   브리프의 「덤프」는 **그날 산출물 폴더**다 — 웹 덤프가 아니다. 상관없는 파일이
#   바뀔 때마다 브리프 기준선이 묵으면 사람이 이 장치를 꺼 버린다.
BRIEF_GLOB = 'brief_*.txt'

#   수처럼 생긴 토막 — `measure/numbers.py` 와 **같은 정규식**이어야 한다.
#   둘이 다르면 「화면은 같은데 브리프만 다르다」가 자의 차이일 수 있다.
NUM = re.compile(r'-?\d[\d,]*\.?\d*')


def latest_day() -> pathlib.Path:
    days = sorted((p for p in (BRIEF / 'data').glob('20*') if p.is_dir()), reverse=True)
    if not days:
        raise SystemExit(f'⛔ 브리프 산출물 폴더가 없다: {BRIEF / "data"}')
    return days[0]


def read_day(day: pathlib.Path) -> dict[str, list[str]]:
    """그날의 글 조각마다 수를 뽑는다. 조각 이름이 열쇠다 — 순서도 뜻이 있다."""
    out: dict[str, list[str]] = {}
    for name in ('brief_1.txt', 'brief_2.txt', 'brief_final.txt'):
        f = day / name
        if not f.exists():
            continue
        text = f.read_text(encoding='utf-8', errors='replace')
        out[name] = NUM.findall(text)
    if not out:
        raise SystemExit(f'⛔ {day} 에 brief_*.txt 가 없다')
    return out


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--tag')
    ap.add_argument('--diff', nargs=2, metavar=('A', 'B'))
    ap.add_argument('--day', help='YYYYMMDD — 기본은 가장 최근')
    a = ap.parse_args(argv)

    if a.diff:
        pa = json.loads((DIAG / f'brief_{a.diff[0]}.json').read_text(encoding='utf-8'))
        pb = json.loads((DIAG / f'brief_{a.diff[1]}.json').read_text(encoding='utf-8'))
        #   ★★★ **다른 산출물끼리는 대사하지 않는다** — 웹과 같은 규칙(덤프 시각이
        #     비교를 두 번 무효로 만들었다. `apps/web/measure/dumpid.py` 머리말).
        #     브리프는 **그날 폴더**가 바뀌면 다른 자료다.
        try:
            for tag, snap in ((a.diff[0], pa), (a.diff[1], pb)):
                day = BRIEF / 'data' / str(snap.get('day'))
                verify(snap.get('_dump'), f'brief_{tag}.json', day, BRIEF_GLOB)
        except StaleBaseline as e:
            print(f'⛔ 묵은 기준선 — **대사를 안 돌렸다**\n{e}')
            return 2
        bad = 0
        for part in sorted(set(pa['parts']) | set(pb['parts'])):
            x, y = pa['parts'].get(part, []), pb['parts'].get(part, [])
            if x == y:
                continue
            bad += 1
            print(f'  ✗ {part}: {len(x)} → {len(y)}')
            for i in range(max(len(x), len(y))):
                u = x[i] if i < len(x) else '∅'
                v = y[i] if i < len(y) else '∅'
                if u != v:
                    print(f'      [{i}] {u!r} → {v!r}')
                    break
        if bad:
            print(f'\n⛔ {bad}조각이 어긋났다 — `docs/RULE_CHANGES.md` 에 설명하는 규칙이 있나 보라.')
            return 1
        n = sum(len(v) for v in pa['parts'].values())
        print(f'브리프 수 대사 **비었다** — {len(pa["parts"])}조각 · {n}개가 글자까지 같다')
        return 0

    if not a.tag:
        ap.error('--tag 나 --diff 가 필요하다')
    day = (BRIEF / 'data' / a.day) if a.day else latest_day()
    parts = read_day(day)
    DIAG.mkdir(exist_ok=True)
    out = DIAG / f'brief_{a.tag}.json'
    meta = stamp(day, BRIEF_GLOB)
    out.write_text(json.dumps({
        '_': '텔레그램 브리프의 찍힌 수. 브리프를 다시 돌리지 않고 그날 나간 글에서 뽑는다.',
        '_dump': meta,
        'day': day.name,
        'source': str(day.relative_to(BRIEF.parent)),
        'parts': parts,
    }, ensure_ascii=False, indent=1), encoding='utf-8', newline='\n')
    for k, v in parts.items():
        print(f'  {k:16s} 수 {len(v)}')
    print(f'\n{day.name} · {sum(len(v) for v in parts.values())}개 → {out.name}  [산출물 {meta["dumpId"]}]')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
