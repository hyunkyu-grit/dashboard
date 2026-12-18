# -*- coding: utf-8 -*-
"""심은 결함에 **빨개지나**. 초록은 아무것도 증명하지 않는다.

가드 넷을 하나씩 **일부러 깨고** 그 시험이 실패하는지 본다. 끝나면 **원본으로 되돌린다**
(원문을 메모리에 들고 `finally` 에서 쓴다 — 중간에 터져도 파일이 깨진 채 남지 않는다).

돌리기:  huginn-server/.venv/Scripts/python.exe evals/plant_golden.py
"""
from __future__ import annotations

import io
import pathlib
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
PY = ROOT / 'huginn-server' / '.venv' / 'Scripts' / 'python.exe'
SET = HERE / 'golden' / 'golden_v1.jsonl'

#   (이름, 고칠 파일, 찾을 글, 심을 글, 빨개져야 하는 시험)
PLANTS = [
    ('골든 격리 — 프롬프트 길이 코드가 골든을 읽는다',
     ROOT / 'huginn-server' / 'huginn' / 'validate.py',
     'import re', 'import re\nGOLDEN_PEEK = "evals/golden"',
     'tests/test_feedback.py::test_no_prompt_path_reads_golden'),
    ('피드백 격리 — 프롬프트 코드가 피드백 장부를 읽는다',
     ROOT / 'huginn-server' / 'huginn' / 'mask.py',
     'import re', 'import re\nFEEDBACK_PEEK = 1',
     'tests/test_feedback.py::test_no_prompt_path_reads_feedback'),
    ('범주를 부분 문자열로 거른다',
     SET, "구분 = '경쟁'", "구분 LIKE '%경쟁%'",
     'tests/test_golden.py::test_no_category_is_filtered_by_substring'),
    ('기대값이 빈 문항',
     SET, '"values": [3.62]', '"values": []',
     'tests/test_golden.py::test_every_graded_item_has_an_expected_number'),
    #   ★★★ PASS 4 가 **부를 수 없는 도구의 설명문**을 고친 그 자리.
    ('담당이 못 부르는 도구',
     ROOT / 'huginn-server' / 'huginn' / 'graph.py',
     "'curve_level', 'schema_peek', 'sql_read'],",
     "'schema_peek', 'sql_read'],",
     'tests/test_pass42.py::test_every_golden_item_is_reachable_by_its_agent'),
    #   [F4] 기준일이 필수가 아니게 되면 — 조용한 최신일로 돌아간다.
    ('기준일이 필수가 아니다',
     ROOT / 'huginn-server' / 'huginn' / 'tools.py',
     "'required': ['curve', 'asof']},", "'required': ['curve']},",
     'tests/test_pass42.py::test_date_argument_is_required_and_named'),
]


def run(test: str) -> int:
    r = subprocess.run([str(PY), '-m', 'pytest', '-q', test],
                       cwd=str(ROOT / 'huginn-server'),
                       capture_output=True, text=True, encoding='utf-8')
    return r.returncode


def main() -> int:
    bad = 0
    for name, path, find, plant, test in PLANTS:
        src = io.open(path, encoding='utf-8', newline='').read()
        if find not in src:
            print(f'  ⛔ {name}: 심을 자리를 못 찾았다 ({path.name}) — 가드가 아니라 '
                  f'**이 스크립트가** 낡았다')
            bad += 1
            continue
        try:
            io.open(path, 'w', encoding='utf-8', newline='').write(
                src.replace(find, plant, 1))
            rc = run(test)
        finally:
            io.open(path, 'w', encoding='utf-8', newline='').write(src)
        mark = 'OK ' if rc != 0 else '⛔ '
        if rc == 0:
            bad += 1
        print(f'  {mark}{name}  →  심었는데 {"빨개졌다" if rc else "**초록이다**"}')

    #   되돌린 뒤 **진짜로 초록인가**. 심기가 파일을 망가뜨린 채 끝나는 길을 막는다.
    rc = run('tests/')
    print(f'되돌린 뒤 전체: {"초록" if rc == 0 else "⛔ 빨강 — 파일이 안 돌아왔다"}')
    print(f'심은 {len(PLANTS)} 가운데 **안 울린 것 {bad}**')
    return 1 if (bad or rc) else 0


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.exit(main())
