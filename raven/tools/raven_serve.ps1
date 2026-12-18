# Raven 작업 하나를 **띄우는 자** — 포트를 먼저 비우고, 앞단에서 돈다. [PASS 5.2 Step 0]
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\raven_serve.ps1 `
#     -Port 3380 -Cwd <폴더> -Log <파일> -Exe node -Arguments "... start --port 3380"
#
# ★★★ **왜 이 자가 생겼나** (실측 2026-11-26). 앞 판의 작업 동작은
#   `cmd /c cd /d … && node …` 였고 거기에 구멍이 **둘** 있었다:
#     ① `schtasks /End` 가 **손자(node·python)를 안 죽인다** — 작업은 `Ready` 가 되고
#        프로세스는 살아서 포트를 쥔다. 「작업이 돌고 있다」와 「서버가 돌고 있다」가
#        **갈라진다**(그날 :3381·:8380 이 15:53 에 뜬 고아였고 작업은 rc=1 이었다).
#     ② 그 고아가 포트를 쥐고 있으면 다음 인스턴스는 **EADDRINUSE 로 즉사**한다.
#        rc 1 하나 남기고 조용히 — 그래서 아무도 모른다.
#   ⇒ 띄우기 전에 **그 포트를 쥔 자를 끝낸다.** 그러면 1분 반복 방아쇠가 늘 이긴다.
# ⚠ 제 자신은 안 죽인다(아직 아무것도 안 띄웠으니 그럴 일은 없지만, 그 검사가 없으면
#   다음 사람이 이 자를 다른 데 베껴 쓰다 자기 발을 쏜다).
# ⚠ 앞단에서 돈다 — 작업이 「Running」으로 보여야 사람이 상태를 믿을 수 있다.
# ⚠ BOM 이 있어야 한다 — PS 5.1 이 BOM 없는 한글 .ps1 을 CP949 로 읽는다.
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][int]$Port,
  [Parameter(Mandatory = $true)][string]$Cwd,
  [Parameter(Mandatory = $true)][string]$Log,
  [Parameter(Mandatory = $true)][string]$Exe,
  [Parameter(Mandatory = $true)][string]$Arguments
)
$ErrorActionPreference = 'Continue'
$me = $PID

function Write-Log([string]$Text) {
  Add-Content -Path $Log -Value ("[{0}] {1}" -f (Get-Date -Format 'HH:mm:ss'), $Text) -Encoding utf8
}

# ── ① 포트를 비운다 ─────────────────────────────────────────────────────────
try {
  $holders = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction Stop |
    Select-Object -ExpandProperty OwningProcess -Unique
} catch {
  $holders = @()
}
foreach ($h in $holders) {
  if ($h -and $h -ne $me -and $h -ne 0) {
    Write-Log "포트 $Port 를 쥔 pid $h 를 끝낸다 (앞 판의 고아)"
    & taskkill /PID $h /T /F 2>&1 | Out-Null
  }
}
if ($holders.Count -gt 0) { Start-Sleep -Seconds 2 }

# ── ② 앞단에서 띄운다 ───────────────────────────────────────────────────────
Set-Location $Cwd
Write-Log "띄운다 :$Port — $Exe $Arguments"
# `cmd /c` 로 감싸 **표준출력과 오류를 한 파일로** 모은다(PowerShell 의 리다이렉션은
# 네이티브 exe 의 stderr 를 ErrorRecord 로 감싼다 — 이 리포의 규율).
& cmd.exe /c "$Exe $Arguments >> `"$Log`" 2>&1"
$rc = $LASTEXITCODE
Write-Log "끝났다 :$Port rc=$rc"
exit $rc
