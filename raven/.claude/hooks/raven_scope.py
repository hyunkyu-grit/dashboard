# -*- coding: utf-8 -*-
"""PreToolUse — **경계 밖을 쓰려 하면 막는다**(rc 2).

경계 (2026-12-08 오너가 다시 그었다)
────────────────────────────────────────────────────────────────────────────────
· **쓸 수 있다**: 재건 `apps/web-astryx/` · 감사 연장 `raven/`·`.claude/`·`CLAUDE.md`·
  `tools/raven_check.py`·`tools/check_scroll.py`·`tools/check_wrap.py`
· **조건부로 쓸 수 있다**: **`apps/web/lib/`** — 재건이 `@/*` 로 읽는 **공유 자료 층**이다.
  ⚠ 조건: 「**승인된 항목의 증거가 그 자리를 가리킬 때만**, 그 항목에 필요한 만큼만」
  [OWNER 2026-12-08]. 그 조건은 **사람의 판단**이라 훅이 못 센다 — 훅은 **경로**만 열고,
  「그 항목에 필요한 만큼인가」는 `raven-evaluator` 가 **diff 를 읽어** 본다.
· ⛔ **읽기 전용**: `apps/web/` 의 **`lib/` 밖 전부**(옛 ARGUS UI) · `02_apps/sauron-v2`
  (Rateslab) · `landing/` · Funnel/Vercel 현관 · 리포 밖.

왜 훅인가 — 그 줄은 **예외가 없다**. 글로만 두면 세션마다 다시 읽어야 하고, 한 번 안 읽으면
조용히 깨진다(이 리포가 「울리지 않는 자」로 이름 붙인 모양).
★ 막힌 것은 **우회하지 않는다** [OWNER 2026-12-01 10:28] — 보고하고 다음 항목으로 간다.
★★★ **과녁은 «실수»다** [OWNER 2026-12-08]. 적대자가 아니다 — 가드 자신을 지키는 장치
  (sha256 봉인·자기 수정 금지)는 걷었다. `settings.json` 과 이 파일의 변경은 `git diff` 에
  그대로 보이고 `raven-evaluator` 가 그 diff 를 읽는다.

★★★ **스크립트로 새는 길을 막았다 (2026-12-08)**
  실제로 샜다: `apps/web/lib/sources.json` 을 `python <스크립트>.py` 로 고쳤고, 그 경로는
  **명령 글자가 아니라 스크립트 «안»에** 있었다 ⇒ 글자를 맞추는 셸 가지가 못 봤다.
  ⇒ 이제 명령에 `.py` 가 있으면 **그 파일을 읽어** 같은 경계 시험을 돌린다.
  ⚠ 한계: 경로를 변수로 조립하면 못 본다. 실수를 집는 속도 방지턱이고 적대자용이 아니다.
"""
from __future__ import annotations

import json
import os
import pathlib
import re
import sys

ROOT = pathlib.Path(os.environ.get('CLAUDE_PROJECT_DIR') or pathlib.Path(__file__).resolve().parents[2])

#   접두사로 재는 자리(디렉터리) 와 꼭 그 파일이어야 하는 자리.
#   ★ `apps/web/lib/` 가 **조건부로** 열렸다 [OWNER 2026-12-08] — 머리말의 조건을 읽어라.
ALLOW_DIRS = ('apps/web-astryx/', 'raven/', '.claude/', 'apps/web/lib/')
#   ★ [OWNER 2026-12-08] 좁힌 바퀴가 `scroll`·`wrap` 을 건너뛰지 않게 하려고 그 둘에 화면
#     거르개를 달아야 했다 ⇒ 오너 지시로 그 둘만 넣는다(`tools/` 전체를 열지 않는다).
#   ★ [OWNER 2026-12-09] **딱 한 파일**을 열었다 — `apps/web/vitest.config.ts` 의 기본
#     `testTimeout` 을 15초로 올리기 위해서다. 가드 시험들은 소스를 읽어 정규식으로 맞추는
#     **동기 작업**이라 혼자 돌면 한 건에 1초 안팎인데, 전수 2,007개와 같이 돌면 5000ms 를
#     스친다 — 어제 저녁부터 **아홉 번** 빨개졌고 파일이 옮겨 다녔다(`curve-section` 일곱 번,
#     고친 뒤 `curve-koyfin` 으로 이동). ⇒ 파일마다 깁지 않고 **규칙 하나**로 간다.
#     ⚠ **단언은 하나도 안 바꾼다** — 시간 예산만 늘린다. 검사를 약하게 하는 것이 아니다.
#     ⚠ 앞 판에 있던 `apps/web/guards/curve-section.test.ts` 는 **걷었다**(그 깁기를 되돌렸다).
#   ★ [OWNER 2026-12-15] 글 규약 패스가 만드는 **세 파일만** 열었다. `tools/` 나
#     `docs/` 를 통째로 열지 않는다 — 다른 파일이 막히면 그 **파일 하나만** 더
#     열고 목록에 적는다(오너 지시). 셋 다 글과 검사기이지 제품 코드가 아니다.
ALLOW_FILES = ('CLAUDE.md', 'tools/raven_check.py',
               'tools/check_scroll.py', 'tools/check_wrap.py',
               'apps/web/vitest.config.ts',
               'docs/STYLE.md', 'tools/ko_check.py', '.githooks/commit-msg')

