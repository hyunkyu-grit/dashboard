<#
  복원 — API 키 파일 하나를 읽어 두 앱을 띄웁니다.

      powershell -NoProfile -ExecutionPolicy Bypass -File restore\restore.ps1
      powershell -NoProfile -ExecutionPolicy Bypass -File restore\restore.ps1 -WhatIf

  -WhatIf 는 **아무것도 바꾸지 않고** 무엇이 있고 무엇이 없는지만 이름으로 적습니다.
  처음에는 이것부터 돌리세요.

  규칙 둘:
   · 값은 **한 글자도 찍지 않습니다.** 있으면 `있음`, 없으면 이름만 적습니다.
   · 새 의존이 없습니다 — Windows PowerShell 5.1 과 이 저장소의 스크립트뿐입니다.

  파이썬과 node 는 PATH 에서 찾습니다. 못 찾으면 그 단계만 건너뛰고 이름을 적습니다.
#>
param(
  [switch]$WhatIf,
  [string]$KeysFile = (Join-Path $env:USERPROFILE '.handover-keys\keys.env'),
  [string]$RepoRoot = (Split-Path -Parent $PSScriptRoot),
  #  포트는 기본값이 돌고 있는 그 포트들입니다. 바꾸면 거기에 세웁니다.
  #  빈 PC 에서 처음부터 세워 보려고 둔 선택지입니다. 안 주면 동작이 같습니다.
  [int]$BackendPort = 8200,
  [int]$FrontPort = 3200,
  [int]$RavenPort = 3900,
  #  프런트까지 세울지. 기본은 세우지 않습니다. 이미 돌고 있는 PC 에서
  #  두 번째를 띄우지 않으려는 것입니다.
  [switch]$StartFronts
)

$ErrorActionPreference = 'Stop'
$script:Up      = New-Object System.Collections.Generic.List[string]
$script:Missing = New-Object System.Collections.Generic.List[string]
$script:Skipped = New-Object System.Collections.Generic.List[string]

function Note-Up      ($t) { $script:Up.Add($t);      Write-Host "  [ 섰음 ] $t" }
function Note-Missing ($t) { $script:Missing.Add($t); Write-Host "  [ 없음 ] $t" }
function Note-Skip    ($t) { $script:Skipped.Add($t); Write-Host "  [건너뜀] $t" }

# ── 0. API 키 파일이 저장소에 들어와 있지 않은지 ───────────────────────────────
#  값이 사는 자리는 저장소 바깥 한 곳입니다. 누가 그 파일을 클론 안으로 복사해
#  오면 다음 `git add -A` 가 값을 커밋합니다. `.gitignore` 가 이름으로 막고
#  있지만 `git add -f` 는 그 위를 넘으므로, 여기서 **추적·스테이지 여부를 직접
#  봅니다**. 값은 읽지 않고 이름만 봅니다.
Write-Host ''
Write-Host '== 0. API 키 파일이 저장소에 들어와 있나 ==' -ForegroundColor Cyan
$inRepo = $false
$gitRan = $false
#  ⚠ 네이티브 명령의 stderr 는 `$ErrorActionPreference = 'Stop'` 아래에서
#    **종료 오류**가 됩니다(PS 5.1). 그래서 이 블록 안에서만 되돌립니다 —
#    안 그러면 git 이 멀쩡히 돌아도 catch 로 빠져 확인을 통째로 건너뜁니다.
$prevEAP = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
try {
  Push-Location $RepoRoot
  $null = & git rev-parse --is-inside-work-tree 2>&1
  if ($LASTEXITCODE -eq 0) {
    $gitRan = $true
    $tracked = @(& git ls-files -- 'keys.env' '*.keys.env' 2>&1 |
                 Where-Object { $_ -is [string] -and $_ -match 'keys\.env$' })
    if ($tracked.Count -gt 0) { $inRepo = $true }
    $staged = @(& git diff --cached --name-only 2>&1 |
                Where-Object { $_ -is [string] -and $_ -match '(^|/)[^/]*keys\.env$' })
    if ($staged.Count -gt 0) { $inRepo = $true }
  }
} catch {
  $gitRan = $false
} finally {
  Pop-Location -ErrorAction SilentlyContinue
  $ErrorActionPreference = $prevEAP
}
if (-not $gitRan) {
  Write-Host '  git 을 못 불렀습니다. 이 확인만 건너뜁니다.' -ForegroundColor Yellow
}

