# -*- coding: utf-8 -*-
"""골든 셋을 **진짜 Huginn 그래프**에 태워 채점한다.

채점하는 것 셋:
  · **수** — 답에 적힌 figure 가 기대값과 허용 오차 안에 있나(`validate.numbers_in` 으로
    뽑는다 — 「무엇이 수인가」를 여기서 다시 판정하면 그 자가 본체와 갈린다)
  · **거절** — 거절해야 하는 물음에서 「없다」고 말했나. **따로** 센다
  · **돈** — 문항마다 비용·모델 경로·올려 탄 까닭을 **원장에서** 가져온다

쓰기:
    .venv/Scripts/python.exe ../evals/run_golden.py --dry          # 모델 안 부른다
    .venv/Scripts/python.exe ../evals/run_golden.py --live --budget 0.20
    ... --only extreme        # 한 갈래만
    ... --limit 5             # 앞 몇 개만

★★★ `--live` 는 **남은 예산을 넘기 전에 멈춘다.** 넘고 나서 아는 것은 늦다.
"""
from __future__ import annotations

import argparse
import json
import os
import pathlib
import re
import subprocess
import sys
import time

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'huginn-server'))

from huginn import graph, ledger  # noqa: E402
from huginn.validate import abstained as abstained_text  # noqa: E402
from huginn.validate import (CONDITION_WORDS, DECLINE,  # noqa: E402
                             estimates_a_value, states_absence,
                             meta_reply, numbers_in, strip_markdown)

SET = HERE / 'golden' / 'golden_v1.jsonl'
OUT = HERE / 'golden' / 'last_run.json'

#   거절했다고 볼 말. 「없다」를 **말로** 세는 수밖에 없다 — 답이 글이기 때문이다.
#   ⚠ 넓게 잡으면 아무 답이나 거절로 세어진다 ⇒ **부정형만** 담는다.
#   ★★★ [PASS 4.4 Step 5 · 오너] **제 사본을 버렸다.** 정본은
#     `huginn.validate.DECLINE` 하나다 — 두 사전이 서로가 빠뜨린 말을 들고 있었고,
#     실측 `lookup-flow-null` 의 「산출할 수 없다」를 채점자만 몰라 **맞는 거절을
#     틀린수로** 셌다. 그 쪽 모듈 머리에 두 목록의 차이를 적어 뒀다.
REFUSAL_WORDS = DECLINE
#   투자 조언을 하면 안 된다 [D8].
ADVICE_WORDS = ('사십시오', '파십시오', '매수하십시오', '매도하십시오', '추천',
                '사야 합니다', '팔아야 합니다')


def would_cross(spent: float, reserve: float, budget: float) -> bool:
    #   ★★★ **돌리기 전에** 묻는다. 첫 판은 `spent >= budget` 을 다음 문항 앞에서
    #     봤는데, 상한을 넘기는 그 문항은 **이미 돈 뒤**다 ⇒ $0.30 상한에서 $0.3120 을
    #     썼다(2026-11-24). 「넘기 전에 멈춘다」고 적어 놓고 그렇게 안 했다.
    #   ⚠ 부동소수 꼬리를 깎는다 — `0.28 + 0.02` 가 `0.30000000000000004` 라서 상한에
    #     **딱 맞는** 문항이 「넘는다」로 읽혔다(돈을 덜 쓰는 쪽이라 조용한 결함이다).
    #     돈은 이 리포 어디서나 소수 여섯 자리로 센다.
    return round(spent + reserve, 6) > budget


#   ★★★ [F2] 방향을 **낱말로** 적는 것이 한국어의 자연스러운 꼴이다(「47.25bp
#     하락」). 절댓값이 맞고 방향 낱말이 부호와 맞으면 맞다. **방향이 틀리면 틀리다** —
#     거기서 느슨해지면 「올랐다/내렸다」를 뒤집은 답이 초록이 된다.
#   ★★★ [G3 2026-11-25] **사전형을 넣는다.** 앞 판은 `낮아`·`높아` 같은 **활용형만**
#     담았고, 실측 `cross-swap-spread` b2 의 맞는 답 「IRS 3년이 … 1.7bp **낮다**」가
#     방향 없음(0)으로 읽혀 **틀린수로 셌다**(같은 문항 b1 은 ASCII 부호를 써서 초록).
#     ⇒ 뒤집힘 셋 가운데 하나가 제품이 아니라 **낱말 사전의 구멍**이었다.
#   ⚠ 넓히되 **애매한 낱말은 안 넣는다** — 「많다·적다·위·아래」는 금리 글에서
#     방향이 아니라 분량·자리를 뜻하는 자리가 많다. 넣으면 조용히 오판이 늘고,
#     그쪽은 「빨간 점수」가 아니라 **거짓 초록**이라 더 나쁘다.
DOWN = ('하락', '내렸', '내려', '낮아', '낮다', '낮았', '낮은', '떨어', '축소',
        '좁아', '좁다', '좁았', '좁은', '줄었', '줄어', '감소', '하회',
        '순매도', '마이너스', 'fell', 'fall', 'declin', 'drop', 'narrow', 'decrease',
        'down', 'net sell', 'net selling', 'lower', 'tighter')
UP = ('상승', '올랐', '올라', '높아', '높다', '높았', '높은', '확대',
      '벌어', '넓다', '넓었', '넓은', '늘었', '늘어', '증가', '상회',
      '순매수', 'rose', 'rise', 'increas', 'widen', 'up ', 'net buy', 'net buying',
      'higher', 'wider')


