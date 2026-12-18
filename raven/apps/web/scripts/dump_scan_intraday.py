"""탐색 › 분봉 — 국채선물 **1분봉** → `public/data/scan_intraday.json`.

    python scripts/dump_scan_intraday.py            # 찍어만 본다
    python scripts/dump_scan_intraday.py --write    # public/data/scan_intraday.json 을 쓴다

[OWNER 2026-11-09] OHLC 박자는 「**일봉 + 1분봉까지**」다. 일봉은 `dump_scan_ta.py::ohlc`
가 이미 세웠고(화면 `scan/bars`) 이 덤프가 그 둘째 박자다.
⛔ 10초봉(`check_fut_bar10s` 3.0M행)과 국고 현물 틱(`tick_info`)은 **안 세운다** —
  「데스크 화면에서 읽을 자리가 없다」. 되살리려면 오너 결정이다.

── 자료 실측 2026-11-09 (내가 쟀다 · 이 수를 손으로 화면에 적지 않는다) ─────────
`infomax.intraday_ktb_m_price`   1,445,612행 · 2012-01-02 ~ 2026-11-06 · 3,645영업일
`infomax.intraday_lktb_m_price`  1,445,164행 · 2012-01-02 ~ 2026-11-06 · 3,643영업일

★★★ **형제 표가 있다.** 앞선 글(`dump_scan_ta.py` 머리 · `ia.ts`)은 전부 분봉을
  `intraday_ktb_m_price` **하나**로 적어 뒀는데 `intraday_lktb_m_price`(10년)가 **있다.**
  일봉과 같은 쌍(`daily_ktb_price` ↔ `daily_lktb_price`)이다 ⇒ 화면도 두 종목이다.

★★★ **두 표의 스키마가 다르다 — 같은 수집기가 아니다.**
      ktb3 : `일자` DATE     · `일자시간` TIME     · `시간` TIME(전 구간 0)
      ktb10: `일자` DATETIME · `일자시간` DATETIME · `시간` DOUBLE
  ⇒ SQL 에서 `DATE()`·`TIME()` 로 **같은 모양으로 눌러** 집는다. 열을 그대로 받으면
    한쪽은 `timedelta`, 한쪽은 `Timestamp` 가 되어 pandas 에서 조용히 갈린다(실측: 같은
    코드가 ktb3 에서 돌고 ktb10 에서 `ValueError` 로 터졌다).
  ⚠ `시간` 열은 **안 집는다.** ktb3 는 전 구간 0 이라 못 쓰고, ktb10 의 double 은 **엑셀식
    날짜 분수**다(0.65625 × 24 = 15:45). 한 식으로 못 읽으므로 `일자시간` 만 쓴다.
  ★ **이 비대칭은 내가 처음 본 것이 아니다** — `dump_brief_intraday.py` 머리(2026-11-04)가
    같은 것을 재서 적어 뒀고 같은 답(`DATE()`·`TIME()` 으로 누르기)에 닿았다. 베끼지 않고
    **대사했다**: 420분 격자 · 08:46~15:45 · 「거래량 0 은 결측이 아니다」까지 전부 일치한다.
    ⇒ 그쪽은 **브리핑 전시물**(장마감 판 첫 그림 · 가격을 bp 로 옮긴다)이고 이쪽은
      **캔들 화면**이다. 두 덤프가 같은 표를 읽는 것은 사실이고, 수를 섞지 않는다.
  ⚠ `체결거래대금` 도 안 집는다 — 쓰는 자리가 없다. 쓰려면 `COLUMNS` 를 같이 고쳐야 한다.

── ① 장중 어디까지 오나 — **야간은 없다** ──────────────────────────────────────
시(hour) 분포 실측(ktb3): 8시 3,514행(250일) · 9~14시 각 ~218,760 · 15시 134,146 ·
16시 570행(15일). **18~05시 행이 0 이다** ⇒ 이 표는 **정규장만**이다.
  ⚠ 일봉 쪽 글에 「야간 포함」을 말하는 자리가 있는데(`ia.ts` 홈 카드) 그것은 **다른
    원천**(`today_snapshot`)의 말이고 이 표의 사실이 아니다. 섞어 적으면 화면이 거짓말한다.
세션 시대 셋(첫 분 ~ 끝 분 · 분 수):
  09:01~15:15  375분 · 1,121일 · 2012-01-03 ~ 2016-07-29
  09:01~15:45  405분 · 2,243일 · 2016-08-01 ~ 2025-10-24
  08:46~15:45  420분 ·   244일 · 2025-10-27 ~ 2026-11-06   ← 지금
  (그 밖 자잘한 날 ~30일. 16:45 에 끝난 날이 10일 있다.)
⇒ **세션 길이가 역사상 세 번 바뀌었다.** 창을 「분 수」로 자르면 세션 경계가 어긋난다 ⇒
  **세션(날짜) 단위로** 자른다.

── ② 빈 분이 있나 — **행으로 온다. 0 이지 결측이 아니다** ───────────────────────
· 거래 없는 분도 **행이 온다**: 가격 네 칸이 앞 분 종가로 채워지고 `체결거래량 = 0` 이다.
  실측 ktb3 326,130행(22.6%) · ktb10 129,166행(8.9%)이 거래량 0 이다.
· **NULL 은 0 행이다**(시·고·저·종·거래량·미결제 전부).
· **세션 범위 안에서 «빠진» 분은 0 이다**(최근 60세션 실측 · 두 표 모두).
⇒ 「0」과 「못 잼」이 이 표에서는 안 섞인다 — 0 은 **거래가 없었다**는 사실이다.
  그래서 거래량 막대는 0 을 **그린다**(빈칸으로 두면 「못 쟀다」로 읽힌다).

── ③ 몇 개 월물인가 — **월물 열이 없다. 그리고 계단도 없다** ────────────────────
표에 종목·월물 열이 **없다** ⇒ 근월물 한 줄이다. ⚠ 이 리포에 **선물 월물 계단이 가짜
신호 둘을 지어낸** 선례가 있다(`fia-gate`) ⇒ 재 봤다. 만기(3·6·9·12월 셋째 화요일)
**다음** 거래일로 넘어가는 자리 57번과 그 밖 3,587번의 |전일종가→다음날시가| 갭:
      ktb3   교체 중위 0.02 · 최대 0.21   |  그 밖 중위 0.03 · 최대 0.74
      ktb10  교체 중위 0.12 · 최대 0.86   |  그 밖 중위 0.13 · 최대 2.10
⇒ **교체일의 갭이 보통 날보다 «작다».** 계단이 없다 — 이 계열에서 월물 교체는 가격에
  안 보인다(미결제는 보인다: 교체일 중위 −1.3% · 그 밖 −0.04%).
  ★ 그래도 **이 덤프는 5세션만 싣는다** — 창 안에 교체가 들어도 위 수가 그 크기를 말한다.

── ④ 매일 오나 — 온다 ──────────────────────────────────────────────────────────
두 표의 최신일이 **2026-11-06**(금)이고 일봉표 둘의 최신일과 **같다**. 영업일마다 한 번.

── ⑤ 일봉과 대사하면 — **고·저는 같고 거래량은 다르다** ─────────────────────────
최근 12세션에서 분봉의 `max(고가)`·`min(저가)` 가 일봉표의 `고가`·`저가` 와 **0.0 차**다.
그런데 **거래량은 다르다**: 분봉 합이 일봉보다 **적다**(실측 −400 ~ −13,245계약 · 12일 중
11일). 분봉에 안 들어간 체결(장종료 단일가 밖 · 협의대량 등)이 일봉에만 있다.
⇒ ★★★ **「같은 지표를 분봉으로 재면 다른 수가 나온다」가 바로 이 자리다.** 고치지 않고
  **센다** — `volumeGap` 이고 화면이 그 수를 적는다. 분봉을 일봉으로 접어 쓰지 않는다
  (`dump_scan_ta.py` 머리의 ⛔ 와 같은 말).

── ⑥ 중복 — **둘을 가른다** ────────────────────────────────────────────────────
같은 (일자, 분)이 두 번 적힌 쌍: ktb3 **425** · ktb10 **816**.
· 내용이 **같은** 쌍(ktb3 420 · ktb10 810) — 수집기가 같은 행을 두 번 넣었다 ⇒ 하나로 줄인다.
· 내용이 **갈리는** 쌍(ktb3 5 · ktb10 6) — 전수 열어 봤고 **전부 15:44** 이고 모양이 하나다:
    한쪽 거래량 0 (앞 분 가격을 끌고 온 행) · 다른 쪽 거래량 8~9천(ktb10 2.5~4천)
  = **장종료 단일가**가 늦게 들어와 같은 분에 두 번 적힌 것이다 ⇒ **거래량 큰 쪽을 남긴다.**
  ⛔ 그 모양이 아니면(다른 분 · 양쪽 다 거래량 > 0) **멈춘다** — 이 덤프가 고를 수 없다.
  ★ 일봉 쪽(`dedupe_by_date`)은 충돌이면 **무조건 멈춘다**. 여기서 규칙이 다른 까닭은
    **실측으로 모양을 봤기** 때문이다(「전부 15:44 · 한쪽만 0」). 모양을 모르고 고르면
    그게 바로 끼워 맞추기다.

── 창 — 14년을 화면에 넘기지 않는다 ────────────────────────────────────────────
1.4M행이다. **마지막 `SESSIONS` 세션만** 싣고, 그 창의 수(`window`·`sessions`)를
화면이 **읽는다**(손으로 적지 않는다) — 일봉이 250거래일로 그렇게 한다.
그림은 세션 다섯을 **이어 붙여** 하나로 그린다: LWC 의 장중 시간축은 자료가 없는 구간을
**접으므로**(야간·주말) 세션 경계에 빈 땅이 안 생긴다.

★ `times` 는 **KST 벽시계를 UTC 로 읽은 epoch 초**다. LWC 는 `UTCTimestamp` 를 UTC 로
  찍으므로, 그렇게 넘겨야 축에 **09:01** 이 09:01 로 선다. 자료를 틀리게 적는 것이
  아니라 라이브러리의 축 규약에 맞추는 환산이고, 그 사실을 `tz` 에 글자로 적는다.
"""
from __future__ import annotations

