# Huginn Server 를 띄운다. **이 한 줄**이 시작 명령이다.
#
#   .\start.ps1
#
# ⚠ 127.0.0.1 만 듣는다(config.toml). 0.0.0.0 으로 바꾸지 말 것 — 이 서버는 사내 PC
#   한 대의 것이고 읽기 전용 DB 자격을 들고 있다.
# ⚠ 워커 하나다. DB 풀이 넷이고 쓰는 사람이 열 명이면 그것으로 넉넉하다.
# ⚠ 이 파일은 **BOM 이 있어야 한다** — PS 5.1 이 BOM 없는 한글 .ps1 을 CP949 로 읽어
#   깨진 주석이 개행을 삼키고 다음 코드 줄을 먹는다(이 데스크가 겪은 그 사고).
$ErrorActionPreference = 'Stop'
Set-Location -Path $PSScriptRoot

if (-not (Test-Path '.\.venv\Scripts\python.exe')) {
  Write-Error '.venv 가 없다. 먼저: python -m venv .venv ; .\.venv\Scripts\python.exe -m pip install -r requirements.txt'
}
if (-not (Test-Path '.\.env')) {
  Write-Error '.env 가 없다 — 오너가 여섯 키를 넣어야 한다 (README.md 참조).'
}

# ★★★ 포트를 **여기 적지 않는다** — `config.toml` 의 `[server] port` 를 읽는다.
#   앞 판은 이 줄에 8300 이 박혀 있었고 도는 서버는 8380 이었다(5.5 실측).
$cfg = Get-Content -Raw -Encoding UTF8 '.\config.toml'
$m = [regex]::Match($cfg, '(?ms)\[server\].*?^\s*port\s*=\s*(\d+)')
if (-not $m.Success) { Write-Error 'config.toml 에서 [server] port 를 못 찾았다.' }
$port = $m.Groups[1].Value
Write-Host "huginn-server -> 127.0.0.1:$port  (config.toml)"

& '.\.venv\Scripts\python.exe' -m uvicorn huginn.app:app --host 127.0.0.1 --port $port --log-level info