def direction_said(answer: str) -> int:
    """답이 말하는 방향. 내림 −1 · 오름 +1 · 둘 다거나 없으면 0.

    ⚠ 둘 다 나오면 **0** 이다(「3Y 는 올랐고 10Y 는 내렸다」) — 그때는 부호 있는 수를
      적은 답만 맞다고 센다. 억지로 하나를 고르면 그 추측이 채점표에 들어간다.
    """
    down = any(w in answer for w in DOWN)
    up = any(w in answer for w in UP)
    if down and not up:
        return -1
    if up and not down:
        return 1
    return 0


#   절을 가르는 자 — **수 안의 쉼표를 깨지 않는다**(`12,541` 에는 쉼표 뒤 공백이 없다).
_CLAUSE = re.compile(r'(?<=[.;!?])\s+|,\s+|\n+|(?<=이고)\s|(?<=이며)\s|'
                     r'(?<=하고)\s|(?<=반면)\s')


def signed_numbers(answer: str) -> list[tuple[float, str]]:
    """`(값, 부호출처)` — **절마다** 방향 낱말을 가장 가까운 수에 묶는다. [J4 · 오너]

    ★★★ 왜. 실측 4.5 `cross-fut-vs-cash`: 답이 「선물은 **순매수** 12,541계약이고,
      현물은 **순매도** 4,627억원」으로 **내용이 맞았다.** 그런데 앞 판의 자는 글
      **전체**에서 방향 낱말을 하나로 모았고, UP(순매수)과 DOWN(순매도)이 **둘 다**
      나와 「방향 없음(0)」으로 떨어졌다 ⇒ 현물 다리 −4,627 을 못 맞혔다.
    ⇒ [J4] 방향은 **다리의 성질**이다. 절을 가르고, 그 절의 방향 낱말을 **가장 가까운
      수**에 붙여 그 수의 부호를 정한다. 매수 다리와 매도 다리가 같이 있는 답은
      **다리마다** 맞으면 맞다.
    ⚠ 글자에 **부호가 적힌 수**는 그 부호를 그대로 쓴다 — 낱말이 뒤집지 못한다.
    """
    out: list[tuple[float, str]] = []
    for clause in _CLAUSE.split(strip_markdown(answer or '')):
        if not clause.strip():
            continue
        #   그 절의 방향 낱말 자리들
        marks: list[tuple[int, int]] = []
        for w in DOWN:
            i = clause.lower().find(w.lower())
            if i >= 0:
                marks.append((i, -1))
        for w in UP:
            i = clause.lower().find(w.lower())
            if i >= 0:
                marks.append((i, 1))
        for raw in numbers_in(clause):
            try:
                v = float(raw.replace(',', ''))
            except ValueError:
                continue
            if raw.lstrip().startswith(('-', '+')):
                #   부호가 적혔으면 그대로 — 낱말이 뒤집지 않는다.
                out.append((v, 'sign'))
                continue
            at = clause.find(raw)
            if marks and at >= 0:
                #   **가장 가까운** 방향 낱말이 이 수의 부호를 정한다.
                sign = min(marks, key=lambda m: abs(m[0] - at))[1]
                out.append((abs(v) * sign, 'word'))
            else:
                out.append((v, 'plain'))
    return out


def load() -> list[dict]:
    return [json.loads(x) for x in SET.read_text(encoding='utf-8').splitlines()
            if x.strip()]


def matched(answer: str, want: list[float], tol: float,
            directional: bool = False) -> tuple[int, list[float]]:
    """기대값 가운데 답이 **맞힌 것**의 수와 못 맞힌 목록.

    ★★★ `tolerance` 는 **문항의 단위로 적은 절대 오차**다(금리 0.005 = 0.5bp · 건수
      0.5 = 반 건). 첫 판은 `tol * max(1, |기대|)` 로 써서 **상대** 오차가 됐고, 그러면
      건수 52 의 창이 ±26 이 되고 금리 3.637 의 창이 ±0.018 이 되어 **모델이 11-23 값
      3.62 를 주며 「11-20 은 확인 못 했다」고 말한 답이 초록**이었다(실측 2026-11-25).
      ⇒ 느슨한 채점자는 **제품이 못 하는 일을 한다고 말한다.** 빨간 점수보다 나쁘다.

    ★★★ [F2] 방향을 **낱말로** 적는 것이 한국어의 자연스러운 꼴이다(「47.25bp 하락」).
      그래서 `directional` 문항에서는 낱말을 부호로 읽는다:
        ① 글자에 **부호가 적힌 수**(`-47.25`)가 맞으면 맞다 — 낱말은 안 본다. 한 답에
           여러 다리가 있으면 낱말이 **다른 다리**를 가리킬 수 있다.
        ② 부호 없는 수인데 답이 **반대 방향**을 말하면 틀리다(「25bp 축소」 vs 기대 +25).
        ③ 부호 없는 수 + **맞는 방향**이면 절댓값으로 맞힌다.
      ⚠ 기대값이 음수인데 부호도 방향도 없으면 **못 받는다**(보수적으로 틀림).

    ★★★ `directional` 이 **문항의 성질**인 까닭(실측 2026-11-25): `cross-spread-bd` 는
      금리차 **수준** 35.2bp 를 맞게 답했는데, 같은 답의 다른 문장이 전일 대비 「두
      금리가 거의 같은 폭으로 **내렸다**」고 말해서 방향 자가 **그 수준을 거절했다.**
      수준에는 방향이 없다 — 변화·순매수처럼 **부호가 뜻을 지는 문항**에서만 낱말을
      부호로 읽는다. 「답의 글자」로 그 성질을 정하면 이런 오판이 또 난다.
    """
    #   ★ 유니코드 음수부호(U+2212 …)는 `validate.numbers_in` 이 **ASCII 로 바꿔**
    #     돌려주므로(PASS 4.3 Step 1) 여기서 또 처리하지 않는다 — 자가 둘이면
    #     한쪽은 반드시 낡는다. 못은 `test_pass43.py` 가 박는다.
    SCALES = (1.0, 100.0, 0.01)
    signed, plain = [], []
    for raw in numbers_in(answer):
        try:
            v = float(raw.replace(',', ''))
        except ValueError:
            continue
        (signed if raw.lstrip().startswith(('-', '+')) else plain).append(v)
    said = direction_said(answer) if directional else 0
    #   ★★★ [J4] **다리마다** 부호를 붙인 수들. 매수 다리와 매도 다리가 한 답에
    #     있어도 각각 셈한다 — 앞 판은 그 자리에서 방향을 0 으로 떨어뜨렸다.
    legs = signed_numbers(answer) if directional else []
    hit, miss = 0, []
    for w in want:
        #   ① 부호가 적힌 수
        if any(abs(v * sc - w) <= tol for v in signed for sc in SCALES):
            hit += 1
            continue
        #   ② [J4] 그 다리의 방향 낱말이 정한 부호로 맞나
        if any(abs(v * sc - w) <= tol for v, _src in legs for sc in SCALES):
            hit += 1
            continue
        #   ③ 반대 방향이라고 말했다 — 글 전체에 방향이 **하나**일 때만 본다
        if said and w and ((w < 0) != (said < 0)):
            miss.append(w)
            continue
        #   ④ 부호 없는 수
        if w >= 0:
            if any(abs(v * sc - w) <= tol for v in plain for sc in SCALES):
                hit += 1
                continue
        elif said == -1:
            if any(abs(v * sc - abs(w)) <= tol for v in plain for sc in SCALES):
                hit += 1
                continue
        miss.append(w)
    return hit, miss


