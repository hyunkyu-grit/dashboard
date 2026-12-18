# Raven 을 **공개 URL 로** 내보낸다 — 이 워크트리(`serve/tunnel`)가 그 제품이다. [2026-12-02]
#
#   .\tools\tunnel_up.ps1              # 빌드 + 작업 등록/재시작 + Funnel 확인
#   .\tools\tunnel_up.ps1 -Pull        # 위 + astryx-rebuild 최신을 먼저 받는다 (= 갱신 한 줄)
#   .\tools\tunnel_up.ps1 -SkipBuild   # 빌드를 건너뛴다 (작업만 다시 세울 때)
#   .\tools\tunnel_up.ps1 -Remove      # 작업과 Funnel 의 **뿌리 경로만** 내린다
#
# 왜 워크트리인가: 본 체크아웃은 다른 세션이 늘 고치고 있다. 공개 URL 이 그것을 서빙하면
# 남의 반쯤 고친 화면이 바깥으로 나간다. 이 트리는 **이 스크립트를 돌릴 때만** 바뀐다.
#
# ★★★ **Huginn 을 새로 안 띄운다** [OWNER 2026-12-02]. 돌고 있는 `Raven-huginn`(:8380)
#   을 같이 쓴다. 원장(`huginn-server/data/ledger/*.jsonl`)이 **파일**이라 두 번째
#   인스턴스는 제 원장을 갖고 $190 상한을 **두 번** 건다(선불 크레딧은 $200). 하루 300도
#   두 배가 된다. ⇒ 이 스크립트가 만드는 작업은 **하나**다.
#
# ★★★ **빌드 동안 `public/data` 정션을 뗀다.** Turbopack 이 `apps/web/lib/today.ts` 의
#   `readdirSync` 때문에 그 디렉터리를 추적하는데, 정션이 **프로젝트 뿌리 밖**(본 체크아웃)
#   을 가리키면 빌드가 죽는다 — 「Symlink … leaves the filesystem root」(실측 2026-12-02).
#   화면 72개가 전부 `force-dynamic` 이라 **빌드에는 자료가 필요 없다**(요청 때
#   `process.cwd()/public/data` 를 읽는다) ⇒ 떼고 빌드하고 다시 세운다.
#   ⚠ 그 사이 도는 서버는 자료를 못 본다. 빌드 뒤 서버를 어차피 다시 띄우므로 갱신은
#     원래 잠깐 끊긴다 — 그 창을 짧게 두는 것이 전부다.
#
# ⚠ 이 파일은 **BOM 이 있어야 한다** — PS 5.1 이 BOM 없는 한글 .ps1 을 CP949 로 읽어
#   깨진 주석이 개행을 삼키고 다음 코드 줄을 먹는다(이 데스크가 겪은 그 사고).
[CmdletBinding()]
param(
  [switch]$Pull,
  [switch]$Remove,
  [switch]$SkipBuild,
  [int]$Port = 3900
)
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$Web = Join-Path $Root 'apps\web-astryx'
$Logs = Join-Path $Root 'diag\raven-tasks'
$Name = 'Raven-tunnel-web'
# 자료의 정본 — **본 체크아웃**의 덤프 폴더. 예약작업 Argus-dump-* 가 여기에 쓴다.
$MainRepo = 'C:\Users\<user>\Desktop\Assistant\Project\02_apps\argus'
$DataSrc = Join-Path $MainRepo 'apps\web\public\data'
$DataLink = Join-Path $Web 'public\data'
# ★★★ **정션이 둘이다 — 성격이 다르다**(실측 2026-12-02, 빌드를 네 번 돌려 갈랐다).
#   · `apps/web-astryx/public/data` — **서버가 요청 때 읽는 자리**. 빌드 때는 **반드시
#     떼야 한다**(Turbopack 이 여기서만 터진다).
#   · `apps/web/public/data`        — **시험(`guards/*`)이 읽는 자리**. 빌드에 **영향이
#     없다**(그대로 둬도 BUILD_RC 0). 없으면 덤프 가드 62개가 떨어진다 — 「덤프가 있다」
#     시험이 **일부러** 실패하게 돼 있어서다(없으면 아래가 영영 초록이 되므로).
#   ⇒ 아래 `Remove-DataLink` 는 **앞엣것 하나만** 뗀다.
$TestDataLink = Join-Path $Root 'apps\web\public\data'

