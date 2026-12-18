# -*- coding: utf-8 -*-
"""전용 도구가 **안 돌려주던 집계**. SQL 이 셈한다. [PASS 4.3 Step 4 · 오너 G4]

## 왜 생겼나 — 올려 탄 열여섯 가운데 열넷이 생 SQL 로 헤맸다

PASS 4.2·4.2b 실측. 참조 SQL 의 집계 함수가 「모델이 필요했던 값」을 그대로 말한다:

| 필요했던 값 | 문항 | 그때 쓴 길 |
|---|---|---|
| 기간의 MIN·MAX | `extreme-spread-min/max` · `extreme-fut-min/max` · `extreme-auc-min` · `extreme-irs-*` · `extreme-cm-max` | `sql_read` + `schema_peek` 로 헤맴 |
| 기간의 SUM | `change-fut-sum` · `change-flow-sum` · `lookup-flow-foreign` · `cross-fut-vs-cash` | 같음 |
| 기간의 AVG·COUNT | `lookup-auc-rate` · `extreme-days` · `change-auc-count` | 같음 |
| 범주별 계열 수 | `lookup-bbg-환율` · `cross-bbg-count` · `refuse-no-table` | **못 셌다**(잘린 200줄을 눈으로 셌다) |

★★★ **설명문을 늘리는 길은 두 번 안 읽혔다** [G4] ⇒ 값을 **인자**로 만든다. 모델이
  `stat='min'` 과 기간을 주면 **SQL 이** 셈해서 한 줄로 돌려준다. 그러면
  「눈으로 센 셈」이 생길 자리가 아예 없다.

## 규율 셋

1. **열 이름은 허용 목록에서만** 온다. 글자를 이어 붙여 SQL 을 짓는 자리이므로
   모르는 이름은 **거절**한다 — 거부 목록이 아니라 양성 목록이다(이 리포의 규율).
2. 결과에 **센 행 수와 기간**을 되비춘다. 「무엇을 세었나」가 수와 같이 와야
   사람이 그 수를 믿을 수 있다.
3. `NULL` 을 0 으로 바꾸지 않는다. `COUNT` 는 non-null 을 세고, 그 사실을 적는다.
"""

from __future__ import annotations

import datetime as dt

from .db import READER

#   ── 양성 목록 ────────────────────────────────────────────────────────────────
STAT_FN = {'min': 'MIN', 'max': 'MAX', 'avg': 'AVG', 'sum': 'SUM',
           'count': 'COUNT'}
#   ★ [K1] `change` 는 SQL 집계 함수가 아니라 **두 날짜를 집는 길**이다 — 따로 둔다.
CHANGE = 'change'

#   `sim_portfolio.mkt_irs_close` 의 테너 열 (SQL 주석의 실측 목록 그대로)
IRS_TENORS = ('6M', '9M', '1Y', '18M', '2Y', '3Y', '4Y', '5Y', '6Y', '7Y',
              '8Y', '9Y', '10Y', 'CALL_RATE', 'CD_RATE')
#   `sim_portfolio.credit_matrix` 의 테너 열
GOVT_TENORS = ('3M', '6M', '9M', '1Y', '18M', '2Y', '30M', '3Y', '5Y', '7Y',
               '10Y', '20Y', '30Y')
#   입찰 표에서 집계를 허용하는 수치 열
AUCTION_COLS = ('응찰률', '낙찰금리', '부분낙찰률', '응찰금액', '낙찰금액',
                '입찰금액', '기관수', '최저낙찰금리', '최고낙찰금리')


class BadArg(ValueError):
    """모르는 이름·통계. **목록과 함께** 거절한다."""


def _stat(stat: str) -> str:
    s = (stat or '').lower()
    if s not in STAT_FN:
        raise BadArg(f"stat '{stat}' 을 모른다. 쓸 수 있는 것: "
                     + ' · '.join(sorted(STAT_FN)))
    return STAT_FN[s]


def _irs_col(tenor: str) -> str:
    t = (tenor or '').upper()
    if t not in IRS_TENORS:
        raise BadArg(f"IRS 테너 '{tenor}' 가 그 표에 없다. 있는 것: "
                     + ' · '.join(IRS_TENORS))
    return t.lower() if t in ('CALL_RATE', 'CD_RATE') else f'irs_{t.lower()}'


def _govt_col(tenor: str) -> str:
    t = (tenor or '').upper()
    if t not in GOVT_TENORS:
        raise BadArg(f"테너 '{tenor}' 가 그 표에 없다. 있는 것: "
                     + ' · '.join(GOVT_TENORS))
    return f'rt_{t.lower()}'


#   ── 0.0 채움 테너 [OWNER P2 · 2026-11-26] ──────────────────────────────────
#
#   ★★★ **0 은 금리가 아니다.** `credit_matrix` 는 그 커브에 없는 테너를 빈 칸이
#     아니라 **0.0 으로 채워** 둔다. 그러면 세 가지가 조용히 틀린다:
#     ① 「통안 10년은 0.0% 다」 — 모델이 받아 적을 수 있는 **거짓 수**
#     ② 「이 커브의 최저는 0.0」 — 최소·평균이 **0 쪽으로 끌린다**
#     ③ 실측 4.9: MSB 의 `10Y-3Y` 스프레드 최대가 **−368bp** 로 나왔다(10Y 가 0.0)
#        — 데스크 수치처럼 생긴 쓰레기다.
#   ⇒ 그런 테너는 **줄에서 빼고**, 뺐다는 것과 까닭을 꼭대기 칸에 적는다.
#
#   ⚠⚠⚠ **손으로 적은 목록으로 가르지 않는다** [P2]. 자료에서 판정한다 —
#     그 커브의 마지막 `FILL_LOOK` 줄에서 그 테너의 **비어 있지 않은 값이 전부
#     0.0** 이면 채움이다. 「오늘 0.0」이 아니라 **구간 내내 0.0** 이다. 손 목록은
#     자료가 바뀌면 낡고, 낡은 목록은 **산 테너를 지운다.**
#   ⚠ `NULL` 은 여기서 다루지 않는다 — 그것은 이미 없는 값이고 코드가 0 으로
#     바꾸지 않는다(이 모듈의 규율 셋 중 셋째).
FILL_LOOK = 250
_FILL_CACHE: dict[tuple[str, str], list[str]] = {}


def fill_tenors(*, tbl: str, dcol: str, colf, tens, code: str,
                bond_type: str | None) -> list[str]:
    """그 커브에서 **전부 0.0 인** 테너들. 한 프로세스에 커브마다 한 번만 센다."""
    key = (tbl, code.upper())
    if key in _FILL_CACHE:
        return _FILL_CACHE[key]
    parts = []
    for x in tens:
        c = colf(x)
        parts.append(f'SUM(CASE WHEN `{c}` IS NOT NULL THEN 1 ELSE 0 END) n_{c}')
        parts.append(f'SUM(CASE WHEN `{c}` <> 0 THEN 1 ELSE 0 END) z_{c}')
    where = f'{dcol} IS NOT NULL'
    params: dict = {}
    if bond_type:
        where += ' AND bond_type = %(bt)s'
        params['bt'] = bond_type
    try:
        r = READER.query(
            f'SELECT {", ".join(parts)} FROM (SELECT * FROM {tbl} '
            f'WHERE {where} ORDER BY {dcol} DESC LIMIT {FILL_LOOK}) z',
            params, cap=2)
    except Exception:  # noqa: BLE001
        #   ⚠ 못 세면 **아무것도 빼지 않는다** — 세다 실패한 것이 「없다」가 되면
        #     산 테너가 사라진다. 조용히 지우는 쪽으로 기울지 않는다.
        return []
    row = r.rows[0] if r.rows else ()
    out = []
    for i, x in enumerate(tens):
        n = int(row[i * 2] or 0) if row else 0
        nz = int(row[i * 2 + 1] or 0) if row else 0
        if n > 0 and nz == 0:
            out.append(x)
    _FILL_CACHE[key] = out
    return out