#   ★ [OWNER 2026-12-09] **돌려도 되는 자** — 쓰기로 연 것이 아니라 **부르기로** 연 것이다.
#     `ALLOW_FILES` 와 다른 목록인 까닭: 저쪽은 「고쳐도 된다」이고 이쪽은 「돌려도 된다」다.
#     섞으면 돌리고 싶을 뿐인 자에게 쓰기 권한이 같이 간다.
#   · `tools/clean_caches.py` — **설계상** 읽기 전용 자리를 훑는다(`:169` 가 `apps/web` 을
#     훑는 뿌리 넷에 넣는다). 거기서 지우는 것은 `.next`·`.turbo` **이름뿐**이고, 덤프는
#     그 파일의 `PROTECTED` 가 따로 막는다. ⇒ 아래 「글만 보는」 완화로는 안 풀린다
#     (주석이 아니라 **진짜 코드**가 그 경로를 든다) — 이름으로 연다.
#   · `raven/tests/test_raven_scope.py` — **이 가드의 시험**이다. 경로 판독기를 시험하려면
#     그 경로들이 **글자 그대로** 들어 있어야 하고(조립하면 시험이 진짜 글자를 안 본다),
#     쓰는 자리는 pytest 의 `tmp_path` 뿐이다. 넣지 않으면 **가드가 제 시험을 막는다**
#     (실측 2026-12-09). ⚠ 그래서 이 한 파일 안의 유출은 이 자가 못 본다 — 대신
#     `git diff` 에 그대로 서고 `raven-evaluator` 가 읽는다.
#   · `.claude/hooks/raven_scope.py` — **이 파일 자신**. 경계를 정의하려면 `apps/web/`
#     (`OLD_APP`)과 「쓴다」 낱말들(`PY_WRITE`)이 **글자 그대로** 들어 있어야 한다 ⇒ 제
#     탐지기에 제가 걸려 `git add` 조차 막혔다(실측 2026-12-09). 자기 봉인은 오너가 이미
#     걷었고(머리말 ★★★) 이 파일의 변경은 `git diff` 에 서서 `raven-evaluator` 가 읽는다.
#   ⚠⚠ **이 목록의 한계를 적어 둔다** [보안 검토 2026-12-09]. 넷 가운데 셋은 **일꾼이
#     고칠 수 있는 자리**에 있다(`raven/`·`.claude/`·`ALLOW_FILES` 의 `raven_check.py`)
#     ⇒ 거기에 유출을 적고 부르면 이 자가 **안 본다**. 그것은 **적대자 모형**이고, 이
#     리포는 그 모형을 **쓰지 않기로 오너가 정했다** — 머리말 ★★★ 「과녁은 «실수»다 …
#     가드 자신을 지키는 장치(sha256 봉인·자기 수정 금지)는 **걷었다**」[OWNER 2026-12-08].
#     막는 자는 가드가 아니라 **`git diff` 와 `raven-evaluator`** 다.
#     ⇒ sha256 핀을 다시 들이려면 **오너 결정**이다(이 파일 자신은 핀을 못 건다 — 핀을
#       적는 순간 해시가 또 바뀐다. 그 순환이 봉인을 걷은 까닭 가운데 하나다).
ALLOW_SCRIPTS = ('tools/clean_caches.py', 'tools/raven_check.py',
                 'raven/tests/test_raven_scope.py',
                 '.claude/hooks/raven_scope.py')

