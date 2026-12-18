# -*- coding: utf-8 -*-
"""저장된 답을 **다시 채점한다 — 모델을 안 부른다.**

왜 있나: 2026-11-24 라이브에서 **기대값 쪽이 틀린 문항이 넷** 있었다(`Decimal` 을 수로
안 셌다). 그걸 고친 뒤 「모델이 정말 틀렸나」를 알려면 **답을 다시 재야** 하는데, 다시
부르면 돈이 또 든다. 답은 이미 `last_run.json` 에 있다 ⇒ **파일로 다시 센다.**

★★★ 채점 자는 **본체와 같은 것**을 쓴다 — `run_golden.score` 를 가져온다. 여기서 다시
  적으면 두 채점표가 생기고, 둘이 갈리는 날 **어느 쪽이 맞는지 아무도 모른다.**

⚠ 첫 판의 `last_run.json` 은 답을 **200자로 잘라** 적었다(그 뒤 고쳤다). 잘린 답에서 수를
  못 찾은 문항은 **「틀렸다」가 아니라 「못 셈한다」**로 따로 센다 — 뒤가 잘려 수가 사라진
  것과 모델이 수를 안 쓴 것을 **구별할 수 없기** 때문이다.

돌리기:  huginn-server/.venv/Scripts/python.exe evals/rescore.py
"""
from __future__ import annotations

import io
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent / 'huginn-server'))

from huginn.validate import numbers_in  # noqa: E402
from run_golden import load, refused, score  # noqa: E402

RUN = HERE / 'golden' / 'last_run.json'
OUT = HERE / 'golden' / 'last_run_rescored.json'
#   첫 판이 잘라 적은 길이. 이 길이에 **딱** 걸린 답은 뒤가 없다.
CUT = 200


def main() -> int:
    saved = json.loads(RUN.read_text(encoding='utf-8'))
    items = {x['id']: x for x in load()}

    rows, flipped, unknowable = [], [], []
    for old in saved['rows']:
        it = items.get(old['id'])
        if it is None:          # 셋에서 빠진 문항 — 조용히 넘기지 않는다
            unknowable.append((old['id'], '골든 셋에 없는 id'))
            continue
        run = {'answer': old['got'], 'stop': old.get('stop'),
               'agent': old.get('analyst'), 'secs': old.get('secs'),
               'threadId': f'golden-{old["id"]}'}
        new = score(it, run)
        for k in ('usd', 'calls', 'modelPath', 'escalationReason'):
            if k in old:
                new[k] = old[k]
        #   잘린 답을 **싸잡아 「판정 불가」로 밀면 여덟 문항이 조용히 사라진다.** 첫
        #   판이 그랬고, 그 여덟은 실은 **다 읽을 수 있었다**: 일곱은 보이는 앞부분에서
        #   「확인하지 못했다」고 **스스로 말하고**(자료는 있다 ⇒ 틀림), 하나는 수를
        #   적었는데 기대값과 달랐다. ⇒ 못 세는 것은 **「거절도 안 했고 수도 없는」**
        #   잘린 답뿐이다. 「모르겠다」를 넓게 잡으면 **점수가 올라가는 쪽으로** 틀린다.
        cut = len(old['got']) >= CUT
        if not new['pass'] and cut:
            if refused(old['got']):
                new['why'] = '자료가 있는데 「확인하지 못했다」고 답했다'
            elif not new.get('hit') and not numbers_in(old['got']):
                new['pass'] = None
                new['why'] = f'답이 {CUT}자에서 잘렸고 수도 거절도 없다 — 판정 불가'
                unknowable.append((old['id'], new['why']))
        elif bool(new['pass']) != bool(old['pass']):
            flipped.append((old['id'], old['pass'], new['pass'],
                            old.get('expected'), new.get('expected')))
        rows.append(new)

    ok = [r for r in rows if r['pass'] is True]
    bad = [r for r in rows if r['pass'] is False]
    unk = [r for r in rows if r['pass'] is None]
    print(f'다시 센 문항 {len(rows)} — 맞음 **{len(ok)}** · 틀림 {len(bad)} · '
          f'판정 불가 {len(unk)}')

    print()
    print('갈래별 (판정 불가는 분모에서 뺀다 — 모르는 것을 틀림으로 세지 않는다)')
    cats: dict[str, list[dict]] = {}
    for r in rows:
        cats.setdefault(r['category'], []).append(r)
    for c, rs in sorted(cats.items()):
        judged = [r for r in rs if r['pass'] is not None]
        n_ok = sum(1 for r in judged if r['pass'])
        pct = f'{100 * n_ok / len(judged):.0f}%' if judged else '—'
        print(f'  {c:9} {n_ok}/{len(judged)}  ({pct})   판정불가 {len(rs) - len(judged)}')

    if flipped:
        print()
        print(f'**판정이 뒤집힌 문항 {len(flipped)}** — 기대값을 고쳤기 때문이다')
        for i, was, now, eo, en in flipped:
            print(f'  {i:26} {was} → {now}   기대 {eo} → {en}')

    if bad:
        print()
        print(f'진짜 틀린 문항 {len(bad)}')
        for r in bad:
            print(f'  {r["id"]:26} 기대 {r.get("expected")} · 까닭 {r.get("why")}')
            print(f'     답: {r["got"][:110]}')

    if unk:
        print()
        print(f'판정 불가 {len(unk)} (답이 잘렸다 — 다음 라이브에서는 온 답이 남는다)')
        for r in unk:
            print(f'  {r["id"]:26} 기대 {r.get("expected")}')

    with io.open(OUT, 'w', encoding='utf-8', newline='') as fh:
        json.dump({'from': RUN.name, 'spentUsd': saved['spentUsd'], 'rows': rows},
                  fh, ensure_ascii=False, indent=1)
    print()
    print(f'적었다 → {OUT.name} · **모델을 부르지 않았다**(쓴 돈 $0)')
    return 0


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.exit(main())
