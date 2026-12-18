# 덤프 예약작업 셋 등록 — 이름 접두 Argus-dump- · 루트(\) 에 둔다. (2026-11-03)
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File apps\web\scripts\register_dump_tasks.ps1
#   ... -Remove      셋 다 지운다
#   ... -RunNow      등록한 뒤 아침 묶음을 바로 한 번 돌려 끝날 때까지 기다린다
#
#   보기:  Get-ScheduledTask -TaskName 'Argus-dump-*' | Get-ScheduledTaskInfo
#   한 번: Start-ScheduledTask -TaskName 'Argus-dump-morning'
#   로그:  apps\web\scripts\logs\dump_all.<날짜>.log · dump_all.last.json
#
# ★ 왜 폴더(\Argus\)가 아니라 이름 접두인가 — 상황판 `ops-board/collect_status.py::tasks()` 가
#   `TaskPath -eq '\'` 로 **루트만** 읽는다. 폴더에 넣으면 작업이 있어도 판에 안 보인다.
#   그 함수는 이 레인 밖이라 고치지 않고, 이름으로 묶어(Argus-dump-*) 루트에 둔다.
#
# ★ 시각의 근거 — `03_data/collect/config/collect_schedule.toml`(data-collect-daily 가 매시 :05 틱)
#   과 상류 배치. 덤프는 그 «뒤»다:
#   08:45 아침  06:55 bbg(imx-globalfin-tick) · 07:10 research.db(imx-research) · 07:30 rawdata
#              금통위 원장 · 08:05 틱(해외 금리·cboe·사내 DB 사본) 뒤. 07:00~08:30 은 imx-* ·
#              Sauron* · KBond* 로 빼곡하고 08:45 가 비어 있다. today → today_card 가 맨 앞이라
#              09:00 개장 전에 카드가 먼저 적히고 느린 SQL 은 그 뒤에 돈다.
#   16:10 SQL   장마감 15:30 뒤 — 금투협 체결·30초 장중 수급이 그날치로 완성된다.
#              「덤프를 늦게 뜰수록 ISIN 못맞춤이 줄어든다」(dump_fills.py 머리 ①).
#   22:45 저녁  사내 DB 상류 배치 21:00~21:11 · 18:25 bbg · 19:05/22:05 틱(krx·fsc·ecos) 뒤.
#              (따라잡기가 몰린 날은 틱이 23시를 넘긴다 — 그래도 덤프는 asof 를 적어 화면이 「낡았다」를 말한다)
#   평일만 — 주말엔 원천이 안 움직이고, 토요일 아침의 today_card 는 채점할 장이 없다.
#   토요일 새벽에 오는 미 금요일 종가·CFTC 는 월요일 아침 바퀴가 집는다.
#
# ★ -StartWhenAvailable 를 켠다 — 발송이 아니라 덤프라 늦게 돌아도 해가 없고 멱등이다.
#   (단 아침 묶음이 09:00 뒤에 따라잡히면 today_card 는 「늦어서 안 썼다」로 rc 1 — 그게 사실이다)
# ★★★ **pythonw.exe 를 직접 부른다 — 래퍼가 종료코드를 삼켰다** [2026-11-26].
#   전에는 `conhost.exe --headless python.exe …` 였는데, 실측 2026-11-26:
#   `conhost --headless` 는 자식의 종료코드를 **버리고 늘 0 을 돌려준다**
#   (`python -c "sys.exit(2)"` 를 감싸 돌려 보니 래퍼의 rc 는 0 이었다).
#   그래서 `dump_all.py` 의 규율 ①(「종료코드는 실패한 덤프의 수다」)과 상황판의
#   붉은 불이 **이 작업이 등록된 날부터 죽어 있었다** — 11-24 16:10 ~ 11-26 08:45 의
#   여섯 바퀴가 rc 2 로 죽었는데 `LastTaskResult` 는 여섯 번 다 **0** 이었고,
#   이틀 묵은 자료가 「오늘」로 화면에 섰다.
#   `pythonw.exe` 는 ① 콘솔 창을 안 띄우고(memory: win-task-no-console-window)
#   ② 종료코드를 그대로 돌려주며 ③ `sys.stdout` 이 `None` 이어도 `print` 가 터지지
#   않는다(실측) — 로그는 어차피 `scripts/logs/` 에 파일로 쓴다.
#   ⚠ 자식 덤프는 `dump_all.py::interpreter()` 가 `python.exe` 로 바꿔 부른다 — 그대로 둔다.
# ★★★ **반복 방아쇠 — `End` 로 끊긴 바퀴가 제 발로 돌아온다** [5.3 S1].
#   방아쇠가 하루 한 번뿐이고 `RestartCount` 가 0 이면, 그 분에 작업이 끊기거나
#   기계가 자고 있으면 그날 바퀴는 **다음 평일까지 사라진다**(실측: 2026-11-25 는
#   로그가 아예 없고 11-24 는 10:16 손 실행이다). `-StartWhenAvailable` 은 「기계가
#   꺼져 있던 창」만 메우고 **`schtasks /End` 는 못 메운다** — Windows 가 End 를
#   「실패」로 안 보기 때문이다(rc 267014 · `tools/raven_serve.ps1` 머리의 그 실측).
#   ⇒ Raven 서버 셋과 **같은 양**을 쓴다: 반복 방아쇠 + `IgnoreNew`.
#   ⚠⚠ **덤프는 서버가 아니라 하루 한 번 도는 바퀴다** ⇒ 반복만 달면 10분마다 일곱 분
#     짜리 바퀴가 상류를 다시 두드린다. 그래서 `dump_all.py` 가 **하루 깃발**을 들고
#     (`logs/done/<작업>.<날짜>.flag`) 두 번째 호출은 1초 안에 0 으로 끝난다.
#     둘은 **같이** 와야 한다 — 하나만 들이면 한쪽은 구멍이고 한쪽은 상류 두드리기다.
#   ⚠ 반복 창은 **2시간**이다. 더 길게 두면 그날의 launch.log 가 건너뜀 줄로 덮인다.
# ★ 이 파일은 BOM 이 있어야 한다 — PS 5.1 이 BOM 없는 .ps1 을 CP949 로 읽어 한글 주석이
#   다음 줄을 삼킨다(memory: win-ps1-bom-required).
param([switch]$Remove, [switch]$RunNow)
$ErrorActionPreference = 'Stop'