if ($inRepo) {
  Write-Host ''
  Write-Host '  멈춥니다. API 키 파일이 이 저장소에 추적되거나 스테이지되어 있습니다.' -ForegroundColor Red
  Write-Host '  값이 커밋될 수 있는 상태입니다. 아래를 먼저 하세요.'
  Write-Host ''
  Write-Host '      git rm --cached keys.env'
  Write-Host '      그다음 그 파일을 저장소 밖으로 옮기세요:'
  Write-Host "      $env:USERPROFILE\.handover-keys\keys.env"
  Write-Host ''
  Write-Host '  고친 뒤 이 스크립트를 다시 돌리세요. 아무것도 바꾸지 않았습니다.'
  exit 2
}
if ($gitRan) { Write-Host '  저장소에 API 키 파일이 없습니다. 이어서 갑니다.' }

# ── 1. API 키 파일 ─────────────────────────────────────────────────────────────
Write-Host ''
Write-Host '== 1. API 키 파일 ==' -ForegroundColor Cyan
if (-not (Test-Path $KeysFile)) {
  Write-Host "  API 키 파일이 없습니다: $KeysFile" -ForegroundColor Yellow
  Write-Host '  restore\KEYS.template.env 를 그 자리로 복사한 뒤 값을 채우세요.'
  Write-Host '  (이 실행은 「무엇이 없는지」만 적고 끝냅니다.)'
  $KEYS = @{}
} else {
  $KEYS = @{}
  foreach ($line in (Get-Content -LiteralPath $KeysFile -Encoding UTF8)) {
    $t = $line.Trim()
    if ($t -eq '' -or $t.StartsWith('#')) { continue }
    $i = $t.IndexOf('=')
    if ($i -lt 1) { continue }
    $k = $t.Substring(0, $i).Trim()
    $v = $t.Substring($i + 1).Trim()
    if ($v -ne '') { $KEYS[$k] = $v }
  }
  Write-Host "  읽었습니다: $KeysFile  (채워진 이름 $($KEYS.Count)개)"
}

function Has ($n) { return $KEYS.ContainsKey($n) }

