# -*- coding: utf-8 -*-
"""레지스트리를 **파이썬에서** 읽는다 — 텔레그램 브리프가 쓰는 입구.

[OWNER 2026-11-05 결정 ②] 「레지스트리 자료를 언어 중립 JSON 한 파일로. 웹이 import 하고
**텔레그램 브리프 트리가 같은 파일을 읽는다.**」

    import sys; sys.path.insert(0, r'C:\\Users\\<user>\\Desktop\\Assistant\\Project\\02_apps\\argus\\tools')
    from registry import load, label, decimals, direction
    load()                      # 한 번 읽고 캐시
    label('ktb-3y')             # '국고 3년'  (영어가 정해지면 영어)
    decimals('ktb-3y')          # 3
    direction('sec-KDB')        # 'down-good'

★★★ **왜 이 파일이 있나.** 브리프는 **파이썬이고 별 트리**다(`02_apps/imx-brief`).
  자료가 TS 안에 있으면 브리프는 제 레이블·소수·방향을 **다시 적게** 되고, 그 순간
  「같은 뜻 같은 모양」(헌법 A1①)이 **브리프에서만 거짓**이 된다 — 웹을 고쳐도 브리프는
  안 따라오고 **둘 다 「맞다」고 보고한다.** 가장 찾기 어려운 꼴이다.

⚠ **여기에 값을 적지 않는다.** 이 파일은 읽는 쪽이고, 정본은 `apps/web/lib/registry.json`
  하나다. 기본값을 적어 두면(「없으면 3자리」) 그 기본값이 두 번째 진실이 된다 ⇒ 없으면 **던진다**.
"""

from __future__ import annotations

import json
import pathlib
from typing import Any

ROOT = pathlib.Path(__file__).resolve().parent.parent
PATH = ROOT / 'apps' / 'web' / 'lib' / 'registry.json'

_DOC: dict[str, Any] | None = None


def load(force: bool = False) -> dict[str, Any]:
    """레지스트리를 읽는다. 모양이 틀리면 **던진다** — 조용히 기본값으로 가지 않는다."""
    global _DOC
    if _DOC is not None and not force:
        return _DOC
    if not PATH.exists():
        raise FileNotFoundError(
            f'레지스트리가 없다: {PATH}. 리포가 옮겨졌으면 이 파일의 ROOT 도 고쳐라.'
        )
    d = json.loads(PATH.read_text(encoding='utf-8'))
    if d.get('version') != 1:
        raise ValueError(f"레지스트리 version {d.get('version')} 을 이 로더가 모른다")
    for key in ('direction', 'kinds', 'series', 'sources', 'staleMultiple',
                'cadenceSpanBusinessDays'):
        if key not in d:
            raise ValueError(f'레지스트리에 {key} 가 없다')
    _DOC = d
    return d


def entry(series_id: str) -> dict[str, Any]:
    e = load()['series'].get(series_id)
    if e is None:
        raise KeyError(f'레지스트리에 없는 계열: {series_id}')
    return e


def kind(series_id: str) -> dict[str, Any]:
    name = entry(series_id)['kind']
    k = load()['kinds'].get(name)
    if k is None:
        raise KeyError(f'레지스트리에 없는 갈래: {name} ({series_id})')
    return k


def label(series_id: str) -> str:
    """보이는 이름. 영어가 정해지면 영어, 아니면 한글 — **화면과 브리프가 같은 것을 쓴다.**"""
    e = entry(series_id)
    return e['label'] or e['labelKo']


def decimals(series_id: str) -> int:
    """수준 소수 — **계열별 override 가 있으면 그것**.

    [OWNER 2026-11-05] 단위 규칙은 **기본값이고 법이 아니다**. 계열이 다를 수 있고,
    다르면 그 항목이 **까닭 한 줄**을 들고 있어야 한다 — 없으면 던진다.
    ⚠ TS 로더와 **같은 답**을 줘야 한다(`tools/check_registry_parity.py` 가 센다).
    """
    o = _override(series_id)
    if o and o.get('decimals') is not None:
        return int(o['decimals'])
    return int(kind(series_id)['decimals'])