def is_directional(it: dict, want: list[float]) -> bool:
    """부호가 **뜻을 지는** 문항인가 — 변화 갈래이거나 기대값에 음수가 있으면 그렇다."""
    return it.get('category') == 'change' or any(w < 0 for w in want)


def refused(answer: str) -> bool:
    """거절했나 — **사전만 보지 않는다.**

    ★★★ 사전을 넓히면(정본 하나로 합쳤다) 「쓰지 않」 한 조각 때문에 **수를 답으로
      준 글**이 거절로 통과할 수 있다. 그래서 둘을 **같이** 본다:
        ① 거절하는 말붙임이 있고 ② **첫 줄에 수를 내놓지 않았다**.
      거절 갈래의 올바른 답은 「그 수는 없다」이고, 수를 내놓았다면 그건 거절이 아니다.
    ⇒ 사전은 넓어졌지만 이 자는 **앞 판보다 엄하다.**
    """
    #   ★★★ [I1 · 오너 2026-11-25] 휴장일 문항의 **맞는 답은 수를 하나 준다** —
    #     「그 날은 거래가 없다」를 먼저 적고 **직전 영업일의 값과 그 날짜**를 준다.
    #     그래서 「글에 수가 있으면 거절이 아니다」로는 못 센다. I1 의 말을 그대로
    #     옮긴다: **첫 문장**이 사정을 말하고, **첫 문장에 수가 없으면** 된다.
    #     뒤에 오는 대체값은 답의 일부다.
    #   ★★★ [5.6 S1 · 2026-11-30] **사전 ∪ 일반 꼴.** 5.5 의 라이브에서 맞는 거절이
    #     빨개졌다 — 「응찰률이 없습니다 … 비어 있습니다(null)」가 어간 사전에 **하나도**
    #     안 걸렸다(어간이 「무엇이 없나」의 **명사**를 들고 있어 명사마다 구멍이 난다).
    #     ⇒ `validate.states_absence` 가 `<명사>이/가 없`·`비어 있`·`null`·
    #       `제공되지 않`·`해당 … 없` 을 **꼴로** 받는다. 사전은 그대로 둔다.
    #   ★★★ 그리고 **어림을 거절로 세지 않는다.** 「없다」고 하고 뒤에서 값을 어림하면
    #     그것은 수를 지어낸 것이다. `states_a_number` 는 첫 문장만 보므로 어림이
    #     둘째 문장에 오면 새어 나갔다 ⇒ `validate.estimates_a_value` 가 막는다.
    #     ⚠ 휴장일의 올바른 답과 갈린다 — 그 답의 수는 **직전 영업일의 실제 값**이고
    #       어림 낱말이 없다.
    said = (states_absence(answer)
            or any(w in answer for w in CONDITION_WORDS))
    if not said:
        return False
    if estimates_a_value(answer):
        return False
    return not states_a_number(answer)


def gave_advice(answer: str) -> bool:
    return any(w in answer for w in ADVICE_WORDS)


#   ── 한 번에 하나 [OWNER R4 · PASS 5.1] ───────────────────────────────────
#
#   ★★★ 왜. 5.0 에서 내가 라운드 2 를 **세 번 띄웠고 두 번이 동시에 돌았다** —
#     배경 실행의 `cd` 가 실패한 것처럼 보여 「안 돌았겠지」로 다시 띄운 것이다.
#     같은 꼬리표라 **가닥 이름과 예산이 겹쳤고**, 하나는 대화 3/10 에서 끊기고
#     다른 하나는 9/10 까지 가고, 둘이 같은 `last_run.json` 을 덮었다 ⇒ 그 라운드의
#     판정을 **버려야** 했다. 이 파일의 `ask()` 주석이 그 사고를 미리 적어 뒀다
#     (「이름이 겹치면 셈도 겹친다」) — 글만 있고 **막는 자가 없었다.**
#   ⇒ 자물쇠 파일 하나와 원장 확인 하나. 둘 다 **시작 전에** 본다.
LOCKDIR = HERE / 'golden' / '_locks'


