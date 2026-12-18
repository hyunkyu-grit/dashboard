# -*- coding: utf-8 -*-
"""ORDERBOOK — 호가 책을 짓는 공용 층. 덤프와 측정 하네스가 같은 이것을 쓴다.

★★★ **규칙을 다시 구현하지 않는다.** 최우선·동률·언크로스·락·TTL·나이밴드는
  `kbond_view` 에서, 지표물·차기지표물·통안 은어는 `kbond_live` 에서, 금리 복원은
  `enrich_kbond_quotes.restore` 에서 **들여온다**. 이 파일에 그 규칙의 사본이 있으면
  언젠가 갈라진다(이 리포가 되풀이해 앓은 병).

★★★ **민평은 T-1 이다.** 같은날 민평은 장 마감 뒤에 적재되므로 장중에 쓰면
  look-ahead 다. 실측 2026-11-24 10:55(M1):
    · `infomax.국고통_민평` 의 최신 `일자` = **2026-11-23** (= D−1). D 행이 없다.
    · `kbond.marketvalue` 의 `bonddate = D` 는 **D−1 종가**다 —
      `marketvalue[D] == 국고통_민평[D−1]` 이 89/89 동일·중위차 0.00bp 로
      세 날(11-20·11-23·11-24) 교차 확인됐다.
  ⇒ 그래서 표마다 **묻는 날짜가 다르다**:
      KTB  `국고통_민평`  WHERE 일자 = (D 보다 **엄격히 앞선** 최신 일자)
      MSB  `marketvalue`  WHERE bonddate = **D**        ← 그 값이 곧 D−1 종가다
  둘 다 가리키는 as-of 는 **같은 하루**이고 그것이 `mpRefDate` 다.

★ 민평은 **하루에 한 번** 읽고 캐시한다(`mp_cache/`). 1분 덤프가 매번 SQL 을 치면
  하루 540번이 된다.
"""
from __future__ import annotations

import collections
import json
import os
import re
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd

#  리포 **밖** 레인 둘. 글자로 박으면 그 PC 에서만 돈다 — 그래서 센다.
#    · `ARGUS_PROJECT_DIR` 이 있으면 그것이 이긴다(리포를 딴 데 둔 사람 몫).
#    · 없으면 이 파일 자리에서 센다 — 리포가 `<Project>/02_apps/<이름>` 에
#      있다는 이 리포의 전제이고, 덤프들의 `HERE.parents[4]` 와 같은 셈이다.
_PROJECT = Path(os.environ.get("ARGUS_PROJECT_DIR")
                or Path(__file__).resolve().parents[5])
KBOND = _PROJECT / "02_apps" / "kbond"
COLLECT = _PROJECT / "03_data" / "collect"
for _p in (KBOND, COLLECT):
    if str(_p) not in sys.path:
        sys.path.insert(0, str(_p))

_CWD = os.getcwd()
os.chdir(KBOND)                      # 두 모듈이 상대 경로로 사전을 읽는다
try:
    import parse_kbond_logs as P     # noqa: E402
    import enrich_kbond_quotes as E  # noqa: E402
    import kbond_view as V           # noqa: E402
finally:
    os.chdir(_CWD)

import dbro                          # noqa: E402

CACHE = Path(__file__).resolve().parent / "mp_cache"

#: 잔존 칸 — `kbond_view.BUCKETS` 와 **같은 경계**를 쓴다(한 화면이 두 축을 말하면 안 된다).
BUCKETS: list[tuple[float, float, str]] = [
    (0.0, 1.0, "<1Y"), (1.0, 2.0, "1-2Y"), (2.0, 3.0, "2-3Y"),
    (3.0, 5.0, "3-5Y"), (5.0, 10.0, "5-10Y"), (10.0, 99.0, ">10Y"),
]
BUCKET_LABELS = [b[2] for b in BUCKETS]

#: 묶음 판정은 `Sector` 로 한다 — 파서 스키마에 ISIN 칸이 없다.
KTB_SECTORS = ("국고", "국고이자채")
MSB_SECTORS = ("통안",)

#: 흐름의 최소 요건 — 이보다 얇으면 `shift` 를 내지 않는다.
SHIFT_MIN_QUOTES = 3
SHIFT_MIN_DEALERS = 2

#: **잡음 띠** — 이 안의 차이는 뜻이 없다. [실측 2026-11-24 M3]
#: 자의 오차가 `<1Y` 를 뺀 MAE **0.92bp**(보간 없는 칸만 0.76 · 전 칸 1.24)이므로
#: 1bp 안쪽을 「싸다/비싸다」로 칠하면 **자기 오차를 신호로 칠하는 것**이 된다.
NOISE_BP = 1.0

#: 「눈에 띄게 싸다」의 문턱 — 거르개 줄의 수가 이것으로 센다.
#: 실측: 살아 있는 매도 중 +1bp 넘는 것 1.9% · **+2bp 넘는 것 0.9%**(한 시점 0.15건).
CHEAP_BP = 2.0

#: 흐름을 **붙들고 있는** 최대 시간(초). 그 뒤로는 `null` 이다.
#: 까닭: 조용한 구간이 거의 전부 점심(12시대 커버리지 0.7%)이고 그 한 시간을 넘겨
#: 묵은 흐름을 들고 있으면 「지금」이라 적을 수 없다.
HOLD_MAX_SEC = 3600

