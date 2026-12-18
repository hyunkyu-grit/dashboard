# -*- coding: utf-8 -*-
"""`contrast_grid.py` 가 **울 수 있나**를 심은 결함으로 증명한다.

    uv run tools/prove_contrast_grid.py

왜 있나 — 이 자는 2026-11-05 까지 **박힌 옛 팔레트**(`#a81926`/`#0f51b5`)를
`--sr-good`/`--sr-bad` 라고 찍으면서 **0 으로 끝났다**. 즉 「초록」이 「라이브 색이 괜찮다」를
뜻하지 않았다. 고친 뒤에도 같은 물음이 남는다: **이게 울 수는 있나.**

심는 것 셋. 전부 **되돌아가도 화면이 멀쩡해 보이는** 결함이다:
  ① 창백한 초록 — 흰 카드에서 AA 를 못 넘는다(색을 「더 예쁘게」 밝히는 길)
  ② 바닥을 흰색으로 — 표면을 바꾸면 그 위의 모든 쌍이 같이 움직인다
  ③ 틴트 비율을 11 → 60% 로 — 틴트가 짙어지면 그 위의 글자가 묻힌다

되돌리기는 **바이트 단위**다(`read_bytes`/`write_bytes`). `read_text` 로 되돌리면 줄끝이
번역되어 **내용이 같은데 바이트가 다른** 파일이 남는다 — 2026-11-04 에 `guards/plant.py` 가
숙주 아홉을 그렇게 바꿨고 되돌리기 점검이 **통과했다**.
"""

from __future__ import annotations

import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
WEB = ROOT / 'apps' / 'web'
TOOL = ROOT / 'tools' / 'contrast_grid.py'
#   ★★★ **새 앱의 층** — 2026-12-02 에 더했다. 그때까지 이 증명기는 **옛 앱만** 심었고,
#     그래서 「3/3 잡혔다」가 「쓰는 제품의 색을 지킨다」를 뜻하지 않았다(그 자가 새 앱의
#     토큰을 **읽지도 않았다**). 심는 자리는 ① 깔린 테마의 값 ② 토큰 이름 ③ 블록 이름.
ASTX = ROOT / 'apps' / 'web-astryx'
ASTX_SEM = ASTX / 'src' / 'ui' / 'finance' / 'semantics.ts'
#   ⚠ pnpm 의 심볼릭 링크를 지난다 — `.pnpm` 의 해시 경로를 **글자로 적지 않는다**
#     (판본이 오르면 그 글자가 낡고, 낡으면 아래 SKIP 으로 조용히 빠진다).
ASTX_THEME = (ASTX / 'node_modules' / '@astryxdesign' / 'theme-neutral'
              / 'dist' / 'theme.css').resolve()

