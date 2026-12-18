# -*- coding: utf-8 -*-
"""설정과 자격 — **들어오는 문 하나**.

`config.toml` 은 모델 · 가격 · 상한 · 한도를 들고 있고 `.env` 는 자격을 들고 있다.
둘을 읽는 자리를 하나로 두는 까닭은 이 리포가 여섯 번 밟은 그것이다 — 같은 값을 두
자리에서 읽으면 한 자리는 반드시 낡는다.

★★★ **자격은 로그에도, 예외 글에도, 응답에도 안 나간다.** `scrub()` 이 그 일을 하고,
  DB·API 를 부르는 모든 자리가 예외를 그걸로 지나게 한다. 2026-11-24 에 MariaDB 의
  `1044 Access denied for user '<사용자>'@'%'` 가 진단 출력에 사용자 이름을 흘렸다 —
  **오류 메시지도 자격을 들고 다닌다**는 것을 그때 배웠다.
"""
from __future__ import annotations

import datetime as _dt
import os
import pathlib
import hashlib as _hashlib
import subprocess as _sp
import tomllib
from dataclasses import dataclass

ROOT = pathlib.Path(__file__).resolve().parent.parent
CONFIG_PATH = ROOT / 'config.toml'
ENV_PATH = ROOT / '.env'

#   ★★★ **API 키는 선택이다 [오너 결정 2026-12-14 · 12-16].** 필수로 세면 키가 없는
#     이 데스크에서 서버가 **import 시각에** 터지고, 그러면 `/api/health` 조차 못
#     답한다. 실측 2026-12-18: 재부팅이 옛 프로세스를 걷자 `:8380` 이 아예 안 떴고
#     `Raven-huginn` 이 1분마다 `rc=1` 로 끝났다. 화면은 「API 키가 설정되지
#     않았습니다」를 적는데 서버는 죽어 있어, 글과 사실이 갈렸다.
#   ⇒ 없으면 **뜨되 못 부른다**. 거절하는 자리는 `app.py` 의 `/api/ask` 하나다.
API_KEY_ENV = 'ANTHROPIC_API_KEY'
REQUIRED_ENV_KEYS = ('HUGINN_DB_HOST', 'HUGINN_DB_PORT',
                     'HUGINN_DB_USER', 'HUGINN_DB_PASSWORD', 'HUGINN_DB_NAME')
ENV_KEYS = (API_KEY_ENV,) + REQUIRED_ENV_KEYS

#   화면이 적는 그 문장 그대로 [`apps/web-astryx/app/(shell)/huginn/_Chat.tsx`].
#   서버와 화면이 **다른 말**을 하면 사람이 둘을 다른 고장으로 읽는다.
#   `tests/test_api_key_optional.py` 가 그 파일과 이 글자를 대사한다.
API_KEY_ABSENT_WHAT = 'API 키가 설정되지 않았습니다'
API_KEY_ABSENT_DETAIL = (
    '질문을 받을 수 없습니다. 이 화면과 서버는 그대로 있고 API 키만 없습니다. '
    '환경변수 ANTHROPIC_API_KEY 를 넣으면 켜집니다.')


class MissingCredentials(RuntimeError):
    """자격이 없다. 기본값으로 때우지 않는다 — 그러면 엉뚱한 DB 에 붙는다."""


def _read_env() -> dict[str, str]:
    """`.env` 를 읽는다. 없으면 **터진다**(조용히 빈손으로 돌지 않는다).

    ⚠ `python-dotenv` 를 안 쓴다. 이 파일은 `KEY=VALUE` 여섯 줄이고, 그 라이브러리가
      하는 치환(`$` 확장)이 **암호를 먹는다** — landing 의 bcrypt 해시가 그 사고로
      36자가 되어 로그인이 막힌 적이 있다(`landing/.env.example` 의 그 기록).
    """
    if not ENV_PATH.exists():
        raise MissingCredentials(f'{ENV_PATH.name} 이 없다 — 오너가 넣어야 한다')
    out: dict[str, str] = {}
    for line in ENV_PATH.read_text(encoding='utf-8').splitlines():
        line = line.strip()
        if not line or line.startswith('#') or '=' not in line:
            continue
        k, v = line.split('=', 1)
        out[k.strip()] = v.strip()
    #   DB 자격만 필수다. API 키는 위 머리말대로 없어도 뜬다.
    missing = [k for k in REQUIRED_ENV_KEYS if not out.get(k)]
    if missing:
        raise MissingCredentials('.env 에 없는 키: ' + ', '.join(missing))
    return out