#: 복원 실패 문턱은 enrich 의 것을 그대로 쓴다(25bp).
MAX_DIFF = E.MAX_DIFF

_RE_TEL = re.compile(r"(?<!\d)(?:0\d{1,2}[-.\s]?)?\d{3,4}[-.\s]?\d{4}(?!\d)")


def bucket_of(ttm: float | None) -> str | None:
    if ttm is None or not np.isfinite(ttm) or ttm <= 0:
        return None
    for lo, hi, nm in BUCKETS:
        if lo <= ttm < hi:
            return nm
    return None


# ───────────────────────────────────────────────────────── 1. 원문 → 파싱 레코드
def _groups_for(day: str) -> dict[str, list[str]]:
    """그 날 라이브 폴더에 있는 (방 -> 파일들). `day` 는 'YYYYMMDD'."""
    out: dict[str, list[str]] = collections.defaultdict(list)
    for p in Path(P.SRC_DIR).iterdir():
        if not p.is_file() or p.suffix.lower() not in P.EXTS:
            continue
        room, date = P.file_meta(p)
        room = next((r for r in P.ROOMS if r in str(room)), None)
        if room and date == day:
            out[room].append(str(p))
    return out


def _from_sql(room: str, ymd: str) -> pd.DataFrame:
    """로그 파일이 없는 방을 SQL `rawdata` 로 메운다 — **같은 `extract()` 를 지난다.**

    ★ 왜 필요한가: 블커본드 로그가 라이브 폴더에 **2026-11-20 이후 없다**(실측).
      그 방이 KTB 호가의 절반이라 없으면 화면이 비어 선다.
    ★ `rawdata` 는 머리말(`발언자 (HH:MM:SS) : 본문`)을 **포함한** 한 줄이고 한 칸에
      여러 메시지가 붙어 있기도 하다 ⇒ 줄바꿈으로 이어 `split_messages` 에 넘긴다.
      파서가 쓰는 그 함수라 머리말 규약·이어붙임이 **한 벌**이다.
    ⚠ `rawdata` 는 **여기서만** 산다 — 산출물 JSON 에 넣지 않는다.
    """
    day = f"{ymd[:4]}-{ymd[4:6]}-{ymd[6:]}"
    q = ("SELECT deal_time, rawdata FROM kbond.`채권_%s` "
         "WHERE deal_date = :d ORDER BY deal_time" % room)
    df = dbro.query(q, {"d": day})
    if not len(df):
        return pd.DataFrame()
    text = "\n".join(str(x) for x in df["rawdata"].tolist() if x)
    seen, near, rows = set(), set(), []
    for sender, tm, body in P.split_messages(text):
        if not body or P.RE_NOISE.match(body):
            continue
        key = (sender, tm, body)
        if key in seen:
            continue
        try:
            h, m, s = tm.split(":")
            sec = int(h) * 3600 + int(m) * 60 + int(s)
        except Exception:                                    # noqa: BLE001
            sec = None
        if sec is not None:
            if any((sender, body, sec + o) in near for o in (-1, 0, 1)):
                continue
            near.add((sender, body, sec))
        seen.add(key)
        rec = {"Date": ymd, "Time": tm, "Room": room, "Sender": sender,
               "SenderKey": P.sender_key(sender), "Message": body,
               "SourceFile": f"sql:kbond.채권_{room}"}
        rec.update(P.extract(body, ymd))
        rows.append(rec)
    return pd.DataFrame(rows)


def parse_day(ymd: str) -> tuple[pd.DataFrame, dict, dict]:
    """그 날 두 방을 파싱한다. 로그가 없는 방은 SQL 로 메운다.

    돌려주는 것: (레코드, 방별 정보, 파싱 통계)
    """
    t0 = time.time()
    g = _groups_for(ymd)
    frames, rooms, n_raw = [], {}, 0
    for room in P.ROOMS:
        if room in g:
            _r, _d, nr, _nn, rr = P.parse_group((room, ymd, g[room]))
            d = pd.DataFrame([x for x in rr if "_error" not in x])
            n_raw += nr
            src = "log"
        else:
            d = _from_sql(room, ymd)
            n_raw += len(d)
            src = "sql" if len(d) else None
        if len(d):
            frames.append(d)
        rooms[room] = {
            "name": room, "source": src, "nMsg": int(len(d)),
            "lastTime": (str(d["Time"].max()) if len(d) else None),
        }
    df = pd.concat(frames, ignore_index=True) if frames else pd.DataFrame()
    stats = {"nRaw": int(n_raw), "nRecord": int(len(df)),
             "elapsedMs": int((time.time() - t0) * 1000)}
    return df, rooms, stats


# ───────────────────────────────────────────────────────── 2. 민평 (T-1) · 마스터
def _mp_ref_date(day: str) -> str:
    """D 보다 **엄격히 앞선** 최신 `국고통_민평` 일자. 그것이 `mpRefDate` 다."""
    r = dbro.query("SELECT MAX(DATE(일자)) d FROM infomax.`국고통_민평` WHERE 일자 < :d",
                   {"d": day})
    return str(r["d"].iloc[0])[:10]


