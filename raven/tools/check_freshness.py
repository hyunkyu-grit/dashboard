# -*- coding: utf-8 -*-
"""신선도 — **내용의 최신일**로만 잰다. 기대지연은 레지스트리가 든다.

    python tools/check_freshness.py              # 전부 재서 표로 찍는다
    python tools/check_freshness.py --json       # 기계가 읽는 한 줄
    python tools/check_freshness.py --only crs-basis macro-themes

★★★ **왜 생겼나 (2026-11-25).** 앞 자들은 신선도를 **파일 수정시각**으로 쟀다. 그래서
  `03_data/krw-crs/out/crs_irs_basis.parquet` 가 조용히 통과했다 — mtime 은 2026-11-23
  인데 **내용 최신일은 2026-09-07** 이다(누가 파일을 다시 썼지만 새 자료는 0행이고
  `.bak-2026-11-23` 까지 떴다). mtime 은 「누가 만졌나」이고 「언제까지 들어왔나」가
  아니다. ⇒ **이 파일은 os.stat 을 부르지 않는다.** 그게 이 자의 유일한 규율이다.

  같은 자리에 매크로 입력 셋도 있다(`macro_themes_daily.csv` 09-08 ·
  `krw_neer_daily.csv` 09-08 · `ecos_daily_rates.csv` 09-04).

── 모양 ───────────────────────────────────────────────────────────────────────
`assess()` 는 **순수 함수**다 — 날짜 둘과 휴장일 집합만 받는다. 그래서 DB·파일 없이
시험할 수 있고, 시험이 「crs 는 stale 로 잡힌다」를 못으로 박는다(`tools/tests/`).
`probe()` 가 자료를 만지는 쪽이고, 둘을 가른 까닭은 이 리포가 「울리지 않는 자」를
여섯 번 밟았기 때문이다 — 판정을 시험할 수 없으면 그 판정은 언젠가 조용히 참이 된다.

⚠ 이 자는 `tools/gate.py` 에 **안 들어간다.** 게이트는 네트워크·DB 를 타지 않는다는
  규율이 있고(그 파일 머리의 `npx` 주석), 이 자는 MariaDB 를 읽는다. 순수 판정은
  pytest 가 보고, 살아 있는 수는 덤프·운영이 이 CLI 로 본다.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import sources as REG  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
#   파일 원천의 `loc` 은 `03_data` 아래의 상대경로다.
#
#   ★★★ **층수를 세면 리포가 제자리를 떠난 날 거짓말을 한다** [실측 2026-12-14].
#     `ROOT.parent.parent` 는 리포가 **`<Project>/02_apps/<repo>` 에 있을 때만**
#     `<Project>` 다. 워크트리를 딴 드라이브에 두면 그 셈이 엉뚱한 자리를 가리키고,
#     그러면 원천 파일이 **없는 것으로 읽혀 `level='stale' · failing=True`** 가 된다.
#     그 날 실측: `ecos-102Y001`·`econ-calendar`·`oecd-vintage-archive`·
#     `neer-weights-archive` 넷이 「낡았다」로 섰는데, 실제 파일은 그날 아침
#     **08:15 와 13:01 에 갱신돼 있었다**. 즉 「못 찾았다」가 「낡았다」의 탈을 쓰고
#     관문을 붉히고 있었다 — 이 리포가 가장 싫어하는 그 꼴이다
#     (`age=None` 인데 `level='stale'` 인 줄이 그 지문이다).
#   ⇒ ① 뿌리는 `ARGUS_PROJECT_DIR` 이 있으면 **그것**이다(앱이 이미 쓰는 그 이름 ·
#        `apps/web/lib/calendar.ts` 와 같은 규약).
#     ② 그 뿌리에 `03_data` 가 **없으면** 층수 셈으로 물러선다.
#     ③ 그래도 없으면 `DATA` 는 **없는 자리**로 남고, 판정하는 쪽이 그 줄을
#        「낡았다」가 아니라 **「못 쟀다」**로 적어야 한다(아래 `_data_root_ok`).
def _data_root() -> pathlib.Path:
    import os
    env = os.environ.get('ARGUS_PROJECT_DIR')
    if env:
        p = pathlib.Path(env) / '03_data'
        if p.is_dir():
            return p
    return ROOT.parent.parent / '03_data'


DATA = _data_root()
#: 뿌리를 **못 찾았다**. 이 값이 참이면 파일 원천의 결과는 「낡았다」가 아니다.
DATA_ROOT_MISSING = not DATA.is_dir()

LEVELS = ('current', 'behind', 'stale')


# ── 판정 — 순수 ───────────────────────────────────────────────────────────────

def business_days(a: dt.date, b: dt.date, holidays: frozenset[str] = frozenset()) -> int:
    """`a` 다음 영업일부터 `b` 까지. 주말과 휴장일을 뺀다."""
    n, cur = 0, a
    while cur < b:
        cur += dt.timedelta(days=1)
        if cur.weekday() >= 5 or cur.isoformat() in holidays:
            continue
        n += 1
    return n


def assess(sid: str, content: dt.date | None, today: dt.date,
           holidays: frozenset[str] = frozenset()) -> dict:
    """한 원천의 판정. **내용 최신일**과 오늘만 본다 — 파일시각은 안 받는다.

    `level`:
      current  기대지연 안이고 어제·오늘까지 들어왔다
      behind   기대지연 안이지만 절반을 넘겼다
      stale    기대지연을 넘겼다
    `failing`: stale 이면서 **낡음이 결정이 아닌** 것. 게이트가 세는 수는 이쪽이다.
    """
    s = REG.source(sid)
    expect, kind = int(s['expectLag']), str(s['lagKind'])
    accept = s.get('accept')
    if content is None:
        return {'id': sid, 'loc': s['loc'], 'status': s['status'], 'content': None,
                'age': None, 'lagKind': kind, 'expect': expect, 'level': 'stale',
                'over': None, 'accept': accept, 'failing': accept is None}
    age = (business_days(content, today, holidays) if kind == 'bd'
           else (today - content).days)
    if age > expect:
        level = 'stale'
    elif age * 2 > expect:
        level = 'behind'
    else:
        level = 'current'
    return {'id': sid, 'loc': s['loc'], 'status': s['status'],
            'content': content.isoformat(), 'age': age, 'lagKind': kind,
            'expect': expect, 'level': level, 'over': max(0, age - expect),
            'accept': accept, 'failing': level == 'stale' and accept is None}


# ── 재는 쪽 — 자료를 만진다 ────────────────────────────────────────────────────

def _iso(raw, kind: str) -> dt.date:
    s = str(raw)
    if kind == 'char8':
        return dt.date(int(s[:4]), int(s[4:6]), int(s[6:8]))
    if kind == 'yyyymm':
        #   월간은 **기간의 끝**에서 지연을 센다 — 월초로 놓으면 한 달을 공짜로 얻는다.
        y, m = int(s[:4]), int(s[4:6])
        nxt = dt.date(y + (m == 12), (m % 12) + 1, 1)
        return nxt - dt.timedelta(days=1)
    if kind == 'yyyymm-start':
        #   ★ **회차 번호**는 기간이 아니다. OECD 에디션 `202611` 은 그 달 «중» 어느 날
        #     나오므로(며칠인지 OECD 가 안 준다) 월**초**에서 센다. 월말로 놓으면
        #     그 달 안에는 나이가 음수가 되어 「늦었나」를 영영 못 묻는다.
        return dt.date(int(s[:4]), int(s[4:6]), 1)
    return dt.date.fromisoformat(s[:10])


def _probe_file(p: dict) -> dt.date | None:
    import pandas as pd
    #   ★ 뿌리 자체를 못 찾았으면 이 줄은 **「못 쟀다」**다 — 「낡았다」가 아니다.
    #     그냥 `None` 을 돌려주면 `assess` 가 `level='stale' · failing=True` 로
    #     적어서 **관문이 붉어지고 까닭이 거짓**이 된다(머리말의 그 실측).
    #     던지면 부르는 쪽이 `unmeasured` 로 보낸다(`:230-233`).
    if DATA_ROOT_MISSING:
        raise RuntimeError(
            f'자료 뿌리를 못 찾았다 — ARGUS_PROJECT_DIR 를 설정하라 (찾은 자리: {DATA})')
    path = DATA / p['loc']
    if not path.exists():
        return None
    df = (pd.read_parquet(path) if p['kind'] == 'parquet'
          else pd.read_csv(path, encoding='utf-8-sig'))
    where = p.get('where')
    if where and '=' in where:
        col, val = where.split('=', 1)
        df = df[df[col.strip()].astype(str) == val.strip()]
    #   ★ 앞을 보는 파일이 있다 — `econ_calendar.csv` 는 **아직 안 나온 지표의 줄**을
    #     들고 있어서 MAX(date_kst) 가 미래다(실측 2026-11-25: 2026-12-02). 그걸로
    #     신선도를 재면 늘 「오늘」이다. ⇒ 값이 들어온 열로 「나온 것」만 남긴다.
    nn = p.get('notNull')
    if nn:
        df = df[df[nn].notna() & (df[nn].astype(str).str.strip() != '')]
    col = p['dateCol']
    if col not in df.columns or len(df) == 0:
        return None
    vals = [str(v) for v in df[col].tolist() if v is not None and str(v) != 'nan']
    if not vals:
        return None
    return _iso(max(vals), p['dateKind'])


def _probe_sql(p: dict, q) -> dt.date | None:
    loc = p.get('table') or p['loc']
    sch, tbl = loc.split('.', 1)
    where = f" WHERE {p['where']}" if p.get('where') else ''
    raw = q(f'SELECT CAST(MAX(`{p["dateCol"]}`) AS CHAR) m '
            f'FROM `{sch}`.`{tbl}`{where}').iloc[0, 0]
    return None if raw is None else _iso(raw, p['dateKind'])


def probe(sid: str, q=None) -> dt.date | None:
    """그 원천의 **내용 최신일**. 못 재면 None(0 이 아니다)."""
    p = REG.probe_of(sid)
    if p['kind'] == 'sql':
        if q is None:
            raise RuntimeError(f'{sid} 는 SQL 원천이다 — 질의 함수를 넘겨라')
        return _probe_sql(p, q)
    return _probe_file(p)


def holidays(q=None) -> frozenset[str]:
    """휴장일 집합. DB 가 없으면 **빈 집합**(그러면 나이가 더 크게 나온다 — 보수적).

    ★ 이 자가 있는 까닭: 영업일 나이를 두 자리에서 세면 한 자리는 반드시 갈린다.
      실측 2026-11-25 — 같은 날 `macro-themes` 가 CLI 에서 **53**, 덤프에서 **57** 로
      나왔다(덤프가 휴장일을 안 넣었다). 판정은 같았지만 화면에 적히는 수가 달랐다.
    """
    if q is None:
        q, _ = _reader()
    if q is None:
        return frozenset()
    try:
        return frozenset(str(r) for r in
                         q('SELECT CAST(기준일 AS CHAR) d FROM `DB_FI(by ky)`.`휴장일`').d)
    except Exception:  # noqa: BLE001
        return frozenset()


def _reader():
    """읽기 전용 MariaDB. 없으면 **None** 과 까닭을 돌려준다."""
    collect = str(DATA / 'collect')
    if collect not in sys.path:
        sys.path.insert(0, collect)
    try:
        import dbro
        if not dbro.have_credentials():
            return None, 'BW_MYSQL_* 가 환경에 없다'
        return dbro.query, None
    except Exception as exc:  # noqa: BLE001
        return None, str(exc)[:120]


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--json', action='store_true')
    ap.add_argument('--only', nargs='*')
    a = ap.parse_args(argv)

    today = dt.date.today()
    q, why = _reader()
    hol = holidays(q)

    want = a.only or [s['id'] for s in REG.sources()]
    rows, unmeasured = [], []
    for sid in want:
        p = REG.probe_of(sid)
        if p['kind'] == 'sql' and q is None:
            unmeasured.append({'id': sid, 'reason': why or 'DB 없음'})
            continue
        try:
            rows.append(assess(sid, probe(sid, q), today, hol))
        except Exception as exc:  # noqa: BLE001
            unmeasured.append({'id': sid, 'reason': str(exc)[:140]})

    failing = [r for r in rows if r['failing']]
    accepted = [r for r in rows if r['level'] == 'stale' and not r['failing']]

    if a.json:
        print('FRESHNESS_JSON ' + json.dumps(
            {'today': today.isoformat(), 'rows': rows, 'unmeasured': unmeasured,
             'failing': [r['id'] for r in failing]}, ensure_ascii=False))
    else:
        print(f'{"id":22s} {"내용 최신일":12s} {"나이":>5s} {"기대":>5s}  판정')
        print('-' * 72)
        for r in sorted(rows, key=lambda x: (LEVELS.index(x['level']), x['id']), reverse=True):
            mark = '⛔' if r['failing'] else ('◐' if r['level'] == 'stale' else '  ')
            print(f'{mark}{r["id"]:20s} {str(r["content"]):12s} '
                  f'{str(r["age"]):>5s} {r["expect"]:>5d}{r["lagKind"]:>4s}  {r["level"]}')
        print('-' * 72)
        for r in accepted:
            print(f'◐ {r["id"]} — 낡음이 **결정**이다: {r["accept"]}')
        for u in unmeasured:
            print(f'? {u["id"]} — 못 쟀다: {u["reason"]}')
        print(f'\n빨강 {len(failing)} · 허용된 낡음 {len(accepted)} · 못 쟴 {len(unmeasured)}')

    #   ★ **낡음은 허용돼도 rc 를 바꾼다.** 「결정이라 괜찮다」는 화면이 무엇을 가리느냐의
    #     답이고, 「오늘 이 수가 낡았다」는 사실은 그대로다 ⇒ 둘을 같이 말한다.
    #     이 자는 `gate.py` 밖이라 rc 1 이 `pnpm verify` 를 빨갛게 만들지 않는다.
    #   ★ 못 잰 것도 **통과가 아니다**.
    return 1 if (failing or accepted or unmeasured) else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