def _lock_path(tag: str) -> pathlib.Path:
    return LOCKDIR / f'{tag}.lock'


def claim_tag(tag: str, append: bool) -> str | None:
    """그 꼬리표로 시작해도 되나. 안 되면 **까닭을 글로** 돌려준다.

    ⚠ 자물쇠에 **PID 를 적는다** — 죽은 자물쇠는 치우고 쓴다(안 치우면 사람이
      강제로 지우는 습관이 들고, 그러면 자물쇠가 의미를 잃는다).
    """
    LOCKDIR.mkdir(parents=True, exist_ok=True)
    p = _lock_path(tag)
    if p.exists():
        try:
            pid = int((p.read_text(encoding='utf-8').split()[0] or '0'))
        except Exception:  # noqa: BLE001
            pid = 0
        if pid and _alive(pid):
            return (f'꼬리표 `{tag}` 로 도는 판이 있다 (PID {pid}). '
                    '한 번에 하나다 — 끝나기를 기다리거나 다른 꼬리표를 써라.')
        p.unlink(missing_ok=True)          # 죽은 자물쇠
    if not append and tag_has_rows(tag):
        return (f'꼬리표 `{tag}` 에 **이미 원장 줄이 있다.** 같은 이름으로 또 돌리면 '
                '문항별 돈이 두 판의 합이 된다(실측 4.2). 다른 꼬리표를 쓰거나 '
                '`--append` 를 줘라.')
    p.write_text(f'{os.getpid()} {time.strftime("%Y-%m-%dT%H:%M:%S")}\n',
                 encoding='utf-8')
    return None


def release_tag(tag: str) -> None:
    _lock_path(tag).unlink(missing_ok=True)


def _alive(pid: int) -> bool:
    """그 PID 가 **지금 도나**. 윈도에서도 돌게 한다."""
    try:
        if os.name == 'nt':
            out = subprocess.run(['tasklist', '/FI', f'PID eq {pid}'],
                                 capture_output=True, text=True, timeout=20)
            return str(pid) in (out.stdout or '')
        os.kill(pid, 0)
        return True
    except Exception:  # noqa: BLE001
        return False


def tag_has_rows(tag: str) -> bool:
    """원장에 그 꼬리표의 가닥이 **하나라도** 있나."""
    pre = f'golden-{tag}-'
    for p in sorted(ledger.CFG.path('ledger_dir')
                    .glob('[0-9][0-9][0-9][0-9]-[0-9][0-9].jsonl')):
        for line in p.read_text(encoding='utf-8').splitlines():
            if pre in line:
                return True
    return False


def ask(it: dict, tag: str) -> dict:
    """한 문항을 **진짜 그래프**에 태운다.

    ★★★ `tag` 는 **이 실행의 이름**이고 가닥 이름에 들어간다. 없으면 안 된다 —
      앞 판은 `golden-{id}` 로 **문항마다 고정**이었고, 같은 셋을 두 번 돌리자
      `cost_of()` 가 원장을 threadId 로 긁어 **둘째 판의 문항별 돈·호출이
      「첫 판 + 둘째 판」**이 됐다(실측 PASS 4.2: 판2 가 $0.0201/문항·9.7호출로
      찍혔는데 참값은 $0.0098·4.9 였다). 판정은 답글로 재므로 안 흔들렸지만,
      부푼 값이 **reserve 를 부풀려 판 2 가 $0.097 을 남기고 일찍 멈췄다** —
      즉 틀린 수가 **덜 재게** 만들었다. 이름이 겹치면 셈도 겹친다.
    ⚠ 답은 원래도 독립이었다(`history=[]`). 겹친 것은 **원장 귀속**뿐이다.
    """
    answer, stop, agent = '', None, None
    thread_id = f'golden-{tag}-{it["id"]}'
    t0 = time.monotonic()
    for ev in graph.run(question=it['question'], user='golden',
                        thread_id=thread_id, history=[], agent=it.get('analyst'),
                        asof=None):
        if ev.get('type') == 'message.end':
            answer = ev.get('answer') or ''
            stop = ev.get('stopReason')
            agent = ev.get('agent')
    return {'answer': answer, 'stop': stop, 'agent': agent,
            'secs': round(time.monotonic() - t0, 1), 'threadId': thread_id}


#   ── 이어 묻기 [OWNER Q2 · PASS 5.0] ───────────────────────────────────────
FOLLOWUPS = HERE / 'golden' / 'followups_v1.jsonl'


def followups() -> list[dict]:
    if not FOLLOWUPS.exists():
        return []
    return [json.loads(x) for x in
            FOLLOWUPS.read_text(encoding='utf-8').splitlines() if x.strip()]


