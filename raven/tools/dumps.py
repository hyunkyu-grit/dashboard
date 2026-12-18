# -*- coding: utf-8 -*-
"""예약 덤프를 **스스로 되돌아오게** 끈다.

    from dumps import paused
    with paused():
        ...스냅샷을 뜬다...
    # 나가면서 **반드시** 다시 켠다 — 오류로 나가도, Ctrl-C 로 끊어도.

    python tools/dumps.py --status        # 지금 상태만 본다
    python tools/dumps.py --check-missed "14:08:18" "15:43:26"   # 그 사이에 놓친 것이 있나

★★★ 왜 있나 [OWNER 2026-11-05 2a]. 지금까지는 **손으로 짝을 맞췄다** —
  `schtasks … /DISABLE` 로 끄고 일이 끝나면 `/ENABLE`. 2026-11-05 에 그 짝이
  **한 번 어긋났다**: 14:08:18 에 껐고 인계문을 쓰다가 **15:43:26 에야** 켰다.
  그날은 운이 좋았다(그 사이에 예약 시각이 없었다). 운에 기대는 절차는 절차가 아니다.
  ⇒ 끄는 일과 켜는 일을 **한 덩어리**로 만든다. 사람이 기억할 것이 없어야 한다.

⚠ **되켜기가 실패하면 크게 알리고 rc 를 바꾼다.** 조용히 꺼진 채로 두면 그날 밤
  덤프가 안 돌고, 다음 날 아침 브리프가 **묵은 자료로** 나간다 — 그것이 이 장치가
  막으려는 유일한 사고다.
⚠ 이 모듈은 **리포 밖(윈도 작업 스케줄러)을 건드린다.** 오너의 상시 허락이 있는
  자리이고(스냅샷 세션), 그 밖의 쓰임은 먼저 물어야 한다.
"""

from __future__ import annotations

import argparse
import contextlib
import datetime as dt
import re
import signal
import subprocess
import sys

TASKS = ('Argus-dump-morning', 'Argus-dump-evening', 'Argus-dump-sql')


def _schtasks(args: list[str]) -> tuple[int, str]:
    r = subprocess.run(['schtasks', *args], capture_output=True, text=True,
                       encoding='cp949', errors='replace')
    return r.returncode, (r.stdout or '') + (r.stderr or '')


def _set(task: str, on: bool) -> bool:
    rc, _ = _schtasks(['/Change', '/TN', task, '/ENABLE' if on else '/DISABLE'])
    return rc == 0


def status() -> dict[str, dict[str, str]]:
    """작업마다 `{state, next, last, result}`. 읽기만 한다."""
    out: dict[str, dict[str, str]] = {}
    for t in TASKS:
        rc, txt = _schtasks(['/query', '/fo', 'list', '/v', '/tn', '\\' + t])
        if rc != 0:
            out[t] = {'state': '?', 'next': '?', 'last': '?', 'result': '?'}
            continue
        def pick(*keys: str) -> str:
            for line in txt.splitlines():
                for k in keys:
                    if line.strip().startswith(k):
                        return line.split(':', 1)[1].strip() if ':' in line else ''
            return '?'
        out[t] = {
            'state': pick('상태', 'Status', 'Scheduled Task State'),
            'next': pick('다음 실행 시간', 'Next Run Time'),
            'last': pick('마지막 실행 시간', 'Last Run Time'),
            'result': pick('마지막 결과', 'Last Result'),
        }
    return out


