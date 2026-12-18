"""위험 › 팩터 분해 — 커브를 PCA 로 셋으로 쪼갠다 → `public/data/risk_factor.json`.

    python scripts/dump_risk_factor.py            # 찍어만 본다
    python scripts/dump_risk_factor.py --write    # public/data/risk_factor.json 을 쓴다

왜 파이썬인가 — 「화면은 셈하지 않는다」. 8×8 공분산의 고유분해를 TypeScript 로 짜면
Jacobi 회전을 손으로 쓰게 되고, 그건 **수치가 조용히 틀리는** 자리다. `lib/ia.ts` 가 이
화면의 엔진을 「PCA, numpy」라고 적어 둔 까닭이 그것이다. 화면은 여기서 나온 수를 그린다.

── 무엇을 재나 ────────────────────────────────────────────────────────────────
입력은 IRS 제로커브 **일별 변화분(bp)** 이다. 수준이 아니라 변화분을 쓴다 — 수준의 PCA 는
추세를 제1성분으로 집어 「레벨」이 아니라 「2016년 이후 금리가 올랐다」를 말한다.

  · 공분산(상관이 아니라)으로 분해한다. 로딩이 **bp 단위**로 남아야 「1σ 움직임이 10Y 를
    몇 bp 미나」를 읽을 수 있다. 상관으로 하면 테너마다 다른 변동성이 지워진다.
  · 날짜는 **여덟 테너가 다 있는 날**만 쓴다. 한 칸을 메우면 없는 관측을 짓는 것이다.
  · 창 둘을 같이 낸다 — 전체(10년)와 최근 250영업일. 구조가 바뀌었는지 보려면 둘이 필요하다.

── ⚠ 부호와 스케일이 임의다 ──────────────────────────────────────────────────
고유벡터는 ±가 임의다. 고정하지 않으면 다시 돌릴 때마다 뒤집히고 **아무도 모른다.**
그래서 **규약을 코드에 박고 화면에도 적는다**:

  PC1 「레벨」 로딩의 **합이 양수**가 되게 뒤집는다  ⇒ 점수가 +면 커브 전체가 **올랐다**
  PC2 「스팁」 long − short 가 **양수**가 되게 뒤집는다 ⇒ 점수가 +면 **스티프닝**
  PC3 「커브」 2×belly − short − long 이 **양수**가 되게 ⇒ 점수가 +면 **벨리가 비싸진다**
       (belly = 테너 목록의 가운데 = 2Y)

스케일도 임의라 **로딩을 √λ 로 재규격**한다 — 그러면 로딩이 「그 요인의 1σ 움직임에
해당하는 테너별 bp」가 되어 단위가 있는 수가 된다. 단위 없는 고유벡터를 화면에 적으면
「0.41」이 무엇인지 아무도 못 읽는다.

── 실측 열 이름 (2026-11-02, :8200 live) ──────────────────────────────────────
`GET /api/surface3d` → `pools.swap` = {tenors[8]{t,years}, dates[2665], z[8][2665]}
    z[테너][날짜] = 수준(%) · 결측 0 · 2016-01-04 ~ 2026-10-30
    (`/api/series/{t}` 의 `points[].v` 와 2,665일 전건 일치 — `dump_risk.py` 머리 참조)

⛔ 못 하는 것 — `absent` 에 이름으로 적는다:
   · **추적오차 기준** — `lib/ia.ts` 가 「변동성 기준 / 추적오차 기준 토글」이라 적었는데
     추적오차는 **북과 벤치마크**가 있어야 정의된다. 둘 다 없다. 변동성 기준만 낸다.
   · **크레딧·캐리 기여도** — 같은 분해에 넣으려면 크레딧 스프레드 일별 이력이 테너별로
     정렬돼 있어야 하는데 `pools.credit:*` 는 테너 집합이 다르다. 금리 커브만 쪼갠다.
"""
from __future__ import annotations
import os

import datetime as dt
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
WEB = HERE.parent
OUTDIR = WEB / "public" / "data"
NAME = "risk_factor"

BASE = os.environ.get("ARGUS_V2_BASE", "http://127.0.0.1:8200") + "/api/"

