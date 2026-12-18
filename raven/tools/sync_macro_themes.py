# -*- coding: utf-8 -*-
"""레인 → **엔진이 읽는 사본**으로 거시 테마를 옮긴다. [OWNER 2026-12-02 결정 A]

    python tools/sync_macro_themes.py            # 재고 비교만 — **아무것도 안 쓴다** (기본)
    python tools/sync_macro_themes.py --apply    # 조건이 다 맞으면 복사한다
    python tools/sync_macro_themes.py --json     # 기계가 읽는 한 줄

★★★ **왜 생겼나 (실측 2026-12-02).** `macro_themes_daily.csv` 가 두 벌이었다.

    03_data/krw-macro-vintage/out/…   레인이 **매일** 다시 받는다        ← 계기가 읽었다
    02_apps/sauron-v2/backend/data/…  엔진(`momentum.py:96`)이 읽는다    ← **2026-09-07 에 멈춤**

`momentum.py:92-95` 는 「아침 굽기가 레인에서 여기로 **복사한다**」고 적어 뒀는데, 그
복사를 하는 스크립트가 **어디에도 없었다**(`.ps1`·`.bat`·`.cmd` 전수 0건). 그 파일은
2026-09-09 에 한 번 커밋된 **픽스처**였고, 주석이 「복사기가 있다」고 말해서 84일간
아무도 의심하지 않았다. 그 사이 덤프는 **레인의 날짜**를 엔진의 9월 값 위에 찍었다
— 「묶은 값에 신선한 날짜」를 막으려 넣은 덮어쓰기가 거꾸로 세탁을 했다.

⇒ 이 자가 **그 복사기**다. 계기 쪽은 결정 B 가 이미 고쳤다(레지스트리가 엔진 사본을
  잰다) ⇒ 이 자가 돌면 그 자리가 **저절로** current 로 돌아온다.

── 규율 넷 (오너가 못 박았다) ────────────────────────────────────────────────
① **겹치는 날은 한 값도 달라서는 안 된다.** 다르면 **멈추고 적는다** — 복사하지 않는다.
   레인이 과거를 다시 쓴 것이라면 그것은 복사 사고가 아니라 **동결 위반**이고,
   사람이 봐야 한다(사전등록이 걸려 있다).
② **원천의 내용 최신일이 과녁보다 새로울 때만** 복사한다. 같거나 더 낡으면 할 일 0.
③ **임시 파일에 쓰고 이름을 바꾼다** — 엔진이 반쯤 쓰인 파일을 읽는 창을 없앤다.
④ **두 내용 날짜를 로그에 적는다.** 「복사했다」가 아니라 「무엇에서 무엇으로」.

⚠ **이 자는 `sauron-v2` 의 «자료 파일 한 장»만 쓴다 — 코드는 안 건드린다.** 그리고 그
  파일은 **git 이 추적한다**(`caa6bff9`) ⇒ 복사하면 그 리포의 작업 트리가 더러워진다.
  커밋은 **하지 않는다** — 남의 리포에 커밋하지 않는다는 규율이 먼저다.
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
ARGUS = HERE.parent
APPS = ARGUS.parent
PROJECT = APPS.parent

SRC = PROJECT / '03_data' / 'krw-macro-vintage' / 'out' / 'macro_themes_daily.csv'
#: `backend/app/momentum.py:96` 의 `THEMES_CSV` 와 **같은 자리**여야 한다.
DST = APPS / 'sauron-v2' / 'backend' / 'data' / 'macro_themes_daily.csv'

DATE_COL = 'date'
#: 동결 지문의 끝 — 오너가 「겹치는 날(≤ 이 날)」이라 적은 그 날.
FROZEN_THROUGH = '2026-09-07'


def read_rows(p: pathlib.Path) -> tuple[list[str], dict[str, dict[str, str]]]:
    """`(열 이름, {날짜: 행})`. BOM 을 먹는다 — 두 파일 다 `utf-8-sig` 다."""
    with p.open(encoding='utf-8-sig', newline='') as fh:
        r = csv.DictReader(fh)
        cols = list(r.fieldnames or [])
        rows = {}
        for row in r:
            d = (row.get(DATE_COL) or '').strip()[:10]
            if d:
                rows[d] = row
    return cols, rows


#: ★★★ **왕복 잡음과 값 변경을 가르는 선** (실측 2026-12-02). 첫 판은 `float(a)==float(b)`
#:   로 댔고 **5,536칸이 「다르다」**고 나왔다. 그런데 전부 `neer` 열의 **마지막 1~2자리**
#:   였다 — `99.2146580921786` 대 `99.21465809217862`. 두 파일이 같은 수를 **다른 자리수로
#:   적은 것**이다(pandas 가 쓸 때의 repr 차이). 상대오차 1e-14 급이고 NEER 은 지수라
#:   그 자리는 **10의 −12 지수 포인트**다 — 어떤 화면도 어떤 셈도 그걸 안 본다.
#:   ⇒ 그대로 두면 **복사기가 영영 멈춰 있는다**(잡음이 늘 있으므로). 그게 이 자가
#:     막으려던 것보다 나쁘다.
#:   ⚠ 그래도 잡음을 **지우지 않고 센다** — 아래가 둘을 따로 돌려준다. 「0이다」와
#:     「작다」는 다른 말이고, 다음 사람이 그 수를 봐야 한다.
TOL_REL = 1e-9


def num_diff(a: str, b: str) -> tuple[bool, float]:
    """`(같은가, 상대차)`. 글자 비교는 포맷 차이에 속는다(`3.4` vs `3.40`).

    같지 않으면 상대차를 함께 준다 — 부르는 쪽이 **잡음과 값 변경을 가른다**.
    수로 못 읽는 글자가 갈리면 상대차는 `inf`(= 반드시 사람이 본다).
    """
    a, b = (a or '').strip(), (b or '').strip()
    if a == b:
        return True, 0.0
    if a == '' or b == '':
        return False, float('inf')
    try:
        fa, fb = float(a), float(b)
    except ValueError:
        return False, float('inf')
    if fa == fb:
        return True, 0.0
    scale = max(abs(fa), abs(fb))
    return False, (abs(fa - fb) / scale if scale else abs(fa - fb))


def compare(src: pathlib.Path, dst: pathlib.Path, through: str = FROZEN_THROUGH) -> dict:
    """겹치는 날(≤ `through`)의 **모든 칸**을 댄다. 순수에 가깝다 — 읽고 셈만 한다."""
    scols, srows = read_rows(src)
    dcols, drows = read_rows(dst)

    shared_cols = [c for c in scols if c in dcols and c != DATE_COL]
    overlap = sorted(d for d in srows.keys() & drows.keys() if d <= through)

    diffs: list[dict] = []       # 값이 **갈린** 칸 (사람이 봐야 한다)
    noise: list[dict] = []       # 같은 수를 다른 자리수로 적은 칸
    for d in overlap:
        for c in shared_cols:
            sv, dv = srows[d].get(c, ''), drows[d].get(c, '')
            same, rel = num_diff(sv, dv)
            if same:
                continue
            cell = {'date': d, 'col': c, 'lane': sv, 'engine': dv, 'rel': rel}
            (noise if rel <= TOL_REL else diffs).append(cell)

    worst = max((n['rel'] for n in noise), default=0.0)
    by_col: dict[str, int] = {}
    for n in noise:
        by_col[n['col']] = by_col.get(n['col'], 0) + 1

    return {
        'src': str(src), 'dst': str(dst),
        'srcContent': max(srows) if srows else None,
        'dstContent': max(drows) if drows else None,
        'srcRows': len(srows), 'dstRows': len(drows),
        'overlapDays': len(overlap),
        'overlapFrom': overlap[0] if overlap else None,
        'overlapThrough': overlap[-1] if overlap else None,
        'sharedCols': len(shared_cols),
        'colsOnlyInLane': [c for c in scols if c not in dcols],
        'colsOnlyInEngine': [c for c in dcols if c not in scols],
        'cellsCompared': len(overlap) * len(shared_cols),
        'diffCount': len(diffs),
        'diffs': diffs[:20],
        #   잡음은 **지우지 않고 센다** — 「0이다」와 「작다」는 다른 말이다.
        'noiseCount': len(noise),
        'noiseWorstRel': worst,
        'noiseByCol': by_col,
        'noise': noise[:5],
    }


def copy_atomically(src: pathlib.Path, dst: pathlib.Path) -> int:
    """임시 파일에 쓰고 **이름을 바꾼다** — 엔진이 반쯤 쓰인 파일을 읽는 창을 없앤다."""
    tmp = dst.with_name(dst.name + '.tmp')
    tmp.write_bytes(src.read_bytes())
    os.replace(tmp, dst)          # 같은 볼륨이므로 원자적이다
    return dst.stat().st_size


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--apply', action='store_true',
                    help='조건이 다 맞으면 **복사한다** (기본은 비교만)')
    #   ★★★ 규율 ①을 **사람이 한 번** 넘는 문. 예약 단계는 이 플래그를 **절대 안 단다**
    #   — 그래야 레인이 과거를 다시 쓰는 날 밤에 복사가 **멈춘다**. 넘을 때는 무엇을
    #   받아들였는지 로그에 수로 남긴다(「승인했다」가 아니라 「몇 칸을 받았다」).
    ap.add_argument('--accept-overlap-diff', action='store_true',
                    help='겹치는 날의 값 차이를 **알고서** 받아들인다 (오너 승인 필요)')
    ap.add_argument('--json', action='store_true')
    a = ap.parse_args()

    for p in (SRC, DST):
        if not p.exists():
            print(f'⛔ 없는 파일: {p}')
            return 2

    r = compare(SRC, DST)

    if a.json:
        print('SYNC_THEMES_JSON ' + json.dumps(r, ensure_ascii=False))
    else:
        print(f'  레인   {r["srcContent"]} · {r["srcRows"]}행  {SRC}')
        print(f'  엔진   {r["dstContent"]} · {r["dstRows"]}행  {DST}')
        print(f'  겹침   {r["overlapDays"]}일 ({r["overlapFrom"]} → {r["overlapThrough"]})'
              f' × 열 {r["sharedCols"]} = **{r["cellsCompared"]:,}칸**')
        if r['colsOnlyInLane'] or r['colsOnlyInEngine']:
            print(f'  ⚠ 레인에만 있는 열 {r["colsOnlyInLane"]}'
                  f' · 엔진에만 있는 열 {r["colsOnlyInEngine"]}')
        print(f'  **값이 갈린 칸 {r["diffCount"]}**'
              f'  ·  왕복 잡음 {r["noiseCount"]} (최대 상대차 {r["noiseWorstRel"]:.2e}'
              f' · 열 {r["noiseByCol"] or "-"})')
        for d in r['diffs']:
            print(f'    ⛔ {d["date"]} {d["col"]}: 레인 {d["lane"]} ≠ 엔진 {d["engine"]}'
                  f'  (상대차 {d["rel"]:.3e})')
        for n in r['noise'][:3]:
            print(f'    · (잡음) {n["date"]} {n["col"]}: {n["lane"]} vs {n["engine"]}'
                  f'  (상대차 {n["rel"]:.1e})')

    #   ① 겹치는 과거가 갈렸으면 **멈춘다** — 동결 위반일 수 있고 사람이 봐야 한다.
    if r['diffCount'] and not a.accept_overlap_diff:
        print(f'⛔ 겹치는 날의 값이 {r["diffCount"]}칸 다르다 — **복사하지 않는다.** '
              '레인이 과거를 다시 썼다는 뜻이고, 그건 복사 사고가 아니라 동결 위반이다.')
        return 3
    if r['diffCount']:
        #   넘은 자리를 **수로** 남긴다 — 다음 사람이 「무엇을 받아들였나」를 읽을 수 있게.
        print(f'⚠ 겹치는 날의 값 {r["diffCount"]}칸을 **알고서 받아들였다** '
              f'(`--accept-overlap-diff`). 갈린 열: '
              f'{sorted({d["col"] for d in r["diffs"]})} …')

    #   ② 새로울 때만.
    if not (r['srcContent'] and r['dstContent'] and r['srcContent'] > r['dstContent']):
        print(f'· 할 일 없음 — 레인({r["srcContent"]})이 엔진({r["dstContent"]})보다 '
              '새롭지 않다.')
        return 0

    if not a.apply:
        print(f'→ 복사할 수 있다: {r["dstContent"]} → {r["srcContent"]} '
              f'(`--apply` 를 붙여라)')
        return 0

    n = copy_atomically(SRC, DST)
    #   ④ 「복사했다」가 아니라 **무엇에서 무엇으로**.
    print(f'[복사했다] {r["dstContent"]} → {r["srcContent"]} · {n:,}바이트 · {DST}')
    print('⚠ `sauron-v2` 의 작업 트리가 더러워졌다(그 파일은 git 이 추적한다). '
          '커밋은 하지 않는다 — 남의 리포다.')
    print('⚠ 엔진은 **뜰 때** 이 파일을 읽는다 ⇒ `:8200` 재시작이 남아 있다.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
