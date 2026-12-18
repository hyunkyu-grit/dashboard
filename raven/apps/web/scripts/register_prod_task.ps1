# :3178 프로덕션 서버 — 등록(로그온 시 상주) · 실행(-Serve) · 다시 굽기(-Rebuild). (2026-11-03)
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File apps\web\scripts\register_prod_task.ps1
#                   작업 'Argus-web-prod' 등록(로그온 트리거 · 시간제한 없음 · 죽으면 1분 뒤 재시작 3회).
#                   .next-prod 에 빌드가 있으면 바로 띄운다.
#   ... -Rebuild    ARGUS_DIST=.next-prod 로 빌드하고 3178 을 내렸다 올린다. dev :3177 은 건드리지 않는다.
#   ... -Serve      예약작업이 부르는 쪽 — .next-prod 를 3178 에 서빙한다. 손으로 부를 일은 없다.
#   ... -Remove     작업을 지우고 3178 을 내린다.
#
# ★ dev 와 나란히 — `next build` 는 `.next` 를 덮어 dev(:3177, 다른 세션 셋이 쓴다)를 깨뜨린다.
#   그래서 `next.config.ts` 가 `distDir: process.env.ARGUS_DIST ?? '.next'` 를 읽고, 여기서
#   ARGUS_DIST=.next-prod 를 준다. **빌드와 start 가 같은 값을 받아야 한다** — 한쪽만 주면
#   start 가 `.next` 를 찾아 dev 산출물을 집는다.
# ★ cwd 는 apps\web 이어야 한다 — `lib/fx.ts`·`lib/macro.ts` 가 `process.cwd()/public/data` 를 읽는다.
# ★ 상주 규약은 SauronV2Backend 와 같다: conhost --headless · 로그온 트리거 · PT0S(무제한) · 재시작.
# ★ 덤프가 `public/data/*.json` 을 바꿔도 다시 굽지 않아도 된다 — 39화면 전부 `force-dynamic`
#   이라 요청마다 `fs` 로 읽는다. 다시 굽는 때는 **코드**가 바뀐 때다.
# ★ 이 파일은 BOM 이 있어야 한다(memory: win-ps1-bom-required).
param([switch]$Serve, [switch]$Rebuild, [switch]$Remove)
$ErrorActionPreference = 'Stop'

$task = 'Argus-web-prod'
$port = 3178
$dist = '.next-prod'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path     # apps\web\scripts
$web  = Split-Path -Parent $here                             # apps\web
$root = Split-Path -Parent (Split-Path -Parent $web)         # 리포 루트
$next = Join-Path $web 'node_modules\next\dist\bin\next'
$node = 'C:\Program Files\nodejs\node.exe'
if (-not (Test-Path $node)) { $node = (Get-Command node.exe).Source }
$buildId = Join-Path $web "$dist\BUILD_ID"

function Get-Listener {
    Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
}

function Stop-Prod {
    if (Get-ScheduledTask -TaskName $task -ErrorAction SilentlyContinue) {
        Stop-ScheduledTask -TaskName $task -ErrorAction SilentlyContinue
    }
    $l = Get-Listener
    if ($l) {
        Stop-Process -Id $l.OwningProcess -Force -ErrorAction SilentlyContinue
        Write-Host ("{0} 내림 (pid {1})" -f $port, $l.OwningProcess)
    }
    $i = 0
    while ((Get-Listener) -and $i -lt 20) { Start-Sleep -Milliseconds 500; $i++ }
}

function Wait-Prod {
    $i = 0
    while (-not (Get-Listener) -and $i -lt 60) { Start-Sleep -Seconds 1; $i++ }
    $l = Get-Listener
    if (-not $l) { throw "$port 가 60초 안에 안 떴다 — Get-ScheduledTaskInfo $task 의 LastTaskResult 를 봐라" }
    $code = 0
    try { $code = (Invoke-WebRequest "http://127.0.0.1:$port/today/home" -UseBasicParsing -TimeoutSec 60).StatusCode } catch { $code = 0 }
    Write-Host ("{0} 떴다 · pid {1} · /today/home HTTP {2}" -f $port, $l.OwningProcess, $code)
}

