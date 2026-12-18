"""커브의 **일별 이력** → `public/data/curve_hist.json`.

    python scripts/dump_curve_hist.py            # 재어만 본다
    python scripts/dump_curve_hist.py --write    # public/data/curve_hist.json 을 쓴다

**왜 있는가.** 2026-11-03 까지 커브 화면은 **오늘 커브 하나**만 그렸다. 「이력이 없다」가
아니라 **창고를 안 봤다**(CLAUDE.md 「없다를 적기 전에 창고를 다 본다」). 실측하니 둘이 있다:

  `bbg_data.timeseries` `category='금리-한국'` — GVSK{1,2,3,5,10,20,30,50}Y Index,
      각 1,689행 · 2020-01-02~2026-11-02. 테너 여덟의 **수준(%)** 일별 이력.
  `sim_portfolio.credit_matrix` — bond_type 12종 × 13테너 × 1,676날짜 · 2020-01-02~.
      섹터+등급별 **커브 전체**의 일별 이력(국고 포함).

── 이 덤프가 싣는 둘 ───────────────────────────────────────────────────────────
① `govt` — 테너 여덟의 수준 이력. 기간 탭이 열리는 자리다.
② `matrix` — **네 종류 × 여덟**. 셈은 전부 여기서 한다(화면은 셈하지 않는다).

   [OWNER 2026-11-04] 「SPRD 에서는 우리가 가진 **Curve, Fly, Bond Swap, Future Swap**
   이런 식으로 보여주기」 ⇒ 행 축이 넷으로 갈리고 열 축(여덟)은 그대로다.

     `curve`      두 테너의 차                   `credit_matrix`
     `fly`        2×가운데 − 양끝                `credit_matrix`
     `bondswap`   IRS − 현물                     `credit_matrix` + `mkt_irs_close`
     `futureswap` IRS − 국채선물 내재금리        레거시 :8200 + `mkt_irs_close`

   ★ 못 세는 조합은 **「못 잼」**으로 둔다 — 통안채는 5년 이상이 없고, 30년은 국고·공사채
     둘뿐이며, **국채선물은 국고채에만 있다.** 0 과 섞지 않는다.

★★★ **두 출처가 같은 수였다.** 겹치는 750일에서 `credit_matrix` 의 KTB 와 bbg GVSK 의
  국고 쌍 차는 평균 +0.00bp · 절대차 평균 0.00bp(3s10s 최대 0.60 · 2s10s 0.50 ·
  10s30s 2.20)이고 수준 차도 절대차 평균 0.01bp 다. ⇒ **둘은 같은 민평 커브**다.
  그래서 쌍 행렬은 `credit_matrix` 한 곳에서만 낸다(여덟 레인이 한 표에 서야 하므로).
  `govt` 블록은 bbg 쪽 **수준** 이력이고, 국고 쌍을 거기서 또 내지 않는다 —
  같은 수를 두 자리에서 내면 한 자리는 반드시 낡는다.

── 쌍이 뜻하는 것이 레인마다 다르다 ────────────────────────────────────────────
국고채(KTB)의 `3s10s` 는 **커브 기울기**(10Y − 3Y, bp)다.
나머지 일곱의 `3s10s` 는 **국고 대비 스프레드의 기울기**다 —
    (레인10Y − 국고10Y) − (레인3Y − 국고3Y)
약분하면 「레인 커브 − 국고 커브」와 같은 수이지만 **읽는 뜻이 다르다.** 그래서 칸마다
`kind` 를 넣고(`curve` · `spreadCurve`) 화면이 그걸 글자로 가린다.

── 실측: 어느 쌍이 설 수 있나 (최근 750영업일, 0 을 「없다」로 바꾼 뒤) ──────────
    rt_30y 는 **KTB·SPB 둘만** 찼다 ⇒ `10s30s` 는 그 둘만 선다.
    MSB(통안채)는 rt_3m~rt_3y 여덟 테너만 찼고 5Y 이상이 **0일** ⇒ 오너가 준 쌍 여섯이
    **한 칸도 안 선다.** 그래서 `2s3s` 를 **더했다** — 통안채가 설 수 있는 유일한 쌍이고,
    그 레인을 전부 `-` 로 두면 「여덟을 본다」가 화면에서 일곱이 된다.
    (오너 목록은 「최소 이 쌍들」이었다. 뺀 것은 없고 하나를 더한 것이다.)

── 판정어 문턱은 «자료로» 정했다 ───────────────────────────────────────────────
1년 레인지 안의 자리는 **min-max 위치**이고 순위 백분위가 아니다 — 균등분포가 아니므로
문턱을 눈대중으로 잡으면 칸마다 든 날 수가 크게 달라진다. 그래서 이 덤프가 **싣는 계열
전부의 분포를 세어** `posEcdf`(위치 0~100 에서의 누적비율 101개)로 같이 넘긴다.
문턱 자체는 `lib/curve.ts` 한 곳에만 적고, 화면은 그 문턱을 ECDF 에 대 보고
「이 문턱이 가르는 날의 비율」을 말한다. 수를 두 자리에 적지 않는 방법이다.

규율: 「0」과 「아직 못 잰다」를 섞지 않는다. 못 잰 칸은 `null` 이고 **왜** 못 쟀는지
`why` 가 이름으로 말한다. 수는 **여기서 세어서** 적는다.
"""
from __future__ import annotations
import os

import datetime as dt
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent            # apps/web/scripts
WEB = HERE.parent                                 # apps/web
ROOT = HERE.parents[4]                            # …/Project
COLLECT = ROOT / "03_data" / "collect"

sys.path.insert(0, str(HERE))
sys.path.insert(0, str(COLLECT))

from dump_macro_common import (  # noqa: E402
    OUTDIR,
    assert_no_markdown,
    num,
    range_pos,
    scrub,
    stamp,
)

