# -*- coding: utf-8 -*-
"""수 스냅샷 — **모든 화면의 모든 수를 글자 그대로** 뽑아 둔다.

    uv run apps/web/measure/numbers.py --tag before
    uv run apps/web/measure/numbers.py --tag after
    uv run apps/web/measure/numbers.py --diff before after     # 비면 통과

왜 있나 — 인터페이스만 고치는 세션의 수락 기준이 **「모든 화면의 모든 수가 똑같다」**이고,
그것을 눈으로 지킬 수는 없다(화면 34개). 서식기·자료·라우트를 안 건드렸다는 말은 **증거가
아니라 주장**이다.

⚠ **화면에 찍힌 글자를 본다** — 자료 파일이 아니다. 둘은 다르다: 자료가 같아도 서식기 한
  줄이 바뀌면 화면의 수가 바뀌고, 그게 이 세션에서 제일 쉽게 나는 사고다.
⚠ 기준일처럼 «오늘»에 딸린 수는 하루가 지나면 바뀐다. 그래서 before/after 는 **같은 날
  같은 덤프**에서 떠야 한다(세션 안에서 덤프를 다시 돌리지 않는다).

★★★ **알려진 «시계» 한 자리** (실측 2026-11-05, 같은 덤프에서 두 번 떠서 대조):
  34화면 12,732개 중 **딱 하나**가 run 마다 움직인다 — `today/home` 의 index 7 이고
  `lib/today.ts` 의 `clockLabel()`(`YY.MM.DD HH:MM`)의 **분** 자리다. 그 밖 33화면은
  **글자까지 같다**(호가 둘 포함 — 「라이브라서 흔들릴 것」이라는 의심이 틀렸다).
  ⇒ before/after 대사에서 `today/home` 에 **토막 하나만** 어긋나고 그 자리가 7 이면
    그것은 결함이 아니라 시계다. 그 화면을 다시 짓는 레인이 `clockLabel` 자리에
    손잡이를 달아 가리는 것이 옳고, **여기서 수를 추측해 걸러내지 않는다** —
    값으로 거르면 진짜 결함인 분·초가 같이 숨는다.
"""

from __future__ import annotations

import argparse
import json
import os
import pathlib
import sys

from playwright.sync_api import sync_playwright

WEB = pathlib.Path(__file__).resolve().parent.parent
REPO = WEB.parent.parent
DIAG = REPO / 'diag'

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from dumpid import StaleBaseline, stamp, verify  # noqa: E402
from volatile import ATTR as VOL_ATTR, live_screens  # noqa: E402
from text_guard import ROUTES  # noqa: E402  — 화면 목록은 한 자리에만 산다
from base import measure_base  # noqa: E402  — 과녁 주소는 **한 자리**에서

#   ★★★ [2026-11-30] 과녁이 **제품**이다 — 주소는 `measure/base.py` 한 자리에서 온다
#     (`text_guard` 가 5.4 S4 에서 먼저 옮겼고 이 셋만 남아 있었다). 앞 판의 기본값
#     `:3177` 은 **레거시 `@argus/web`** 이고 `measure_base()` 가 그 번호를 **거절한다** —
#     「기준선을 떴는데 다른 앱이었다」가 조용히 안 나게.
#   ⚠ `ARGUS_URL` 은 더 이상 안 읽는다. 워크트리에서는 `RAVEN_MEASURE_BASE` 다.
#   ⚠ 이 커밋 **앞의 기준선은 레거시 앱의 기준선**이고 폐기다 — 다시 떠야 한다.
BASE = measure_base()

