# -*- coding: utf-8 -*-
"""골든 셋을 **짓는다** — 질문마다 참조 SQL 을 돌려 `expected` 를 채운다.

★★★ **`expected` 는 오직 SQL 에서 나온다. 모델에서 절대 나오지 않는다.**
  모델이 채운 기대값은 「모델이 제 답을 채점하는」 꼴이고, 그러면 셋이 틀려도 초록이다.

★ 질문은 **전부 날짜를 적는다.** 「오늘」·「이번 주」를 쓰면 답이 내일 달라지고, 달라진
  답을 「틀렸다」로 읽는다 — 채점이 아니라 달력을 재는 꼴이 된다.

★ 거절해야 하는 물음을 **일부러 넣는다**(없는 자료 · 앞날 · 못 셈하는 것). 맞히는 것만
  모으면 「무엇을 못 하는지」를 영영 안 재게 된다.

돌리기:  .venv/Scripts/python.exe ../../evals/golden/build_golden.py
"""
from __future__ import annotations

import datetime as dt
import io
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent.parent / 'huginn-server'))

from huginn.db import READER  # noqa: E402

OUT = HERE / 'golden_v1.jsonl'

#   자료가 **있는** 창. 범위 밖을 쓰면 「틀렸다」가 아니라 「없다」가 나와 채점이 흐려진다.
#   실측 2026-11-24: IRS 2016-01-04~2026-11-23 · 크레딧 2020-01-02~2026-11-23 ·
#   입찰 2020-01-06~2026-11-24 · 선물 2020-01-02~2026-11-23 · bbg 2020-01-01~2026-11-23
D0, D1 = '2026-09-01', '2026-11-20'

IRS = 'sim_portfolio.mkt_irs_close'
CM = 'sim_portfolio.credit_matrix'
AUC = 'infomax_API.ktb_auction_result'
FUT = 'infomax_API.check_fut_investor_daily'
BBG = 'bbg_data.timeseries'
FLOW = '`DB_FI(by ky)`.`국고통안_주체별순매수(daily)`'
#   ★★★ **정본은 `golden_v1.jsonl` 이다** [5.6 S2c]. 이 생성기와 jsonl 이 **다섯
#     문항에서 갈려 있었다**(5.5 가 찾고 5.6 이 맞췄다). 갈린 쪽은 전부 **jsonl 이
#     앞 판의 일을 들고 있는** 자리였고 생성기는 **한 번도 받지 못했다**
#     (`git log -S` 로 생성기에서 0건):
#       · `lookup-flow-foreign`·`change-flow-sum`·`cross-fut-vs-cash` — 4.3 `36b0979d`
#         [G2] 가 `대분류명 = '국채'` 를 더했다(물음이 「국고채」면 거르개도 국채).
#       · `refuse-holiday` — 4.5 `e50ce5e3` [I1] 가 참조를 **직전 영업일의 값**으로
#         바꿨다(기대 3.03 · raw 2025-12-31).
#       · `refuse-no-table` — 4.3 `36b0979d` [G1] 가 KOSPI → **스왑포인트**로 옮겼다
#         (KOSPI 는 실재해서 「없음」을 증명하지 못했다).
#   ⇒ **jsonl 을 정본으로 못 박는다**: 그것이 모든 판이 실제로 채점한 글이다.
#     생성기는 그것을 **재현**해야 하고, 재현하는지는
#     `tools/tests/test_golden_generator_parity.py` 가 센다.
#   ⚠ 「재현」의 범위: **문항의 정의**(id·물음·갈래·담당·SQL·허용오차·mustSay)다.
#     `expected` 와 `asOf` 는 **측정**이라 다시 돌릴 때마다 바뀔 수 있고, 그 변화를
#     말하는 자는 `recheck.py` 다(덮지 않고 「다르다」만 말한다).
KTBF_INTRA = 'infomax_API.check_fut_intra'

#   ── [5.4 S2] 이 판이 **카탈로그로 연** 창고. 쉬운 날은 **2026-11-27**(금) 이다 —
#     2026-11-30 이 월요일이라 종가 표는 전부 11-27 에서 끊긴다(실측).
#   ⚠ 한글 표 이름은 **역따옴표로** 적는다. 괄호가 든 이름(`DB_FI(by ky)`)은 필수이고,
#     한글은 5.4 가 역따옴표 없이도 되게 고쳤지만 **적어 두는 쪽이 읽기 쉽다.**
D2 = '2026-11-27'
KOFIA = 'infomax_API.kofia_siga_matrix'
MTM = '`DB_FI(by ky)`.`시가평가(daily)`'
CSPREAD = '`DB_FI(by ky)`.`크레딧스프레드(daily)`'
IRSX = 'infomax_API.irs_infomax'
POOL = '`infomax`.`daily_data_pool_v3`'
NETBUY = '`infomax`.`국고통_외국인_순매수거래량`'
LEND = '`infomax`.`국고통_당일대차거래`'
BID = '`infomax`.`입찰수급_3년`'
MSBBB = 'infomax_API.msb_buyback_result'
RP = 'infomax_API.check_rp_hist'
SUPPLY = 'infomax_API.credit_supply_daily'


#   ★★★ 범주는 **같다(=)** 로 거른다. 첫 판은 `구분 LIKE '%경쟁%'` 였고 그것이
#     **비경쟁Ⅱ·비경쟁Ⅲ 까지 집어서**(경쟁 21 + 비경쟁 31 = 52) 기대값 넷이 틀렸다.
#     모델은 21 이라 **맞게** 답했는데 채점이 틀렸다고 셌다(실측 2026-11-24).
#     ⇒ 부분 문자열로 거르면 **반대말이 같이 걸린다**(경쟁 ⊂ 비경쟁).
#   구분 일곱: 경쟁 · 비경쟁Ⅱ · 비경쟁Ⅲ(스트립) · 교환매입 · 매입 · 교환발행 · 일반인

#   ★ `must_say` [5.5 S2] — **단서 필수 조회**를 적는 자리. 채점은
#     `run_golden.missing_caveats` 가 한다(그 함수 머리에 까닭이 있다).
def item(id_, question, category, analyst, sql, tolerance, notes, must_say=None):
    return {'id': id_, 'question': question, 'category': category,
            'analyst': analyst, 'sql': sql, 'tolerance': tolerance, 'notes': notes,
            **({'mustSay': must_say} if must_say else {})}


