# -*- coding: utf-8 -*-
"""`:8200` 의 **무거운 응답**을 덤프 시각에 떠 둔다 — 화면이 요청 때 기다리지 않게.

    python scripts/dump_v2_cache.py            # 무엇을 뜰지 찍어만 본다
    python scripts/dump_v2_cache.py --write    # public/data/v2_cache/ 에 쓴다

★★★ **왜 있나 (실측 2026-12-02 · 레인 SPEED).** 화면 75개의 TTFB 중앙이 **64 ms** 인데
  셋만 꼭대기에 섰고, 그 셋의 무게가 **거의 전부 `:8200` 대기**였다:
    · `/scan/rv`      2,038 ms   `rv/analysis` 886 + `rv/analysis?h=3` 1,083 + 첫 칸 이력
    · `/curve/credit`   763 ms   `lab/creditdts` 589
    · `/scan/mr`        511 ms   `mr/board` 88 + `mr/history/*` 25벌(직렬 1,812)
  그리고 **나란히 불러도 안 빨라진다**(`Promise.all` 인데 TTFB 가 둘의 합에 앉는다)
  ⇒ 저쪽이 한 번에 하나를 처리한다. 우리 쪽에서 빨리 부르는 길이 없으므로 **안 부른다.**

★★★ **값이 안 바뀌는 까닭.** 여기서 **셈을 다시 하지 않는다** — `:8200` 이 준 JSON 을
  `payload` 에 **글자 그대로** 담는다. 읽는 자(`lib/v2cache.ts`)는 그 `payload` 를 돌려주고,
  파일이 없으면 **살아 있는 `:8200`** 으로 떨어진다. ⇒ 「조용히 다른 수」가 원리상 없다.

★★★ **왜 하루 세 번이면 되나 — 셋 다 T-1 종가다.** 실측 2026-12-02:
  `rv/analysis.asof.creditMatrix = 2026-12-01` · `mr/board.asof.bss = 2026-12-01` ·
  `lab/creditdts.asof = 2026-12-01`. `mr/board` 를 몇 분 사이 두 번 떠 sha256 이 같았다.
  `credit_matrix` 는 **구조적으로 한 날 늦고**(`CLAUDE.md`) 저쪽은 그것을 읽는다.
  ⇒ 장중에 안 움직이는 수라 덤프 박자로 떠도 **같은 수**다.
  ⚠ 깨지는 날의 신호: `_index.json` 의 `asof` 가 `check_asof` 와 갈린다. 그때 고칠 것은
    **박자**이고 이 설계가 아니다.

⚠ **`:8200` 은 읽기만 한다** — GET 뿐이고 몸통을 안 보낸다. 저쪽 코드·설정·포트를
  건드리지 않는다(레인 규약).
⚠ 안 뜬 경로는 **봉투를 안 쓴다**(0 을 쓰지 않는다). 읽는 쪽이 그 자리에서 살아 있는
  `:8200` 으로 떨어지고, `_index.json` 의 `failed` 가 그 사실을 적는다.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import pathlib
import re
import sys
import time
import urllib.error
import urllib.request

WEB = pathlib.Path(__file__).resolve().parent.parent
OUT = WEB / 'public' / 'data' / 'v2_cache'
BASE = os.environ.get('ARGUS_V2_BASE', 'http://127.0.0.1:8200')
INDEX = 'v2_cache/_index.json'

#   ★ `lib/scan.ts` 쪽 상수와 **같은 수**여야 한다 —
#     `app/(shell)/scan/_data.ts::RV_CARRY_MONTHS = 3`.
RV_CARRY_MONTHS = 3
#   ★ `rv/history` 의 창은 화면이 쓰는 그 하나다(`scan/rv/page.tsx` 의 `'52w'`).
RV_WINDOW = '52w'


def slug(p: str) -> str:
    """`lib/v2cache.ts::slug` 와 **같은 식**. 한쪽만 고치면 조용히 느려진다."""
    return re.sub(r'[^A-Za-z0-9._-]+', '_', p) + '.json'


def jsnum(v: object) -> str:
    """JS `String(n)` **과 같은 글자**.

    ★★★ **실제로 밟았다 (2026-12-02).** 첫 판은 그냥 `str(v)` 였다. `:8200` 이 주는
      `params.k` 는 JSON 실수 `2.0` 이라 파이썬이 **`'2.0'`** 이라 적었는데, 부르는 쪽
      (`app/(shell)/scan/_data.ts::mrHistory`)은 `String(2.0)` = **`'2'`** 로 짓는다 ⇒
      질의 글자가 한 글자 달라 **이력 25벌을 하나도 못 찾았다.** `rv/history` 는 셋 다
      글자라 맞았고 그래서 `scan/rv` 만 빨라졌다 — 그리고 `scan/mr` 은 **조용히 그대로**
      였다(살아 있는 `:8200` 으로 떨어지므로 값은 맞고 수만 안 줄었다).
    ⇒ 「아무것도 실패하지 않는 고장」의 교과서다. 잡은 것은 **after 측정의 TTFB** 였고
      (`scan/mr` 511 → 679·838), 가드는 **못 잡았다** — 제가 적은 경로끼리만 맞췄기
      때문이다. 그래서 `guards/v2cache-slug.test.ts` 가 이제 **부르는 쪽이 짓는 글자**로
      파일이 있나를 본다(JS 의 `URLSearchParams` 와 `String()` 으로 짓는다).
    """
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return str(v)
    #   JS 는 정수값 실수에 소수점을 안 붙인다(`String(2.0) === '2'`).
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    return str(v)


def get(p: str, timeout: float = 90.0) -> tuple[object | None, float, str]:
    url = f'{BASE}/api/{p}'
    t0 = time.perf_counter()
    try:
        req = urllib.request.Request(url, headers={'accept': 'application/json'})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            body = json.loads(r.read())
        return body, (time.perf_counter() - t0) * 1000, ''
    except urllib.error.HTTPError as e:
        return None, (time.perf_counter() - t0) * 1000, f'HTTP {e.code}'
    except Exception as e:                                   # noqa: BLE001
        return None, (time.perf_counter() - t0) * 1000, f'{type(e).__name__}: {e}'[:120]


def plan() -> list[str]:
    """뜰 경로 — **두 단계다.** 첫 응답이 둘째 단계의 목록을 준다.

    ⚠ 목록을 손으로 적지 않는다. 섹터·테너·보드 줄은 `:8200` 이 날마다 정하고,
      손으로 적으면 저쪽이 줄을 하나 더하는 날 **그 줄만 영원히 느리다**.
    """
    paths = ['rv/analysis', f'rv/analysis?h={RV_CARRY_MONTHS}', 'lab/creditdts', 'mr/board']
    rv, _, err = get('rv/analysis')
    if isinstance(rv, dict) and isinstance(rv.get('heat'), dict):
        heat = rv['heat']
        for s in heat.get('sectors', []):
            for t in heat.get('tenors', []):
                #   ★ `app/(shell)/scan/_data.ts::rvHistory` 가 짓는 질의와 **글자까지
                #     같아야** 한다 — `URLSearchParams({sector, tenor, window})` 의 순서다.
                paths.append(f"rv/history?sector={s['id']}&tenor={t}&window={RV_WINDOW}")
    else:
        print(f'  ⚠ rv/analysis 를 못 받아 이력 56칸을 못 적는다 — {err}')
    board, _, err = get('mr/board')
    if isinstance(board, dict) and isinstance(board.get('rows'), list):
        pr = board.get('params') or {}
        #   ★ `mrHistories(ids, params.window, params.k)` 가 짓는 그 질의다.
        for row in board['rows']:
            paths.append(
                f"mr/history/{row['id']}"
                f"?window={jsnum(pr.get('window'))}&k={jsnum(pr.get('k'))}")
    else:
        print(f'  ⚠ mr/board 를 못 받아 이력 25벌을 못 적는다 — {err}')
    #   같은 경로를 두 번 뜨지 않는다(순서는 지킨다 — 로그가 읽히게).
    return list(dict.fromkeys(paths))


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--write', action='store_true')
    a = ap.parse_args(argv)

    paths = plan()
    print(f'{BASE} · 경로 {len(paths)}개 · {"쓴다" if a.write else "찍어만 본다"}')
    if not a.write:
        for p in paths:
            print(f'  {p}  →  v2_cache/{slug(p)}')
        return 0

    OUT.mkdir(parents=True, exist_ok=True)
    ok: list[dict] = []
    failed: list[dict] = []
    asof: dict[str, object] = {}
    t0 = time.perf_counter()
    for p in paths:
        body, ms, err = get(p)
        if body is None:
            failed.append({'path': p, 'ms': round(ms, 1), 'err': err})
            print(f'  ✗ {p:<46} {ms:7.0f} ms  {err}')
            continue
        env = {'path': p, 'fetchedAt': dt.datetime.now().isoformat(timespec='seconds'),
               'payload': body}
        f = OUT / slug(p)
        #   같은 바이트면 **안 쓴다**? — 아니다. `fetchedAt` 이 늘 바뀌므로 늘 쓴다.
        #   그래야 `dump_all` 의 「rc 0 인데 안 썼다」 규율이 이 단계에도 걸린다.
        f.write_text(json.dumps(env, ensure_ascii=False), encoding='utf-8')
        if isinstance(body, dict) and 'asof' in body:
            asof[p] = body['asof']
        ok.append({'path': p, 'file': slug(p), 'ms': round(ms, 1),
                   'bytes': f.stat().st_size})
        print(f'  ok {p:<46} {ms:7.0f} ms  {f.stat().st_size:>8,} B')

    #   ★★★ **이번에 안 쓴 봉투는 지운다.** 실측 2026-12-02: 질의 글자가 바뀌어
    #     (`k=2.0` → `k=2`) 새 이름으로 다시 떴을 때 **옛 이름의 파일이 그대로 남았고**,
    #     그래서 「부르는 쪽 글자로 파일이 있나」를 보는 가드가 **심은 결함에 안 울었다**
    #     (옛 파일이 답을 대신 줬다). 값이 틀리지는 않는다 — 읽는 쪽은 **새 이름**을 찾고
    #     못 찾으면 살아 있는 `:8200` 으로 떨어진다 ⇒ 남은 파일은 아무도 안 읽는다.
    #     하지만 **가드를 눈멀게 하고** 디스크를 먹으므로 거둔다.
    #   ⚠ `_index.json` 은 **같은 폴더에 있다** — 빼지 않으면 걷고 다시 쓴다(첫 판이
    #     그랬고 「걷어낸 26개」에 그 이름이 섞여 나왔다). 봉투가 아니므로 제외한다.
    keep = {slug(r['path']) for r in ok} | {'_index.json'}
    swept = []
    for f in sorted(OUT.glob('*.json')):
        if f.name not in keep:
            f.unlink()
            swept.append(f.name)
    if swept:
        print(f'  걷어낸 묵은 봉투 {len(swept)}개: {", ".join(swept[:4])}'
              + (' …' if len(swept) > 4 else ''))

    #   ★ 색인은 **마지막에** 쓴다 — `dump_all` 이 이 파일의 mtime 으로 「썼나」를 센다.
    #     중간에 죽으면 색인이 안 바뀌고 그 단계가 **빨개진다**(조용히 넘어가지 않는다).
    (WEB / 'public' / 'data' / INDEX).write_text(json.dumps({
        'generated': dt.datetime.now().isoformat(timespec='seconds'),
        'base': BASE, 'n': len(ok), 'nFailed': len(failed),
        'seconds': round(time.perf_counter() - t0, 1),
        'asof': asof, 'paths': ok, 'failed': failed, 'swept': swept,
    }, ensure_ascii=False, indent=1), encoding='utf-8')

    print(f'\n떠 둔 것 {len(ok)} · 못 뜬 것 {len(failed)} · '
          f'{time.perf_counter() - t0:.1f}s · {OUT}')
    #   ★★★ **하나도 못 떴으면 실패다.** 「파일이 없으면 살아 있는 쪽으로 떨어진다」가
    #     설계이긴 하지만, 그것을 **조용한 정상**으로 두면 이 단계가 영영 안 도는 것을
    #     아무도 모른다 — 느려지기만 하는 고장은 아무것도 실패하지 않는다.
    if not ok:
        print('✗ 하나도 못 떴다 — :8200 이 안 서 있나? 화면은 느려질 뿐 수는 그대로다.')
        return 1
    return 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