#   ⛔ 옛 앱의 **UI** — `apps/web/` 아래이면서 `apps/web/lib/` 가 **아닌** 모든 것.
OLD_APP = 'apps/web/'
OLD_APP_OPEN = 'apps/web/lib/'
#   그 밖의 읽기 전용 뿌리(꼬리 빗금을 뗀다 — `cp x landing` 꼴이 있다).
OTHER_READONLY = ('landing', 'sauron-v2', '02_apps/kbond', '02_apps/imx-brief')

WRITE_WORDS = (
    '>', '>>', 'tee ', 'sed -i', 'cp ', 'mv ', 'rm ', 'truncate ', 'dd ', 'install ',
    'set-content', 'add-content', 'out-file', 'remove-item', 'clear-content', 'new-item',
    'copy-item', 'move-item', 'rename-item', 'set-itemproperty',
    'python -c', 'python3 -c', 'node -e', 'perl -e', 'ruby -e', 'sh -c', 'bash -c',
)
#   스크립트 **안**을 볼 때 쓰는 「쓴다」의 표시 — 파이썬 글자에서 `>` 는 비교라 못 쓴다.
PY_WRITE = ('write_text', 'write_bytes', '.write(', "'w'", '"w"', "'a'", '"a"',
            'unlink', 'os.remove', 'shutil.', 'rename(', 'replace(', 'mkdir',
            'to_csv', 'to_json', 'to_parquet')
PY_IN_CMD = re.compile(r'[^\s"\']+\.py')


def norm(s: str) -> str:
    """대소문자·구분자에 안 걸리게 편다 — 이 기계의 파일 체계는 대소문자를 안 가린다."""
    return s.replace(chr(92), '/').casefold()


def allowed_file(p: str) -> bool:
    """그 자리가 **오너가 연 파일**인가.

    ★★★ **경로 가지와 셸 가지가 같은 목록을 본다** [OWNER 2026-12-09]. 앞 판은 `ALLOW_FILES`
      를 Edit/Write 가지에서만 봤다 ⇒ 오너가 열어 준 파일을 **고칠 수는 있는데 `git` 으로
      집지는 못했다**(`git stage <그 파일>` 이 막혔다). 한 목록을 두 가지가 보게 한다.
    """
    return norm(p) in tuple(norm(x) for x in ALLOW_FILES)


#   ⚠ **낱말로 맞춘다** [OWNER 2026-12-09]. 앞 판은 글자로 맞췄고 `'dd '` 가 `git add ` **안에**
#     들어 있어서, 읽기 전용 경로를 든 `git add` 가 통째로 막혔다(실측 2026-12-09 — `git stage`
#     로 돌아가야 했다). 글자로 시작하는 낱말에만 **앞 경계**를 건다 — `>`·`>>` 같은 기호는
#     경계가 뜻이 없으므로 그대로 둔다.
WRITE_RE = re.compile('|'.join(
    (r'(?<![a-z0-9_.-])' + re.escape(w)) if w[:1].isalpha() else re.escape(w)
    for w in WRITE_WORDS))


def shell_blocked(cmd: str) -> str | None:
    """셸 글자가 **읽기 전용 자리에 쓰려는 모양**인가. 아니면 `None`."""
    hit = readonly_hit(cmd)
    return hit if hit and WRITE_RE.search(norm(cmd)) else None


#   `apps/web` 를 **낱말로** 집는다 — 꼬리 빗금이 없는 꼴(`cp x apps/web` · `cd apps/web`)도
#   같은 자리다. 바로 뒤에 오는 경로 토막까지 같이 본다.
#   ⚠ 끝맺는 글자(빈칸·따옴표·`|;&)`)는 **글자 모둠을 손으로 짓는다** — 이 리포에서
#     역슬래시가 든 글은 셸을 지나며 망가진다(`CLAUDE.md` 함정 절).
_STOP = ' ' + chr(34) + chr(39) + '|;&)' + chr(9)
OLD_APP_TOK = re.compile('apps/web(?![a-z0-9_-])([^' + re.escape(_STOP) + ']*)')


