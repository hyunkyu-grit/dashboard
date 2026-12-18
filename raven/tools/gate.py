# -*- coding: utf-8 -*-
"""커밋 전 게이트 — **허용목록에 없는 빨강은 전부 실패**.

    uv run tools/gate.py            # `pnpm verify` 가 이것을 부른다
    uv run tools/gate.py --list     # 무엇을 돌리고 무엇을 허용하는지만 적는다

★★★ **왜 생겼나.** `pnpm verify` 가 **`ea101d4` 부터 빨갰고** 아무도 안 돌렸다 — 그 창 동안
  들어온 커밋(측정 도구 넷 · 레지스트리 · 검사기 셋)이 **전부 게이트를 통과하지 않고** 쌓였다.
  「알려진 빨강」으로 적어 두는 것은 고치는 것이 아니다. 게이트는 **초록이거나 실패**여야 하고,
  빨강을 안고 가려면 **이름과 까닭과 만료**가 붙어야 한다.

허용목록은 `tools/gate_allowlist.json` 이고 규칙 셋:
  · 한 줄에 한 까닭. 까닭이 없으면 항목이 아니다.
  · `expires` 가 가리키는 이정표가 끝나면(`milestones.<이름> = true`) 그 항목은
    **빌드를 깬다** — 지우는 것이 그 이정표의 마지막 일이다.
  · 항목을 더하는 것은 **오너 결정**이다.

⚠ `verify_plan.py` 는 **항목별 rc** 를 안 준다(전체 rc 하나만 준다). 그래서 그 자는
  **기계가 읽는 줄**을 따로 찍는다 — `VERIFY_PLAN_JSON {"total":…,"passed":…,"failed":[…]}`.
  게이트는 **그 줄만** 읽고 사람이 읽는 요약은 보지 않는다. 그 줄이 없거나 꼴이 다르면
  게이트가 **죽는다** — 조용히 통과시키지 않는다([OWNER 2026-11-05 ③]).
"""

from __future__ import annotations

import argparse
import io
import re
import time
import json
import os
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
ALLOW = ROOT / 'tools' / 'gate_allowlist.json'

#   (이름, 돌릴 것[, 돌릴 자리, 환경변수]) — 빠른 것부터. 앞의 것이 죽으면 뒤를 안 돈다.
#   ★ 자리와 환경변수는 2026-11-23 에 생겼다 — 홈의 자가 `apps/web` 에서 도는 vitest 라
#     뿌리에서 부르면 설정을 못 찾는다.
Check = tuple[str, list[str]] | tuple[str, list[str], str | None, dict[str, str] | None]
#   줄끝을 **글자로 못 박는다** — `io.open(..., newline=NL_CH)` 가 윈도에서 `\n` 을
#   `\r\n` 으로 바꾸는 것을 막는다(이 리포가 `check_eol` 로 쫓는 그 결함 부류).
NL_CH = chr(10)