#: 낼 성분 수. 넷째부터는 설명력이 1% 아래라 이름을 붙일 수 없다.
N_PC = 3
#: 요인 이름 — 주간 리포트 [A] 가 쓰는 세 낱말 그대로(레벨·스팁·커브).
PC_NAMES = ["레벨", "스팁", "커브"]
PC_MEANS = [
    "커브 전체가 평행하게 움직이는 몫",
    "장단 금리차가 벌어지거나 좁아지는 몫",
    "가운데(벨리)가 양 끝과 다르게 가는 몫",
]
#: 최근 창 — 1년.
RECENT_DAYS = 250
#: 분해해 보일 최근 변화 창(영업일). 5 = 한 주.
DECOMP_DAYS = 5
#: **이격의 자** — 같은 5일 변화를 지난 이만큼의 영업일에 걸쳐 재서 평균낸다 [OWNER 2026-11-18].
#  4주다. 더 짧으면 자 자체가 흔들리고, 더 길면 「요즘」이 아니게 된다.
NORM_DAYS = 20


def get(path: str) -> dict:
    url = BASE + path
    try:
        with urllib.request.urlopen(url, timeout=180) as r:
            raw = r.read()
    except (urllib.error.URLError, TimeoutError) as exc:
        raise SystemExit(f"⛔ 레거시에 닿지 못했다: {url}\n   {exc}") from exc
    print(f"  GET /api/{path}  {len(raw) / 1024:.0f}KB")
    return json.loads(raw.decode("utf-8"))


def aligned_changes(swap: dict) -> tuple[list[str], list[str], np.ndarray]:
    """여덟 테너가 **다 있는** 날의 일별 변화분(bp) 행렬. 모양 (날짜, 테너)."""
    tenors = [t["t"] for t in swap["tenors"]]
    dates = swap["dates"]
    z = np.array(
        [[np.nan if v is None else float(v) for v in row] for row in swap["z"]],
        dtype=float,
    )  # (테너, 날짜)
    full = ~np.isnan(z).any(axis=0)
    idx = np.flatnonzero(full)
    #   변화분은 **연달아 있는 두 날** 사이에서만 센다. 구멍을 건너뛰어 이으면 그 구간의
    #   움직임이 하루에 몰린 것처럼 보인다.
    pairs = [(a, b) for a, b in zip(idx[:-1], idx[1:]) if b == a + 1]
    chg = np.array([(z[:, b] - z[:, a]) * 100.0 for a, b in pairs], dtype=float)
    used = [dates[b] for _, b in pairs]
    return tenors, used, chg


def sign_fix(vec: np.ndarray, which: int, n: int) -> float:
    """부호 규약 — 주석 머리의 셋. 돌려주는 값이 양수면 그대로, 음수면 뒤집는다."""
    if which == 0:
        return float(vec.sum())
    if which == 1:
        return float(vec[-1] - vec[0])
    belly = n // 2
    return float(2.0 * vec[belly] - vec[0] - vec[-1])


def pca(chg: np.ndarray, tenors: list[str]) -> dict:
    """공분산 고유분해. 로딩은 √λ 로 재규격해 **bp** 로 돌려준다."""
    n_obs, n_t = chg.shape
    cov = np.cov(chg, rowvar=False)
    lam, vec = np.linalg.eigh(cov)          # 오름차순
    order = np.argsort(lam)[::-1]
    lam = lam[order]
    vec = vec[:, order]
    total = float(lam.sum())

    comps = []
    for k in range(min(N_PC, n_t)):
        v = vec[:, k].copy()
        if sign_fix(v, k, n_t) < 0:
            v = -v
        sd = float(np.sqrt(max(lam[k], 0.0)))
        comps.append(
            {
                "k": k + 1,
                "name": PC_NAMES[k] if k < len(PC_NAMES) else f"PC{k + 1}",
                "means": PC_MEANS[k] if k < len(PC_MEANS) else "",
                #   설명력 — 좋/나쁨이 아니다(화면에서 good='none')
                "share": round(float(lam[k]) / total * 100.0, 2),
                "cumShare": round(float(lam[: k + 1].sum()) / total * 100.0, 2),
                #   요인 하루 움직임의 σ(bp)
                "sigma": round(sd, 3),
                #   그 1σ 가 테너별로 미는 bp
                "loadings": [round(float(x) * sd, 3) for x in v],
                #   단위 없는 고유벡터도 같이 — 부호 규약을 되짚을 수 있게
                "vector": [round(float(x), 4) for x in v],
            }
        )
    return {
        "tenors": tenors,
        "obs": int(n_obs),
        "totalVariance": round(total, 4),
        "components": comps,
        "eigenvalues": [round(float(x), 6) for x in lam],
    }