import datetime as dt
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent            # apps/web/scripts
ROOT = HERE.parents[4]                            # …/Project
COLLECT = ROOT / "03_data" / "collect"
if str(COLLECT) not in sys.path:
    sys.path.insert(0, str(COLLECT))

import pandas as pd                                                      # noqa: E402

import dbro                                                              # noqa: E402
from dump_macro_common import num, stamp, write                          # noqa: E402

NAME = "scan_intraday"

#   화면에 싣는 세션 수. **분 수로 자르지 않는다** — 세션 길이가 역사상 세 번 바뀌었다(머리 ①).
SESSIONS = 5

#   캔들 자료의 순서를 **글자로** 말한다. 부품(`components/charts/Candles.tsx`)이 이 글자를
#   단언하므로 한쪽만 고치면 멈춘다 — 일봉과 **같은 글자**를 쓴다(부품이 하나다).
OHLC_ORDER = "시 · 고 · 저 · 종"

#   ★★★ **이 덤프가 집는 열은 여기 적힌 일곱뿐이다.** 자료가 들어올 문이 `load_window` 의
#     SELECT 하나이고 `guard_columns` 가 프레임을 이 집합과 **글자까지** 맞춘다.
#     가드를 지표마다가 아니라 **문 한 곳**에 건 까닭은 `dump_scan_ta.py` 와 같다:
#     범위가 좁은 가드는 고친 자리만 지킨다.
COLUMNS = ("C", "H", "L", "O", "OI", "V", "t")