PROBE = r"""() => {
  /*  보이는 글자 «잎»에서 수처럼 생긴 토막을 전부 뽑는다. 순서를 지킨다 —
      순서가 바뀌면 그것도 화면이 바뀐 것이다(열이 옮겨 갔다는 뜻). */
  const out = []
  const volatile = []
  for (const el of document.querySelectorAll('body *')) {
    let direct = ''
    for (const n of el.childNodes) if (n.nodeType === 3) direct += n.nodeValue
    const t = direct.trim()
    if (!t) continue
    const cs = getComputedStyle(el)
    if (cs.display === 'none' || cs.visibility === 'hidden') continue
    const r = el.getBoundingClientRect()
    if (r.width <= 1.5 || r.height <= 1.5) continue      // `.sr-only`
    if (cs.clipPath && cs.clipPath !== 'none') continue
    const hits = t.match(/-?\d[\d,]*\.?\d*/g)
    if (!hits) continue
    /*  ★ **흔들린다고 선언된 값은 따로 담는다** — 지우지 않는다.
        조용히 빼면 수가 줄고 「33인데 35라고 말하는」 꼴이 된다.
        선언은 조상까지 거슬러 본다(시계처럼 한 상자에 여러 토막이 선다). */
    let vol = null
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const v = n.getAttribute('__VOL_ATTR__')
      if (v !== null) { vol = v || '(까닭 없음)'; break }
    }
    for (const h of hits) (vol === null ? out : volatile).push(vol === null ? h : [h, vol])
  }
  return { nums: out, volatile }
}""".replace('__VOL_ATTR__', VOL_ATTR)


def shoot(tag: str, width: int) -> dict:
    #   ★★★ **재기 «전»의 덤프 id.** 뒤에서 다시 찍어 맞춰 본다 — 다르면 이 판은
    #     버린다(머리말 참조). 예약을 꺼도 `public/data` 는 안 얼어붙는다.
    before = stamp()
    data: dict[str, list[str]] = {}
    vols: dict[str, list] = {}
    #   ★ **화면째 라이브**인 것은 안 잰다 — 그리고 **안 쟀다고 적는다**
    #     (`measure/live_screens.json`). 35 인 척하며 둘을 조용히 빼지 않는다.
    live = live_screens()
    with sync_playwright() as p:
        br = p.chromium.launch(channel='chrome', headless=True)
        ctx = br.new_context(viewport={'width': width, 'height': 1000})
        for route in ROUTES:
            if route in live:
                print(f'  {route:18s} — 라이브(대사 안 함): {live[route]["why"][:46]}')
                continue
            pg = ctx.new_page()
            try:
                #   ⚠ **라이브 화면은 `networkidle` 도 `load` 도 안 닿는다.**
                #     `quotes/feed`·`quotes/bonds` 가 둘 다 만료로 「못 쟀다」가 됐다
                #     (끊이지 않는 하위 요청이 `load` 를 붙잡는다). 「검사를 못 돌렸다」가
                #     제품 결함으로 보고되면 그건 자의 결함이다 ⇒ `domcontentloaded` 뒤에
                #     **1.5초 정착**. 정착 시간을 짧게 두면 라이브 화면의 수가 아직 안 서서
                #     수 대사가 run 마다 흔들린다 — 그쪽이 더 나쁘다.
                #   ⚠ **문턱 60초.** `quotes/bonds` 가 HTML 을 주는 데 **42초**가 걸린다(실측 두 번:
                #     42.7s · 41.0s). 30초로 두면 그 화면이 세 폭 모두 「못 쟀다」로 빠지고, 기준선에
                #     **구멍**이 생긴다 — 「검사를 못 돌렸다」를 「통과」와 섞지 않는다.
                #     ⇒ 느린 것은 **제품 결함으로 따로 보고**하고(인계문), 자는 일단 재야 한다.
                pg.goto(f'{BASE}/{route}', wait_until='domcontentloaded', timeout=60000)
                pg.wait_for_timeout(1500)
                res = pg.evaluate(PROBE)
                data[route] = res['nums']
                if res['volatile']:
                    vols[route] = res['volatile']
            except Exception as e:  # noqa: BLE001
                data[route] = [f'<<LOAD FAILED: {str(e)[:80]}>>']
            print(f'  {route:18s} 수 {len(data[route])}')
            pg.close()
        ctx.close()
        br.close()
    DIAG.mkdir(exist_ok=True)
    out = DIAG / f'numbers_{tag}.json'
    #   ★★★ **기준선은 제가 나온 덤프를 들고 다닌다**(`measure/dumpid.py` 머리말).
    #     꼬리표가 없으면 대사기가 **거부**한다 — 「어느 덤프 것인지 모르는 기준선」을
    #     통과시키면 이 장치가 없는 것과 같다.
    #   ★★★ **재기 «뒤»의 덤프 id.** 재는 동안 누가 자료를 쓰면 여기서 갈린다.
    meta = stamp()
    if meta['dumpId'] != before['dumpId']:
        print()
        print('⛔ **재는 동안 자료가 바뀌었다 — 이 판은 버린다**(rc 2)')
        print(f'   앞 {before["dumpId"]} ({before["dumpAsof"]})')
        print(f'   뒤 {meta["dumpId"]} ({meta["dumpAsof"]})')
        print('   앞 화면은 옛 자료, 뒤 화면은 새 자료로 찍혔다 — **어느 한 순간의 화면이')
        print('   아니다**. 파일로 남기지 않는다(남기면 다음 사람이 기준선으로 쓴다).')
        print('   ⇒ 다시 재라. 예약 덤프는 `tools/dumps.py::paused()` 로 끄되, 그것만으로')
        print('     충분하지 않다 — 오늘 11:19·15:31·15:34 는 예약 밖에서 쓰였다.')
        raise SystemExit(2)
    out.write_text(
        json.dumps({
            '_dump': meta,
            #   ★ **담지 않은 화면을 겉에 적는다.** 「35 중 33 을 쟀다」가 보고의 모양이고,
            #     까닭과 만료는 `measure/live_screens.json` 이 들고 있다.
            '_live': {r: live[r] for r in sorted(live) if r in ROUTES},
            '_screens': {'all': len(ROUTES), 'measured': len(data), 'live': len(live)},
            '_volatile': vols,
            'routes': data,
        }, ensure_ascii=False, indent=1),
        encoding='utf-8',
    )
    nvol = sum(len(v) for v in vols.values())
    print(f'\n{sum(len(v) for v in data.values())}개 → {out.name}  [덤프 {meta["dumpId"]}]')
    print(f'화면 {len(data)}/{len(ROUTES)} 잼 · 라이브 {len(live)} 건너뜀 · 흔들린다고 선언된 수 {nvol}')
    return data


