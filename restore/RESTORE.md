# 복원. 키 파일 하나를 채우고 한 번 실행하면 두 앱이 뜹니다

이 저장소에는 자격 증명이 한 글자도 없습니다. 값은 받는 사람이 자기 것으로
채웁니다. 이 폴더가 그 절차 전부입니다.

| 파일 | 무엇 |
|---|---|
| `KEYS.template.env` | 이 시스템이 읽는 자격 증명의 이름만 담은 파일. 줄마다 넷을 적는 자리. 무엇이 읽나, 누가 발급하나, 얼마나 걸리나, 비어 있는 동안 무엇이 멎나 |
| `restore.ps1` | 키 파일을 읽어 환경 변수를 세우고 `.env`를 쓰고 서비스를 띄우고 검사까지 하는 스크립트 |
| 이 글 | 순서와 이유. 4절에 Claude Code에 그대로 붙여 넣을 영어 블록 |

새로 깔 것은 없습니다. Windows PowerShell 5.1과 이 저장소의 스크립트뿐입니다.

---

## 1. 키 파일을 만듭니다. 저장소 바깥 한 곳입니다

값이 사는 자리는 하나뿐이고, 그 자리는 어느 저장소 안에도 없습니다.

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.handover-keys" | Out-Null
Copy-Item restore\KEYS.template.env "$env:USERPROFILE\.handover-keys\keys.env"
notepad "$env:USERPROFILE\.handover-keys\keys.env"
```

등호 오른쪽만 메모장에서 직접 타이핑합니다. 모르는 줄은 비워 두세요.
비면 그 기능 하나가 꺼지고 화면이 그 이유를 적습니다. 필수 줄이 비면 복원이
이름을 대며 멈춥니다.

그 자리를 고른 이유는 하나입니다. 커밋될 수가 없습니다. 저장소 바깥의
파일은 `git add`가 애초에 집지 못합니다. 그래도 누가 그 파일을 클론 안으로
복사해 올 수 있으므로, 이 저장소의 `.gitignore`가 `keys.env`라는 이름도
막습니다(`git check-ignore -v keys.env`로 확인됩니다). 그리고 `restore.ps1`은
그 이름이 추적되거나 스테이지되어 있으면 0단계에서 멈춥니다.

### 값을 채팅창에 붙여 넣지 마세요

Claude Code에도, 메신저에도, 이 저장소 안에도 넣지 않습니다. 이 파일에만
타이핑합니다. 복원 스크립트는 값을 한 글자도 찍지 않고 이름과 '있음·없음'만
적으며, 값이 필요한 모든 일을 이 파일에서 직접 읽어서 합니다. Claude Code에게
API 키를 불러 줄 일이 없습니다. '`RESTORE.md` 대로 복원해 줘' 한 줄이면 됩니다.

### 12/21 전에 신청해 둘 것: 없습니다

**사내 DB 계정은 신청하지 않습니다.** 받는 사람이 이미 가진 읽기 계정을
그대로 `BW_MYSQL_*`과 `HUGINN_DB_*`에 적습니다(오너 결정 2026-12-17).
두 앱이 읽는 스키마와 테이블 이름은 `docs/HANDOVER.md`에 적혀 있으니,
그 계정으로 읽히는지 12/21 전에 한 번 질의해 보면 됩니다.

나머지 키는 전부 그 자리에서 본인이 만들거나 10분 안에 받습니다.
`AUTH_SECRET`은 명령 한 줄이고 `ECOS_API_KEY`는 가입하면 바로 나옵니다.
그래서 12/21 전에 미리 받아 둘 것이 없습니다.

`ANTHROPIC_API_KEY`는 신청하지 않습니다. 오너 결정 2026-12-16으로 Huginn
채팅은 인계 뒤에도 꺼진 채로 둡니다. 이 키는 선택이고, 비워 두면 `/huginn`이
200으로 응답하면서 API 키가 설정되지 않았다고 적습니다. 그것이 맞는 상태이고
고칠 것이 아닙니다. 나중에 쓰기로 정하는 사람이 그때 환경 변수 하나를 넣으면
켜집니다.

## 2. 먼저 아무것도 안 바꾸고 무엇이 없는지 봅니다

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File restore\restore.ps1 -WhatIf
```

없는 이름이 전부 나옵니다. 값은 절대 찍히지 않습니다. 있으면 '있음', 없으면
이름과 '없으면 무엇이 꺼지는지'만 적습니다.