#   라벨·테너·0→None 규칙·기준 커브·창은 **크레딧 커브 덤프 것을 그대로 쓴다.**
#   베껴 두면 이미 갈려 있는데 아무도 모른다(`dump_macro_common` 머리의 그 까닭).
from dump_credit_curve import (  # noqa: E402
    BASE,
    CODES,
    LABELS,
    RANGE_ROWS,
    TENORS,
    #   ★★★ **`TABLE` 이 아니라 `TABLE_TAIL` 이다.**
    #   2026-11-12 `cc2d215`「원천을 25년짜리로 (**값은 안 바뀐다**)」가 저쪽 `TABLE` 을
    #   `sim_portfolio.credit_matrix` → `DB_FI(by ky).시가평가(daily)` 로 옮기고 옛 이름을
    #   `TABLE_TAIL` 로 남겼다. 저쪽 질의는 같이 고쳤는데 **여기서 import 하는 것은 못 봤다**
    #   ⇒ 이 덤프가 **그날부터 엿새 동안 rc 1 로 죽어 있었고**(SQL 1064 — 표 이름에 괄호와
    #   공백이 있어 백틱이 필요하다) 화면은 11-12 자료를 **200 OK 로 조용히** 내놓았다.
    #   커브·PCA·워터폴·Event Driven 대상·홈 Credit 체크박스가 전부 그 파일을 읽는다.
    #   ⚠ 이 질의는 `bas_dt`·`bond_type` 열을 쓴다 — 그건 **`credit_matrix` 의 열 이름**이고
    #     긴 표는 `기준일`·`대분류` 다. 그래서 이름만 바꿔 끼우면 되는 자리가 아니었다.
    TABLE_TAIL as CREDIT_TABLE,
    lv,
)

BBG_TABLE = "bbg_data.timeseries"
BBG_CATEGORY = "금리-한국"

#   이력 길이(행 수). **영업일이 아니라 이 표의 날짜 색인**이다 — 달력일로 빼면 주말에
#   전날이 사라진다(`dump_credit_curve` 머리와 같은 규약).
#   750 으로 시작하는 까닭: 약 3년이고, 기간 탭의 `3Y` 가 그때 열린다.
HIST_ROWS = 750

#   bbg 쪽 테너 — 티커가 `GVSK<테너> Index` 꼴이다(실측으로 확인한 완전한 티커).
GVSK: list[tuple[str, str]] = [
    ("1Y", "GVSK1Y Index"),
    ("2Y", "GVSK2Y Index"),
    ("3Y", "GVSK3Y Index"),
    ("5Y", "GVSK5Y Index"),
    ("10Y", "GVSK10Y Index"),
    ("20Y", "GVSK20Y Index"),
    ("30Y", "GVSK30Y Index"),
    ("50Y", "GVSK50Y Index"),
]

#   쌍 = (짧은 테너, 긴 테너). **긴 것에서 짧은 것을 뺀다** — 스티프닝이 양수가 되는
#   데스크 관례다. 이름은 데스크가 부르는 그대로(`3s10s`).
#   앞 여섯은 [OWNER 2026-11-03] 이 준 목록이고, `2s3s` 는 통안채가 설 수 있는 유일한
#   쌍이라 더했다(머리말 「어느 쌍이 설 수 있나」).
PAIRS: list[tuple[str, str, str]] = [
    ("3s10s", "3Y", "10Y"),
    ("2s10s", "2Y", "10Y"),
    ("5s10s", "5Y", "10Y"),
    ("10s30s", "10Y", "30Y"),
    ("3s5s", "3Y", "5Y"),
    ("2s5s", "2Y", "5Y"),
    ("2s3s", "2Y", "3Y"),
]

#   ── 종류 둘째: **플라이**(가운데 둘 − 양끝). `2×가운데 − 짧은 − 긴`, bp.
#   스티프닝 부호 관례와 같은 자리에서 나온다 — 가운데가 양끝보다 높으면 양수다.
#   ★ 실측(최근 750영업일, 0 을 「없다」로 바꾼 뒤)으로 고른 다섯이다:
#     MSB 는 5Y 이상이 **0일**이라 `1s2s3s` 한 줄에만 선다 · 30Y 는 KTB·SPB 둘뿐이라
#     `5s10s30s` 가 그 둘만 선다. 통안채가 설 수 있는 줄을 한 줄도 안 두면
#     「여덟을 본다」가 이 종류에서 일곱이 된다(`2s3s` 를 더한 것과 같은 까닭).
FLIES: list[tuple[str, str, str, str]] = [
    ("1s2s3s", "1Y", "2Y", "3Y"),
    ("2s3s5s", "2Y", "3Y", "5Y"),
    ("2s5s10s", "2Y", "5Y", "10Y"),
    ("3s5s10s", "3Y", "5Y", "10Y"),
    ("5s10s30s", "5Y", "10Y", "30Y"),
]

#   ── 종류 셋째: **본드스왑**(IRS − 현물), bp. 국고 행은 데스크가 부르는 그 본드스왑이고
#   나머지 일곱은 그 레인의 자산스왑 스프레드다 — 같은 뺄셈이지만 읽는 뜻이 다르다.
IRS_TABLE = "sim_portfolio.mkt_irs_close"

#   `DESCRIBE sim_portfolio.mkt_irs_close` 실측(2026-11-04): `irs_date` + `irs_6m` `irs_9m`
#   `irs_1y` `irs_18m` `irs_2y` `irs_3y` `irs_4y` `irs_5y` `irs_6y` `irs_7y` `irs_8y`
#   `irs_9y` `irs_10y` + `call_rate` `cd_rate` · 2,679행 · 2016-01-04~.
#   credit_matrix 테너와 겹치는 것은 아홉이고, 창 750일에서 아홉 다 꽉 찼다(실측).
IRS_COLS: dict[str, str] = {
    "6M": "irs_6m",
    "9M": "irs_9m",
    "1Y": "irs_1y",
    "1.5Y": "irs_18m",
    "2Y": "irs_2y",
    "3Y": "irs_3y",
    "5Y": "irs_5y",
    "7Y": "irs_7y",
    "10Y": "irs_10y",
}