#   장중 시각의 울타리. 실측(머리 ①)에서 행이 **8~16시에만** 있다 — 18~05시가 0 이다.
#   야간(CME 연계)이 들어오면 그건 새 사실이므로 **멈춘다**: 창이 조용히 두 배가 되고
#   「정규장 세션 다섯」이라 적은 화면이 거짓이 된다.
HOUR_MIN, HOUR_MAX = 8, 16

#   충돌 중복이 «정당하게» 나는 자리. 실측에서 **전부 15:44** 이고 모양이 하나다(머리 ⑥).
CLOSING_AUCTION_MIN = "15:44:00"

TZ_NOTE = "KST 벽시계를 UTC 로 읽은 epoch 초 (LWC 의 UTCTimestamp 축 규약)"

INSTRUMENTS = [
    {"id": "ktb3", "label": "3년 국채선물",
     "m": "infomax.intraday_ktb_m_price", "d": "infomax.daily_ktb_price"},
    {"id": "ktb10", "label": "10년 국채선물",
     "m": "infomax.intraday_lktb_m_price", "d": "infomax.daily_lktb_price"},
]


class GuardFailed(RuntimeError):
    """분봉이 제 사실을 어겼다. 수를 고치지 않고 **멈춘다**.

    ★ 이 클래스가 **있어야** 가드가 제 말을 한다. `dump_scan_ta.py` 에서 철거 정규식이
      같은 클래스를 지워 엿새 동안 「울리면 `NameError` 로 터지는」 상태였고, 한 번도
      안 울려서 아무도 몰랐다 ⇒ `tools/prove_scan_intraday_guards.py` 가 **울려 본다.**"""


# ── 전 구간을 SQL 로 재고, 창만 끌어온다 ─────────────────────────────────────────

def scan_table(table: str) -> dict:
    """표 **전체**의 사실을 SQL 한 번으로 센다.

    ★ 1.4M행을 pandas 로 끌어오지 않는다 — 창만 끌어오고(아래 `load_window`) 전 구간의
      모순은 **DB 가 센다**. 창만 보면 「옛날 어딘가에 뒤집힌 행이 있다」를 영영 못 본다."""
    r = dbro.query(
        "SELECT COUNT(*) AS rows_, COUNT(DISTINCT DATE(`일자`)) AS days, "
        "MIN(DATE(`일자`)) AS dmin, MAX(DATE(`일자`)) AS dmax, "
        "SUM(`고가` < `저가`) AS inverted, "
        "SUM(`현재가` < `저가` OR `현재가` > `고가` "
        "    OR `시가` < `저가` OR `시가` > `고가`) AS outside, "
        "SUM(`시가` IS NULL OR `고가` IS NULL OR `저가` IS NULL OR `현재가` IS NULL "
        "    OR `체결거래량` IS NULL OR `미결제약정` IS NULL OR `일자시간` IS NULL) AS nulls, "
        "SUM(`체결거래량` = 0) AS zeroVol, "
        "SUM(HOUR(`일자시간`) < " + str(HOUR_MIN)
        + " OR HOUR(`일자시간`) > " + str(HOUR_MAX) + ") AS night "
        "FROM " + table).iloc[0]
    dup = dbro.query(
        "SELECT COUNT(*) AS pairs, SUM(distinct_rows > 1) AS conflicts FROM ("
        "SELECT COUNT(*) AS c, COUNT(DISTINCT `시가`,`고가`,`저가`,`현재가`,"
        "`체결거래량`,`미결제약정`) AS distinct_rows "
        "FROM " + table + " GROUP BY DATE(`일자`), TIME(`일자시간`) HAVING c > 1) x").iloc[0]
    return {
        "rows": int(r["rows_"]), "days": int(r["days"]),
        "min": str(r["dmin"])[:10], "max": str(r["dmax"])[:10],
        "inverted": int(r["inverted"] or 0), "outside": int(r["outside"] or 0),
        "nulls": int(r["nulls"] or 0), "zeroVol": int(r["zeroVol"] or 0),
        "night": int(r["night"] or 0),
        "dupPairs": int(dup["pairs"] or 0), "dupConflicts": int(dup["conflicts"] or 0),
    }