def rolling_sums(chg: np.ndarray, window: int, count: int) -> np.ndarray | None:
    """끝에서부터 `count` 개의 **겹치는** `window` 일 누적 변화. 모양 (count, 테너).

    ⚠ 창이 겹친다 — 「지난 20영업일에 걸쳐 잰 5일 변화」라서 그렇다. 이번 창도 그 20 에
      **들어 있다**(평균을 1/20 만큼 제 쪽으로 당긴다 — 이격을 **덜** 나오게 하는 쪽이라
      과장하지 않는다). 빼고 재려면 여기 한 줄이다.
    """
    need = window + count - 1
    if chg.shape[0] < need:
        return None
    tail = chg[-need:]
    return np.array([tail[i : i + window].sum(axis=0) for i in range(count)], dtype=float)


def decompose(chg: np.ndarray, comps: list[dict], window: int) -> dict:
    """최근 `window` 영업일 누적 변화를 세 요인으로 쪼갠다. **이격의 자**도 같이 낸다.

    정확한 셈이다 — 고유벡터가 직교하므로 변화 벡터를 각 벡터에 **사영**하면 끝이고,
    남는 것이 잔차다. 「추정」이 아니라 좌표 변환이라 가정이 없다.

    ★ [OWNER 2026-11-18] 「5영업일 변화량을 **지난 20영업일 변화량 평균 대비 얼마나
      이격**인지」 ⇒ 같은 5일 분해를 지난 `NORM_DAYS` 영업일에 걸쳐 돌려 **|기여|의 평균**을
      낸다. 그것이 요인마다 **제 크기의 자**다. 화면은 나누기만 한다(`lib/risk.ts`).
    ⚠ 자는 **절댓값의 평균**이다. 부호 있는 평균을 쓰면 오르내림이 상쇄돼 자가 0 에
      가까워지고 이격이 무한대로 튄다.
    """
    if chg.shape[0] < window:
        return {"window": window, "total": None, "parts": [], "residual": None,
                "normDays": NORM_DAYS, "normTotal": None, "normResidual": None}
    d = chg[-window:].sum(axis=0)
    #   자를 잴 창 묶음. 자료가 모자라면 **자가 없다**(화면이 「이격」 보기를 못 연다).
    roll = rolling_sums(chg, window, NORM_DAYS)
    parts = []
    recon = np.zeros_like(d)
    roll_recon = None if roll is None else np.zeros_like(roll)
    for c in comps:
        v = np.array(c["vector"], dtype=float)
        score = float(d @ v)
        contrib = score * v
        recon = recon + contrib
        #   같은 사영을 지난 창 스무 개에 돌려 **그 요인의 평소 크기**를 잰다.
        norm_bp = None
        norm_score = None
        if roll is not None:
            r_scores = roll @ v
            r_contrib = r_scores[:, None] * v[None, :]
            roll_recon = roll_recon + r_contrib
            norm_bp = [round(float(x), 3) for x in np.abs(r_contrib).mean(axis=0)]
            norm_score = round(float(np.abs(r_scores).mean()), 3)
        parts.append(
            {
                "k": c["k"],
                "name": c["name"],
                "score": round(score, 3),
                #   그 요인이 테너별로 설명한 bp
                "bp": [round(float(x), 2) for x in contrib],
                #   **자** — 지난 NORM_DAYS 영업일에 걸쳐 잰 같은 수의 |평균|
                "normBp": norm_bp,
                "normScore": norm_score,
            }
        )
    resid = d - recon
    norm_total = None
    norm_resid = None
    if roll is not None and roll_recon is not None:
        norm_total = [round(float(x), 3) for x in np.abs(roll).mean(axis=0)]
        norm_resid = [round(float(x), 3) for x in np.abs(roll - roll_recon).mean(axis=0)]
    return {
        "window": window,
        "total": [round(float(x), 2) for x in d],
        "parts": parts,
        "residual": [round(float(x), 2) for x in resid],
        "normDays": NORM_DAYS,
        "normTotal": norm_total,
        "normResidual": norm_resid,
    }