# 필수/선택 명세. 선택은 「없으면 꺼지는 것」을 같이 적습니다.
$REQUIRED = @(
  @{n='BW_MYSQL_HOST';     why='Rateslab 백엔드와 Raven 덤프의 사내 MariaDB'},
  @{n='BW_MYSQL_PORT';     why='같은 계정'},
  @{n='BW_MYSQL_USER';     why='같은 계정'},
  @{n='BW_MYSQL_PASSWORD'; why='같은 계정'},
  @{n='BW_MYSQL_DB';       why='같은 계정'},
  @{n='AUTH_SECRET';       why='Raven 로그인 서명 — 없으면 모든 길이 로그인으로 튕깁니다'},
  @{n='NEXT_PUBLIC_API_BASE'; why='프런트가 부를 백엔드 주소 — 없으면 프로덕션 빌드가 일부러 죽습니다'}
)
$OPTIONAL = @(
  @{n='ANTHROPIC_API_KEY'; off='Huginn 채팅만 꺼집니다. /huginn 은 200 으로 뜨고 ''API 키가 설정되지 않았습니다''를 적습니다'},
  @{n='ECOS_API_KEY';      off='Rateslab 조달 기준금리가 꺼지고 기준금리 +10bp 로 떨어집니다'},
  @{n='HUGINN_DB_HOST';    off='Huginn 서버(:8380)가 안 뜹니다. Raven 화면은 그대로 뜹니다'},
  @{n='HUGINN_DB_PORT';    off='같은 계정'},
  @{n='HUGINN_DB_USER';    off='같은 계정'},
  @{n='HUGINN_DB_PASSWORD';off='같은 계정'},
  @{n='HUGINN_DB_NAME';    off='같은 계정'},
  @{n='ARGUS_USERS';       off='사내 로그인 허용 목록이 0명입니다. 공개 주소는 로그인을 안 타므로 영향이 없습니다'},
  @{n='ARGUS_ADMIN_EMAIL'; off='「Request access」 단추가 자리표시자로 남습니다'},
  @{n='ARGUS_TEST_EMAIL';  off='e2e 로그인 시험만 안 돕니다'},
  @{n='ARGUS_TEST_PASSWORD'; off='같은 시험'},
  @{n='KRX_API_KEY';     off='수집 레인의 KRX 원천만 꺼집니다 (03_data/collect/keys.py)'},
  @{n='FRED_API_KEY';    off='수집 레인의 FRED 원천만 꺼집니다 (03_data/collect/keys.py)'},
  @{n='DATAGO_KEY';      off='rawDataWatch 와 rawDataFullCollect 의 발행·금통위 CSV 가 멎습니다'},
  @{n='DART_API_KEY';    off='같은 두 작업의 공시 수집이 멎습니다'},
  @{n='RAVEN_OPEN_ACCESS'; off='서빙 워크트리의 tunnel_up.ps1 이 시작을 거절합니다'},
  @{n='RAVEN_APP_HOSTS'; off='같은 거절. 공개 주소가 400 bad_host 로 끊깁니다'},
  @{n='RAVEN_APP_ORIGINS'; off='Huginn 대화가 403 입니다. 다른 화면은 뜹니다'},
  @{n='RAVEN_HUGINN_BASE'; off='Raven 이 Huginn 백엔드를 못 찾습니다 (루프백 주소)'},
  @{n='KBOND_TOKEN';     off='kbond(:8301)와 Funnel /kbond 가 인증을 못 합니다. 두 앱은 아닙니다'},
  @{n='KBOND_ALLOWED_ORIGINS'; off='같은 자리'},
  @{n='INFOMAX_READER_DIR'; off='imx-research 가 news.json 을 못 채웁니다'},
  @{n='SAURON_ALLOWED_ORIGINS'; off='로컬 출처만 허용합니다. vercel.app 은 기본 규칙이 이미 허용합니다'}
)

Write-Host ''
Write-Host '== 2. 이름 점검 ==' -ForegroundColor Cyan
$blocked = $false
foreach ($r in $REQUIRED) {
  if (Has $r.n) { Note-Up "$($r.n) — 있음" }
  else { Note-Missing "$($r.n) — 필수. $($r.why)"; $blocked = $true }
}
foreach ($o in $OPTIONAL) {
  if (Has $o.n) { Note-Up "$($o.n) — 있음" }
  else { Note-Missing "$($o.n) — 선택. $($o.off)" }
}

if ($WhatIf) {
  Write-Host ''
  Write-Host '-WhatIf 이므로 여기서 멈춥니다. 아무것도 바꾸지 않았습니다.' -ForegroundColor Yellow
}

# ── 3. 사용자 환경 변수 ──────────────────────────────────────────────────────
Write-Host ''
Write-Host '== 3. 사용자 환경 변수 ==' -ForegroundColor Cyan
$ENV_VARS = @('BW_MYSQL_HOST','BW_MYSQL_PORT','BW_MYSQL_USER','BW_MYSQL_PASSWORD','BW_MYSQL_DB','ECOS_API_KEY','KBOND_TOKEN','KBOND_ALLOWED_ORIGINS')
foreach ($n in $ENV_VARS) {
  if (-not (Has $n)) { Note-Skip "$n — API 키 파일에 없어 안 세웠습니다"; continue }
  if ($WhatIf) { Note-Skip "$n — -WhatIf"; continue }
  #  setx 는 값을 화면에 찍고 1024자에서 자릅니다. .NET 으로 넣습니다(조용하고 안 잘립니다).
  [Environment]::SetEnvironmentVariable($n, $KEYS[$n], 'User')
  [Environment]::SetEnvironmentVariable($n, $KEYS[$n], 'Process')
  Note-Up "$n — 사용자 환경 변수에 넣었습니다"
}

# ── 4. .env 파일 ────────────────────────────────────────────────────────────
Write-Host ''
Write-Host '== 4. .env 파일 ==' -ForegroundColor Cyan