## 3. 실행합니다

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File restore\restore.ps1
```

차례로 이렇게 합니다.

| 단계 | 하는 일 |
|---|---|
| 0 | 키 파일이 이 저장소에 추적되거나 스테이지되어 있지 않은지 확인. 있으면 멈추고 고치는 명령 표시 |
| 1~2 | 키 파일을 읽어 이름만 점검. 값 출력 없음 |
| 3 | `BW_MYSQL_*`와 `ECOS_API_KEY`를 사용자 환경 변수에 등록. 예약 작업이 이것을 물려받는 자리 |
| 4 | `.env` 넷 쓰기. Raven 새 앱, Raven 로그인 앱, Huginn 서버, Rateslab 로컬 프런트. 이미 있으면 날짜를 붙여 백업. `AUTH_SECRET`은 세 자리에 같은 값 |
| 5 | 남기는 예약 작업을 다시 등록하는 명령 둘. 경로가 바뀌었을 때만 실행 |
| 6 | Rateslab 백엔드 기동. 이미 200이면 두 번째는 안 띄움 |
| 7 | `:8200/api/health`와 `:3900/home/now`와, 키가 있으면 `:8380/api/budget`에 200이 오는지 확인 |
| 8 | Rateslab 단위·가드 테스트 실행 |
| 9 | 이름으로 보고. 뜬 것, 없는 것, 건너뛴 것 |

## 4. Claude Code에 맡기려면 이 블록을 그대로 붙여 넣으세요

키 파일을 채운 다음, 이 저장소를 연 Claude Code에 아래를 붙여 넣습니다.
한국어로 적어도 되지만 아래 글이 할 일을 가장 좁게 못박습니다.

```text
Restore this handover. The keys file is already filled in at
%USERPROFILE%\.handover-keys\keys.env. Do not open it to read values, do not
print, echo, log or commit any value, and do not copy it into the repository.

Run, from the repository root:

  powershell -NoProfile -ExecutionPolicy Bypass -File restore\restore.ps1 -WhatIf

Show me its report. If any REQUIRED name is missing, stop and tell me which
ones by name and how to obtain each (restore\KEYS.template.env says). Do not
invent a value and do not work around a missing key.

If every REQUIRED name is present, run the same script without -WhatIf, then:

  1. Confirm the health checks: http://127.0.0.1:8200/api/health and
     http://127.0.0.1:3900/home/now must both return 200. Report the actual
     status codes, not an assumption.
  2. Run the Rateslab gates from rateslab\: `npm test`, `npm run gate -- build`,
     and `powershell -NoProfile -ExecutionPolicy Bypass -File
     scripts\release_check.ps1`. Report the pass/fail counts verbatim.
  3. Tell me, by name, what is up and what is missing. For each missing
     OPTIONAL key, name the feature that is now off and the message the screen
     shows instead.
  4. Tell me explicitly that the one thing these keys cannot do is the vendor
     terminal login at this desk, which a person must do sitting here.

Do not change production, do not promote or roll back anything on Vercel, do
not touch Tailscale, and do not weaken or skip a guard or test to make a check
pass. If the same check fails twice for the same reason, stop and re-plan
instead of patching again.
```

## 5. 복원 다음에 바로 할 일 하나. 백엔드를 자기 작업으로 겁니다

실측으로 찾은 것입니다. Rateslab 백엔드 `:8200`은 예약 작업이 아니라
로그인 시작 프로그램(`session-watch`)에 매달려 있었습니다. 그 사용자로
로그인하지 않으면 안 뜹니다. 즉 재부팅 한 번에 조용히 죽습니다.
`SauronV2Backend`와 `SauronV2Refresh`라는 작업이 등록되어 있기는 하지만
둘 다 사용 안 함 상태였습니다.

그래서 인계받은 뒤 처음 하는 일은 그 둘을 자기 경로로 다시 걸고 켜는 것입니다.

```powershell
schtasks /query /tn SauronV2Backend /v /fo list | Select-String "실행할 작업","상태"
# 경로가 자기 클론을 가리키게 고친 뒤
schtasks /change /tn SauronV2Backend /enable
schtasks /change /tn SauronV2Refresh /enable
```

확인은 재부팅 한 번입니다. 올라온 뒤 `:8200/api/health`가 200이면 끝입니다.
이 확인을 건너뛰지 마세요. 이 인계에서 가장 눈에 안 띄는 함정이 이것입니다.

## 6. 키로는 못 하는 것. 사람이 이 책상에서 해야 합니다

| 무엇 | 왜 키로 안 되나 |
|---|---|
| 벤더 단말 로그인 | 이 책상의 단말에 사람이 앉아 로그인해야 하는 일. 파일로 옮길 수 없음. 두 앱은 이것 없이도 실행됨. 단말이 필요한 것은 저장소 밖 레인 |
| `vercel login` | 토큰 파일을 받아 쓰면 떠난 사람 계정으로 배포되는 것. 본인 계정으로 하는 브라우저 로그인 필요 |
| `tailscale login`과 Funnel 경로 | 노드 인증이 서비스 상태에 남는 자리. 주의할 것 하나. `tailscale funnel --https=443 off`는 경로 하나만 끄지 못하고 다른 경로까지 지움 |
| GitHub 자격 증명 | Windows 자격 증명 관리자의 것을 지우고 본인 계정으로 다시 하는 로그인 |
| Anthropic API 키 발급 | 콘솔에 사람이 로그인해 본인 명의 키를 만드는 일. 떠난 사람의 키는 폐기됨 |
| `ARGUS_USERS` 해시 | `npm run create-user`가 비밀번호를 에코 없이 묻는 것. 비대화식으로는 만들 수 없음 |
