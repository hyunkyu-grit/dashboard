# Raven 을 **늘 켜 둔다** — 로그온에 뜨고, 죽으면 다시 뜬다. [OWNER Q4 · PASS 5.0]
#
#   .\tools\register_raven_tasks.ps1            # 등록 + 즉시 시작
#   .\tools\register_raven_tasks.ps1 -Remove    # 셋 다 내리고 지운다
#
# 작업 셋:
#   Raven-web    apps/web-astryx  **빌드한 것**(next start) · :3380
#   Raven-login  landing          로그인 앱            · :3381
#   Raven-huginn huginn-server    FastAPI              · :8380
#
# ⚠ **포트는 남과 안 겹친다.** 실측 2026-11-26 에 쓰이고 있던 것:
#     3080 3177 3179 3280 3300 3306 3481 3482 3534 8100 8107 8200 8300 8301
#   그래서 3380·3381·8380 을 골랐다. 바꾸려면 **세 자리를 같이** 바꿔야 한다
#   (`-WebPort`·`-LoginPort`·`-HuginnPort`) — 웹이 로그인 주소를 알아야 하고
#   BFF 가 서버 주소를 알아야 한다.
# ⚠ **dev 모드가 아니다.** `next build` 뒤 `next start` 다 — dev 는 한 사람용이고
#   바뀔 때마다 다시 컴파일한다.
# ⚠ 이 파일은 **BOM 이 있어야 한다** — PS 5.1 이 BOM 없는 한글 .ps1 을 CP949 로 읽어
#   깨진 주석이 개행을 삼키고 다음 코드 줄을 먹는다(이 데스크가 겪은 그 사고).
# ⚠ `.env.local` 둘(landing · web-astryx)이 **있어야** 로그인이 돈다. 없으면
#   next-auth 가 세션을 못 풀고 **모든 길이 로그인으로 튕긴다**(닫히는 쪽으로 넘어진다).
# ⚠⚠ **둘에 `AUTH_SECRET` 이 «같은 값으로» 있어야 한다** — 실측 2026-11-26 에 본
#   체크아웃의 `apps/web-astryx/.env.local` 에는 **그 줄이 없었고**(그 파일은 git 이
#   안 쫓으므로 **워크트리마다 다르다**) 랜딩은 쿠키를 **찍기는** 했다. 받는 쪽이 못
#   풀어서 「로그인은 되는데 아무것도 안 열린다」가 됐다 — Step 7 의 첫 측정이 그랬다.
#   확인: 두 파일의 `AUTH_SECRET` 길이가 같고(44) 값이 같아야 한다. **찍지 말고** 재라.
# ⚠ 사람을 세우는 자리는 랜딩의 `ARGUS_USERS` 하나다 — 이 앱은 로그인을 **받지 않는다**.
[CmdletBinding()]
param(
  [switch]$Remove,
  [int]$WebPort = 3380,
  [int]$LoginPort = 3381,
  [int]$HuginnPort = 8380
)
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$Logs = Join-Path $Root 'diag\raven-tasks'
$Names = @('Raven-web', 'Raven-login', 'Raven-huginn')

if ($Remove) {
  foreach ($n in $Names) {
    schtasks /End /TN $n 2>$null | Out-Null
    schtasks /Delete /TN $n /F 2>$null | Out-Null
    Write-Host "내렸다 $n"
  }
  Write-Host '세 작업 모두 지웠다.'
  exit 0
}

New-Item -ItemType Directory -Force $Logs | Out-Null