def _override(series_id: str) -> dict[str, Any] | None:
    o = entry(series_id).get('override')
    if o is None:
        return None
    if not o.get('reason'):
        raise ValueError(f'{series_id}.override 에 reason 이 없다 — 까닭 없는 덮어쓰기는 못 쓴다')
    return o


def change_decimals(series_id: str) -> int:
    """변화 소수 — override 가 있으면 그것, 없으면 `changeBp` 의 기본값."""
    o = _override(series_id)
    if o and o.get('changeDecimals') is not None:
        return int(o['changeDecimals'])
    k = load()['kinds'].get('changeBp')
    if k is None:
        raise KeyError('레지스트리에 changeBp 갈래가 없다')
    return int(k['decimals'])


def override_reason(series_id: str) -> str | None:
    o = _override(series_id)
    return str(o['reason']) if o else None


def unit(series_id: str) -> str:
    return str(kind(series_id)['unit'])


def signed(series_id: str) -> bool:
    return bool(kind(series_id)['signed'])


def direction(series_id: str) -> str:
    """`down-good` · `up-good` · `none` · `magnitude`.

    ⚠ **푼 값을 돌려준다.** JSON 의 `kinds.*.direction` 은 `direction` 표로 가는 **열쇠**
      (`rate`·`price`·`unknown`·`curve`)이고, TS 로더는 그걸 풀어서 `down-good` 을 준다.
      여기서 열쇠를 그대로 돌려주면 **같은 물음에 두 쪽이 다른 답**을 하고, 그게 이
      파일을 지은 까닭(「브리프에서만 거짓이 되는 것」)을 바로 되살린다.
    """
    d = load()
    key = str(kind(series_id)['direction'])
    got = d['direction'].get(key)
    if got is None:
        raise KeyError(f'direction 표에 없는 열쇠: {key} ({series_id})')
    return str(got)


def sources(series_id: str) -> list[str]:
    """자료 원천 목록. **순서가 되돌아가는 순서(fallback order)** 다."""
    ss = entry(series_id).get('sources')
    if not ss:
        raise ValueError(f'{series_id}.sources 가 비었다')
    return [str(x) for x in ss]


def primary_source(series_id: str) -> str:
    """주 원천의 **선언** — `sources[0]`.

    ⚠ **그날 실제로 값을 준 원천이 아니다.** 주 원천이 비는 날 뒤의 것이 값을 주고,
      소수가 통일돼 있으면 **수가 똑같아서 눈으로는 안 잡힌다**. 「실제로 준 원천」은
      읽는 경로가 기록한다 — 브리프 쪽 읽는 경로는 세션 6 의 일이다.
    """
    return sources(series_id)[0]


def source_precision(name: str) -> int:
    """그 원천이 **실제로 줄 수 있는** 소수 자리. 안 적혔으면 **던진다**."""
    s = load()['sources'].get(name)
    if s is None:
        raise KeyError(f'레지스트리에 없는 원천: {name}')
    if s.get('precision') is None:
        raise ValueError(f'sources.{name}.precision 이 없다 — 재서 적어라')
    return int(s['precision'])


def coarsest_precision(series_id: str) -> int:
    """계열이 받을 수 있는 **가장 거친** 정밀도 — 원천 중 최솟값.

    [OWNER 2026-11-05] 계열은 이보다 **더 고운** 소수를 선언할 수 없다. 더 고우면
    **없는 자리를 지어내는** 것이고, 지어낸 자리는 진짜와 구별할 수 없다.
    """
    return min(source_precision(n) for n in sources(series_id))


def all_ids() -> list[str]:
    return list(load()['series'].keys())


def stale_after_business_days(cadence: str) -> int:
    d = load()
    span = d['cadenceSpanBusinessDays'].get(cadence)
    if span is None:
        raise KeyError(f'모르는 박자: {cadence}')
    return int(span) * int(d['staleMultiple'])


if __name__ == '__main__':
    d = load()
    print(f'계열 {len(d["series"])} · 갈래 {len(d["kinds"])} · 묵음 배수 {d["staleMultiple"]}')
    for i in ('ktb-3y', 'sec-KDB', 'ktb-fut-3y', 'sp-3s10s'):
        print(f'  {i:12s} {label(i):10s} 소수 {decimals(i)} 단위 {unit(i)!r:5s} 방향 {direction(i)}')