_ENV = _read_env()
#   지울 글자 — 긴 것부터. 포트(네 글자)는 **안 지운다**: 비밀이 아니고, 지우면
#   엉뚱한 네 자리 수까지 가려져 로그가 읽히지 않는다.
_SECRETS = sorted(
    (v for k, v in _ENV.items() if k != 'HUGINN_DB_PORT' and len(v) >= 4),
    key=len, reverse=True,
)


def scrub(text: object) -> str:
    """자격이 섞일 수 있는 글에서 그것을 지운다. **로그·응답·예외에 쓴다.**

    ⚠ 사용자 이름까지 지운다. MariaDB 가 권한 오류에 그것을 넣는다(실측).
    """
    s = str(text)
    for secret in _SECRETS:
        s = s.replace(secret, '<redacted>')
    return s


@dataclass(frozen=True)
class Prices:
    """한 모델의 단가. **프롬프트 길이로 갈리는 구간**을 같이 든다.

    ★★★ Haiku 5.5 는 프롬프트가 100K 를 넘으면 **요청 전체가** 비싼 구간으로 간다.
      그리고 그 길이는 「캐시 읽기와 쓰기를 포함한 모든 입력 토큰」이다 — 공식 문서의
      Long context pricing 절이 그렇게 적는다. 캐시 읽기를 빼고 재면 과소계상한다.
    """
    input: float
    cache_write_5m: float
    cache_write_1h: float
    cache_read: float
    output: float
    long_threshold_tokens: int
    long_input: float
    long_cache_write_5m: float
    long_cache_write_1h: float
    long_cache_read: float
    long_output: float

    def usd(self, *, input_tokens: int, cache_read: int, cache_write: int,
            output_tokens: int) -> float:
        prompt_len = input_tokens + cache_read + cache_write
        long = self.long_threshold_tokens > 0 and prompt_len > self.long_threshold_tokens
        p_in = self.long_input if long else self.input
        p_cr = self.long_cache_read if long else self.cache_read
        p_cw = self.long_cache_write_5m if long else self.cache_write_5m
        p_out = self.long_output if long else self.output
        return (input_tokens * p_in + cache_read * p_cr + cache_write * p_cw
                + output_tokens * p_out) / 1_000_000


@dataclass(frozen=True)
class Config:
    raw: dict
    anthropic_key: str
    db: dict

    @property
    def has_api_key(self) -> bool:
        """키가 **있나**만 말한다. 값은 어디에도 안 내보낸다."""
        return bool(self.anthropic_key)

    # ── 모델 ──────────────────────────────────────────────────────────────────
    @property
    def model_router(self) -> str:
        return self.raw['models']['router']

    @property
    def model_specialist(self) -> str:
        return self.raw['models']['specialist']

    @property
    def model_escalation(self) -> str:
        return self.raw['models']['escalation']

    @property
    def model_ids(self) -> list[str]:
        m = self.raw['models']
        return sorted({m['router'], m['specialist'], m['escalation']})

    def prices(self, model: str) -> Prices:
        table = self.raw['prices'].get(model)
        if table is None:
            #   값을 짐작해서 셈하면 **원장이 조용히 틀린다**. 그게 더 나쁘다.
            raise KeyError(f'config.toml 의 [prices] 에 {model} 가 없다')
        return Prices(**table)

    # ── 상한·한도 ─────────────────────────────────────────────────────────────
    @property
    def caps(self) -> dict:
        return self.raw['caps']

    @property
    def limits(self) -> dict:
        return self.raw['limits']

    @property
    def sql(self) -> dict:
        return self.raw['sql']

    @property
    def server(self) -> dict:
        return self.raw['server']

    def path(self, key: str) -> pathlib.Path:
        #   ★★★ **`HUGINN_LEDGER_DIR` 로 원장을 밖에서 가리킬 수 있다** [5.4 S3].
        #     까닭: `data/` 는 **체크아웃마다 따로**다(git 이 무시한다) ⇒ 워크트리에서
        #     라이브를 돌리면 돈이 **새 원장**에 쌓이고, 「이 판에 얼마 썼나」가 두
        #     파일로 갈린다. 5.3 의 라이브 줄이 본 체크아웃 원장에 들어간 까닭은
        #     그 호출이 **도는 서버**(본 체크아웃)를 지났기 때문이고, 워크트리의
        #     `run_golden.py` 는 그 길을 안 지난다 — 같은 판인데 두 서랍이 된다.
        #     원장은 append-only 라 **사후에 합칠 수 없다**(`check_pass.py` 머리말).
        #   ⚠ 환경에만 둔다(`config.toml` 에 적지 않는다) — 체크아웃마다 다른 값이고,
        #     커밋되는 파일에 그 사람의 경로가 들어가면 다음 사람에게는 틀린 경로다.
        env = os.environ.get(f'HUGINN_{key.upper()}') if key == 'ledger_dir' else None
        p = pathlib.Path(env) if env else ROOT / self.raw['paths'][key]
        p.mkdir(parents=True, exist_ok=True)
        return p


