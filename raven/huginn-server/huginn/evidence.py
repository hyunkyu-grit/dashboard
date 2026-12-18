# -*- coding: utf-8 -*-
"""한 질문이 **왜 그렇게 답했나**를 남기는 자. [PASS 4.3 Step 1 · 오너]

## 왜 생겼나 — 「쓸모 없던 올려 타기」를 두 판 연속 못 셌다

PASS 4.2b 에서 오너가 물은 것은 「올려 탄 여덟 가운데 **haiku 가 이미 맞았던 것이
몇이냐**」였다. 답은 「못 센다」였다 — 그 글이 **어디에도 안 쌓여 있었다**:

  · 원장 줄은 토큰과 돈만 담는다          (`input · cacheRead · output · usd`)
  · `questions` 줄도 글을 안 담는다        (`toolsUsed · escalationReason` 까지)
  · 가닥 파일은 **app.py 만** 쓴다 ⇒ 골든은 한 장도 안 남았다
  · `run_golden` 은 `message.end` 의 **마지막** 답만 적는다

★★★ 그래서 **비용의 80%를 쓰는 길에 대해 아무 증거가 없었다.** 가드를 고칠지 끌지
  정하려면 「울린 자가 옳았나」를 세야 하고, 세려면 **울린 순간의 글**이 있어야 한다.

## 어디에 쓰나 — `graph.run` **한 자리**

[D6] 과 같은 규율이다: 기록은 **지나는 자리**에 둔다. `app.py` 에 두면 골든이 안 남고,
`run_golden` 에 두면 라이브가 안 남는다. 둘 다 `graph.run` 을 지나므로 거기 한 번 쓴다.

⚠ **터져도 답을 죽이지 않는다.** 기록이 못 써진 것과 답이 틀린 것은 다른 사고이고,
  기록 때문에 답을 잃는 것이 훨씬 나쁘다(`ledger.write_question` 과 같은 규율).
⚠ 자료를 **통째로 담지 않는다.** 줄 수와 **머리 세 줄**만 담는다 — 한 질문이 5,000행을
  받는 자리가 있고, 그걸 다 적으면 이 폴더가 하루에 기가로 자란다.
"""

from __future__ import annotations

import json
import pathlib
from typing import Any

from .config import CFG, scrub
from .refusal import REFUSAL_KEYS
from .ledger import kst_now, pass_tag

HEAD_ROWS = 3
#   한 칸에 담는 글의 길이 — 답글은 길어도 몇 KB 라 그대로 담고, 자료 머리만 깎는다.
CELL_CHARS = 400


def _dir() -> pathlib.Path:
    """`[paths] evidence_dir`. 없으면 원장 옆에 둔다 — 설정 한 줄을 강요하지 않는다."""
    rel = CFG.raw['paths'].get('evidence_dir')
    if rel:
        return CFG.path('evidence_dir')
    return CFG.path('ledger_dir').parent / 'evidence'


def _head(result: Any) -> list[dict]:
    """자료의 **머리 세 줄**. 칸 하나가 길면 깎는다."""
    rows = (result or {}).get('data') if isinstance(result, dict) else None
    if not isinstance(rows, list):
        return []
    out = []
    for r in rows[:HEAD_ROWS]:
        if isinstance(r, dict):
            out.append({k: (v[:CELL_CHARS] if isinstance(v, str) else v)
                        for k, v in r.items()})
        else:
            out.append({'value': str(r)[:CELL_CHARS]})
    return out


#   한 열에 담는 값의 수 — 이만큼 넘으면 **잘랐다고 적고** 관문이 그 턴을 건너뛴다.
COLUMN_VALUES = 500


def column_block(result: object) -> dict:
    """`aggregate.check` 가 쓰는 **열 구조**. [K4 · 오너]

    ★★★ 왜. 4.6 의 재생 관문은 `comparedPool`(수와 출처)로 돌았고, 그것으로는
      **수 검사·잘린 셈·메타·말 검사 넷**만 돌 수 있었다 — `aggregate.check` 는
      「이 열을 다시 셈하면 답의 수와 맞나」를 묻기 때문에 **열별 값**이 필요하다.
      그래서 집계 검사는 관문의 사각이었다.
    ⇒ 열 이름 → 수치 값 목록을 담는다. 그러면 관문이 **집계 검사까지** 돌린다.
    ⚠ 값을 **전부** 담지 않는다(한 결과가 5,000행인 자리가 있다). `COLUMN_VALUES`
      까지만 담고 넘으면 `columnsTruncated` 를 세운다 — 관문은 그 턴의 집계 검사를
      **건너뛰고 건너뛴 수로 센다**(조용히 통과시키지 않는다).
    ⚠ `stat` 칸을 든 줄은 [J1] 의 표지라 **그대로** 담는다(수가 적다).
    """
    rows = (result or {}).get('data') if isinstance(result, dict) else None
    out: dict = {'columns': {}, 'columnsTruncated': False, 'statRows': []}
    if not isinstance(rows, list) or not rows or not isinstance(rows[0], dict):
        return out
    cols = [k for k, v in rows[0].items()
            if isinstance(v, (int, float)) and not isinstance(v, bool)]
    for col in cols:
        vals = [r[col] for r in rows
                if isinstance(r.get(col), (int, float))
                and not isinstance(r.get(col), bool)]
        if len(vals) > COLUMN_VALUES:
            out['columnsTruncated'] = True
            vals = vals[:COLUMN_VALUES]
        out['columns'][col] = vals
    #   요약·통계 줄은 그대로(그 줄이 [J1] 의 표지다)
    for r in rows:
        if isinstance(r, dict) and r.get('stat'):
            out['statRows'].append(r)
    if isinstance((result or {}).get('summary'), list):
        out['statRows'] += [r for r in result['summary'] if isinstance(r, dict)]
    return out