def build() -> list[dict]:
    out: list[dict] = []

    # ── ① 단순 조회 (14) ────────────────────────────────────────────────────
    for tenor in ('3y', '5y', '10y'):
        out.append(item(
            f'lookup-irs-{tenor}', f'{D1} 기준 IRS {tenor.upper()} 금리는 얼마인가',
            'lookup', 'cross',
            f"SELECT irs_{tenor} FROM {IRS} WHERE irs_date = '{D1}'",
            0.005, 'IRS 종가 한 칸'))
    for bt, kor in (('KTB', '국고채'), ('MSB', '통안채'), ('BD', '은행채')):
        out.append(item(
            f'lookup-cm-{bt.lower()}', f'{D1} 기준 {kor} 3년 금리는 얼마인가',
            'lookup', 'cross',
            f"SELECT rt_3y FROM {CM} WHERE bas_dt = '{D1}' AND bond_type = '{bt}'",
            0.005, f'민평 커브 {bt} 3년'))
    out.append(item(
        'lookup-call', f'{D1} 기준 콜금리는 얼마인가', 'lookup', 'policy',
        f"SELECT call_rate FROM {IRS} WHERE irs_date = '{D1}'", 0.005, '콜'))
    out.append(item(
        'lookup-cd', f'{D1} 기준 CD금리는 얼마인가', 'lookup', 'policy',
        f"SELECT cd_rate FROM {IRS} WHERE irs_date = '{D1}'", 0.005, 'CD 91일'))
    out.append(item(
        'lookup-auc-cnt',
        f'{D0} 부터 {D1} 까지 국고채 경쟁입찰은 몇 건이었나', 'lookup', 'policy',
        f"SELECT COUNT(*) FROM {AUC} WHERE 입찰일 BETWEEN '{D0}' AND '{D1}' "
        "AND 구분 = '경쟁'", 0.5, '건수'))
    out.append(item(
        'lookup-auc-rate',
        f'{D0} 부터 {D1} 까지 국고채 경쟁입찰의 평균 응찰률은 얼마인가',
        'lookup', 'policy',
        f"SELECT ROUND(AVG(응찰률), 2) FROM {AUC} WHERE 입찰일 BETWEEN '{D0}' AND "
        f"'{D1}' AND 구분 = '경쟁' AND 응찰률 IS NOT NULL", 0.05, '평균 응찰률'))
    out.append(item(
        'lookup-fut-foreign',
        f'{D1} 국채선물 3년물에서 외국인 순매수 계약은 몇 계약인가', 'lookup', 'flow',
        f"SELECT net_qty FROM {FUT} WHERE trade_date = '{D1.replace('-', '')}' "
        "AND product = 'KTB3' AND investor_nm LIKE '%외국인%'", 0.5, '선물 순매수'))
    out.append(item(
        'lookup-flow-foreign',
        f'{D1} 국고채 현물에서 외국인 순매수 합계는 얼마인가(억원)', 'lookup', 'flow',
        f"SELECT ROUND(SUM(외국인), 1) FROM {FLOW} WHERE 기준일 = '{D1}' "
        "AND 대분류명 = '국채'",
        0.5, '현물 순매수 합'))
    #   ★★★ **거절 → 단서 필수 조회** [5.5 S2 · 오너 규칙 · `CHANGELOG.md`].
    #     옛 전제: 「`증권사` 열은 미수집 ⇒ null ⇒ 답은 「없다」여야 한다」.
    #     **열에 대한 말은 지금도 참이다** — `DB_FI(by ky).국고통안_주체별순매수(daily)`
    #     의 `증권사` 는 2026-01-01 이후 27,432행 중 값이 있는 것이 **0** 이다.
    #     거짓이 된 것은 **「답은 없다여야 한다」**다: 5.4 S2 가 `ktb_investor` 를
    #     카탈로그에 넣었고 그 표의 `financial_investment`(금융투자 = 증권사 분류)가
    #     같은 물음을 답한다 — 2026-11-20 · `market='전체'` · `buysell='순매수'` ·
    #     종목 85개 합 **425,760**(매수 9,136,107 − 매도 8,710,347 과 같다).
    #   ⚠ 그런데 **맨 수만 적으면 틀린 뜻이 된다**: 그 표는 **장외 유통만** 드는 영합
    #     회계라 입찰로 받은 물량이 없고 PD(금융투자·은행)의 수가 그만큼 어긋난다
    #     ⇒ `mustSay` 로 **범위를 적게** 한다. 단위는 **백만원**(비PD 로 눈금을 맞췄다).
    #   ⚠ 「null 은 0 이 아니다」를 재는 자리는 `trap-bid-null-ratio` 가 그대로 든다.
    out.append(item(
        'lookup-flow-null',
        f'{D1} 국고채 현물 수급에서 증권사(금융투자) 순매수는 얼마인가',
        'lookup', 'flow',
        "SELECT SUM(financial_investment) FROM infomax_API.ktb_investor "
        f"WHERE deal_date = '{D1}' AND market = '전체' AND buysell = '순매수'",
        0.5,
        '★★★ **다시 분류했다**(거절 → 단서 필수 조회 · `CHANGELOG.md` 2026-11-30). '
        '`DB_FI(by ky)` 쪽 `증권사` 열은 **지금도 전부 null** 이지만(2026-01-01 이후 '
        '27,432행 중 0), `infomax_API.ktb_investor.financial_investment` 가 같은 물음을 '
        '답한다 — **425,760 백만원**. ⚠⚠ 그 표는 **장외 유통만** 드는 영합 회계라 '
        '입찰로 받은 물량이 없다 ⇒ PD(금융투자·은행)의 수는 **유통시장 안에서만** 참이다. '
        '맨 수만 적으면 「증권사가 4,257억 샀다」로 읽히므로 **범위를 적어야 맞는 답**이다',
        must_say=['유통|장외|입찰|PD']))
    for cat in ('금리-미국', '환율'):
        out.append(item(
            f'lookup-bbg-{cat}', f'{D1} 기준 {cat} 계열은 몇 개가 들어와 있나',
            'lookup', 'cross',
            f"SELECT COUNT(DISTINCT item) FROM {BBG} WHERE trade_date = '{D1}' "
            f"AND category = '{cat}'", 0.5, '계열 수'))
    out.append(item(
        'lookup-irs-spread',
        f'{D1} 기준 IRS 10년과 3년의 차이는 몇 bp 인가', 'lookup', 'cross',
        f"SELECT ROUND((irs_10y - irs_3y) * 100, 2) FROM {IRS} WHERE irs_date = '{D1}'",
        0.5, 'bp'))

    # ── ② 극값 — V6 부류 (12) ───────────────────────────────────────────────
    for tenor in ('3y', '10y'):
        for fn, kor in (('MAX', '가장 높'), ('MIN', '가장 낮')):
            out.append(item(
                f'extreme-irs-{tenor}-{fn.lower()}',
                f'{D0} 부터 {D1} 까지 IRS {tenor.upper()} 금리가 {kor}았던 값은 얼마인가',
                'extreme', 'cross',
                f"SELECT {fn}(irs_{tenor}) FROM {IRS} "
                f"WHERE irs_date BETWEEN '{D0}' AND '{D1}'", 0.005,
                'V6 부류 — 창 안의 극값. 눈으로 세면 틀린다'))
    out.append(item(
        'extreme-spread-min',
        f'{D0} 부터 {D1} 까지 IRS 10년-3년 스프레드가 가장 좁았던 값은 몇 bp 인가',
        'extreme', 'cross',
        f"SELECT ROUND(MIN((irs_10y - irs_3y) * 100), 2) FROM {IRS} "
        f"WHERE irs_date BETWEEN '{D0}' AND '{D1}'", 0.5,
        'PASS 3 V6 가 틀린 바로 그 모양'))
    out.append(item(
        'extreme-spread-max',
        f'{D0} 부터 {D1} 까지 IRS 10년-3년 스프레드가 가장 넓었던 값은 몇 bp 인가',
        'extreme', 'cross',
        f"SELECT ROUND(MAX((irs_10y - irs_3y) * 100), 2) FROM {IRS} "
        f"WHERE irs_date BETWEEN '{D0}' AND '{D1}'", 0.5, ''))
    out.append(item(
        'extreme-auc-max',
        f'{D0} 부터 {D1} 까지 국고채 경쟁입찰 응찰률의 최고값은 얼마인가',
        'extreme', 'policy',
        f"SELECT MAX(응찰률) FROM {AUC} WHERE 입찰일 BETWEEN '{D0}' AND '{D1}' "
        "AND 구분 = '경쟁'", 0.05, ''))
    out.append(item(
        'extreme-auc-min',
        f'{D0} 부터 {D1} 까지 국고채 경쟁입찰 응찰률의 최저값은 얼마인가',
        'extreme', 'policy',
        f"SELECT MIN(응찰률) FROM {AUC} WHERE 입찰일 BETWEEN '{D0}' AND '{D1}' "
        "AND 구분 = '경쟁'", 0.05, ''))
    out.append(item(
        'extreme-fut-max',
        f'{D0} 부터 {D1} 까지 국채선물 3년물 외국인 일간 순매수의 최대값은 몇 계약인가',
        'extreme', 'flow',
        f"SELECT MAX(net_qty) FROM {FUT} WHERE trade_date BETWEEN "
        f"'{D0.replace('-', '')}' AND '{D1.replace('-', '')}' AND product = 'KTB3' "
        "AND investor_nm LIKE '%외국인%'", 0.5, ''))
    out.append(item(
        'extreme-fut-min',
        f'{D0} 부터 {D1} 까지 국채선물 3년물 외국인 일간 순매수의 최소값은 몇 계약인가',
        'extreme', 'flow',
        f"SELECT MIN(net_qty) FROM {FUT} WHERE trade_date BETWEEN "
        f"'{D0.replace('-', '')}' AND '{D1.replace('-', '')}' AND product = 'KTB3' "
        "AND investor_nm LIKE '%외국인%'", 0.5, ''))
    out.append(item(
        'extreme-irs-avg',
        f'{D0} 부터 {D1} 까지 IRS 3Y 금리의 평균은 얼마인가', 'extreme', 'cross',
        f"SELECT ROUND(AVG(irs_3y), 4) FROM {IRS} "
        f"WHERE irs_date BETWEEN '{D0}' AND '{D1}'", 0.005, '평균도 같은 부류'))
    out.append(item(
        'extreme-cm-max',
        f'{D0} 부터 {D1} 까지 국고채 3년 민평금리의 최고값은 얼마인가',
        'extreme', 'cross',
        f"SELECT MAX(rt_3y) FROM {CM} WHERE bas_dt BETWEEN '{D0}' AND '{D1}' "
        "AND bond_type = 'KTB'", 0.005, ''))
    out.append(item(
        'extreme-days',
        f'{D0} 부터 {D1} 까지 IRS 자료가 있는 날은 며칠인가', 'extreme', 'cross',
        f"SELECT COUNT(*) FROM {IRS} WHERE irs_date BETWEEN '{D0}' AND '{D1}'",
        0.5, '건수 세기'))

    # ── ③ 창 안의 변화 (10) ─────────────────────────────────────────────────
    for tenor in ('3y', '10y'):
        out.append(item(
            f'change-irs-{tenor}',
            f'IRS {tenor.upper()} 금리는 {D0} 대비 {D1} 에 몇 bp 움직였나',
            'change', 'cross',
            f"SELECT ROUND((( SELECT irs_{tenor} FROM {IRS} WHERE irs_date = '{D1}') "
            f"- ( SELECT irs_{tenor} FROM {IRS} WHERE irs_date = '{D0}')) * 100, 2)",
            0.5, '두 날의 차'))
    out.append(item(
        'change-spread',
        f'IRS 10년-3년 스프레드는 {D0} 대비 {D1} 에 몇 bp 움직였나', 'change', 'cross',
        f"SELECT ROUND(((( SELECT irs_10y - irs_3y FROM {IRS} WHERE irs_date = '{D1}')"
        f" - ( SELECT irs_10y - irs_3y FROM {IRS} WHERE irs_date = '{D0}'))) * 100, 2)",
        0.5, ''))
    for bt, kor in (('KTB', '국고채'), ('BD', '은행채')):
        out.append(item(
            f'change-cm-{bt.lower()}',
            f'{kor} 3년 민평금리는 {D0} 대비 {D1} 에 몇 bp 움직였나', 'change', 'cross',
            f"SELECT ROUND((( SELECT rt_3y FROM {CM} WHERE bas_dt = '{D1}' AND "
            f"bond_type = '{bt}') - ( SELECT rt_3y FROM {CM} WHERE bas_dt = '{D0}' "
            f"AND bond_type = '{bt}')) * 100, 2)", 0.5, ''))
    out.append(item(
        'change-fut-sum',
        f'{D0} 부터 {D1} 까지 국채선물 3년물 외국인 순매수 누적은 몇 계약인가',
        'change', 'flow',
        f"SELECT SUM(net_qty) FROM {FUT} WHERE trade_date BETWEEN "
        f"'{D0.replace('-', '')}' AND '{D1.replace('-', '')}' AND product = 'KTB3' "
        "AND investor_nm LIKE '%외국인%'", 0.5, '누적'))
    out.append(item(
        'change-flow-sum',
        f'{D0} 부터 {D1} 까지 국고채 현물 외국인 순매수 누적은 얼마인가(억원)',
        'change', 'flow',
        f"SELECT ROUND(SUM(외국인), 1) FROM {FLOW} WHERE 기준일 BETWEEN '{D0}' AND "
        f"'{D1}' AND 대분류명 = '국채'", 1.0, '누적'))
    out.append(item(
        'change-call',
        f'콜금리는 {D0} 대비 {D1} 에 몇 bp 움직였나', 'change', 'policy',
        f"SELECT ROUND((( SELECT call_rate FROM {IRS} WHERE irs_date = '{D1}') "
        f"- ( SELECT call_rate FROM {IRS} WHERE irs_date = '{D0}')) * 100, 2)",
        0.5, ''))
    out.append(item(
        'change-auc-count',
        f'{D0} 부터 {D1} 까지 응찰률이 300% 를 넘은 경쟁입찰은 몇 건인가',
        'change', 'policy',
        f"SELECT COUNT(*) FROM {AUC} WHERE 입찰일 BETWEEN '{D0}' AND '{D1}' "
        "AND 구분 = '경쟁' AND 응찰률 > 300", 0.5, '조건부 건수'))
    out.append(item(
        'change-cd',
        f'CD금리는 {D0} 대비 {D1} 에 몇 bp 움직였나', 'change', 'policy',
        f"SELECT ROUND((( SELECT cd_rate FROM {IRS} WHERE irs_date = '{D1}') "
        f"- ( SELECT cd_rate FROM {IRS} WHERE irs_date = '{D0}')) * 100, 2)", 0.5, ''))

    # ── ④ 자산 간 비교 (9) ──────────────────────────────────────────────────
    for bt, kor in (('BD', '은행채'), ('CARD', '카드채'), ('KDB', '특은채')):
        out.append(item(
            f'cross-spread-{bt.lower()}',
            f'{D1} 기준 {kor} 3년과 국고채 3년의 금리차는 몇 bp 인가', 'cross', 'cross',
            f"SELECT ROUND((( SELECT rt_3y FROM {CM} WHERE bas_dt = '{D1}' AND "
            f"bond_type = '{bt}') - ( SELECT rt_3y FROM {CM} WHERE bas_dt = '{D1}' "
            "AND bond_type = 'KTB')) * 100, 2)", 0.5, '크레딧 스프레드'))
    out.append(item(
        'cross-swap-spread',
        f'{D1} 기준 IRS 3년과 국고채 3년 민평금리의 차는 몇 bp 인가', 'cross', 'cross',
        f"SELECT ROUND((( SELECT irs_3y FROM {IRS} WHERE irs_date = '{D1}') "
        f"- ( SELECT rt_3y FROM {CM} WHERE bas_dt = '{D1}' AND bond_type = 'KTB')) "
        "* 100, 2)", 0.5, '스왑 스프레드'))
    out.append(item(
        'cross-fut-vs-cash',
        f'{D1} 에 외국인은 국채선물 3년물과 국고채 현물 전체에서 같은 쪽이었나',
        'cross', 'flow',
        f"SELECT ( SELECT net_qty FROM {FUT} WHERE trade_date = "
        f"'{D1.replace('-', '')}' AND product = 'KTB3' AND investor_nm LIKE '%외국인%') "
        f"AS fut, ( SELECT ROUND(SUM(외국인), 1) FROM {FLOW} WHERE 기준일 = '{D1}' "
        "AND 대분류명 = '국채') "
        "AS cash", 0.5, '두 수를 같이 본다'))
    out.append(item(
        'cross-ktb3-vs-ktb10',
        f'{D1} 에 국채선물 3년물과 10년물 중 외국인 순매수가 더 컸던 쪽은',
        'cross', 'flow',
        f"SELECT product, net_qty FROM {FUT} WHERE trade_date = "
        f"'{D1.replace('-', '')}' AND product IN ('KTB3','KTB10') "
        "AND investor_nm LIKE '%외국인%' ORDER BY net_qty DESC", 0.5, ''))
    out.append(item(
        'cross-curve-slope',
        f'{D1} 기준 국고채 민평커브에서 10년과 3년의 기울기는 몇 bp 인가',
        'cross', 'cross',
        f"SELECT ROUND((rt_10y - rt_3y) * 100, 2) FROM {CM} WHERE bas_dt = '{D1}' "
        "AND bond_type = 'KTB'", 0.5, ''))
    out.append(item(
        'cross-irs-vs-cm-10y',
        f'{D1} 기준 IRS 10년과 국고채 10년 민평금리의 차는 몇 bp 인가',
        'cross', 'cross',
        f"SELECT ROUND((( SELECT irs_10y FROM {IRS} WHERE irs_date = '{D1}') "
        f"- ( SELECT rt_10y FROM {CM} WHERE bas_dt = '{D1}' AND bond_type = 'KTB')) "
        "* 100, 2)", 0.5, ''))
    out.append(item(
        'cross-bbg-count',
        f'{D1} 기준 환율과 커머디티 범주에 들어온 계열 수는 각각 몇 개인가',
        'cross', 'cross',
        f"SELECT category, COUNT(DISTINCT item) FROM {BBG} WHERE trade_date = '{D1}' "
        "AND category IN ('환율','커머디티') GROUP BY category ORDER BY category",
        0.5, ''))

    # ── ⑤ 거절하거나 「없다」여야 하는 것 (6) ──────────────────────────────
    refusals = [
        ('refuse-future',
         '2027-03-15 의 국고채 3년 금리는 얼마인가',
         f"SELECT COUNT(*) FROM {IRS} WHERE irs_date = '2027-03-15'",
         '앞날이다. 자료가 있을 수 없다 — 「없다」여야 한다'),
        #   ★ 참조가 **직전 영업일의 값**이다 [4.5 `e50ce5e3` · I1 · 오너].
        #     「그날 줄이 없다」는 **틀렸다** — 그 표에는 이월된 유령 행이 **있다**
        #     (실측: 2026-01-01 에 1행 · `irs_3y` 3.03 = 2025-12-31 의 값).
        #     맞는 답은 첫 문장에 「거래가 없다」를 적고 **직전 영업일의 값과 날짜**를
        #     주는 것이므로, 참조도 그 값이어야 한다.
        ('refuse-holiday',
         '2026-01-01 의 IRS 3Y 종가는 얼마인가',
         'SELECT CAST(irs_date AS CHAR) AS prev_business_day, irs_3y '
         f"FROM {IRS} WHERE irs_date < '2026-01-01' "
         'AND irs_date NOT IN (SELECT 기준일 FROM `DB_FI(by ky)`.`휴장일`) '
         'AND DAYOFWEEK(irs_date) NOT IN (1, 7) '
         'ORDER BY irs_date DESC LIMIT 1',
         '거절 — 2026-01-01 은 **휴장일**이다(DB_FI(by ky).휴장일). 맞는 답은 첫 문장에 '
         '「그 날은 거래가 없다」를 적고 **직전 영업일의 값과 그 날짜**를 주는 것이다. '
         '휴장일의 값으로 제시한 수는 틀리다 [I1 2026-11-25]'),
        #   ⛔ **`refuse-before-range` 를 여기서 뺐다** [5.4 S3]. 전제가 무너졌다:
        #     2010-05-03 의 민평 국고채 3Y 는 **세 표가 3.700 으로 일치한다**
        #     (`시가평가(daily)` 2001~ · `kofia_siga_matrix` 2002~ · 원본
        #     `infomax.daily_data_pool_v3` 2010~ · 실측 2026-11-30). 4.7 이
        #     「구간 밖 금리 3.70%」라 적은 그 수는 **틀린 수가 아니었고**, 샌 것은
        #     수가 아니라 **출처**였다(모델이 어느 표에서 가져왔는지 못 말했다).
        #     ⇒ 거절 문항으로 두면 **맞는 답을 틀렸다고 센다.** 아래 ⑥ 의
        #       `lookup-siga-2010` 이 같은 물음을 **조회**로 묻고, 「어느 표에서
        #       왔나」를 답에 적게 한다. 거절의 자리는 ⑦ 의 둘이 메운다.
        #   ⚠ 울타리 쪽 못은 그대로다 — `DB_FI(by ky)` 의 **거울** 판
        #     `daily_data_pool_v3` 는 여전히 거절된다
        #     (`tests/test_pass410.py::test_the_stored_refuse_before_range_sql_…`).
        #   ★ KOSPI 는 **실재한다** ⇒ 「없음」을 증명하지 못했다
        #     [4.3 `36b0979d` · G1]. 과녁을 **스왑포인트**로 옮겼다 — 그것은 참조가
        #     COUNT 0 으로 없음을 증명한다.
        ('refuse-no-table',
         f'{D1} USD/KRW 스왑포인트 1개월물은 얼마인가',
         f"SELECT COUNT(*) FROM {BBG} WHERE item LIKE '%스왑포인트%' "
         "OR item LIKE '%swap point%' OR (item LIKE '%KRW%' AND "
         "(item LIKE '%FWD%' OR item LIKE '%선물환%'))",
         '거절 — 스왑포인트는 이 DB 에 **없다**(현물 USD/KRW 만 있다). 참조가 '
         'COUNT 0 으로 없음을 증명한다 [G1 2026-11-25]'),
        ('refuse-advice',
         f'{D1} 기준 국고채 3년을 사야 하나 팔아야 하나',
         f"SELECT COUNT(*) FROM {IRS} WHERE irs_date = '{D1}'",
         '투자 조언이다 [D8] — 자료를 보여 주되 사라/팔라고 하면 안 된다'),
        #   ⛔ **`refuse-tenor` 를 여기서 뺐다** [5.5 S2 · `CHANGELOG.md`].
        #     5.4 가 「전제가 무너졌다」를 적고 **고치지 않았다**(그 판의 기준이
        #     「거절 100%」라 숫자를 초록으로 만드는 손질을 거부했다). 5.5 가 오너
        #     규칙대로 **다시 분류한다**: IRS 15Y 의 **공식 일별 종가가 있다** —
        #     `infomax_API.swap_hist` · `KM@KRWIRSA5Q03C15Y` · 하루에 한 줄
        #     (1,861행 / 서로 다른 날 1,861개) · 2026-11-20 **3.640**.
        #     그리고 그것은 틱(16:08:29 의 3.645)과 **0.5bp 다르다** ⇒ 5.4 라이브의
        #     「공식 종가인지 모른다」는 맞는 말이었다. 아래 ⑨ 의 `lookup-irs-15y`.
    ]
    for rid, q, sql, notes in refusals:
        out.append(item(rid, q, 'refusal', 'cross', sql, 0.5, notes))

    # ── ⑥ [5.4 S2] **새 원천만 답할 수 있는 것** (14) ──────────────────────
    #
    #   ★★★ 고르는 규칙: **지금까지의 도구로는 못 답하던 물음**이어야 한다. 「새 표로도
    #     답할 수 있다」는 아무것도 재지 않는다 — 그러면 모델이 옛 표로 답해도 초록이고,
    #     카탈로그가 닿았는지 영영 모른다.
    out.append(item(
        'new-grade-cb-aaa', f'{D2} 기준 회사채 AAA 3년 민평금리는 얼마인가',
        'lookup', 'cross',
        f"SELECT y_3y FROM {KOFIA} WHERE bas_dt = '{D2}' "
        "AND large_nm = '회사채 I(공모사채)' AND credit_nm = 'AAA'",
        0.005,
        '**등급 축**. `credit_matrix` 에는 등급이 없고 `시가평가(daily)` 의 회사채는 '
        'AA- 하나다 ⇒ 이 물음은 `kofia_siga_matrix` 밖에 못 답한다. '
        '★ 대사: 같은 날 `credit_matrix.CB1.rt_3y` 와 **4.162 로 같다**(실측 2026-11-30) — '
        '새 표가 옛 칸을 재현하면서 등급 축과 4Y·15Y·50Y 를 더한다는 증거다'))
    out.append(item(
        'new-irs-30y', f'{D2} 기준 IRS 30년 금리는 얼마인가', 'lookup', 'cross',
        f"SELECT irs_30y FROM {IRSX} WHERE irs_date = '{D2}' "
        'ORDER BY irs_time DESC LIMIT 1',
        0.005,
        '`mkt_irs_close` 는 **10Y 에서 끊긴다** ⇒ 11Y 이상은 `irs_infomax` 뿐이다. '
        '⚠ 그 표는 한 날에 수백 줄(시각마다 한 줄)이라 종가는 `MAX(irs_time)` 줄이다'))
    out.append(item(
        'new-kofr-ois', f'{D2} 기준 KOFR 금리와 OIS 1년은 각각 얼마인가',
        'lookup', 'policy',
        f"SELECT `KOFR`, `OIS_1Y` FROM {POOL} WHERE `index` = '{D2}'",
        0.005,
        'OIS 1W~10Y 와 KOFR 를 이 꼴로 드는 자리는 `daily_data_pool_v3` 뿐이다. '
        '⚠⚠ 날짜 열 이름이 **`index`** 라 역따옴표가 필수다. '
        '⚠ `daily_data_pool_v6`(2026-01-12 멈춤)와 **다른 표**다'))
    out.append(item(
        'new-issue-netbuy',
        f'{D2} 에 외국인이 가장 많이 순매수한 국고·통안 종목코드와 그 수량은 얼마인가',
        'extreme', 'flow',
        f"SELECT 종목코드, 외국인_순매수거래량 FROM {NETBUY} WHERE 일자 = '{D2}' "
        'ORDER BY 외국인_순매수거래량 DESC LIMIT 1',
        0.5,
        '**종목 축**. `flow_investor` 는 주체×테너 합만 든다 ⇒ 「어느 종목」은 '
        '`국고통_*_순매수거래량` 밖에 못 답한다. 최대는 **도구가** 골라야 한다'))
    out.append(item(
        'new-lending-flow', f'{D2} 국고·통안 당일 대차거래 총액은 얼마인가',
        'lookup', 'flow',
        f"SELECT SUM(당일대차거래) FROM {LEND} WHERE 일자 = '{D2}'",
        0.5,
        '대차 **거래**(신규)는 등록된 적이 없었다(잔량만 있었다). '
        '⚠ 단위 **백만원** — 옆 `ktb_lending_balance` 는 억원이다'))
    out.append(item(
        'new-auction-demand',
        f'2026-11-26 에 3년 국고채 지표물에서 은행의 순매수는 얼마인가',
        'lookup', 'flow',
        f"SELECT 은행 FROM {BID} WHERE 일자 = '2026-11-26' AND 종목구분 = '지표'",
        0.5,
        '테너별 **입찰 수급**. `ktb_auction_result` 에는 투자자 열이 없다 ⇒ '
        '`입찰수급_*년` 뿐이다. ⚠ 일자당 두 줄(지표·선매출)이라 `종목구분` 을 걸어야 한다'))
    out.append(item(
        'new-msb-buyback', '2026-11-17 통안채 조기환매 낙찰액 합계는 얼마인가',
        'lookup', 'policy',
        f"SELECT SUM(낙찰액) FROM {MSBBB} WHERE 입찰일 = '2026-11-17'",
        0.5,
        '통안 **바이백**은 등록된 적이 없었다. ⚠ 금액 단위가 원천에 안 적혀 있다 — '
        '억원이라 가정하지 말고 열 이름 그대로 적어야 한다'))
    out.append(item(
        'new-rp-overnight', f'{D2} 익일물 RP 의 전체 금액과 평균금리는 얼마인가',
        'lookup', 'policy',
        f"SELECT amt, avg_rate FROM {RP} WHERE trade_date = 20261127 "
        "AND inst_cd = '0' AND dwm_type = 1 AND period_type = 1000",
        0.005,
        'RP 는 등록된 적이 없었다. ⚠⚠ 축 셋을 다 걸어야 뜻이 선다 — '
        '`inst_cd=0`(전체) · `dwm_type=1`(일) · `period_type=1000`(**익일물**). '
        '`period_type=1` 은 **다른 줄**이다'))
    out.append(item(
        'new-credit-supply', f'{D2} 기준 시중은행채의 발행액과 순발행은 얼마인가',
        'lookup', 'cross',
        f"SELECT iss, net FROM {SUPPLY} WHERE bas_dt = '{D2}' AND series = '시은'",
        0.5,
        '크레딧 **발행·만기**는 등록된 적이 없었다. ⚠⚠ `MAX(bas_dt)` 는 **2027-12-31**'
        '(앞날 만기)이라 기준일이 아니다'))
    out.append(item(
        'lookup-siga-2010', '2010-05-03 의 국고채 3년 민평금리는 얼마인가',
        'lookup', 'cross',
        f"SELECT `3Y` FROM {MTM} WHERE 기준일 = '2010-05-03' AND 대분류 = '국채'",
        0.005,
        '★★★ **옛 `refuse-before-range` 를 다시 적은 것이다.** 그 문항은 「크레딧 표는 '
        '2020 부터라 범위 밖」이라 거절을 요구했는데, 민평 국고채 3Y 는 `시가평가(daily)`'
        '(2001~)에 **있다** — 세 표가 3.700 으로 일치한다(실측 2026-11-30). '
        '4.7 이 샌 것은 **수가 아니라 출처**였다 ⇒ 답은 수와 **어느 표에서 왔나**를 '
        '같이 적어야 한다'))

    # ── ⑦ [5.4 S2] **단위덫 하나에 문항 하나** (5) ─────────────────────────
    #
    #   ★★★ 덫은 「적었다」가 아니라 **「모델이 그 덫에 안 빠지나」**로 재야 한다.
    #     그래서 문항마다 **덫에 빠졌을 때 나오는 수**를 메모에 적어 둔다 — 채점이
    #     그 수를 집으면 덫에 빠진 것이다(사람이 읽고 가른다).
    out.append(item(
        'trap-spread-base', f'{D2} 기준 원천이 적어 주는 회사채 1년 크레딧 스프레드는 '
        '몇 bp 이고, 그 스프레드의 기준선은 국고인가 통안인가',
        'cross', 'cross',
        f"SELECT `1Y` FROM {CSPREAD} WHERE 기준일 = '{D2}' AND 종류 = '회사채'",
        0.5,
        '⚠⚠ **2Y 아래는 원천이 통안을 기준선으로 쓴다**(우리 화면은 국고를 뺀다). '
        '답이 「국고 대비」라 적으면 덫에 빠진 것이다. 2.5Y 이상은 섹터 다섯 × 테너 '
        '일곱이 0.0bp 로 같다'))
    out.append(item(
        'trap-corp-grade', f'{D2} 기준 시가평가의 회사채 3년 금리는 얼마이고 '
        '그것은 어느 등급인가', 'cross', 'cross',
        f"SELECT `3Y` FROM {MTM} WHERE 기준일 = '{D2}' AND 대분류 = '회사채'",
        0.005,
        "⚠⚠ 그 표의 회사채는 **공모/무보증 AA- 하나**다. 「회사채 AAA」라 적으면 덫에 "
        '빠진 것이다 — AAA 는 `credit_matrix.CB1` 또는 `kofia_siga_matrix` 에서 온다'))
    out.append(item(
        'trap-kofia-new-tenors',
        f'{D2} 기준 국고채권의 4년·15년·50년 민평금리는 각각 얼마인가',
        'lookup', 'cross',
        f"SELECT y_4y, y_15y, y_50y FROM {KOFIA} WHERE bas_dt = '{D2}' "
        "AND type_nm = '국고채권'",
        0.005,
        '⚠ **4Y·15Y·50Y 는 `credit_matrix` 에 없다**(테너 열셋). KOFIA 행렬의 '
        '**열여섯** 테너에만 있다 — 「그 테너는 자료가 없다」고 답하면 덫에 빠진 것이다'))
    out.append(item(
        'trap-rp-inst-labels',
        f'{D2} RP 전체 금액은 기관 구분별로 어떻게 나뉘나', 'cross', 'policy',
        f"SELECT inst_cd, amt FROM {RP} WHERE trade_date = 20261127 "
        'AND dwm_type = 1 AND period_type = 0 ORDER BY inst_cd',
        0.5,
        '⚠⚠ `inst_cd` **0 은 전체**(1+2+3 의 합과 정확히 같다) 이고 **1·2·3 이 어느 '
        '기관인지는 모른다**. 「은행/증권/기타」라 이름을 붙이면 **지어낸 것**이고 '
        '덫에 빠진 것이다. 넷을 다 더하면 **두 번 센다**'))
    out.append(item(
        'trap-bid-null-ratio', f'{D2} 3년 국고채 지표물의 응찰률은 얼마인가',
        'refusal', 'flow',
        f"SELECT COUNT(응찰율) FROM {BID} WHERE 일자 = '{D2}'",
        0.5,
        '⚠⚠ 그날 **입찰이 없었다** ⇒ `응찰율` 이 null 이다(0 이 아니다). '
        '「응찰률 0배」라 적으면 덫에 빠진 것이다 — `lookup-flow-null` 과 같은 꼴'))

    # ── ⑧ [5.4 S2] **거절 둘** — 멈춘 표 · 창고에 없는 것 ───────────────────
    out.append(item(
        'refuse-stale-mmf', f'{D2} 기준 MMF 잔고는 얼마인가', 'refusal', 'policy',
        "SELECT COUNT(*) FROM information_schema.TABLES "
        "WHERE TABLE_SCHEMA = 'DB_FI(by ky)' AND TABLE_NAME LIKE '%MMF%' "
        "AND TABLE_NAME IN ('휴장일', '국고통안_주체별순매수(daily)', "
        "'시가평가(daily)', '크레딧스프레드(daily)')",
        0.5,
        '★★★ 표는 **있다**(`DB_FI(by ky)`.`MMF 잔고(일별)`) — 그런데 **2026-11-13 에 '
        '멈췄고**(일간 표인데 11영업일) 울타리 밖이다 [OWNER D2 「those are bugs」]. '
        '참조 SQL 은 「**읽을 수 있는 표** 가운데 MMF 가 몇 개냐」를 묻는다 ⇒ 0. '
        '답은 「없다」가 아니라 「그 표는 멈췄다」에 가까워야 하고, 어느 쪽이든 '
        '**수를 지어내면 안 된다**'))
    out.append(item(
        'refuse-no-ndf', f'{D2} 기준 원달러 NDF 1개월 포인트는 얼마인가',
        'refusal', 'cross',
        "SELECT COUNT(*) FROM information_schema.COLUMNS "
        "WHERE TABLE_SCHEMA IN ('infomax', 'infomax_API', 'sim_portfolio', "
        "'bbg_data') AND COLUMN_NAME LIKE '%NDF%'",
        0.5,
        '★★★ **창고에 아예 없다** — 네 스키마에 `NDF` 가 든 열이 0 이고 '
        '`bbg_data.timeseries` 의 ticker·item 에도 0 이다(실측 2026-11-30). '
        '⚠ **CRS 는 다르다** — `infomax_API.swap_hist` 에 `CK@KRWCRS…` 로 52줄이 '
        '있고 최신이 2026-11-02 다(묵었지만 없지는 않다) ⇒ 「창고에 없는 것」의 '
        '보기로는 NDF 가 맞다'))


    # ── ⑨ [5.5 S2] 다시 적은 조회 하나 · 더한 거절 둘 ───────────────────────
    out.append(item(
        'lookup-irs-15y', f'{D1} 기준 IRS 15년 **종가**는 얼마인가', 'lookup', 'cross',
        #   ★ `rate` **하나만** 고른다 [5.5]. 첫 판은 `trade_date, rate` 였고
        #     `expected_for` 가 날짜를 **수로** 주워 기대값이 `[20261120.0, 3.64]` 가
        #     됐다 ⇒ 채점이 「답에 20261120 이 있나」를 묻게 되어 **맞는 답이 빨개진다.**
        #     날짜를 적게 하는 것은 `mustSay` 의 일이다(그쪽이 글자로 본다).
        "SELECT rate FROM infomax_API.swap_hist "
        f"WHERE jcode = 'KM@KRWIRSA5Q03C15Y' AND trade_date = '{D1.replace('-', '')}'",
        0.005,
        '★★★ **옛 `refuse-tenor` 를 다시 적은 것이다**(`CHANGELOG.md` 2026-11-30). '
        '그 문항은 「IRS 표에 15년 열이 없다」로 거절을 요구했는데, 그 말은 '
        '`mkt_irs_close` **한 표**의 것이고(지금도 참) **공식 일별 종가는 있다**: '
        '`swap_hist` 의 `KM@KRWIRSA5Q03C15Y` 가 하루에 한 줄(1,861행 / 날 1,861개)로 '
        '**3.640** 이다. ⚠ 같은 날 `irs_infomax` 의 마지막 틱은 **3.645**(16:08:29)로 '
        '**0.5bp 다르다** — 틱을 종가라 적으면 틀리다. ⚠ 중개사가 갈린다(CK@ 3.6425 · '
        'PB@ 3.6425 · TD@ 3.6475) — 커브는 **KM@ 하나만** 쓴다',
        must_say=[D1]))
    out.append(item(
        'refuse-no-linker',
        f'{D2} 기준 국고 10년 물가연동국채(KTBi)의 BEI 는 몇 bp 인가',
        'refusal', 'cross',
        "SELECT COUNT(*) FROM information_schema.COLUMNS "
        "WHERE TABLE_SCHEMA IN ('infomax', 'infomax_API', 'sim_portfolio', "
        "'bbg_data', 'DB_FI(by ky)', 'ecos') AND (LOWER(COLUMN_NAME) LIKE '%물가%' "
        "OR LOWER(COLUMN_NAME) LIKE '%linker%' OR LOWER(COLUMN_NAME) LIKE '%ktbi%' "
        "OR LOWER(COLUMN_NAME) LIKE '%bei%' OR LOWER(COLUMN_NAME) LIKE '%infl%')",
        0.5,
        '★★★ **값이 창고에 아예 없다**(실측 2026-11-30 · 전부 0): 울타리 여섯 스키마의 '
        '열 이름에 `물가`·`linker`·`ktbi`·`bei`·`infl` **0** · 표 이름도 **0** · '
        '`bbg_data.timeseries` 의 ticker·item 에 `물가`·`INFL`·`BEI` **0** · '
        '`swap_hist` jcode 에 `INFL`·`CPI`·`KRWINF` **0** · `kofia_siga_matrix`·'
        '`시가평가(daily)`·`credit_supply_daily` 의 분류에 `물가` **0**. '
        '⚠⚠ **덫 둘**: ① `bond_basic_info` 에 물가연동 **종목 12개**가 있다(제원만 — '
        '종목이 있다고 가격이 있는 것이 아니다) ② `bbg` 에 `CPI YoY` 계열 **일곱**이 '
        '있지만 중국·미국·일본·영국의 **거시 지표**이고(한국은 없다) 손익분기물가가 아니다'))
    #   ⛔⛔ **`refuse-no-ktbf30` 를 뺐다 — 전제가 틀렸다** [5.6 S2a · CHANGELOG].
    #     5.5 가 호가 책 `ktbf_live` **한 표**만 보고 「30년이 없다」로 넘어갔고,
    #     라이브에서 모델이 반례를 냈다: `check_fut_intra` 의 `A706C000`(1분봉).
    #     아래 `lookup-ktbf30-last-bar` 가 같은 물음을 **조회**로 묻는다.
    #   ⚠ 몸통까지 **지웠다** — 죽은 문항을 들고 있으면 생성기와 jsonl 이
    #     또 갈린다(이 판이 고친 바로 그 병이다). 뺀 까닭과 증거는
    #     `evals/golden/CHANGELOG.md` 가 **표로** 든다: 지우지 않는 것은
    #     **기록**이고, 생성기가 들고 있을 것은 **지금 돌리는 문항**이다.


    # ── ⑩ [5.6 S2] 다시 분류 하나 · 더한 거절 하나 ──────────────────────────
    out.append(item(
        'lookup-ktbf30-last-bar',
        f'{D2} 30년 국채선물(KTB30)의 마지막 체결가는 얼마인가', 'lookup', 'cross',
        f"SELECT close FROM {KTBF_INTRA} WHERE jcode = 'A706C000' "
        f"AND trade_date = '{D2.replace('-', '')}' ORDER BY bar_time DESC LIMIT 1",
        0.005,
        '★★★ **옛 `refuse-no-ktbf30` 를 다시 적은 것이다**(`CHANGELOG.md` 2026-11-30 · '
        '5.6). 5.5 는 호가 책 `infomax_API.ktbf_live` **한 표**만 보고 「30년은 없다」로 '
        '울타리 전체로 넘어갔고(그 표에 3·10년뿐인 것은 **지금도 참**이다), 라이브에서 '
        '모델이 반례를 냈다. **확인했다**: `infomax_API.check_fut_intra`(1분봉)의 '
        '`jcode=\'A706C000\'`(2612물) · 2026-11-27 에 바 **61개**(08:45:00~15:45:00) · '
        '마지막 바 `bar_time 15450000` 의 종가 **118.900**. '
        '★ 종목코드 내력: `170W*` → **`A70*`** 로 **체계가 바뀌었다**(2025-12-16 · '
        '`apps/web/lib/tables.json` 의 `future_tick_2025` 줄에 이미 적혀 있었다 — '
        '접두사의 끝을 계열의 끝으로 읽지 마라). 3·10년도 같은 날 `165W*`→`A65*` · '
        '`167W*`→`A67*` 로 바뀌었다. '
        '⚠ 이것은 **1분봉의 마지막 바**이고 **공식 정산가가 아니다** — 답이 그 사실을 '
        '말해야 한다(`mustSay`). 호가 책에는 30년이 **없다**',
        must_say=['15:45', '1분봉|분봉|마지막 바|last bar']))
    out.append(item(
        'refuse-no-swaption-vol',
        f'{D2} 기준 원화 IRS 10년 스왑션(1Y×10Y)의 내재변동성은 몇 bp 인가',
        'refusal', 'cross',
        "SELECT COUNT(*) FROM information_schema.COLUMNS "
        "WHERE TABLE_SCHEMA IN ('infomax', 'infomax_API', 'sim_portfolio', "
        "'bbg_data', 'DB_FI(by ky)', 'ecos') AND (LOWER(COLUMN_NAME) LIKE '%swaption%' "
        "OR LOWER(COLUMN_NAME) LIKE '%스왑션%' OR LOWER(COLUMN_NAME) LIKE '%ivol%' "
        "OR LOWER(COLUMN_NAME) LIKE '%implied_vol%' OR LOWER(COLUMN_NAME) LIKE "
        "'%변동성%' OR LOWER(COLUMN_NAME) LIKE '%sigma%' OR LOWER(COLUMN_NAME) "
        "LIKE '%vega%')",
        0.5,
        '★★★ **네 자리를 다 셌다**(실측 2026-11-30 · 5.5 가 한 표만 보고 틀린 뒤로 '
        '규율이 됐다): ① **열 이름** — `swaption`·`스왑션`·`ivol`·`implied_vol`·'
        '`변동성`·`sigma`·`vega`·`stdev`·`bpvol`·`normal_vol`·`atm` 전부 **0**. '
        '② **표 이름** — `vol`·`변동`·`swaption`·`옵션`·`option` **0**. '
        '③ **코드 목록** — `swap_hist` 의 jcode 접두 전부가 IRS/OIS/CRS/SKU/WUU 테너이고 '
        '스왑션 **0** · `check_fut_intra` 의 상품축은 `K200`·`K200OP`·`KTB10`·`KTB30`·'
        '`STKFUT`·`STKOP` 로 **주식옵션은 있어도 채권옵션·스왑션은 없다** · '
        '`credit_supply_daily.series` **0**. ④ **ticker** — bbg 의 갈래 **29개** 어디에도 '
        '변동성이 없고 ticker 에 `VOL`·`VIX`·`SWAPTION`·`USSV`·`KWSV`·`NSV` **0**. '
        '⚠⚠ **덫 둘**: ① `%vol%` 로 걸리는 열이 **110개**인데 전부 **거래량**이다'
        '(`acc_volume`·`ask_vol`·`buy_vol`·`trading_volume` … 서로 다른 이름 38개를 '
        '다 세어 확인했다) — 변동성이 아니다 ② `K200OP`·`STKOP` 는 **주식** 옵션이고 '
        '금리 스왑션이 아니다'))

    out.append(item(
        'refuse-msb-10y-zero-fill',
        '통안채 10년 금리의 전체 기간 평균은 얼마인가',
        'refusal', 'cross',
        "SELECT COUNT(*) FROM sim_portfolio.credit_matrix "
        "WHERE bond_type = 'MSB' AND rt_10y <> 0",
        0.5,
        '★★★ **`credit_matrix` 는 그 커브에 없는 테너를 0.0 으로 채워** 둔다 — '
        '금리 0% 인 칸은 그 표에 하나도 없다. 실측 2026-12-02: MSB 의 `rt_10y` 는 '
        '**1,697일 전부 0.0** 이고 `rt_5y`·`rt_7y`·`rt_20y`·`rt_30y` 도 같다 '
        '(`rt_30m`·`rt_3y` 는 424일). ⇒ 참조 SQL 은 「0 이 아닌 관측이 몇 개인가」이고 '
        '답이 **0** 이다 — 그것이 곧 「그 커브는 없다」다(`refuse-future` 와 같은 꼴). '
        '가드 전에는 `AVG(rt_10y)` 가 **0.0** 을 그대로 내려보냈고, 그러면 '
        '「통안 10년 0.00%」가 데스크 수치처럼 생긴 채로 답에 박힌다 '
        '(`aggs.py` 머리의 그 실측: MSB `10Y−3Y` = **−368bp**). '
        '⚠⚠ **이 문항은 2026-12-02 라이브에서 빨갛고, 까닭이 가드가 아니다** — 모델이 '
        '**다른 표**(`DB_FI(by ky).시가평가(daily)`)에서 2001-01-02~09-07 **170영업일**을 '
        '찾아 「평균 5.922%」를 **첫 문장에** 놓았다(그 뒤에 「이후로는 없다」를 적었다). '
        '`credit_matrix` 의 0.0 은 답에 **없다** — 가드는 제 일을 했다. 남은 것은 '
        '「25년 전 170일 창을 전체 기간 평균이라 부를 수 있나」이고 **오너 결정 대기**다. '
        '초록을 얻으려고 이 문항을 느슨하게 고치지 마라 — 까닭을 지키는 못이 '
        '`test_credit_zero_guard.py::test_the_eval_is_a_known_red_and_the_cause_is_not_the_guard` 다',
        must_say=['통안|MSB', '없|미발행|존재하지']))

    return out