# 한 작업을 등록한다. 로그온에 뜨고, 죽으면 1분 뒤 다시 뜨고(무한), 로그는 파일로.
function Register-One {
  #   `$Exe` 와 인자(`$Cmd`)를 **갈라** 받는다 — 띄우는 자가 둘을 따로 알아야 한다.
  param([string]$Name, [string]$Exe, [string]$Cmd, [string]$Cwd, [int]$Port)

  # ★★★ **먼저 끝낸다.** `-Force` 는 정의만 바꾸고 `IgnoreNew` 라서 돌고 있는
  #   인스턴스가 있으면 `Start-ScheduledTask` 가 **조용히 아무것도 안 한다** — 그러면
  #   고친 명령이 안 뜨고 옛 프로세스가 포트를 쥔 채 남는다(실측 2026-11-26: 명령을
  #   고치고 다시 돌렸는데 옛것이 그대로 돌아 `MissingSecret` 이 계속 늘었다).
  schtasks /End /TN $Name 2>$null | Out-Null
  Start-Sleep -Seconds 2

  $log = Join-Path $Logs "$Name.log"
  # ★★★ **띄우는 자를 거친다**(`tools\raven_serve.ps1`) — 그 자가 **포트를 먼저
  #   비운다.** 앞 판은 `cmd /c cd /d … && node …` 를 바로 돌렸고 `schtasks /End` 가
  #   **손자를 안 죽여서** 고아가 포트를 쥔 채 남았다 ⇒ 다음 인스턴스는 EADDRINUSE 로
  #   즉사(rc=1)하고, 서버는 **작업과 무관한 고아**가 계속 돌았다(실측 2026-11-26:
  #   :3381·:8380 이 15:53 에 뜬 고아였고 작업은 rc=1 로 멈춰 있었다).
  $serve = Join-Path $PSScriptRoot 'raven_serve.ps1'
  $argline = ('-NoProfile -ExecutionPolicy Bypass -File "{0}" -Port {1} ' +
              '-Cwd "{2}" -Log "{3}" -Exe "{4}" -Arguments "{5}"') -f `
    $serve, $Port, $Cwd, $log, $Exe, ($Cmd -replace '"', '\"')
  $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $argline
  # ★★★ 방아쇠 **둘**: 로그온에 한 번 + **1분마다**.
  #   ⚠ 「죽으면 다시」(`RestartCount`)만으로는 **안 된다** — `End` 는 Windows 에게
  #     「실패」가 아니라서(rc 267014) 그 길이 **안 돈다**(실측: 아무것도 안 돌아왔다).
  #   ⚠ `IgnoreNew` 라 **돌고 있는 동안 반복은 아무것도 안 한다** — 1분마다 새 서버가
  #     뜨는 것이 아니다.
  $atLogon = New-ScheduledTaskTrigger -AtLogOn
  $every = New-ScheduledTaskTrigger -Once -At (Get-Date).AddSeconds(30) `
    -RepetitionInterval (New-TimeSpan -Minutes 1)
  $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries -RestartInterval (New-TimeSpan -Minutes 1) `
    -RestartCount 999 -ExecutionTimeLimit (New-TimeSpan -Seconds 0) `
    -MultipleInstances IgnoreNew
  $t = New-ScheduledTask -Action $action -Trigger @($atLogon, $every) -Settings $set
  Register-ScheduledTask -TaskName $Name -InputObject $t -Force | Out-Null
  Start-ScheduledTask -TaskName $Name
  Write-Host "등록·시작 $Name — 로그 $log"
}

$Web = Join-Path $Root 'apps\web-astryx'
$Landing = Join-Path $Root 'landing'
$Huginn = Join-Path $Root 'huginn-server'

# ── 빌드 먼저 — **dev 가 아니다.** 빌드가 실패하면 등록하지 않는다. ──────────
Write-Host 'apps/web-astryx 를 빌드한다 (next build)…'
Push-Location $Root
try {
  & pnpm --filter @raven/web-astryx exec next build
  if ($LASTEXITCODE -ne 0) { throw 'web-astryx 빌드 실패 — 작업을 등록하지 않았다.' }
} finally { Pop-Location }

Write-Host 'landing 을 빌드한다 (next build)…'
Push-Location $Landing
try {
  & .\node_modules\.bin\next build
  if ($LASTEXITCODE -ne 0) { throw 'landing 빌드 실패 — 작업을 등록하지 않았다.' }
} finally { Pop-Location }