def fill_note(dropped: list[str]) -> dict:
    """꼭대기 칸에 들어갈 글 — **무엇을 뺐고 왜**."""
    return {'tenors': list(dropped),
            'reason': (f'{" · ".join(dropped)} 는 이 커브에 **없는 테너**다 — 저장된 '
                       f'값이 최근 {FILL_LOOK} 거래일 내내 0.0 이다(채움). 0 은 '
                       '금리가 아니므로 줄·통계·요약에서 **뺐다.** 0.0% 로 적지 마라.')}


def window(asof: str, start: str | None, end: str | None,
           days: int | None) -> tuple[str, str]:
    """기간. **기본 창이 없다** [오너 Step 4] — 셋 중 하나는 반드시 와야 한다.

    ⚠ 앞 판은 `days` 에 기본값 10 을 뒀고, 실측 `change-flow-sum` b2 가 9월까지
      가야 하는데 **기본값으로 불러 10달력일만 받고** 호출 상한을 태웠다. 기본값은
      「조용히 틀린 창」이고, 틀린 창은 **그럴듯하게 틀린 합계**를 만든다.
    """
    #   ★★★ [H2] **한쪽만 오면 거절한다.** 앞 판은 `start` 만 주면 조용히 `days` 로
    #     떨어졌다 — 모델이 준 날짜가 **아무 일도 안 하는** 자리였고, 일반 계약
    #     시험이 그걸 잡았다(PASS 4.4). 틀린 창은 그럴듯하게 틀린 합계를 만든다.
    #   ★ [L1] `start` 만 왔으면 뜻이 분명하다 — 「그 날부터 기준일까지」. 끝을
    #     `asof` 로 **채우고 되비춘다**(앞 판은 거절했다).
    if start and not end:
        end = asof
    if end and not start:
        #   ⚠ **지킨다** — 시작이 없으면 「언제부터」가 정해지지 않는다(모호).
        raise BadArg('`end` 만 주면 「언제부터」가 정해지지 않는다 — `start` 를 '
                     '같이 주거나 `days`(달력일)만 줘라.')
    if start and end:
        return str(start), str(end)
    if days:
        e = dt.date.fromisoformat(asof)
        return (e - dt.timedelta(days=int(days))).isoformat(), e.isoformat()
    raise BadArg('기간이 없다 — `start` 와 `end` 를 주거나 `days` 를 줘라. '
                 '기본 창은 없다(조용히 틀린 창보다 거절이 낫다).')


def _meta(rows: int, lo: str, hi: str, **extra) -> dict:
    """센 것을 **되비춘다.** 수만 주면 사람이 무엇을 센 수인지 모른다."""
    return {'rowsCounted': rows, 'dateRange': f'{lo} ~ {hi}', **extra}


# ── 요약 블록 [PASS 4.6 Step 2d · 오너 J3] ───────────────────────────────────
#
#   ★★★ **왜.** 실측 4.5: `flow_futures` 첫 호출이 165행을 안 잘리고 줬는데 그 안에
#     **최대값이 없었다.** 모델은 눈으로 세는 것이 금지돼 있으니(옳다) 집계를 받으려
#     같은 호출을 되불렀고, 그 되부름이 상한을 태웠다. 필요한 것은 두 번째 호출이
#     아니라 **첫 결과에 딸린 요약**이다.
#   ⇒ 줄 모드 결과마다 **도구가 셈한** 요약을 붙인다: 건수 · 수치 열마다
#     최소·최대(그 날짜와 함께)·평균·합계.
#   ★ 각 줄이 `stat` 칸을 들고 나가므로 [J1] 로 **도구 통계**로 인정된다 — 모델이
#     그 수를 답에 그대로 쓸 수 있고 집계 검사가 헛울리지 않는다.
#   ⚠ **자르기 전 전체**에 대해 셈하고 그 사실을 적는다. 모델에게 가는 줄은 200개로
#     잘리지만 요약은 **받은 전부**를 본다 — 그래야 「보낸 줄만 더하면 틀린다」가
#     해결된다(`for_model` 의 그 경고와 짝이다).
SUMMARY_MAX_COLS = 8


#   한 묶음 안에서 **갈래**로 쪼갤 수 있는 열의 서로 다른 값 수 상한.
#   이보다 많으면 갈래가 아니라 자료의 본문이다(날짜·종목 코드 …).
GROUP_MAX_VALUES = 8


def _group_key(rows: list[dict], date_key: str) -> tuple[str, list] | None:
    """줄들을 **갈래**로 가르는 열. 없으면 `None`.

    ★★★ [PASS 4.8 Step 3 · 오너] 왜 이 칸이 생겼나. 실측 4.7 `change-fut-sum`:
      물음은 「국채선물 **3년물** 외국인 누적」인데 모델이 `products` 를 안 주고
      불러 **KTB3·KTB10·KTB30 165줄**을 받았고, 요약은 `sum=204,333` 을 줬다.
      그 수는 **세 상품을 섞은 값**이고 참값(KTB3 149,237)이 아니다.
      ⇒ 모델은 그걸 **스스로 알아차려 답을 포기했다**(답: 「요약 줄의 순매수 합계
        204,333은 세 상품을 섞은 값이라 3년물 수치가 아니다」) — 올바른 판단이지만,
        **요약이 말해 줬어야 할 것을 모델이 추론했다.** 추론은 다음 판에 틀린다.
    ⇒ 요약이 ① 무엇을 **섞었는지** 적고 ② **갈래마다** 합계를 같이 준다.
      그러면 149,237 이 `stat` 칸을 든 **도구 통계**가 되고 [J1] 로 받아 적힌다.
    """
    for k, v in rows[0].items():
        if k == date_key or isinstance(v, (int, float, bool)):
            continue
        vals = []
        for r in rows:
            x = r.get(k)
            if x not in vals:
                vals.append(x)
                if len(vals) > GROUP_MAX_VALUES:
                    break
        if 2 <= len(vals) <= GROUP_MAX_VALUES:
            return k, vals
    return None


def _one_summary(rows: list[dict], col: str, date_key: str) -> dict | None:
    vals = [(r.get(col), r.get(date_key)) for r in rows
            if isinstance(r.get(col), (int, float))
            and not isinstance(r.get(col), bool)]
    if not vals:
        return None
    lo = min(vals, key=lambda x: x[0])
    hi = max(vals, key=lambda x: x[0])
    nums = [v for v, _ in vals]
    days = sorted(str(d) for _v, d in vals if d is not None)
    return {
        #   ★ [J1] 이 칸이 「도구가 셈했다」의 표지다.
        'stat': 'summary', 'column': col, 'count': len(nums),
        'min': round(lo[0], 6), 'minDate': lo[1],
        'max': round(hi[0], 6), 'maxDate': hi[1],
        'mean': round(sum(nums) / len(nums), 6),
        'sum': round(sum(nums), 6),
        #   ★ [Step 3] **어느 구간**인가 — 「전체 줄」만으로는 기간을 알 수 없다.
        'period': (f'{days[0]}~{days[-1]}' if days else None),
        'over': '자르기 전 전체 줄',
    }


