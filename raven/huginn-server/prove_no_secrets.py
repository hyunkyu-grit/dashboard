# -*- coding: utf-8 -*-
"""V10 — **비밀이 새지 않았나.** 값을 **찍지 않고** 센다.

오너 규칙: 「never print, log, echo or commit any value from huginn-server/.env」.
그래서 이 자는 `.env` 의 값들을 **읽어서 찾기만** 하고 **한 번도 출력하지 않는다** —
찾았다는 사실과 **열쇠 이름별 횟수**만 적는다.

★★★ 「샜다」와 「원래 거기 적는 글자다」를 가른다.
  `.env` 에는 두 가지가 섞여 있다 — **진짜 비밀**(API 열쇠 · DB 비밀번호 · 사용자 이름)과
  **식별자**(스키마 이름 따위). 뒤쪽은 `.sql` 파일과 프롬프트에 **적어야 하는** 글자다.
  둘을 한 수로 더하면 「유출 203건」이 나오고(첫 판이 그랬다) 다음 사람은 그 수를 보고
  **이 자를 끈다.** 첫날부터 빨간 검사는 안 읽힌다 — 이 리포가 그렇게 적어 뒀다.

⚠ DB **사용자 이름**은 비밀 쪽이다. 계정을 지목하는 글자이고 2026-11-24 에 예외 글을
  타고 세션 출력에 한 번 샜다(그래서 `db.scrub` 이 생겼다). 비밀번호 **해시**도 센다 —
  `SHOW GRANTS` 가 같이 내고 `scrub()` 이 평문만 가려서 역시 한 번 찍혔다.

보는 곳: git 무시 증명 · 추적 중인 파일 전부 · 이 판의 diff 전체 · `reports/` · `diag/` ·
원장과 대화 저장소(git 밖이지만 **사람이 읽는다**).

돌리기:  .venv/Scripts/python.exe prove_no_secrets.py
"""
from __future__ import annotations

import hashlib
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
ENV = pathlib.Path(__file__).resolve().parent / '.env'
#   이 판의 첫 커밋 **직전** — 여기서부터 HEAD 까지가 내가 쓴 것이다.
BASE = '8679071~1'

FATAL_KEYS = ('ANTHROPIC_API_KEY', 'HUGINN_DB_PASSWORD', 'HUGINN_DB_USER')


def pw_hash(pw: str) -> str:
    """`SHOW GRANTS` 가 같이 내는 해시. 평문이 아니라서 `scrub()` 이 못 잡는다.

    ★★★ **글자로 적지 않는다 — 비밀번호에서 만든다**(보안 검토가 잡았다, 2026-11-24).
      첫 판은 이 해시를 소스에 박아 커밋했다. 「비밀이 커밋에 안 들어갔나」를 세는 자가
      **스스로 비밀을 커밋한** 꼴이다 — 찾을 글자가 필요하니 거기 적는 것이 자연스러워
      보였고, 그래서 검사하려던 바로 그 일을 저질렀다.
      `.env` 는 git 이 무시하므로 이렇게 만들면 **소스에 아무 비밀도 안 남는다.**
    """
    one = hashlib.sha1(pw.encode('utf-8')).digest()      # noqa: S324 — MySQL 의 정의다
    return '*' + hashlib.sha1(one).hexdigest().upper()   # noqa: S324

Needle = tuple[str, str, bool]  # (열쇠 이름, 값, 치명적인가)


def secrets() -> list[Needle]:
    """`.env` 의 값들. **절대 출력하지 않는다.**

    ⚠ 짧은 값(포트 따위)은 뺀다 — `8300` 같은 수는 온 리포에 있고, 그것을 세면
      거짓 경보가 나서 아무도 이 자를 안 읽게 된다.
    """
    out: list[Needle] = []
    for line in ENV.read_text(encoding='utf-8').splitlines():
        if '=' not in line or line.lstrip().startswith('#'):
            continue
        k, v = line.split('=', 1)
        k, v = k.strip(), v.strip().strip('"').strip("'")
        if len(v) >= 8:
            out.append((k, v, k in FATAL_KEYS))
    pw = next((v for k, v, _ in out if k == 'HUGINN_DB_PASSWORD'), None)
    if pw:
        out.append(('HUGINN_DB_PASSWORD(해시)', pw_hash(pw), True))
    return out


