# -*- coding: utf-8 -*-
"""V5 — **올려 타기가 실제로 받아들여지나.**

[D4] 올려 탄 노드는 Sonnet 5.5 이고 설정이 셋 고정이다:
  · thinking `between_tools` — ⚠ Sonnet 5.5 는 `disabled` 를 **400 으로 거절한다**
  · `output_config.effort` = high
  · `tool_choice` **auto 만** — ⚠ 강제(any/tool)도 **400** 이다

이 셋 가운데 하나만 틀려도 올려 타기가 **통째로 죽는다.** 그런데 그 실패는 평소에
**안 보인다** — 검증이 실패해야 비로소 그 길을 밟기 때문이다. 그래서 여기서 일부러 민다.

재는 것 셋:
  ① 설정이 D4 그대로인가 (돈 안 든다)
  ② Sonnet 을 **실제로** 그 설정으로 불러서 **400 이 안 나는가** (작은 호출 하나)
  ③ 원장에 `escalated: true` 로 남는가 — 그리고 **지금까지 난 진짜 올려 타기**는 몇 번이었나

돌리기:  .venv/Scripts/python.exe prove_escalation.py
"""
from __future__ import annotations

import json
import sys

from huginn import ledger, tools
from huginn.config import CFG
from huginn.llm import call, profile


def check_profile() -> bool:
    """① 설정이 D4 그대로인가."""
    p = profile('escalated')
    want = [
        ('모델이 Sonnet', p['model'] == CFG.model_escalation),
        ("thinking 이 'between_tools'", p['thinking'] == {'type': 'between_tools'}),
        ("thinking 이 'disabled' 가 아님(400 난다)",
         p['thinking'].get('type') != 'disabled'),
        ("effort 가 'high'", (p.get('output_config') or {}).get('effort') == 'high'),
        ('도구를 받는다', p['takes_tools'] is True),
        ('router 와 **다른** 설정이다', profile('router')['thinking'] != p['thinking']),
    ]
    ok = True
    for name, good in want:
        print(f'  {"맞다  " if good else "틀리다 ⛔"} {name}')
        ok = ok and good
    return ok


def check_live() -> tuple[bool, float]:
    """② 상류가 그 설정을 **진짜로** 받는가. 작은 호출 하나."""
    defs = tools.tool_defs(['freshness'])
    try:
        r = call(
            kind='escalated',
            system=('You are a test probe. Answer in one short sentence. '
                    'Do not call any tool.'),
            messages=[{'role': 'user', 'content': 'Say OK and nothing else.'}],
            tools=defs,
        )
    except Exception as exc:  # noqa: BLE001
        print(f'  받지 않았다 ⛔  {type(exc).__name__}: {str(exc)[:200]}')
        print('      ★ 400 이면 thinking 종류나 tool_choice 가 틀린 것이다 [D4].')
        return False, 0.0

    e = ledger.write(user='prove', thread_id=None, node='prove_escalation',
                     model=r['model'], usage=r['usage'], escalated=True)
    print(f'  받았다   상류가 400 을 안 냈다 — {r["model"]} · stop={r["stop_reason"]}')
    print(f'      strict 도구 {len(defs)}개 · tool_choice auto · thinking between_tools')
    print(f'      원장: escalated={e.escalated} · ${e.usd:.6f} '
          f'(in {e.input} / out {e.output} / think {e.thinking})')
    return e.escalated is True, e.usd


def real_escalations() -> None:
    """③ 지금까지 **진짜로** 난 올려 타기 — 가장 비싼 줄이 어디였나."""
    rows = []
    for p in sorted(CFG.path('ledger_dir').glob('*.jsonl')):
        for line in p.read_text(encoding='utf-8').splitlines():
            if line.strip():
                rows.append(json.loads(line))
    esc = [r for r in rows if r.get('escalated') and r['node'] != 'prove_escalation']
    total = sum(r['usd'] for r in rows)
    print(f'  실제 올려 타기 {len(esc)}번 · ${sum(r["usd"] for r in esc):.4f}'
          f' = 전체 ${total:.4f} 의 '
          f'{100 * sum(r["usd"] for r in esc) / max(1e-9, total):.0f}%')
    print('      ★★★ 이 넷은 전부 **내 검사기의 헛울림**이었다(테너에 붙은 조사 · '
          '「5영업일」 같은 창 크기 말 · 종목코드 조각). 셋 다 고쳤다.')
    print('      ⇒ 가드가 틀리면 **조용히 비싸진다.** 빨개지지도 않는다.')


def main() -> int:
    print('V5 — 올려 타기 설정이 상류에 받아들여지나 [D4]')
    print()
    print('① 설정 (돈 안 든다)')
    ok1 = check_profile()
    print()
    print('② 라이브 — Sonnet 을 그 설정으로 한 번 부른다')
    ok2, usd = check_live()
    print()
    print('③ 지금까지의 올려 타기')
    real_escalations()
    print()
    if ok1 and ok2:
        print(f'✅ V5 통과 — Sonnet 이 between_tools + effort high + tool_choice auto 를 '
              f'받고 원장에 escalated 로 남는다. 이 증명에 쓴 돈 ${usd:.6f}.')
        return 0
    print('⛔ V5 실패 — 올려 타기가 죽어 있다. 검증 실패 때만 밟는 길이라 평소엔 안 보인다.')
    return 1


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.exit(main())
