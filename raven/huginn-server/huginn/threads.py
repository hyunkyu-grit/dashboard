# -*- coding: utf-8 -*-
"""대화 저장소 — `data/threads/<threadId>.json` + `index.jsonl` (spec B9).

## 스키마

읽기 전용 패스의 B9 가 적은 그 모양이다. 지난 Claude Code 대화를 긁어 와도 **같은
스키마**로 들어오게 쓴다(그게 B9 의 요지였다): `schemaVersion · threadId · source ·
project · user · startedAt · endedAt · title · tags · turns[] · dropped`.

## `index.jsonl` 은 **파생물**이다

목록 화면이 그 파일 하나만 읽는다(파일 수백 개를 열어 목록을 만들면 느리다).
틀리면 `threads/` 에서 **다시 만든다** — 손으로 고치지 않는다.

## 제목은 **짓지 않는다**

첫 사용자 말의 앞 60자를 그대로 쓴다. 모델에게 제목을 짓게 하면 그 호출이 원장에
또 한 줄이 되고, 「제목이 내용과 다르다」를 아무도 안 본다.
"""
from __future__ import annotations

import json
import pathlib
import re
import threading
import uuid

from .config import CFG
from .ledger import kst_now, pass_tag

_LOCK = threading.Lock()
SCHEMA_VERSION = 1


def new_id() -> str:
    return f"{kst_now():%Y-%m-%dT%H-%M-%S}_{uuid.uuid4().hex[:4]}"


#   threadId 로 **허용하는 글자** — `new_id()` 가 내는 꼴(`2026-11-24T14-04-01_ab12`)만.
#
#   ★★★ 2026-11-24, 보안 검토가 잡았다. 처음 판은 `/`·`\\`·`..` **셋만** 막았는데
#     윈도에는 그걸 다 피하는 길이 둘 더 있다:
#       · 드라이브 상대 경로 — `C:evil` 은 「C 드라이브의 현재 디렉터리」로 푼다
#       · 대체 데이터 스트림 — `x:$DATA` 가 다른 스트림에 쓴다
#     거부 목록은 이렇게 늘 하나를 놓친다 ⇒ **허용 목록**으로 뒤집는다.
_ID_OK = re.compile(r'[0-9A-Za-z_-]{1,64}')


def _path(thread_id: str) -> pathlib.Path:
    if not _ID_OK.fullmatch(thread_id):
        raise ValueError('threadId 에 쓸 수 없는 글자가 있다')
    base = CFG.path('threads_dir').resolve()
    p = (base / f'{thread_id}.json').resolve()
    #   ★ 허리띠 하나 더 — 풀어 낸 부모가 **그 폴더**여야 한다. 허용 목록이
    #     언젠가 넓어져도 이 줄이 남는다.
    if p.parent != base:
        raise ValueError('threadId 가 저장 폴더를 벗어난다')
    return p


def load(thread_id: str) -> dict | None:
    p = _path(thread_id)
    if not p.exists():
        return None
    return json.loads(p.read_text(encoding='utf-8'))


def save(thread: dict) -> None:
    p = _path(thread['threadId'])
    with _LOCK:
        p.write_text(json.dumps(thread, ensure_ascii=False, indent=1),
                     encoding='utf-8')
        _reindex_one(thread)


def create(thread_id: str, user: str) -> dict:
    return {
        'schemaVersion': SCHEMA_VERSION,
        'threadId': thread_id,
        'source': 'huginn',
        #   어느 판이 만든 가닥인가 — 장부 줄의 `pass` 와 같은 꼬리표다.
        'pass': pass_tag(),
        'project': 'huginn',
        'user': user,
        'startedAt': kst_now().isoformat(timespec='seconds'),
        'endedAt': None,
        'title': None,
        #   ★★★ [OWNER R2 · PASS 5.1] **그 대화가 마지막으로 답한 기준일.**
        #     이 칸이 없어서 둘째 턴이 날짜를 잃었다(실측 5.0: 「10Y 는?」이
        #     오늘로 날아가 대화 넷이 깨졌다). `asof` 는 요청마다 오는 칸이고
        #     앞 턴에서 **아무것도 그것을 이어 주지 않았다** — 앞 턴의 날짜는
        #     이력의 **글 안에만** 있었다.
        #   ⚠ 가닥에 둔다(요청이 아니라) — 그러면 **하네스와 화면이 같이** 받는다.
        #     화면은 아무것도 더 안 보낸다 [R2].
        'lastAsof': None,
        'tags': [],
        'turns': [],
        'dropped': {},
    }


def append_turn(thread: dict, turn: dict) -> None:
    turn['i'] = len(thread['turns'])
    thread['turns'].append(turn)
    thread['endedAt'] = kst_now().isoformat(timespec='seconds')
    if thread.get('title') is None and turn.get('role') == 'user':
        thread['title'] = (turn.get('text') or '')[:60].strip() or None


# ── index.jsonl ───────────────────────────────────────────────────────────────
def _index_path() -> pathlib.Path:
    return CFG.path('threads_dir').parent / 'threads_index.jsonl'