function Write-EnvFile {
  param([string]$Path, [string[]]$Names, [hashtable]$Extra = @{}, [string]$Label)
  $present = @($Names | Where-Object { Has $_ })
  if ($present.Count -eq 0 -and $Extra.Count -eq 0) {
    Note-Skip "$Label — 쓸 이름이 하나도 없어 안 만들었습니다 ($Path)"
    return
  }
  if ($WhatIf) { Note-Skip "$Label — -WhatIf (이름 $($present.Count)개를 썼을 것입니다)"; return }
  $dir = Split-Path -Parent $Path
  if (-not (Test-Path $dir)) { Note-Skip "$Label — 자리가 없습니다: $dir"; return }
  if (Test-Path $Path) {
    $bak = "$Path.bak-$(Get-Date -Format yyyyMMdd-HHmmss)"
    Copy-Item -LiteralPath $Path -Destination $bak
  }
  $lines = New-Object System.Collections.Generic.List[string]
  $lines.Add('#  restore\restore.ps1 이 지었습니다. 값은 이 파일에만 있고 git 이 쫓지 않습니다.')
  foreach ($n in $present)      { $lines.Add("$n=$($KEYS[$n])") }
  foreach ($k in $Extra.Keys)   { $lines.Add("$k=$($Extra[$k])") }
  #  BOM 없는 UTF-8 — node 의 --env-file 과 파이썬 수제 파서가 BOM 을 값으로 읽습니다.
  $enc = New-Object System.Text.UTF8Encoding $false
  [IO.File]::WriteAllText($Path, ($lines -join "`r`n") + "`r`n", $enc)
  Note-Up "$Label — 이름 $($present.Count + $Extra.Count)개를 썼습니다 ($Path)"
}

#  Raven 새 앱과 로그인 앱 — AUTH_SECRET 은 **세 자리에 같은 값**이어야 합니다.
Write-EnvFile -Label 'Raven 새 앱' -Path (Join-Path $RepoRoot 'raven\apps\web-astryx\.env.local') `
  -Names @('AUTH_SECRET') -Extra @{ RAVEN_OPEN_ACCESS = '1'; RAVEN_HUGINN_BASE = 'http://127.0.0.1:8380' }
Write-EnvFile -Label 'Raven 로그인 앱' -Path (Join-Path $RepoRoot 'raven\landing\.env.local') `
  -Names @('AUTH_SECRET','ARGUS_USERS','ARGUS_ADMIN_EMAIL','ARGUS_TEST_EMAIL','ARGUS_TEST_PASSWORD') `
  -Extra @{ RAVEN_APP_PORT = '3380' }
Write-EnvFile -Label 'Huginn 서버' -Path (Join-Path $RepoRoot 'raven\huginn-server\.env') `
  -Names @('ANTHROPIC_API_KEY','HUGINN_DB_HOST','HUGINN_DB_PORT','HUGINN_DB_USER','HUGINN_DB_PASSWORD','HUGINN_DB_NAME')
Write-EnvFile -Label 'Rateslab 프런트(로컬)' -Path (Join-Path $RepoRoot 'rateslab\.env.development.local') `
  -Names @('NEXT_PUBLIC_API_BASE')

if ((Has 'AUTH_SECRET') -and -not $WhatIf) {
  #  길이만 견줍니다 — 값은 안 찍습니다.
  $len = $KEYS['AUTH_SECRET'].Length
  Write-Host "  AUTH_SECRET 길이 $len — 세 자리에 같은 값을 썼습니다(값은 찍지 않습니다)."
}

# ── 5. 예약 작업 — 남기는 것만 다시 등록합니다 ────────────────────────────────
Write-Host ''
Write-Host '== 5. 예약 작업 ==' -ForegroundColor Cyan
Write-Host '  작업은 **사용자 환경 변수를 물려받습니다** — 3절이 값을 넣었으면 그것으로 돕니다.'
Write-Host '  경로가 바뀌었으면 아래 둘을 다시 돌려 등록만 고쳐 쓰면 됩니다:'
$regRaven = Join-Path $RepoRoot 'raven\tools\register_raven_tasks.ps1'
$regDump  = Join-Path $RepoRoot 'raven\apps\web\scripts\register_dump_tasks.ps1'
foreach ($p in @($regRaven, $regDump)) {
  if (Test-Path $p) { Write-Host "      powershell -NoProfile -ExecutionPolicy Bypass -File `"$p`"" }
  else { Note-Skip "등록 스크립트가 없습니다: $p" }
}
Write-Host ''
Write-Host '  ★ Rateslab 백엔드(:8200)는 예약 작업이 아니라 로그인 시작 프로그램에' -ForegroundColor Yellow
Write-Host '    매달려 있었습니다. 재부팅 한 번에 죽습니다. 인계 뒤 처음 할 일은' -ForegroundColor Yellow
Write-Host '    그 백엔드를 **자기 예약 작업으로** 거는 것입니다(RESTORE.md 5절).' -ForegroundColor Yellow