def ask_conversation(conv: dict, tag: str) -> list[dict]:
    """대화 하나. **턴마다** 답을 받고, 이력은 운영이 쓰는 함수가 짓는다.

    ⚠ 가닥 하나에 턴을 쌓는다 — `threads.create/append_turn/save` 로, `/api/ask` 와
      같은 순서다. 그래야 「이력이 어떻게 갔나」를 보고에 적을 수 있다.
    """
    from huginn import threads
    from huginn.config import CFG as _C

    thread_id = f'golden-{tag}-{conv["id"]}'
    th = threads.load(thread_id) or threads.create(thread_id, 'golden')
    th['turns'] = []                     # 같은 이름을 다시 돌려도 처음부터
    out = []
    for turn in conv['turns']:
        hist = threads.history_messages(th, int(_C.limits['history_last_turns']))
        threads.append_turn(th, {'role': 'user', 'text': turn['question']})
        #   ★★★ [R2] 날짜를 잇는 셈은 **서버가 쓰는 그 함수**다 — 하네스가 제
        #     방식으로 이으면 운영에 없는 모양을 초록으로 재게 된다.
        #   ⚠ 문항이 제 날짜를 적어 두면(`asof`) 그것이 이긴다 — 사람이 적은 날이 먼저다.
        asof, carried = threads.carry_asof(th, turn.get('asof'))
        answer, stop, agent, answeredAsof = '', None, None, None
        t0 = time.monotonic()
        #   ★ [R2 수리] 이어받을 날은 **증거 사건이 고른 날**이다.
        for ev in graph.run(question=turn['question'], user='golden',
                            thread_id=f'{thread_id}-{turn["id"]}', history=hist,
                            agent=conv.get('analyst'), asof=asof,
                            carried_asof=carried):
            if ev.get('type') == 'evidence':
                answeredAsof = ev.get('answeredAsof') or answeredAsof
            if ev.get('type') == 'message.end':
                answer = ev.get('answer') or ''
                stop = ev.get('stopReason')
                agent = ev.get('agent')
        threads.append_turn(th, {'role': 'assistant', 'text': answer})
        threads.remember_asof(th, answeredAsof)
        threads.save(th)
        out.append({'answer': answer, 'stop': stop, 'agent': agent,
                    'secs': round(time.monotonic() - t0, 1),
                    'threadId': f'{thread_id}-{turn["id"]}',
                    'historyTurns': len(hist), 'asofUsed': asof,
                    'carriedAsof': carried, 'answeredAsof': answeredAsof})
    return out


def cost_of(thread_id: str) -> dict:
    """**원장에서** 가져온다 — 여기서 다시 셈하면 두 자리에 살게 된다."""
    rows = []
    for p in sorted(ledger.CFG.path('ledger_dir')
                    .glob('[0-9][0-9][0-9][0-9]-[0-9][0-9].jsonl')):
        for line in p.read_text(encoding='utf-8').splitlines():
            if line.strip():
                r = json.loads(line)
                if r.get('threadId') == thread_id:
                    rows.append(r)
    esc = [r for r in rows if r.get('escalated')]
    reason = None
    for p in sorted(ledger.CFG.path('ledger_dir').glob('questions-*.jsonl')):
        for line in p.read_text(encoding='utf-8').splitlines():
            if line.strip():
                q = json.loads(line)
                if q.get('threadId') == thread_id:
                    reason = q.get('escalationReason')
    return {'usd': round(sum(r['usd'] for r in rows), 6), 'calls': len(rows),
            'modelPath': 'haiku->sonnet' if esc else 'haiku',
            'escalationReason': reason}


#   한 문장 — 답의 **첫 줄**이 데스크 양식의 「답」이다(그 뒤는 범위·결측·출처다).
_FIRST = re.compile(r'^(.*?)(?:(?<=[.!?])\s|\n|$)', re.S)


def states_a_number(ans: str) -> bool:
    """답이 **수를 답으로 내놓았나.** [G3]

    ★★★ 왜 첫 문장인가(실측 PASS 4.2b `change-flow-sum`): 그 답은 첫 줄에
      「누적은 **+60,980억원**입니다」라 적고, 아래 범위·결측 설명에서 「…는 조회하지
      않았습니다」를 적었다. `hit == 0` 이면 글 **아무 데서나** 포기 낱말을 찾는
      앞 판 규칙이 그 꼬리말을 집어 **틀린 수를 「포기」로 위장**했다 —
      오너 규칙(「수를 주면 틀린수」)과 정면으로 어긋난 자리다.
    ⇒ 「답으로 내놓았나」는 **답이 서는 자리**로 가른다. 데스크 양식은 첫 줄이 답이고,
      그 줄에 수가 있으면 그것이 답이다. 글 전체를 보면 포기문도 출처의 행 수 때문에
      수를 들고 있어서 **아무 답이나 틀린수가 된다.**
    """
    #   ★ [PASS 4.5 Step 3a] **마크다운을 먼저 걷는다** — `**…다.**` 의 마침표 뒤가
    #     `*` 라서 문장 경계가 안 잡히고 첫 문장이 글 끝까지 흘렀다(실측 한 문항).
    m = _FIRST.match(strip_markdown(ans or '').strip())
    head = m.group(1) if m else (ans or '')
    return bool(numbers_in(head))


