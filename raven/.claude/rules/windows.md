---
paths: ["**/*.ps1", "**/*.cmd", "**/*.bat", "**/.mcp.json", "**/.gitattributes", "**/.npmrc"]
---

# Windows 규약

전부 **실제로 밟은 자리**다. 추측으로 적은 줄은 없다.

## 파일

- `.ps1` 은 **BOM 필수**(CRLF). PS 5.1 은 BOM 없는 .ps1 을 CP949 로 읽어 **깨진 한글 주석이
  개행을 삼키고 다음 코드 줄까지 먹는다.** rc 0 으로 조용히 틀린 답을 낸다.
- 나머지 텍스트는 LF(`.gitattributes` 가 못박는다). `autocrlf=true` + Biome `lineEnding: lf` 면
  **전 파일 포맷 실패**가 난다.
- 경로 260자 한계 — `LongPathsEnabled=1` + `git config --system core.longpaths true`.
- `pnpm` 심링크는 `output: 'standalone'` 에서 EPERM → `.npmrc` 의 `node-linker=hoisted`.
- `uv` 캐시와 리포가 다른 드라이브면 매 sync 가 전체 복사로 떨어진다 → `UV_CACHE_DIR` 을 같은 드라이브로.

## 명령

- **역슬래시 escape 가 든 heredoc 금지.** 훅이 막는다. `\d`·`\s` 가 `d`·`s` 로 뭉개져
  **그럴듯한 틀린 수**를 만든다(여섯 번 재발). 파일은 Write 로 쓴다.
- 파이썬 정규식을 셸을 거쳐 넘길 때는 `String.raw`/`r"..."`. 안 하면 「못 찾음」과 「검사가 죽음」이
  구별되지 않는다(세 번 재발).
- 예약작업에서 콘솔 창을 안 띄우려면 `conhost --headless` 또는 `pythonw`.
  `-WindowStyle Hidden` 은 Windows Terminal 기본 호스트에서 안 먹는다.
- 발송하는 작업에 `-StartWhenAvailable` 를 쓰지 않는다 — 놓친 아침을 15시에 돌리면 낡은 글이 나간다.
  점검하는 작업은 반대로 따라잡게 둔다.

## MCP

- npx 기반 stdio 서버는 **`"command": "cmd", "args": ["/c", "npx", ...]`** 래퍼가 필수다.
  `"command": "npx"` 로 두면 `claude mcp list` 에는 보이는데 **영영 연결되지 않는다.**
  `uvx.exe` 는 exe 라 래퍼가 필요 없다.

## 훅

- 차단은 **exit 2** 다. exit 1 은 비차단이라 「막았다고 생각했는데 안 막힌」 자리가 된다.
- 매처는 대소문자를 가린다(`Bash`, `PowerShell`).
- 프로필이 뭔가 출력하면 JSON 앞에 섞여 훅 출력이 통째로 무시된다 → `-NoProfile`.
- PowerShell 자식이 stdin 을 OEM 코드페이지로 읽어 UTF-8 이 깨진다 → `[Console]::OutputEncoding`.