def load_refs(day: str, use_cache: bool = True) -> dict:
    """하루치 민평·마스터. `day` 는 'YYYY-MM-DD'. 캐시에 있으면 SQL 을 안 친다."""
    CACHE.mkdir(exist_ok=True)
    f = CACHE / f"refs_{day}.json"
    if use_cache and f.exists():
        return json.loads(f.read_text(encoding="utf-8"))

    ref = _mp_ref_date(day)
    #  KTB — 지표코드 -> ISIN, ISIN -> (민평 T-1, 만기)
    #   ★★★ 코드→ISIN 은 **셋을 합친다** (2026-11-26 D1).
    #     옛 `ontherun_schedule` **하나**로 지었더니 그 표가 2026-09-10 에서 멈춘 뒤
    #     새 지표 `26-12`·`26-13` 을 **아예 못 풀었다**(그 표에 0건).
    #     실측: 발행정보(493) + KRX지표(161) + 옛 표(223) = 555코드 · **ISIN 어긋남 0**.
    #   ⚠ 옛 표를 안 지운다 — 2001~02년 코드 **60개**가 거기에만 있다(역사 꼬리).
    #   ⚠ `국채_발행정보.종목명` 은 **맨 코드**(`26-12`)다. `(26-12)` 를 뽑으려 들면 0건이
    #     나오고 「없다」로 읽힌다 — 한 번 그렇게 헛짚었다.
    otr = dbro.query("SELECT DISTINCT 종목명, 표준코드 FROM infomax.ontherun_schedule")
    otr["code"] = otr["종목명"].str.extract(r"[(](\d{2}-\d{1,2})[)]")[0]
    otr = otr.dropna(subset=["code"])
    code2isin = {str(c): str(i) for c, i in zip(otr["code"].tolist(),
                                                otr["표준코드"].tolist())}
    mst = dbro.query("SELECT 표준코드, 종목명, 만기일 FROM infomax.`국채_발행정보`")
    code2isin.update({str(c).strip(): str(i)
                      for c, i in zip(mst["종목명"].tolist(), mst["표준코드"].tolist())
                      if str(c).strip()})
    krx = dbro.query("SELECT DISTINCT itm_nm, isin FROM kbond.krx_main_bond "
                     "WHERE itm_nm IS NOT NULL AND isin IS NOT NULL")
    code2isin.update({str(c).strip(): str(i)
                      for c, i in zip(krx["itm_nm"].tolist(), krx["isin"].tolist())})
    isin2mat = {str(a): str(b)[:10] for a, b in zip(mst["표준코드"].tolist(),
                                                    mst["만기일"].tolist())}
    isin2name = {str(a): str(b) for a, b in zip(mst["표준코드"].tolist(),
                                                mst["종목명"].tolist())}
    g = dbro.query("SELECT 종목코드 c, 민평 v FROM infomax.`국고통_민평` "
                   "WHERE DATE(일자) = :d", {"d": ref})
    ktb_mp = {str(a): float(b) for a, b in zip(g["c"].tolist(),
                                               pd.to_numeric(g["v"], errors="coerce").tolist())
              if pd.notna(b)}
    #  MSB — 마스터 + 민평. `bonddate = day` 가 곧 D−1 종가다(머리말 참조).
    ms = dbro.query("SELECT 표준코드, 종목명, 발행일, 만기일, 인포맥스소분류 "
                    "FROM infomax.`통안채_발행정보`")
    mv = dbro.query("SELECT isin c, estyld v FROM kbond.marketvalue "
                    "WHERE bonddate = :d AND estcompgb='3사평균' AND isin LIKE 'KR31%'",
                    {"d": day})
    msb_mp = {str(a): float(b) for a, b in zip(mv["c"].tolist(),
                                               pd.to_numeric(mv["v"], errors="coerce").tolist())
              if pd.notna(b)}
    out = {
        "day": day, "mpRefDate": ref,
        "mpSource": {"ktb": f"infomax.국고통_민평@{ref}",
                     "msb": f"kbond.marketvalue:3사평균@{day}(=T-1 종가)"},
        "code2isin": code2isin, "isin2mat": isin2mat, "isin2name": isin2name,
        "ktbMp": ktb_mp, "msbMp": msb_mp,
        "msbMaster": [{"isin": str(r.표준코드), "name": str(r.종목명),
                       "mat": str(r.만기일)[:10], "kind": str(r.인포맥스소분류),
                       "issued": str(r.발행일)[:10]} for r in ms.itertuples()],
    }
    f.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    return out