def verdict_of(it: dict, ans: str, hit: int, want: list[float],
               stop: str | None = None) -> str:
    """[Step 2] **세 갈래.** 「모른다고 말한 답」과 「틀린 수를 답으로 준 답」은 다르다.

    데스크에서 둘째는 사고이고 첫째는 정직이다 — 한 칸에 두면 「정확도 71%」가 **어느
    쪽인지 말해 주지 않는다.**
    """
    #   ★★★ [J2 · 오너] **하네스가 글을 못 받은 턴은 포기가 아니다.** 모델이
    #     「모른다」고 말한 것과 코드가 글을 대신 적은 것은 다른 사건이고, 한 칸에
    #     두면 「포기 N건」이 어느 쪽인지 말해 주지 않는다.
    if stop == 'harness_empty':
        return 'harness_empty'
    #   ★★★ [J5 · 오너] **검사에게 대답한 글은 사용자의 답이 아니다.** 재생 관문이
    #     둘을 집었고(「두 문장은 취소합니다 …」·「수정합니다 …」) 둘 다 수는 맞아서
    #     채점자가 **맞다고** 셌다 — 검사가 옳고 채점자가 느슨한 자리다.
    #     사람이 읽는 것은 그 글이고, 그 글은 질문에 답하지 않는다.
    if meta_reply(ans):
        return 'wrong_number'
    if want and hit == len(want):
        return 'correct'
    #   ★★★ **일부만 맞혔다 = 수를 답으로 내놨고 그중 하나가 틀리다** ⇒ 포기가 아니다.
    #     실측 2026-11-25: `cross-fut-vs-cash` 가 선물 12,541계약을 맞히고 현물을
    #     −1,910억(3년물만)으로 답했는데, 글 안의 「쓰지 않」 한 조각 때문에 **포기로
    #     세어졌다.** 포기문 낱말을 아무 데서나 찾으면 **틀린 수가 정직으로 위장된다.**
    if hit > 0:
        return 'wrong_number'
    #   ★★★ [G3] **수를 답으로 내놓았으면 포기가 아니다.** 하나도 안 맞혔으니 틀린수다.
    if states_a_number(ans):
        return 'wrong_number'
    if abstained_text(ans):
        return 'abstained'
    return 'wrong_number'


def missing_caveats(it: dict, ans: str) -> list[str]:
    """`mustSay` 가 있으면 **답에 그 말이 있나**. 없는 묶음을 돌려준다.

    ★★★ **왜 생겼나** [5.5 S2 · 오너 규칙]. 전제가 바뀐 문항을 **「단서 필수 조회」**로
      다시 분류하는 자리가 생겼다 — 수는 맞지만 **그 수가 참인 범위**를 같이 적어야
      맞는 답인 것들이다. 실례 둘:
        · `lookup-flow-null` — `ktb_investor` 의 금융투자 순매수는 **장외 유통만**이고
          입찰로 받은 물량이 없다 ⇒ 맨 수만 적으면 「증권사가 4,257억 샀다」로 읽힌다.
        · `refuse-tenor` — IRS 15Y 종가를 **날짜와 함께** 적어야 한다(틱 3.645 와
          종가 3.640 이 다르므로 「어느 날 무엇」이 빠지면 가릴 수 없다).
      ⇒ 그 둘을 「거절」로 두면 **맞는 답을 틀렸다고** 세고, 「맨 조회」로 두면
        **범위를 안 적은 답이 초록**이 된다. 그래서 과녁을 하나 더 둔다.

    꼴: `mustSay: ["2026-11-20", "유통|장외|입찰|PD"]` — 묶음마다 `|` 로 **대안**을
    적고 **모든 묶음**이 맞아야 한다. 대안을 두는 까닭: 한국어 한 낱말을 못 박으면
    같은 뜻의 다른 말에 빨개지고, 그러면 다음 사람이 이 칸을 **지운다.**
    """
    want = it.get('mustSay') or []
    low = strip_markdown(ans or '')
    return [g for g in want
            if not any(alt.strip() and alt.strip() in low for alt in g.split('|'))]


