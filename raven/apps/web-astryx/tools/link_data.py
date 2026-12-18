# -*- coding: utf-8 -*-
"""`apps/web-astryx/public/data` 를 `apps/web/public/data` **같은 파일**로 세운다.

★★★ 왜 필요한가 — 자료 모듈이 덤프를 `process.cwd()` 기준으로 읽는다:

    lib/home.ts:199   path.join(process.cwd(), 'public','data','curve_hist.json')

`ARGUS_WEB_DIR` 를 보는 모듈은 셋뿐(`briefRows`·`calendar`·`credit`)이고 `home`·`flow`·
`macro`·`fx` 는 **맨 cwd** 다. 이 앱을 `apps/web-astryx` 에서 띄우면 cwd 가 거기여서
**제 `public/data` 를 보고 빈손이 되는데, 그 고장이 `200 OK` + 빈 표로 조용하다.**
⇒ 셈 코드를 한 줄도 안 고치고 같은 파일을 가리킨다.

    python tools/link_data.py          # 세운다 (이미 서 있으면 아무것도 안 한다)
    python tools/link_data.py --check  # 섰나만 본다 (rc 1 = 안 섰다)
"""
import pathlib
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent.parent
LINK = HERE / 'public' / 'data'
TARGET = HERE.parent / 'web' / 'public' / 'data'
PROBE = 'curve_hist.json'  # 덤프가 진짜 보이나 — 빈 폴더와 가른다


def ok() -> bool:
    return (LINK / PROBE).exists()


def main() -> int:
    if not (TARGET / PROBE).exists():
        print(f'STOP 원본이 없다: {TARGET / PROBE}')
        return 2
    if ok():
        print(f'OK 이미 섰다 — {LINK} -> {TARGET}')
        return 0
    if '--check' in sys.argv:
        print(f'STOP 안 섰다 — `python tools/link_data.py` 를 돌려라 ({LINK})')
        return 1
    LINK.parent.mkdir(parents=True, exist_ok=True)
    if LINK.exists():
        print(f'STOP 자리에 다른 것이 있다 — 손으로 치워라: {LINK}')
        return 2
    #   윈도 정션. `os.symlink` 는 개발자 모드/관리자 권한을 요구한다.
    if sys.platform == 'win32':
        subprocess.run(['cmd', '/c', 'mklink', '/J', str(LINK), str(TARGET)], check=True)
    else:
        LINK.symlink_to(TARGET, target_is_directory=True)
    print(('OK 세웠다 — ' if ok() else 'STOP 세웠는데 덤프가 안 보인다 — ') + f'{LINK} -> {TARGET}')
    return 0 if ok() else 2


if __name__ == '__main__':
    raise SystemExit(main())
