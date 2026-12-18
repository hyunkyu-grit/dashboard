# -*- coding: utf-8 -*-
"""**주소를 조각으로 갈라** 브라우저 검사를 나란히 돌린다.

    ap.add_argument(...)        # 제 꼭지들
    shard.add_arg(ap)           # `--shard K/N`
    rs = shard.slice_of(routes(), a.shard)
    tag = shard.tag(a.shard)    # 진단 파일 이름에 붙일 꼬리 ('' 또는 '-s2of4')

★★★ **왜.** 관문의 거의 전부가 브라우저 검사 셋이다 — `check_scroll` 혼자 **681초**이고
  (화면 82 × 창 2 × 약 4초) `check_hscroll`·`check_wrap` 이 뒤를 잇는다. 밤에 탭을 여섯
  고치고 **탭마다 관문을 한 바퀴** 돌면 그 셋만 두 시간을 먹는다. 화면은 서로 **독립**이라
  같은 서버에 프로세스 넷을 붙이면 그 시간이 넷으로 나뉜다.

★ **번갈아 자른다**(`items[k::n]`), 토막으로 자르지 않는다. 주소는 무거운 것이 몰려 있어
  (`admin/data-status?v=recon` 은 판이 18개다) 토막으로 자르면 한 조각이 혼자 늦고
  나란히 돌린 뜻이 없어진다.
⚠ **합친 결과가 쪼개지 않은 한 바퀴와 같아야 한다** — `tools/prove_shard.py` 가 그 대사를
  한 번 돌린다. 이 리포는 「빠르게 만들었더니 다른 것을 재고 있었다」를 겪었다
  (`check_wrap` 이 남의 서버를 쟀던 일).
⚠ 조각은 **판정도 조각으로** 낸다 — 제 조각에서 깨끗하면 rc 0 이다. 관문이 조각들의
  **가장 나쁜 rc** 를 쓰므로 한 조각만 빨개져도 관문은 멈춘다.
"""

from __future__ import annotations

import argparse
from typing import TypeVar

T = TypeVar('T')


class BadShard(SystemExit):
    pass


def add_arg(ap: argparse.ArgumentParser) -> None:
    ap.add_argument('--shard', metavar='K/N', default=None,
                    help='주소를 N 조각으로 갈라 K 번째만 잰다 (K 는 1부터)')


def parse(spec: str | None) -> tuple[int, int] | None:
    if not spec:
        return None
    try:
        k_s, n_s = spec.split('/', 1)
        k, n = int(k_s), int(n_s)
    except ValueError:
        raise BadShard(f'⛔ --shard 는 `K/N` 꼴이다 — 받은 것: {spec!r}') from None
    if n < 1 or not (1 <= k <= n):
        raise BadShard(f'⛔ --shard {spec} 가 범위 밖이다 (1 <= K <= N, N >= 1)')
    return k, n


def slice_of(items: list[T], spec: str | None) -> list[T]:
    kn = parse(spec)
    if kn is None:
        return items
    k, n = kn
    return items[k - 1::n]


def tag(spec: str | None) -> str:
    """진단 파일 이름에 붙일 꼬리. 조각이 아니면 **빈 글자**다(앞 판의 이름 그대로)."""
    kn = parse(spec)
    return '' if kn is None else f'-s{kn[0]}of{kn[1]}'


def say(spec: str | None, total: int, mine: int) -> None:
    kn = parse(spec)
    if kn is None:
        return
    k, n = kn
    print(f'  조각 {k}/{n} — 화면 {total} 중 **{mine}개**를 잰다', flush=True)