def recent_sessions(table: str, n: int) -> list[str]:
    s = dbro.query(
        "SELECT DISTINCT DATE(`일자`) AS d FROM " + table
        + " ORDER BY d DESC LIMIT " + str(int(n)))
    return sorted(str(x)[:10] for x in s["d"])


def load_window(table: str, days: list[str]) -> pd.DataFrame:
    """창 안의 분봉. **열은 이름으로** 집고 두 표의 스키마 차이를 `DATE()`·`TIME()` 로 누른다.

    ⚠ 표의 열 순서가 시가·**저가·고가**(고저가 뒤집힌 순서)다 — 자리로 집으면 고가와
      저가가 조용히 바뀌고 캔들의 심지가 거꾸로 선다. `guard_ohlc` ①이 그것도 센다."""
    quoted = ", ".join("'" + d + "'" for d in days)
    df = dbro.query(
        "SELECT DATE(`일자`) AS d, TIME(`일자시간`) AS t, "
        "`시가` AS O, `고가` AS H, `저가` AS L, `현재가` AS C, "
        "`체결거래량` AS V, `미결제약정` AS OI "
        "FROM " + table + " WHERE DATE(`일자`) IN (" + quoted + ") "
        "ORDER BY `일자`, `일자시간`")
    df["d"] = [str(x)[:10] for x in df["d"]]
    #   `TIME()` 이 ktb3 에서는 `timedelta`, ktb10 에서는 문자열로 온다 — 글자로 누른다.
    df["t"] = [str(x)[-8:] for x in df["t"]]
    return df.set_index("d")


# ── 가드 ────────────────────────────────────────────────────────────────────────

def guard_columns(iid: str, F: pd.DataFrame, guards: list[dict]) -> None:
    """프레임이 집는 열이 정본과 **글자까지** 같다. 늘든 줄든 조용히 지나가지 않는다."""
    got = tuple(sorted(F.columns))
    want = tuple(sorted(COLUMNS))
    guards.append({
        "name": iid + " · 프레임이 집는 열이 정본과 글자까지 같다",
        "expect": " · ".join(want), "got": " · ".join(got), "passed": got == want})
    if got != want:
        raise GuardFailed(iid + " 프레임의 열이 정본과 다르다: " + " · ".join(got))


def guard_ohlc(iid: str, F: pd.DataFrame, full: dict, guards: list[dict]) -> None:
    """네 수가 서로 모순이 없나. **창과 전 구간을 둘 다** 본다.

    ① `고가 ≥ 저가` — 어기면 **멈춘다.** 원천의 사실이 아니라 **우리 실수**의 모양이다:
       표의 열 순서가 시가·저가·고가라 자리로 집으면 둘이 뒤집힌다.
    ② `종가·시가 ∈ [저가, 고가]` — **1분봉에서는 이탈이 0 이다**(전 구간 실측 2026-11-09).
       ★★★ **일봉과 다른 사실이다.** `daily_lktb_price` 는 2012년 6행이 이탈이고
       `dump_scan_ta.py` 가 그것을 「원천의 사실」로 **세고** 넘어간다. 1분봉에 그런 행이
       있는지는 **아무도 몰랐고**, 재니 **두 표 모두 0** 이다 ⇒ 봐줄 자리가 없으므로
       **멈춘다.** 봐주는 문을 미리 열어 두면 새 결함이 그 문으로 들어온다.

    ★ 창(프레임)을 보는 줄이 있어야 **별명 뒤집기**가 잡힌다 — SQL 쪽 셈은 열 이름을
      글자로 박고 있어서 `SELECT 저가 AS H` 를 못 본다. 문을 지키는 가드는 **문 안쪽**에 있다."""
    O = pd.to_numeric(F["O"], errors="coerce")
    H = pd.to_numeric(F["H"], errors="coerce")
    L = pd.to_numeric(F["L"], errors="coerce")
    C = pd.to_numeric(F["C"], errors="coerce")
    eps = 1e-9

    n_inv = int(((H < L - eps) & H.notna() & L.notna()).fillna(False).sum())
    guards.append({
        "name": iid + " · 고가 ≥ 저가 (창)",
        "expect": "이탈 0분 — 어기면 열을 자리로 집었다는 뜻",
        "got": "이탈 " + str(n_inv) + "분", "passed": n_inv == 0})
    if n_inv:
        raise GuardFailed(
            iid + " 고가가 저가보다 낮은 분 " + str(n_inv) + "개 — 표의 열 순서가 "
            "시가·저가·고가다. 이름으로 집었는지 보라.")

    guards.append({
        "name": iid + " · 고가 ≥ 저가 (전 구간 " + str(full["rows"]) + "분)",
        "expect": "이탈 0분", "got": "이탈 " + str(full["inverted"]) + "분",
        "passed": full["inverted"] == 0})
    if full["inverted"]:
        raise GuardFailed(iid + " 전 구간에 고가 < 저가 인 분이 "
                          + str(full["inverted"]) + "개 있다")

    out = (((C < L - eps) | (C > H + eps) | (O < L - eps) | (O > H + eps))
           & O.notna() & H.notna() & L.notna() & C.notna()).fillna(False)
    n_out = int(out.sum())
    guards.append({
        "name": iid + " · 종가·시가가 그 분 고저 안 (창)",
        "expect": "이탈 0분 — 일봉과 달리 1분봉에는 봐줄 행이 없다(전 구간 실측 0)",
        "got": "이탈 " + str(n_out) + "분", "passed": n_out == 0})
    if n_out:
        where = [str(x)[:10] + " " + str(y) for x, y in
                 zip(F.index[out][:5], F["t"][out][:5], strict=False)]
        raise GuardFailed(
            iid + " 종가·시가가 그 분 고저 밖인 분이 " + str(n_out) + "개: "
            + " · ".join(where) + " — 1분봉 전 구간 실측은 0 이다. 원천을 보라.")

    guards.append({
        "name": iid + " · 종가·시가가 그 분 고저 안 (전 구간)",
        "expect": "이탈 0분", "got": "이탈 " + str(full["outside"]) + "분",
        "passed": full["outside"] == 0})
    if full["outside"]:
        raise GuardFailed(iid + " 전 구간에 종가·시가가 고저 밖인 분이 "
                          + str(full["outside"]) + "개 있다")