$here = Split-Path -Parent $MyInvocation.MyCommand.Path     # apps\web\scripts
$web  = Split-Path -Parent $here                             # apps\web
$py   = Join-Path $env:USERPROFILE 'Miniconda3\pythonw.exe'
$dump = Join-Path $here 'dump_all.py'
#   ★★★ [5.4 S5b] 호가 덤프는 **다른 스크립트·다른 박자**다(1분 반복). 손으로 등록돼
#     있었고 그 동작이 `conhost.exe --headless python.exe …` 였다 ⇒ **종료코드가
#     버려졌다.** 실측 2026-11-30 (임시 작업 둘로 쟀다):
#         conhost --headless → rc **0**   (자식은 3 으로 죽었다)
#         pythonw.exe        → rc **3**
#     그래서 「1분마다 도는데 매번 실패」가 **스케줄러에서 초록으로 보였다.**
#   ⇒ 이 목록에 들여서 다음 사람이 같은 손등록을 다시 하지 않게 한다.
$user = "$env:USERDOMAIN\$env:USERNAME"
$days = 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'

# 반복 — 끊긴 바퀴가 돌아오는 간격과 창. 멱등은 dump_all.py 의 하루 깃발이 든다.
$everyMin = 10
$forHours = 2

if (-not (Test-Path $py))   { throw "pythonw.exe 없음: $py" }
if (-not (Test-Path $dump)) { throw "dump_all.py 없음: $dump" }

# ★★★ **워크트리에서 등록하면 라이브 작업이 «얼어 있는 사본»을 가리킨다** [5.4 S5b].
#   `$web` 은 이 파일의 자리에서 나온다 ⇒ 워크트리에서 돌리면 작업의 작업디렉터리와
#   스크립트 경로가 **그 워크트리**가 된다. 그런데 `worktree_bootstrap.py` 가 깐
#   `public/data` 는 그 시각에 **복사해 얼린 것**이고(재현 가능한 기준선의 조건),
#   라이브 화면은 **본 체크아웃**의 그 폴더를 읽는다. 그러면 1분마다 도는 덤프가
#   아무도 안 보는 폴더를 갈고, 화면은 어제 수를 들고 **조용히** 서 있다.
#   ⇒ 본 체크아웃에서만 등록한다. `git rev-parse --git-dir` 가 가른다
#     (본 체크아웃은 `.git` · 워크트리는 `…/.git/worktrees/<이름>`).
$gitDir = (& git -C $web rev-parse --git-dir 2>$null)
if ($LASTEXITCODE -eq 0 -and $gitDir -match 'worktrees') {
    throw ("워크트리에서는 등록하지 않는다 — git-dir=$gitDir`n" +
           "  라이브 작업이 «얼어 있는 사본»을 갈게 된다. 본 체크아웃에서 돌려라.")
}

