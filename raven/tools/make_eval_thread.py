# -*- coding: utf-8 -*-
"""[PASS 5.1 · R1] 관문이 **대화판을 재게** 할 가닥 하나를 만든다.

    python tools/make_eval_thread.py

★★★ 왜. `/huginn/t/<id>` 는 동적 주소라 내비에 없고 검사기의 목록은 내비에서 나온다
  ⇒ 그 화면이 **한 번도 안 재어졌다.** 재려면 **내용이 있는 가닥**이 하나 있어야
  한다(빈 가닥은 빈 자리를 그리고, 그걸 재는 것은 뜻이 없다).
⚠ 가닥의 임자는 **관문이 로그인하는 사람**(`gate_session.GATE_USER`)이다.
  ★★★ 첫 판은 **평가 사용자**(`config.toml` 의 `eval_users` 첫째)에게 줬다 —
    「데스크 목록에 섞이지 않게」가 까닭이었고 그 자체는 맞다. 그런데 5.0 이
    더한 **임자 확인**이 관문 쿠키의 사람(`gate@local`)에게 **403** 을 주고,
    화면은 `!r.ok` 면 **조용히 지나간다** ⇒ 턴이 안 그려지고 검사기가
    「본 칸 0 · 판 0」을 적었다(실측 2026-11-26). 로그인 화면이 아니어서
    `gate_session` 도 안 터졌다 — **문이 아니라 임자**에서 막힌 것이다.
  ⇒ 관문의 사람에게 준다. 그 사람은 허용목록에 없어 **브라우저로는 로그인이 안
    되고**(쿠키는 `AUTH_SECRET` 으로 찍는다), 질문을 하지 않으므로 하루 셈에도
    안 들어간다 — 평가 사용자에게 주던 까닭이 그대로 산다.
⚠ 모델을 **안 부른다.** 턴의 글은 이 파일이 적는다 — 관문은 **글자 배치**를 재는
  자이고 답의 내용은 과녁이 아니다.
⚠ id 를 `diag/eval_thread_id.txt` 에 적어 둔다. 검사기는 그 파일을 **읽는다** —
  이름을 두 자리에 적으면 한 자리가 낡는다.
"""
from __future__ import annotations

import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'huginn-server'))

sys.path.insert(0, str(ROOT / 'tools'))
from gate_session import GATE_USER       # noqa: E402  (이름은 저기 한 자리다)

THREAD_ID = 'th_gate_thread'
OUT = ROOT / 'diag' / 'eval_thread_id.txt'

#   긴 글 한 덩이 — 접힘과 가로 넘침을 **실제로** 재게 한다.
LONG = ('2026-01-01 은 휴장일이라 거래가 없었다. 직전 영업일 2025-12-31 의 '
        'IRS 3Y 는 3.03% 다. ') + ('데스크가 읽는 문장 길이를 재려고 글을 늘린다. ' * 10)


def main() -> int:
    from huginn import threads

    th = threads.create(THREAD_ID, GATE_USER)
    threads.append_turn(th, {'role': 'user',
                             'text': '2026-01-01 의 IRS 3Y 종가는 얼마인가'})
    threads.append_turn(th, {
        'role': 'assistant', 'text': LONG, 'asof': '2025-12-31',
        'sources': [{'table': 'sim_portfolio.mkt_irs_close',
                     'asof': '2025-12-31', 'rows': 1}],
        'gaps': [{'what': '2026-01-01 의 거래', 'reason': '휴장일이라 없다'}]})
    threads.remember_asof(th, '2025-12-31')
    threads.save(th)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(THREAD_ID + '\n', encoding='utf-8')
    print(f'가닥 {THREAD_ID} (임자 {GATE_USER}) · 턴 {len(th["turns"])}')
    print(f'주소 목록이 읽을 파일: {OUT.relative_to(ROOT)}')
    print(f'검사기가 돌 주소: huginn/t/{THREAD_ID}')
    print(json.dumps({'threadId': THREAD_ID, 'turns': len(th['turns'])},
                     ensure_ascii=False))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