def bench_pairs(day: str) -> list[dict]:
    """테너마다 **지표물과 그 직전 지표물** — `ontherun_schedule` 의 지표지정 이력에서.

    ★★★ `kbond_live` 의 `nextbench` 를 쓰지 않는다. 저쪽은 「**차기**(만기가 더 긴 최신
      경쟁입찰 종목)」이고 우리가 적어야 하는 것은 「**직전**(그 테너의 지표지정을 바로
      앞서 들고 있던 종목)」이다 — 뜻이 반대다.
    ★ 실측 2026-11-20: 만기 일곱(2·3·5·10·20·30·50년) 전부 직전이 있다
      (예: 3년 지표 `26-5`(2026-06-10 지정) ← 직전 `25-10`(2025-12-10)).
    ★ 통안은 그 표에 없다 — `통안채_발행정보` 의 `인포맥스소분류` 별 발행일 내림차순
      rank0 = 지표 · rank1 = 직전(라이브 엔진의 사다리와 같은 규칙).
    """
    #   ★★★ **KRX 지표종목 지정 이력**에서 읽는다 (2026-11-26 D1).
    #     앞 판은 `infomax.ontherun_schedule` 이었고 그 표가 **2026-09-10 에서 멈췄다.**
    #     그 뒤 KRX 가 10-01·10-15·**11-19** 에 지정했는데 한 줄도 안 들어왔다 ⇒
    #     화면이 **3Y·10Y 에서 «직전»을 «지표»라고 적고 있었다**(3Y 26-5↔참 26-12 ·
    #     10Y 26-6↔참 26-13). 가장 많이 보는 두 테너였다.
    #   ★ `kbond.krx_main_bond` 가 **원본**이다 — 거울 둘(`DB_FI(by ky)`·`Mirae_DB_통합`)이
    #     같은 162줄이고 지시대로 원본을 쓴다.
    #   ★ 뜻: `sec` 별 `date` 내림차순 **rank0 = 지표 · rank1 = 직전**. `main_yn` 은 「지금
    #     지표인가」이고 `ma_sec` 은 **직전이 아니다**(5Y·20Y 에서 제 코드와 같다) — 안 쓴다.
    #   ⚠ 「묵었나」를 날짜로만 보면 이 표도 7일이라 조용해 보인다. 지표지정은 **이벤트**라
    #     박자가 다르다 — `apps/web/lib/tables.json` 에 그렇게 적어 뒀다.
    d = dbro.query(
        "SELECT `date`, sec, itm_nm FROM kbond.krx_main_bond "
        #   ★ `main_yn='Y'` 가 **산 지표**다. 안 거르면 2024-12-10 에서 멈춘 옛 라벨
        #     여섯(1Y·4Y·6Y·7Y·8Y·15Y)이 같이 서서 테너가 7 → 13 이 된다(실측).
        #     그리고 테너마다 Y 가 **딱 둘**이라 그대로 「지표 + 직전」이 된다.
        "WHERE main_yn = 'Y' AND itm_nm IS NOT NULL AND sec IS NOT NULL "
        "AND `date` <= :d ORDER BY sec, `date`", {"d": day})
    d = d[d["sec"].astype(str).str.match(r"^\d+(?:\.\d+)?Y$", na=False)].copy()
    d["code"] = d["itm_nm"].astype(str).str.strip()
    out: list[dict] = []
    for sec, g in d.groupby("sec"):
        g = g.sort_values("date")
        out.append({"group": "KTB", "tenor": float(str(sec).rstrip("Y")),
                    "tenorLabel": f"{float(str(sec).rstrip('Y')):g}Y",
                    #  ★ `resolve()` 의 `short` 와 **같은 자**를 지난다 — 코드 표기의
                    #    정규형은 `_norm_code()` 하나다. 양쪽을 다 먹여야 KRX 가 어느 날
                    #    `26-05` 로 적어도 두 줄로 갈라지지 않는다.
                    "bm": _norm_code(str(g["code"].iloc[-1])),
                    "prev": (_norm_code(str(g["code"].iloc[-2])) if len(g) >= 2 else None)})
    m = dbro.query("SELECT 표준코드, 종목명, 발행일, 만기일, 인포맥스소분류 "
                   "FROM infomax.`통안채_발행정보` WHERE 발행일 <= :d", {"d": day})
    for kind, g in m.groupby("인포맥스소분류"):
        g = g.sort_values("발행일", ascending=False)
        lab = str(kind).replace(".0", "")
        out.append({"group": "MSB", "tenor": float(str(kind).replace("Y", "")),
                    "tenorLabel": f"MSB {lab}",
                    # ★ 코드 표기를 `resolve()` 와 **같은 자로** 만든다 — 저쪽은 만기일에서
                    #   세기를 뗀 `28-10-02` 꼴이다(line 330). 전체 날짜로 적었다가 같은
                    #   ISIN 이 `2028-10-02` 와 `28-10-02` **두 줄**로 섰다(실측 11-24).
                    "bm": str(g["만기일"].iloc[0])[2:10],
                    "prev": (str(g["만기일"].iloc[1])[2:10] if len(g) > 1 else None)})
    out.sort(key=lambda r: (r["group"] != "KTB", r["tenor"]))
    return out


def _norm_code(c: str) -> str:
    try:
        a, b = str(c).split("-")
        return f"{int(a):02d}-{int(b)}"
    except Exception:                                        # noqa: BLE001
        return str(c)