#   `Script` 를 안 적으면 `dump_all.py` 다 — 셋은 그 자이고 호가만 다르다.
#   `Every`·`For` 를 안 적으면 아래 기본값($everyMin·$forHours)이다.
$tasks = @(
    @{ Name = 'Argus-dump-morning'; At = '08:45'; Args = '--write --morning';  Limit = 120
       What = 'Argus 덤프 19개 전부 (today_card 사전등록 포함) → apps/web/public/data' },
    @{ Name = 'Argus-dump-sql';     At = '16:10'; Args = '--write --kind sql'; Limit = 60
       What = 'Argus 사내 MariaDB 덤프 7개 (장마감 뒤 체결·수급 재갱신)' },
    @{ Name = 'Argus-dump-evening'; At = '22:45'; Args = '--write';            Limit = 120
       What = 'Argus 덤프 18개 (today_card 제외)' },
    #   ★ 장중 1분마다. 창이 8h15m 이면 08:50~17:05 다(실측 등록과 같은 수).
    @{ Name = 'Argus-dump-orderbook'; At = '08:50'; Args = '--write'; Limit = 2
       Script = 'dump_orderbook.py'; Every = 1; For = 8.25
       What = 'ORDERBOOK 호가 책, 평일 08:50-17:05 매 1분 → public/data/orderbook.json' }
)

if ($Remove) {
    foreach ($t in $tasks) {
        if (Get-ScheduledTask -TaskName $t.Name -ErrorAction SilentlyContinue) {
            Unregister-ScheduledTask -TaskName $t.Name -Confirm:$false
            Write-Host "지움: $($t.Name)"
        }
    }
    exit 0
}

$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited

foreach ($t in $tasks) {
    #   줄마다 제 스크립트·제 박자를 들 수 있다(기본은 `dump_all.py` + 위 기본값).
    $script = if ($t.Script) { Join-Path $here $t.Script } else { $dump }
    if (-not (Test-Path $script)) { throw "스크립트 없음: $script" }
    $every  = if ($t.Every) { $t.Every } else { $everyMin }
    $for    = if ($t.For)   { $t.For }   else { $forHours }
    $arg      = "`"$script`" $($t.Args)"
    $action   = New-ScheduledTaskAction -Execute $py -Argument $arg -WorkingDirectory $web
    $trigger  = New-ScheduledTaskTrigger -Weekly -DaysOfWeek $days -At $t.At
    #   주간 방아쇠는 `-RepetitionInterval` 을 **안 받는다** ⇒ `-Once` 방아쇠에서
    #   `Repetition` 만 떼어 옮긴다(이 기계의 `Argus-dump-orderbook` 이 같은 꼴로
    #   돌고 있다 — MSFT_TaskWeeklyTrigger + rep=PT1M dur=PT8H15M, 실측 2026-11-30).
    $trigger.Repetition = (New-ScheduledTaskTrigger -Once -At $t.At `
        -RepetitionInterval (New-TimeSpan -Minutes $every) `
        -RepetitionDuration (New-TimeSpan -Hours $for)).Repetition
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
                -ExecutionTimeLimit (New-TimeSpan -Minutes $t.Limit) -MultipleInstances IgnoreNew
    if (Get-ScheduledTask -TaskName $t.Name -ErrorAction SilentlyContinue) {
        Unregister-ScheduledTask -TaskName $t.Name -Confirm:$false
    }
    Register-ScheduledTask -TaskName $t.Name -Description $t.What -Action $action -Trigger $trigger `
        -Principal $principal -Settings $settings -Force | Out-Null
    Write-Host ("등록: {0,-20} 평일 {1}  dump_all.py {2,-20} ({3}분 제한) — {4}" -f `
        $t.Name, $t.At, $t.Args, $t.Limit, $t.What)
}

# 되읽기 — 등록했다고 믿지 않고 스케줄러에게 다시 묻는다.
Write-Host ''
Get-ScheduledTask -TaskName 'Argus-dump-*' | ForEach-Object {
    $i = Get-ScheduledTaskInfo -TaskName $_.TaskName
    "{0,-20} state={1,-6} next={2:yyyy-MM-dd HH:mm} path={3} swa={4} rep={5}/{6} mi={7}" -f `
        $_.TaskName, $_.State, $i.NextRunTime, $_.TaskPath, $_.Settings.StartWhenAvailable, `
        $_.Triggers[0].Repetition.Interval, $_.Triggers[0].Repetition.Duration, $_.Settings.MultipleInstances
}

if ($RunNow) {
    $n = 'Argus-dump-morning'
    Write-Host "`n즉시 실행: $n (끝날 때까지 기다린다 — 로그는 scripts\logs\)"
    Start-ScheduledTask -TaskName $n
    do { Start-Sleep -Seconds 5; $s = (Get-ScheduledTask -TaskName $n).State } while ($s -eq 'Running')
    $i = Get-ScheduledTaskInfo -TaskName $n
    Write-Host ("{0} 끝 · rc={1} (= 실패한 덤프 수) · last={2:yyyy-MM-dd HH:mm:ss}" -f $n, $i.LastTaskResult, $i.LastRunTime)
    $last = Join-Path $here 'logs\dump_all.last.json'
    if (Test-Path $last) {
        Get-Content $last -Raw -Encoding UTF8 | ConvertFrom-Json |
            Select-Object started, finished, n, n_fail, sec | Format-List
    }
}