CHECKS: list[Check] = [
    #   ★★★ **판 꼬리표가 일하는 판보다 뒤에 있나** [5.3 S4]. 5.2 가 꼬리표를 안 올리고
    #     일해서 그 판의 라이브 점검 아홉 줄이 **5.1 서랍에** 들어갔고, 원장은 사후에
    #     못 고친다(append-only). 5.2 는 그 사실을 **글로** 적고 끝냈다 — 글은 다음 판에
    #     또 잊는다. `git log` 와 파일 하나라 **공짜**이므로 맨 앞에 둔다.
    ('check_pass.py', [sys.executable, str(ROOT / 'tools' / 'check_pass.py')]),
    ('check_eol.py', [sys.executable, str(ROOT / 'tools' / 'check_eol.py')]),
    #   ★ **증명기 하나를 관문에 넣었다** [2026-11-26 레인 2 0.3]. 이 리포의 증명기는
    #     대부분 DB·서버를 타서 관문 밖인데 이 자는 **git 인덱스 셋 번**뿐이라 공짜다.
    #     그리고 지키는 것이 **pre-commit 훅**이다 — 훅은 git 이 안 쫓으므로 새 워크트리
    #     에서 조용히 없어지고, 없어지면 섞인 커밋(`1cff484`)이 다시 들어온다.
    #   ⚠ 이 자는 **제 워크트리의 인덱스를 건드린다**(두 임시 경로만 add/reset). 관문은
    #     커밋 전에 제 워크트리에서 도는 것이라 괜찮지만, 남의 인덱스를 보는 자가
    #     생기면 그때 다시 본다.
    ('prove_commit_scope.py', [sys.executable, str(ROOT / 'tools' / 'prove_commit_scope.py')]),
    #   ★ 동적 StyleX 의 **줄임 속성** — 있으면 그 선언이 **조용히 사라진다**(값은 DOM 에
    #     가는데 쓰는 CSS 규칙이 안 나온다). 계열 색점이 재건 내내 그래서 투명했다
    #     (2026-11-26). 빌드·타입·린트·화면이 **전부 초록인 채로** 나는 고장이라 자가 있다.
    #     소스만 읽어 빠르고 서버가 필요 없다 ⇒ 앞자리.
    ('check_dyn_style.py', [sys.executable, str(ROOT / 'tools' / 'check_dyn_style.py')]),
    #   ★ 관문을 **쪼개서** 돌리므로 「조각의 합이 통짜와 같나」를 지키는 자를
    #     관문에 넣는다 [S2c]. 나누기 성질만 보므로 **공짜**다(망·서버·브라우저
    #     안 탄다). 실측 대사는 `--live` 이고 그것은 사람이 돌린다.
    ('prove_shard.py', [sys.executable, str(ROOT / 'tools' / 'prove_shard.py')]),
    #   ★★★ **이름표 규칙을 센다** [S4c 가 끝난 뒤에 물렸다]. S3 에서 자를 지었을 때는
    #     **일부러 안 물렸다** — 그때 세 탭에 옮길 글자가 **103개**였고, 첫날부터
    #     빨간 검사는 아무도 안 읽는다(이 리포가 `pnpm lint` 로 그 일을 겪었다).
    #     S4c 가 옮겨 **0/0/0** 이 됐고 남은 둘은 이름과 까닭이 붙은 예외다 ⇒ 이제 문다.
    #     망·DB·브라우저 안 탄다(글자 파일만 읽는다).
    ('check_label_rule.py', [sys.executable, str(ROOT / 'tools' / 'check_label_rule.py')]),
    #   ★ 화면 코드 규칙 — 2026-11-26 에 **0** 이 됐다(면제는 갈래·까닭을 적고 셈에 보인다).
    #     0 이 된 날 관문에 물어야 다시 안 는다 [OWNER 2.5f 「stay a gate check」].
    ('astryx-check', ['node', str(ROOT / 'scripts' / 'astryx-check.mjs')]),
    #   ★★★ **`tools/tests/` 를 아무도 안 돌리고 있었다** [5.3 S1]. 그 안의 35개는
    #     0.26초에 다 돌고 DB·서버·네트워크를 안 탄다 — 그런데 `pnpm test`(웹 vitest) ·
    #     huginn pytest · 이 관문 어디에도 안 물려 있었다. 이 리포가 이름 붙인
    #     「울리지 않는 자」의 바로 그 모양이다: 있고, 초록이고, **아무것도 못 막는다.**
    #     (`check_freshness.py` 머리가 「판정은 pytest 가 본다」라 적어 둔 그 pytest 다)
    ('tools/tests pytest', [sys.executable, '-m', 'pytest', '-q', str(ROOT / 'tools' / 'tests')]),
    ('check_registry_invariants.py', [sys.executable, str(ROOT / 'tools' / 'check_registry_invariants.py')]),
    ('check_registry_parity.py', [sys.executable, str(ROOT / 'tools' / 'check_registry_parity.py')]),
    ('check_registry_coverage.py', [sys.executable, str(ROOT / 'tools' / 'check_registry_coverage.py')]),
    #   ★ 2026-11-09 — **창이 구르나.** 앞 점검이 `document` 만 봐서 두 번 「0개」라고
    #     보고했는데 실제로는 본문이 16화면에서 굴렀다(오너가 직접 보고 잡았다).
    #     ⚠ dev 서버가 떠 있어야 돈다 — 안 떠 있으면 **「통과」가 아니라 실패**다.
    #   ★★★ **과녁은 제품 앱이다** [OWNER 2026-11-25]. 그 전까지 이 자의 기본값이
    #     레거시(:3177)라 **관문이 레거시를 재고 있었고, 제품 화면은 한 번도 안 걸렸다** —
    #     같은 날 둘을 나란히 재니 레거시는 `risk/backtest` 하나(179px)인데 제품은
    #     **여섯**이었다(news 넷 · `admin/data-status?v=recon`). 레거시는 이제 `--base`
    #     로만 닿고 관문은 그쪽을 안 센다.
    #   ⚠ **워크트리에서는 `RAVEN_SCROLL_BASE`(또는 옛 이름 `ARGUS_SCROLL_BASE`)를 줘라.**
    #     기본 포트는 제품 `package.json` 의 `dev` 에서 **읽은** 번호라 이 기계의 공용
    #     서버를 가리킨다 — 워크트리에서 그대로 돌리면 제 코드가 없는 서버를 재므로
    #     결과가 뜻이 없다(실측 2026-11-09: 새 주소가 404 로 떠서 104px 로 찍혔다).
    #     `check_scroll.py` 가 그 환경변수를 읽으므로 여기서 따로 넘기지 않는다 —
    #     한 자리에서만 정하게 둔다.
    #   ★ `--app` 을 준다 [2026-11-26 C2] — 포트는 레인마다 다르고(제 dev·prod 서버를
    #     빈 포트에 띄운다) 그러면 진단 파일이 `app-unknown` 으로 적힌다. 게이트는
    #     **무엇을 지키는지 알고 있으므로**(제품) 그 이름을 적어 준다.
    ('check_scroll.py', [sys.executable, str(ROOT / 'tools' / 'check_scroll.py'),
                         '--app', 'web-astryx']),
    #   ★★★ 2026-11-26 [OWNER A2] — **패널 안이 가로로 구르나.** `check_scroll.py` 는
    #     `overflowY` 만 보고 `check_home_scroll.py` 는 `home/now` 한 화면만 본다 ⇒
    #     「패널 안 가로 스크롤」을 전 화면에서 묻는 자가 **없었다**. 같은 dev 서버를 쓴다.
    ('check_hscroll.py', [sys.executable, str(ROOT / 'tools' / 'check_hscroll.py')]),
    #   ★★★ 2026-11-26 [OWNER A2] — **접히는 칸.** 그 자는 2026-11-23 부터 있었는데
    #     **어느 관문에도 안 물려 있어** 아무도 안 돌렸다(실측 2026-11-25: `scan/rv` 의
    #     접힌 칸 60개를 그대로 집어 놓고도 조용했다). 무는 것이 고치는 것이다.
    #   ★ `--base` 를 **안 넘긴다** [S2a] — 넘기던 그 식의 꼬리가 `:3179`(본 체크아웃)
    #     였고, 워크트리에서 환경변수 없이 관문을 돌리면 **남의 트리를 쟀다**.
    #     이제 자가 `tools/target.py` 로 스스로 센다(`check_scroll` 과 같은 자리).
    ('check_wrap.py', [sys.executable, str(ROOT / 'tools' / 'check_wrap.py')]),
    ('contrast_grid.py', [sys.executable, str(ROOT / 'tools' / 'contrast_grid.py')]),
    ('verify_plan.py', [sys.executable, str(ROOT / 'tools' / 'verify_plan.py')]),
    #   ★★★ 2026-11-11 — **린트가 게이트가 됐다.** 그 전까지 `pnpm lint` 는 경고 26 + 숨은 7 을
    #     내면서 **rc 0** 으로 끝났다 ⇒ 아무것도 막지 못하는데 `CLAUDE.md` 명령 목록에 서 있어서
    #     「있다」로 읽혔다. 그게 이 리포가 이름 붙인 「울리지 않는 자」의 모양이다.
    #     ⇒ 경고를 0 으로 만든 뒤(죽은 코드 354줄 삭제 · 억제 주석에 까닭 적기) **0 을 못으로
    #       박는다**. `--error-on-warnings` 가 없으면 내일 하나 늘어도 아무도 모른다.
    #   ⚠ 조판기는 여전히 꺼져 있다(`biome.jsonc`) — 이 자는 **린트만** 센다.
    #   ⚠ `npx` 를 쓰지 않는다 — 게이트가 네트워크를 타면 안 된다. 리포의 `node_modules` 안
    #     실행기를 바로 부른다(`pnpm lint` 와 같은 것을 본다).
    ('biome lint', [str(ROOT / 'node_modules' / '.bin' / 'biome.CMD'), 'check',
                    '--error-on-warnings', str(ROOT)]),
    #   ★ 2026-11-11 — **캐는데 읽는 자가 없는 열쇠.** `flow_intraday.paths` 가 소비자 0 인 것을
    #     **우연히** 알았고(분봉 가격을 붙이다가), 우연에 기대지 않으려고 자를 뒀다.
    #     ratchet 이라 오늘의 41건은 통과하고 **새로 생기는 것만** 막는다.
    ('check_dump_consumers.py', [sys.executable, str(ROOT / 'tools' / 'check_dump_consumers.py')]),
    #   ★★★ 2026-11-30 [5.4 S4] — **덤프 id 의 제외 목록이 아직 옳은가.**
    #     `orderbook.json` 을 id 에서 뺐다(장중 1분마다 재작성 ⇒ 기준선 비교가 원리상
    #     못 끝난다). 그 예외의 조건은 **「재는 목록에 그 화면이 없다」**이고, 제외
    #     목록은 정의상 아무도 다시 안 본다 ⇒ 자가 대신 본다. 망·DB·브라우저 안 탄다.
    ('prove_dumpid.py', [sys.executable,
                         str(ROOT / 'apps' / 'web' / 'measure' / 'prove_dumpid.py')]),
    #   ★ 서체 옆에 라이선스 원문이 있나 — 2026-11-23 에 **열 파일이 맨몸으로** 들어와
    #     있었다(영문·한자를 자급으로 돌리면서). OFL 은 고지가 파일과 함께 다니기를
    #     요구하는데, 지키는 자가 없으면 다음 사람이 또 맨몸으로 들인다.
    ('check_font_license.py', [sys.executable, str(ROOT / 'tools' / 'check_font_license.py')]),
    #   ★★★ 2026-11-23 — **홈의 가로 넘침·반 줄·열 정렬.** 앞 자들은 **창**만 봤고
    #     (`check_scroll.py`), 패널 **안쪽**은 아무도 안 봐서 가로 막대가 세 판 통과했다.
    #     이 둘은 **순서가 있다**: 먼저 재서 보고서를 쓰고, 그다음 시험이 그 보고서를 읽는다.
    #   ⚠ dev 서버(:3179)가 떠 있어야 돈다 — `ARGUS_HOME_BASE` 로 바꾼다. 안 떠 있으면
    #     **「통과」가 아니라 실패**다(`check_scroll.py` 와 같은 규율).
    #   ⚠ 이 자가 `pnpm test` 에 있던 때(`pretest`)는 **모든 레인의 시험**이 서버를 요구했고,
    #     아무 레인이 커밋만 해도 「보고서가 묵었다」로 빨개졌다 ⇒ 서버가 어차피 필요한
    #     **게이트**로 옮겼다(2026-11-23).
    ('check_home_scroll.py', [sys.executable,
                              str(ROOT / 'apps' / 'web-astryx' / 'tools' / 'check_home_scroll.py'),
                              '--json', str(ROOT / 'reports' / 'home_guard.json')]),
    ('home-no-hscroll.test.ts',
     [str(ROOT / 'apps' / 'web' / 'node_modules' / '.bin' / 'vitest.CMD'),
      'run', 'guards/home-no-hscroll.test.ts'],
     str(ROOT / 'apps' / 'web'), {'ARGUS_HOME_GUARD': '1'}),
]