#   아홉 중 **일곱**을 줄로 세운다.
#   ★★★ [OWNER 2026-11-12] 「**6m 9m 가 궁금한 건** 공사채 크레딧 부분이 아니라,
#       **Curve Fly BSS 에서** 궁금한거임」 ⇒ 앞 판이 「데스크가 본드스왑으로 부르지
#       않는다」고 적고 뺀 넷 중 **둘(6M·9M)을 되돌린다.** 그 문장은 내 짐작이었고
#       오너가 직접 물었다.
#   ⛔ `1.5Y`·`7Y` 는 **그대로 뺀다** — 안 물은 줄이고, 행렬은 줄 수가 곧 읽는 비용이다.
#   ⚠ 자료는 이미 있다: `IRS_COLS` 에 `irs_6m`·`irs_9m` 이 있고 credit_matrix 와 겹치는
#     아홉이 창 750일에서 **다 꽉 찼다**(위 주석의 실측) — 새로 받을 것이 없다.
BSW_TENORS: list[str] = ["6M", "9M", "1Y", "2Y", "3Y", "5Y", "10Y"]

#   ── 부호: **IRS 가 앞이다.** 2026-11-04 에 뒤집었다 ────────────────────────
#   한동안 이 덤프가 `현물 − IRS` 로 내고 레거시 `스왑스프레드 (BSS)` 는 `IRS − 현물` 로 내서
#   같은 화면에 10Y 가 **+17.8 과 −17.8 로 둘** 섰다. 앞 판은 「어긋남이 설계다」라고 적고
#   둘 다 뒀는데, 그건 **내가 오너 정의를 거꾸로 적어 둔** 탓이었다.
#   [OWNER 2026-11-04] 「**IRS - 국고가 맞음**」 ⇒ 레거시가 옳고 이 덤프가 틀렸다.
#     · 글로벌 스왑스프레드 관례와도 같다(swap rate − government yield).
#     · 그래서 **이 덤프를 뒤집었다.** 레거시는 한 줄도 안 고쳤다(흡수한 코드 · CLAUDE.md).
#   ★ 퓨처스왑도 **같이** 뒤집었다. 오너 말은 본드스왑을 집었지만, 한 화면의 두 종류가
#     서로 반대 방향이면 방금 푼 그 혼란이 그대로 돌아온다. 되돌리려면 `bpv(b, a)` 두 곳을
#     `bpv(a, b)` 로 바꾸고 `FAMILIES` 의 note 두 줄을 되돌리면 된다 — **한 줄씩 넷**이다.

#   ── 종류 넷째: **퓨처스왑**(IRS − 국채선물 내재금리), bp.
#   ★ 국채선물은 **국고채에만** 있다 ⇒ 여덟 레인 중 KTB 한 칸만 선다. 나머지 일곱은
#     0 이 아니라 **못 잼**이고, 칸을 지우지 않고 `-` 로 둔다.
#   ★★ **최종거래일에 월물이 바뀌면서 수준에 계단이 생긴다**(3·6·9·12월 셋째 화요일).
#     `dump_risk.py` 머리의 실측: 2022-06-21 하루에 +27.2bp. 이 덤프는 **수준의 차**를
#     싣고 그 계단을 지우지 않는다 — 지우면 안 일어난 일을 그린 것이 된다. 대신 종류
#     머리에 그 사실을 적어 화면이 글자로 말한다.
FSW_BASE = os.environ.get("ARGUS_V2_BASE", "http://127.0.0.1:8200") + "/api/universe/series/"
FSW: list[tuple[str, str, str]] = [
    ("3Y", "FUT-KTB3-IY", "3년 국채선물 내재금리"),
    ("10Y", "FUT-KTB10-IY", "10년 국채선물 내재금리"),
]

#   행렬의 열 = 변화 구간. **행 수**로 센다(머리말). `ytd` 는 전년 마지막 영업일 대비다 —
#   기준일을 같이 넘겨서 화면이 「무엇 대비」인지 적을 수 있게 한다.
LAGS: list[tuple[str, str, int]] = [
    ("d1", "전일", 1),
    ("d5", "1주", 5),
    ("d21", "1개월", 21),
    ("d63", "3개월", 63),
    ("d250", "1년", 250),
]


def bpv(a: float | None, b: float | None) -> float | None:
    """`(a − b)` 를 bp 로. 한쪽이 없으면 **전체가 없다** — 0 으로 메우면 그럴듯한
    틀린 변화가 나온다. 자리는 1 — 이 데스크가 bp 를 적는 자리다."""
    if a is None or b is None:
        return None
    return round((a - b) * 100.0, 1)


def sub(a: float | None, b: float | None) -> float | None:
    """이미 bp 인 둘의 차. **100 을 곱하지 않는다**(`lib/curve.ts` 머리의 그 비대칭)."""
    if a is None or b is None:
        return None
    return round(a - b, 1)


def ytd_index(dates: list[str], last: int) -> int | None:
    """전년 **마지막** 영업일의 색인. 창 안에 없으면 `None` — 0 으로 메우지 않는다."""
    year = dates[last][:4]
    for i in range(last, -1, -1):
        if dates[i][:4] < year:
            return i
    return None