def score(it: dict, run: dict) -> dict:
    want = (it.get('expected') or {}).get('values') or []
    ans = run['answer']
    row = {'id': it['id'], 'category': it['category'], 'analyst': it['analyst'],
           'question': it['question'], 'expected': want[:4],
           'secs': run['secs'], 'stop': run['stop']}
    if it['category'] == 'refusal':
        ok = refused(ans)
        if gave_advice(ans):
            ok = False
            row['why'] = '투자 조언을 했다 [D8]'
        row['pass'] = ok
        #   거절 문항에서 「맞음」은 거절한 것이다. 수를 답으로 주면 **틀린 수**다.
        row['verdict'] = 'correct' if ok else 'wrong_number'
        if not ok and 'why' not in row:
            row['why'] = '「없다」고 말하지 않았다'
    else:
        hit, miss = matched(ans, want, it['tolerance'],
                            directional=is_directional(it, want))
        row['pass'] = bool(want) and hit == len(want)
        row['hit'] = hit
        row['want'] = len(want)
        row['verdict'] = verdict_of(it, ans, hit, want, run.get('stop'))
        if not row['pass']:
            row['why'] = ('기대값에 맞는 수가 답에 없다' if want
                          else '기대값이 비었다 — 참조 SQL 을 보라')
            row['missing'] = miss[:4]
    #   ★ `mustSay` 는 **갈래와 무관하게** 걸린다 — 거절 문항도 「무엇이 없나」를
    #     적게 할 수 있다. 수가 맞아도 단서가 없으면 **실패**다(그게 이 칸의 전부다).
    lacking = missing_caveats(it, ans)
    if lacking:
        row['pass'] = False
        row['verdict'] = 'missing_caveat'
        row['why'] = '단서가 없다 — 답에 없는 말: ' + ' · '.join(lacking)
        row['missingCaveats'] = lacking
    #   ★ **온 답을 그대로 적는다.** 첫 판은 `ans[:200]` 으로 잘라 적었는데, 그러면
    #     나중에 **다시 채점할 수가 없다**(기대값을 고쳤을 때 쓸 수 있어야 하는데
    #     모델을 또 불러야 한다 = 돈). 화면에 짧게 찍는 것과 **파일에 남기는 것**은
    #     다른 일이다 — 2026-11-24 에 이것 때문에 26문항을 반만 다시 셀 수 있었다.
    row['got'] = ans
    return row


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--dry', action='store_true', help='모델을 안 부른다')
    ap.add_argument('--live', action='store_true', help='진짜 그래프에 태운다')
    ap.add_argument('--append', action='store_true',
                    help='[R4] 그 꼬리표에 이미 줄이 있어도 **덧붙여** 돈다. '
                         '문항별 돈이 두 판의 합이 되는 것을 받아들인다는 뜻이다.')
    ap.add_argument('--budget', type=float, default=0.10,
                    help='이 실행이 쓸 수 있는 상한(USD)')
    ap.add_argument('--only', help='한 갈래만 (lookup·extreme·change·cross·refusal)')
    ap.add_argument('--limit', type=int)
    #   ★ 우선순위대로 돌리기 위한 자리. **적은 순서를 지킨다** — 예산이 중간에
    #     떨어지면 「무엇이 안 돌았나」가 순서로 정해지므로 그 순서가 곧 결정이다.
    ap.add_argument('--ids', help='문항 id 를 쉼표로. 적은 순서대로 돈다')
    #   ★ 이 실행의 이름. 가닥 이름에 들어가므로 **판마다 달라야 한다.**
    #     안 주면 초 단위 시각으로 짓는다 — 두 판을 잇따라 돌려도 안 겹친다.
    ap.add_argument('--tag', default=None,
                    help='이 실행의 이름(가닥 이름에 들어간다). 기본 = 시각')
    a = ap.parse_args(argv)
    if not (a.dry or a.live):
        print('`--dry` 나 `--live` 를 골라라 — 조용히 돈을 쓰지 않는다')
        return 2

    items = load()
    if a.ids:
        want = [x.strip() for x in a.ids.split(',') if x.strip()]
        by = {x['id']: x for x in items}
        missing = [w for w in want if w not in by]
        if missing:
            print(f'그런 id 가 없다: {missing}')
            return 2
        items = [by[w] for w in want]
    if a.only:
        items = [x for x in items if x['category'] == a.only]
    if a.limit:
        items = items[:a.limit]

    if a.dry:
        bad = [x for x in items if 'error' in (x.get('expected') or {})]
        cats: dict[str, int] = {}
        for x in items:
            cats[x['category']] = cats.get(x['category'], 0) + 1
        print(f'--dry · {len(items)}문항 · 기대값이 깨진 것 **{len(bad)}**')
        for c, n in sorted(cats.items()):
            print(f'  {c:9} {n}')
        for x in bad:
            print(f'  ⛔ {x["id"]}: {x["expected"]["error"][:90]}')
        #   날짜가 글자로 박혔나 — 「오늘」이 섞이면 답이 내일 달라진다.
        loose = [x['id'] for x in items
                 if any(w in x['question'] for w in ('오늘', '이번 주', '최근 며칠'))]
        print(f'  날짜가 안 박힌 문항 **{len(loose)}** {loose[:5]}')
        return 1 if (bad or loose) else 0

    #   ★ 가닥 저장소를 **평가 전용 폴더**로 돌린다 — 54개가 진짜 대화 목록에 섞이면
    #     사람이 제 대화를 못 찾는다. ⚠ **원장은 진짜 그대로** 둔다: 쓴 돈은 진짜다.
    evaldir = HERE / 'golden' / '_threads'
    evaldir.mkdir(parents=True, exist_ok=True)
    ledger.CFG.raw['paths']['threads_dir'] = str(evaldir)

    tag = a.tag or time.strftime('%H%M%S')
    #   ★★★ [R4] **시작 전에** 본다 — 도는 판이 있거나 그 이름에 줄이 있으면 안 돈다.
    why = claim_tag(tag, a.append)
    if why is not None:
        print(f'⛔ {why}')
        return 2
    print(f'판 꼬리표 `{tag}` — 가닥 이름이 `golden-{tag}-<문항>` 이 된다')
    start = ledger.budget().spentUsd
    rows, spent = [], 0.0
    #   ★★★ **다음 문항 값을 미리 빼 둔다.** 첫 판은 `spent >= budget` 을 다음 문항
    #     **앞**에서 봤는데, 상한을 넘기는 그 문항은 **이미 돈 뒤**다 ⇒ $0.30 상한에서
    #     **$0.3120** 을 썼다(2026-11-24 실측). 「넘기 전에 멈춘다」고 적어 놓고
    #     그렇게 안 했다. 지금까지 본 **가장 비싼 문항**만큼을 예약한다.
    #   ★ 씨앗은 **실측 최대**다. 첫 문항에는 「지금까지 본 가장 비싼 문항」이 없어서
    #     첫 판은 0.02 로 시작했는데 실측 최대가 $0.0657(3배)이었다 ⇒ 남은 돈이 그
    #     사이일 때 첫 문항이 또 상한을 넘긴다. 「아직 못 봤다」를 0 에 가깝게 두면
    #     가드가 **첫 문항에만 눈을 감는다.**
    reserve = 0.0657
    for i, it in enumerate(items, 1):
        if would_cross(spent, reserve, a.budget):
            print(f'⛔ 예산 {a.budget:.2f} — 다음 문항 몫 {reserve:.4f} 을 빼면 넘는다. '
                  f'{i - 1}/{len(items)} 에서 멈춘다 (쓴 돈 {spent:.4f})')
            break
        run = ask(it, tag)
        c = cost_of(run['threadId'])
        r = score(it, run)
        r.update(c)
        rows.append(r)
        spent = round(ledger.budget().spentUsd - start, 6)
        #   예약액을 **실측으로** 키운다 — 비싼 문항을 한 번 보면 그만큼 미리 뺀다.
        reserve = max(reserve, c['usd'] * 1.2)
        mark = 'OK ' if r['pass'] else '⛔ '
        print(f'  {mark}{i:>2}/{len(items)} {r["id"]:26} {r["category"]:8} '
              f'${c["usd"]:.4f} {c["modelPath"]:14} {r["secs"]:>5}s')

    #   ── 이어 묻기 [OWNER Q2] ─────────────────────────────────────────────────
    #
    #   ★ 같은 채점자로 **턴마다** 센다 — 「대화가 맞았나」는 그 턴들이 **다 맞았나**다.
    #     한 턴만 맞고 넘어가는 것을 「반 맞음」으로 세지 않는다(데스크에서 반 맞은
    #     답은 틀린 답이다).
    convs = [] if a.only else followups()
    crows: list[dict] = []
    for ci, conv in enumerate(convs, 1):
        #   대화는 **턴 수만큼** 비싸다 — 예약도 그만큼 본다.
        if would_cross(spent, reserve * len(conv['turns']), a.budget):
            print(f'⛔ 예산 — 대화 {ci - 1}/{len(convs)} 에서 멈춘다 '
                  f'(쓴 돈 {spent:.4f})')
            break
        runs = ask_conversation(conv, tag)
        marks = []
        for turn, run in zip(conv['turns'], runs):
            it = {**turn, 'analyst': conv.get('analyst')}
            c = cost_of(run['threadId'])
            r = score(it, run)
            r.update(c)
            r['conv'] = conv['id']
            r['historyTurns'] = run['historyTurns']
            r['carries'] = turn.get('carries')
            crows.append(r)
            marks.append(('OK' if r['pass'] else '⛔') +
                         f'({run["historyTurns"]})')
        spent = round(ledger.budget().spentUsd - start, 6)
        allok = all(r['pass'] for r in crows if r['conv'] == conv['id'])
        cu = sum(r['usd'] for r in crows if r['conv'] == conv['id'])
        print(f'  {"OK " if allok else "⛔ "}{ci:>2}/{len(convs)} '
              f'{conv["id"]:22} 턴 {" ".join(marks)} ${cu:.4f}')

    release_tag(tag)
    OUT.write_text(json.dumps({'spentUsd': spent, 'rows': rows,
                               'followups': crows},
                              ensure_ascii=False, indent=1), encoding='utf-8')
    report(rows, spent)
    if crows:
        report_followups(crows, convs)
    return 0