def guard_session_hours(iid: str, F: pd.DataFrame, full: dict,
                        guards: list[dict]) -> None:
    """**야간이 없다**는 사실을 단언한다(머리 ①).

    이 표는 정규장만이고 화면이 「정규장 세션 N」이라 적는다. 18~05시 행이 생기면 창이
    조용히 두 배가 되고 그 글이 거짓이 되므로 **멈춘다** — 늘리려면 사람이 본다."""
    hours = pd.Series([int(x[:2]) for x in F["t"]], index=F.index)
    bad = int(((hours < HOUR_MIN) | (hours > HOUR_MAX)).sum())
    span = str(int(hours.min())) + "~" + str(int(hours.max())) + "시"
    guards.append({
        "name": iid + " · 정규장만 — " + str(HOUR_MIN) + "~" + str(HOUR_MAX) + "시 밖이 없다 (창)",
        "expect": "밖 0분", "got": span + " · 밖 " + str(bad) + "분", "passed": bad == 0})
    if bad:
        raise GuardFailed(
            iid + " 창에 " + str(HOUR_MIN) + "~" + str(HOUR_MAX) + "시 밖 분이 "
            + str(bad) + "개 있다 — 야간이 들어왔거나 시각이 밀렸다")
    guards.append({
        "name": iid + " · 정규장만 (전 구간)",
        "expect": "밖 0분", "got": "밖 " + str(full["night"]) + "분",
        "passed": full["night"] == 0})
    if full["night"]:
        raise GuardFailed(iid + " 전 구간에 정규장 밖 분이 " + str(full["night"]) + "개 있다")


def dedupe(iid: str, F: pd.DataFrame, guards: list[dict],
           defects: list[dict], table: str) -> pd.DataFrame:
    """같은 (날짜, 분)이 두 번 적힌 행을 **둘로 갈라** 처리한다(머리 ⑥).

    ① 내용이 같으면 하나로 줄이고 센다.
    ② 갈리면 — **장종료 단일가 모양일 때만** 거래량 큰 쪽을 남긴다. 모양은 실측으로
       봤다: 전부 `15:44` 이고 한쪽 거래량이 0 이다. 그 밖이면 **멈춘다.**"""
    key = pd.Series([a + " " + b for a, b in zip(F.index, F["t"], strict=True)],
                    index=F.index)
    dup = key.duplicated(keep=False)
    n_pairs = int(key[dup].nunique())
    kept = F
    identical = 0
    auction = 0
    if n_pairs:
        cols = ["O", "H", "L", "C", "V", "OI"]
        work = F.copy()
        work["_k"] = key.to_numpy()
        groups = work[dup.to_numpy()].groupby("_k", sort=True)
        drop_idx: list[int] = []
        for k, g in groups:
            uniq = g[cols].drop_duplicates()
            if len(uniq) == 1:
                identical += 1
                continue
            minute = str(k)[-8:]
            zeros = int((pd.to_numeric(g["V"], errors="coerce") == 0).sum())
            if minute != CLOSING_AUCTION_MIN or zeros != len(g) - 1:
                raise GuardFailed(
                    iid + " " + str(k) + " 에 같은 분이 **다른 내용**으로 적혀 있는데 "
                    "장종료 단일가 모양이 아니다(분 " + minute + " · 거래량 0 인 행 "
                    + str(zeros) + "/" + str(len(g)) + ") — 이 덤프가 고를 수 없다")
            auction += 1
            keep_pos = pd.to_numeric(g["V"], errors="coerce").to_numpy().argmax()
            drop_idx += [i for i, _ in enumerate(range(len(g))) if i != keep_pos]
        #   ★ 자리로 지우지 않는다 — 열쇠로 다시 세우고 **거래량 최대 한 행**만 남긴다.
        work = work.reset_index().rename(columns={"index": "d"})
        work["_v"] = pd.to_numeric(work["V"], errors="coerce").fillna(-1.0)
        work = (work.sort_values(["_k", "_v"])
                    .drop_duplicates(subset=["_k"], keep="last")
                    .sort_values(["d", "t"]))
        kept = work.drop(columns=["_k", "_v"]).set_index("d")
    guards.append({
        "name": iid + " · 같은 분이 두 번 적힌 쌍 (창)",
        "expect": "내용이 같으면 줄이고, 갈리면 " + CLOSING_AUCTION_MIN
        + " 의 한쪽 거래량 0 뿐",
        "got": "쌍 " + str(n_pairs) + " · 내용 같음 " + str(identical)
        + " · 장종료 단일가 " + str(auction), "passed": True})
    if identical or auction:
        defects.append({
            "id": iid + "-dup-minute", "instrument": iid, "table": table,
            "label": "같은 분이 두 번 적힌 행",
            "rows": n_pairs, "identical": identical, "auction": auction,
            "reason": "내용이 같은 쌍은 수집기가 같은 행을 두 번 넣은 것이다. 갈리는 쌍은 "
                      "전부 15:44 이고 한쪽 거래량이 0 이라 장종료 단일가가 늦게 들어온 "
                      "모양이다 — 거래량 큰 쪽을 남긴다. 그 밖의 모양이면 멈춘다.",
        })
    #   줄인 뒤에도 유일한가. 줄이기가 틀리면 여기서 걸린다.
    k2 = [a + " " + b for a, b in zip(kept.index, kept["t"], strict=True)]
    if len(set(k2)) != len(k2):
        raise GuardFailed(iid + " 중복을 줄인 뒤에도 같은 분이 남아 있다")
    return kept