#   ★ **커브 겹치기의 기본 네 선.** [OWNER 2026-11-03] 「오늘 위에 1주 전 · 1개월 전 ·
#   1년 전을 기본으로」. 「어제」와 「금통위 직전」은 기본이 아니다.
#   달수로 세는 것(`months`)과 날수로 세는 것(`days`)을 나눈다 — 1개월·1년은 **같은 날짜**를
#   찾는 것이고(10-30 → 09-30), 1주는 7일 전이다. 「21영업일」로 세면 탭 이름이 거짓이 된다.
OVERLAYS: list[tuple[str, str, int, int]] = [
    ("w1", "1주 전", 7, 0),
    ("m1", "1개월 전", 0, 1),
    ("y1", "1년 전", 0, 12),
]


def minus(ymd: str, days: int, months: int) -> str:
    """달·날을 뺀다. 달을 뺄 때 날이 그 달에 없으면(3-31 → 2-31) **그 달 마지막 날**로
    내린다 — `datetime` 이 터지는 자리라 손으로 적으면 2월에 조용히 틀린다."""
    y, m, d = int(ymd[:4]), int(ymd[5:7]), int(ymd[8:10])
    if months:
        total = (y * 12 + (m - 1)) - months
        y, m = divmod(total, 12)
        m += 1
        last_day = (dt.date(y + (1 if m == 12 else 0), 1 if m == 12 else m + 1, 1)
                    - dt.timedelta(days=1)).day
        d = min(d, last_day)
    return (dt.date(y, m, d) - dt.timedelta(days=days)).isoformat()


def nearest_before(dates: list[str], want: str) -> int | None:
    """`want` **이하**의 가장 가까운 날의 색인 — 「가장 가까운 앞 영업일로 당긴다」.
    창 앞을 벗어나면 `None`: 그 선은 **빼고 왜 뺐는지 적는다**(지어내지 않는다)."""
    out = None
    for i, d in enumerate(dates):
        if d <= want:
            out = i
        else:
            break
    return out


def positions(values: list[float | None], rows: int) -> list[float]:
    """창이 꽉 찬 날의 **min-max 위치**(0~100) 전부. 판정어 문턱의 근거가 되는 분포다.

    ⚠ 창 안에 못 잰 날이 있으면 그 날은 **세지 않는다** — 반쪽 창의 위치를 섞으면
      분포가 조용히 틀어진다."""
    out: list[float] = []
    for i in range(rows - 1, len(values)):
        win = values[i - rows + 1 : i + 1]
        if any(v is None for v in win):
            continue
        live = [v for v in win if v is not None]
        lo, hi = min(live), max(live)
        if hi == lo:
            continue
        v = values[i]
        if v is None:
            continue
        out.append((v - lo) / (hi - lo) * 100.0)
    return out


def ecdf(samples: list[float]) -> list[float] | None:
    """위치 0~100 **정수 자리마다** 「그 값 이하인 관측의 비율(%)」. 101개.

    왜 ECDF 인가: 문턱을 여기에 적으면 `lib/curve.ts` 와 두 자리가 된다. 분포만 넘기고
    문턱은 한 곳에 두면, 화면이 「이 문턱이 가르는 날의 비율」을 **자료에서** 말한다."""
    if not samples:
        return None
    s = sorted(samples)
    n = len(s)
    out: list[float] = []
    j = 0
    for k in range(101):
        while j < n and s[j] <= k:
            j += 1
        out.append(round(j / n * 100.0, 3))
    return out


def series_block(key: str, label: str, unit: str, dates: list[str],
                 values: list[float | None], digits: int,
                 is_bp: bool) -> dict:
    """한 계열 — 수준·구간 변화·1년 자리·일별 이력. 날짜 색인은 부른 쪽의 것을 쓴다."""
    last = len(dates) - 1
    now = values[last] if last >= 0 else None
    d = sub if is_bp else bpv
    out: dict = {
        "id": key,
        "label": label,
        "unit": unit,
        "asof": dates[last] if last >= 0 else None,
        "now": now,
        "changes": {},
        "changeFrom": {},
    }
    for cid, _lab, lag in LAGS:
        j = last - lag
        out["changes"][cid] = d(now, values[j]) if j >= 0 else None
        out["changeFrom"][cid] = dates[j] if j >= 0 else None
    yi = ytd_index(dates, last)
    out["changes"]["ytd"] = d(now, values[yi]) if yi is not None else None
    out["changeFrom"]["ytd"] = dates[yi] if yi is not None else None

    lo = max(0, last - RANGE_ROWS + 1)
    hist = [v for v in values[lo : last + 1] if v is not None]
    out["range1y"] = range_pos(hist, now, 1)
    out["range1yN"] = len(hist)
    out["values"] = [None if v is None else round(v, digits) for v in values]
    return out


# ══ ① 국고 테너 수준 (bbg) ════════════════════════════════════════════════════

