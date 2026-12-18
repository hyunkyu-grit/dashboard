# -*- coding: utf-8 -*-
"""**쪼갠 한 바퀴가 쪼개지 않은 한 바퀴와 같은가** — S2c 의 증명기.

    python tools/prove_shard.py                 # 나누기 성질만 (공짜 · 망 안 탄다)
    python tools/prove_shard.py --live          # + 실제로 두 번 재서 **찍힌 수를 대사**한다

★★★ **왜 증명기가 붙나.** 이 리포는 「빠르게 만들었더니 **다른 것을 재고 있었다**」를
  겪었다(`check_wrap` 이 남의 서버를 쟀고 초록이었다). 관문을 쪼개는 것은 **재는 범위**를
  건드리는 일이므로, 「빨라졌다」와 **「같은 것을 재고 있다」**를 따로 증명한다.

증명 둘:
  ① **나누기 성질** — 어떤 `n` 에 대해서도 조각들의 합집합이 원래 목록의 **정확한 분할**
     이다(빠진 것 0 · 겹친 것 0 · 순서는 안 본다). 이것이 깨지면 조각 하나가 통째로
     안 재어지고 **관문은 초록**이다 — 가장 위험한 모양이다.
  ② **실측 대사**(`--live`) — `check_hscroll` 을 쪼개지 않고 한 번, 넷으로 쪼개서 한 번
     돌려 **찍힌 칸을 열쇠마다 비교**한다. 셋 중 이 자를 고른 까닭은 가장 싸고(창 하나)
     셋이 **같은 `routes()` 와 같은 `shard.slice_of`** 를 쓰기 때문이다.
"""
from __future__ import annotations

import argparse
import json
import pathlib
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))
import shard  # noqa: E402
import target  # noqa: E402


def prove_partition() -> int:
    bad = 0
    for size in (1, 2, 7, 53, 82, 211):
        items = [f'r{i}' for i in range(size)]
        for n in range(1, 9):
            seen: list[str] = []
            for k in range(1, n + 1):
                seen += shard.slice_of(items, f'{k}/{n}')
            if sorted(seen) != sorted(items):
                print(f'⛔ size={size} n={n} — 분할이 깨졌다 '
                      f'(원래 {len(items)} · 조각 합 {len(seen)})')
                bad += 1
            if len(set(seen)) != len(seen):
                print(f'⛔ size={size} n={n} — **겹친 화면**이 있다')
                bad += 1
    #   꼬리표가 조각마다 **달라야** 진단 파일이 서로를 덮지 않는다.
    tags = {shard.tag(f'{k}/4') for k in range(1, 5)}
    if len(tags) != 4:
        print(f'⛔ 꼬리표가 겹친다: {tags}')
        bad += 1
    if shard.tag(None) != '':
        print('⛔ 쪼개지 않은 판의 꼬리표가 비어 있지 않다 — 앞 판의 진단 파일 이름이 바뀐다')
        bad += 1
    print(f'① 나누기 성질 — 크기 6종 × 조각 1~8 … {"초록" if not bad else "빨강"}')
    return 1 if bad else 0


def prove_live(base: str, n: int) -> int:
    target.require_target(base, who='prove_shard')
    tmp = pathlib.Path(tempfile.mkdtemp(prefix='prove_shard_'))
    tool = [sys.executable, '-u', str(HERE / 'check_hscroll.py'), '--base', base]

    whole = tmp / 'whole.json'
    print(f'② 쪼개지 않고 한 바퀴 … ({base})', flush=True)
    subprocess.run(tool + ['--json', str(whole)], cwd=str(ROOT))
    a = json.loads(whole.read_text(encoding='utf-8'))

    merged: dict = {}
    print(f'② {n} 조각으로 한 바퀴 …', flush=True)
    procs = []
    for k in range(1, n + 1):
        f = tmp / f'part{k}.json'
        procs.append((f, subprocess.Popen(
            tool + ['--json', str(f), '--shard', f'{k}/{n}'], cwd=str(ROOT))))
    for f, pr in procs:
        pr.wait()
        part = json.loads(f.read_text(encoding='utf-8'))
        for key, v in part.items():
            if key in merged:
                print(f'⛔ 두 조각이 같은 화면을 쟀다: {key}')
                return 1
            merged[key] = v

    if set(a) != set(merged):
        only_a = sorted(set(a) - set(merged))
        only_b = sorted(set(merged) - set(a))
        print(f'⛔ 잰 화면이 다르다 — 통짜만 {only_a[:6]} · 조각만 {only_b[:6]}')
        return 1
    #   ⚠ 값까지 본다 — 같은 화면을 **다르게** 재면 「같은 목록」만으로는 안 된다.
    #     ⓘ `err` 칸은 서버의 그날 사정이라 **빼고** 센다(둘 다 못 열었으면 같은 일이다).
    diff = [k for k in a if {x: y for x, y in a[k].items() if x != 'err'}
            != {x: y for x, y in merged[k].items() if x != 'err'}]
    if diff:
        print(f'⛔ 같은 화면의 **수가 다르다** ({len(diff)}개): {diff[:6]}')
        for k in diff[:3]:
            print(f'    {k}\n      통짜 {a[k]}\n      조각 {merged[k]}')
        return 1
    print(f'② 실측 대사 — 화면 {len(a)}개 · 열쇠와 값이 **다 같다** … 초록')
    return 0


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--live', action='store_true', help='실제로 두 번 재서 대사한다')
    ap.add_argument('--base', default=None)
    ap.add_argument('--shards', type=int, default=4)
    a = ap.parse_args()
    rc = prove_partition()
    if a.live:
        rc = max(rc, prove_live(target.resolve_base(a.base), a.shards))
    else:
        print('② 실측 대사는 `--live` 로 (dev 서버가 있어야 돈다)')
    return rc


if __name__ == '__main__':
    raise SystemExit(main())