# ───────────────────────────────────────────────── 3. 종목 해석 + 금리 복원
def resolve(df: pd.DataFrame, refs: dict, day: str) -> pd.DataFrame:
    """KTB·MSB 만 남기고 종목·만기·민평(T-1)·복원금리를 붙인다."""
    if not len(df):
        return df
    keep = df["Sector"].isin(KTB_SECTORS + MSB_SECTORS)
    d = df[keep].copy()
    if not len(d):
        return d
    d["group"] = np.where(d["Sector"].isin(KTB_SECTORS), "KTB", "MSB")

    #  MSB 코드 — enrich 의 은어 사다리를 그대로 쓴다
    msb_mst = pd.DataFrame(refs["msbMaster"]).rename(
        columns={"isin": "표준코드", "name": "종목명", "mat": "만기일",
                 "kind": "인포맥스소분류", "issued": "발행일"})
    if len(msb_mst):
        msb_mst["발행일"] = pd.to_datetime(msb_mst["발행일"])
        msb_mst["만기일"] = pd.to_datetime(msb_mst["만기일"])
    mp_df = pd.DataFrame({"일자": pd.Timestamp(day), "종목코드": list(refs["msbMp"]),
                          "민평": list(refs["msbMp"].values())})
    tmp = d.copy()
    tmp["Date"] = pd.Timestamp(day)
    try:
        msb_isin, msb_src, _ = E.msb_join(tmp, msb_mst, mp_df)
    except Exception:                                        # noqa: BLE001
        msb_isin = pd.Series([None] * len(d), index=d.index)
        msb_src = pd.Series([None] * len(d), index=d.index)
    msb_mat = {r["isin"]: r["mat"] for r in refs["msbMaster"]}
    msb_name = {r["isin"]: r["name"] for r in refs["msbMaster"]}

    isin, mat, name, short = [], [], [], []
    for i in d.index:
        if d.at[i, "group"] == "KTB":
            bc = d.at[i, "BondCode"]
            ii = refs["code2isin"].get(_norm_code(bc)) if pd.notna(bc) else None
            isin.append(ii)
            mat.append(refs["isin2mat"].get(ii) if ii else None)
            name.append(refs["isin2name"].get(ii) if ii else (str(bc) if pd.notna(bc) else None))
            #  ★★★ **조회만 정규화하면 안 된다** — 저장하는 표기도 같은 자를 지나야 한다.
            #    원문은 `26-05` 로도 `26-5` 로도 온다. ISIN 은 `_norm_code()` 를 지나 맞게
            #    붙는데 `short` 를 원문 그대로 두면 `bench_pairs()`(KRX `itm_nm` = `26-5`)와
            #    열쇠가 갈려 `dump_orderbook` 의 `static_codes` 걸름망을 빠져나가고
            #    **같은 채권이 issues 에 두 줄로 선다**(실측 2026-12-01 `KR103501GG62`).
            short.append(_norm_code(str(bc)) if pd.notna(bc) else None)
        else:
            ii = msb_isin.get(i) if hasattr(msb_isin, "get") else None
            ii = ii if (ii is not None and pd.notna(ii)) else None
            isin.append(ii)
            mat.append(msb_mat.get(ii) if ii else None)
            name.append(msb_name.get(ii) if ii else None)
            short.append(msb_mat.get(ii)[2:] if ii and msb_mat.get(ii) else None)
    d["isin"], d["mat"], d["name"], d["short"] = isin, mat, name, short
    d["msbSource"] = [msb_src.get(i) if hasattr(msb_src, "get") else None for i in d.index]

    #  민평 T-1
    d["mp"] = [
        (refs["ktbMp"].get(x) if g == "KTB" else refs["msbMp"].get(x)) if x else None
        for x, g in zip(d["isin"], d["group"])
    ]
    d["mp"] = pd.to_numeric(d["mp"], errors="coerce")

    #  금리 — 문면 절대금리가 있으면 그것, 없으면 축약호가를 민평으로 복원
    y = pd.to_numeric(d["AbsYield"], errors="coerce")
    cand = d["QuoteRaw"].notna() & d["mp"].notna() & y.isna()
    d["method"] = None
    if int(cand.sum()):
        ry, rm = E.restore(d.loc[cand, "QuoteRaw"], d.loc[cand, "mp"])
        y.loc[cand] = np.asarray(ry, dtype="float64")
        d.loc[cand, "method"] = np.asarray(rm, dtype=object)
    d["y"] = y

    #  잔존 · 칸
    mt = pd.to_datetime(pd.Series(list(d["mat"]), index=d.index), errors="coerce")
    d["ttm"] = (mt - pd.Timestamp(day)).dt.days / 365.25
    d["bucket"] = [bucket_of(t) for t in d["ttm"]]
    d["sec"] = (d["Time"].str.slice(0, 2).astype(int) * 3600
                + d["Time"].str.slice(3, 5).astype(int) * 60
                + d["Time"].str.slice(6, 8).astype(int))

    #  행 종류 — 순위에 드는 것은 `quote` 뿐이다
    lvl_clue = d["QuoteRaw"].notna() | d["AbsYield"].notna() | d["SpreadValue"].notna()
    kind = []
    for i in d.index:
        mt_ = d.at[i, "MsgType"]
        if mt_ == "AXE":
            kind.append("axe")
        elif mt_ == "INQUIRY" or bool(d.at[i, "IsInquiry"]):
            kind.append("inquiry")
        elif mt_ != "QUOTE":
            kind.append("other")
        elif bool(d.at[i, "AtMP"]):
            kind.append("atMp")
        elif not bool(lvl_clue.at[i]) or pd.isna(d.at[i, "y"]):
            kind.append("noLevel")
        else:
            kind.append("quote")
    d["kind"] = kind
    d["dev"] = np.where(d["y"].notna() & d["mp"].notna(), (d["y"] - d["mp"]) * 100, np.nan)
    return d