def summarise(rows: list[dict], date_key: str = 'asof',
              units: dict[str, str] | None = None) -> list[dict]:
    """줄들의 **수치 열마다** 요약 한 줄. 자르기 **전** 전체를 본다.

    ⚠ 줄들이 **갈래로 섞여 있으면**(상품 셋, 주체 열하나 …) 전체 합계는 그 갈래를
      섞은 값이다 — 그 사실을 `mixes` 에 적고 **갈래마다** 한 줄을 더 준다.
      적지 않으면 그럴듯하게 틀린 합계가 「도구가 셈한 수」로 받아 적힌다.
    """
    if not rows or not isinstance(rows[0], dict):
        return []
    cols = [k for k, v in rows[0].items()
            if isinstance(v, (int, float)) and not isinstance(v, bool)]
    grp = _group_key(rows, date_key)
    out: list[dict] = []
    for col in cols[:SUMMARY_MAX_COLS]:
        row = _one_summary(rows, col, date_key)
        if row is None:
            continue
        if units and units.get(col):
            row['unit'] = units[col]
        if grp:
            key, vals = grp
            row['mixes'] = (f'{key} {len(vals)}종을 **섞은** 값이다 '
                            f'({" · ".join(str(x) for x in vals)}) — '
                            f'하나만 필요하면 아래 {key} 별 줄을 쓰거나 '
                            f'그 하나로 좁혀 다시 불러라')
        out.append(row)
        if not grp:
            continue
        #   ★ 갈래마다 — 이것이 없으면 모델이 눈으로 더해야 하고 [F1] 이 막는다.
        key, vals = grp
        for val in vals:
            sub = [r for r in rows if r.get(key) == val]
            srow = _one_summary(sub, col, date_key)
            if srow is None:
                continue
            srow[key] = val
            srow['over'] = f'자르기 전 전체 줄 가운데 {key}={val} 인 것만'
            if units and units.get(col):
                srow['unit'] = units[col]
            out.append(srow)
    return out


# ── 비거래일·범위 밖 [PASS 4.5 Step 4 · 오너] ────────────────────────────────
#
#   ★★★ **모델이 알아차리기를 기다리지 않는다.** 실측 4.4 `refuse-holiday`: 물음이
#     2026-01-01(신정)인데 `mkt_irs_close` 에 그 날 행이 **있다**(3.03 — 전 영업일
#     값이 이월된 것) ⇒ 도구는 수를 주고, 모델은 그 수를 답으로 냈다. 「행이 있다」가
#     「거래가 있었다」가 아니라는 것을 **자료 자체로는 알 수 없다.**
#   ⇒ 휴장일 표를 보고 **도구 결과의 꼭대기 칸**에 적는다. 그러면 검사도 그것을 볼 수 있다.
#
#   쓰는 표: `DB_FI(by ky).휴장일` (실측 2026-11-25: 350행 · 2001-01-23~2026-10-09).
#   ⚠ 그 표가 **2026-10-09 까지**다 ⇒ 그 뒤 날짜는 「휴장일 표가 안 닿는다」고
#     같이 적는다. 주말은 날짜에서 바로 센다(표가 필요 없다).
HOLIDAYS_TBL = '`DB_FI(by ky)`.`휴장일`'
#   계열마다 **믿는 구간**이 다르다 — 그 구간은 표에서 읽는다(여기 적지 않는다).
SERIES_RANGE_SQL = {
    'sim_portfolio.mkt_irs_close':
        'SELECT CAST(MIN(irs_date) AS CHAR), CAST(MAX(irs_date) AS CHAR) '
        'FROM sim_portfolio.mkt_irs_close',
    'sim_portfolio.credit_matrix':
        'SELECT CAST(MIN(bas_dt) AS CHAR), CAST(MAX(bas_dt) AS CHAR) '
        'FROM sim_portfolio.credit_matrix',
}


def _holiday_rows() -> tuple[set[str], str | None]:
    r = READER.query(
        f'SELECT CAST(기준일 AS CHAR) d, CAST(MAX(기준일) OVER () AS CHAR) hi '
        f'FROM {HOLIDAYS_TBL}', cap=5000)
    days = {str(x[0])[:10] for x in r.rows}
    through = str(r.rows[0][1])[:10] if r.rows else None
    return days, through


#   ── 휴장 깃발의 **범위** [5.6 S3 · 2026-11-30] ─────────────────────────────
#
#   ★★★ **휴장일 표는 «한국» 달력이다.** 그래서 깃발은 **한국에서 거래된 값**에만
#     「그 날은 거래가 없다」를 말할 수 있다. 실측 2026-11-30 — 2026-01-01(신정)에
#     줄이 서는 표가 울타리 안에 **여섯**이고 그 성질이 셋으로 갈린다:
#
#       한국 거래값(깃발을 **달아야** 한다)
#         · `sim_portfolio.mkt_irs_close`      1행 (irs_3y 3.03 = 전 영업일 이월)
#         · `infomax_API.swap_hist`          138행 (CK@·PB@·ISKRQ3R · **실제 수** ·
#                                                   `prev_close` 가 **0.000000**)
#         · `infomax.daily_data_pool_v3`       1행 (국고_3Y 2.951 · IRS_3Y 3.03)
#
#       한국 거래값이 **아니다**(깃발을 달면 **거짓 경보**다)
#         · `bbg_data.timeseries`             71행 — **전부 바깥 계열**이다(환율 18 ·
#           금리-미국 10 · 일본·영국·독일·이탈리아·호주·프랑스 · 주가지수 · BEI-미국).
#           `category LIKE '%한국%'` 이 **0** 이다 ⇒ 한국이 쉰 날 바깥 장은 열렸고
#           그 수는 **참된 관측**이다.
#         · `infomax_API.credit_supply_daily`  12행 — **예정된 발행·만기**다(그 날
#           공사 net 42.62). 거래된 가격이 아니다.
#         · `ecos.series`                      2행 — 통계(`523Y001`·`722Y001` 기준금리).
#
#   ⇒ 깃발의 **기본은 「달기」**다(모르는 표는 한국 거래값으로 본다 — 조용한 쪽이
#     아니라 **시끄러운 쪽**으로 틀린다). 위의 셋만 **이름으로** 면제하고 까닭을 적는다.
#   ⚠ 면제한 표에도 **휴장이라는 사실은 말한다** — 다만 「거래가 없다」가 아니라
#     「한국은 쉬었고 이 계열은 한국 거래값이 아니다」로 적는다. 그 둘을 섞으면
#     트레이더가 바깥 수를 「이월된 값」으로 버린다.
NOT_KOREAN_TRADED = {
    'bbg_data.timeseries':
        '바깥 계열 창고다 — 2026-01-01 의 71행이 **전부 해외**이고 한국 갈래가 0 이다. '
        '한국이 쉰 날의 해외 관측은 **참된 값**이다',
    'infomax_API.credit_supply_daily':
        '예정된 발행·만기다(거래된 가격이 아니다) — 휴장일에도 만기는 돌아온다',
    'ecos.series':
        '통계 계열이다(기준금리·시장금리 공표값) — 거래된 가격이 아니다',
}


#   ★★★ **철자를 한 자리에서 고른다** [5.6 S3].
#     SQL 에서 읽어 온 이름은 **소문자**다(`db._bare` 가 그렇게 만든다 — 울타리가
#     대소문자를 안 가려야 하니 맞다). 그런데 레지스트리는 `infomax_API` 로 적는다
#     ⇒ 글자로 맞추면 `sql_read` 로 들어온 표는 **어느 사전에도 안 걸리고**
#     깃발이 조용히 안 붙는다(실측 2026-11-30: `infomax_api.swap_hist`).
#   ⇒ 들어온 이름을 **레지스트리의 철자로 되돌린다.** 못 찾으면 받은 대로 쓴다.
def canon_table(table: str) -> str:
    t = table.strip().strip('`').replace('`', '')
    if t in _date_cols():
        return t
    low = t.lower()
    for k in _date_cols():
        if k.lower() == low:
            return k
    return t