def readonly_hit(text: str) -> str | None:
    """글자 안에서 **읽기 전용 자리**를 찾는다. `apps/web/lib` 만 열려 있다.

    ⚠ **두 번 샜다 (2026-12-08 · 보안 검토가 잡았다)**:
      ⒜ `apps/web/` 로만 찾아서 **꼬리 빗금 없는** `cp x apps/web` 과 `cd apps/web &&` 가 지났다
         (`lib` 를 열면서 내가 **되돌린** 자리다 — 그 전 판은 막고 있었다).
      ⒝ `apps/web/lib/../app/page.tsx` 가 「lib 로 시작하니 열렸다」로 읽혔다.
      ⇒ 낱말로 집고, 뒤 토막이 **`/lib/` 로 들어가면서 `..` 가 없을 때만** 열린 것으로 본다.
    """
    t = norm(text)
    for m in OLD_APP_TOK.finditer(t):
        tail = m.group(1)
        opened = tail.startswith('/lib/') or tail in ('/lib', '/lib/')
        if opened and '..' not in tail:
            continue
        #   오너가 **이름으로 연 파일**은 여기서도 지나간다(`allowed_file` 머리말).
        if allowed_file('apps/web' + tail):
            continue
        why = '옛 ARGUS UI' if not opened else '`lib` 를 지나 밖으로(`..`)'
        return f'apps/web{tail[:40]} ({why})'
    for r in OTHER_READONLY:
        if norm(r) in t:
            return r
    return None


def rel(p: str) -> str | None:
    try:
        q = pathlib.Path(p)
        if not q.is_absolute():
            q = ROOT / q
        return q.resolve().relative_to(ROOT.resolve()).as_posix()
    except Exception:
        return None


#   ★ 「막는 목록」으로 읽히는 상수 이름 — 그 안의 경로는 **지키려고** 적은 것이지
#     쓰려고 적은 것이 아니다. (이름으로 가르는 것이 맞는 까닭: 이 가드의 과녁은
#     **실수**이지 적대자가 아니다 — 머리말 참조.)
#   ⚠ 이름을 **잡아서** 낱말이 들어 있나 묻는다. 앞 판은 `[A-Z][A-Z0-9_]*(PROTECT|…)`
#     였는데 그 꼴은 낱말 **앞에 글자가 하나 있어야** 맞아서 `PROTECTED = …` 자신이
#     안 맞았다(실측 2026-12-09 — 시험이 잡았다).
_GUARD_WORDS = ('PROTECT', 'SKIP', 'NEVER', 'DENY', 'EXCLUDE', 'IGNORE', 'LIVE',
                'READONLY', 'FORBID')
_ASSIGN = re.compile(r'^\s*([A-Z][A-Z0-9_]*)\s*(?::[^=]+)?=')


def GUARD_NAMES(line: str):  # noqa: N802 — 앞 판의 정규식 자리를 그대로 받는다
    """이 줄이 **「막는 목록」 상수**의 선언인가."""
    m = _ASSIGN.match(line)
    return m if m and any(w in m.group(1) for w in _GUARD_WORDS) else None


def code_only(body: str) -> str:
    """주석과 문서문자열을 걷어낸 **코드만**.

    까닭: 글에만 적힌 경로는 **쓰기 과녁이 될 수 없다**. 쓰려면 그 경로가 살아 있는
    코드에 있어야 한다 ⇒ 글을 빼는 것은 가드를 **약하게 하지 않는다**.
    실측 2026-12-09: `tools/clean_caches.py` 가 「지키는 경로」를 주석과 `PROTECTED` 에
    적었다는 이유만으로 막혔다(그 자는 거기에 **안 쓴다 — 못 쓰게 막는다**).
    ⚠ 보통 문자열은 **안 뺀다** — 진짜 쓰기 과녁이 거기 산다(`Path('…')`).
    """
    import io  # noqa: PLC0415 — 훅은 가볍게 뜬다. 이 길로 올 때만 들인다.
    import tokenize  # noqa: PLC0415
    try:
        toks = list(tokenize.generate_tokens(io.StringIO(body).readline))
    except Exception:  # noqa: BLE001 — 못 쪼개면 **원문 그대로** 본다(엄한 쪽).
        return body
    out: list[str] = []
    prev_significant = tokenize.NEWLINE
    for t in toks:
        if t.type == tokenize.COMMENT:
            continue
        #   줄의 **머리**에 홀로 선 문자열 = 문서문자열. 값으로 쓰이는 문자열은 앞에
        #   `=`·`(`·`,` 같은 토큰이 서므로 여기 안 걸린다.
        if t.type == tokenize.STRING and prev_significant in (
                tokenize.NEWLINE, tokenize.NL, tokenize.INDENT, tokenize.DEDENT,
                tokenize.ENCODING):
            continue
        if t.type not in (tokenize.NL, tokenize.COMMENT):
            prev_significant = t.type
        out.append(t.string)
    return '\n'.join(out)