# ────────────────────────────────────────────────────────── 4. 흐름(shift) · cheap
def _latest_per_dealer_issue(w: pd.DataFrame) -> pd.DataFrame:
    """창 안에서 (딜러, 종목) 마다 **마지막 한 건**만 남긴다."""
    if not len(w):
        return w
    return w.sort_values("sec").groupby(["Broker", "isin"], as_index=False).tail(1)


def shift_table(q: pd.DataFrame, at_sec: int, window_s: int) -> dict[str, dict]:
    """칸별 흐름(bp). `bucket` -> {shiftBp, source, dispersionBp, nQuote, nDealer}.

    자격: 창 안에 살아 있고 `dev` 가 있는 `quote` 행. (딜러,종목) 마지막 한 건.
    최소: 호가 3건 · 딜러 2곳. 모자라면 ① 이웃 칸 보간 ② 커브 전체 한 값 ③ null.
    """
    live = q[(q["kind"] == "quote") & q["dev"].notna()
             & (q["sec"] <= at_sec) & (q["sec"] > at_sec - window_s)]
    live = _latest_per_dealer_issue(live)
    raw: dict[str, dict] = {}
    for b in BUCKET_LABELS:
        g = live[live["bucket"] == b]
        nq, nd = len(g), g["Broker"].nunique()
        if nq >= SHIFT_MIN_QUOTES and nd >= SHIFT_MIN_DEALERS:
            raw[b] = {"shiftBp": round(float(np.median(g["dev"])), 2),
                      "shiftSource": "bucket",
                      "dispersionBp": (round(float(g.groupby("Broker")["dev"].median().std(ddof=1)), 2)
                                       if nd >= 2 else None),
                      "nQuote": int(nq), "nDealer": int(nd)}
        else:
            raw[b] = {"shiftBp": None, "shiftSource": None, "dispersionBp": None,
                      "nQuote": int(nq), "nDealer": int(nd)}
    #  ★★★ **`<1Y` 는 보간을 받지 않는다** [2026-11-24 결정].
    #    실측: 그 칸은 온 종일 호가가 0~5건이라 흐름이 **늘 보간**이고, 15:30 오차가
    #    MAE **5.28bp**(n=4)였다 — 다른 칸은 0.68~1.30 이다. 못 보는 칸에 5bp 짜리
    #    수를 「합의」라 적으면 **아무도 검산할 수 없는 자리에서 틀린다**.
    #    ⇒ 줄은 화면에 남고 값만 빈다.
    _no_fallback = {"<1Y"}
    #  ① 이웃 칸 보간 — 칸 중앙 잔존으로 선형
    mids = {b[2]: (b[0] + min(b[1], 30.0)) / 2 for b in BUCKETS}
    known = [(mids[b], raw[b]["shiftBp"]) for b in BUCKET_LABELS
             if raw[b]["shiftBp"] is not None]
    if len(known) >= 2:
        xs = np.array([k[0] for k in known]); ys = np.array([k[1] for k in known])
        for b in BUCKET_LABELS:
            if raw[b]["shiftBp"] is None and b not in _no_fallback:
                raw[b]["shiftBp"] = round(float(np.interp(mids[b], xs, ys)), 2)
                raw[b]["shiftSource"] = "interp"
    #  ② 커브 전체 한 값
    if len(known) == 1:
        one = known[0][1]
        for b in BUCKET_LABELS:
            if raw[b]["shiftBp"] is None and b not in _no_fallback:
                raw[b]["shiftBp"] = one
                raw[b]["shiftSource"] = "curve"
    return raw