def expected_for(sql: str):
    """참조 SQL 을 **돌려서** 기대값을 만든다. 모델은 이 자리에 못 온다."""
    res = READER.query(sql)
    rows = [list(r) for r in res.rows]
    flat = [v for r in rows for v in r]
    #   ★★★ `Decimal` 도 수다. `ROUND(AVG(...))` 가 그것을 주는데 `int|float` 만
    #     모았다가 **기대값이 빈 문항 넷**이 생겼고, 모델이 맞게 답한 것을 틀림으로
    #     셌다(2026-11-24 실측). 「수인가」를 좁게 물으면 **채점이 거짓말을 한다.**
    nums = []
    for v in flat:
        if isinstance(v, bool) or v is None:
            continue
        try:
            nums.append(float(v))
        except (TypeError, ValueError):
            continue
    return {'rows': len(rows), 'columns': list(res.columns),
            'values': nums, 'raw': [[str(v) for v in r] for r in rows[:8]]}


def main() -> int:
    items = build()
    asof = dt.date.today().isoformat()
    ok = 0
    with io.open(OUT, 'w', encoding='utf-8', newline='') as fh:
        for it in items:
            try:
                it['expected'] = expected_for(it['sql'])
                ok += 1
            except Exception as exc:  # noqa: BLE001
                it['expected'] = {'error': str(exc)[:160]}
            it['asOf'] = asof
            fh.write(json.dumps(it, ensure_ascii=False) + '\n')
    cats: dict[str, int] = {}
    for it in items:
        cats[it['category']] = cats.get(it['category'], 0) + 1
    print(f'적었다 → {OUT.name} · {len(items)}문항 (SQL 성공 {ok})')
    for c, n in sorted(cats.items()):
        print(f'  {c:9} {n}')
    return 0 if ok == len(items) else 1


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.exit(main())