def korean_traded(table: str) -> bool:
    """그 표가 **한국에서 거래된 값**인가. 모르면 **그렇다**(시끄러운 쪽으로 틀린다)."""
    return canon_table(table) not in NOT_KOREAN_TRADED


def day_status(table: str, asof: str) -> dict:
    """그 날이 **거래일인가**, 그리고 물은 날이 계열의 구간 안인가.

    돌려주는 것(없으면 `None`): `nonTradingDay` · `outOfRange` · `seriesRange`.
    """
    out: dict = {'nonTradingDay': None, 'outOfRange': None, 'seriesRange': None}
    try:
        d = dt.date.fromisoformat(asof)
    except Exception:  # noqa: BLE001
        return out
    hol, through = _holiday_rows()
    #   ★ 한국 거래값이 아닌 표는 **다른 말**을 한다(위 ★★★). 깃발은 달지만 뜻이 다르다.
    kt = korean_traded(table)
    why_not = NOT_KOREAN_TRADED.get(canon_table(table))
    if d.weekday() >= 5:
        out['nonTradingDay'] = {
            'date': asof, 'reason': 'weekend',
            'what': ('토·일요일이라 거래가 없다' if kt else
                     f'토·일요일이라 한국 장은 쉬었다 — 그러나 이 계열은 '
                     f'한국 거래값이 아니다({why_not})'),
            'koreanTraded': kt, 'source': '날짜'}
    elif asof in hol:
        out['nonTradingDay'] = {
            'date': asof, 'reason': 'holiday',
            'what': ('휴장일이라 거래가 없다' if kt else
                     f'한국 휴장일이다 — 그러나 이 계열은 한국 거래값이 '
                     f'아니다({why_not})'),
            'koreanTraded': kt, 'source': HOLIDAYS_TBL.replace('`', '')}
    elif through and asof > through:
        #   ⚠ 모른다고 말한다 — 「거래일이다」로 넘기지 않는다.
        out['holidayTableEndsAt'] = through
    sql = SERIES_RANGE_SQL.get(table)
    if sql:
        r = READER.query(sql, cap=2)
        if r.rows:
            lo, hi = str(r.rows[0][0])[:10], str(r.rows[0][1])[:10]
            out['seriesRange'] = f'{lo} ~ {hi}'
            if asof < lo or asof > hi:
                out['outOfRange'] = {
                    'asked': asof, 'seriesFirst': lo, 'seriesLast': hi,
                    'what': f'{table} 은 {lo}~{hi} 만 들고 있다 — 물은 날은 그 밖이다',
                    'source': table}
    return out


def shift_business_days(table: str, asof: str, days: int) -> str | None:
    """`asof` 에서 **영업일로** 세어 옮긴 날. [R2]

    ★ 「그 전날」은 **달력 하루 전**이 아니다 — 금요일의 전날은 목요일이고 월요일의
      전날은 **금요일**이다. 휴장일 규칙이 그대로 걸린다(`previous_business_day`
      가 쓰는 그 표를 쓴다).
    ⚠ 0 이면 그 날 그대로. 음수는 **뒤로**, 양수는 **앞으로** 센다.
    ⚠ 표의 구간을 벗어나면 `None` — 지어내지 않는다.
    """
    if days == 0:
        return asof
    cur = asof
    step = -1 if days < 0 else 1
    for _ in range(abs(int(days))):
        nxt = (previous_business_day(table, cur) if step < 0
               else next_business_day(table, cur))
        if nxt is None:
            return None
        cur = nxt
    return cur


def next_business_day(table: str, asof: str) -> str | None:
    """`asof` **뒤**의 첫 영업일. 표가 안 닿으면 `None`."""
    hol, _through = _holiday_rows()
    try:
        d = dt.date.fromisoformat(asof)
    except Exception:  # noqa: BLE001
        return None
    for _ in range(14):
        d += dt.timedelta(days=1)
        if d.weekday() >= 5 or d.isoformat() in hol:
            continue
        return d.isoformat()
    return None


#   ── 날짜열은 **레지스트리 한 자리**에서 온다 [5.6 S3] ──────────────────────
#
#   ★★★ 앞 판의 이 자는 **표 둘을 손으로** 들고 있었다(`mkt_irs_close`·`credit_matrix`)
#     ⇒ 휴장 깃발이 그 둘에만 뜻이 있었고, 나머지 날짜 표는 **직전 영업일을 못 냈다.**
#     실측 2026-11-30: 휴장일(2026-01-01)에 줄이 서는 표가 **여섯**이고 그 가운데
#     셋이 한국 거래값이다(`mkt_irs_close`·`swap_hist`·`daily_data_pool_v3`) —
#     `swap_hist` 는 **138행**이 실제 수를 들고 `prev_close` 가 **0.000000** 이다.
#   ⇒ 날짜열을 `apps/web/lib/sources.json` 에서 읽는다(`probe.dateCol`·`dateKind`).
#     같은 수를 두 자리에 적지 않는다 — 그 파일이 `freshness` 도 먹인다.
#   ⚠ `import` 고리가 없다: `sources` 는 `config` 만 들여온다(`aggs`·`tools` 를 모른다).
def _date_cols() -> dict[str, tuple[str, str]]:
    """`{스키마.표: (날짜열, 꼴)}` — 레지스트리 + 손으로 아는 몇.

    ⚠ 손으로 아는 쪽은 **레지스트리에 아직 없는 표**뿐이고, 줄마다 까닭이 있다.
    """
    from . import sources as _REG         # noqa: PLC0415 — 고리를 피해 늦게 들인다
    out: dict[str, tuple[str, str]] = {}
    for loc, meta in _REG.sql_fresh().items():
        out[loc] = (meta[0], meta[1])
    #   레지스트리에 없는 표 — `freshness` 가 손으로 들고 있는 것과 같은 자리다.
    out.setdefault('DB_FI(by ky).휴장일', ('기준일', 'date'))
    return out


def date_col_of(table: str) -> tuple[str, str] | None:
    return _date_cols().get(canon_table(table))


def previous_business_day(table: str, asof: str) -> str | None:
    """그 계열에서 **물은 날보다 앞선** 가장 최근 **거래일**. 휴장일·주말은 뺀다.

    ★ 날짜열을 레지스트리에서 찾으므로 **등록된 모든 표**에 돈다(앞 판은 둘뿐이었다).
    ⚠ `CHAR(8)` 표(`swap_hist`·`check_fut_investor_daily`)는 비교값도 `YYYYMMDD` 로
      바꿔 준다 — 안 바꾸면 `'2026-01-01' < '20260101'` 이 글자로 참이 되어
      **엉뚱한 줄**이 돌아온다.
    """
    meta = date_col_of(table)
    if not meta:
        return None
    col, kind = meta
    probe = asof.replace('-', '') if kind == 'char8' else asof
    hol, _ = _holiday_rows()
    #   ★ 레지스트리 철자로 묻는다 — 받은 소문자를 그대로 쓰면 대소문자를 가리는
    #     서버에서 「표가 없다」로 떨어진다(지금 서버는 안 가리지만, 가드가 서버
    #     설정에 기대면 설정이 바뀌는 날 조용히 깨진다).
    tbl = '`' + '`.`'.join(canon_table(table).split('.', 1)) + '`'
    try:
        r = READER.query(
            f'SELECT DISTINCT CAST(`{col}` AS CHAR) d FROM {tbl} '
            f'WHERE `{col}` < %(a)s ORDER BY d DESC LIMIT 20',
            {'a': probe}, cap=24)
    except Exception:  # noqa: BLE001 — 못 읽으면 「모른다」다(지어내지 않는다)
        return None
    for x in r.rows:
        raw = str(x[0])
        d = (f'{raw[:4]}-{raw[4:6]}-{raw[6:8]}' if kind == 'char8' else raw[:10])
        try:
            wd = dt.date.fromisoformat(d).weekday()
        except ValueError:
            continue
        if wd < 5 and d not in hol:
            return d
    return None