function Remove-DataLink {
  if (Test-Path $DataLink) { (Get-Item $DataLink).Delete(); Write-Host '  정션을 뗐다' }
}
function Restore-DataLink {
  if (-not (Test-Path $DataLink)) {
    New-Item -ItemType Junction -Path $DataLink -Target $DataSrc | Out-Null
  }
  # ★ 「세웠다」가 아니라 **「덤프가 보이나」**를 센다 — 빈 폴더와 가른다.
  if (-not (Test-Path (Join-Path $DataLink 'curve_hist.json'))) {
    throw "정션을 세웠는데 덤프가 안 보인다: $DataLink -> $DataSrc"
  }
  Write-Host '  정션을 세웠다 (curve_hist.json 보인다)'
}
function Restore-TestDataLink {
  # 시험이 읽는 자리. **뗄 일이 없다** — 빌드가 이것 때문에 터지지 않는다.
  if (-not (Test-Path $TestDataLink)) {
    New-Item -ItemType Directory -Force (Split-Path $TestDataLink) | Out-Null
    New-Item -ItemType Junction -Path $TestDataLink -Target $DataSrc | Out-Null
    Write-Host '  시험용 정션을 세웠다 (apps/web/public/data)'
  }
}

if ($Remove) {
  # ⚠ `schtasks … 2>$null` 를 쓰지 않는다 — PS 5.1 은 네이티브 exe 의 stderr 를
  #   ErrorRecord 로 감싸므로 **없는 작업을 End 하는 것만으로 터진다**(실측 2026-12-02).
  if (Get-ScheduledTask -TaskName $Name -ErrorAction SilentlyContinue) {
    Stop-ScheduledTask -TaskName $Name -ErrorAction SilentlyContinue
    Unregister-ScheduledTask -TaskName $Name -Confirm:$false
  }
  Write-Host "내렸다 $Name — :$Port 가 죽었으므로 공개 URL 의 `/` 는 502 다."
  # ★★★ **Funnel 은 여기서 안 건드린다.** 경로 하나만 끄는 길이 **없다**(실측 2026-12-02):
  #   · `tailscale serve|funnel --https=443 --set-path=/ off` → `handler does not exist`
  #     (CLI 가 `/` 를 빈 글자로 셈해 못 찾는다)
  #   · `tailscale funnel --https=443 off` → **설정 전체가 날아간다.** 실제로 돌려 봤더니
  #     `serve status --json` 이 `{}` 가 됐다 — `/v2`(sauron-v2)와 `/kbond` 까지 **같이**
  #     사라졌다. 둘은 **남의 제품**이다. 그래서 이 자리에서 자동으로 안 끈다.
  #   ⇒ 정말 뿌리 경로만 빼려면 **셋을 다시 세우는 수밖에 없다**(그 순서가 아래다).
  #     되돌릴 값은 `diag/raven-tasks/serve-config-backup.json` 에 떠 뒀다.
  Write-Host ''
  Write-Host 'Funnel 에서 / 를 정말 빼려면 — ⚠ 아래 첫 줄이 /v2·/kbond 까지 지운다:'
  Write-Host '  tailscale funnel --https=443 off'
  Write-Host '  tailscale funnel --bg --yes --set-path=/v2 http://127.0.0.1:8200'
  Write-Host '  tailscale funnel --bg --yes --set-path=/kbond http://127.0.0.1:8301'
  Write-Host '  ⚠ Git Bash 에서 돌리지 마라 — `/v2` 를 `C:/Program Files/Git/v2` 로 바꾼다.'
  Write-Host '    (그 사고를 실제로 냈다 — PowerShell 에서 돌려라.)'
  exit 0
}

New-Item -ItemType Directory -Force $Logs | Out-Null
Restore-TestDataLink

if ($Pull) {
  Write-Host 'astryx-rebuild 최신을 받는다…'
  Push-Location $Root
  try {
    # ⚠ 원격이 없다 — 받아올 자리는 **본 체크아웃**이다(이 리포는 이 PC 에만 있다).
    #   워크트리는 같은 `.git` 을 보므로 fetch 도 필요 없다: 가지가 이미 보인다.
    & git merge --ff-only astryx-rebuild
    if ($LASTEXITCODE -ne 0) {
      throw 'ff-only 머지가 안 된다 — 이 가지에 제 커밋이 있다. 손으로 보라.'
    }
    & git log --oneline -1
  } finally { Pop-Location }
}

# ── 읽는 env 가 **있나**. 없으면 작업은 떠도 서버는 고장이다 ────────────────────
$envFile = Join-Path $Web '.env.local'
$envText = if (Test-Path $envFile) { Get-Content $envFile -Raw } else { '' }
foreach ($need in 'AUTH_SECRET', 'RAVEN_HUGINN_BASE', 'RAVEN_OPEN_ACCESS', 'RAVEN_APP_HOSTS') {
  if ($envText -notmatch ('(?m)^' + $need + '=')) {
    throw "$envFile 에 $need 가 없다 — 작업은 떠도 서버는 고장이다."
  }
}
# ★★★ 공개로 나가는 서버에 **개발 스위치가 적혀 있으면** 터뜨린다. `next start` 는 그
#   값을 안 읽지만(`NODE_ENV !== 'production'`), 적혀 있으면 다음 사람이 「켜져 있다」고
#   읽고 그 오독이 다음 판의 구멍이 된다.
if ($envText -match '(?m)^RAVEN_AUTH_BYPASS=') {
  throw "$envFile 에 RAVEN_AUTH_BYPASS 가 있다 — 공개로 나가는 서버에서는 지워라."
}