def guard_minute_grid(iid: str, F: pd.DataFrame, guards: list[dict]) -> list[dict]:
    """세션 범위(첫 분 ~ 끝 분) 안에서 **행이 빠진 분**이 있나.

    실측 0 이다(최근 60세션 · 두 표). 빠지면 **멈춘다** — 그림의 가로축이 조용히 뛰고,
    「0(거래 없음)」과 「행이 없다」가 섞인다. 거래 없는 분은 **행으로 오므로**(거래량 0)
    빠진 분은 수집 결함이다."""
    out: list[dict] = []
    worst = 0
    for d, g in F.groupby(level=0, sort=True):
        mins = sorted({x for x in g["t"]})
        t0 = dt.time.fromisoformat(mins[0])
        t1 = dt.time.fromisoformat(mins[-1])
        span = (t1.hour * 60 + t1.minute) - (t0.hour * 60 + t0.minute) + 1
        missing = span - len(mins)
        worst = max(worst, missing)
        out.append({"d": str(d), "mins": len(mins), "from": mins[0], "to": mins[-1],
                    "span": span, "missing": missing})
    guards.append({
        "name": iid + " · 세션 범위 안에 빠진 분이 없다",
        "expect": "빠진 분 0 — 거래 없는 분도 행으로 온다(거래량 0)",
        "got": "세션 " + str(len(out)) + " · 최악 " + str(worst) + "분",
        "passed": worst == 0})
    if worst:
        bad = [s["d"] + " " + str(s["missing"]) + "분" for s in out if s["missing"]][:5]
        raise GuardFailed(
            iid + " 세션 안에 행이 빠진 분이 있다: " + " · ".join(bad)
            + " — 0(거래 없음)과 「행이 없다」를 섞지 않는다")
    return out


def guard_daily_parity(iid: str, F: pd.DataFrame, table_d: str, sess: list[dict],
                       guards: list[dict], defects: list[dict]) -> None:
    """창의 세션마다 **분봉 집계 ↔ 일봉표**를 댄다(머리 ⑤).

    · 고·저는 **정확히 같다**(실측 0.0) ⇒ 어기면 **멈춘다.**
    · 거래량은 **같지 않다** ⇒ 고치지 않고 **센다.** 분봉 합이 일봉보다 적다.
      ★ 이것이 「같은 지표를 분봉으로 재면 다른 수가 나온다」의 실물이다. 화면이 적는다."""
    days = [s["d"] for s in sess]
    quoted = ", ".join("'" + d + "'" for d in days)
    D = dbro.query(
        "SELECT DATE(`일자`) AS d, `고가` AS H, `저가` AS L, `종가` AS C, `거래량` AS V "
        "FROM " + table_d + " WHERE DATE(`일자`) IN (" + quoted + ")")
    D["d"] = [str(x)[:10] for x in D["d"]]
    D = D.drop_duplicates(subset=["d"]).set_index("d")
    worst_px = 0.0
    gaps: list[int] = []
    missing_days: list[str] = []
    for s in sess:
        d = s["d"]
        if d not in D.index:
            missing_days.append(d)
            s["dailyVolume"] = None
            s["volumeGap"] = None
            continue
        row = D.loc[d]
        worst_px = max(worst_px,
                       abs(float(s["h"]) - float(row["H"])),
                       abs(float(s["l"]) - float(row["L"])))
        dv = int(float(row["V"]))
        s["dailyVolume"] = dv
        s["volumeGap"] = int(s["volume"]) - dv
        gaps.append(s["volumeGap"])
    guards.append({
        "name": iid + " · 분봉 고·저가 일봉표와 같다",
        "expect": "차 0.0 — 어기면 두 표가 다른 물건을 적고 있다",
        "got": "최악 " + str(round(worst_px, 4))
        + (" · 일봉에 없는 세션 " + str(len(missing_days)) if missing_days else ""),
        "passed": worst_px < 1e-9})
    if worst_px >= 1e-9:
        raise GuardFailed(
            iid + " 분봉 집계 고·저가 일봉표와 다르다(최악 " + str(round(worst_px, 4))
            + ") — 같은 날의 수가 두 자리에서 갈린다")
    if gaps:
        guards.append({
            "name": iid + " · 분봉 거래량 합은 일봉과 **다르다**(세지만 멈추지 않는다)",
            "expect": "차가 있는 것이 사실 — 분봉에 안 들어간 체결이 일봉에 있다",
            "got": "세션 " + str(len(gaps)) + " · 차 "
            + str(min(gaps)) + " ~ " + str(max(gaps)) + "계약", "passed": True})
        if any(g != 0 for g in gaps):
            defects.append({
                "id": iid + "-volume-gap", "instrument": iid, "table": table_d,
                "label": "분봉 거래량 합이 일봉 거래량과 다른 세션",
                "rows": sum(1 for g in gaps if g != 0),
                "worst": min(gaps, key=abs) if all(g == 0 for g in gaps) else
                         min(gaps) if abs(min(gaps)) > abs(max(gaps)) else max(gaps),
                "reason": "분봉에 안 들어간 체결(장종료 단일가 밖 · 협의대량 등)이 일봉에만 "
                          "있다. 고치지 않고 센다 — 분봉을 일봉으로 접어 쓰면 이미 있는 "
                          "일봉과 다른 수가 두 자리에 생긴다.",
            })


