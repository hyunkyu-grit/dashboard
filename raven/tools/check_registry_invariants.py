# -*- coding: utf-8 -*-
"""레지스트리 **파일 자체**의 불변식 — 패리티가 못 보는 것을 본다.

    uv run tools/check_registry_invariants.py

★★★ **패리티와 무엇이 다른가.** `check_registry_parity.py` 는 **읽는 쪽의 갈림**을 잡는다
  (TS 와 파이썬이 같은 답을 주나). 그런데 **JSON 안의 값이 틀리면** 두 로더가 **같이**
  틀린 답을 주고 패리티는 **원리상 조용하다** — 실제로 그걸 모르고 플랜트를 겨눴다가
  「심었는데 초록」을 봤다(`tools/prove_registry_parity.py` 머리에 적었다).
  ⇒ **값을 결정과 대조하는 자**가 따로 있어야 한다. 이 파일이다.

재는 것 — [OWNER 2026-11-05 ③]:
  ① id 가 겹치나 (그리고 한 물건이 두 이름인가)
  ② 소수가 단위 **기본값**과 맞나 — 수익률 % 3 · 스프레드와 변화 bp 1 · 가격 3 · 비율과 z 2
     ★★★ [OWNER 2026-11-05] **소수는 계열별이고 단위 규칙은 «기본값»이다 — 법이 아니다.**
       계열이 다를 수 있으나 그 항목은 **까닭 한 줄**(`override.reason`)을 들어야 한다.
       · 까닭 없는 override → **실패**
       · 기본값과 다른데 override 가 **없다** → **실패**(조용히 바꾼 것이다)
       ⚠ **덧붙이지 않는다.** 원천이 더 정밀하면 **내림**하고, 덜 정밀하면 0 을 채워
         올리지 않는다 — 채운 자리는 진짜 자리와 구별할 수 없다(서식기가 지킬 일이고
         이 자는 **선언**을 지킨다).
  ③ 방향이 **선언된 넷** 안에 있나, 그 밖은 없나
  ④ 박자가 {intraday, daily, weekly, monthly} 안인가
  ⑤ 가리키는 갈래가 다 있나
  ⑥ 전역 칸이 다 있나
  ⑦ **원천마다 정밀도가 적혀 있나** — 안 적힌 원천은 실패
  ⑧ **계열이 제 원천보다 고운 소수를 선언하지 않나** — 가장 거친 원천이 상한이다
     ★★★ [OWNER 2026-11-05] 「계열마다 묻지 마라 — 일반 검사로 만들어라.」 거친 대체
       원천이 붙는 계열은 이제 **기계가** 잡고, 적어 둔 까닭은 **군더더기**가 된다.
       더 고운 소수를 적는 것은 **없는 자리를 지어내는** 것이다.

⚠ **사례 목록으로 세지 않는다**(헌법 A1⑦). 「`ktb-3y` 의 소수는 3이다」가 아니라
  「**단위가 `%` 인 수준 갈래는 소수가 3이다**」로 센다 — 계열이 늘어도 규칙이 따라간다.
"""

from __future__ import annotations

import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from scope import guard, require  # noqa: E402  — 「훑을 것이 0 이면 rc 2」

ROOT = pathlib.Path(__file__).resolve().parent.parent
PATH = ROOT / 'apps' / 'web' / 'lib' / 'registry.json'

#   [OWNER 2026-11-05] 선언된 방향 넷. **이 넷만** 쓴다.
#   이름 짝: falling-good=down-good · rising-good=up-good · magnitude-only=magnitude ·
#            unsigned-level=none  (오너 브리프의 영어 이름 ↔ 구현 글자)
DIRECTIONS = {'down-good', 'up-good', 'magnitude', 'none'}
CADENCES = {'intraday', 'daily', 'weekly', 'monthly'}

#   [OWNER Q2] 소수 규칙 — **단위와 「수준/변화」로** 센다(계열 이름으로 세지 않는다).
#   (단위, 변화인가) → 소수
DECIMALS = {
    ('%', False): 3,    # 수익률 수준
    ('%', True): 1,     # 퍼센트 변화·비중
    ('bp', False): 1,   # 스프레드 수준
    ('bp', True): 1,    # 변화
    ('', False): 3,     # 가격
    ('x', False): 2,    # 비율
    ('z', True): 2,     # z
    ('σ', False): 2,    # σ
}