if (-not $SkipBuild) {
  Write-Host 'apps/web-astryx 를 빌드한다 (next build · 정션을 뗀 채)…'
  Remove-DataLink
  Push-Location $Root
  try {
    & pnpm install --frozen-lockfile
    if ($LASTEXITCODE -ne 0) { throw 'pnpm install 실패 — 작업을 안 건드렸다.' }
    & pnpm --filter @raven/web-astryx exec next build
    if ($LASTEXITCODE -ne 0) { throw 'web-astryx 빌드 실패 — 작업을 안 건드렸다.' }
  } finally {
    Pop-Location
    # ★ 빌드가 터져도 **정션은 되돌린다** — 안 그러면 도는 서버가 자료를 잃은 채 남는다.
    Restore-DataLink
  }
} else {
  Restore-DataLink
}

# ── 작업 하나 ───────────────────────────────────────────────────────────────────
# ★★★ **먼저 끝낸다.** `-Force` 는 정의만 바꾸고 `IgnoreNew` 라서, 돌고 있는 인스턴스가
#   있으면 `Start-ScheduledTask` 가 **조용히 아무것도 안 한다**(옆 스크립트가 그걸 겪었다).
#   ⚠ 없는 작업이면 건너뛴다 — 위 `-Remove` 와 같은 까닭(네이티브 stderr 가 터진다).
if (Get-ScheduledTask -TaskName $Name -ErrorAction SilentlyContinue) {
  Stop-ScheduledTask -TaskName $Name -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 2
}

$log = Join-Path $Logs "$Name.log"
# ★★★ **띄우는 자를 거친다**(`tools\raven_serve.ps1`) — 그 자가 포트를 먼저 비운다.
#   `schtasks /End` 는 **손자(node)를 안 죽이므로** 고아가 포트를 쥔 채 남고, 다음
#   인스턴스는 EADDRINUSE 로 즉사한다(rc 1 하나 남기고 조용히).
# ★★★ `--hostname 127.0.0.1` — **랜에 안 내놓는다.** Funnel 은 루프백으로 들어오므로
#   이 서버가 랜에 귀를 열 까닭이 없다. 랜으로 쓰는 판은 옆 작업 `Raven-web`(:3380)이다.
# ★★★ `node --env-file=.env.local` — **`next start` 는 그 파일을 런타임에 안 읽는다**
#   (Next 16.4.6 · 실측 2026-11-26). 그 바람에 옆 작업이 요청마다 `MissingSecret` 을
#   적고 모든 길을 로그인으로 튕겼다. 비밀은 **명령줄에 안 적는다**(`schtasks /query /v`).
# ⚠ `next` 는 **그 앱의** `node_modules` 에 있다 — pnpm 작업공간은 뿌리에 링크를 안 둔다.
$serve = Join-Path $PSScriptRoot 'raven_serve.ps1'
$cmd = "--env-file=.env.local .\node_modules\next\dist\bin\next start --port $Port --hostname 127.0.0.1"
$argline = ('-NoProfile -ExecutionPolicy Bypass -File "{0}" -Port {1} ' +
            '-Cwd "{2}" -Log "{3}" -Exe "{4}" -Arguments "{5}"') -f `
  $serve, $Port, $Web, $log, 'node', ($cmd -replace '"', '\"')
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $argline
# ★★★ 방아쇠 **둘**: 로그온에 한 번 + **1분마다**.
#   ⚠ 「죽으면 다시」(`RestartCount`)만으로는 안 된다 — `End` 는 Windows 에게 「실패」가
#     아니라서(rc 267014) 그 길이 안 돈다. ⚠ `IgnoreNew` 라 **도는 동안 반복은 아무것도
#     안 한다** — 1분마다 새 서버가 뜨는 것이 아니다.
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
Write-Host "등록·시작 $Name (:$Port) — 로그 $log"

# ── Funnel ─────────────────────────────────────────────────────────────────────
# ★★★ **예약작업이 아니다.** `--bg` 로 넣은 설정은 tailscaled(서비스)의 상태에 남아
#   재부팅을 **넘어 산다** — `/v2`·`/kbond` 가 그렇게 살아 있었다. 그래서 작업을 안 만든다.
#   여기서 다시 부르는 것은 **같은 값을 못박는 것**이고(멱등) 누가 `funnel reset` 을
#   돌린 뒤 되돌리는 자리이기도 하다.
# ⚠ `/v2`·`/kbond` 는 **남의 것**이다 — 뿌리 경로만 건드린다.
Write-Host 'Funnel 의 / 경로를 못박는다…'
& tailscale funnel --bg --yes $Port
& tailscale funnel status

Write-Host ''
Write-Host '사람이 열 주소:  https://machine.tailnet.ts.net/'
Write-Host '  (관리콘솔에서 기계 이름을 raven 으로 바꾸면 https://raven.tailnet.ts.net/)'
Write-Host '내리기:          .\tools\tunnel_up.ps1 -Remove'
