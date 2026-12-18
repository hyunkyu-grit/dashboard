# -*- coding: utf-8 -*-
"""[D4] IRS 커브 질의는 **중개사 한 곳만** 돌려준다.

    python tools/check_irs_broker.py
    python tools/check_irs_broker.py --asof 2026-11-24

★★★ **왜 생겼나.** `infomax_API.swap_hist` 에는 같은 테너의 IRS 가 **중개사 다섯**에서
  온다(KM@ 한국자금 · CK@ 체크서울 · PB@ Prebon · SM@ 서울외환 · TD@ Tradition).
  `jcode LIKE '%KRWIRSA5Q03C%'` 처럼 접두를 빼고 쓰면 **한 날 한 테너에 행이 다섯** 생기고,
  그걸 피벗하면 어느 중개사가 이겼는지 모르는 수가 나온다. 3요인 PCA 에서는 그 중복이
  **없는 요인을 하나 만든다**(같은 테너가 두 열로 서면 상관 1 짜리 쌍이 분산을 먹는다).

  ⇒ 중개사는 레지스트리(`apps/web/lib/sources.json` 의 `irs-curve-km`)가 **하나로** 들고,
    이 자는 그 질의가 실제로 하나만 돌려주는지 **재서** 확인한다. 글자 규약은 지켜지는지
    모르고, 재는 자만이 안다.

⚠ 순수 판정(레지스트리가 한 중개사를 고정하고 있나)은 `tools/tests/test_freshness.py`
  의 `test_irs_curve_is_pinned_to_one_broker` 가 DB 없이 본다. 이 자는 **살아 있는 수**다.
"""

from __future__ import annotations

import argparse
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import sources as REG  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT.parent.parent / '03_data'
BROKERS = ('KM@', 'CK@', 'PB@', 'SM@', 'TD@')
TENOR = re.compile(r'C(\d{2}[MY])$')


def _reader():
    collect = str(DATA / 'collect')
    if collect not in sys.path:
        sys.path.insert(0, collect)
    import dbro
    if not dbro.have_credentials():
        raise RuntimeError('BW_MYSQL_* 가 환경에 없다')
    return dbro.query


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--asof')
    a = ap.parse_args(argv)

    s = REG.source('irs-curve-km')
    pinned, where = s['broker'], s['probe']['where']
    bad: list[str] = []

    #   ① 레지스트리의 거르개가 **한 중개사**를 가리키나.
    for b in BROKERS:
        if b != pinned and b in where:
            bad.append(f'레지스트리 거르개에 {pinned} 말고 {b} 도 들어 있다: {where}')
    if pinned not in where:
        bad.append(f'레지스트리 거르개가 고정 중개사({pinned})를 안 쓴다: {where}')

    try:
        q = _reader()
    except Exception as exc:  # noqa: BLE001
        print(f'? 살아 있는 수를 못 쟀다: {exc}')
        for m in bad:
            print(f'⛔ {m}')
        return 1

    asof = a.asof or str(q(f'SELECT CAST(MAX(trade_date) AS CHAR) m '
                           f'FROM infomax_API.swap_hist WHERE {where}').iloc[0, 0])
    asof = asof.replace('-', '')
    rows = q(f"SELECT jcode, rate FROM infomax_API.swap_hist "
             f"WHERE {where} AND trade_date = '{asof}' ORDER BY jcode")

    #   ② 그 날 돌아온 jcode 가 전부 같은 중개사인가.
    seen = sorted({str(j)[:3] for j in rows.jcode})
    if seen != [pinned]:
        bad.append(f'{asof} 에 중개사가 섞여 돌아왔다: {seen}')

    #   ③ 테너가 **한 번씩만** 서는가 — 중복은 PCA 에서 가짜 요인이 된다.
    tenors = [TENOR.search(str(j)).group(1) for j in rows.jcode if TENOR.search(str(j))]
    dupes = sorted({t for t in tenors if tenors.count(t) > 1})
    if dupes:
        bad.append(f'{asof} 에 테너가 겹쳐 돌아왔다: {dupes}')

    print(f'중개사 고정 {pinned} · 기준일 {asof} · 행 {len(rows)} · 테너 {len(set(tenors))}종')
    print('  ' + ' '.join(sorted(set(tenors), key=lambda t: (t[-1], int(t[:2])))))
    for m in bad:
        print(f'⛔ {m}')
    print('초록' if not bad else f'빨강 {len(bad)}')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
