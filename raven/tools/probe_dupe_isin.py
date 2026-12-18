# -*- coding: utf-8 -*-
"""orderbook ⑪ 의 중복 ISIN 이 **화면에 두 줄로 서는가**를 잰다. 읽기만 한다.

가드는 덤프의 `issues` 에서 같은 ISIN 둘을 찾았다(`KR103501GG62: 26-5 / 26-05`). 물어야 할
다음 질문은 **「그래서 트레이더가 둘로 보나」**다 — 덤프 안에서만의 일이면 결함의 등급이 다르다.
`/orderbook` 의 `_Col1.tsx:208` 과 `_Col2.tsx:52` 가 `new Map(book.issues.map(r => [r.code, r]))`
로 **`code` 를 열쇠로** 모으므로, 표기가 다른 두 줄은 **서로 다른 열쇠**가 되어 둘 다 살아남는다.
"""
import json
import pathlib
from collections import defaultdict

P = (pathlib.Path(__file__).resolve().parent.parent / 'apps' / 'web-astryx' /
     'public' / 'data' / 'orderbook.json')
book = json.loads(P.read_text(encoding='utf-8'))
issues = book.get('issues') or []
print('issues 줄 ' + str(len(issues)))

by_isin = defaultdict(list)
for r in issues:
    isin = r.get('isin') or r.get('ISIN')
    if isin:
        by_isin[isin].append(r)

dupes = {k: v for k, v in by_isin.items() if len(v) > 1}
print('같은 ISIN 이 둘 이상인 경우 ' + str(len(dupes)))
for isin, rows in dupes.items():
    print('  ' + isin)
    codes = [r.get('code') for r in rows]
    print('    code 들 ' + repr(codes) + '  ⇒ 서로 다른 열쇠인가: ' +
          ('예 — 둘 다 화면에 선다' if len(set(codes)) == len(codes) else '아니다'))
    for r in rows:
        keys = ('code', 'name', 'tenor', 'mp', 'bid', 'ask', 'kind', 'cls')
        print('    ' + ' · '.join(
            k + '=' + repr(r.get(k)) for k in keys if r.get(k) is not None))

#   ★ 그리고 **어느 열쇠가 참된 동일성인가**를 같이 적는다.
codes = [r.get('code') for r in issues if r.get('code')]
print('code 가 겹치는 경우 ' + str(len(codes) - len(set(codes))) +
      '  (code 는 유일하다 ⇒ 중복을 code 로는 못 잡는다)')
isins = [r.get('isin') for r in issues if r.get('isin')]
print('ISIN 이 겹치는 경우 ' + str(len(isins) - len(set(isins))) +
      '  (ISIN 이 참된 동일성이다 ⇒ 묶을 열쇠는 ISIN 이다)')