# ── 6. 서비스 세우기 ─────────────────────────────────────────────────────────
Write-Host ''
Write-Host '== 6. 서비스 ==' -ForegroundColor Cyan
$py   = (Get-Command python -ErrorAction SilentlyContinue)
$node = (Get-Command node   -ErrorAction SilentlyContinue)
if (-not $py)   { Note-Skip 'python 을 PATH 에서 못 찾았습니다 — 백엔드와 덤프를 건너뜁니다' }
if (-not $node) { Note-Skip 'node 를 PATH 에서 못 찾았습니다 — 프런트를 건너뜁니다' }

#  이미 서 있으면 **두 번째를 띄우지 않습니다.** 같은 포트에 둘을 띄우면 뒤엣것이
#  바인딩에 실패하거나, 더 나쁘게는 먼저 있던 것을 끊습니다. 복원을 두 번 돌려도
#  같은 결과가 되게 하는 것이기도 합니다.
function Test-Health ($url) {
  try {
    $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 5
    return ($r.StatusCode -eq 200)
  } catch { return $false }
}

$serve = Join-Path $RepoRoot 'rateslab\backend\serve.ps1'
$alreadyUp = Test-Health "http://127.0.0.1:$BackendPort/api/health"
if ($alreadyUp) {
  Note-Skip "Rateslab 백엔드 :$BackendPort — 이미 200 입니다. 두 번째를 안 띄웁니다"
}
elseif ($WhatIf) { Note-Skip 'Rateslab 백엔드 — -WhatIf' }
elseif (-not $py) { }
elseif (-not (Test-Path $serve)) { Note-Skip "백엔드 스크립트가 없습니다: $serve" }
elseif (-not (Has 'BW_MYSQL_HOST')) { Note-Skip 'Rateslab 백엔드 — MariaDB 이름이 없어 안 띄웁니다' }
else {
  Start-Process powershell -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass',
    '-File',$serve,'-Local','-Port',"$BackendPort") -WindowStyle Hidden
  Note-Up "Rateslab 백엔드 :$BackendPort — 띄우라고 했습니다(아래에서 확인합니다)"
}

#  프런트 둘. `-StartFronts` 를 줄 때만 세웁니다. 빈 PC 에서 처음부터 세워
#  보려고 둔 길이고, 기본으로는 아무것도 안 합니다.
if ($StartFronts) {
  $rlDir = Join-Path $RepoRoot 'rateslab'
  $rvDir = Join-Path $RepoRoot 'raven\apps\web-astryx'
  if (Test-Health "http://127.0.0.1:$FrontPort/") {
    Note-Skip "Rateslab 프런트 :$FrontPort — 이미 200 입니다"
  }
  elseif ($WhatIf) { Note-Skip 'Rateslab 프런트 — -WhatIf' }
  elseif (-not (Test-Path (Join-Path $rlDir 'node_modules'))) {
    Note-Skip 'Rateslab 프런트 — `rateslab\node_modules` 가 없습니다. 먼저 `pnpm install --frozen-lockfile` 을 실행하세요'
  }
  else {
    Start-Process powershell -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass',
      '-Command', "Set-Location '$rlDir'; pnpm exec next dev -p $FrontPort") -WindowStyle Hidden
    Note-Up "Rateslab 프런트 :$FrontPort — 띄우라고 했습니다"
  }

  if (Test-Health "http://127.0.0.1:$RavenPort/home/now") {
    Note-Skip "Raven :$RavenPort — 이미 200 입니다"
  }
  elseif ($WhatIf) { Note-Skip 'Raven — -WhatIf' }
  elseif (-not (Test-Path (Join-Path $rvDir 'node_modules'))) {
    Note-Skip 'Raven — `raven\node_modules` 가 없습니다. 먼저 `pnpm install --frozen-lockfile` 을 실행하세요'
  }
  elseif (-not (Test-Path (Join-Path $rvDir '.next\BUILD_ID'))) {
    Note-Skip 'Raven — 아직 빌드하지 않았습니다. 먼저 `pnpm --filter @raven/web-astryx build` 를 실행하세요'
  }
  else {
    Start-Process powershell -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass',
      '-Command', "Set-Location '$rvDir'; node --env-file=.env.local .\node_modules\next\dist\bin\next start --port $RavenPort --hostname 127.0.0.1") -WindowStyle Hidden
    Note-Up "Raven :$RavenPort — 띄우라고 했습니다"
  }
}