@guard
def main() -> int:
    if not PATH.exists():
        print(f'⛔ 레지스트리가 없다: {PATH}')
        return 2
    d = json.loads(PATH.read_text(encoding='utf-8'))
    bad: list[str] = []

    # ── ⑥ 전역 칸 ─────────────────────────────────────────────────────────
    for key in ('version', 'direction', 'staleMultiple', 'cadenceSpanBusinessDays',
                'kinds', 'creditCodes', 'series', 'sources'):
        if key not in d:
            bad.append(f'전역 칸 `{key}` 가 없다')
    if bad:
        for b in bad:
            print(f'  ✗ {b}')
        print(f'\n⛔ {len(bad)}건 — 전역 칸이 없으면 나머지를 셀 수 없다.')
        return 1
    for c in CADENCES:
        if c not in d['cadenceSpanBusinessDays']:
            bad.append(f'`cadenceSpanBusinessDays.{c}` 가 없다')
    if not isinstance(d['staleMultiple'], int) or d['staleMultiple'] < 1:
        bad.append(f'`staleMultiple` = {d["staleMultiple"]!r} — 1 이상의 정수여야 한다')

    # ── ③ 방향이 선언된 넷 안인가, 그 밖은 없나 ───────────────────────────
    got = set(d['direction'].values())
    if got != DIRECTIONS:
        bad.append(f'방향 집합이 선언된 넷과 다르다 — 있는 것 {sorted(got)} ≠ {sorted(DIRECTIONS)}')
    if len(d['direction']) != len(got):
        bad.append(f'방향 이름 {len(d["direction"])}개가 값 {len(got)}개를 가리킨다 — 둘이 같은 방향을 쓴다')

    # ── ②④⑤ 갈래 ─────────────────────────────────────────────────────────
    for name, k in d['kinds'].items():
        for field in ('unit', 'decimals', 'signed', 'direction', 'cadence'):
            if field not in k:
                bad.append(f'`kinds.{name}.{field}` 가 없다')
        if k.get('direction') not in d['direction']:
            bad.append(f'`kinds.{name}.direction` = {k.get("direction")!r} 이 direction 표에 없다')
        if k.get('cadence') not in CADENCES:
            bad.append(f'`kinds.{name}.cadence` = {k.get("cadence")!r} 이 박자 넷 밖이다')
        want = DECIMALS.get((k.get('unit'), bool(k.get('signed'))))
        if want is None:
            bad.append(f'`kinds.{name}` 의 (단위 {k.get("unit")!r}, 변화 {k.get("signed")}) 짝에 '
                       '소수 규칙이 없다 — 규칙을 더하거나 갈래를 고쳐라')
        elif k.get('decimals') != want:
            bad.append(f'`kinds.{name}.decimals` = {k.get("decimals")} ≠ {want} '
                       f'(단위 {k.get("unit")!r} · 변화 {bool(k.get("signed"))}) [OWNER Q2]')

    # ── ⑦ 원천 표 ─────────────────────────────────────────────────────────
    for name, src in d['sources'].items():
        if src.get('precision') is None:
            bad.append(f'`sources.{name}.precision` 이 **없다** — 그 원천이 실제로 주는 '
                       '소수 자리를 재서 적어라. 「모른다」를 넘기면 그 원천을 쓰는 계열이 '
                       '아무 소수나 선언할 수 있다')
        elif not (0 <= int(src['precision']) <= 6):
            bad.append(f'`sources.{name}.precision` = {src["precision"]} — 0~6 이어야 한다')
        if not src.get('what'):
            bad.append(f'`sources.{name}.what` 이 비었다 — 그 원천이 무엇인지 한 줄')

    # ── ① 계열 ────────────────────────────────────────────────────────────
    ids = list(d['series'].keys())
    #   ★ **셀 대상이 0 이면 통과가 아니다.** 아래 고리들은 비면 조용히 다 지나간다 —
    #     실측에서 `series` 를 비우자 이 검사가 **rc 0** 을 돌려줬다.
    require(len(ids), '레지스트리의 계열')
    require(len(d['kinds']), '레지스트리의 갈래')
    require(len(d['sources']), '레지스트리의 원천')
    if len(set(ids)) != len(ids):
        bad.append('계열 id 가 겹친다')
    for a in ids:
        for b in ids:
            if a != b and a.endswith(f'-{b}'):
                bad.append(f'한 물건이 두 이름으로 산다: {a} ⊃ {b}')
    #   ── 계열별 소수 override ───────────────────────────────────────────────
    for sid, e in d['series'].items():
        k = d['kinds'].get(e.get('kind'))
        o = e.get('override')
        if o is not None:
            if not o.get('reason'):
                bad.append(f'`series.{sid}.override` 에 **reason 이 없다** — 까닭 없는 덮어쓰기는 못 쓴다')
            for f in ('decimals', 'changeDecimals'):
                if o.get(f) is not None and not (0 <= int(o[f]) <= 3):
                    bad.append(f'`series.{sid}.override.{f}` = {o[f]} — 0~3 이어야 한다')
            if o.get('decimals') is None and o.get('changeDecimals') is None:
                bad.append(f'`series.{sid}.override` 가 아무것도 덮어쓰지 않는다 — 빈 덮어쓰기')
            elif k and o.get('decimals') is not None and int(o['decimals']) == int(k['decimals']):
                bad.append(f'`series.{sid}.override.decimals` = {o["decimals"]} 가 '
                           f'기본값과 **같다** — 덮어쓸 것이 없으면 항목을 지워라')
        #   기본값과 다른데 override 가 없으면 **조용히 바꾼 것**이다. 소수는 갈래에만
        #   사므로, 갈래의 소수가 단위 규칙과 어긋나는 것은 위에서 이미 잡는다. 여기서는
        #   **계열이 갈래를 벗어났는데 선언이 없는** 꼴을 잡는다.
        if o is None and e.get('_decimals') is not None:
            bad.append(f'`series.{sid}` 가 소수를 **선언 없이** 들고 있다(`_decimals`) — '
                       'override 로 옮기고 까닭을 적어라')
        if e.get('kind') not in d['kinds']:
            bad.append(f'`series.{sid}.kind` = {e.get("kind")!r} 이 kinds 에 없다')
        if not e.get('labelKo'):
            bad.append(f'`series.{sid}.labelKo` 가 비었다')
        srcs = e.get('sources')
        if not srcs:
            bad.append(f'`series.{sid}.sources` 가 비었다')
        else:
            unknown = [n for n in srcs if n not in d['sources']]
            if unknown:
                bad.append(f'`series.{sid}.sources` 에 원천 표에 없는 것: {unknown}')
            if not str(srcs[0]).endswith('.json'):
                bad.append(f'`series.{sid}.sources[0]` = {srcs[0]!r} — '
                           '첫 원천은 기준일을 들고 오는 덤프여야 한다')
            # ── ⑧ 계열은 **가장 거친 원천**보다 고운 소수를 선언할 수 없다 ──────
            prec = [int(d['sources'][n]['precision']) for n in srcs
                    if n in d['sources'] and d['sources'][n].get('precision') is not None]
            if prec:
                cap = min(prec)
                declared = (o or {}).get('decimals')
                if declared is None and k is not None:
                    declared = int(k['decimals'])
                if declared is not None and int(declared) > cap:
                    coarse = [n for n in srcs if n in d['sources']
                              and int(d['sources'][n].get('precision', 99)) == cap]
                    bad.append(
                        f'`series.{sid}` 가 소수 {declared} 를 선언했는데 원천 {coarse} 은 '
                        f'**{cap} 자리까지만** 준다 — 없는 자리를 지어내는 것이다 '
                        '[OWNER 2026-11-05]'
                    )
        if 'label' not in e:
            bad.append(f'`series.{sid}.label` 칸이 없다 — `null` 이어야 한다(「아직 안 정했다」)')

    if bad:
        for b in bad[:30]:
            print(f'  ✗ {b}')
        if len(bad) > 30:
            print(f'  … 그리고 {len(bad) - 30}건 더')
        print(f'\n⛔ {len(bad)}건 — 레지스트리 **값**이 결정과 어긋난다.')
        return 1

    print(f'✓ 레지스트리 불변식 통과 — 계열 {len(ids)} · 갈래 {len(d["kinds"])} · '
          f'방향 {len(d["direction"])} · 전역 7칸')
    return 0


if __name__ == '__main__':
    sys.exit(main())