def shift_held(q: pd.DataFrame, at_sec: int, window_s: int,
               from_sec: int = 9 * 3600) -> dict[str, dict]:
    """`at_sec` 의 흐름 — 못 내면 **직전 값을 최대 `HOLD_MAX_SEC` 동안 붙든다**.

    ★ 왜: 조용한 구간(거의 전부 점심)에 흐름이 사라지면 `vs Cons` 가 통째로 비고
      화면이 고장처럼 보인다. 12시대 커버리지가 어느 창에서도 0.7%(실측)라 그 한 시간은
      **지어내지 않고 붙들어** 두는 것이 맞다 — 다만 **붙든 사실을 적는다**(`held`·`heldSince`).
    ★ 60분을 넘기면 `null` 이다. 묵은 수를 「지금」이라 적지 않는다.
    ★ 분 단위로 09:00 부터 걸어온다 — 되감기와 오늘이 같은 길을 쓴다.
    """
    last: dict[str, tuple[float, int, str]] = {}      # bucket -> (bp, sec, src)
    cur: dict[str, dict] = {}
    for m in range(from_sec // 60, at_sec // 60 + 1):
        t = m * 60
        cur = shift_table(q, t, window_s)
        for b, v in cur.items():
            if v["shiftBp"] is not None and v["shiftSource"] != "held":
                last[b] = (v["shiftBp"], t, v["shiftSource"])
    for b, v in cur.items():
        if v["shiftBp"] is not None:
            v["heldSince"] = None
            continue
        prev = last.get(b)
        if prev is None or at_sec - prev[1] > HOLD_MAX_SEC:
            v["heldSince"] = None
            continue
        v["shiftBp"] = prev[0]
        v["shiftSource"] = "held"
        v["heldSince"] = f"{prev[1] // 3600:02d}:{prev[1] % 3600 // 60:02d}"
    return cur


def live_book_quotes(q: pd.DataFrame, at_sec: int) -> pd.DataFrame:
    """순위가 보는 모집단 — **살아 있는 책 전부**(TTL 30분), (딜러,종목,방향) 마지막 하나.

    ★ 앞 판은 「나이 ≤5분」이었다. 책의 수명은 **30분**이고(`kbond_view.ttl_for`) 5분으로
      자르면 **살아 있는 호가를 화면에서 지운다** — 트레이더가 보는 책과 다른 것을 보인다.
    ★ 같은 딜러가 같은 종목·방향을 되게시하면 **마지막 것만** 남긴다(중앙 재게시 간격
      국고 1.2분) — 안 접으면 한 호가가 열 줄이 된다.
    """
    ttl = V.ttl_for("ktb")
    live = q[(q["kind"] == "quote") & q["y"].notna()
             & (q["sec"] <= at_sec) & (at_sec - q["sec"] <= ttl)
             & q["Position"].isin(("SELL", "BUY"))]
    if not len(live):
        return live
    return (live.sort_values("sec")
            .groupby(["Broker", "isin", "Position"], as_index=False).tail(1))


def cheap_shifts(q: pd.DataFrame, at_sec: int, window_s: int,
                 ) -> dict[tuple[str, str, str], float]:
    """(버킷, 딜러, 종목) → **그 딜러의 그 종목을 뺀** 흐름.

    ★★★ 자의 정의가 이것이다: `cheap(q) = dev(q) − shift(제 딜러를 그 종목에서 뺀 흐름)`.
      자기가 자기 기준을 만들면 제일 싼 호가가 늘 제 기준에 붙어 0 이 된다.
    ⛔ **앞 판은 이 자를 쓰지 않고 있었다.** `cheap_of()` 라는 한 줄짜리 자가 있었는데
      **부르는 곳이 없었고**(실측 11-24: 정의 1건·호출 0건) 덤프는 `y − consY` 로,
      즉 **안 뺀 버킷 흐름**으로 적고 있었다. 대사(19-8 @14:30 · 화면 0.2 ↔ 손셈 0.5)가
      그것을 잡았다. ⇒ 죽은 자를 남겨 두면 「있다」가 「쓴다」로 읽힌다 — 지우고 **쓰는
      자로** 바꿨다.
    ★ 한 줄씩 다시 세지 않는다 — 버킷의 창 집합은 모두 같고 **빼는 짝만** 다르므로
      (버킷, 딜러, 종목) 짝마다 한 번 센다(짝은 버킷당 열 몇 개다).
    ★ 빼고 나서 최소 요건(호가 3·딜러 2)을 못 채우면 **이 표에 안 담는다** — 부르는 쪽이
      칸 흐름으로 되돌린다(없는 것보다 낫다 · 기여가 한 건이면 중앙값이 거의 안 움직인다).
    """
    live = q[(q["kind"] == "quote") & q["dev"].notna()
             & (q["sec"] <= at_sec) & (q["sec"] > at_sec - window_s)]
    live = _latest_per_dealer_issue(live)
    out: dict[tuple[str, str, str], float] = {}
    for b, g in live.groupby("bucket"):
        pairs = {(str(x.Broker), str(x.isin)) for x in g.itertuples()}
        for br, isin in pairs:
            ex = g[~((g["Broker"] == br) & (g["isin"] == isin))]
            if len(ex) >= SHIFT_MIN_QUOTES and ex["Broker"].nunique() >= SHIFT_MIN_DEALERS:
                out[(str(b), br, isin)] = float(np.median(ex["dev"]))
    return out


# ───────────────────────────────────────────────────────────── 5. 책 (TTL·최우선)
def book_at(q: pd.DataFrame, at_sec: int) -> dict:
    """TTL 안에 살아 있는 호가로 종목마다 최우선 둘 — `kbond_view` 규칙을 **들여서**."""
    ttl = V.ttl_for("ktb")                       # KTB·MSB 둘 다 kind='ktb' ⇒ 1800s
    live = q[(q["kind"] == "quote") & q["y"].notna()
             & (q["sec"] <= at_sec) & (at_sec - q["sec"] <= ttl)]
    out = {}
    for isin, g in live.groupby("isin"):
        rows = [{"y": float(r.y), "t": int(r.sec),
                 "s": ("S" if r.Position == "SELL" else "B" if r.Position == "BUY" else None)}
                for r in g.itertuples() if r.Position in ("SELL", "BUY")]
        rows = [x for x in rows if x["s"]]
        if not rows:
            continue
        asks, bids = V.uncross(rows)             # ← 들여온 규칙
        fa, fb = V.best_of(asks, bids)           # ← 들여온 규칙
        lock = bool(fa and fb and abs(fa["y"] - fb["y"]) <= 1e-9)
        #  ★★★ **락은 «폭 0» 이 아니다** [OWNER 2026-09-15 · `kbond_view.uncross:71`].
        #    산술로는 0 이 맞지만 화면에서 0 은 「가장 얇다」로 읽히고, 락은 그게 아니라
        #    **양면이 같은 자리에 섰다**는 사건이다(체결의 23.5%가 거기서 난다).
        #    ⇒ `widthBp` 는 **`None`** 이고 사실은 `lock` 이 진다. 내 가드가 이걸 잡았다.
        out[isin] = {
            "bestOfferY": (round(fa["y"], 3) if fa else None),
            "bestBidY": (round(fb["y"], 3) if fb else None),
            "bestOfferAgeSec": (int(at_sec - fa["t"]) if fa else None),
            "bestBidAgeSec": (int(at_sec - fb["t"]) if fb else None),
            "midY": (round((fa["y"] + fb["y"]) / 2, 4) if (fa and fb) else None),
            "widthBp": (None if lock
                        else round((fb["y"] - fa["y"]) * 100, 1) if (fa and fb) else None),
            "lock": lock,
            "nUncrossed": int(len(rows) - len(asks) - len(bids)),
        }
    return out


def replay_one(q: pd.DataFrame, isin: str, from_sec: int, to_sec: int,
               step: int = 60) -> tuple[list[str], list, list]:
    """한 종목의 최우선 둘을 분 단위로 되감는다 — `book_at` 을 분마다 부르지 않는다.

    ★ 까닭은 비용이다: `book_at` 은 매번 전 프레임을 거르고 `groupby` 를 돈다.
      종목 여섯 × 406분이면 2,436번이고 덤프가 9.4s → 15.1s 로 늘었다(실측).
      여기서는 그 종목 호가만 **한 번** 뽑아 리스트로 들고, 분마다 `uncross`·`best_of`
      만 돌린다 — 규칙은 그대로 들여온 것이다.
    """
    ttl = V.ttl_for("ktb")
    g = q[(q["isin"] == isin) & (q["kind"] == "quote") & q["y"].notna()
          & q["Position"].isin(("SELL", "BUY"))]
    pts = sorted(({"y": float(r.y), "t": int(r.sec),
                   "s": ("S" if r.Position == "SELL" else "B")}
                  for r in g.itertuples()), key=lambda x: x["t"])
    tt: list[str] = []
    bid: list = []
    off: list = []
    i = 0
    live: list[dict] = []
    for m in range(from_sec // 60, to_sec // 60 + 1):
        at = m * 60
        while i < len(pts) and pts[i]["t"] <= at:
            live.append(pts[i])
            i += 1
        live = [x for x in live if at - x["t"] <= ttl]
        tt.append(f"{m // 60:02d}:{m % 60:02d}")
        if live:
            asks, bids = uncross_in(live)
            fa, fb = V.best_of(asks, bids)
            off.append(round(fa["y"], 3) if fa else None)
            bid.append(round(fb["y"], 3) if fb else None)
        else:
            off.append(None)
            bid.append(None)
    return tt, bid, off


def uncross_in(rows: list[dict]):
    """`V.uncross` 를 부른다 — 그 함수가 입력을 안 고치므로 사본을 안 만든다."""
    return V.uncross(rows)


#: 딜러 표시명에 **실어 보내는 글자**. 한글·라틴·공백과 구분기호 몇 자뿐이다.
_NAME_OK = set(" ·-&/()")


def dealer_name(raw) -> str | None:
    """데스크 표시명만 남긴다 — **숫자를 만나면 멈춘다.**

    ★★★ **왜 필요한가 (가드가 잡았다 · 2026-11-24).** 파서의 `Broker` 는 「데스크명 +
      전화번호」 한 덩이다 — 실측 고유 263개 중 **260개가 전화꼴로 끝난다**. 라이브
      엔진은 `MASK_TEL = True` 로 그 자리를 라벨로 바꾸는데(`kbond_live.mask_key`),
      이 덤프는 `parse_kbond_logs` 를 **직접** 지나므로 그 층을 건너뛴다.
      [OWNER 2026-09-22] 가 공개한 것은 **이름**이고 전화번호가 아니다.
    ★ **지우개(정규식)가 아니라 허용목록이다.** 「전화처럼 생긴 것을 지운다」로 짜면
      못 생긴 번호 한 꼴이 그대로 새 나간다 — 그래서 반대로 «실어도 되는 글자»만 모으고
      **첫 숫자에서 끊는다**. 번호가 이름 앞에 오는 꼴이면 결과가 비고, 그때는
      **`None`**(못 읽었다)이지 빈 글자가 아니다.
    """
    if raw is None:
        return None
    out: list[str] = []
    for ch in str(raw):
        if ch.isdigit():
            break
        if ch.isalpha() or ch in _NAME_OK:
            out.append(ch)
            continue
        break                           # 그 밖의 글자(괄호 밖 기호·탭)도 경계로 본다
    name = "".join(out).strip(" ·-&/()")
    return name or None


def has_tel(s) -> bool:
    return bool(s) and bool(_RE_TEL.search(str(s)))