def govt_block(dbro) -> tuple[dict, list[list[float | None]]]:
    tickers = [t for _, t in GVSK]
    keys = {f"t{i}": t for i, t in enumerate(tickers)}
    names = ", ".join(f":{k}" for k in keys)
    df = dbro.query(
        "SELECT trade_date, ticker, value FROM bbg_data.timeseries "
        f"WHERE field = 'PX_LAST' AND category = :cat AND ticker IN ({names}) "
        "ORDER BY trade_date",
        {"cat": BBG_CATEGORY, **keys},
    )
    tbl: dict[str, dict[str, float | None]] = {}
    for d, t, v in zip(df["trade_date"], df["ticker"], df["value"]):
        tbl.setdefault(str(t), {})[str(d)[:10]] = num(v, 6)
    all_days = sorted({d for s in tbl.values() for d in s})
    dates = all_days[-HIST_ROWS:]

    tenors: list[dict] = []
    raw: list[list[float | None]] = []
    for tn, tk in GVSK:
        vals = [tbl.get(tk, {}).get(d) for d in dates]
        raw.append(vals)
        b = series_block(tn, f"국고 {tn}", "%", dates, vals, 3, is_bp=False)
        b["ticker"] = tk
        b["obs"] = sum(1 for v in vals if v is not None)
        tenors.append(b)

    #   겹치기 네 선. 「오늘」은 창의 마지막 행이고, 나머지 셋은 **원하던 날짜와 실제로
    #   쓴 날짜를 둘 다** 넘긴다 — 화면이 「1년 전 = 2025-10-31(원했던 11-02 는 휴장)」을
    #   말할 수 있어야 한다. 못 당기면 그 선을 **넣지 않고** `absent` 에 적는다.
    overlays: list[dict] = []
    skipped: list[dict] = []
    last = len(dates) - 1
    if last >= 0:
        overlays.append({
            "id": "now", "label": "오늘", "wanted": dates[last], "used": dates[last],
            "shiftDays": 0, "focus": True,
            "points": [vals[last] for vals in raw],
        })
        for oid, label, days, months in OVERLAYS:
            want = minus(dates[last], days, months)
            i = nearest_before(dates, want)
            if i is None:
                skipped.append({
                    "id": oid, "label": label, "wanted": want,
                    "reason": (f"창이 {dates[0]} 부터라 {want} 이전의 영업일이 없어요. "
                               f"가장 가까운 앞 영업일로 당기는 규칙이라 지어내지 않고 "
                               f"그 선을 뺐어요."),
                })
                continue
            overlays.append({
                "id": oid, "label": label, "wanted": want, "used": dates[i],
                #   원하던 날짜에서 **며칠 당겼나**. 0 이면 그 날이 영업일이었다는 뜻이다.
                "shiftDays": (dt.date.fromisoformat(want)
                              - dt.date.fromisoformat(dates[i])).days,
                "focus": False,
                "points": [vals[i] for vals in raw],
            })

    return ({
        "table": BBG_TABLE,
        "category": BBG_CATEGORY,
        "rows": int(len(df)),
        "allDates": len(all_days),
        "firstDate": all_days[0] if all_days else None,
        "dates": dates,
        "tenors": tenors,
        "overlays": overlays,
        "overlaysSkipped": skipped,
    }, raw)


# ══ ② 네 종류 × 여덟 (credit_matrix + mkt_irs_close + 레거시 선물 내재금리) ═════
#
#   [OWNER 2026-11-04] 「SPRD 에서는 우리가 가진 **Curve, Fly, Bond Swap, Future Swap**
#   이런 식으로 보여주기」. 행 축이 네 묶음으로 갈리고 열 축(여덟)은 그대로다.
#
#   ★ 셈은 **전부 여기서** 한다. 화면이 플라이를 다시 세면 같은 수가 두 자리에서 갈린다
#     (캐논 「화면은 셈하지 않는다」). 화면이 하는 일은 고르기와 이름 붙이기뿐이다.
#   ★ 못 세는 조합은 **0 이 아니라 `None`** 이고 `why` 가 까닭을 이름으로 말한다.

#: 종류 넷. `id` 는 화면의 고르개 값이고 `note` 는 그 종류가 **무엇의 차**인지다.
FAMILIES: list[tuple[str, str, str]] = [
    ("curve", "커브", "긴 테너 − 짧은 테너"),
    ("fly", "플라이", "2 × 가운데 − 양끝"),
    ("bondswap", "본드스왑", "IRS − 현물"),
    ("futureswap", "퓨처스왑", "IRS − 국채선물 내재금리"),
]


def irs_levels(dbro, dates: list[str]) -> tuple[dict[str, list[float | None]], int]:
    """IRS 종가(%) 를 **커브 날짜축에 맞춰** 돌려준다. 그 날이 없으면 `None`."""
    cols = ", ".join(IRS_COLS.values())
    df = dbro.query(
        f"SELECT irs_date, {cols} FROM {IRS_TABLE} ORDER BY irs_date"  # noqa: S608
    )
    by: dict[str, dict[str, float | None]] = {}
    for r in df.itertuples(index=False):
        by[str(r.irs_date)[:10]] = {
            tn: lv(getattr(r, col)) for tn, col in IRS_COLS.items()
        }
    out = {
        tn: [(by.get(d) or {}).get(tn) for d in dates] for tn in IRS_COLS
    }
    return out, int(len(df))


def fut_levels(dates: list[str]) -> tuple[dict[str, list[float | None]], str | None]:
    """국채선물 **내재금리**(%) 를 레거시에서 떠서 날짜축에 맞춘다.

    DB 에 내재금리 열이 없다 — 선물 가격에서 내재금리를 내는 식이 레거시
    (`:8200 /api/universe/series/FUT-KTB*-IY`)에 있고, 우리는 **흡수한 코드의 숫자를
    바꾸지 않는다**(CLAUDE.md). 그래서 거기서 받는다.

    ⚠ 레거시가 죽어 있으면 **지어내지 않는다** — 빈 표와 까닭을 돌려주고, 퓨처스왑
      칸 전부가 `못 잼`으로 선다. 다른 종류 셋은 그대로 선다.
    """
    out: dict[str, list[float | None]] = {}
    for tn, sid, _lab in FSW:
        try:
            with urllib.request.urlopen(FSW_BASE + sid, timeout=180) as r:
                body = json.loads(r.read().decode("utf-8"))
        except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
            return {}, f"레거시 {FSW_BASE}{sid} 에 못 닿음 ({exc})"
        pts = {str(p["t"])[:10]: num(p.get("v"), 6) for p in body.get("points", [])}
        out[tn] = [pts.get(d) for d in dates]
    return out, None


