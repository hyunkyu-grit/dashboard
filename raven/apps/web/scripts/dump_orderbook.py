# -*- coding: utf-8 -*-
"""ORDERBOOK — 장외 메신저 호가(KTB·MSB) → `public/data/orderbook.json`.

    python scripts/dump_orderbook.py                                  # 찍어만 본다
    python scripts/dump_orderbook.py --write                          # 오늘 책
    python scripts/dump_orderbook.py --write --day 2026-11-20         # 되감기(기본 15:30)
    python scripts/dump_orderbook.py --write --day 2026-11-20 --asof 10:30

**왜 되감기가 필요한가**: 오늘 피드가 온전하지 않다(블커본드 로그가 라이브 폴더에
2026-11-20 이후 없다 — SQL 로 메운다). 되감기가 있어야 화면을 실측으로 받을 수 있다.

── 창(W) 과 자 ─────────────────────────────────────────────────────────────────
**W = 15분** [Phase 0 M2·M3 실측 2026-11-24, 10영업일]
  · 커버리지(2-3Y·3-5Y · 보간 포함 · **점심 12시대 제외**) **85.9%** ≥ 80%
  · 정확도: 15:30 의 `shift` 대 (MP_D − MP_T-1) 지표물, `<1Y` 제외 **MAE 0.92bp** ≤ 1.0
  · W=5 는 둘 다 미달(77.5% · 1.12bp) ⇒ **가장 작은 W 는 15 다**

── 창이 **셋**이고 서로 다르다 ────────────────────────────────────────────────
**흐름은 W=15분** · **순위가 보는 책은 TTL 30분** · **잉크 바램은 60·300초**.
의도된 것이다 — 흐름은 안정이, 책은 살아 있음이, 잉크는 체결 확률이 기준이다.
⚠ 앞 판은 순위도 5분으로 잘랐고 그건 **살아 있는 호가를 화면에서 지우는** 것이었다.

── 민평은 T-1 이다 ────────────────────────────────────────────────────────────
표마다 묻는 날짜가 다르다. 까닭은 `orderbook_core` 머리말(M1 실측)에 있다.
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from datetime import datetime
from pathlib import Path

import numpy as np
import pandas as pd

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))
import orderbook_core as C                                   # noqa: E402

OUT = (HERE.parent.parent / "web-astryx" / "public" / "data" / "orderbook.json")
WINDOW_MIN = 15
SESSION_START = 9 * 3600
#: 되감기의 기본 「지금」. 15:45 이 아니라 **15:30** 이다 — M3 가 그 시각으로 정확도를
#: 쟀고, 15:30~15:45 는 마감 직전이라 책이 얇아진다.
REPLAY_ASOF = 15 * 3600 + 30 * 60


def tenor_label(ttm: float | None) -> str | None:
    if ttm is None or not np.isfinite(ttm):
        return None
    return f"{ttm:.1f}Y"


def _fnum(v, nd=None):
    """`None` 과 `0` 을 섞지 않는다 — 못 쟀으면 `None` 이다."""
    if v is None:
        return None
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    if not np.isfinite(f):
        return None
    return round(f, nd) if nd is not None else f


def _hhmm(sec: int) -> str:
    return f"{sec // 3600:02d}:{sec % 3600 // 60:02d}"


def build(day: str, asof: str | None = None) -> dict:
    ymd = day.replace("-", "")
    refs = C.load_refs(day)
    pairs = C.bench_pairs(day)
    df, rooms, stats = C.parse_day(ymd)
    d = C.resolve(df, refs, day)

    is_today = day == datetime.now().strftime("%Y-%m-%d")
    if asof:
        hh, mm = asof.split(":")
        now_sec = int(hh) * 3600 + int(mm) * 60
    elif is_today:
        n = datetime.now()
        now_sec = n.hour * 3600 + n.minute * 60
    else:
        now_sec = REPLAY_ASOF

    base = {
        "asof": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "bookAt": _hhmm(now_sec), "day": day,
        "mpRefDate": refs["mpRefDate"], "mpSource": refs["mpSource"],
        "window": WINDOW_MIN, "noiseBp": C.NOISE_BP, "cheapBp": C.CHEAP_BP,
        "holdMaxMin": C.HOLD_MAX_SEC // 60,
        "lastMsgTime": (str(d["Time"].max()) if len(d) else None),
        "rooms": list(rooms.values()), "parse": stats,
        "ageSteps": [60, 300], "ttlSec": int(C.V.ttl_for("ktb")),
    }
    if not len(d):
        return {**base, "unidentified": 0, "buckets": [], "issues": [], "quotes": [],
                "thickness": [], "intraday": {}, "cheapCount": 0}

    q = d[d["kind"] == "quote"].copy()
    shifts = C.shift_held(q, now_sec, WINDOW_MIN * 60, SESSION_START)
    bk = C.book_at(q, now_sec)
    live = C.live_book_quotes(q, now_sec)
    live_ids = set(live.index) if len(live) else set()

    #   ★★★ **`.get(b, {})` 다 — `shifts[b]` 가 아니다** (고침 2026-12-02, 실측으로 잡았다).
    #
    #   `shift_held` 는 **09:00 부터 분 단위로 걸어온** 마지막 표를 돌려준다. 그래서
    #   `at_sec` 이 `SESSION_START` **앞이면 고리가 한 번도 안 돌고 `{}`** 가 나온다
    #   (`range(540, 531)` 은 빈 구간이다). 그때 `shifts[b]` 는 `KeyError: '<1Y'` 로 터진다.
    #   ⇒ 예약 작업 `Argus-dump-orderbook` 의 **그날 첫 실행이 08:50** 이라
    #     **매일 아침 그 한 번이 rc=1 로 죽고 있었다**(실측 2026-12-02 08:50 · rc=1).
    #   ★ 고장이 **조용했다**: 죽으면서 쓰지 않으니 화면은 **어제 책**을 그대로 들고 있고,
    #     아무도 안 보는 작업 결과 코드에만 1 이 남았다. 09:00 뒤의 실행은 멀쩡하다.
    #   ⚠ 다른 두 자리(아래 `shifts.get(b, {})` 둘)는 **이미 방어적**이었다 — 이 한 줄만
    #     달랐다. 같은 파일 안에서 같은 물음을 두 꼴로 적으면 한 꼴이 반드시 틀린다.
    #   ⚠ **빈 표로 쓰는 것이 아니다**: 장 전에는 호가가 없어 값이 전부 `None` 이고,
    #     그것이 「아직 안 열렸다」의 정직한 꼴이다(0 으로 메우지 않는다).
    buckets = [{"bucket": b, **{k: shifts.get(b, {}).get(k) for k in
                                ("shiftBp", "shiftSource", "dispersionBp",
                                 "nQuote", "nDealer", "heldSince")}}
               for b in C.BUCKET_LABELS]

    # ── issues — ★ **정적 줄이 먼저다.** 호가가 없어도 선다(빈칸으로).
    static: list[tuple[dict, str, str]] = []
    for p in pairs:
        for tag, code in (("bm", p["bm"]), ("prev", p["prev"])):
            if code:
                static.append((p, tag, code))
    static_codes = {c for _p, _t, c in static}

    by_code: dict[str, pd.DataFrame] = {}
    for code, g in d[d["short"].notna()].groupby("short"):
        by_code[str(code)] = g

    def issue_row(code: str, grp: str, tlabel: str | None,
                  bm: bool, prev: bool) -> dict:
        g = by_code.get(code)
        isin = ttm = b = name = mat = None
        if g is not None and len(g):
            isin = g["isin"].iloc[0]
            ttm = _fnum(g["ttm"].iloc[0], 2)
            b = g["bucket"].iloc[0]
            name, mat = g["name"].iloc[0], g["mat"].iloc[0]
        if isin is None or pd.isna(isin):
            #  ★ 호가가 없어도 **MP·만기는 늘 채운다** — 그래야 줄이 설 수 있다.
            if grp == "MSB":
                #  ★ 마스터의 `mat` 는 **온 날짜**(`2029-03-03`)이고 코드는 세기를 뗀 꼴이다.
                #    꼬리로 맞춘다 — 두 표기 중 하나만 바뀌어도 여기서 끊긴다.
                isin = next((r["isin"] for r in refs["msbMaster"]
                             if str(r["mat"])[-len(code):] == code), None)
                mat = next((str(r["mat"])[:10] for r in refs["msbMaster"]
                            if r["isin"] == isin), None)
                name = next((r["name"] for r in refs["msbMaster"]
                             if r["isin"] == isin), None)
            else:
                isin = refs["code2isin"].get(code)
                mat = refs["isin2mat"].get(isin) if isin else None
                name = refs["isin2name"].get(isin) if isin else None
            if mat:
                ttm = _fnum((pd.Timestamp(mat) - pd.Timestamp(day)).days / 365.25, 2)
                b = C.bucket_of(ttm)
        mp = (_fnum((refs["ktbMp"] if grp == "KTB" else refs["msbMp"]).get(isin), 4)
              if isin else None)
        sh = shifts.get(b, {}) if b else {}
        move = sh.get("shiftBp")
        bb = bk.get(isin, {}) if isin else {}
        lq = live[live["isin"] == isin] if (len(live) and isin) else d.iloc[0:0]
        dealers = lq["Broker"].nunique() if len(lq) else 0
        bidders = lq[lq["Position"] == "BUY"]["Broker"].nunique() if len(lq) else 0
        lvl = (d[(d["isin"] == isin) & d["kind"].isin(("noLevel", "axe", "inquiry"))
                 & (d["sec"] <= now_sec)] if isin else d.iloc[0:0])
        mid = bb.get("midY")
        cons = _fnum(mp + move / 100, 4) if (mp is not None and move is not None) else None
        return {
            "code": code, "group": grp, "isin": isin, "name": name, "short": code,
            "maturity": mat, "ttmYears": ttm, "bucket": b,
            "tenorLabel": tlabel or tenor_label(ttm),
            "bench": bm, "prevBench": prev,
            "mp": mp, "moveBp": move, "consY": cons,
            "shiftSource": sh.get("shiftSource"), "heldSince": sh.get("heldSince"),
            "dispersionBp": sh.get("dispersionBp"),
            "nDealer": int(dealers) or None,
            "bidShare": _fnum(bidders / dealers, 3) if dealers else None,
            "axeBuy": int((lvl["Position"] == "BUY").sum()) or None,
            "axeSell": int((lvl["Position"] == "SELL").sum()) or None,
            "bestBidY": bb.get("bestBidY"), "bestOfferY": bb.get("bestOfferY"),
            "bestBidAgeSec": bb.get("bestBidAgeSec"),
            "bestOfferAgeSec": bb.get("bestOfferAgeSec"),
            "midY": mid, "widthBp": bb.get("widthBp"),
            "lock": bool(bb.get("lock")) if bb else False,
            "midVsConsBp": (_fnum((mid - cons) * 100, 1)
                            if (mid is not None and cons is not None) else None),
        }

    issues = [issue_row(code, p["group"], p["tenorLabel"], tag == "bm", tag == "prev")
              for p, tag, code in static]
    for code in sorted(by_code):
        if code in static_codes:
            continue
        g = by_code[code]
        issues.append(issue_row(code, g["group"].iloc[0], None, False, False))
    cons_by_code = {r["code"]: r["consY"] for r in issues}
    disp_by_code = {r["code"]: r["dispersionBp"] for r in issues}

    # ── quotes
    SIZE_OK = ("stated", "implied", "oddlot", "bare")
    excl = C.cheap_shifts(d, now_sec, WINDOW_MIN * 60)
    quotes = []
    for i, r in d.iterrows():
        if r["kind"] == "other" or r["sec"] > now_sec:
            continue
        code = r["short"] if pd.notna(r["short"]) else None
        y = _fnum(r["y"], 3) if r["kind"] == "quote" else None
        #  ★ vs Cons 는 **제 딜러를 그 종목에서 뺀** 흐름으로 센다(`cheap_shifts`).
        #    짝이 표에 없으면(창 밖이거나 빼면 요건 미달) 칸 흐름으로 되돌린다.
        #  ★★★ 자의 **출처를 값과 같이** 싣는다. 실측 오차가 출처마다 다르다 —
        #    제 칸 호가로 낸 흐름은 **0.76bp**, 보간·커브·붙든 값은 그보다 나쁘다.
        #    그래서 화면이 「얼마나 싸다」와 **「그 수를 얼마나 믿나」**를 같이 보여야 한다.
        #    `excl` 에 짝이 있으면 그 칸의 **제 호가**로 낸 것이므로 `bucket` 이다.
        sh = sh_src = None
        if pd.notna(r.get("bucket")):
            bkt = str(r["bucket"])
            sh = excl.get((bkt, str(r["Broker"]), str(r["isin"])))
            sh_src = "bucket" if sh is not None else None
            if sh is None:
                sh = shifts.get(bkt, {}).get("shiftBp")
                sh_src = shifts.get(bkt, {}).get("shiftSource")
        vs_cons = (_fnum(float(r["dev"]) - sh, 1)
                   if (y is not None and sh is not None and pd.notna(r["dev"])) else None)
        disp = disp_by_code.get(code)
        src = r["AmountSource"] if pd.notna(r["AmountSource"]) else None
        row = {
            "id": int(i), "t": r["Time"], "ageSec": int(max(0, now_sec - r["sec"])),
            "code": code, "group": r["group"],
            "side": ("BID" if r["Position"] == "BUY" else
                     "OFFER" if r["Position"] == "SELL" else
                     "SWAP" if r["Position"] == "SWAP" else None),
            "kind": r["kind"], "y": y,
            "vsMpBp": _fnum(r["dev"], 1) if y is not None else None,
            "vsConsBp": vs_cons,
            #  출처는 **값이 있을 때만** 뜻이 있다 — 없는 값에 꼬리표를 달지 않는다.
            "consSource": sh_src if vs_cons is not None else None,
            "z": (_fnum(vs_cons / disp, 2)
                  if (vs_cons is not None and disp not in (None, 0)) else None),
            "dealer": C.dealer_name(r["Broker"]) if pd.notna(r["Broker"]) else None,
            "room": r["Room"],
            "sizeEok": _fnum(r["AmountEff"], 1) if src in SIZE_OK else None,
            "sizeSource": src,
            #  ★ **순위에 드는 줄을 자료 층이 고른다** — 화면이 다시 접으면 규칙이 두 벌이
            #    되고 언젠가 갈라진다. `live_book_quotes` 가 TTL 30분 안에서
            #    (딜러,종목,방향) 마지막 하나만 남긴 것이 `rank: true` 다.
            "rank": True if i in live_ids else None,
        }
        quotes.append({k: v for k, v in row.items() if v is not None})

    #  ★★★ 셈은 **제 칸 호가로 낸 자**로 잰 것만 센다. 보간·커브·붙든 자로 「+2bp 싸다」를
    #    세면 그 수의 오차가 문턱만 한 자리에서 셈이 서는 것이고, 그건 셈이 아니라 소리다.
    #    떨어낸 수도 같이 적는다 — **안 센 것이 있다는 사실**을 화면이 말할 수 있어야 한다.
    def _cheap(x: dict) -> bool:
        return bool(x.get("rank")) and x.get("side") == "OFFER" \
            and (x.get("vsConsBp") or -99) >= C.CHEAP_BP
    cheap_n = sum(1 for x in quotes if _cheap(x) and x.get("consSource") == "bucket")
    cheap_ex = sum(1 for x in quotes if _cheap(x) and x.get("consSource") != "bucket")

    # ── thickness
    thick = []
    for r in issues:
        if r["widthBp"] is None and not r["lock"]:
            continue
        grp = "MSB" if r["group"] == "MSB" else (
            "<=3Y" if (r["ttmYears"] or 99) <= 3 else ">3Y")
        thick.append({"row": grp, "code": r["code"], "isin": r["isin"],
                      "widthBp": r["widthBp"], "lock": r["lock"],
                      "midVsConsBp": r["midVsConsBp"], "name": r["name"],
                      #  칸 틴트도 제 칸 출처일 때만 칠한다 — 종목의 `consY` 가 선 출처다.
                      "consSource": r["shiftSource"]})

    # ── intraday — 정적 줄(지표물·직전) 전부, 호가가 실제로 있던 것만
    intra = {}
    for r in issues:
        if not (r["bench"] or r["prevBench"]) or not r["isin"]:
            continue
        tt, bid, off = C.replay_one(q, r["isin"], SESSION_START, now_sec)
        if not any(x is not None for x in bid + off):
            continue
        intra[r["code"]] = {"t": tt, "bid": bid, "offer": off,
                            "cons": [r["consY"]] * len(tt), "mp": r["mp"]}

    return {**base, "unidentified": int(d["isin"].isna().sum()),
            "buckets": buckets, "issues": issues, "quotes": quotes,
            "thickness": thick, "intraday": intra, "cheapCount": cheap_n,
            "cheapExcluded": cheap_ex}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--write", action="store_true")
    ap.add_argument("--day", default=datetime.now().strftime("%Y-%m-%d"))
    ap.add_argument("--asof", default=None, help="HH:MM — 책·흐름·순위·트리맵의 기준 시각")
    a = ap.parse_args()
    t0 = time.time()
    doc = build(a.day, a.asof)
    txt = json.dumps(doc, ensure_ascii=False, separators=(",", ":"))
    nrank = sum(1 for x in doc["quotes"] if x.get("rank"))
    print(f"day {doc['day']} @ {doc['bookAt']} · mpRef {doc['mpRefDate']} "
          f"· W {doc['window']}m · issues {len(doc['issues'])} "
          f"· quotes {len(doc['quotes'])} (rank {nrank}) "
          f"· thickness {len(doc['thickness'])} · intraday {len(doc['intraday'])} "
          f"· cheap>={C.CHEAP_BP}bp {doc['cheapCount']}"
          f"(+{doc['cheapExcluded']} fallback)")
    print("rooms: " + " · ".join(
        f"{r['name']}={r['source']}({r['nMsg']})" for r in doc["rooms"]))
    print("buckets: " + " · ".join(
        f"{b['bucket']}={b['shiftBp']}({b['shiftSource']})" for b in doc["buckets"]))
    print(f"size {len(txt.encode('utf-8'))/1e6:.2f} MB · {time.time()-t0:.1f}s")
    if a.write:
        #   ★★★ **장 전에는 덮지 않는다** (더함 2026-12-02 · 실측으로 잡았다).
        #
        #   예약 작업의 **그날 첫 실행이 08:50** 이고 장은 09:00 에 열린다. 그때는 호가가
        #   거의 없어 책이 **20줄**(어제 종료 시각의 94줄 대비)로 얇다 — 그것을 쓰면
        #   09:00 까지 화면의 책이 **어제 마감본에서 얇은 장전 조각으로 떨어진다.**
        #   ⇒ **쓰지 않고 0 으로 끝낸다.** 화면은 `bookAt` 이 적힌 **어제 마감본**을 그대로
        #     들고 있고, 그것이 「아직 안 열렸다」의 더 쓸모 있는 꼴이다.
        #   ⚠ **실패가 아니다** — 그래서 rc 0 이다. 앞서는 같은 자리가 `KeyError` 로
        #     **rc 1** 을 내고 있었고(매일 아침 한 번) 아무도 안 봤다. 「못 썼다」와
        #     「쓸 것이 없다」를 가른다.
        #   ⚠ 되감기(`--asof`)로 장 전 시각을 **재는** 것은 그대로 된다 — 막는 것은
        #     **쓰기**뿐이다.
        #   `bookAt` 은 `_hhmm(now_sec)` 이라 `HH:MM` 이다 — 그 자를 거꾸로 읽는다
        #   (새 변환기를 만들지 않는다: 같은 수를 두 자리에서 지으면 한 자리가 낡는다).
        book_hh, book_mm = (int(x) for x in str(doc["bookAt"]).split(":"))
        if book_hh * 3600 + book_mm * 60 < SESSION_START:
            print(f"안 썼다 — {doc['bookAt']} 는 장 시작({SESSION_START // 3600:02d}:00) 전이다. "
                  f"어제 마감본을 그대로 둔다(실패가 아니다).")
            return 0
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_text(txt, encoding="utf-8")
        print(f"wrote {OUT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