# ── 커브 — 기간의 통계, 테너 하나 또는 **두 테너의 차(bp)** ──────────────────
#   ★★★ [N1 · 오너] **데스크가 보는 스프레드 짝은 하나다 — 10Y-3Y.**
#
#   왜 이 줄이 생겼나. `extreme-spread-max`·`-min` 이 **일곱 라운드 동안 번갈아**
#   샜다(c1 max · d1 min · e1 min · g1 둘 · h1 max · h2 max). 모양은 늘 같았다:
#   모델이 스프레드를 물었는데 `spread` 를 빠뜨리고 `stat='max'` 를 불러 **테너별**
#   최대를 받고, 그 결과에 스프레드 수가 없으니 **같은 호출을 되불렀다.**
#   4.8 이 결과에 「`spread` 를 넣어 다시 불러라」를 적어 줬고 min 은 돌아왔지만
#   max 는 두 라운드 다 안 돌아왔다 — 글로 가리키는 것으로는 안 닫혔다.
#   ⇒ **가리키지 말고 준다.** 테너를 안 줬으면 그 짝의 통계도 **한 줄로** 같이 낸다.
#
#   ⚠⚠⚠ **스프레드의 최대는 두 테너 최대의 차가 아니다.** 실측 2026-09-01~11-20:
#     일별 스프레드의 최대는 **24.5bp(2026-09-02)** 인데
#     max(10Y) − max(3Y) 는 **18.75bp** 다(최소는 4.25 대 7.0). 두 테너의 최대가
#     **다른 날**에 나기 때문이다. 그래서 이 줄은 반드시 **일별 스프레드 계열**에서
#     나와야 하고, 그 수가 **어느 날**의 것인지 같이 적는다.
DESK_PAIR = ('10Y', '3Y')


def _pair_row(*, code: str, colf, tbl: str, dcol: str, irs: bool, stat: str,
              where: str, params: dict, tenors: tuple) -> tuple[dict | None, str]:
    """`10Y-3Y` 일별 스프레드의 그 통계 한 줄. 못 내면 `(None, 까닭)`."""
    hi, lo = DESK_PAIR
    missing = [x for x in DESK_PAIR if x not in tenors]
    if missing:
        #   ★ [N1] **두 테너가 다 있어야** 낸다 — 없으면 줄을 안 내고 **말한다**.
        return None, (f'{code.upper()} 커브에 {" · ".join(missing)} 테너가 없어 '
                      f'{hi}-{lo} 스프레드 줄을 못 냈다.')
    expr = f'ROUND((`{colf(hi)}` - `{colf(lo)}`) * 100, 4)'
    s = (stat or '').lower()
    if s in ('max', 'min'):
        #   ★ 값과 **그 날**을 한 질의로 — 「어느 날의 수인가」가 수와 같이 와야 한다.
        r = READER.query(
            f'SELECT CAST({dcol} AS CHAR) d, {expr} v FROM {tbl} '
            f'WHERE {where} AND {expr} IS NOT NULL '
            f'ORDER BY v {"DESC" if s == "max" else "ASC"} LIMIT 1', params, cap=2)
        if not r.rows:
            return None, (f'{hi}-{lo} 스프레드를 셀 줄이 그 구간에 없다.')
        day, val = str(r.rows[0][0])[:10], r.rows[0][1]
        if val is None:
            return None, (f'{code.upper()} 의 {hi} 또는 {lo} 가 그 구간에서 전부 '
                          f'비어 있어 {hi}-{lo} 스프레드를 못 셌다.')
        return ({'curveCode': code.upper(), 'tenor': f'{hi}-{lo}',
                 'stat': s, 'value': float(val), 'unit': 'bp',
                 #   ★ 그 통계가 **적용되는 날**
                 'asofDate': day,
                 'over': f'일별 {hi}-{lo} 스프레드 계열',
                 'note': (f'테너별 {s} 둘을 빼서 얻은 수가 **아니다** — 두 테너의 '
                          f'{s} 는 다른 날에 날 수 있다.')}, '')
    if s == 'avg':
        r = READER.query(f'SELECT ROUND(AVG({expr}), 4) v FROM {tbl} '
                         f'WHERE {where}', params, cap=2)
        val = r.rows[0][0] if r.rows else None
        if val is None:
            return None, f'{hi}-{lo} 스프레드의 평균을 셀 줄이 없다.'
        return ({'curveCode': code.upper(), 'tenor': f'{hi}-{lo}',
                 'stat': s, 'value': float(val), 'unit': 'bp',
                 #   평균은 **한 날의 수가 아니다** — 날짜 자리를 비워 두고 구간을 적는다
                 'asofDate': None, 'over': f'일별 {hi}-{lo} 스프레드 계열의 구간 평균',
                 'note': '테너별 평균 둘의 차와 같을 수 있지만 같다고 보지 마라.'}, '')
    #   `count` 는 스프레드에 뜻이 없다(줄 수는 테너와 같다) — 안 낸다.
    return None, f"stat='{s}' 는 {hi}-{lo} 스프레드 줄을 안 낸다(줄 수는 테너와 같다)."