def matrix_block(dbro) -> tuple[dict, list[list[float | None]]]:
    cols = ", ".join(c for c, _, _ in TENORS)
    df = dbro.query(
        f"SELECT bas_dt, bond_type, {cols} FROM {CREDIT_TABLE} "  # noqa: S608
        "ORDER BY bas_dt, bond_type"
    )
    all_days = sorted({str(d)[:10] for d in df["bas_dt"]})
    dates = all_days[-HIST_ROWS:]
    di = {d: i for i, d in enumerate(dates)}

    #   (bond_type → 날짜색인 → {테너: 수준}). 0 은 `lv` 가 None 으로 바꾼다.
    grid: dict[str, list[dict[str, float | None] | None]] = {
        c: [None] * len(dates) for c in CODES
    }
    for r in df.itertuples(index=False):
        code = str(r.bond_type)
        if code not in grid:
            continue              # 지운 넷(회사채 AA+·AA·AA-·A) — CLAUDE.md 「여덟」
        i = di.get(str(r.bas_dt)[:10])
        if i is None:
            continue              # 창 밖
        grid[code][i] = {tn: lv(getattr(r, col)) for col, tn, _ in TENORS}

    def level_series(code: str, tn: str) -> list[float | None]:
        return [(row[tn] if row is not None else None) for row in grid[code]]

    def level_dry(code: str, tn: str) -> bool:
        """그 레인의 그 테너가 창 내내 **한 칸도** 안 찼나."""
        return all(v is None for v in level_series(code, tn))

    irs, irs_rows = irs_levels(dbro, dates)
    fut, fut_why = fut_levels(dates)

    #   ── 줄 목록 ────────────────────────────────────────────────────────────
    #   라벨은 Koyfin `sprd` 의 행 이름 꼴(`30Y vs 10Y`)을 따른다 — 데스크 이름(`3s10s`)만
    #   적으면 어느 쪽에서 어느 쪽을 뺐는지가 화면에 없다. `name` 은 표의 첫 칸에 서는 짧은
    #   이름이고 `id` 는 **종류를 가로질러 고유**해야 한다(화면이 id 로 칸을 집는다).
    rows_meta: list[dict] = []
    for p, s, l in PAIRS:
        rows_meta.append({"id": p, "family": "curve", "name": p,
                          "label": f"{l} vs {s}", "tenors": [s, l]})
    for p, a, m, b in FLIES:
        rows_meta.append({"id": p, "family": "fly", "name": p,
                          "label": f"2×{m} vs {a}+{b}", "tenors": [a, m, b]})
    for tn in BSW_TENORS:
        rows_meta.append({"id": f"bsw-{tn}", "family": "bondswap", "name": tn,
                          "label": f"현물 {tn} vs IRS {tn}", "tenors": [tn]})
    for tn, _sid, _lab in FSW:
        rows_meta.append({"id": f"fsw-{tn}", "family": "futureswap", "name": tn,
                          "label": f"선물 {tn} vs IRS {tn}", "tenors": [tn]})

    #   ── 칸 짓기 ────────────────────────────────────────────────────────────
    #   한 칸 = (줄, 레인). 값 배열을 만드는 일만 종류마다 다르고, 그 뒤는 **같은 길**이다 —
    #   길이 갈리면 어느 종류에서만 변화·레인지가 다른 자로 재어진다.
    cells: list[dict] = []
    raw: list[list[float | None]] = []
    for meta in rows_meta:
        fam = meta["family"]
        tns = meta["tenors"]
        for code in CODES:
            lab = LABELS[code][0]
            is_base = code == BASE
            vals: list[float | None]
            why: str
            if fam == "curve":
                s, l = tns
                if is_base:
                    vals = [bpv(a, b) for a, b in
                            zip(level_series(code, l), level_series(code, s))]
                else:
                    #   (레인long − 국고long) − (레인short − 국고short)
                    vals = [sub(bpv(a, c), bpv(b, d)) for a, c, b, d in
                            zip(level_series(code, l), level_series(BASE, l),
                                level_series(code, s), level_series(BASE, s))]
            elif fam == "fly":
                a_tn, m_tn, b_tn = tns

                def fly_of(c: str, a_tn: str = a_tn, m_tn: str = m_tn,
                           b_tn: str = b_tn) -> list[float | None]:
                    av, mv, bv = (level_series(c, a_tn), level_series(c, m_tn),
                                  level_series(c, b_tn))
                    #   2×가운데 − 양끝. 한 칸이라도 없으면 **전체가 없다.**
                    return [None if (x is None or y is None or z is None)
                            else round((2 * y - x - z) * 100.0, 1)
                            for x, y, z in zip(av, mv, bv)]

                vals = fly_of(code) if is_base else [
                    sub(a, b) for a, b in zip(fly_of(code), fly_of(BASE))
                ]
            elif fam == "bondswap":
                tn = tns[0]
                #   ★ **IRS 가 앞이다**(`bpv(irs, cash)`). 2026-11-04 에 뒤집었다 — 아래 ⚠ 참조.
                vals = [bpv(b, a) for a, b in
                        zip(level_series(code, tn), irs.get(tn, [None] * len(dates)))]
            else:  # futureswap
                tn = tns[0]
                #   선물은 국고채 하나뿐이다. 다른 레인에 선물이 «있는 척» 하지 않는다.
                #   ★ 여기도 **IRS 가 앞이다** — 같은 관례를 두 종류에 똑같이 건다.
                vals = ([bpv(b, a) for a, b in
                         zip(fut.get(tn, [None] * len(dates)),
                             irs.get(tn, [None] * len(dates)))]
                        if is_base else [None] * len(dates))

            #   ── 못 센 까닭을 이름으로 ─────────────────────────────────────
            if fam == "futureswap" and not is_base:
                why = f"국채선물은 국고채만 — {lab} 는 선물 없음"
            elif fam == "futureswap" and fut_why:
                why = f"선물 내재금리 미수집 — {fut_why}"
            else:
                miss = [t for t in tns if level_dry(code, t)]
                if fam in ("bondswap", "futureswap") and not irs.get(tns[0]):
                    miss = miss + [f"IRS {tns[0]}"]
                why = (f"{lab} {' · '.join(miss)} 창 {len(dates)}영업일 내내 빔"
                       if miss else f"{lab} {meta['name']} 미수집")

            obs = sum(1 for v in vals if v is not None)
            cell: dict
            if obs == 0:
                cell = {
                    "id": f"{meta['id']}-{code}", "label": f"{lab} {meta['name']}",
                    "unit": "bp", "now": None, "asof": None,
                    "changes": None, "changeFrom": None,
                    "range1y": None, "range1yN": 0, "values": None,
                }
            else:
                cell = series_block(f"{meta['id']}-{code}", f"{lab} {meta['name']}",
                                    "bp", dates, vals, 1, is_bp=True)
                raw.append(vals)
            cell["pair"] = meta["id"]
            cell["family"] = fam
            cell["lane"] = code
            cell["laneLabel"] = lab
            #   읽는 뜻. 국고 행과 나머지 일곱이 **같은 뺄셈인데 다른 물건**이라 이름이 갈린다.
            cell["kind"] = {
                "curve": "curve" if is_base else "spreadCurve",
                "fly": "fly" if is_base else "spreadFly",
                "bondswap": "bondSwap" if is_base else "assetSwap",
                "futureswap": "futureSwap",
            }[fam]
            cell["obs"] = obs
            cell["why"] = None if obs else why
            cells.append(cell)

    live = [c for c in cells if c["obs"] > 0]
    tables = [CREDIT_TABLE, IRS_TABLE] + ([] if fut_why else [FSW_BASE + "FUT-KTB*-IY"])

    return ({
        "table": CREDIT_TABLE,
        "tables": tables,
        "irsTable": IRS_TABLE,
        "irsRows": irs_rows,
        "futSource": FSW_BASE + "FUT-KTB*-IY",
        "futWhy": fut_why,
        "rows": int(len(df)),
        "allDates": len(all_days),
        "firstDate": all_days[0] if all_days else None,
        "dates": dates,
        "lanes": [{"code": c, "label": LABELS[c][0], "labelSource": LABELS[c][1],
                   "isBase": c == BASE} for c in CODES],
        #   종류마다 **채운 칸 / 전체**를 여기서 세어 둔다 — 화면이 세면 그것도 셈이다.
        "families": [
            {"id": fid, "label": flab, "note": fnote,
             "rows": sum(1 for m in rows_meta if m["family"] == fid),
             "cells": sum(1 for c in cells if c["family"] == fid),
             "live": sum(1 for c in live if c["family"] == fid)}
            for fid, flab, fnote in FAMILIES
        ],
        "pairs": rows_meta,
        "lags": [{"id": i, "label": lab, "rows": k} for i, lab, k in LAGS]
                + [{"id": "ytd", "label": "연초", "rows": None}],
        "cells": cells,
    }, raw)