def _load(tag: str) -> tuple[dict, dict]:
    """스냅샷 하나 → (꼬리표, 화면별 수)."""
    d = json.loads((DIAG / f'numbers_{tag}.json').read_text(encoding='utf-8'))
    #   옛 평평한 모양(`{화면: [...]}`)은 꼬리표가 없다 ⇒ `verify` 가 거부한다.
    if isinstance(d, dict) and 'routes' in d and '_dump' in d:
        return d['_dump'], d['routes']
    return {}, d


def _audit(tag: str, meta: dict, rows: dict) -> list[str]:
    """스냅샷 하나가 **판정으로 쓸 만한가**. 못 쓸 까닭을 모아 돌려준다.

    ★★★ [D2] 「모든 화면이 안 뜬 스냅샷 둘이 **같다**로 통과한다」가 이 함수가 생긴
      까닭이다. 수를 세는 것으로는 못 막는다 — 0 == 0 이기 때문이다. **집합**을 본다.
    """
    why: list[str] = []
    live = set(live_screens())
    want = [r for r in ROUTES if r not in live]
    got = set(rows)

    missing = [r for r in want if r not in got]
    if missing:
        why.append(f'선언된 화면 {len(want)} 중 **{len(missing)}개가 없다**: ' + ' · '.join(missing[:6])
                   + (' …' if len(missing) > 6 else ''))
    extra = sorted(got - set(want))
    if extra:
        why.append(f'선언에 없는 화면이 들어 있다: {" · ".join(extra[:6])}')

    #   못 뜬 흔적 — 그 화면의 수는 「0 개」가 아니라 **「안 쟀다」**이다.
    failed = [r for r, v in rows.items() if any(str(x).startswith('<<LOAD FAILED') for x in v)]
    if failed:
        why.append(f'**못 뜬 화면 {len(failed)}개**: ' + ' · '.join(failed[:6]))
    empty = [r for r, v in rows.items() if not v]
    if empty:
        why.append(f'수가 **한 개도 없는 화면 {len(empty)}개**: ' + ' · '.join(empty[:6]))

    declared = (meta or {}).get('screens') or {}
    if declared and declared.get('measured') != len(rows):
        why.append(f'겉에 적힌 수({declared.get("measured")})와 실제 화면 수({len(rows)})가 다르다')
    return why