#   ── 검사마다 제 파일 · 돌면서 읽힌다 [5.5 S4a] ───────────────────────────
#
#   ★★★ **왜 생겼나 (5.4 실측).** 앞 판의 `run()` 은 `capture_output=True` 로 **끝까지
#     모았다가** 한 번에 돌려줬고, 요약도 전부 끝난 뒤에 찍혔다. 그래서 브라우저 검사
#     셋이 10분을 넘기면:
#       · 앞단에서 돌리면 하네스의 10분 한도에 걸려 **아무 출력도 없이** 죽는다.
#       · 뒤로 돌려도 로그 파일이 **끝까지 비어 있다** ⇒ 「도는 중인가 멈췄나」를
#         가릴 수 없다.
#     5.4 는 그래서 관문을 **조각으로 나눠** 돌렸고(0:9 · 9:12 · 12:18 · 18:20), 그것은
#     「관문을 한 번 돌렸다」가 아니다 — 조각 사이에 상태가 바뀌면 아무도 모른다.
#   ⇒ ① 검사마다 **제 파일**에 쓴다(`diag/gate/<이름>.log`) ② 자식의 stdout·stderr 를
#     그 파일로 **바로** 보낸다(모으지 않는다) ③ 끝나면 **요약 한 줄**을 그 파일 꼬리와
#     `diag/gate/_summary.log` 에 적는다. 그러면 `tail -f` 로 **돌면서** 읽히고,
#     한도에 걸려 죽어도 **어디까지 갔는지**가 파일에 남는다.
#   ⚠ 파이썬 자식은 `-u`(버퍼 없음)로 부른다 — 안 그러면 파일이 끝에 한꺼번에 찬다.
#     파이썬이 아닌 자식(node·biome)은 우리가 버퍼를 못 고치지만, **파일이 미리
#     만들어지고 요약 줄이 붙는다**는 성질은 그대로다.
#   ⚠ 돌아온 글자는 **여전히 메모리로도** 준다 — `_verify_plan` 이 그것을 읽는다.
GATE_LOG = ROOT / 'diag' / 'gate'