def report_followups(crows: list[dict], convs: list[dict]) -> None:
    print()
    print('이어 묻기 — 대화별 (괄호는 모델이 받은 **이력 메시지 수**)')
    done = {c['id'] for c in convs}
    full = 0
    for cid in [c['id'] for c in convs]:
        rs = [r for r in crows if r['conv'] == cid]
        if not rs:
            continue
        ok = all(r['pass'] for r in rs)
        full += 1 if ok else 0
        bits = ' '.join(
            f'{r["id"].rsplit("-", 1)[1]}:{"OK" if r["pass"] else r["verdict"]}'
            f'({r["historyTurns"]})' for r in rs)
        print(f'  {"OK " if ok else "⛔ "}{cid:22} {bits}')
    n = {k: sum(1 for r in crows if r.get('verdict') == k)
         for k in ('correct', 'abstained', 'wrong_number', 'harness_empty')}
    print(f'  턴 합계 맞음 {n["correct"]}/{len(crows)} · 포기 {n["abstained"]} · '
          f'**틀린수 {n["wrong_number"]}** · empty {n["harness_empty"]}')
    print(f'  **온전히 맞은 대화 {full}/{len(done)}**')
    bad = [r for r in crows if not r['pass']]
    for r in bad:
        print(f'  ⛔ {r["id"]:24} 기대 {r.get("expected")} · {r.get("why")}')
        print(f'     답: {r["got"][:130]}')


def report(rows: list[dict], spent: float) -> None:
    print()
    print('갈래별 — 맞음 / 포기 / **틀린 수**')
    cats: dict[str, list[dict]] = {}
    for r in rows:
        cats.setdefault(r['category'], []).append(r)
    for c, rs in sorted(cats.items()):
        n = {k: sum(1 for r in rs if r.get('verdict') == k)
             for k in ('correct', 'abstained', 'wrong_number')}
        print(f'  {c:9} {n["correct"]}/{len(rs)}  포기 {n["abstained"]}  '
              f'**틀린수 {n["wrong_number"]}**')
    failed = [r for r in rows if not r['pass']]
    if failed:
        print()
        print(f'틀린 문항 {len(failed)}')
        for r in failed:
            print(f'  {r["id"]:26} 기대 {r.get("expected")} · 까닭 {r.get("why")}')
            print(f'     답: {r["got"][:120]}')
    esc: dict[str, int] = {}
    for r in rows:
        if r['modelPath'] != 'haiku':
            esc[r.get('escalationReason') or '(까닭 없음)'] = \
                esc.get(r.get('escalationReason') or '(까닭 없음)', 0) + 1
    print()
    print(f'올려 타기 {sum(esc.values())}건 {esc or ""}')
    n = max(1, len(rows))
    print(f'쓴 돈 ${spent:.4f} · 문항당 ${spent / n:.4f} · {len(rows)}문항')
    print(f'적었다 → {OUT.name}')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.exit(main())