def curve_stat(*, code: str, asof: str, stat: str, tenors: list[str] | None,
               spread: list[str] | None, start: str | None,
               end: str | None, days: int | None) -> tuple[list[dict], dict]:
    """`stat` 을 **SQL 이** 셈한다. `spread=[t1,t2]` 면 `(t1-t2)*100` 의 통계(bp).

    ★ 스프레드를 **SQL 안에서** 빼는 까닭: 두 테너의 통계를 따로 받아 빼면
      「최저 스프레드」가 아니라 「최저끼리의 차」가 된다 — 다른 수다
      (실측 `extreme-spread-min`: 전자 **−2.0bp**, 후자는 틀린다).
    """
    fn = _stat(stat)
    lo, hi = window(asof, start, end, days)
    irs = code.upper() == 'IRS'
    colf = _irs_col if irs else _govt_col
    tbl = ('sim_portfolio.mkt_irs_close' if irs else 'sim_portfolio.credit_matrix')
    dcol = 'irs_date' if irs else 'bas_dt'
    #   ★ [P2] 이 커브의 채움 테너 — 손 목록이 아니라 **자료에서** 센다.
    dropped = fill_tenors(tbl=tbl, dcol=dcol, colf=colf,
                          tens=(IRS_TENORS if irs else GOVT_TENORS), code=code,
                          bond_type=(None if irs else code.upper()))
    where = f'{dcol} BETWEEN %(lo)s AND %(hi)s'
    params: dict = {'lo': lo, 'hi': hi}
    if not irs:
        where += ' AND bond_type = %(bt)s'
        params['bt'] = code.upper()

    assumed = None
    if spread:
        if len(spread) != 2:
            raise BadArg('spread 는 테너 **둘**이다 — 예 ["10Y","3Y"].')
        a, b = colf(spread[0]), colf(spread[1])
        expr = f'ROUND({fn}((`{a}` - `{b}`) * 100), 2)'
        sel = [(f'{spread[0].upper()}-{spread[1].upper()}', expr)]
        unit = 'bp'
    else:
        #   ★★★ [L1 · PASS 4.8] 테너를 안 주면 **전 테너**다(종전과 같다). 그런데
        #     물음이 **스프레드**의 통계였다면 이 결과에는 그 수가 없다 — 실측
        #     `extreme-spread-min/max`: 모델이 `spread` 없이 `stat='min'` 을 불러
        #     테너별 최저를 받고, **같은 호출을 두 번 더** 되불러 포기했다.
        #     결과가 「여기엔 그 수가 없고, 받는 길은 이것이다」를 **말해 줘야** 한다.
        want = [t for t in (tenors or ([] if irs else []))] or list(
            IRS_TENORS if irs else GOVT_TENORS)
        #   ★ [P2] 채움 테너는 **통계에서 뺀다** — 넣으면 최저·평균이 0 쪽으로 끌린다.
        #   ⚠ 적는 것은 **이 호출에서 진짜 빠진 것**만이다(아래 `dropped` 재할당).
        gone = [t.upper() for t in want if t.upper() in dropped]
        want = [t for t in want if t.upper() not in dropped]
        dropped = gone
        if not want:
            #   ⛔ 물은 테너가 **전부 채움**이면 셀 것이 없다. 빈 `SELECT` 를 짓지
            #     말고 **까닭을 말하고 거절한다**(그 자리에서 SQL 문법 오류가 났다).
            raise BadArg(fill_note(gone)['reason'])
        sel = [(t.upper(), f'{fn}(`{colf(t)}`)') for t in want]
        unit = '%' if fn != 'COUNT' else '행'
        assumed = None
        if not tenors:
            assumed = {'tenors': '전 테너(지정이 없어 모두)',
                       'note': ('이 줄들은 **테너별** 통계다. 스프레드(두 테너의 차)의 '
                                '통계가 필요하면 `spread=["10Y","3Y"]` 를 넣어 다시 '
                                '불러라 — 그 수는 이 결과에 없다.')}

    picked = ', '.join(f'{e} AS c{i}' for i, (_, e) in enumerate(sel))
    sql = (f'SELECT COUNT(*) AS n, {picked} FROM {tbl} WHERE {where}')
    res = READER.query(sql, params, cap=2)
    row = res.rows[0] if res.rows else ()
    n = int(row[0] or 0) if row else 0
    data = []
    for i, (name, _) in enumerate(sel):
        v = row[i + 1] if row and len(row) > i + 1 else None
        data.append({'curveCode': code.upper(), 'tenor': name,
                     'stat': stat.lower(), 'value': float(v) if v is not None else None,
                     'unit': unit})
    m = _meta(n, lo, hi, table=tbl, statOf=('spread' if spread else 'level'))
    if dropped:
        m['tenorsOmitted'] = fill_note(dropped)
    if assumed:
        #   ★★★ [N1] 테너를 안 줬으면 **데스크 짝의 통계도 같이** 낸다.
        #   ★ [P2] 채움을 뺀 **산 테너**만 짝 후보다 — MSB 10Y 가 0.0 이라
        #     4.9 에서 `10Y-3Y` 최대가 −368bp 로 나왔다(그 줄이 사라진다).
        live = tuple(x for x in (IRS_TENORS if irs else GOVT_TENORS)
                     if x not in dropped)
        row, why = _pair_row(code=code, colf=colf, tbl=tbl, dcol=dcol, irs=irs,
                             stat=stat, where=where, params=params,
                             tenors=live)
        if row is not None:
            data.append(row)
            assumed['pair'] = (f'{DESK_PAIR[0]}-{DESK_PAIR[1]} 스프레드의 같은 '
                               f'통계를 **일별 스프레드 계열에서** 한 줄로 같이 '
                               f'냈다(테너별 통계 둘의 차가 아니다).')
        else:
            m['pairAbsent'] = why
        m['assumed'] = assumed
    return data, m