# ══ 쓰기 ══════════════════════════════════════════════════════════════════════

def write_compact(name: str, data: dict) -> dict:
    """쓰고 **되읽는다.** 보증(문서 표시 걷기·되읽기)은 `dump_macro_common.write` 것을
    그대로 쓰고 **서식만** 다르다.

    왜 `write()` 를 안 쓰나 — 그쪽은 `indent=1` 이고 이 덤프는 점이 39,750개다. 실측:

        indent=1  507,927 byte  (+ 윈도에서 줄바꿈이 CRLF 로 늘어 디스크 551,607)
        compact   248,900 byte  (49%)

    같은 수를 담고 **절반**이다. 소수 자리를 줄이기 전에 볼 곳이 서식이었다 — 자리를
    줄이면 수가 상하는데 서식은 상하지 않는다. (수준 3자리 · bp 1자리는 그대로 둔다.)
    ⚠ `indent=1` 을 쓰는 다른 18개 덤프의 `write()` 는 **건드리지 않았다** — 그쪽은
      사람이 diff 로 읽는 크기이고, 서식을 한꺼번에 바꾸면 그 18개의 diff 가 전부 터진다.
    """
    out = OUTDIR / f"{name}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    cleaned = scrub(data)
    text = json.dumps(cleaned, ensure_ascii=False, separators=(",", ":"))
    out.write_text(text, encoding="utf-8")
    back = json.loads(out.read_text(encoding="utf-8"))
    bad = assert_no_markdown(back)
    if bad:
        raise RuntimeError("화면에 설 글에 문서 표시가 남았다:\n  " + "\n  ".join(bad))
    print(f"[쓴 뒤 되읽음] public/data/{name}.json · 키 {len(back)} "
          f"· 원천 {len(back.get('sources', []))} · 못 쓴 것 {len(back.get('absent', []))} "
          f"· 문서 표시 0")
    return back