@contextlib.contextmanager
def paused(why: str = '스냅샷'):
    """예약 덤프를 끄고, **나갈 때 반드시** 다시 켠다.

    ★ `finally` 만으로는 모자라다 — Ctrl-C 로 끊으면 파이썬이 `KeyboardInterrupt` 를
      올리므로 `finally` 가 돌지만, **SIGTERM 으로 죽이면 안 돈다.** 그래서 그 신호도
      받아서 같은 길로 보낸다. 「꺼진 채로 남는 것」이 유일하게 못 봐줄 결과다.
    """
    began = dt.datetime.now()
    log: list[str] = []
    off = [t for t in TASKS if _set(t, False)]
    log.append(f'{began:%Y-%m-%d %H:%M:%S} DISABLE {len(off)}/{len(TASKS)} — {why}')
    print('  ' + log[-1])
    failed_off = [t for t in TASKS if t not in off]
    if failed_off:
        #   못 끈 것이 있으면 **끈 것부터 되돌리고** 멈춘다 — 반만 끈 상태가 제일 나쁘다.
        for t in off:
            _set(t, True)
        raise SystemExit(f'⛔ 끄지 못한 작업: {failed_off} — 반만 끈 채로 두지 않는다')

    prev = {}
    for sig in (signal.SIGTERM, signal.SIGINT):
        with contextlib.suppress(ValueError, AttributeError, OSError):
            prev[sig] = signal.getsignal(sig)

    def _bail(signum, _frame):  # noqa: ANN001
        raise KeyboardInterrupt(f'신호 {signum}')

    for sig in list(prev):
        with contextlib.suppress(ValueError, OSError):
            signal.signal(sig, _bail)
    try:
        yield log
    finally:
        for sig, h in prev.items():
            with contextlib.suppress(ValueError, OSError):
                signal.signal(sig, h)
        back = [t for t in TASKS if _set(t, True)]
        done = dt.datetime.now()
        log.append(f'{done:%Y-%m-%d %H:%M:%S} ENABLE {len(back)}/{len(TASKS)}')
        print('  ' + log[-1])
        missed = missed_between(began, done)
        if missed:
            print(f'  ⚠ 그 사이에 **예약 시각이 지나갔다**: {missed} — 손으로 한 바퀴 돌려라')
        if len(back) != len(TASKS):
            bad = [t for t in TASKS if t not in back]
            print(f'⛔⛔ **되켜기 실패**: {bad}')
            print('    예약 덤프가 꺼진 채로 남았다 — 그러면 내일 아침 브리프가 묵은 자료로 나간다.')
            print('    손으로: schtasks /Change /TN <이름> /ENABLE')
            raise SystemExit(3)


#   작업마다 **하루 한 번**이고 시각이 고정이다(실측 2026-11-05).
DAILY_AT = {'Argus-dump-morning': (8, 45), 'Argus-dump-evening': (22, 45), 'Argus-dump-sql': (16, 10)}


def missed_between(a: dt.datetime, b: dt.datetime) -> list[str]:
    """`a`~`b` 사이에 **지나간 예약 시각**. 비면 놓친 것이 없다."""
    out = []
    for name, (h, m) in DAILY_AT.items():
        day = a.date()
        while day <= b.date():
            when = dt.datetime.combine(day, dt.time(h, m))
            if a <= when <= b:
                out.append(f'{name} {when:%m-%d %H:%M}')
            day += dt.timedelta(days=1)
    return out


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--status', action='store_true')
    ap.add_argument('--check-missed', nargs=2, metavar=('FROM', 'TO'),
                    help='`HH:MM:SS` 둘 — 오늘 그 사이에 지나간 예약 시각')
    a = ap.parse_args(argv)
    if a.check_missed:
        today = dt.date.today()
        def at(s: str) -> dt.datetime:
            h, m, sec = (int(x) for x in re.split(r'[^0-9]+', s)[:3])
            return dt.datetime.combine(today, dt.time(h, m, sec))
        miss = missed_between(at(a.check_missed[0]), at(a.check_missed[1]))
        print('놓친 예약:', ' · '.join(miss) if miss else '**없다**')
        return 1 if miss else 0
    for t, s in status().items():
        print(f'  {t:22s} {s["state"]:8s} 다음 {s["next"]:22s} 마지막 {s["last"]} (결과 {s["result"]})')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