# ── 싣는 모양 ───────────────────────────────────────────────────────────────────

def epoch(d: str, t: str) -> int:
    """KST 벽시계를 **UTC 로 읽은** epoch 초(머리 ★ · `TZ_NOTE`)."""
    return int(dt.datetime.combine(
        dt.date.fromisoformat(d), dt.time.fromisoformat(t),
        tzinfo=dt.timezone.utc).timestamp())


def intraday_block(F: pd.DataFrame, sess: list[dict]) -> dict:
    """그림이 읽는 블록. 세션 다섯을 **이어 붙여** 하나로 넘긴다 — LWC 의 장중 축이
    자료 없는 구간(야간·주말)을 접으므로 세션 경계에 빈 땅이 안 생긴다."""
    dates = [str(x) for x in F.index]
    times = [epoch(d, t) for d, t in zip(dates, F["t"], strict=True)]
    return {
        "window": int(len(F)),
        "sessions": len(sess),
        "order": OHLC_ORDER,
        "tz": TZ_NOTE,
        "from": (dates[0] + " " + str(F["t"].iloc[0])) if len(F) else None,
        "asof": (dates[-1] + " " + str(F["t"].iloc[-1])) if len(F) else None,
        "times": times,
        "dates": [d + " " + str(t) for d, t in zip(dates, F["t"], strict=True)],
        "bars": [[num(o, 3), num(h, 3), num(l, 3), num(c, 3)]
                 for o, h, l, c in zip(F["O"], F["H"], F["L"], F["C"], strict=True)],
        #   ⚠ 거래량 0 은 **거래가 없었다는 사실**이다 — `null` 로 바꾸지 않는다(머리 ②).
        "volume": [num(v, 0) for v in F["V"]],
    }


def session_rows(F: pd.DataFrame) -> list[dict]:
    """세션마다 네 수와 거래량. **화면이 셈하지 않도록** 여기서 센다."""
    out: list[dict] = []
    for d, g in F.groupby(level=0, sort=True):
        V = pd.to_numeric(g["V"], errors="coerce")
        out.append({
            "d": str(d),
            "mins": int(len(g)),
            "from": str(g["t"].iloc[0]), "to": str(g["t"].iloc[-1]),
            "o": num(g["O"].iloc[0], 3), "h": num(g["H"].max(), 3),
            "l": num(g["L"].min(), 3), "c": num(g["C"].iloc[-1], 3),
            "range": num(float(g["H"].max()) - float(g["L"].min()), 3),
            "volume": int(V.sum()),
            #   거래 없는 분. **0 이지 결측이 아니다**(머리 ②).
            "zeroVolMins": int((V == 0).sum()),
            "oi": num(g["OI"].iloc[-1], 0),
        })
    return out