def _slug(name: str) -> str:
    return re.sub(r'[^0-9A-Za-z._-]+', '_', name).strip('_') or 'check'


def run(cmd: list[str], cwd: str | None = None, env: dict[str, str] | None = None,
        name: str = 'check') -> tuple[int, str]:
    e = {**os.environ, **env} if env else None
    #   ★ 파이썬이면 `-u` 를 끼운다(이미 있으면 그대로).
    cmd = list(cmd)
    if cmd and cmd[0] == sys.executable and '-u' not in cmd:
        cmd.insert(1, '-u')
    GATE_LOG.mkdir(parents=True, exist_ok=True)
    log = GATE_LOG / (_slug(name) + '.log')
    t0 = time.time()
    with io.open(log, 'w', encoding='utf-8', newline=NL_CH) as fh:
        fh.write('$ ' + ' '.join(cmd) + NL_CH)
        fh.write('# cwd=' + (cwd or str(ROOT)) + NL_CH)
        fh.flush()
        #   ⚠ stderr 를 stdout 으로 합친다 — 두 흐름을 한 파일에 쓰면 순서가 섞인다.
        r = subprocess.run(cmd, cwd=cwd or str(ROOT), stdout=fh,
                           stderr=subprocess.STDOUT, env=e)
    secs = time.time() - t0
    #   ★★★ **요약 한 줄** — 기계가 읽는 꼴이다. 파일 꼬리와 모음 파일 둘에 적는다.
    line = 'GATE_CHECK %s rc=%d secs=%.1f log=%s' % (name, r.returncode, secs, log.name)
    with io.open(log, 'a', encoding='utf-8', newline=NL_CH) as fh:
        fh.write(NL_CH + line + NL_CH)
    with io.open(GATE_LOG / '_summary.log', 'a', encoding='utf-8', newline=NL_CH) as fh:
        fh.write(line + NL_CH)
    out = log.read_text(encoding='utf-8', errors='replace')
    #   사람이 **돌면서** 보도록 한 줄 찍는다(앞 판은 끝까지 아무 말이 없었다).
    print('  %-34s rc=%-3d %5.1fs  %s' % (name, r.returncode, secs, log.name),
          flush=True)
    return r.returncode, out