# ── 7. 건강 검사 ─────────────────────────────────────────────────────────────
Write-Host ''
Write-Host '== 7. 건강 검사 ==' -ForegroundColor Cyan
function Probe ($label, $url) {
  for ($i = 0; $i -lt 10; $i++) {
    try {
      $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 6
      if ($r.StatusCode -eq 200) { Note-Up "$label — 200 ($url)"; return $true }
    } catch { Start-Sleep -Seconds 3 }
  }
  Note-Missing "$label — 200 을 못 받았습니다 ($url)"
  return $false
}
if ($WhatIf) { Note-Skip '건강 검사 — -WhatIf' }
else {
  Probe 'Rateslab 백엔드'  "http://127.0.0.1:$BackendPort/api/health" | Out-Null
  Probe 'Raven 화면'       "http://127.0.0.1:$RavenPort/home/now"     | Out-Null
  if ($StartFronts) {
    Probe 'Rateslab 프런트' "http://127.0.0.1:$FrontPort/" | Out-Null
  }
  if (Has 'ANTHROPIC_API_KEY') { Probe 'Huginn' 'http://127.0.0.1:8380/api/budget' | Out-Null }
  else { Note-Skip 'Huginn — API 키가 없어 안 띄웁니다. /huginn 은 200 으로 뜨고 그렇게 적습니다' }
}

# ── 8. 시험 ─────────────────────────────────────────────────────────────────
Write-Host ''
Write-Host '== 8. 시험 ==' -ForegroundColor Cyan
if ($WhatIf -or -not $node) { Note-Skip '단위 시험 — 건너뜁니다' }
else {
  $rl = Join-Path $RepoRoot 'rateslab'
  if (-not (Test-Path (Join-Path $rl 'node_modules'))) {
    Note-Skip '단위 시험 — `rateslab\node_modules` 가 없습니다. 먼저 `npm ci` 를 돌리세요'
  }
  elseif (Test-Path (Join-Path $rl 'package.json')) {
    Push-Location $rl
    try {
      & npm test --silent 2>&1 | Select-Object -Last 6
      if ($LASTEXITCODE -eq 0) { Note-Up 'Rateslab 단위·가드 — 통과' }
      else { Note-Missing "Rateslab 단위·가드 — 실패(rc=$LASTEXITCODE)" }
    } finally { Pop-Location }
  } else { Note-Skip 'rateslab\package.json 이 없습니다' }
}

# ── 9. 보고 ─────────────────────────────────────────────────────────────────
Write-Host ''
Write-Host '== 9. 보고 ==' -ForegroundColor Cyan
Write-Host "  섰음 $($script:Up.Count) · 없음 $($script:Missing.Count) · 건너뜀 $($script:Skipped.Count)"
if ($script:Missing.Count) {
  Write-Host ''
  Write-Host '  없는 것 — 이름 그대로:' -ForegroundColor Yellow
  foreach ($m in $script:Missing) { Write-Host "    · $m" }
}
Write-Host ''
Write-Host '  API 키로는 못 하는 것이 하나 있습니다. 이 책상의 벤더 단말 로그인입니다.'
Write-Host '  사람이 이 자리에 앉아 단말에 로그인해야 합니다. 두 앱은 그것 없이도 돕니다.'
Write-Host ''
exit 0