def diff(a: str, b: str) -> int:
    ma, pa = _load(a)
    mb, pb = _load(b)
    #   ★★★ **다른 덤프끼리는 대사하지 않는다.** 자료가 움직인 화면이 「차이」로 찍히고,
    #     그걸 사람이 손으로 가려야 한다 — 두 번 그랬고 두 번째는 10화면이었다.
    try:
        verify(ma, f'numbers_{a}.json')
        verify(mb, f'numbers_{b}.json')
    except StaleBaseline as e:
        print(f'⛔ 묵은 기준선 — **대사를 안 돌렸다**\n{e}')
        return 2

    #   ★★★ [D2] **빈 것·못 뜬 것을 「같다」로 읽지 않는다.** 집합부터 본다.
    sick = [(f'numbers_{a}.json', w) for w in _audit(a, ma, pa)]
    sick += [(f'numbers_{b}.json', w) for w in _audit(b, mb, pb)]
    if sick:
        print('⛔ **판정이 아니다** — 스냅샷이 화면을 다 못 담았다(rc 2):')
        for where, w in sick:
            print(f'   · {where}: {w}')
        print('   ⇒ 「다 같다」와 「아무것도 못 쟀다」는 **같은 보고가 아니다**. 다시 재라.')
        return 2
    if set(pa) != set(pb):
        only_a, only_b = sorted(set(pa) - set(pb)), sorted(set(pb) - set(pa))
        print('⛔ 두 스냅샷의 **화면 집합이 다르다**(rc 2):')
        if only_a:
            print(f'   {a} 에만: {" · ".join(only_a)}')
        if only_b:
            print(f'   {b} 에만: {" · ".join(only_b)}')
        return 2

    bad = 0
    for route in sorted(set(pa) | set(pb)):
        x, y = pa.get(route, []), pb.get(route, [])
        if x == y:
            continue
        bad += 1
        print(f'  ✗ {route}: {len(x)} → {len(y)}')
        #   처음 어긋난 자리를 집어 준다 — 「몇 개 다르다」만으로는 못 고친다.
        for i in range(max(len(x), len(y))):
            u = x[i] if i < len(x) else '∅'
            v = y[i] if i < len(y) else '∅'
            if u != v:
                print(f'      [{i}] {u!r} → {v!r}')
                break
    if bad == 0:
        live = len(live_screens())
        print(f'수 대사 **비었다** — {len(pa)}화면 · {sum(len(v) for v in pa.values())}개가 글자까지 같다'
              + (f' (라이브 {live}개는 선언으로 뺐다)' if live else ''))
    return 0 if bad == 0 else 1


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--tag')
    ap.add_argument('--width', type=int, default=1440)
    ap.add_argument('--diff', nargs=2, metavar=('A', 'B'))
    a = ap.parse_args(argv)
    if a.diff:
        return diff(*a.diff)
    if not a.tag:
        ap.error('--tag 나 --diff 가 필요하다')
    shoot(a.tag, a.width)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