#   ── 느린 브라우저 검사 셋은 **조각으로 나란히** 돈다 [S2c] ───────────────
#
#   ★★★ **왜.** 관문의 거의 전부가 이 셋이다 — 실측 2026-11-30(화면 53):
#     `check_scroll` **643.9초**(창 넷) · `check_hscroll` **143.7초**(창 하나) ·
#     `check_wrap`(창 셋). 밤에 탭을 여섯 고치고 **탭마다 관문을 한 바퀴** 돌면 그 셋만
#     두 시간을 먹는다. 화면은 서로 **독립**이라 **한 서버에** 프로세스 넷을 붙이면
#     그 시간이 넷으로 나뉜다(서버는 그대로 하나다 — 포트를 늘리지 않는다).
#   ⚠ 조각의 **가장 나쁜 rc** 가 그 검사의 rc 다. 한 조각만 빨개져도 관문은 멈춘다.
#   ⚠ 조각마다 **제 로그 파일**(`<이름>-s2of4.log`)이고 요약 줄도 조각마다 붙는다 —
#     「어디까지 갔나」를 돌면서 읽는 성질(5.5 S4a)을 조각에서도 지킨다.
#   ⚠ `RAVEN_GATE_SHARDS=1` 로 **끌 수 있다**. 쪼갠 결과가 의심되면 1 로 돌려
#     쪼개지 않은 한 바퀴와 견준다(`tools/prove_shard.py` 가 그 대사를 한다).
#   ⛔⛔ **`check_wrap.py` 는 여기 없다 — 쪼개면 «다른 것»을 보고한다**(실측 2026-11-30).
#     넷으로 쪼개니 조각 1 이 `cal/moef` 에서 **새 빨강 여섯**을 냈다
#     (`#0`·`#1` × 1280·1440·1920 · 「표 여유 0px < 8 · 표 578 / 상자 578」)인데,
#     **같은 서버·같은 커밋에서 통짜로 돌리면 rc 0 이고 새 빨강 0** 이다(화면 77/77).
#     갈린 자리는 「늘어나는 표」 판정이다: 통짜가 **115** 를 건너뛰고 조각 합이 **110** —
#     다섯 표가 조각에서 「안 늘어난다」로 분류돼 여유 규칙에 들어갔다.
#   ★★★ 까닭의 가장 그럴듯한 쪽: **여유 둘째 패스의 기다림이 `700ms`** 다(첫 패스는
#     2,200ms). 한 dev 서버에 브라우저 넷을 붙이면 그 700ms 안에 하이드레이트가 안
#     끝나 표가 **중간 폭**으로 찍히고, 세 폭의 폭이 우연히 같아져 「안 늘어나는 표」가
#     된다. 기다림을 늘려 맞출 수도 있지만 그것은 **수를 맞추려고 자를 흔드는** 일이다.
#   ⇒ **빠른 관문보다 정직한 관문이다.** 이 자는 통짜로 돈다(201.9s). 셋 중 둘만 쪼개도
#     989.5s → **439s** 이고, 쪼갠 자가 **다른 것을 보고하는** 위험이 0 이다.
#   ⚠ `--shard` 꼭지는 **남겨 둔다** — 손으로 쪼개 볼 수는 있어야 위 수를 다시 잴 수 있다.
#     되살리려면 ① 둘째 패스의 기다림을 첫 패스와 같게 맞추고 ② `prove_shard.py --live`
#     의 과녁을 `check_hscroll` 에서 **`check_wrap`** 으로 바꿔 「새 빨강 수가 같다」를
#     증명한 뒤 ③ 이 집합에 이름을 더한다. 증명 없이 더하면 2026-11-30 로 돌아간다.
SHARDED = {'check_scroll.py', 'check_hscroll.py'}
SHARDS = max(1, int(os.environ.get('RAVEN_GATE_SHARDS', '4')))