def _row(thread: dict) -> dict:
    return {
        'threadId': thread['threadId'],
        'source': thread.get('source'),
        'project': thread.get('project'),
        'user': thread.get('user'),
        'startedAt': thread.get('startedAt'),
        'endedAt': thread.get('endedAt'),
        'turns': len(thread.get('turns') or []),
        'title': thread.get('title'),
        'tags': thread.get('tags') or [],
    }


def _reindex_one(thread: dict) -> None:
    """한 줄을 갈아 끼운다. 호출자가 이미 락을 들고 있다."""
    p = _index_path()
    rows = []
    if p.exists():
        for line in p.read_text(encoding='utf-8').splitlines():
            line = line.strip()
            if not line:
                continue
            try:
                r = json.loads(line)
            except json.JSONDecodeError:
                continue
            if r.get('threadId') != thread['threadId']:
                rows.append(r)
    rows.append(_row(thread))
    rows.sort(key=lambda r: r.get('startedAt') or '', reverse=True)
    p.write_text('\n'.join(json.dumps(r, ensure_ascii=False) for r in rows) + '\n',
                 encoding='utf-8')


def rebuild_index() -> int:
    """`threads/` 를 다 읽어 색인을 **다시 만든다**. 색인은 파생물이다."""
    rows = []
    for f in sorted(CFG.path('threads_dir').glob('*.json')):
        try:
            rows.append(_row(json.loads(f.read_text(encoding='utf-8'))))
        except Exception:  # noqa: BLE001
            continue
    rows.sort(key=lambda r: r.get('startedAt') or '', reverse=True)
    with _LOCK:
        _index_path().write_text(
            '\n'.join(json.dumps(r, ensure_ascii=False) for r in rows) + '\n',
            encoding='utf-8')
    return len(rows)


def index(limit: int = 100, user: str | None = None) -> list[dict]:
    p = _index_path()
    if not p.exists():
        return []
    out = []
    for line in p.read_text(encoding='utf-8').splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            row = json.loads(line)
        except json.JSONDecodeError:
            continue
        #   ★ [보안 · 5.0] 임자가 주어지면 **그 사람 것만** 돌려준다. 안 주면
        #     종전과 같다(스크립트·시험이 전부를 본다).
        if user is not None and row.get('user') != user:
            continue
        out.append(row)
    return out[:limit]


def carry_asof(thread: dict, asof: str | None) -> tuple[str | None, str | None]:
    """`(쓸 날, 이어받은 날)` — [OWNER R2 · PASS 5.1].

    ★★★ 요청이 날짜를 **안 들고 오면** 그 대화가 **마지막에 답한 날**을 쓴다.
      실측 5.0: 둘째 턴(「10Y 는?」)이 도구를 **오늘**로 불러 대화 넷이 깨졌다 —
      이력은 갔지만 앞 턴의 날짜는 그 **글 안에만** 있었고 `asof` 는 요청마다
      오는 칸이라 아무것도 이어 주지 않았다.
    ⚠ 요청이 날짜를 **들고 오면 그것이 이긴다** — 사람이 적은 날짜가 먼저다.
    ⚠ 「이어받은 날」을 따로 돌려준다: 증거가 그 날을 **접힌 줄에 보여야** 한다.
      이어받지 않았으면 `None` 이고, 그때 화면에는 그 칸이 없다.
    ★ 이 함수가 **한 자리**다 — `/api/ask` 와 평가 하네스가 둘 다 이것을 쓴다.
      하네스가 제 방식으로 이으면 운영에 없는 모양을 초록으로 재게 된다.
    """
    if asof:
        return asof, None
    last = thread.get('lastAsof')
    return (last or None), (last or None)


def remember_asof(thread: dict, asof: str | None) -> None:
    """이 턴이 **실제로 답한 날**을 가닥에 적는다 — 다음 턴이 그것을 잇는다.

    ⚠ 도구가 다른 날로 떨어졌으면(휴장 이월) 그 날이 들어온다. 사람이 물은 날이
      아니라 **답이 선 날**이 이어져야 맞다.
    """
    if asof:
        thread['lastAsof'] = asof


def history_messages(thread: dict, last_turns: int) -> list[dict]:
    """모델에게 줄 이력 — **첫 턴 + 마지막 N 턴**(spec B6 §4).

    자른 자리에 「earlier turns trimmed」를 남긴다. 조용히 자르면 모델이 앞 얘기를
    모르는 채로 「앞에서 말했듯이」를 쓴다.
    """
    turns = [t for t in (thread.get('turns') or [])
             if t.get('role') in ('user', 'assistant') and t.get('text')]
    if not turns:
        return []
    if len(turns) <= last_turns + 1:
        keep, trimmed = turns, 0
    else:
        keep = [turns[0]] + turns[-last_turns:]
        trimmed = len(turns) - len(keep)
    msgs: list[dict] = []
    for i, t in enumerate(keep):
        text = t['text']
        if trimmed and i == 1:
            text = f'[earlier turns trimmed: {trimmed}]\n\n{text}'
        msgs.append({'role': t['role'], 'content': text})
    return msgs
