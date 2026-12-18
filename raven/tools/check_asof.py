# -*- coding: utf-8 -*-
"""덤프 산출물의 **기준일**이 그 시장의 마지막 끝난 장과 맞나 — 그리고 한 계열이 두 덤프에서 같나.

    python tools/check_asof.py              # 표로 찍는다 (rc 1 = 한 줄이라도 빨강)
    python tools/check_asof.py --json       # 기계가 읽는 한 장
    python tools/check_asof.py --only curve_hist.json risk.json

★★★ **왜 생겼나 (2026-11-26).** `dump_orderbook.py` 가 11-24 에 생겼는데
  `dump_all.py::STEPS` 에도 `TASKED` 에도 안 적혀서 `check()` 가 rc 2 로 죽었고,
  예약작업 **여섯 바퀴**(11-24 16:10 ~ 11-26 08:45)가 한 단계도 안 돌았다. 그런데
  ① 예약작업의 `LastTaskResult` 는 여섯 번 다 **0** 이었고(`conhost --headless` 가
  종료코드를 삼켰다) ② `dump_all.last.json` 에는 **11-24 10:09 의 성공**이 그대로
  남아 있었고 ③ 화면은 전부 200 OK 였다. **고장이 완벽하게 조용했다.**
  ⇒ 이 자는 「돌았나」를 안 묻는다. **파일에 적힌 기준일**만 묻는다 — 그것이 화면에
    서는 수이고, 어떤 까닭으로 멈춰도 거기서 드러난다.

★★★ **같은 계열이 두 덤프에서 다르면 그것도 빨강이다.** 2026-11-26 실측: 국고 3Y 가
  `curve_hist.json`·`risk.json`(둘 다 11-23 덤프)에서 **3.620**, `curve/rates` 가
  요청 때마다 묻는 레거시 `:8200` 에서 **3.577**(11-25) 이었다 — 같은 날 같은 화면
  묶음에서 한 계열이 두 수였다. 기준일만 재면 둘은 각자 「제 기준일」과 맞아서
  **둘 다 초록**이 된다. 그래서 값 대사가 이 자의 둘째 눈이다.

── 규율 ───────────────────────────────────────────────────────────────────────
① **파일시각(os.stat)을 안 본다.** `tools/check_freshness.py` 머리의 그 규율과 같다 —
   mtime 은 「누가 만졌나」이고 「언제까지 들어왔나」가 아니다. 같은 바이트를 다시 써도 움직인다.
② **기대일은 상수가 아니라 달력에서 나온다.** 시장마다 다르다 — 2026-11-26 은 한국은
   평일이고 미국은 추수감사절 휴장이다. 한국 달력은 `DB_FI(by ky).휴장일`,
   미국은 `apps/web/data/us_holidays.csv`(SIFMA·NYSE).
③ **면제는 글자로 적는다.** 「월간이라 그렇다」를 코드가 아니라 `SPECS` 의 `why` 에
   적고, 면제된 줄도 표에 **찍는다** — 숨기면 다음 사람이 면제를 못 보고 지운다.
④ **`tools/gate.py` 에 안 넣는다** [이 레인의 과제문]. 게이트는 네트워크·DB 를 안 탄다는
   규율이 있고 이 자는 휴장일 표를 읽는다. 배선은 LANE 3 가 한다.
⑤ DB 가 없으면 한국 휴장일은 **빈 집합**이 된다 — 나이가 더 크게 나와 보수적으로 기운다.
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import json
import re
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import check_freshness as FRESH  # noqa: E402  — business_days() · holidays() 를 다시 안 적는다

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / 'apps' / 'web' / 'public' / 'data'
US_HOLIDAYS = ROOT / 'apps' / 'web' / 'data' / 'us_holidays.csv'

#   한 거래일까지는 늦어도 된다 — 아침 바퀴가 돌기 전의 창, 그리고 원천이 밤에 들어오는 계열.
TOLERANCE_BD = 1


# ── 달력 — 순수에 가깝게 (휴장일 집합만 받는다) ────────────────────────────────

def prev_session(day: dt.date, holidays: frozenset[str]) -> dt.date:
    """`day` **앞의** 마지막 장. 오늘은 안 센다 — 돌고 있거나 안 열렸다.

    토요일에 부르면 금요일, 월요일에 부르면 금요일(주말 둘을 건너뛴다).
    """
    cur = day - dt.timedelta(days=1)
    while cur.weekday() >= 5 or cur.isoformat() in holidays:
        cur -= dt.timedelta(days=1)
    return cur


def gap_bd(asof: dt.date, expect: dt.date, holidays: frozenset[str]) -> int:
    """기대일에서 **몇 거래일 뒤처졌나**. 음수면 기대보다 앞선 것(장중 자료)."""
    if asof >= expect:
        return -FRESH.business_days(expect, asof, holidays)
    return FRESH.business_days(asof, expect, holidays)


def us_holidays() -> frozenset[str]:
    """SIFMA(채권)·NYSE(주식) 휴장일의 **합집합**. 조기폐장은 장이 선 날이라 안 센다.

    합집합인 까닭: 콜럼버스 데이처럼 채권만 쉬는 날이 있고, 우리가 보는 미 계열은
    금리와 지수가 섞여 있다. 합집합은 기대일을 **앞으로** 당기므로 관대한 쪽이다 —
    빨강을 지어내지 않는다.
    """
    if not US_HOLIDAYS.exists():
        return frozenset()
    with US_HOLIDAYS.open(encoding='utf-8-sig', newline='') as f:
        return frozenset(r['날짜'] for r in csv.DictReader(f) if r.get('구분') == '휴장')


# ── 기준일을 어디서 읽나 ──────────────────────────────────────────────────────

MAX_KEYS = ('max', 'max_date', 'to')


def _dates_in_sources(d: dict) -> list[str]:
    """`sources[]` 가 적어 둔 원천별 마지막 날. 덤프들이 이미 쓰는 관용구다."""
    out: list[str] = []
    src = d.get('sources')
    rows = src if isinstance(src, list) else ([src] if isinstance(src, dict) else [])
    for s in rows:
        if not isinstance(s, dict):
            continue
        for k in MAX_KEYS:
            v = s.get(k)
            if isinstance(v, str) and len(v) >= 10 and v[4] == '-' and v[7] == '-':
                out.append(v[:10])
        rng = s.get('range')
        if isinstance(rng, str) and '~' in rng:
            out.append(rng.split('~')[-1].strip()[:10])
    return out


def asof_of(name: str, d: dict, at: str | None) -> tuple[str | None, str]:
    """(기준일, 어디서 읽었나). 순서는 **선언 → 상위 asof → sources 의 최댓값**."""
    if at:
        cur = d
        for part in at.split('.'):
            if isinstance(cur, list):
                cur = next((x for x in cur if isinstance(x, dict) and part in (x.get('id'), x.get('label'))), None)
            elif isinstance(cur, dict):
                cur = cur.get(part)
            if cur is None:
                return None, f'{at} (없다)'
        if isinstance(cur, list) and cur:
            cur = cur[-1]
        return (str(cur)[:10], at) if isinstance(cur, str) else (None, f'{at} (날짜가 아니다)')
    top = d.get('asof')
    if isinstance(top, str) and len(top) >= 10:
        return top[:10], 'asof'
    got = _dates_in_sources(d)
    if got:
        return max(got), f'sources 최댓값({len(got)}개)'
    return None, '못 찾았다'


# ── 무엇을 어느 달력으로 재나 ─────────────────────────────────────────────────
#
#   market: 'KR' · 'US' — 기대일을 어느 달력에서 뽑나. 둘이 섞인 덤프는 **느린 쪽(US)**
#     으로 재지 않고 **우리가 그 화면에서 보는 쪽**으로 잰다(아래 줄마다 적었다).
#   at:     기준일이 상위 `asof` 도 `sources` 도 아닌 자리에 있을 때의 경로.
#   why:    **면제의 까닭.** None 이면 면제가 아니다 — 이 칸이 빈 줄만 빨개질 수 있다.
SPECS: dict[str, dict] = {
    # ── 장마다 하루씩 와야 하는 것 ────────────────────────────────────────────
    'today_snapshot.json': dict(market='US', at='overnight.asof',
                                note='밤사이 넷 — 미 종가. KR 칸은 kr.rows 가 따로 든다'),
    'curve_hist.json': dict(market='KR', at='govt.tenors.1Y.asof',
                            note='국고 민평 커브 — home/now · curve/curve 가 읽는 그 수'),
    'credit_curve.json': dict(market='KR'),
    'risk.json': dict(market='KR', note='레거시 :8200 를 덤프 시각에 떠 둔 것'),
    'risk_factor.json': dict(market='KR'),
    'macro_bbg.json': dict(market='US', at='curves.levels.us.asof'),
    'fx_bbg.json': dict(market='KR', at='fx.krw.seoul.asof', note='달러원 서울 종가'),
    'macro_core.json': dict(market='KR', note='sources 최댓값 — ecos·fred 가 일별'),
    #   ★ 기준일을 `fx.rows.usdkrw` 가 아니라 **sources 최댓값**에서 읽는다. 실측
    #     2026-11-26(`store_clean/fred.parquet` 계열별 최댓값): `T5YIE`·`T10Y2Y` 는 11-25
    #     인데 `DEXKOUS`·`DTWEXBGS`·`NFCI`·`ANFCI`·`STLFSI4` 다섯은 **11-20**(금)에서
    #     멈춘다 — 연준 **H.10 주간 공표**(월요일에 전주 금요일까지)의 박자이고 수집기가
    #     늦은 것이 아니다. 그 한 계열로 재면 이 덤프는 **매주 사흘씩 빨갛다.**
    #     ⇒ 그렇다고 줄째 면제하지 않는다 — 면제하면 덤프가 **죽어도** 조용해진다.
    #       일별 원천의 최댓값으로 재면 「덤프가 돌았나」는 그대로 잡히고, 화면의 달러원
    #       줄이 주간 박자인 것은 `macro_fx` 의 `note` 와 패널의 기준일이 말한다.
    'macro_fx.json': dict(market='US',
                          note='달러원 줄은 FRED DEXKOUS(뉴욕 종가) — 서울 종가와 다른 계열이고 H.10 주간이다'),
    'flow_daily.json': dict(market='KR'),
    'flow_pd.json': dict(market='KR'),
    'flow_lending.json': dict(market='KR'),
    'flow_holdings.json': dict(market='KR'),
    'flow_monitor.json': dict(market='KR'),
    'flow_futures.json': dict(market='KR', at='dates'),
    'flow_credit.json': dict(market='KR', at='dates'),
    'flow_intraday.json': dict(market='KR', note='장중 — 기준일이 오늘이면 앞선 것이고 옳다'),
    'brief_intraday.json': dict(market='KR'),
    'scan_ta.json': dict(market='KR'),
    'scan_intraday.json': dict(market='KR'),
    'momentum_sleeve.json': dict(market='KR'),
    #   ★★★ 2026-11-30 신설 [개정 1 §1(1)] — 슬리브 거시 다리 입력의 **영수증**.
    #     박자는 **매 영업일**이고 재는 자리는 `themesAsOf`(테마 입력의 마지막 날짜)다.
    #     ⚠ 파일 생성 시각(`generated`)으로 재지 않는다 — 바퀴가 돌기만 하고 입력이
    #       안 들어와도 그 수는 매일 새로워진다(「돌았다」와 「찼다」는 다르다).
    #     ⚠ 영수증에는 **값도 부호도 손익도 없다**(개정 §1(3)) — 기준일과 셈뿐이다.
    'sleeve_inputs.json': dict(market='KR', at='themesAsOf'),
    'mr_plan.json': dict(market='KR', at='asof.irs',
                         note='세 자리(bss·fut·irs) 중 느린 쪽을 안 쓰고 IRS 를 쓴다 — 셋이 같은 표다'),

    #   ★ 2026-11-26 D4 신설 다섯. 아직 **어느 화면도 안 읽는다** — 그래도 재는 까닭은
    #     덤프가 조용히 멈추는 것을 막으려는 것이다(이 자가 생긴 바로 그 까닭).
    'curve_src.json': dict(market='KR', at='asof.credit',
                           note='네 원천의 기준일이 다 다르다 — 가장 늦는 금투협 격자로 잰다'),
    'flow_src.json': dict(market='KR', at='asof.hold'),
    'cal_mof.json': dict(market='KR', at='asof.flow'),
    'cal_supply.json': dict(market='KR',
                            note='`bas_dt` 최댓값은 2027(앞날)이라 **발행이 든 마지막 날**로 잰다'),

    # ── 면제 — 낡음이 **결정이거나 원천의 박자**인 것 ───────────────────────────
    'calendar.json': dict(market='KR', at='sources.bok_schedule.max_date',
                          why='앞을 보는 일정표다 — 적힌 날짜는 **앞날**이라 뒤처짐으로 못 잰다'),
    'calendar_tab.json': dict(market='KR', at='bok.maxDate',
                              why='앞을 보는 일정표다 — 적힌 날짜는 **앞날**이라 뒤처짐으로 못 잰다'),
    'news.json': dict(market='KR', at='generated',
                      why='기사는 장 세션이 아니다 — 쉴 새 없이 들어온다'),
    'orderbook.json': dict(market='KR', at='day',
                           why='장중 1분 박자 · 제 예약작업(Argus-dump-orderbook)이 쓴다'),
    'issuance.json': dict(market='KR', why='경쟁입찰이 **있는 날**만 행이 생긴다(주 단위)'),
    'ktb_redemption.json': dict(market='KR', at='source.max',
                                why='상장잔액 — 만기 이벤트 박자(월 단위)'),
    'macro_econ.json': dict(market='US', why='경제지표는 **월간 공표**다'),
    'fx_funding.json': dict(market='KR',
                            why='원천 넷 중 krw-crs 는 **수집기가 없다(설계)** — 늘 낡은 채로 온다. '
                                'LANE 2 가 `dump_fx_funding` 을 쥐고 있어 이 레인이 안 만진다'),
    'econ_gmd.json': dict(market='US', why='GMD **연간** — 세션이 받아 박는다'),
    'cal_bok.json': dict(market='KR', at='asof.rp',
                         why='블록 일곱의 기준일이 **진짜로 다르다**(통안 입찰 2026-04-27 · '
                             'CD·MMF 2026-11-13 · RP 어제). 묶음 기준일로는 살아 있는 RP 를 '
                             '쓰고, 묵은 블록은 덤프의 `blocked` 가 까닭과 함께 센다'),

    'gdp.json': dict(market='US', at='fetched', why='**분기** GDP — 세션이 받아 박는다'),
}


# ── 같은 계열이 두 덤프에서 같나 ──────────────────────────────────────────────
#
#   ⚠ **같은 정의일 때만 견준다.** 달러원은 `fx_bbg`(블룸버그 서울 종가)와
#     `macro_fx`(FRED DEXKOUS 뉴욕 종가)가 **다른 계열**이라 짝에 안 넣었다 —
#     넣으면 설계대로 다른 수를 빨갛게 칠한다.
PAIRS: dict[str, list[tuple[str, str, str]]] = {
    '국고 3Y': [('curve_hist.json', 'govt.tenors.3Y.asof', 'govt.tenors.3Y.now'),
                ('risk.json', 'hedge.3Y.dates', 'hedge.3Y.cash')],
    '국고 10Y': [('curve_hist.json', 'govt.tenors.10Y.asof', 'govt.tenors.10Y.now'),
                 ('risk.json', 'hedge.10Y.dates', 'hedge.10Y.cash')],
    '미 2Y': [('today_snapshot.json', 'overnight.rows.us2y.asof', 'overnight.rows.us2y.now'),
              ('macro_bbg.json', 'curves.levels.us.asof', 'curves.levels.us.points#2Y')],
    '미 10Y': [('today_snapshot.json', 'overnight.rows.us10y.asof', 'overnight.rows.us10y.now'),
               ('macro_bbg.json', 'curves.levels.us.asof', 'curves.levels.us.points#10Y')],
    '달러원': [('today_snapshot.json', 'overnight.rows.usdkrw.asof', 'overnight.rows.usdkrw.now'),
               ('fx_bbg.json', 'fx.krw.seoul.asof', 'fx.krw.seoul.now')],
}

#   값 대사의 허용차 — 레지스트리의 소수(금리 3자리 · 환율 2자리)보다 한 자리 아래.
EPS = 5e-4


def dig(d, path: str):
    """`a.b.c` — 리스트는 `id`/`label` 로 짚고, `#라벨` 은 **짝 축**(axis)으로 짚는다.

    축으로 짚는 자리가 있는 까닭: `macro_bbg.curves` 는 `axis`(테너 목록)와 나라별
    `points`(값 목록)가 **같은 자리끼리 짝**인 평행 배열이다. 축은 `points` 와 같은
    dict 에 있지 않고 **한 단 위**에 있어서, 걸어오는 동안 본 마지막 `axis` 를 든다.
    """
    cur, axis = d, None
    for part in path.split('.'):
        label = None
        if '#' in part:
            part, label = part.split('#', 1)
        if isinstance(cur, dict) and isinstance(cur.get('axis'), list):
            axis = cur['axis']
        if isinstance(cur, list):
            cur = next((x for x in cur if isinstance(x, dict) and part in (x.get('id'), x.get('label'))), None)
        elif isinstance(cur, dict):
            cur = cur.get(part)
        else:
            return None
        if cur is None:
            return None
        if label is not None:
            if not (axis and isinstance(cur, list) and label in axis):
                return None
            return cur[axis.index(label)]
    return cur


def last_of(v):
    """리스트면 마지막, 아니면 그대로. (`dates`·`cash` 가 평행 배열이라 끝을 본다)"""
    return v[-1] if isinstance(v, list) and v else v


# ── 재는 쪽 ───────────────────────────────────────────────────────────────────

def read(name: str) -> dict | None:
    p = DATA / name
    if not p.exists():
        return None
    try:
        d = json.loads(p.read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return None
    return d if isinstance(d, dict) else None


def measure(today: dt.date, only: set[str] | None = None) -> dict:
    kr = FRESH.holidays()
    us = us_holidays()
    cal = {'KR': kr, 'US': us}
    expect = {m: prev_session(today, h) for m, h in cal.items()}

    rows: list[dict] = []
    for name in sorted(set(SPECS) | {p.name for p in DATA.glob('*.json')}):
        if only and name not in only:
            continue
        spec = SPECS.get(name)
        d = read(name)
        if spec is None:
            #   ★ 규율 ③ 의 짝 — **등록되지 않은 산출물**은 면제가 아니라 빨강이다.
            #     `dump_all.py::check()` 가 「목록에 없는 덤프」를 막는 그 까닭과 같다.
            rows.append({'file': name, 'asof': None, 'from': '등록 안 됐다', 'market': None,
                         'expect': None, 'gap': None, 'exempt': None, 'ok': False,
                         'why': 'SPECS 에 없다 — 기준일을 어디서 읽나를 적어라'})
            continue
        market = spec['market']
        exp = expect[market]
        if d is None:
            rows.append({'file': name, 'asof': None, 'from': '파일이 없거나 못 읽는다',
                         'market': market, 'expect': exp.isoformat(), 'gap': None,
                         'exempt': spec.get('why'), 'ok': bool(spec.get('why')),
                         'why': spec.get('why') or '산출물이 없다'})
            continue
        asof, where = asof_of(name, d, spec.get('at'))
        if asof is None:
            rows.append({'file': name, 'asof': None, 'from': where, 'market': market,
                         'expect': exp.isoformat(), 'gap': None, 'exempt': spec.get('why'),
                         'ok': bool(spec.get('why')), 'why': spec.get('why') or f'기준일을 못 읽었다 ({where})'})
            continue
        try:
            gap = gap_bd(dt.date.fromisoformat(asof), exp, cal[market])
        except ValueError:
            gap = None
        late = gap is not None and gap > TOLERANCE_BD
        rows.append({'file': name, 'asof': asof, 'from': where, 'market': market,
                     'expect': exp.isoformat(), 'gap': gap, 'exempt': spec.get('why'),
                     'ok': (not late) or bool(spec.get('why')),
                     'why': spec.get('why') or spec.get('note') or ''})

    #   ── 값 대사 ──
    pairs: list[dict] = []
    for series, places in PAIRS.items():
        got = []
        for name, dpath, vpath in places:
            d = read(name)
            if d is None:
                continue
            day, val = last_of(dig(d, dpath)), last_of(dig(d, vpath))
            if isinstance(day, str) and isinstance(val, (int, float)):
                got.append({'file': name, 'asof': str(day)[:10], 'value': float(val)})
        if len(got) < 2:
            pairs.append({'series': series, 'places': got, 'ok': True,
                          'why': '견줄 자리가 둘이 안 된다 — 덤프가 비었거나 짝이 낡았다'})
            continue
        same_day = {g['asof'] for g in got}
        spread = max(g['value'] for g in got) - min(g['value'] for g in got)
        if len(same_day) > 1:
            pairs.append({'series': series, 'places': got, 'ok': True, 'spread': round(spread, 6),
                          'why': '기준일이 서로 달라 값 대사를 안 한다(위 표가 그 낡음을 잡는다)'})
        else:
            pairs.append({'series': series, 'places': got, 'ok': spread <= EPS,
                          'spread': round(spread, 6),
                          'why': '' if spread <= EPS else f'같은 {got[0]["asof"]} 인데 값이 {spread:.4f} 다르다'})

    return {'today': today.isoformat(), 'expect': {m: d.isoformat() for m, d in expect.items()},
            'holidays': {'KR': len(kr), 'US': len(us)}, 'rows': rows, 'pairs': pairs,
            'nFail': sum(1 for r in rows if not r['ok']) + sum(1 for p in pairs if not p['ok'])}


def table(rep: dict) -> None:
    print(f"오늘 {rep['today']} · 기대 KR {rep['expect']['KR']} · US {rep['expect']['US']}"
          f" · 휴장일 KR {rep['holidays']['KR']} · US {rep['holidays']['US']}")
    print()
    print(f"{'산출물':26} {'시장':4} {'기준일':11} {'기대':11} {'뒤처짐':>6}  판정  어디서 / 까닭")
    for r in rep['rows']:
        mark = '초록' if r['ok'] else '✗빨강'
        if r['ok'] and r['exempt']:
            mark = '면제'
        gap = '' if r['gap'] is None else f"{r['gap']:+d}bd"
        tail = r['from'] if not r['exempt'] else f"{r['from']} · {r['exempt']}"
        print(f"{r['file']:26} {r['market'] or '-':4} {r['asof'] or '-':11} "
              f"{r['expect'] or '-':11} {gap:>6}  {mark}  {tail}")
        if not r['ok'] and r['why']:
            print(f"{'':26} └ {r['why']}")
    print()
    print('값 대사 — 같은 계열이 두 덤프에서 같나')
    for p in rep['pairs']:
        mark = '초록' if p['ok'] else '✗빨강'
        where = ' · '.join(f"{g['file'].replace('.json', '')}@{g['asof']}={g['value']}" for g in p['places'])
        print(f"  {mark} {p['series']:8} {where or '(자리 없음)'}")
        if p.get('why'):
            print(f"        └ {p['why']}")
    print()
    n = rep['nFail']
    print(f"✗ 빨강 {n}" if n else '✓ 기준일·값 대사 전부 초록')


def tables_section(today: dt.date) -> dict:
    """창고의 **표**가 제 박자대로 오고 있나 (D2 · 2026-11-26).

    ★★★ 왜 더했나: 이 자는 **덤프 JSON** 만 봤다. 그 앞의 표가 묵으면 덤프는 어제 수를
      그대로 다시 써서 **조용히 초록**이다 — `infomax.ontherun_schedule` 이 77일 묵는
      동안 호가판이 3Y·10Y 지표를 틀리게 적고 있었고 이 자는 내내 초록이었다.
    ★ 박자는 `apps/web/lib/tables.json` 이 든다. 이벤트·앞날·마스터는 **날짜로 안 잰다** —
      「못 잼」으로 적고 통과로 세지 않는다(초록이 아니라 **안 쟀다**).
    ⚠ DB 를 때린다. 이 자는 이미 그래서 `gate.py` 밖에서 돈다.
    """
    import tables as treg  # noqa: PLC0415

    sys.path.insert(0, str(pathlib.Path.home() / 'Desktop' / 'Assistant' / 'Project'
                           / '03_data' / 'collect'))
    try:
        import dbro  # noqa: PLC0415
    except ImportError:
        return {'skip': 'dbro 없음 — 표 절을 건너뛴다'}

    reg = treg.load()
    dead = treg.dead_patterns(reg)
    rows, n_ok, n_stale, n_unmeasured, n_err, n_unread = [], 0, 0, 0, 0, 0
    for name, meta in reg['tables'].items():
        if treg.is_dead(name, dead):
            continue
        cad = meta.get('cadence', '?')
        col = meta.get('datecol')
        last = None
        if cad not in treg.NOT_BY_DATE and col:
            sch, _, tab = name.partition('.')
            try:
                d = dbro.query(f'SELECT MAX(`{col}`) m FROM `{sch}`.`{tab}`')
                raw = d['m'][0]
                mm = re.match(r'(\d{4})[-/]?(\d{2})[-/]?(\d{2})', str(raw))
                if mm:
                    last = dt.date(*map(int, mm.groups()))
            except Exception as exc:                          # noqa: BLE001
                rows.append((name, cad, 'err', str(exc)[:46]))
                n_err += 1
                continue
        verdict, why = treg.judge(cad, last, today, bool(meta.get('readers')))
        rows.append((name, cad, verdict, why))
        n_ok += verdict == 'ok'
        n_stale += verdict == 'stale'
        n_unread += verdict == 'stale-unread'
        n_unmeasured += verdict == 'unmeasured'
    return {'rows': rows, 'ok': n_ok, 'stale': n_stale, 'stale_unread': n_unread,
            'unmeasured': n_unmeasured, 'err': n_err,
            'ignored_dead': len(reg.get('ignore_dead', {})) - 1}


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=(__doc__ or '').split('\n', 1)[0])
    ap.add_argument('--json', action='store_true', help='기계가 읽는 한 장')
    ap.add_argument('--only', nargs='*', help='이 산출물만')
    ap.add_argument('--today', help='YYYY-MM-DD — 달력을 못으로 박고 잰다(시험용)')
    ap.add_argument('--no-tables', action='store_true', help='표 박자 절을 건너뛴다')
    a = ap.parse_args(argv)
    today = dt.date.fromisoformat(a.today) if a.today else dt.date.today()
    rep = measure(today, set(a.only) if a.only else None)
    if a.json:
        print(json.dumps(rep, ensure_ascii=False, indent=1))
    else:
        table(rep)

    bad_tables = 0
    if not a.no_tables and not a.only:
        t = tables_section(today)
        if 'skip' in t:
            print('\n표 박자 — ' + t['skip'])
        else:
            print(f"\n【표 박자】 초록 {t['ok']} · **읽는데 묵음 {t['stale']}** · "
                  f"안 읽는데 묵음 {t['stale_unread']} · 못 잼 {t['unmeasured']} · "
                  f"오류 {t['err']} · 죽은 것 무시 {t['ignored_dead']}묶음")
            for name, cad, verdict, why in t['rows']:
                if verdict in ('stale', 'err'):
                    print(f"   ✗ {name:<44} [{cad}] {why}  ← **읽는 자가 있다**")
                elif verdict == 'stale-unread':
                    print(f"   · {name:<44} [{cad}] {why}  (아직 읽는 자 0 — 쓰기 전에 고칠 것)")
            bad_tables = t['stale'] + t['err']
    return 1 if (rep['nFail'] or bad_tables) else 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