def curve_change(*, code: str, asof: str, tenors: list[str] | None,
                 spread: list[str] | None, start: str,
                 end: str) -> tuple[list[dict], dict]:
    """**두 날짜의 값과 그 사이의 변화(bp).** 셈은 SQL 이 한다. [K1 · 오너]

    ★★★ 왜 이 길이 생겼나. `change-spread` 의 참조는 **−20.25bp** 이고 그 값은
      「두 날짜의 스프레드를 각각 구해 **다시 뺀다**」 = **네 피연산자**다. [F1] 은
      **둘**까지만 허용하므로, 모델이 그 수를 직접 뽑으면 수 검사가 **반드시** 이의를
      건다 — 4.6 의 재생 관문이 그 하나를 붙잡고 측정을 막았다.
      ⇒ [K1] **F1 을 넓히지 않는다.** 그 셈을 **도구가** 한다. 모델은 받아 적는다.
    ⚠ 돌려주는 세 줄 다 `stat` 칸을 들어 [J1] 로 **도구 통계**로 인정된다.
    ⚠ 물은 날짜에 줄이 없으면 **그 날 이전의 가장 최근 날**을 쓰고 `asofDate` 에
      **실제로 쓴 날**을 적는다 — 조용히 다른 날을 주지 않는다.
    """
    irs = code.upper() == 'IRS'
    colf = _irs_col if irs else _govt_col
    tbl = 'sim_portfolio.mkt_irs_close' if irs else 'sim_portfolio.credit_matrix'
    dcol = 'irs_date' if irs else 'bas_dt'
    #   ★ [P2] 채움 테너는 변화에서도 뺀다 — 0.0 → 0.0 은 「0bp 움직였다」가 아니다.
    dropped = fill_tenors(tbl=tbl, dcol=dcol, colf=colf,
                          tens=(IRS_TENORS if irs else GOVT_TENORS), code=code,
                          bond_type=(None if irs else code.upper()))
    assumed = None
    if spread:
        if len(spread) != 2:
            #   ⚠ **지킨다** — 테너 둘이 아니면 무엇을 빼라는지 알 수 없다(모호).
            raise BadArg('spread 는 테너 **둘**이다 — 예 ["10Y","3Y"].')
        a, b = colf(spread[0]), colf(spread[1])
        picks = [(f'{spread[0].upper()}-{spread[1].upper()}',
                  f'ROUND((`{a}` - `{b}`) * 100, 4)', 'bp')]
    else:
        #   ★★★ [L1 · 오너] **못 고칠 거절은 도구의 결함이다.** 앞 판은 테너를 안
        #     주면 거절했고, 모델은 그 말을 읽고도 **같은 호출을 여섯·일곱 번**
        #     되불러 상한을 태웠다(실측 4.7: change 여섯 문항이 전부 그 모양).
        #     뜻은 분명하다 — 「이 커브의 변화」이고, `stat='max'` 는 이미 테너를
        #     안 주면 **전 테너**를 준다. 같은 길로 맞춘다.
        #   ⚠ 기본값은 **되비춘다**(`assumed`) — 조용히 고르지 않는다.
        want = [x for x in (tenors or [])]
        #   ⚠ 이름을 준 호출에서도 채움은 뺀다. 적는 것은 **진짜 빠진 것**만이다.
        gone = [x.upper() for x in want if x.upper() in dropped]
        want = [x for x in want if x.upper() not in dropped]
        if gone and not want:
            raise BadArg(fill_note(gone)['reason'])
        if not want:
            want = [x for x in (IRS_TENORS if irs else GOVT_TENORS)
                    if x not in dropped]
            #   ★ 기본값을 골랐으니 **되비춘다** — 이 들여쓰기가 중요하다.
            #     앞 판에서 이 줄이 `else` 로 밀려 들어가 **이름을 준 호출에도**
            #     `assumed` 가 붙었고, 그러면 짝 줄이 같이 붙어 3줄이 6줄이 됐다
            #     (시험 넷이 그것을 잡았다).
            assumed = {'tenors': '전 테너(지정이 없어 모두)',
                       'note': ('이 줄들은 **테너별** 변화다. 스프레드(두 테너의 '
                                '차)의 변화가 필요하면 `spread=["10Y","3Y"]` 를 '
                                '넣어 다시 불러라.')}
        picks = [(x.upper(), f'`{colf(x)}`', '%') for x in want]

    def one(day: str, expr: str) -> tuple[str | None, float | None]:
        where = f'{dcol} <= %(d)s'
        params: dict = {'d': day}
        if not irs:
            where += ' AND bond_type = %(bt)s'
            params['bt'] = code.upper()
        r = READER.query(
            f'SELECT CAST({dcol} AS CHAR) d, {expr} v FROM {tbl} '
            f'WHERE {where} ORDER BY {dcol} DESC LIMIT 1', params, cap=2)
        if not r.rows:
            return None, None
        return str(r.rows[0][0])[:10], (float(r.rows[0][1])
                                        if r.rows[0][1] is not None else None)

    data: list[dict] = []
    d0 = d1 = None
    for nm, ex, un in picks:
        a0, x0 = one(start, ex)
        a1, x1 = one(end, ex)
        d0, d1 = a0 or d0, a1 or d1
        if x0 is None or x1 is None:
            continue
        #   ★ 변화도 **SQL 이 준 두 값으로 코드가** 셈한다 — 모델이 아니다.
        chg = round(x1 - x0, 4) if un == 'bp' else round((x1 - x0) * 100, 4)
        data += [
            {'stat': 'change', 'curveCode': code.upper(), 'tenor': nm,
             'what': 'start', 'asofDate': a0, 'value': round(x0, 4), 'unit': un},
            {'stat': 'change', 'curveCode': code.upper(), 'tenor': nm,
             'what': 'end', 'asofDate': a1, 'value': round(x1, 4), 'unit': un},
            {'stat': 'change', 'curveCode': code.upper(), 'tenor': nm,
             'what': 'change', 'from': a0, 'to': a1, 'value': chg, 'unit': 'bp'},
        ]
    if not data:
        raise BadArg(f'{start} 또는 {end} 이전에 {tbl} 에 그 값이 없다.')
    meta = _meta(2, d0 or start, d1 or end, table=tbl,
                 statOf=('spread' if spread else 'level'),
                 note='두 날짜의 값과 그 변화를 **도구가** 셈했다 — 받아 적어라')
    if assumed:
        #   ★★★ [N1] 같은 까닭으로 **변화**에도 그 짝을 낸다 — 두 날짜의 스프레드와
        #     그 차를 **도구가** 셈한다(모델이 네 수를 빼면 [F1] 이 막는다).
        hi_t, lo_t = DESK_PAIR
        tens = tuple(x for x in (IRS_TENORS if irs else GOVT_TENORS)
                     if x not in dropped)
        if hi_t in tens and lo_t in tens:
            px = f'ROUND((`{colf(hi_t)}` - `{colf(lo_t)}`) * 100, 4)'
            b0, x0 = one(start, px)
            b1, x1 = one(end, px)
            if x0 is not None and x1 is not None:
                nm = f'{hi_t}-{lo_t}'
                data += [
                    {'stat': 'change', 'curveCode': code.upper(), 'tenor': nm,
                     'what': 'start', 'asofDate': b0, 'value': round(x0, 4),
                     'unit': 'bp'},
                    {'stat': 'change', 'curveCode': code.upper(), 'tenor': nm,
                     'what': 'end', 'asofDate': b1, 'value': round(x1, 4),
                     'unit': 'bp'},
                    {'stat': 'change', 'curveCode': code.upper(), 'tenor': nm,
                     'what': 'change', 'from': b0, 'to': b1,
                     'value': round(x1 - x0, 4), 'unit': 'bp'},
                ]
                assumed['pair'] = (f'{nm} 스프레드의 두 날짜 값과 그 변화도 같이 '
                                   '냈다 — 도구가 셈했다.')
        else:
            meta['pairAbsent'] = (f'{hi_t} 또는 {lo_t} 테너가 이 커브에 없어 '
                                  f'{hi_t}-{lo_t} 줄을 못 냈다.')
        #   ★ [L1] 기본값을 **되비춘다.**
        meta['assumed'] = assumed
        meta['note'] += f' ⚠ 가정: {assumed}'
    #   ★ 이름을 준 호출이면 **그 호출에서 빠진 것**만 적는다.
    _om = gone if (tenors and not spread) else (dropped if not spread else [])
    if _om:
        meta['tenorsOmitted'] = fill_note(_om)
    if (d0 and d0 != start) or (d1 and d1 != end):
        meta['note'] += (f' ⚠ 물은 날({start}·{end})에 줄이 없어 그 이전의 '
                         f'{d0}·{d1} 을 썼다.')
    return data, meta


# ── 입찰 — 기간의 통계, `구분` 과 문턱으로 좁혀서 ────────────────────────────
def auction_stat(*, asof: str, stat: str, column: str, kind: str | None,
                 min_ratio: float | None, start: str | None, end: str | None,
                 days: int | None) -> tuple[list[dict], dict]:
    fn = _stat(stat)
    if column not in AUCTION_COLS:
        raise BadArg(f"열 '{column}' 로는 집계하지 않는다. 쓸 수 있는 것: "
                     + ' · '.join(AUCTION_COLS))
    lo, hi = window(asof, start, end, days)
    where = ['입찰일 BETWEEN %(lo)s AND %(hi)s']
    params: dict = {'lo': lo, 'hi': hi}
    if kind:
        #   ★ 「경쟁입찰」이라는 값은 **없다** — `구분 = '경쟁'` 이다. `LIKE '%경쟁%'` 는
        #     비경쟁까지 집는다(도구 설명문의 그 경고를 **인자가 지킨다**).
        where.append('구분 = %(kind)s')
        params['kind'] = kind
    if min_ratio is not None:
        where.append('응찰률 > %(mr)s')
        params['mr'] = float(min_ratio)
    if fn != 'COUNT':
        where.append(f'`{column}` IS NOT NULL')
    sql = (f'SELECT COUNT(*) AS n, {fn}(`{column}`) AS v '
           f'FROM infomax_API.ktb_auction_result WHERE ' + ' AND '.join(where))
    res = READER.query(sql, params, cap=2)
    row = res.rows[0] if res.rows else (0, None)
    v = row[1]
    return ([{'stat': stat.lower(), 'column': column, 'kind': kind,
              'value': float(v) if v is not None else None}],
            _meta(int(row[0] or 0), lo, hi,
                  table='infomax_API.ktb_auction_result',
                  note=('COUNT 는 non-null 을 센다' if fn == 'COUNT'
                        else 'NULL 행은 빼고 셈했다')))


# ── 현물 수급 — 기간 합계, **테너를 넘어** ───────────────────────────────────
FLOW_TBL = '`DB_FI(by ky)`.`국고통안_주체별순매수(daily)`'
INVESTOR_COLS = ('증권사', '외국인', '은행', '보험+기금', '자산운용(공모)',
                 '자산운용(사모)', '종금/상호', '정부', '기타법인', '개인', '선물',
                 '총거래')
#   ★ `대분류명` 의 실측 값 둘. 「국고채」를 물으면 **`국채`** 다 — 통안증권이 아니다.
FLOW_GROUPS = ('국채', '통안증권')