def hits(text: str, needles: list[Needle]) -> dict[str, int]:
    """열쇠 **이름별** 횟수. 값은 돌려주지도 않는다."""
    return {k: text.count(v) for k, v, _ in needles}


def merge(a: dict[str, int], b: dict[str, int]) -> dict[str, int]:
    for k, v in b.items():
        a[k] = a.get(k, 0) + v
    return a


def say(where: str, counts: dict[str, int], needles: list[Needle]) -> int:
    """한 줄로 적고 **치명적인 것의 수**만 돌려준다."""
    fatal = {k for k, _, f in needles if f}
    bad = sum(v for k, v in counts.items() if k in fatal and v)
    shown = ' · '.join(f'{k}={v}' for k, v in sorted(counts.items()) if v) or '없음'
    print(f'  {where}  치명 **{bad}** · 전부: {shown}')
    return bad


def scan_files(paths: list[pathlib.Path], needles: list[Needle]) -> dict[str, int]:
    c: dict[str, int] = {}
    for p in paths:
        try:
            if not p.is_file() or p.stat().st_size > 4_000_000:
                continue
            if p.suffix.lower() in {'.png', '.jpg', '.jpeg', '.webp', '.svg'}:
                continue
            merge(c, hits(p.read_text(encoding='utf-8', errors='ignore'), needles))
        except OSError:
            continue
    return c


def main() -> int:
    needles = secrets()
    fatal = [k for k, _, f in needles if f]
    print(f'V10 — `.env` 값 {len(needles)}개를 찾는다 (값은 **한 번도 안 찍는다**)')
    print(f'    치명적인 것 {len(fatal)}개: {" · ".join(fatal)}')
    print('    나머지는 **식별자**다 — 스키마 이름처럼 `.sql` 과 프롬프트에 적어야 하는')
    print('    글자라 세기는 하되 실패로 치지 않는다.')
    print()
    bad = 0

    print('① git 이 무시하나')
    for rel in ('huginn-server/.env', 'huginn-server/.venv/pyvenv.cfg',
                'huginn-server/data/ledger', 'huginn-server/data/threads'):
        r = subprocess.run(['git', 'check-ignore', '-v', rel], cwd=ROOT,
                           capture_output=True, text=True)
        ok = r.returncode == 0
        bad += 0 if ok else 1
        tail = '  ← ' + r.stdout.strip() if ok else ''
        print(f'  {"무시한다" if ok else "추적된다 ⛔"}  {rel}{tail}')

    print()
    print('② 추적 중인 파일 (커밋에 들어간 것)')
    files = subprocess.run(['git', 'ls-files'], cwd=ROOT, capture_output=True,
                           text=True).stdout.splitlines()
    bad += say(f'파일 {len(files):,}개',
               scan_files([ROOT / f for f in files], needles), needles)

    print()
    print(f'③ 이 판의 커밋 diff ({BASE}..HEAD)')
    d = subprocess.run(['git', 'diff', f'{BASE}..HEAD'], cwd=ROOT,
                       capture_output=True, text=True, errors='ignore').stdout
    bad += say(f'diff {len(d):,}자', hits(d, needles), needles)

    print()
    print('④ reports · diag · 원장 · 대화 저장소')
    for base in (ROOT / 'reports', ROOT / 'diag', ROOT / 'huginn-server' / 'data'):
        if not base.is_dir():
            continue
        paths = [p for p in base.rglob('*') if p.is_file()]
        bad += say(f'{base.name:10} 파일 {len(paths):,}개',
                   scan_files(paths, needles), needles)

    print()
    if bad == 0:
        print('✅ V10 통과 — **치명적인 값의 유출 0건.** 값은 이 글에도 안 적혔다.')
        return 0
    print(f'⛔ V10 실패 — 치명 {bad}건. **값을 여기 적지 않는다** — 위 자리를 열어 지워라.')
    return 1


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.exit(main())