def script_leak(cmd: str) -> str | None:
    """명령이 부르는 **`.py` 파일 안**에 읽기 전용 자리 + 「쓴다」가 같이 있나.

    실측 2026-12-08: 이 구멍으로 `apps/web/lib/sources.json` 이 고쳐졌다(그때는 `lib` 도
    닫혀 있었다). 명령 글자만 보는 자는 `python foo.py` 를 **투명하게** 지나간다.

    ★★★ **거짓 양성 셋을 걷었다** [OWNER 2026-12-09] — 셋 다 「글자가 있다」를
      「거기 쓴다」로 읽은 것이다:
      ⒜ 오너가 **쓰기로 연** 파일(`ALLOW_FILES`)을 `git add` 하는 것조차 막혔다 —
         그 파일 **안**에 `apps/web` 이 있다는 이유로. 열어 준 파일은 부를 수도 있다.
      ⒝ 오너가 **돌리기로 연** 자(`ALLOW_SCRIPTS`).
      ⒞ **주석·문서문자열에만** 있는 경로(`code_only`).
    """
    for tok in PY_IN_CMD.findall(cmd):
        for f in _candidates(tok):
            try:
                body = f.read_text(encoding='utf-8', errors='replace')
            except Exception:  # noqa: BLE001
                continue
            r = rel(str(f))
            #   ⚠ **`ALLOW_FILES` 를 여기서 보지 않는다** [보안 검토 2026-12-09]. 저 목록은
            #     「고쳐도 된다」이고, 그것을 「훑지 않고 돌려도 된다」로 쓰면 **쓰기 권한이
            #     곧 실행 권한**이 된다 — 열어 준 파일에 유출을 적고 그대로 부르면 지나간다.
            #     돌려도 되는 자는 **이름을 하나씩 적은** `ALLOW_SCRIPTS` 뿐이다.
            if r is not None and norm(r) in tuple(norm(x) for x in ALLOW_SCRIPTS):
                break
            #   ⚠ 「막는 목록」 줄은 **원문에서** 뺀다 — `code_only` 를 지난 뒤에는 토막마다
            #     줄이 갈려(`PROTECTED` ⏎ `=` ⏎ `(` ⏎ `'…'`) 이 정규식이 **한 줄도 못 맞춘다**.
            #     앞 판은 그 자리에서 걸렀고, 그래서 이 완화는 **한 번도 안 걸렸다**
            #     (시험이 초록이던 까닭은 위 토막-걸침 버그가 결과를 가렸기 때문이다).
            no_guard = '\n'.join(ln for ln in body.splitlines()
                                 if not GUARD_NAMES(ln))
            code = code_only(no_guard)
            #   ★★★ **경로는 `code` 에서, 「쓴다」는 `body` 에서 찾는다.**
            #     까닭(실측 2026-12-09 · 보안 검토가 잡았다): `code_only` 는 토막을 줄바꿈으로
            #     이어 붙이므로 **토막을 걸치는 표시가 깨진다** — `shutil.rmtree(…)` 가
            #     `shutil` ⏎ `.` ⏎ `rmtree` 가 되어 `'shutil.'` 이 **사라진다**. 열여섯 중
            #     다섯(`.write(`·`os.remove`·`shutil.`·`rename(`·`replace(`)이 그 꼴이고,
            #     그래서 `shutil.rmtree('apps/web/components')` 가 **안 막혔다**.
            #     ⇒ 완화는 **경로 쪽에만** 건다(글에 적힌 경로는 과녁이 아니다). 「쓴다」는
            #       원문 그대로 본다 — 이쪽을 느슨하게 할 까닭이 처음부터 없었다.
            hit = readonly_hit(code)
            if hit and any(w in body for w in PY_WRITE):
                return f'{tok} 안에서 {hit}'
            break
    return None