def tool_call_row(g: dict, cut: dict) -> dict:
    """도구 호출 하나 — **인자와 모델이 실제로 본 것.**

    `cut` 은 `validate.truncation_of` 가 센 것이고 `tools.for_model` 과 같은 수다.
    """
    res = g.get('result') or {}
    src = res.get('source') or {}
    return {
        'name': g.get('name'),
        'args': g.get('args'),
        'ok': bool(res.get('ok')),
        'table': src.get('table'),
        'asof': src.get('asof'),
        'rowsTotal': cut['rowsTotal'],
        'rowsShown': cut['rowsShown'],
        'truncated': cut['truncated'],
        'head': _head(res),
        #   ★★★ [PASS 4.5] **까닭을 버리고 있었다.** 4.4 진단에서 `sql_read` 가 왜
        #     실패했는지를 증거만으로 알 수 없어 SQL 을 다시 돌려 봐야 했다
        #     (`Unknown column 'asof'` — 모델이 도구의 **출력 별칭**을 DB 열 이름으로
        #     썼다). 「무엇」만 남기면 다음 진단도 또 눈이 먼다.
        'absent': [{'what': a.get('what'), 'reason': (a.get('reason') or '')[:300]}
                   for a in (res.get('absent') or [])],
        #   ★ [K4] 집계 검사가 되돌려 돌 수 있게 **열 구조**를 들고 간다.
        'columnBlock': column_block(res),
        #   ★★★ [L3 · PASS 4.8] **사정 칸**을 들고 간다. 이것이 없으면 재생 관문이
        #     첫 문장 검사를 **오프라인으로 못 돈다** — 4.7 의 「놓친 넷」 가운데
        #     셋(`refuse-holiday`·`refuse-before-range`·`refuse-advice`)이 그
        #     까닭으로 관문 밖에 있었다(관문은 울리지 않았고 채점자만 울렸다).
        #   ⚠ 2026-12-03: 이 짝이 손으로 적혀 있어 `zeroFillRefused` 가 **빠져
        #     있었다** — 위 주석이 값을 치렀다고 적은 바로 그 구멍(사정 칸을 안 들고
        #     가면 재생 관문이 첫 문장 검사를 오프라인으로 못 돈다). 이름 짝은
        #     `huginn/refusal.py` 한 곳으로 모았다.
        'conditions': {k: res[k] for k in REFUSAL_KEYS if res.get(k)},
    }


def write(*, thread_id: str, question: str, agent: str | None, asof: str | None,
          model: str | None, escalated: bool, escalation_reason: str | None,
          tool_calls: list[dict], pre_escalation_answer: str | None,
          objected: dict, final_answer: str, usd: float,
          rung: str | None = None, rung_usd: dict | None = None,
          compared: list[dict] | None = None) -> pathlib.Path | None:
    """증거 한 장. **못 써도 조용히 넘어간다**(호출자가 감싼다)."""
    d = _dir()
    d.mkdir(parents=True, exist_ok=True)
    name = f'{kst_now():%Y-%m-%dT%H-%M-%S}_{thread_id[:48]}.json'
    doc = {
        'schemaVersion': 1,
        'pass': pass_tag(),
        'ts': kst_now().isoformat(timespec='seconds'),
        'threadId': thread_id,
        'question': question,
        'agent': agent,
        'asof': asof,
        'model': model,
        'escalated': bool(escalated),
        'escalationReason': escalation_reason,
        #   ★ 울린 자와 **걸린 수 그대로**. 「number_check 가 울렸다」만 적으면
        #     다음 사람이 또 「어느 수였나」를 못 센다.
        'objected': objected,
        'toolCalls': tool_calls,
        #   ★★★ **올려 타기 전 답글.** 이 한 칸이 PASS 4.2b 에서 없어서
        #     「쓸모 없던 올려 타기」를 못 셌다.
        'preEscalationAnswer': pre_escalation_answer,
        'finalAnswer': final_answer,
        'usd': round(float(usd or 0.0), 6),
        #   ★★★ [H5] **어느 칸이 최종 답을 냈나** — first · haiku_rewrite · sonnet.
        'rung': rung,
        'rungUsd': rung_usd or {},
        #   ★★★ [Step 1] 검사가 **대 본 수와 출처**. 이것이 있으면 저장된 답글에
        #     검사를 **오프라인으로 다시 돌릴 수 있다**(도구를 다시 안 불러도 된다).
        'comparedPool': compared or [],
    }
    p = d / name
    p.write_text(json.dumps(doc, ensure_ascii=False, indent=1, default=str),
                 encoding='utf-8')
    return p


def load_all(pass_tag_only: str | None = None) -> list[dict]:
    """쌓인 증거를 읽는다 — 보고가 쓰는 입구. 모델도 DB 도 안 부른다."""
    out = []
    d = _dir()
    if not d.exists():
        return out
    for f in sorted(d.glob('*.json')):
        try:
            doc = json.loads(f.read_text(encoding='utf-8'))
        except Exception:  # noqa: BLE001
            continue
        if pass_tag_only and doc.get('pass') != pass_tag_only:
            continue
        doc['_file'] = f.name
        out.append(doc)
    return out


def scrubbed(exc: BaseException) -> str:
    """기록이 터진 까닭을 **값 없이** 적는다."""
    return scrub(exc)[:160]