# ── 세 작업 ─────────────────────────────────────────────────────────────────
# ★★★ **`node --env-file=.env.local` 로 띄운다 — `next start` 가 그 파일을 런타임에
#   안 읽는다**(Next 16.4.6 · Turbopack · 실측 2026-11-26). 그 바람에 빌드한
#   `Raven-web` 이 요청마다 `MissingSecret` 을 적고 **모든 길을 로그인으로 튕겼다** —
#   「로그인은 되는데 아무것도 안 열린다」. 파일에 비밀을 넣고 다시 빌드해도 그대로였고,
#   이 양으로 띄우자 그 즉시 데스크 세션이 200 을 받았다.
# ⚠ 비밀을 **명령줄에 적지 않는다** — `schtasks /query /v` 에 그대로 보인다.
# ⚠ `--env-file` 은 파일이 **없으면 터진다.** 그게 맞다 — 조용히 돌면 위의 그 고장이
#   된다(`--env-file-if-exists` 를 쓰지 않는 까닭).
# ⚠ `.bin` 의 셸 래퍼가 아니라 **`node_modules/next/dist/bin/next`** 를 직접 부른다 —
#   래퍼를 node 에 넘기면 node 가 그 파일을 자바스크립트로 읽으려 든다.
# 웹은 로그인 앱의 포트를 알아야 한다(세션 없는 사람을 그리로 보낸다).
# ⚠⚠ `next` 는 **그 앱의** `node_modules\.bin` 에 있다 — pnpm 작업공간은 리포 뿌리에
#   심볼릭 링크를 **안 둔다**(실측 2026-11-26: 뿌리에 `next` 가 없다). 첫 판이
#   `..\..\node_modules\.bin\next` 라 **이 작업만 조용히 죽었다**(등록은 성공하고
#   로그에 「명령이 아닙니다」 한 줄) — 셋 가운데 둘만 귀를 열었고 그것이 Step 7 의
#   첫 측정이었다. 옆의 `Raven-login` 은 처음부터 `.\node_modules\.bin\next` 다.
#   ⚠ 포트 둘(로그인 앱 · huginn)은 이제 `set` 으로 못 넘긴다 — 동작이 `cmd` 가
#     아니라 띄우는 자(powershell)라서 `&&` 가 안 통한다. 작업이 읽는 정본은
#     **그 앱의 `.env.local`** 이고(`node --env-file` 이 읽는다) 아래에서 센다.
Register-One -Name 'Raven-web' -Cwd $Web -Port $WebPort -Exe 'node' -Cmd (
  "--env-file=.env.local .\node_modules\next\dist\bin\next start --port $WebPort --hostname 0.0.0.0")

Register-One -Name 'Raven-login' -Cwd $Landing -Port $LoginPort -Exe 'node' -Cmd (
  "--env-file=.env.local .\node_modules\next\dist\bin\next start --port $LoginPort --hostname 0.0.0.0")

Register-One -Name 'Raven-huginn' -Cwd $Huginn -Port $HuginnPort -Exe '.\.venv\Scripts\python.exe' -Cmd (
  "-m uvicorn huginn.app:app --host 127.0.0.1 --port $HuginnPort --log-level info")

# ⚠⚠ 작업은 **제 환경**으로 돈다 — 이 셸의 변수가 안 따라간다. 작업이 읽는 정본은
#   `apps/web-astryx/.env.local` 이고(`node --env-file` 이 읽는다) 둘이 없으면 작업은
#   **떠도** 고장이다: `AUTH_SECRET` 이 없으면 모든 길이 로그인으로 튕기고,
#   `RAVEN_HUGINN_BASE` 가 없으면 BFF 가 :8300 을 두드려 **502** 다(둘 다 실측했다).
#   ⇒ 등록하고 끝내지 않고 **여기서 센다.** 없으면 터뜨린다.
$webEnv = Join-Path $Web '.env.local'
$envText = if (Test-Path $webEnv) { Get-Content $webEnv -Raw } else { '' }
foreach ($need in 'AUTH_SECRET', 'RAVEN_HUGINN_BASE') {
  if ($envText -notmatch ('(?m)^' + $need + '=')) {
    throw "$webEnv 에 $need 가 없다 — 작업은 떠도 서버는 고장이다."
  }
}

Write-Host ''
Write-Host "사람들이 열 주소:  http://<이 PC 의 랜 주소>:$WebPort/huginn"
Write-Host "로그인 화면:       http://<이 PC 의 랜 주소>:$LoginPort/login"
Write-Host "셋 다 멈추기:      .\tools\register_raven_tasks.ps1 -Remove"