def flow_totals(*, asof: str, investors: list[str] | None, group: str | None,
                start: str | None, end: str | None,
                days: int | None) -> tuple[list[dict], dict]:
    """주체별 **기간 합계**(억원). 소분류(테너)를 넘어 합친다.

    ⚠ `group` 이 없으면 **대분류별로 쪼개서** 돌려준다 — 하나로 합쳐 주면 모델이
      「국고채」를 물었는데 통안증권이 섞인 수를 받는다(실측 `change-flow-sum`:
      국채 60,980 · 통안증권 −10,415 · 합 50,565 — **셋이 다 다른 수**다).
    """
    cols = [c for c in (investors or INVESTOR_COLS) if c in INVESTOR_COLS]
    if not cols:
        raise BadArg('모르는 주체다. 쓸 수 있는 것: ' + ' · '.join(INVESTOR_COLS))
    if group and group not in FLOW_GROUPS:
        raise BadArg(f"대분류 '{group}' 을 모른다. 있는 것: "
                     + ' · '.join(FLOW_GROUPS) + " (「국고채」는 '국채' 다)")
    lo, hi = window(asof, start, end, days)
    where = ['기준일 BETWEEN %(lo)s AND %(hi)s']
    params: dict = {'lo': lo, 'hi': hi}
    if group:
        where.append('대분류명 = %(g)s')
        params['g'] = group
    picked = ', '.join(f'ROUND(SUM(`{c}`), 1) AS s{i}' for i, c in enumerate(cols))
    sql = (f'SELECT 대분류명, COUNT(*) AS n, {picked} FROM {FLOW_TBL} '
           f'WHERE ' + ' AND '.join(where) + ' GROUP BY 대분류명 ORDER BY 대분류명')
    res = READER.query(sql, params, cap=8)
    data, total = [], 0
    for row in res.rows:
        total += int(row[1] or 0)
        d = {'대분류명': row[0], 'rows': int(row[1] or 0), 'unit': '억원'}
        for i, c in enumerate(cols):
            v = row[i + 2]
            d[c] = float(v) if v is not None else None
        data.append(d)
    return data, _meta(total, lo, hi, table='DB_FI(by ky).국고통안_주체별순매수(daily)',
                       note='소분류(테너)를 넘어 합친 값이다. 대분류명별로 쪼개 준다.')


# ── 선물 수급 — 기간 통계, 상품×투자자 ──────────────────────────────────────
FUT_COLS = ('net_qty', 'buy_qty', 'sell_qty', 'net_amt')
FUT_EXCLUDE = ('기관계', '종합계', '기타합계', '미분류')


def futures_totals(*, asof: str, stat: str, column: str,
                   products: list[str] | None, investor_like: str | None,
                   start: str | None, end: str | None,
                   days: int | None) -> tuple[list[dict], dict]:
    """상품×투자자의 **기간 통계**(계약). 합계 줄은 SQL 이 뺀다."""
    fn = _stat(stat)
    if column not in FUT_COLS:
        raise BadArg(f"열 '{column}' 로는 집계하지 않는다. 쓸 수 있는 것: "
                     + ' · '.join(FUT_COLS))
    lo, hi = window(asof, start, end, days)
    #   ⚠ `trade_date` 는 CHAR(8) 이다 — 창을 **글자로** 짓는다.
    lo8, hi8 = lo.replace('-', ''), hi.replace('-', '')
    where = ['trade_date BETWEEN %(lo)s AND %(hi)s',
             'investor_nm NOT IN %(ex)s']
    params: dict = {'lo': lo8, 'hi': hi8, 'ex': FUT_EXCLUDE}
    if products:
        where.append('product IN %(p)s')
        params['p'] = tuple(p.upper() for p in products)
    if investor_like:
        where.append('investor_nm LIKE %(inv)s')
        params['inv'] = f'%{investor_like}%'
    sql = (f'SELECT product, investor_nm, COUNT(*) AS n, {fn}(`{column}`) AS v '
           f'FROM infomax_API.check_fut_investor_daily WHERE '
           + ' AND '.join(where)
           + ' GROUP BY product, investor_nm ORDER BY product, investor_nm')
    res = READER.query(sql, params, cap=200)
    data, total = [], 0
    for row in res.rows:
        total += int(row[2] or 0)
        data.append({'product': row[0], 'investor_nm': row[1],
                     'rows': int(row[2] or 0), 'stat': stat.lower(),
                     'column': column,
                     'value': float(row[3]) if row[3] is not None else None,
                     'unit': '계약' if column.endswith('_qty') else '원'})
    return data, _meta(total, lo, hi,
                       table='infomax_API.check_fut_investor_daily',
                       note='합계 줄(기관계·종합계·기타합계·미분류)은 뺐다.')


# ── bbg 창고 — **범주별 계열 수**와 품목 찾기 ────────────────────────────────
def bbg_categories(*, asof: str,
                   categories: list[str] | None) -> tuple[list[dict], dict]:
    """범주별 `COUNT(DISTINCT item)` — **SQL 이 센다.**

    ★★★ 이 자리가 없어서 두 문항이 같은 뿌리로 넘어갔다: 1,932행 가운데 **200줄**만
      모델에게 가고, 모델이 그 200줄의 범주 목록을 **전부로 읽었다.**
    ⚠ 날짜는 `<= asof` 의 **가장 최근 날 하나**로 고른다 — 휴장일에 물으면 빈손이
      되는 것을 막고, 어느 날을 셌는지 되비춘다.
    """
    day = READER.scalar(
        'SELECT CAST(MAX(trade_date) AS CHAR) FROM bbg_data.timeseries '
        'WHERE trade_date <= %(asof)s', {'asof': asof})
    if not day:
        raise BadArg(f'{asof} 이전에 bbg_data.timeseries 행이 없다.')
    day = str(day)[:10]
    where = ['trade_date = %(d)s']
    params: dict = {'d': day}
    if categories:
        where.append('category IN %(c)s')
        params['c'] = tuple(categories)
    res = READER.query(
        'SELECT category, COUNT(DISTINCT item) AS n, COUNT(*) AS rows_ '
        'FROM bbg_data.timeseries WHERE ' + ' AND '.join(where)
        + ' GROUP BY category ORDER BY n DESC, category', params, cap=100)
    data = [{'category': r[0], 'seriesCount': int(r[1] or 0),
             'rows': int(r[2] or 0)} for r in res.rows]
    absent = []
    for c in (categories or []):
        if c not in {d['category'] for d in data}:
            absent.append(c)
    return data, _meta(sum(d['rows'] for d in data), day, day,
                       table='bbg_data.timeseries', countedOn=day,
                       emptyCategories=absent)


def bbg_items(*, asof: str, item_like: str) -> tuple[list[dict], dict]:
    """품목 이름으로 찾는다 — **「그 자료가 없다」를 증명하는 자.**

    ★ `refuse-*` 갈래가 바로 이것을 필요로 한다. 0행이 오면 그것이 증거다.
    """
    res = READER.query(
        'SELECT category, item, COUNT(*) AS n, '
        'CAST(MAX(trade_date) AS CHAR) AS last_date '
        'FROM bbg_data.timeseries WHERE item LIKE %(q)s AND trade_date <= %(asof)s '
        'GROUP BY category, item ORDER BY n DESC',
        {'q': f'%{item_like}%', 'asof': asof}, cap=200)
    data = [{'category': r[0], 'item': r[1], 'rows': int(r[2] or 0),
             'lastDate': str(r[3])[:10] if r[3] else None} for r in res.rows]
    return data, _meta(sum(d['rows'] for d in data), '-', asof,
                       table='bbg_data.timeseries', itemLike=item_like,
                       note=('0행 = 그 이름이 든 계열이 이 창고에 **없다**'
                             if not data else ''))