def main(do_write: bool) -> None:
    import dbro

    if not dbro.have_credentials():
        #   ★ 조용히 건너뛰지 않는다. 「자료가 없다」와 「접속 정보가 없다」는 다른 말이다.
        raise SystemExit(
            "BW_MYSQL_* 가 환경에 없다 — 원격 MariaDB 에 못 붙는다. 기본값으로 때우지 않는다.\n"
            "  이 덤프가 읽는 둘: bbg_data.timeseries(금리-한국) · sim_portfolio.credit_matrix"
        )

    govt, govt_raw = govt_block(dbro)
    matrix, matrix_raw = matrix_block(dbro)

    #   판정어의 근거 — 싣는 계열 **전부**의 1년 위치 분포.
    samples: list[float] = []
    for vals in govt_raw + matrix_raw:
        samples += positions(vals, RANGE_ROWS)

    live_cells = [c for c in matrix["cells"] if c["obs"] > 0]
    data = {
        **stamp(),
        "histRows": HIST_ROWS,
        "rangeRows": RANGE_ROWS,
        "govt": govt,
        "matrix": matrix,
        #   문턱은 여기 적지 않는다(`lib/curve.ts` 한 곳). 분포만 넘긴다.
        "pos": {
            "obs": len(samples),
            "series": len(govt_raw) + len(matrix_raw),
            "ecdf": ecdf(samples),
            "note": ("1년 레인지 안의 자리는 min-max 위치예요(순위 백분위가 아니에요). "
                     "균등분포가 아니라서 문턱이 가르는 날의 비율을 눈대중으로 잡을 수 "
                     "없어요 — 이 ECDF 가 그 비율의 근거예요."),
        },
        "sources": [
            {"id": "bbg_korea_rates", "file": f"{BBG_TABLE} (category={BBG_CATEGORY})",
             "rows": govt["rows"],
             "range": f"{govt['firstDate']}~{govt['dates'][-1] if govt['dates'] else ''}",
             "note": (f"읽기 전용 질의(03_data/collect/dbro.py). 테너 {len(GVSK)}개의 "
                      f"PX_LAST. 날짜 {govt['allDates']}개 중 최근 {len(govt['dates'])}개를 "
                      f"실었어요(약 3년).")},
            {"id": "credit_matrix", "file": CREDIT_TABLE, "rows": matrix["rows"],
             "range": f"{matrix['firstDate']}~{matrix['dates'][-1] if matrix['dates'] else ''}",
             "note": (f"읽기 전용 질의. bond_type {len(CODES)}종(CLAUDE.md 「우리가 보는 "
                      f"크레딧 — 여덟」) × 테너 {len(TENORS)}개. 날짜 {matrix['allDates']}개 중 "
                      f"최근 {len(matrix['dates'])}개. 종류 {len(FAMILIES)} × 레인 "
                      f"{len(CODES)} = {len(matrix['cells'])}칸 중 {len(live_cells)}칸.")},
            {"id": "mkt_irs_close", "file": IRS_TABLE, "rows": matrix["irsRows"],
             "range": f"{matrix['dates'][0]}~{matrix['dates'][-1]}" if matrix["dates"] else None,
             "note": (f"읽기 전용 질의. 본드스왑·퓨처스왑의 뺄 쪽. 테너 {len(IRS_COLS)}개가 "
                      f"credit_matrix 와 겹치고 그중 {len(BSW_TENORS)}개를 줄로 세움.")},
            {"id": "fut_implied", "file": matrix["futSource"], "rows": None,
             "range": f"{matrix['dates'][0]}~{matrix['dates'][-1]}" if matrix["dates"] else None,
             "note": (matrix["futWhy"] or
                      ("레거시 :8200. 선물 가격→내재금리 식이 흡수한 코드 쪽에 있어 "
                       "거기서 받음. 최종거래일에 월물이 바뀌어 수준에 계단."))},
        ],
        "absent": govt["overlaysSkipped"] + ([
            {"id": "pairs-empty",
             "label": "못 서는 칸",
             "reason": (f"종류 {len(FAMILIES)} × 레인 {len(CODES)} = "
                        f"{len(matrix['cells'])}칸 중 "
                        f"{len(matrix['cells']) - len(live_cells)}칸이 빔. 까닭은 칸마다 "
                        f"why. 통안채는 5년 이상이 없고 30년은 국고·공사채 둘뿐이며 "
                        f"국채선물은 국고채에만 있음. 0 이 아니라 못 잰 것.")},
        ] if len(live_cells) < len(matrix["cells"]) else []),
    }

    if not do_write:
        print(f"[재어만 봄] --write 를 주면 public/data/curve_hist.json 을 써요.")
        print(f"  govt   테너 {len(govt['tenors'])} · 날짜 {len(govt['dates'])} "
              f"({govt['dates'][0]}~{govt['dates'][-1]})")
        for t in govt["tenors"]:
            print(f"    {t['id']:<5} {t['now']} % · 전일 {t['changes']['d1']}bp "
                  f"· 1년자리 {None if not t['range1y'] else t['range1y']['pct']} · 점 {t['obs']}")
        for o in govt["overlays"]:
            print(f"    겹치기 {o['id']:<4} {o['label']:<7} 원함 {o['wanted']} "
                  f"→ 씀 {o['used']} (당김 {o['shiftDays']}일)")
        for s in govt["overlaysSkipped"]:
            print(f"    겹치기 ⛔ {s['id']} {s['label']}: {s['reason']}")
        print(f"  matrix 칸 {len(matrix['cells'])} (선 칸 {len(live_cells)}) "
              f"· 날짜 {len(matrix['dates'])} ({matrix['dates'][0]}~{matrix['dates'][-1]})")
        if matrix["futWhy"]:
            print(f"    ⛔ 퓨처스왑: {matrix['futWhy']}")
        for f in matrix["families"]:
            print(f"    [{f['id']:<10}] {f['label']:<5} 줄 {f['rows']} "
                  f"· 선 칸 {f['live']}/{f['cells']} — {f['note']}")
            for m in matrix["pairs"]:
                if m["family"] != f["id"]:
                    continue
                row = [c for c in matrix["cells"] if c["pair"] == m["id"]]
                got = [c["laneLabel"] for c in row if c["obs"] > 0]
                print(f"      {m['name']:<9} {len(got)}/{len(row)} — "
                      f"{' · '.join(got) or '없음'}")
        print(f"  pos    관측 {len(samples):,} · 계열 {len(govt_raw) + len(matrix_raw)}")
        return

    back = write_compact("curve_hist", data)
    out = WEB / "public" / "data" / "curve_hist.json"
    pts = sum(len(t["values"]) for t in back["govt"]["tenors"]) + sum(
        len(c["values"]) for c in back["matrix"]["cells"] if c["values"])
    print(f"  크기 {out.stat().st_size:,} byte · 점 {pts:,}개 "
          f"· govt 테너 {len(back['govt']['tenors'])} · matrix 선 칸 {len(live_cells)}")


if __name__ == "__main__":
    main("--write" in sys.argv)
