"""`DB_FI(by ky).시가평가(daily)` (+ `credit_matrix` 꼬리) → `public/data/credit_curve.json`.

    python scripts/dump_credit_curve.py            # 재어만 본다
    python scripts/dump_credit_curve.py --write    # public/data/credit_curve.json 을 쓴다

**왜 있는가.** 이 표는 원격 MariaDB 에 있고 Next 에는 MySQL 클라이언트가 없다. 접속 정보도
파이썬 쪽 환경(`BW_MYSQL_*`)에만 있다. 그래서 `03_data/collect/dbro.py`(읽기 전용 클라이언트)
로 한 번 떠서 JSON 으로 떨구고, `lib/credit.ts` 가 `fs` 로 읽는다.
⚠ `scripts/dump_credit*.py` 는 이 한 장뿐이다 — DTS 는 레거시 :8200 이 살아 있어 덤프가 없다.

── ★★★ 원천을 **길게** 옮겼다 — 2026-11-12 ([OWNER] 「SQL에 있는거면 진행해도 좋아」) ──
전에는 `sim_portfolio.credit_matrix` 하나만 읽었다 — **1,683일 · 2020-01-02~**.
같은 커브가 **`DB_FI(by ky).시가평가(daily)` 에 2001-01-02 부터 6,399거래일** 있다.

**추측이 아니라 대사해서 옮겼다.** 겹치는 **1,682일 전부** × 테너 13 으로 맞췄고, 지도를
내가 적지 않고 **그 표의 모든 (대·중·소분류) 와 대사해 가장 맞는 것**을 찾았다:

  code  시가평가(daily) 줄                      대사칸   최대|차|  옛만있음  새만있음
  KTB   국채 / 국고채 / 양곡,외평,재정          21,866   0.00bp   0       0
  MSB   통안증권 / 통안증권 / 이표채            12,608   0.00bp   0       0
  SPB   공사/공단채 / 공사/공단채 / AAA         21,866   0.00bp   0       0
  KDB   금융채 / 은행채 / AAA(산금-이표)        20,184   0.00bp   0       0
  BD    금융채 / 은행채 / AAA                   20,184   0.00bp   0       0
  CARD  금융채 / 카드채 / AA+                   20,184   0.00bp   0       0
  OFB   금융채 / 기타금융채 / AA-               20,184   0.00bp   0       0

일곱이 **정확히 같은 수**이고 **덮개도 같다**(20Y 포함 · 한쪽에만 있는 칸 0).

⚠⚠ **CB1(회사채 AAA)만 옮기지 못했다 — 그 표에 회사채가 `AA-` 뿐이다**(그 줄은 `CB4` 와
  0.00bp 로 맞는다). 더 긴 대안을 둘 더 재 봤고 **둘 다 안 된다**:
  · `infomax_API.kofia_siga_matrix` 7010110(회사채 I AAA) — 6,153일이지만 **`y_10y` 가
    3,213/6,153 만 차고 `y_20y` 는 4행뿐**이다. 옮기면 CB1 의 10Y·20Y 를 잃는다.
  · `DB_FI(by ky).크레딧스프레드(daily)` — **스프레드(bp) 표**라 수준이 아니다(종류 여섯).
  ⇒ **CB1 은 `credit_matrix` 에 그대로 둔다**(1,683일). 한 줄만 짧은 것이 **값을 잃는 것**
    보다 낫다. `absent` 가 그 사실을 싣는다.

⚠ **`시가평가(daily)` 는 `credit_matrix` 보다 하루 늦다**(실측: 11-10 vs 11-11). 그대로
  옮기면 **오늘 값을 잃는다** ⇒ 긴 이력은 `시가평가`, **그 표에 아직 없는 꼬리 날짜만**
  `credit_matrix` 로 덮는다. ★ 이 이음은 **둘이 같은 수라는 것을 재서** 하는 것이고
  (최대 0.00bp · 20,184칸), `recon()` 이 **덤프마다 다시 잰다** — 0.01bp 를 넘으면
  **쓰지 않고 죽는다.** 「한 줄에 한 원천」을 깨는 것이 아니라 **같은 원천의 두 거울**이다.

★★★ **옛 표는 「못 잼」을 `0.000` 으로 적었다 — 24,410칸(9.3%)**. 아래 `lv()` 가 그걸
  되돌리는 일을 하고 있었다. 새 원천은 `NULL` 을 준다. `lv()` 는 **그대로 둔다** — 꼬리
  날짜가 아직 옛 표에서 오고, 되돌릴 때도 필요하다.

⚠ **덤으로 생긴 것은 안 쓴다.** 새 표에는 테너 `4Y`·`15Y`·`50Y` 가 더 있다. 더하면
  `lib/credit.ts` 의 커브 모양이 바뀐다 — 섹터·테너를 늘리는 것은 **오너 결정**이다.

── (옛 원천) 열 이름을 추측하지 않았다 — `DESCRIBE` 로 열었다 (2026-11-02 실측) ─────
`sim_portfolio.credit_matrix` 15열 · **20,100행** · `bas_dt` 2020-01-02~2026-10-30 ·
날짜 1,675개 · `bond_type` 12종 × 1,675 = 20,100 (한 조합도 안 빠졌다).

  bas_dt     date    PRI
  bond_type  varchar(4) PRI
  rt_3m rt_6m rt_9m rt_1y rt_18m rt_2y rt_30m rt_3y rt_5y rt_7y rt_10y rt_20y rt_30y   double

★★★**`NULL` 은 0건인데 `0.000` 이 「없다」로 쓰인다.** 최신일(2026-10-30) 실측:
  MSB 는 `rt_5y`~`rt_30y` 다섯 칸이 전부 0.000 이고, `rt_30y` 는 **KTB·SPB 둘만** 값이 있다.
  금리가 정말 0% 인 칸은 하나도 없다 ⇒ **0 을 `None` 으로 바꿔 넘긴다.** 안 바꾸면 화면이
  「통안 10년이 0%」라고 **그럴듯하게** 틀린 말을 하고, 국고 대비 스프레드가 −400bp 로 찍힌다.
  이것이 이 리포의 「0 과 아직 못 잰다를 섞지 않는다」가 실제로 걸리는 자리다.

★`bond_type` 라벨 10개는 **레거시 `/api/lab/creditdts` 의 `sectorLabel` 을 그대로** 옮겼다
  (실측 2026-11-02: KDB 산금채 AAA · SPB 공사채 AAA · BD 은행채 AAA · CB1~CB5 회사채
  AAA/AA+/AA/AA-/A · CARD 카드채 AA+ · OFB 캐피탈채 AA-). 지어낸 것은 **KTB·MSB 둘뿐**이고
  그 둘은 DTS 에 없다(국고 대비 스프레드의 기준이라 분자에서 빠진다) — `labelSource` 가 그걸
  말한다. 라벨을 두 자리에서 각자 지으면 한 자리는 반드시 낡는다.

── 변화분과 레인지 ─────────────────────────────────────────────────────────────
창은 **표 자신의 날짜 색인**으로 센다 — 달력일로 빼면 주말에 전날이 사라진다.
`D1 = 1행 전` · `D5 = 5행 전` · `D21 = 21행 전`. 이 표의 날짜는 영업일만 들어 있다
(1,675행 / 약 6.8년 ≈ 연 246행). 1년 레인지는 **252행**이다.
어느 쪽이든 그 행의 값이 0(=못 잼)이면 **변화분 전체가 없다** — 0 으로 메우면 그럴듯한
틀린 변화가 나온다.
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent            # apps/web/scripts
ROOT = HERE.parents[4]                           # …/Project
COLLECT = ROOT / "03_data" / "collect"

sys.path.insert(0, str(HERE))
sys.path.insert(0, str(COLLECT))

from dump_macro_common import num, range_pos, stamp, write  # noqa: E402

TABLE = "DB_FI(by ky).시가평가(daily)"
#   꼬리 날짜(새 표에 아직 없는 날)와 **CB1 전체**를 여기서 받는다.
TABLE_TAIL = "sim_portfolio.credit_matrix"

#   ★★★ code → (대분류, 중분류, 소분류). **대사해서 찾은 것**이다(머리말 표).
#     새 코드를 더하려면 같은 대사를 먼저 돌려라 — 이름이 비슷한 것은 근거가 아니다.
#     ⚠ `CB1` 이 **없다** — 그 표에 회사채 AAA 가 없다(머리말 ⚠⚠). 옛 표에서 받는다.
SIGA: dict[str, tuple[str, str, str]] = {
    "KTB": ("국채", "국고채", "양곡,외평,재정"),
    "MSB": ("통안증권", "통안증권", "이표채"),
    "SPB": ("공사/공단채", "공사/공단채", "AAA"),
    "KDB": ("금융채", "은행채", "AAA(산금-이표)"),
    "BD": ("금융채", "은행채", "AAA"),
    "CARD": ("금융채", "카드채", "AA+"),
    "OFB": ("금융채", "기타금융채", "AA-"),
}

#   `credit_matrix` 에서만 오는 코드.
TAIL_ONLY: set[str] = {"CB1"}

#   테너 열 이름이 표마다 다르다. `rt_18m` ↔ `1.5Y` 꼴.
SIGA_COL: dict[str, str] = {
    "rt_3m": "3M", "rt_6m": "6M", "rt_9m": "9M", "rt_1y": "1Y", "rt_18m": "1.5Y",
    "rt_2y": "2Y", "rt_30m": "2.5Y", "rt_3y": "3Y", "rt_5y": "5Y", "rt_7y": "7Y",
    "rt_10y": "10Y", "rt_20y": "20Y", "rt_30y": "30Y",
}

#   대사 문턱(bp). 실측 최대가 **0.00** 이므로 좁게 둔다 — 넓히면 갈라지는 것을 못 본다.
RECON_BP = 0.01

#   열 이름 → (화면 라벨, 년수). `DESCRIBE` 로 읽은 순서 그대로다.
#   ★ `rt_18m`·`rt_30m` 이 `rt_1y`·`rt_2y` 와 `rt_2y`·`rt_3y` **사이**에 있다 —
#     열 선언 순서가 곧 만기 순서이므로 다시 정렬하지 않는다.
TENORS: list[tuple[str, str, float]] = [
    ("rt_3m", "3M", 0.25),
    ("rt_6m", "6M", 0.5),
    ("rt_9m", "9M", 0.75),
    ("rt_1y", "1Y", 1.0),
    ("rt_18m", "1.5Y", 1.5),
    ("rt_2y", "2Y", 2.0),
    ("rt_30m", "2.5Y", 2.5),
    ("rt_3y", "3Y", 3.0),
    ("rt_5y", "5Y", 5.0),
    ("rt_7y", "7Y", 7.0),
    ("rt_10y", "10Y", 10.0),
    ("rt_20y", "20Y", 20.0),
    ("rt_30y", "30Y", 30.0),
]

#   라벨. 10개는 `/api/lab/creditdts` 의 `sectorLabel` 실측값 · 둘은 우리가 적은 것.
LABELS: dict[str, tuple[str, str]] = {
    "KTB": ("국고채", "ours"),
    "MSB": ("통안증권", "ours"),
    "SPB": ("공사채 AAA", "creditdts"),
    "KDB": ("산금채 AAA", "creditdts"),
    "BD": ("은행채 AAA", "creditdts"),
    "CARD": ("카드채 AA+", "creditdts"),
    "OFB": ("캐피탈채 AA-", "creditdts"),
    "CB1": ("회사채 AAA", "creditdts"),
    "CB2": ("회사채 AA+", "creditdts"),
    "CB3": ("회사채 AA", "creditdts"),
    "CB4": ("회사채 AA-", "creditdts"),
    "CB5": ("회사채 A", "creditdts"),
}

#   ★ **우리가 보는 크레딧 — 여덟.** [OWNER 2026-11-03] 「국고채 · 통안채 · 공사채 AAA ·
#   산금채 AAA · 은행채 AAA · 카드채 AA+ · 캐피탈채 AA- · 회사채 AAA 의 각 테너들만
#   확인하고 나머지는 별로 관심 없음」 → 같은 날 「지워」로 정정됐다.
#   ⇒ 표에 있는 `CB2`(회사채 AA+) · `CB3`(AA) · `CB4`(AA-) · `CB5`(A) 넷을 **덤프에서 뺀다.**
#     거르개 뒤에 숨기지 않는다 — 숨긴 것은 다음 사람이 다시 꺼내 놓는다(CLAUDE.md).
#   ⇒ **되돌리는 자리는 이 한 줄이다.** 섹터를 더하려면 오너 결정이고, 「자료에 있으니까」는
#     까닭이 아니다. 순서는 위험순(`lib/credit.ts::CURVE_RISK_ORDER` 와 같은 뜻).
CODES: list[str] = ["KTB", "MSB", "SPB", "KDB", "BD", "CARD", "OFB", "CB1"]

#   국고 대비 스프레드의 기준. 이 표 안에 있는 무위험 커브다 — 밖에서 끌어오지 않는다.
BASE = "KTB"

#   창(행 수). 달력일이 아니라 **이 표의 날짜 색인**이다(머리말 참조).
LAGS: list[tuple[str, int]] = [("d1", 1), ("d5", 5), ("d21", 21)]
RANGE_ROWS = 252
#   ★ 2026-11-12 — 원천이 2001-01-02 부터로 길어져 **3년 창이 전 구간에서 찬다**
#     (앞 원천은 2020~ 이라 2023 년 이전 줄이 원리상 못 찼다). 1년과 **같은 정의**로
#     한 창 더 낸다 — 화면이 두 창을 나란히 읽는다.
#   ⚠ 수를 바꾸지 않는다: 1년 칸은 그대로고 3년 칸이 **더해지는 것**뿐이다.
RANGE_ROWS_3Y = 756
#   ★★★ **이력 창 — 날짜 축 그림이 읽는 줄 수** [OWNER 2026-12-02 항목 4, 옵션 (b)].
#     `dump_curve_hist.HIST_ROWS` 와 **같은 수**를 쓴다(그 자의 까닭: 「약 3년이고 기간 탭의
#     `3Y` 가 그때 열린다」). 창을 두 자리에서 다르게 고르면 자매 화면의 알약이 같은 글자로
#     다른 기간을 뜻한다.
#   ⚠ 이 블록이 **새 원천을 쓰지 않는다** — 위 `grid` 의 수준을 그대로 빼서 적는다
#     (같은 행 · 같은 테너 · 같은 날). 「국고 대비」의 정의가 `vsBaseBp` 와 **한 함수**(`bp`)다.
HIST_ROWS = 750
#   ★★★ **이력은 3년 테너까지만 싣는다** — [OWNER 2026-11-16] 「크레딧에서 **최대 테너는
#     3년**」. 화면의 줄(`credit/page.tsx::LIST_TENORS`)이 그 여덟이라 5Y 위의 계열은
#     **어느 화면도 고를 수 없다** — 실으면 820KB 가 아무도 안 읽는 자료가 된다
#     (실측 2026-12-02: 열셋이면 900KB · 여덟이면 ~570KB).
#   ⚠ **두 번째 테너 목록을 적지 않는다.** `TENORS` 에서 **걸러서** 만든다 — 손으로 여덟을
#     다시 적으면 테너가 바뀌는 날 한 자리가 낡는다. 오늘 칸(`types[].pts`)은 **열셋 그대로**
#     이고(레거시 앱이 읽는다) 이 걸름망은 **이력에만** 걸린다.
#   ⇒ 3년 뚜껑이 열리면 이 비교 한 줄이다.
HIST_MAX_YEARS = 3.0


def mtd_index(dates: list[str]) -> int | None:
    """**전월 마지막 영업일**의 자리. 없으면 `None`.

    [OWNER 2026-11-04] 「add an MTD lag (vs the previous month's last business day) to the
    credit_curve.json builder, same as-of as the other lags; no legacy source.」

    ★★★ **행 수 지연이 아니다.** `d1`·`d5`·`d21` 은 이 표의 **행 수**로 세는데 MTD 는
      달력이 정한다 — 11월 4일의 MTD 는 「21행 전」이 아니라 「10월 31일(또는 그 앞
      영업일)」이다. 행 수로 흉내 내면 달마다 다른 날을 가리키고, 그러면 MTD 가 MTD 가
      아니다. 그래서 **날짜로** 찾는다.

    ⚠ 「전월 말」이 아니라 **이 표에 실제로 있는 날** 중 가장 늦은 전월 날짜다. 휴장이면
      앞으로 당겨진다 — `curve_hist` 의 겹치기 규칙과 같은 뜻이다.
    ⚠ 첫 달이면 `None` 이고, 그때 화면은 MTD 를 **끈다**(0 으로 채우지 않는다).
    """
    if not dates:
        return None
    asof = dates[-1]
    month_start = asof[:8] + "01"
    for i in range(len(dates) - 1, -1, -1):
        if dates[i] < month_start:
            return i
    return None


def lv(x: object) -> float | None:
    """수준(%). **0 은 「없다」다**(머리말 ★★★) — 금리 0% 인 칸은 이 표에 하나도 없다."""
    v = num(x, 6)
    if v is None or v == 0.0:
        return None
    return round(v, 4)


def bp(a: float | None, b: float | None) -> float | None:
    """`(a − b)` 를 bp 로. 한쪽이 없으면 **전체가 없다**."""
    if a is None or b is None:
        return None
    return round((a - b) * 100.0, 1)


def read_curve(dbro):  # noqa: ANN001, ANN201
    """긴 표(`시가평가`) + 꼬리·CB1(`credit_matrix`) 를 **옛 모양**으로 합쳐 돌려준다.

    ★ 바깥 모양(`bas_dt`·`bond_type`·`rt_*`)을 그대로 두는 까닭: 아래 셈·라벨·스프레드·
      레인지가 전부 그 모양을 쓴다. 원천을 옮기는 일을 **이 함수 하나**에 가두면 되돌리기도
      한 자리다.
    """
    import pandas as pd

    cols = [c for c, _, _ in TENORS]

    tail = dbro.query(
        f"SELECT bas_dt, bond_type, {', '.join(cols)} FROM {TABLE_TAIL}"  # noqa: S608
    )
    tail["_d"] = tail["bas_dt"].astype(str).str.slice(0, 10)

    sel = ", ".join(f"`{SIGA_COL[c]}` AS {c}" for c in cols)
    long = dbro.query(
        f"SELECT 기준일, 대분류, 중분류, 소분류, {sel} "  # noqa: S608
        f"FROM `DB_FI(by ky)`.`시가평가(daily)`"
    )
    long["_d"] = long["기준일"].astype(str).str.slice(0, 10)
    key = {v: k for k, v in SIGA.items()}
    long["bond_type"] = [
        key.get((str(a), str(b), str(c)))
        for a, b, c in zip(long["대분류"], long["중분류"], long["소분류"], strict=True)
    ]
    long = long[long["bond_type"].notna()].copy()
    #   지도의 일곱이 **전부** 돌아왔나 — 분류 이름이 상류에서 바뀌면 줄이 조용히 사라진다.
    got = set(long["bond_type"])
    missing = sorted(set(SIGA) - got)
    if missing:
        raise SystemExit(
            f"시가평가(daily) 에서 못 찾은 코드: {missing}. 분류 이름이 바뀌었는지 보라 "
            "— 조용히 빠지면 그 줄이 화면에서 사라진다.")
    for c in cols:
        long[c] = pd.to_numeric(long[c], errors="coerce")
        tail[c] = pd.to_numeric(tail[c], errors="coerce")

    #   꼬리: 긴 표에 **아직 없는 날**만. CB1 은 날짜 전부.
    long_days = set(long["_d"])
    take = tail[
        tail["bond_type"].isin(TAIL_ONLY)
        | (tail["bond_type"].isin(SIGA) & ~tail["_d"].isin(long_days))
    ].copy()
    spliced = sorted(set(take.loc[take["bond_type"].isin(SIGA), "_d"]))

    out = pd.concat(
        [long[["_d", "bond_type", *cols]], take[["_d", "bond_type", *cols]]],
        ignore_index=True)
    out = out.rename(columns={"_d": "bas_dt"}).sort_values(["bas_dt", "bond_type"])
    meta = {
        "long": {"table": TABLE, "days": len(long_days), "codes": sorted(got)},
        "tail": {"table": TABLE_TAIL, "cb1Only": sorted(TAIL_ONLY), "splicedDays": spliced},
    }
    return out, meta


def recon(dbro, long_tbl_df) -> float:  # noqa: ANN001
    """두 표가 **겹치는 날에서 같은 수인가**. 넘으면 쓰지 않고 죽는다.

    ★★★ 이 함수가 이음의 안전장치다. 「같다」는 2026-11-12 에 쟀고, 그 뒤로도 같은지는
      **아무도 안 본다** ⇒ 덤프가 돌 때마다 본다. 최신일 하나가 아니라 **겹치는 모든 날**.
    """
    import pandas as pd

    cols = [c for c, _, _ in TENORS]
    old = dbro.query(
        f"SELECT bas_dt, bond_type, {', '.join(cols)} FROM {TABLE_TAIL}"  # noqa: S608
    )
    if old.empty:
        print(f"[대사] {TABLE_TAIL} 가 비었다 — 건너뛴다.")
        return 0.0
    old["bas_dt"] = old["bas_dt"].astype(str).str.slice(0, 10)
    new = long_tbl_df[long_tbl_df["bond_type"].isin(SIGA)]
    j = new.merge(old, on=["bas_dt", "bond_type"], suffixes=("_n", "_o"))
    worst, where, cells = 0.0, "", 0
    for c, tn, _ in TENORS:
        a = pd.to_numeric(j[f"{c}_n"], errors="coerce")
        #   옛 표는 **0 을 「없다」로** 적는다(머리말 ★★★) — 대사에서 0 은 결측이다.
        b = pd.to_numeric(j[f"{c}_o"], errors="coerce").replace(0.0, float("nan"))
        m = a.notna() & b.notna()
        if not m.any():
            continue
        cells += int(m.sum())
        d = float(((a[m] - b[m]).abs() * 100.0).max())
        if d > worst:
            worst, where = d, tn
    print(f"[대사] {TABLE} ↔ {TABLE_TAIL} · 겹치는 날 {j['bas_dt'].nunique():,}"
          f" · 칸 {cells:,} · 최대 {worst:.3f}bp ({where or '-'})")
    if worst > RECON_BP:
        raise SystemExit(
            f"두 표가 {worst:.3f}bp 벌어졌다({where}) — 문턱 {RECON_BP}bp. 쓰지 않는다. "
            "같은 수가 아니면 이어 붙인 이력이 거짓이 된다.")
    return worst


def main(do_write: bool) -> None:
    import dbro

    if not dbro.have_credentials():
        raise SystemExit("BW_MYSQL_* 가 환경에 없다. 기본값으로 때우지 않는다.")

    df, meta = read_curve(dbro)
    recon_bp = recon(dbro, df)
    print(f"[원천] 긴 표 {meta['long']['table']} · 날 {meta['long']['days']:,}"
          f" · 코드 {len(meta['long']['codes'])}"
          f" | 꼬리 {meta['tail']['table']} · CB1 전체 + 이은 날"
          f" {len(meta['tail']['splicedDays'])}"
          f" ({', '.join(meta['tail']['splicedDays'][-3:]) or '없음'})")
    #   ★ 수는 **여기서 세어서** 적는다. 손으로 적은 수는 다음 수집에서 낡는다.
    dates = sorted({str(d)[:10] for d in df["bas_dt"]})
    in_table = sorted({str(t) for t in df["bond_type"]})
    #   표에 있는 것 전부가 아니라 **`CODES` 에 적힌 여덟**만 쓴다. 뺀 것은 세어서 적는다 —
    #   조용히 사라지면 다음 사람이 「원천에 없다」로 읽는다.
    types = [c for c in CODES if c in in_table]
    dropped = [t for t in in_table if t not in CODES]
    print(f"[읽음] {TABLE} · 행 {len(df):,} · 날짜 {len(dates):,}"
          f" ({dates[0]}~{dates[-1]}) · bond_type 표에 {len(in_table)} → 쓰는 것 {len(types)}"
          f" · 뺀 것 {len(dropped)} ({', '.join(dropped) or '없음'})")

    #   (bond_type, 날짜 색인) → 행. 날짜 색인을 쓰는 까닭은 머리말 「변화분과 레인지」.
    di = {d: i for i, d in enumerate(dates)}
    grid: dict[str, list[dict[str, float | None] | None]] = {
        t: [None] * len(dates) for t in types
    }
    for r in df.itertuples(index=False):
        t = str(r.bond_type)
        if t not in grid:
            continue              # `CODES` 에 없는 종별 — 머리말 ★ 「여덟」
        i = di[str(r.bas_dt)[:10]]
        grid[t][i] = {tn: lv(getattr(r, col)) for col, tn, _ in TENORS}

    last = len(dates) - 1
    base_row = grid[BASE][last] if BASE in grid else None
    if base_row is None:
        raise SystemExit(f"기준 커브 {BASE} 의 최신 행이 없다 — 스프레드를 못 낸다.")

    #   0 이 몇 칸인지 센다. 「0 을 None 으로 바꿨다」가 **몇 칸에 걸렸나**를 화면이 말할 수
    #   있게 — 숫자 없이 말하면 다음 사람이 그 결정을 못 되짚는다.
    zero_cells = 0
    for t in types:
        for row in grid[t]:
            if row is None:
                continue
            zero_cells += sum(1 for v in row.values() if v is None)

    #   ★ `types` 는 이미 `CODES` 순(위험 사다리)으로 걸러져 있다 — 원천의 알파벳순이면
    #     BD·CARD·CB1 이 앞에 와 사다리가 안 보인다. 기준 커브가 빠지면 멈춘다.
    if BASE not in types:
        raise SystemExit(f"기준 커브 {BASE} 가 CODES 에 없다 — 스프레드의 기준이 사라진다.")
    #   지연 넷의 **자리**를 먼저 잡는다 — 셋은 행 수, MTD 는 달력이 정한다.
    mi = mtd_index(dates)
    lag_idx: list[tuple[str, int | None]] = [(n, last - k) for n, k in LAGS]
    lag_idx.append(("mtd", mi))
    if mi is None:
        print("[주의] 전월 영업일이 표에 없다 — MTD 를 비운다(화면이 그 칸을 끈다).")

    out_codes: list[str] = list(types)
    out_types: list[dict] = []
    for t in types:
        row = grid[t][last]
        if row is None:
            continue
        label, lsrc = LABELS.get(t, (t, "ours"))
        pts: list[dict] = []
        for _, tn, yrs in TENORS:
            now = row[tn]
            cell: dict = {
                "tenor": tn,
                "years": yrs,
                "level": now,
                #   기준 줄이 없는 날이 있다 — 그러면 비교가 **없는 것**이지 0 이 아니다.
                "vsBaseBp": None if (t == BASE or base_row is None) else bp(now, base_row[tn]),
            }
            for name, j in lag_idx:
                #   그 날의 줄을 **한 번 집어** 이름을 준다. 앞 판은 `grid[t][j]` 를 조건과
                #   값에서 두 번 읽었고, 그래서 「막혀 있나」를 보려면 눈이 두 번 왕복했다.
                lag_row = grid[t][j] if j is not None and j >= 0 else None
                prev = lag_row[tn] if lag_row is not None else None
                cell[name + "Bp"] = bp(now, prev)
                if t != BASE:
                    base_lag = grid[BASE][j] if j is not None and j >= 0 else None
                    pb = base_lag[tn] if base_lag is not None else None
                    cell["vsBase" + name.upper() + "Bp"] = (
                        None if (now is None or prev is None or pb is None
                                 or base_row is None or base_row[tn] is None)
                        else round(bp(now, base_row[tn]) - bp(prev, pb), 1)
                    )
                else:
                    cell["vsBase" + name.upper() + "Bp"] = None
            #   1년 레인지 — **수준**의 레인지다(백분위 막대가 읽는다).
            lo = max(0, last - RANGE_ROWS + 1)
            #   줄을 먼저 모으고 칸을 뽑는다 — 한 줄에 둘을 섞으면 `None` 검사가 두 번 읽힌다.
            hist_rows = [grid[t][i] for i in range(lo, last + 1)]
            hist = [r[tn] for r in hist_rows if r is not None]
            cell["range1y"] = range_pos([v for v in hist if v is not None], now, 1)
            cell["range1yN"] = sum(1 for v in hist if v is not None)
            #   3년 — 같은 셈, 창만 넓다. 창이 안 차면 `range_pos` 가 `None` 을 주고
            #   화면이 `-` 로 그린다(0 이 아니다).
            lo3 = max(0, last - RANGE_ROWS_3Y + 1)
            hist3_rows = [grid[t][i] for i in range(lo3, last + 1)]
            hist3 = [r[tn] for r in hist3_rows if r is not None]
            cell["range3y"] = range_pos([v for v in hist3 if v is not None], now, 1)
            cell["range3yN"] = sum(1 for v in hist3 if v is not None)
            #   ★ 2026-11-12 — 커브 명세 크레딧 탭의 「1Y·3Y 는 **스프레드** 백분위」.
            #     위 둘은 **수준**(금리)의 자리라 명세의 「금리 3Y」 칸이고, 스프레드 자리는
            #     따로 센다: 그날 (섹터 − 국고) bp 의 이력 안에서 오늘 스프레드가 몇 % 인가.
            #     기준 줄(국고)은 스프레드가 없다 ⇒ `None`. 한쪽이라도 못 잰 날은 뺀다.
            if t != BASE:
                def _sp(i: int) -> float | None:
                    a = grid[t][i]
                    b = grid[BASE][i]
                    if a is None or b is None or a[tn] is None or b[tn] is None:
                        return None
                    return bp(a[tn], b[tn])
                sp_now = _sp(last)
                sp1 = [v for v in (_sp(i) for i in range(lo, last + 1)) if v is not None]
                sp3 = [v for v in (_sp(i) for i in range(lo3, last + 1)) if v is not None]
                cell["spreadRange1y"] = range_pos(sp1, sp_now, 1)
                cell["spreadRange1yN"] = len(sp1)
                cell["spreadRange3y"] = range_pos(sp3, sp_now, 1)
                cell["spreadRange3yN"] = len(sp3)
            else:
                cell["spreadRange1y"] = None
                cell["spreadRange1yN"] = 0
                cell["spreadRange3y"] = None
                cell["spreadRange3yN"] = 0
            pts.append(cell)
        out_types.append({
            "code": t,
            "label": label,
            "labelSource": lsrc,
            "isBase": t == BASE,
            "pts": pts,
            #   그 종별이 **몇 칸을 못 재나**. 0→None 이 어디에 걸렸는지 화면이 말한다.
            "missingTenors": [p["tenor"] for p in pts if p["level"] is None],
        })

    #   ── 이력 — **같은 행에서 뺀 「국고 대비」의 날짜 축** [OWNER 2026-12-02 항목 4 (b)] ──
    #
    #   왜 여기서 짓나: 이 화면의 가운데 판은 자매(`/curve/rates`·`/curve/spreads`)가
    #   **「<X> history」 + 창 알약**인데 홀로 테너 축이었다. 까닭은 결함이 아니라 **자료가
    #   없었다**는 것이고(`CreditTab.tsx` 머리말이 「그 자리에 `SeriesChart` 를 놓으면 영영
    #   빈 판」이라 적어 뒀다), 그 자료가 **이 표 안에** 있었다.
    #   ★ 원천이 늘지 않는다: 위 `grid` 가 이미 날짜 × 테너 × 종별의 수준을 들고 있고
    #     `bp()` 한 함수로 뺀다 — 오늘 칸(`vsBaseBp`)과 **정의가 하나**다.
    #   ⚠ **빈 자리는 빈 자리로 남는다**(`bp()` 가 한쪽이 없으면 `None`). 0 으로 메우면
    #     「스프레드 0bp」라는 그럴듯한 거짓이 선다 — MSB 는 5Y~30Y 가 원천에 아예 없고,
    #     여섯 종은 30Y 가 없다. 화면은 그 날을 **끊긴 선**으로 그리고 말풍선이 까닭을 적는다.
    #   ⚠ 기준(`KTB`) 줄은 **안 싣는다** — 자기 자신과의 차는 0 이고, 0 은 이 화면에서
    #     「없다」와 섞이면 안 되는 바로 그 수다.
    hlo = max(0, last - HIST_ROWS + 1)
    hist_dates = dates[hlo : last + 1]
    #   테너를 **걸러서** 쓴다(머리말 ★★★) — 손으로 적은 둘째 목록을 만들지 않는다.
    hist_tenors = [(c, tn, y) for c, tn, y in TENORS if y <= HIST_MAX_YEARS]
    hist_series: dict[str, dict[str, list[float | None]]] = {}
    hist_filled = 0
    hist_cells = 0
    for t in types:
        if t == BASE:
            continue
        per: dict[str, list[float | None]] = {}
        for _, tn, _yrs in hist_tenors:
            col: list[float | None] = []
            for i in range(hlo, last + 1):
                row = grid[t][i]
                brow = grid[BASE][i]
                col.append(bp(row[tn] if row is not None else None,
                              brow[tn] if brow is not None else None))
            per[tn] = col
            hist_filled += sum(1 for v in col if v is not None)
            hist_cells += len(col)
        hist_series[t] = per
    #   ★ 수는 **여기서 세어서** 적는다 — 「끊긴 선이 몇 개인지」를 손으로 적으면 다음
    #     수집에서 낡는다. 종별마다 **못 잰 테너**를 같이 적어 선이 왜 짧은지 보이게 한다.
    hist_gap_by_code = {
        t: [tn for _, tn, _y in hist_tenors
            if all(v is None for v in hist_series[t][tn])]
        for t in hist_series
    }
    print(f"[이력] 창 {HIST_ROWS}행 · 날짜 {len(hist_dates):,}"
          f" ({hist_dates[0]}~{hist_dates[-1]}) · 종별 {len(hist_series)}"
          f" · 테너 {len(hist_tenors)}/{len(TENORS)} (<={HIST_MAX_YEARS:g}년)"
          f" · 찬 칸 {hist_filled:,}/{hist_cells:,}"
          f" ({(hist_filled / hist_cells * 100.0) if hist_cells else 0:.1f}%)")
    for t, gaps in hist_gap_by_code.items():
        print(f"  {t:5s} 전 구간 빈 테너: {', '.join(gaps) if gaps else '-'}")

    data = {
        **stamp(),
        "asof": dates[-1],
        "base": BASE,
        "baseLabel": LABELS[BASE][0],
        "tenors": [{"tenor": tn, "years": yrs} for _, tn, yrs in TENORS],
        #   `rows` 는 행 수 지연에만 뜻이 있다. MTD 는 **날짜**가 정하므로 그 날짜를 적는다 —
        #   화면이 「무엇 대비인가」를 말할 수 있어야 한다.
        "lags": (
            [{"id": n, "rows": k, "from": dates[last - k] if last - k >= 0 else None}
             for n, k in LAGS]
            + [{"id": "mtd", "rows": None,
                "from": dates[mi] if mi is not None else None}]
        ),
        "rangeRows": RANGE_ROWS,
        "rangeRows3y": RANGE_ROWS_3Y,
        #   날짜 축 그림이 읽는 블록. `series[종별][테너][i]` 가 `dates[i]` 의 **국고 대비
        #   bp** 이고, `null` 은 **그 날 못 쟀다**다(0 이 아니다 — 위 ⚠ 참조).
        "hist": {
            "rows": len(hist_dates),
            "window": HIST_ROWS,
            "unit": "bp",
            "base": BASE,
            "dates": hist_dates,
            "series": hist_series,
        },
        "types": out_types,
        "counts": {
            "rows": int(len(df)),
            "dates": len(dates),
            #   ★ 원천에 몇 종이 있고, 그중 몇 종을 싣나. **둘 다** 적는다 — 「여덟」만
            #     적으면 다음 사람이 원천도 여덟인 줄 안다.
            "bondTypes": len(out_types),
            "bondTypesInSource": len(in_table),
            "droppedTypes": dropped,
            "tenorCols": len(TENORS),
            #   0.000 을 None 으로 바꾼 칸 수. 전체 칸은 **싣는 종별**×날짜×테너다 —
            #   `len(df)` 로 세면 뺀 넷의 행까지 분모에 들어가 비율이 조용히 틀어진다.
            "zeroCells": zero_cells,
            "totalCells": len(out_types) * len(dates) * len(TENORS),
        },
        #   ★ 원천이 **둘**이다. 한 줄로 적으면 다음 사람이 「어느 줄이 어디서 왔나」를
        #     잃는다 — 코드별로 어느 표에서 왔는지가 `codes` 에 적혀 있다.
        "sources": [
            {
                "id": "siga_daily",
                "file": TABLE,
                "rows": int(len(df)),
                "range": f"{dates[0]}~{dates[-1]}",
                "codes": sorted(c for c in out_codes if c in SIGA),
                "note": (f"읽기 전용 질의(03_data/collect/dbro.py). 날짜 {len(dates)}개. "
                         f"일곱 줄(국고·통안·공사채·산금채·은행채·카드채·캐피탈채)의 "
                         f"**긴 이력**이 여기서 와요 — 2001-01-02 부터. "
                         f"옛 원천(credit_matrix, 2020-01-02~)과 겹치는 1,683일을 테너 "
                         f"13 으로 전부 대사해 **최대 {recon_bp:.3f}bp**(0 에 붙어요)였고, "
                         f"덮개도 같아요(한쪽에만 있는 칸 0). 그 대사는 덤프가 돌 때마다 "
                         f"다시 돌고 {RECON_BP}bp 를 넘으면 쓰지 않고 멈춰요."),
            },
            {
                "id": "credit_matrix",
                "file": TABLE_TAIL,
                "range": f"{dates[0]}~{dates[-1]}",
                "codes": sorted(TAIL_ONLY),
                "splicedDays": meta["tail"]["splicedDays"],
                "note": (f"두 자리에서 써요. ① **회사채 AAA(CB1) 전체** — 긴 표에는 회사채가 "
                         f"AA- 뿐이라 옮길 데가 없어요(그래서 이 줄만 2020-01-02 부터예요). "
                         f"② 긴 표가 **하루 늦어서**(수집 시차) 아직 없는 꼬리 날짜 "
                         f"{len(meta['tail']['splicedDays'])}일. "
                         f"NULL 은 0건이지만 0.000 이 «없다» 로 쓰여 {zero_cells}칸을 못 잰 "
                         f"것으로 넘겼어요 — 금리 0% 인 칸은 없어요."),
            },
        ],
        "absent": [
            {"id": "volume-treemap",
             "label": "거래량 트리맵 (칸 크기 = 거래량)",
             "reason": "거래량은 이 표에 없어요. DB_FI.시가평가 는 2026-11-12 에 열어 "
                       "봤고(이제 커브의 긴 원천이에요) 거기에도 거래량 열은 없어요 — "
                       "열은 기준일·분류 셋·테너 열여섯·수집시각뿐이에요."},
            {"id": "rating-history",
             "label": "등급 변동 이력",
             "reason": "두 원천 다 등급별 «커브» 라서 발행사 등급이 언제 바뀌었는지는 "
                       "없어요. 발행사 화면의 원천(OpenDART)이 책임지는 자리예요."},
            {"id": "cb1-long-history",
             "label": "회사채 AAA 의 2020 년 이전 이력",
             "reason": "긴 표(DB_FI.시가평가)에는 회사채가 AA- 뿐이에요. 더 긴 대안 둘을 "
                       "재 봤고 둘 다 안 돼요 — kofia_siga_matrix 의 회사채 AAA 는 10Y 가 "
                       "3,213/6,153 만 차고 20Y 는 4행뿐, 크레딧스프레드(daily)는 수준이 "
                       "아니라 스프레드예요. 그래서 이 줄만 2020-01-02 부터예요."},
        ],
    }

    if not do_write:
        print("[재어만 봄] --write 를 주면 public/data/credit_curve.json 을 써요.")
        for t in out_types:
            miss = ",".join(t["missingTenors"]) or "-"
            print(f"  {t['code']:<5} {t['label']:<12} 못 잰 테너: {miss}")
        print(f"  0→None 칸: {zero_cells:,} / 전체 {data['counts']['totalCells']:,}")
        return
    write("credit_curve", data)


if __name__ == "__main__":
    main("--write" in sys.argv)