def run_shards(cmd: list[str], cwd: str | None, env: dict[str, str] | None,
               name: str, n: int) -> tuple[int, str]:
    """같은 검사를 `n` 조각으로 **동시에** 돌리고 가장 나쁜 rc 를 돌려준다."""
    e = {**os.environ, **env} if env else None
    GATE_LOG.mkdir(parents=True, exist_ok=True)
    base = list(cmd)
    if base and base[0] == sys.executable and '-u' not in base:
        base.insert(1, '-u')
    procs = []
    t0 = time.time()
    for k in range(1, n + 1):
        log = GATE_LOG / (_slug(name) + f'-s{k}of{n}.log')
        fh = io.open(log, 'w', encoding='utf-8', newline=NL_CH)
        argv = base + ['--shard', f'{k}/{n}']
        fh.write('$ ' + ' '.join(argv) + NL_CH)
        fh.write('# cwd=' + (cwd or str(ROOT)) + NL_CH)
        fh.flush()
        procs.append((k, log, fh, subprocess.Popen(
            argv, cwd=cwd or str(ROOT), stdout=fh,
            stderr=subprocess.STDOUT, env=e)))
    worst = 0
    outs: list[str] = []
    for k, log, fh, pr in procs:
        rc = pr.wait()
        fh.close()
        worst = max(worst, rc)
        line = 'GATE_CHECK %s[%d/%d] rc=%d log=%s' % (name, k, n, rc, log.name)
        with io.open(log, 'a', encoding='utf-8', newline=NL_CH) as a:
            a.write(NL_CH + line + NL_CH)
        with io.open(GATE_LOG / '_summary.log', 'a', encoding='utf-8', newline=NL_CH) as a:
            a.write(line + NL_CH)
        outs.append(log.read_text(encoding='utf-8', errors='replace'))
        print('  %-28s[%d/%d] rc=%-3d %s' % (name, k, n, rc, log.name), flush=True)
    secs = time.time() - t0
    line = 'GATE_CHECK %s rc=%d secs=%.1f (조각 %d)' % (name, worst, secs, n)
    with io.open(GATE_LOG / '_summary.log', 'a', encoding='utf-8', newline=NL_CH) as a:
        a.write(line + NL_CH)
    print('  %-34s rc=%-3d %5.1fs  (조각 %d 나란히)' % (name, worst, secs, n), flush=True)
    return worst, NL_CH.join(outs)


