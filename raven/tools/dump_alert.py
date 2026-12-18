# -*- coding: utf-8 -*-
"""예약 덤프가 **조용히 죽는 것**을 막는 한 줄 경보 — U3 [OWNER 2026-11-26].

    python tools/dump_alert.py --task Argus-dump-morning          # 지금 상태로 판정·보냄
    python tools/dump_alert.py --task X --rc 1 --dry              # 글만 찍는다(안 보냄)
    python tools/dump_alert.py --task X --force-fail "심은 실패"    # 강제로 한 번 울려 본다

── 왜 생겼나 ──────────────────────────────────────────────────────────────────
2026-11-24 16:10 ~ 11-26 08:45 에 예약 덤프가 **여섯 번** 죽었는데 아무도 몰랐다. 둘이
겹쳤다: ① `check()` 가 등록 안 된 덤프 하나로 rc 2 를 냈고 ② 예약작업이 `conhost
--headless` 를 거쳐 **파이썬의 종료코드를 삼켜** 결과가 늘 0 이었다. ②는 신선도 세션이
`pythonw.exe` 로 바꿔 고쳤고 ①은 `OWN_TASK`·U2 가 고쳤다.
⇒ 남은 구멍은 **「알려 주는 자」**다. 종료코드가 맞게 돌아와도 **사람이 그 수를 안 본다**.
   이 리포의 규율: 「조용히 아무것도 안 하는 게 제일 나쁜 실패」.

── 무엇을 보내나 ──────────────────────────────────────────────────────────────
초록이면 **아무것도 안 보낸다.** 빨강이면 **한 번에 한 메시지**:
  작업 이름 · 시각 · 실패한 단계 · 묵은 덤프.
보내는 자는 **이미 있는 것**을 쓴다 — `imx-brief/brief/send.py::send_alert` (ArgusFICCBot).
그 함수는 **오너 방**으로 간다(채널이 아니다) — 그 파일의 주석이 그렇게 못박고 있다:
「알림은 여기로 보내지 않는다 … 우리 집안 사정이라 채널에 뜨면 안 된다」.
⛔ 새 봇을 만들지 않는다. 토큰·방 번호는 `imx-brief/.env` 가 들고 있고 **여기서 안 읽는다**.

⚠ 판정의 두 입력
  ① `apps/web/scripts/logs/dump_all.last.json` 의 `n_fail`·`steps`·`warnings`
  ② `tools/check_asof.py` 의 종료코드 — **DB 를 타므로** 관문 안이 아니라 이 자가 부른다.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LAST = ROOT / 'apps' / 'web' / 'scripts' / 'logs' / 'dump_all.last.json'
ASOF = ROOT / 'tools' / 'check_asof.py'
BRIEF = ROOT.parent / 'imx-brief'


def read_last() -> dict:
    if not LAST.exists():
        return {}
    try:
        return json.loads(LAST.read_text(encoding='utf-8'))
    except json.JSONDecodeError:
        return {}


def run_asof() -> tuple[int, str]:
    """`check_asof.py` 를 돌려 (종료코드, 마지막 줄들)을 돌려준다. 없으면 (0, '')."""
    if not ASOF.exists():
        return 0, ''
    r = subprocess.run([sys.executable, str(ASOF)], cwd=str(ROOT), capture_output=True,
                       text=True, encoding='utf-8', errors='replace')
    out = (r.stdout or '') + (r.stderr or '')
    tail = [ln.strip() for ln in out.splitlines() if ln.strip()][-12:]
    return r.returncode, '\n'.join(tail)


def body(task: str, rc: int | None, last: dict, asof_rc: int, asof_tail: str,
         forced: str | None) -> str:
    now = dt.datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    lines = [f'덤프 실패 — {task}', f'시각 {now}']
    if forced:
        lines.append(f'강제 실패(증명용): {forced}')
    if rc is not None:
        lines.append(f'dump_all 종료코드 {rc}')
    steps = last.get('steps') or []
    bad = [s for s in steps if s.get('rc') not in (0, None) or s.get('verdict') == 'fail']
    if bad:
        lines.append('실패한 단계 ' + str(len(bad)) + ':')
        for s in bad[:8]:
            lines.append(f"  · {s.get('name')} rc={s.get('rc')} {str(s.get('why') or '')[:60]}")
    elif rc:
        lines.append('실패한 단계: 목록에 없다 — 단계 전에 죽었다(check 또는 import)')
    warn = last.get('warnings') or []
    for w in warn[:4]:
        lines.append(f'  ⚠ {w[:90]}')
    if last.get('finished'):
        lines.append(f"마지막 바퀴 {last.get('started')} → {last.get('finished')}")
    if asof_rc:
        lines.append('')
        lines.append(f'기준일 자(check_asof) 빨강 — 묵은 덤프:')
        lines.append(asof_tail[:700])
    return '\n'.join(lines)


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--task', default='dump_all')
    ap.add_argument('--rc', type=int, default=None, help='dump_all 의 종료코드')
    ap.add_argument('--dry', action='store_true', help='글만 찍는다 — 안 보낸다')
    ap.add_argument('--force-fail', default=None, help='강제로 빨강을 만든다(증명용)')
    a = ap.parse_args(argv)

    last = read_last()
    asof_rc, asof_tail = run_asof()
    n_fail = int(last.get('n_fail') or 0)
    red = bool(a.force_fail) or bool(a.rc) or n_fail > 0 or asof_rc != 0

    if not red:
        print('초록 — 보낼 것이 없다 '
              f"(dump rc {a.rc} · 실패 단계 {n_fail} · check_asof rc {asof_rc})")
        return 0

    text = body(a.task, a.rc, last, asof_rc, asof_tail, a.force_fail)
    print('— 보낼 글 —')
    print(text)
    if a.dry:
        print('(--dry 라 안 보냈다)')
        return 0
    sys.path.insert(0, str(BRIEF))
    try:
        from brief.send import send_alert  # noqa: PLC0415
    except Exception as e:  # noqa: BLE001
        print(f'⛔ 보내는 자를 못 들였다({type(e).__name__}) — {BRIEF}')
        return 2
    ids = send_alert(text)
    print(f'보냈다 · message_id {ids}')
    return 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