def build() -> dict:
    s = stamp()
    today = s["today"]
    sources: list[dict] = []
    guards: list[dict] = []
    defects: list[dict] = []
    instruments: list[dict] = []

    for spec in INSTRUMENTS:
        full = scan_table(spec["m"])
        days = recent_sessions(spec["m"], SESSIONS)
        F = load_window(spec["m"], days)
        guard_columns(spec["id"], F, guards)
        guard_ohlc(spec["id"], F, full, guards)
        guard_session_hours(spec["id"], F, full, guards)
        F = dedupe(spec["id"], F, guards, defects, spec["m"])
        grid = guard_minute_grid(spec["id"], F, guards)
        sess = session_rows(F)
        #   세션 줄과 격자 줄이 **같은 세션**을 말하나. 둘이 갈리면 한쪽이 낡았다.
        if [x["d"] for x in sess] != [x["d"] for x in grid]:
            raise GuardFailed(spec["id"] + " 세션 줄과 분 격자가 다른 세션을 말한다")
        guard_daily_parity(spec["id"], F, spec["d"], sess, guards, defects)

        guards.append({
            "name": spec["id"] + " · 창은 세션 수로 자른다",
            "expect": "세션 " + str(SESSIONS) + " — 분 수로 자르면 세션 길이 변경(375→405→420)에 "
                      "경계가 어긋난다",
            "got": "세션 " + str(len(sess)) + " · 분 " + str(len(F)),
            "passed": len(sess) == min(SESSIONS, full["days"])})
        if len(sess) != min(SESSIONS, full["days"]):
            raise GuardFailed(spec["id"] + " 창의 세션 수가 " + str(len(sess)) + "이다")

        age = (dt.date.fromisoformat(today) - dt.date.fromisoformat(full["max"])).days
        sources.append({
            "id": spec["m"], "file": spec["m"], "rows": full["rows"],
            "min": full["min"], "max": full["max"], "cadence": "daily",
            "ageDays": age,
            "level": "current" if age <= 4 else ("behind" if age <= 8 else "stale"),
            "note": "1분봉 OHLCV · 미결제 — 정규장만(야간 0분) · 영업일 "
                    + str(full["days"]) + "일",
        })

        instruments.append({
            "id": spec["id"], "label": spec["label"], "table": spec["m"],
            "dailyTable": spec["d"],
            "rows": full["rows"], "days": full["days"],
            "from": full["min"], "asof": full["max"],
            "zeroVolRows": full["zeroVol"],
            "dupPairs": full["dupPairs"], "dupConflicts": full["dupConflicts"],
            "sessions": sess,
            "intraday": intraday_block(F, sess),
        })

    #   ⛔ 세우지 않기로 한 것 — **오너 결정이다**(「데스크 화면에서 읽을 자리가 없다」).
    #     목록을 버리지 않는 까닭: 「0」과 「아직 못 잰다」를 섞지 않으려면 셀 대상이 있어야 한다.
    absent = [
        {"id": "bar10s", "label": "10초봉",
         "reason": "check_fut_bar10s 300만행. [OWNER 2026-11-09] 안 세운다 — 데스크 화면에서 "
                   "읽을 자리가 없다. 되살리려면 오너 결정."},
        {"id": "tick", "label": "국고 현물 틱",
         "reason": "tick_info. [OWNER 2026-11-09] 안 세운다 — 같은 까닭."},
        {"id": "night", "label": "야간(CME 연계) 분봉",
         "reason": "이 표에 **없다**(18~05시 행 0분 · 전 구간 실측). 정규장만이다."},
        {"id": "contract", "label": "월물별 분봉",
         "reason": "표에 종목·월물 열이 없다 — 근월물 한 줄이다. 교체일의 가격 갭이 보통 "
                   "날보다 작아(중위 0.02 대 0.03) 계단이 안 보인다."},
    ]

    return {
        **s,
        "sources": sources,
        "absent": absent,
        "dataDefects": defects,
        "guards": guards,
        #   ★ 수를 손으로 적지 않는다 — 화면이 이 수를 읽는다.
        "sessionsShipped": SESSIONS,
        "order": OHLC_ORDER,
        "instruments": instruments,
        "counted": {
            "instruments": len(instruments),
            "barsShipped": sum(i["intraday"]["window"] for i in instruments),
            "rowsTotal": sum(i["rows"] for i in instruments),
        },
    }


def main() -> None:
    data = build()
    print("종목 " + str(data["counted"]["instruments"])
          + " · 싣는 봉 " + str(data["counted"]["barsShipped"])
          + " · 원천 전체 " + str(data["counted"]["rowsTotal"]) + "분")
    bad = [g for g in data["guards"] if not g["passed"]]
    print("가드 " + str(len(data["guards"])) + " · 떨어진 것 " + str(len(bad)))
    for g in data["guards"]:
        print(("  OK  " if g["passed"] else "  RED ") + g["name"]
              + " — 기대 " + g["expect"] + " · 실측 " + g["got"])
    for inst in data["instruments"]:
        b = inst["intraday"]
        print("  " + inst["id"] + " " + str(b["from"]) + " ~ " + str(b["asof"])
              + " · 세션 " + str(b["sessions"]) + " · 분 " + str(b["window"])
              + " · 거래 없는 분 "
              + str(sum(x["zeroVolMins"] for x in inst["sessions"])))
        for sx in inst["sessions"]:
            print("     " + sx["d"] + " " + sx["from"] + "~" + sx["to"]
                  + " " + str(sx["mins"]) + "분 · 시" + str(sx["o"]) + " 고" + str(sx["h"])
                  + " 저" + str(sx["l"]) + " 종" + str(sx["c"])
                  + " · 거래량 " + str(sx["volume"])
                  + " (일봉 " + str(sx["dailyVolume"]) + " · 차 " + str(sx["volumeGap"]) + ")")
    for df in data["dataDefects"]:
        print("  defect " + df["id"] + " · " + str(df["rows"]) + "건")
    if "--write" in sys.argv:
        write(NAME, data)
    else:
        print("(건조 실행 — 쓰려면 --write)")


if __name__ == "__main__":
    main()