def load_allow() -> tuple[dict[str, set[str]], dict[str, bool], list[dict]]:
    d = json.loads(ALLOW.read_text(encoding='utf-8'))
    per: dict[str, set[str]] = {}
    for e in d['allow']:
        per.setdefault(e['check'], set()).add(e['id'])
    ms = {k: v for k, v in d.get('milestones', {}).items() if not k.startswith('_')}
    return per, ms, d['allow']


def _verify_plan(out: str, allowed: set[str]) -> tuple[bool, list[str]]:
    """`verify_plan.py` 의 **기계가 읽는 줄만** 읽는다.

    ★★★ [OWNER 2026-11-05 ③] 「필수다 — 지금 그물은 요약 줄이 **없을 때**만 죽고,
      **바뀌었는데 여전히 파싱되면** 안 죽는다.」 그게 게이트의 최악(조용한 통과)이다.
      ⇒ 사람이 읽는 요약은 **보지 않는다.** `VERIFY_PLAN_JSON {…}` 한 줄이 계약이고,
        그 줄이 없거나 꼴이 다르면 **게이트가 죽는다**(통과시키지 않는다).
    ⚠ 이 꼴을 바꾸려면 `tools/verify_plan.py` 를 **같은 커밋에서** 고친다.
      `tools/prove_gate.py` 가 둘을 묶어 둔다: 사람 줄을 바꿔도 통과해야 하고,
      이 줄을 바꾸면 반드시 죽어야 한다.
    """
    hit = re.search(r'^VERIFY_PLAN_JSON (\{.*\})\s*$', out, re.M)
    if not hit:
        return False, ['⛔ verify_plan.py 의 `VERIFY_PLAN_JSON {…}` 줄을 못 찾았다 — '
                       '그 자가 기계용 줄을 안 찍으면 게이트는 통과시키지 않는다']
    try:
        d = json.loads(hit.group(1))
    except json.JSONDecodeError as e:
        return False, [f'⛔ VERIFY_PLAN_JSON 을 못 읽었다: {e}']
    for key in ('total', 'passed', 'failed'):
        if key not in d:
            return False, [f'⛔ VERIFY_PLAN_JSON 에 `{key}` 가 없다 — 꼴이 바뀌었다']
    if not isinstance(d['failed'], list):
        return False, ['⛔ VERIFY_PLAN_JSON.failed 가 목록이 아니다']
    #   수가 서로 맞나 — 틀리면 그 자가 제 수를 잘못 센 것이고, 믿을 수 없다.
    if d['passed'] + len(d['failed']) != d['total']:
        return False, [f'⛔ VERIFY_PLAN_JSON 의 수가 안 맞는다: '
                       f'passed {d["passed"]} + failed {len(d["failed"])} ≠ total {d["total"]}']
    bad = [str(i) for i in d['failed'] if str(i) not in allowed]
    return (not bad), bad


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--list', action='store_true')
    a = ap.parse_args(argv)

    per, milestones, entries = load_allow()

    if a.list:
        print('돌리는 자:')
        #   ⚠ `CHECKS` 는 두 칸짜리와 **네 칸짜리**가 섞여 있다(2026-11-23 에 자리·환경
        #     변수가 붙었다). `name, _` 로 풀면 `--list` 만 `ValueError` 로 죽는다 —
        #     게이트 본체는 안 죽으므로 **아무도 안 밟는 길**에서 엿새 동안 터져 있었다.
        for name, *_ in CHECKS:
            print(f'  · {name}')
        print('\n허용된 빨강:')
        for e in entries:
            print(f'  · {e["check"]} {e["id"]} ({e["what"]}) — expires: {e["expires"]}')
            print(f'      {e["reason"]}')
        print('\n이정표:', ', '.join(f'{k}={v}' for k, v in milestones.items()) or '없음')
        return 0

    #   ── 만료 먼저 본다 ──────────────────────────────────────────────────
    #   이정표가 끝났는데 항목이 남아 있으면 **그 자체로 실패**다 — 지우는 것이
    #   그 이정표의 마지막 일이고, 안 지우면 허용목록이 영구화된다.
    expired = [e for e in entries if milestones.get(e['expires']) is True]
    if expired:
        print(f'⛔ 끝난 이정표에 매인 허용 항목이 {len(expired)}개 남았다:')
        for e in expired:
            print(f'   · {e["check"]} {e["id"]} — expires: {e["expires"]} (이미 끝났다)')
        print('   `tools/gate_allowlist.json` 에서 지워라. 그게 그 이정표의 마지막 일이다.')
        return 2

    #   ★ 모음 파일을 비운다 — 앞 판의 줄이 남으면 「이번 판에 무엇이 돌았나」를
    #     못 읽는다(그 파일의 유일한 쓸모가 그것이다).
    GATE_LOG.mkdir(parents=True, exist_ok=True)
    io.open(GATE_LOG / '_summary.log', 'w', encoding='utf-8', newline=NL_CH).write('')
    print('검사 %d개 — 하나씩 `diag/gate/<이름>.log` 에 흘려 적는다 '
          '(`_summary.log` 가 모음)' % len(CHECKS), flush=True)

    rows: list[tuple[str, str, list[str]]] = []
    hard_fail = False
    for item in CHECKS:
        name, cmd = item[0], item[1]
        cwd = item[2] if len(item) > 2 else None
        env = item[3] if len(item) > 3 else None
        if name in SHARDED and SHARDS > 1:
            rc, out = run_shards(cmd, cwd, env, name, SHARDS)
        else:
            rc, out = run(cmd, cwd, env, name=name)
        allowed = per.get(name, set())
        if name == 'verify_plan.py':
            ok, bad = _verify_plan(out, allowed)
            if ok:
                n = len(allowed)
                rows.append((name, f'초록(허용 {n}건 제외)', []))
            else:
                rows.append((name, '빨강', bad))
                hard_fail = True
        elif rc == 0:
            rows.append((name, '초록', []))
        else:
            tail = [ln for ln in out.splitlines() if ln.strip()][-6:]
            rows.append((name, f'빨강(rc {rc})', tail))
            hard_fail = True

    print('=' * 70)
    for name, verdict, detail in rows:
        print(f'  {verdict:22s} {name}')
        for ln in detail:
            print(f'      {ln[:110]}')
    print('=' * 70)

    if hard_fail:
        print('\n⛔ 게이트 빨강 — 허용목록에 없는 실패가 있다.')
        return 1
    print(f'\n✓ 게이트 초록 — 허용된 빨강 {sum(len(v) for v in per.values())}건만 제외했다')
    for e in entries:
        print(f'   · {e["check"]} {e["id"]} ({e["what"]}) — expires: {e["expires"]}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