if ($Serve) {
    # 예약작업이 부르는 쪽. 빌드가 없으면 서지 않는다 — 빈 서버를 「떴다」고 하지 않는다.
    $env:ARGUS_DIST = $dist
    $env:NODE_ENV   = 'production'
    Set-Location $web
    if (-not (Test-Path $buildId)) {
        Write-Error "$dist\BUILD_ID 가 없다. 먼저: register_prod_task.ps1 -Rebuild"
        exit 1
    }
    if (Get-Listener) { Write-Host "already serving :$port"; exit 0 }
    # 콘솔이 없는 작업이라 node 의 말을 파일에 남긴다 — 안 뜨면 여기부터 본다.
    # cmd /c 로 리다이렉션하는 까닭은 03_data/collect/run_tick.ps1 과 같다(PS 5.1 이 네이티브
    # stderr 를 ErrorRecord 로 감싸 깨뜨린다).
    $logDir = Join-Path $here 'logs'
    if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir | Out-Null }
    $log = Join-Path $logDir 'web-prod.log'
    cmd /c "echo === %DATE% %TIME% next start --port $port (ARGUS_DIST=$dist) === >> `"$log`""
    cmd /c "`"$node`" `"$next`" start --port $port >> `"$log`" 2>&1"
    $rc = $LASTEXITCODE
    cmd /c "echo === %DATE% %TIME% exit $rc === >> `"$log`""
    exit $rc
}

if ($Remove) {
    Stop-Prod
    if (Get-ScheduledTask -TaskName $task -ErrorAction SilentlyContinue) {
        Unregister-ScheduledTask -TaskName $task -Confirm:$false
        Write-Host "지움: $task"
    }
    exit 0
}

if ($Rebuild) {
    if (-not (Get-ScheduledTask -TaskName $task -ErrorAction SilentlyContinue)) {
        throw "$task 가 등록돼 있지 않다 — 먼저 스위치 없이 이 파일을 돌려 등록해라"
    }
    $env:ARGUS_DIST = $dist
    Set-Location $root
    Write-Host "[1/3] 빌드 → apps\web\$dist  (dev 의 .next 는 건드리지 않는다)"
    & pnpm build
    if ($LASTEXITCODE -ne 0) { throw "빌드 실패 ($LASTEXITCODE) — $port 는 지금 것 그대로 둔다" }
    Write-Host "[2/3] $port 내림"
    Stop-Prod
    Write-Host "[3/3] $port 올림"
    # 꺼 둔 채였으면(빌드가 500 을 내던 동안 그렇게 뒀다) 켠다 — 새 빌드를 물리는 것이 곧 켜는 뜻이다.
    Enable-ScheduledTask -TaskName $task | Out-Null
    Start-ScheduledTask -TaskName $task
    Wait-Prod
    exit 0
}

# ── 등록 ────────────────────────────────────────────────────────────────────────
if (-not (Test-Path $next)) { throw "next 가 없다: $next (pnpm install 먼저)" }
$user = "$env:USERDOMAIN\$env:USERNAME"
$exe  = Join-Path $env:SystemRoot 'System32\conhost.exe'
$arg  = "--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Serve"
$action    = New-ScheduledTaskAction -Execute $exe -Argument $arg -WorkingDirectory $web
$trigger   = New-ScheduledTaskTrigger -AtLogOn -User $user
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$settings  = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
             -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew `
             -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -StartWhenAvailable

if (Get-ScheduledTask -TaskName $task -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $task -Confirm:$false
}
Register-ScheduledTask -TaskName $task -Description "Argus 프로덕션 :$port (apps\web\$dist) — 로그온 시 상주" `
    -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
Write-Host "등록: $task · 로그온 시 · next start --port $port (ARGUS_DIST=$dist · wd=$web)"

Get-ScheduledTask -TaskName $task | ForEach-Object {
    "{0,-16} state={1,-6} path={2} limit={3} restart={4}/{5} trig={6}" -f $_.TaskName, $_.State, $_.TaskPath, `
        $_.Settings.ExecutionTimeLimit, $_.Settings.RestartCount, $_.Settings.RestartInterval, $_.Triggers[0].CimClass.CimClassName
}

if (-not (Test-Path $buildId)) {
    Write-Host "⚠ $dist 에 빌드가 없다 — 지금은 띄우지 않는다. 띄우려면: -Rebuild"
    exit 0
}
$l = Get-Listener
if ($l) {
    Write-Host ("{0} 이 이미 떠 있다 (pid {1}) — 그대로 둔다. 새 빌드를 물리려면 -Rebuild" -f $port, $l.OwningProcess)
} else {
    Start-ScheduledTask -TaskName $task
    Wait-Prod
}