def build() -> dict:
    health = get("health")
    s3 = get("surface3d")
    swap = s3["pools"]["swap"]
    tenors, used, chg = aligned_changes(swap)

    full = pca(chg, tenors)
    recent = pca(chg[-RECENT_DAYS:], tenors) if chg.shape[0] >= RECENT_DAYS else None
    now = dt.datetime.now().astimezone()

    return {
        "generated": now.isoformat(timespec="seconds"),
        "today": now.date().isoformat(),
        "asof": health["asof"],
        "freshness": health["freshness"],
        "basis": "변동성 기준",
        "signRule": [
            "PC1 레벨 — 로딩 합이 양수. 점수가 +면 커브 전체가 올랐다.",
            "PC2 스팁 — (장기 − 단기) 로딩이 양수. 점수가 +면 스티프닝이다.",
            "PC3 커브 — (2×벨리 − 양끝) 로딩이 양수. 점수가 +면 벨리가 비싸진다.",
        ],
        "scaleRule": "로딩은 √λ 로 재규격했다 — 「그 요인 1σ 가 그 테너를 미는 bp」다.",
        "from": used[0] if used else None,
        "to": used[-1] if used else None,
        "full": full,
        "recent": recent,
        "recentDays": RECENT_DAYS,
        "decomposition": decompose(chg, full["components"], DECOMP_DAYS),
        "sources": [
            {
                "id": "swap",
                "label": "IRS 제로커브 일별 변화분",
                "table": "mkt_irs_close (레거시 /api/surface3d pools.swap)",
                "from": used[0] if used else "",
                "to": used[-1] if used else "",
                "obs": int(chg.shape[0]),
                "note": "여덟 테너가 다 있는 연달은 두 날 사이만 센다",
            },
        ],
        "absent": [
            {
                "id": "te",
                "label": "추적오차 기준",
                "reason": "추적오차는 북과 벤치마크가 있어야 정의돼요. 둘 다 없어서 "
                          "변동성 기준만 냈어요.",
            },
            {
                "id": "credit",
                "label": "크레딧 · 캐리 기여도",
                "reason": "같은 분해에 넣으려면 테너 집합이 같아야 하는데 크레딧 풀은 달라요. "
                          "금리 커브만 쪼갰어요.",
            },
            {
                "id": "position",
                "label": "내 북의 요인 노출",
                "reason": "북 포지션이 어디에도 없어요. 커브 자체의 분해만 보여요 — "
                          "「내가 어느 요인에 얼마나 걸려 있나」는 못 말해요.",
            },
        ],
    }


def summarise(d: dict) -> None:
    print(f"\nasof {d['asof']} · {d['from']} ~ {d['to']} · 관측 {d['full']['obs']}")
    print(f"테너 {' '.join(d['full']['tenors'])}")
    for tag, blk in (("전체", d["full"]), (f"최근 {d['recentDays']}일", d["recent"])):
        if blk is None:
            continue
        print(f"\n[{tag}]")
        for c in blk["components"]:
            print(f"  PC{c['k']} {c['name']:4} 설명력 {c['share']:5.2f}% "
                  f"(누적 {c['cumShare']:5.2f}%) · 요인 σ {c['sigma']:6.3f}bp")
            print(f"       로딩(bp) {['%.2f' % x for x in c['loadings']]}")
    dec = d["decomposition"]
    if dec["total"] is not None:
        print(f"\n최근 {dec['window']}영업일 변화(bp) {dec['total']}")
        for p in dec["parts"]:
            print(f"  {p['name']:4} 점수 {p['score']:8.3f} → {p['bp']}")
        print(f"  잔차 {dec['residual']}")
    print(f"\n원천 {len(d['sources'])} · 못 담은 것 {len(d['absent'])}")


def write(data: dict) -> None:
    """쓰고 **되읽는다.** 「썼다」와 「읽힌다」는 다르다."""
    OUTDIR.mkdir(parents=True, exist_ok=True)
    out = OUTDIR / f"{NAME}.json"
    out.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    back = json.loads(out.read_text(encoding="utf-8"))
    assert back["full"]["components"] == data["full"]["components"], "되읽은 수가 다르다"
    kb = out.stat().st_size / 1024
    print(f"\n[쓴 뒤 되읽음] public/data/{NAME}.json · {kb:.0f}KB "
          f"· 성분 {len(back['full']['components'])} · 원천 {len(back['sources'])} "
          f"· 못 담은 것 {len(back['absent'])}")


def main(argv: list[str]) -> int:
    data = build()
    summarise(data)
    if "--write" in argv:
        write(data)
    else:
        print("\n(건조 실행 — 파일은 쓰지 않았다. `--write` 를 붙여라.)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
