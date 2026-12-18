# -*- coding: utf-8 -*-
"""D4 가 깐 덤프 다섯의 **값이 원천과 같나** — 그리고 축 읽기가 아직 맞나.

    python tools/check_d4_sources.py            # rc 0 초록 · 1 어긋남 · 2 못 읽음
    python tools/check_d4_sources.py --plant    # **심은 결함에 빨개지나**(초록은 아무것도 증명하지 않는다)

왜 `check_asof` 로 안 되나
────────────────────────────────────────────────────────────────────────────────
그 자는 **기준일**을 본다. 날짜가 맞는데 **수가 틀릴** 수 있다 — 열 이름을 하나 잘못 집거나
(D2 에서 날짜 열을 세 번 틀렸다), 축 코드의 뜻이 바뀌거나(RP 의 `inst_cd` 0), 원천이
열 순서를 바꾸면 그렇게 된다. 그래서 이 자는 **덤프가 적은 수를 원천에 다시 물어서** 댄다.

무엇을 재나 — **다섯 덤프에서 각자 「틀리면 제일 아픈 칸」 하나씩**
────────────────────────────────────────────────────────────────────────────────
① `curve_src` 국고채권 커브 넷(3M·4Y·15Y·50Y) — 이 덤프가 **새로 여는 테너**들이다.
② `curve_src` 원천 스프레드 대사 — 2.5Y 이상은 섹터 다섯 × 테너 일곱이 **0.0bp 로 같다**
   (실측 2026-11-26). 이것이 깨지면 두 원천 중 하나가 움직인 것이고, 그때 「어느 쪽을
   화면에 세우나」가 다시 열린다. ⇒ **같다는 사실 자체를 지킨다.**
③ `flow_src` 외국인 잔고 총합 — 주체 아홉 중 하나라도 열 이름을 잘못 집으면 여기가 틀어진다.
④ `cal_bok` RP **축 증명** — `inst_cd` 0 = 전체 · `period_type` 0 = 기간 합이라는 읽기는
   코드표가 아니라 **산수로** 세운 것이다(`dump_cal_bok` 머리말). 원천이 코드를 재배치하면
   조용히 틀리므로 **매 바퀴 다시 증명한다**.
⑤ `cal_supply` 앞날 만기 총합 — 앞날 줄을 읽는 유일한 자리다(`bal` 은 일부러 안 담는다).
⑥ `cal_mof` 종목별 상장잔액 총합 — 종목 수와 합을 둘 다 댄다.

규율
────────────────────────────────────────────────────────────────────────────────
· **덤프의 기준일로 원천에 묻는다.** 오늘로 물으면 덤프가 어제 것일 때 늘 빨갛다.
· 금리는 0.0005(레지스트리 소수 3자리보다 한 자리 아래) · 금액은 **상대 1e-9**.
· DB 를 탄다 ⇒ `tools/gate.py` 에 **넣지 않는다**(게이트는 네트워크를 안 탄다).
  `check_asof.py` 와 같은 자리에서 손으로 돌린다.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
DATA = ROOT / 'apps' / 'web' / 'public' / 'data'


#   ── 데스크 뿌리 — **`check_freshness._data_root()` 와 같은 규약** ─────────────
#
#   ★★★ 층수 셈(`ROOT.parents[1]`)만 쓰면 트리가 제자리를 떠나는 순간 **「못 찾았다」가
#     조용히 다른 실패의 탈을 쓴다**. `check_freshness` 가 그것으로 거짓 빨강 넷을
#     냈고 `d81e7aca` 가 같은 꼴로 고쳤다 — 여기서 **그 꼴을 그대로 쓴다.**
#     둘째 길을 내지 않는다.
#   ⚠ 이 자는 `sys.path` 에 넣을 뿐이라 못 찾으면 `import dbro` 가 `ModuleNotFoundError`
#     로 죽는다. 그 메시지로는 다음 사람이 **뿌리 문제인 줄 모른다** ⇒ 아래에서
#     「못 찾았다」를 글자로 남긴다.
#   ⚠⚠ **층수 셈은 터진다.** `ROOT.parents[1]` 은 뿌리가 얕으면(`D:\_v3check` 처럼
#     부모가 하나뿐이면) `IndexError` 로 **import 시각에** 죽는다 — 실측 2026-12-17:
#     그 트리의 `data` 단계가 traceback 으로 끝났고, 「자료가 틀렸다」가 아니라
#     **「자가 안 돌았다」**였다. 그래서 층수 셈도 **있는지 보고** 쓴다.
def _collect_dir() -> pathlib.Path:
    import os
    env = os.environ.get('ARGUS_PROJECT_DIR')
    if env:
        #   ★ 검산은 **`03_data` 까지**다 — `check_freshness._data_root()` 와 **글자
        #     그대로 같은 물음**이어야 한다. `03_data/collect` 로 검산하면, `03_data`
        #     는 있는데 `collect` 가 없는 트리에서 **freshness 는 env 뿌리를 받고
        #     d4 는 층수 셈으로 물러서서** 한 바퀴 안의 두 검사기가 **서로 다른 데스크
        #     뿌리**를 보게 된다. 조용히 갈리는 그 꼴을 막는다.
        p = pathlib.Path(env) / '03_data'
        if p.is_dir():
            return p / 'collect'
    parents = ROOT.parents
    if len(parents) > 1:
        return parents[1] / '03_data' / 'collect'
    #: 층수로도 못 센다. 「없는 자리」를 돌려주고 `COLLECT_MISSING` 이 참이 된다.
    return ROOT / '03_data' / 'collect'


COLLECT = _collect_dir()
#: 뿌리를 **못 찾았다**. 참이면 「낡았다」가 아니라 「못 쟀다」로 적어야 한다.
COLLECT_MISSING = not COLLECT.is_dir()
sys.path.insert(0, str(COLLECT))

EPS_RATE = 5e-4     # 금리·bp
EPS_REL = 1e-9      # 금액(상대)


def read(name: str) -> dict:
    p = DATA / name
    if not p.exists():
        raise FileNotFoundError(f'{name} 이 없다 — 덤프를 먼저 돌려라')
    return json.loads(p.read_text(encoding='utf-8'))


def close(a, b, eps: float, rel: bool = False) -> bool:
    if a is None or b is None:
        return False
    if rel:
        scale = max(abs(float(a)), abs(float(b)), 1.0)
        return abs(float(a) - float(b)) <= eps * scale
    return abs(float(a) - float(b)) <= eps


class Report:
    def __init__(self) -> None:
        self.rows: list[tuple[str, bool, str]] = []

    def add(self, what: str, ok: bool, detail: str) -> None:
        self.rows.append((what, ok, detail))

    @property
    def bad(self) -> int:
        return sum(1 for _, ok, _ in self.rows if not ok)


def check_curve(dbro, rep: Report, plant: bool) -> None:
    d = read('curve_src.json')
    c = d['credit']
    tn = [t['tenor'] for t in c['tenors']]
    govt = c['govt']
    if govt is None:
        rep.add('curve_src 국고채권 줄', False, '덤프에 국고채권 줄이 없다')
        return
    #   ① 새로 여는 테너 — 원천에 **그 기준일로** 다시 묻는다.
    col = {'3M': 'y_3m', '4Y': 'y_4y', '15Y': 'y_15y', '50Y': 'y_50y'}
    sel = ', '.join(col.values())
    src = dbro.query(
        f'SELECT {sel} FROM infomax_API.kofia_siga_matrix '  # noqa: S608
        'WHERE bas_dt = :a AND type_nm = :t', {'a': c['asof'], 't': '국고채권'})
    if src.empty:
        rep.add('curve_src 국고채권 커브', False, f"원천에 {c['asof']} 국고채권 줄이 없다")
    else:
        r = src.iloc[0]
        for label, k in col.items():
            mine = govt['levels'][tn.index(label)]
            if plant and label == '4Y':
                mine = None if mine is None else mine + 0.01
            theirs = None if r[k] is None or r[k] != r[k] else float(r[k])
            rep.add(f'curve_src 국고 {label}', close(mine, theirs, EPS_RATE),
                    f'덤프 {mine} · 원천 {theirs}')

    #   ② 2.5Y 이상이 **여전히 0.0bp 로 같나**. 깨지면 「어느 쪽을 세우나」가 다시 열린다.
    cm = d['spreads']['compare']
    if not cm.get('ok'):
        rep.add('curve_src 스프레드 대사', False, cm.get('why', '대사를 못 했다'))
    else:
        long_t = [b for b in cm['byTenor']
                  if b['tenor'] not in ('3M', '6M', '9M', '1Y', '1.5Y', '2Y')]
        worst = max((abs(b['max']) for b in long_t), default=0.0)
        if plant:
            worst += 5.0
        rep.add('curve_src 스프레드 2.5Y+ 가 0bp', worst <= cm['thresholdBp'],
                f"테너 {len(long_t)} · 최대 {worst:.1f}bp (문턱 {cm['thresholdBp']})")


def check_flow(dbro, rep: Report, plant: bool) -> None:
    d = read('flow_src.json')
    subs = d['subjects']['hold']
    i = subs.index('외국인')
    mine = sum(x['hold'][i] for x in d['rows'] if x['hold'][i] is not None)
    if plant:
        mine *= 1.001
    asof = d['asof']['hold']
    #   ★★★ **덤프의 기준일로 묻는다** — 원천의 `MAX(일자)` 로 물으면 덤프가 하루라도
    #     묵은 날 늘 빨갛고, 그러면 이 자는 「수가 틀렸나」를 못 묻고 「덤프가 묵었나」만
    #     묻는 자가 된다. 묵음은 `check_asof` 의 일이다. 잔고 표는 날짜로 쌓이기만 하므로
    #     옛 날짜로 물어도 같은 수가 나온다(그래서 이 자리는 **값 대사**가 된다).
    src = dbro.query(
        'SELECT SUM(`외국인_잔고수량`) v FROM `infomax`.`국고통_외국인_잔고수량` '
        'WHERE DATE(일자) = :a', {'a': asof}).iloc[0]
    theirs = None if src['v'] is None else float(src['v'])
    rep.add('flow_src 외국인 잔고 합', close(mine, theirs, EPS_REL, rel=True),
            f"덤프 {mine:,.0f} · 원천 {theirs:,.0f} ({asof})")


def check_bok(dbro, rep: Report, plant: bool) -> None:
    d = read('cal_bok.json')
    p = d['rp']['proof']
    gaps = [p['instGap'], p['periodGap']]
    if plant:
        gaps[0] = 1.0
    ok = all(g is not None and abs(g) < 0.5 for g in gaps)
    rep.add('cal_bok RP 축 증명(0=전체)', ok,
            f'기관합 어긋남 {gaps[0]} · 기간합 어긋남 {gaps[1]}')

    #   RP 일별의 마지막 줄을 원천에 다시 묻는다.
    last = d['rp']['daily'][-1]
    raw = last['date'].replace('-', '')
    src = dbro.query(
        'SELECT avg_rate r, amt a FROM `infomax_API`.`check_rp_hist` '
        'WHERE trade_date = :d AND inst_cd = 0 AND dwm_type = 1 AND period_type = 0',
        {'d': raw})
    if src.empty:
        rep.add('cal_bok RP 마지막 줄', False, f"원천에 {last['date']} 줄이 없다")
    else:
        rate = last['rate'] + (0.01 if plant else 0)
        rep.add('cal_bok RP 마지막 줄', close(rate, src.iloc[0]['r'], EPS_RATE),
                f"덤프 {rate} · 원천 {float(src.iloc[0]['r'])} ({last['date']})")


def check_supply(dbro, rep: Report, plant: bool) -> None:
    d = read('cal_supply.json')
    f = d['forward']
    mine = sum(v for r in f['rows'] for v in r['mat'] if v is not None)
    if plant:
        mine += 1_000.0
    #   ⚠ 덤프가 월 묶음을 **앞에서 열넷만** 담는다 ⇒ 원천도 같은 달들로 좁혀 묻는다.
    months = f['months']
    ph = ', '.join(f':m{i}' for i in range(len(months)))
    src = dbro.query(
        f'SELECT SUM(mat) v FROM `infomax_API`.`credit_supply_daily` '  # noqa: S608
        f'WHERE bas_dt > :d AND LEFT(bas_dt, 7) IN ({ph})',
        {'d': d['today'], **{f'm{i}': m for i, m in enumerate(months)}}).iloc[0]
    theirs = None if src['v'] is None else float(src['v'])
    #   ⚠ 덤프는 칸마다 **소수 한 자리로 접어** 적는다(월 × 섹터). 그 합과 원천의 `SUM` 을
    #     1e-9 로 재면 접기 오차에 걸린다 — 실측 2026-11-30 에 그렇게 빨개졌다.
    #     ⇒ 허용차를 **칸 수 × 0.05**(접기의 최대 오차)로 둔다. 상수가 아니라 모양에서 나온다.
    cells = sum(1 for r in f['rows'] for v in r['mat'] if v is not None)
    ok = close(mine, theirs, max(cells * 0.05, 0.05))
    #   ⚠ 이 표는 **과거 줄도 고쳐 쓴다**(`src` 가 `excel` → `seibro` 로 바뀐 구간이 있다).
    #     그래서 여기 빨강은 거의 늘 「덤프가 원천보다 묵었다」는 뜻이고, 고치는 길은
    #     **덤프를 다시 돌리는 것**이다 — 다른 넷처럼 옛 날짜로 못 묻는다(날짜가 아니라
    #     줄의 내용이 바뀐다).
    rep.add('cal_supply 앞날 만기 합', ok,
            f'덤프 {mine:,.0f} · 원천 {theirs:,.0f} · 월 {len(months)}'
            + ('' if ok else '  ← 원천이 고쳐졌다 · **덤프를 다시 돌려라**'))


def check_mof(dbro, rep: Report, plant: bool) -> None:
    d = read('cal_mof.json')
    o = d['outstanding']
    mine = sum(x['outstanding'] for x in o['rows'] if x['outstanding'] is not None)
    n_mine = len(o['rows']) + (1 if plant else 0)
    src = dbro.query(
        'SELECT SUM(상장잔액) v, COUNT(*) n FROM `infomax`.`국고통_상장잔액` WHERE 일자 = :a',
        {'a': o['asof']}).iloc[0]
    theirs = None if src['v'] is None else float(src['v'])
    rep.add('cal_mof 상장잔액 합', close(mine, theirs, EPS_REL, rel=True),
            f'덤프 {mine:,.0f} · 원천 {theirs:,.0f} ({o["asof"]})')
    rep.add('cal_mof 상장잔액 종목 수', n_mine == int(src['n']),
            f'덤프 {n_mine} · 원천 {int(src["n"])}')


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--plant', action='store_true',
                    help='값을 일부러 틀려 **검사가 울리나** 본다')
    a = ap.parse_args(argv)

    try:
        import dbro  # type: ignore
    except Exception as e:  # noqa: BLE001
        print(f'⛔ DB 를 못 열었다 — {e}')
        #   ★ 뿌리를 못 찾은 것과 DB 가 안 열린 것은 **다른 실패**다. 둘을 같은
        #     메시지로 내보내면 트리를 옮긴 사람이 DB 를 들여다보며 밤을 샌다.
        if COLLECT_MISSING:
            print(f'   ⚠ 까닭은 DB 가 아니다 — `03_data/collect` 를 못 찾았다: {COLLECT}')
            print('   ⚠ 트리가 데스크 뿌리 밖이면 `ARGUS_PROJECT_DIR` 를 데스크 뿌리로 주라'
                  ' (= `check_freshness` 와 같은 규약).')
        return 2

    rep = Report()
    for fn in (check_curve, check_flow, check_bok, check_supply, check_mof):
        try:
            fn(dbro, rep, a.plant)
        except FileNotFoundError as e:
            rep.add(fn.__name__, False, str(e))
        except Exception as e:  # noqa: BLE001
            rep.add(fn.__name__, False, f'터졌다 — {e}')

    print(f'【D4 값 대사】 {dt.date.today()}'
          + ('  ⚠ **심은 결함 판**' if a.plant else ''))
    for what, ok, detail in rep.rows:
        print(f"  {'초록' if ok else '✗   '} {what:<32s} {detail}")

    if a.plant:
        #   심은 결함 판에서는 **빨개져야** 통과다. 다섯 자 전부가 울려야 한다.
        rang = rep.bad
        print(f'\n  심은 결함에 울린 자 {rang} / 자 {len(rep.rows)}')
        ok = rang >= 5
        print('✓ 심은 결함에 빨개진다' if ok else '⛔ **안 울린 자가 있다** — 자가 아니다')
        return 0 if ok else 1

    print(f'\n{"✓ 전부 초록" if not rep.bad else f"⛔ 어긋남 {rep.bad}"}')
    return 1 if rep.bad else 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