# (이름, 고칠 파일, 찾을 글자, 바꿀 글자)
PLANTS: list[tuple[str, pathlib.Path, str, str]] = [
    (
        '창백한 초록 (「더 예쁘게」 밝힘)',
        WEB / 'theme' / 'direction.css',
        '  --sr-good: #07663d;',
        '  --sr-good: #9fe3c0;',
    ),
    (
        #   ⚠ **첫 판은 바닥을 «흰색»으로 심었고 안 걸렸다 — 플랜트가 틀렸다.**
        #     표면을 **밝히면** 어두운 잉크의 대비는 «오른다». 흰 바닥은 이 쌍에
        #     가장 쉬운 바닥이므로 그 방향은 결함이 아니다. 깨지는 방향은 **중간 회색**
        #     이다(어두운 잉크와 명도가 가까워진다). ⇒ 「심었는데 초록」이 가드의 구멍인지
        #     플랜트의 오류인지 먼저 가른다.
        '바닥을 중간 회색으로 (표면을 건드림)',
        WEB / 'app' / 'globals.css',
        #   ⚠ 2026-12-02 — 이 글자가 **낡아서 SKIP 되고 있었다**(라이브는 `#eef1f6` 다).
        #     SKIP 은 조용하다: 심을 자리를 못 찾으면 「잡혔다」도 「놓쳤다」도 아니고
        #     그냥 안 세어진다 ⇒ **구멍이 있는지 모른 채 수가 줄어든다.**
        #     ⇒ 라이브 값으로 고쳤다. 꼬리 주석이 붙어 있어 **줄 전체가 아니라 선언만** 잡는다.
        '--color-bg: #eef1f6;',
        '--color-bg: #8a8a8a;',
    ),
    (
        '틴트 비율 11 → 60%',
        WEB / 'theme' / 'direction.css',
        'color-mix(in srgb, var(--sr-good) 11%, var(--sr-surface))',
        'color-mix(in srgb, var(--sr-good) 60%, var(--sr-surface))',
    ),
    #   ── 새 앱(Astryx) — `ChgCell` 이 실제로 입히는 색 ─────────────────────
    (
        #   「더 예쁘게」 밝히는 길. 흰 카드에서 3.3 으로 떨어진다.
        '새 앱: 의미 토큰을 창백한 초록으로 (깔린 테마)',
        ASTX_THEME,
        '--color-text-success: light-dark(#2f7d33,',
        '--color-text-success: light-dark(#6aa06d,',
    ),
    (
        #   토큰을 **갈아 끼우는** 길. 이름이 없으면 값이 없고, 값이 없으면 못 잰다 —
        #   그때 **건너뛰지 않고 터져야** 한다(「조용히 안 재는 자」가 이 파일의 주제다).
        '새 앱: TONE_TEXT 의 토큰 이름을 바꿈',
        ASTX_SEM,
        "good: 'var(--color-text-success)'",
        "good: 'var(--color-text-nope)'",
    ),
    (
        #   블록을 **옮기는** 길. 바로 아래 `TONE_TINT` 에 같은 열쇠(`good:`)가 있어서,
        #   블록을 집어 읽지 않으면 **조용히 틴트 토큰을 읽는다**(실측: 1.28 이 나왔다).
        '새 앱: TONE_TEXT 블록 이름을 바꿈',
        ASTX_SEM,
        'export const TONE_TEXT',
        'export const TONE_TEXTZ',
    ),
]


def run_tool() -> int:
    r = subprocess.run([sys.executable, str(TOOL)], cwd=str(ROOT),
                       capture_output=True, text=True, encoding='utf-8', errors='replace')
    return r.returncode


def main() -> int:
    rc = run_tool()
    if rc != 0:
        print(f'⛔ 깨끗한 상태에서 이미 빨갛다(rc {rc}) — 그것부터 고친다.')
        return 2
    print(f'깨끗한 상태 초록 확인. 결함 {len(PLANTS)}개를 하나씩 심는다.\n')

    caught = 0
    for name, path, find, repl in PLANTS:
        raw = path.read_bytes()
        text = raw.decode('utf-8')
        if find not in text:
            print(f'  SKIP {name}  ← 심을 자리를 못 찾음 ({path.name})')
            continue
        try:
            path.write_bytes(text.replace(find, repl, 1).encode('utf-8'))
            rc = run_tool()
            if rc == 1:
                print(f'  OK   {name}')
                caught += 1
            elif rc == 0:
                print(f'  FAIL {name}  ← 결함을 심었는데 초록이다')
            else:
                print(f'  FAIL {name}  ← 빨개졌지만 rc {rc} 다(게이트가 아니라 다른 데서 죽었다)')
        finally:
            path.write_bytes(raw)
            if path.read_bytes() != raw:
                print(f'  ⛔ 되돌리기 실패: {path} — 손으로 확인할 것')
                return 3

    rc = run_tool()
    print(f'\n{caught}/{len(PLANTS)} 결함이 잡혔다 · 복구 후 상태: '
          f'{"초록" if rc == 0 else f"⛔ 빨강(rc {rc})"}')
    return 0 if caught == len(PLANTS) and rc == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