def _candidates(tok: str) -> list[pathlib.Path]:
    """그 토막이 가리킬 수 있는 자리들.

    ⚠ **Git-Bash 경로를 놓쳤다** (실측 2026-12-08): `/c/Users/…` 는 윈도 쪽에서 `is_absolute()`
      가 거짓이라 `ROOT / tok` 으로 붙었고, 없는 자리라 조용히 넘어갔다 ⇒ 가드가 눈이 멀었다.
      그 꼴을 `C:/Users/…` 로도 본다.
    """
    out: list[pathlib.Path] = []
    p0 = pathlib.Path(tok)
    if p0.is_absolute():
        out.append(p0)
    m = re.match(r'^/([A-Za-z])/(.*)$', tok.replace(chr(92), '/'))
    if m:
        out.append(pathlib.Path(f'{m.group(1).upper()}:/{m.group(2)}'))
    out.append(ROOT / tok)
    return out


def main() -> int:
    #   ★★★ **못 읽으면 막는다** — 「판정 불가」를 「통과」로 내리지 않는다.
    try:
        ev = json.loads(sys.stdin.buffer.read().decode('utf-8'))
    except Exception as exc:  # noqa: BLE001
        print(f'RAVEN 범위 훅: 입력을 못 읽어 **판정할 수 없다** — {exc}', file=sys.stderr)
        return 2
    tool = ev.get('tool_name')
    if tool in ('Bash', 'PowerShell'):
        cmd = (ev.get('tool_input') or {}).get('command') or ''
        hit = shell_blocked(cmd)
        if hit:
            print(
                'RAVEN 경계: 읽기 전용 자리에 **셸로 쓰려는 모양**이라 막는다 — ' + hit + '\n'
                '  읽기 전용: apps/web 의 `lib/` 밖(옛 ARGUS UI) · ' + ' · '.join(OTHER_READONLY) + '\n'
                '  읽기만 하는 명령이었다면 **쓰는 낱말과 그 경로를 한 명령에 섞지 말고** 쪼개라.',
                file=sys.stderr,
            )
            return 2
        leak = script_leak(cmd)
        if leak:
            print(
                'RAVEN 경계: **스크립트 안에서** 읽기 전용 자리에 쓰려 한다 — ' + leak + '\n'
                '  (명령 글자에는 안 보였다 — 2026-12-08 에 이 구멍으로 한 번 샜다)\n'
                '  고쳐야 하는 자리면 **승인된 항목의 증거**를 들고 와라.',
                file=sys.stderr,
            )
            return 2
        return 0
    if tool not in ('Edit', 'Write', 'NotebookEdit', 'MultiEdit'):
        return 0
    path = (ev.get('tool_input') or {}).get('file_path') or ''
    if not path:
        print('RAVEN 경계: 쓰는 도구인데 `file_path` 가 없다 — 판정할 수 없어 막는다', file=sys.stderr)
        return 2
    r = rel(path)
    if r is None:
        print(f'RAVEN 경계: 리포 밖의 자리라 못 쓴다 — {path}', file=sys.stderr)
        return 2
    rn = norm(r)
    if rn in tuple(norm(x) for x in ALLOW_FILES) or rn.startswith(tuple(norm(x) for x in ALLOW_DIRS)):
        return 0
    print(
        'RAVEN 경계: 여기는 쓸 수 없다 — ' + r + '\n'
        '  쓸 수 있는 자리: apps/web-astryx/ · **apps/web/lib/**(승인된 항목의 증거가 가리킬 때) ·\n'
        '                   raven/ · .claude/ · CLAUDE.md · tools/raven_check.py ·\n'
        '                   tools/check_scroll.py · tools/check_wrap.py\n'
        '  읽기 전용: apps/web 의 `lib/` 밖(옛 ARGUS UI) · 02_apps/sauron-v2 · landing · Funnel/Vercel.\n'
        '  ⇒ 우회하지 않는다. 그 항목을 blocked 로 적고 다음으로 간다.',
        file=sys.stderr,
    )
    return 2


if __name__ == '__main__':
    sys.exit(main())