def load() -> Config:
    raw = tomllib.loads(CONFIG_PATH.read_text(encoding='utf-8'))
    return Config(
        raw=raw,
        anthropic_key=_ENV.get(API_KEY_ENV, ''),
        db={
            'host': _ENV['HUGINN_DB_HOST'],
            'port': int(_ENV['HUGINN_DB_PORT']),
            'user': _ENV['HUGINN_DB_USER'],
            'password': _ENV['HUGINN_DB_PASSWORD'],
            'database': _ENV['HUGINN_DB_NAME'],
        },
    )


CFG = load()

#   ── 이 **프로세스**가 들고 기동한 것 — 기동 시각에 한 번 굳힌다 [5.5 S1a] ──────
#
#   ★★★ **왜 생겼나 (실측 2026-11-30).** `Raven-huginn` 이 08:19:24 에 떴고, 그 뒤로
#     판이 5.3 → 5.4 → 5.5 로 올라가는 동안 **그 프로세스는 계속 `pass 5.2` 를 썼다**
#     (`CFG` 가 import 때 한 번 읽히므로 `config.toml` 을 고쳐도 도는 서버는 모른다).
#     08:19 의 라이브 한 줄이 5.2 서랍에 들어갔고 원장은 **사후에 못 고친다.**
#     5.3 이 그 사실을 글로 적고 `check_pass.py` 를 만들었지만 그 자는 **파일**을
#     재므로, 「도는 서버가 무엇을 들고 있나」는 **아무도 볼 수 없었다.**
#   ⇒ 건강 응답에 **들고 기동한 것**을 내놓는다: 꼬리표 · 코드 커밋 · 기동 시각.
#     그러면 `check_pass.py` 가 **프로세스와 파일을 견줄** 수 있다(S1b).
#
#   ★ 커밋도 **기동 때** 굳힌다 — 묻는 것이 「지금 체크아웃이 뭐냐」가 아니라
#     **「이 프로세스가 무슨 코드를 들고 있나」**다. 요청마다 git 을 부르면 그 둘이
#     갈리는 바로 그 순간에 거짓말을 한다(머지 뒤·재기동 전이 그 순간이다).
#   ⚠ 못 읽으면 `None` 이다 — 지어내지 않는다. 그리고 **자격을 안 탄다**(git 한 번).
STARTED_AT = _dt.datetime.now().astimezone().isoformat(timespec='seconds')


def _loaded_commit() -> str | None:
    try:
        r = _sp.run(['git', '-C', str(ROOT), 'rev-parse', '--short', 'HEAD'],
                    capture_output=True, text=True, encoding='utf-8', timeout=10)
        if r.returncode != 0:
            return None
        head = (r.stdout or '').strip() or None
        if not head:
            return None
        #   ★ 더러운 트리면 **표시한다** — 「그 커밋을 들고 있다」가 거짓이 된다.
        d = _sp.run(['git', '-C', str(ROOT), 'status', '--porcelain'],
                    capture_output=True, text=True, encoding='utf-8', timeout=20)
        if d.returncode != 0:
            return head
        body = (d.stdout or '').strip()
        if not body:
            return head
        #   ★★★ **「+dirty」만으로는 어느 더티 상태가 도는지 모른다** [5.6 S4].
        #     이 데스크의 주 체크아웃은 **늘** 더럽다(실측 61경로) ⇒ 그 꼬리표는
        #     언제나 붙어 있어서 「내 변경이 올라갔나」를 못 가른다. 더티 **집합**의
        #     해시를 같이 적으면 그 물음에 답이 된다(검사기가 견줄 수 있다).
        #   ⚠ 내용이 아니라 **경로 목록의 모양**이다 — 바이트를 안 담는다(자격이 섞인
        #     파일이 더티일 수 있고, health 는 아무에게나 보인다).
        paths = chr(10).join(sorted(x[3:] for x in body.splitlines() if len(x) > 3))
        tag = _hashlib.sha256(paths.encode('utf-8')).hexdigest()[:8]
        return f'{head}+dirty.{tag}'
    except Exception:  # noqa: BLE001 — git 이 없는 자리에서도 서버는 떠야 한다
        return None


LOADED_COMMIT = _loaded_commit()

#   환경변수로 새지 않게 — 자식 프로세스(없지만)나 라이브러리가 주워 쓰는 길을 막는다.
os.environ.pop('ANTHROPIC_API_KEY', None)
