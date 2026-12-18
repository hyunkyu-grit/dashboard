# 인계. Raven (argus)

다음 사람에게. 코드가 말해 주지 않는 것만 적습니다. 상태는 `STATE.md`, 오너 규칙은
`docs/OWNER_RULES.md`, 항목별 상태는 `raven/PROGRESS.md`입니다.

## `pnpm raven:check`를 한 번에 실행하면 브라우저 단계가 거짓 실패입니다

### 무엇이 일어나나

한 바퀴를 그대로 실행하면 이렇게 끝납니다(실측 2026-12-17 17:09).

    typecheck rc=0 · unit rc=0 · tools-tests rc=2 · build rc=0
    screens rc=2 2.7s · scroll rc=2 2.6s · wrap rc=2 2.8s · shots rc=2 2.6s
    tips rc=1 1.9s · data rc=1 · freshness rc=1 · gap rc=1 3.3s · consistency rc=1 3.2s
    결과 실패 8 · 구하지 못했다 8

브라우저 단계가 2초에서 3초 만에 끝난 것이 지문입니다. 제대로 실행되면 `screens`는
273초, `scroll`은 747초입니다. 로그는 둘 중 하나를 적습니다.

    check_screens: http://127.0.0.1:3179 가 과녁 머리말(/api/gate-target)을 안 준다
    playwright._impl._errors.Error: Page.goto: net::ERR_CONNECTION_REFUSED at .../home/now

### 이유는 `build` 단계가 값을 구하는 서버를 죽이는 것입니다

`raven_check`는 서버를 제가 띄우지 않습니다. 떠 있는 것을 `tools/target.py::warm`으로
깨우고 씁니다. 바퀴 처음에는 살아 있습니다(실측으로 화면 63개를 깨웠고 200이 아닌
것이 0입니다). 그런데 차례가 `build` 다음에 브라우저이고, `build`는 같은 트리의
`.next`를 갈아엎습니다. 그 자리에서 `next dev`가 죽고, 뒤따르는 브라우저 단계 여섯이
전부 값을 구하지 못합니다.

앱이 깨진 것이 아닙니다. 그 실패 여섯은 값을 구할 자리가 없어진 것입니다. 이 리포가
울리지 않는 검사기라 부르는 것의 거울상이고, 더 나쁩니다. 거짓 실패는 다음 사람이
검사기를 끄게 만듭니다.

### 그래서 두 바퀴로 구합니다

    # 하나. 서버가 필요 없는 검사기(build 가 여기 있습니다)
    pnpm raven:check --only typecheck unit tools-tests build data freshness

    # 둘. dev 서버를 띄웁니다(이 트리의 한 포트는 tools/target.py 가 셉니다)
    cd apps/web-astryx
    node ./node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3179

    # 셋. 살아 있나 확인하고 값을 구하러 갑니다. 200 이 나와야 합니다
    curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3179/api/gate-target

    # 넷. 브라우저 검사기
    pnpm raven:check --only screens scroll wrap tips gap shots consistency

셋째 줄을 건너뛰지 마세요. 그 한 줄이 통과와 구하지 못했다를 가릅니다.

브라우저 검사기는 한 번에 하나입니다(`CLAUDE.md`). 두 트리가 같이 구하면 둘 다 남의
서버에서 값을 구합니다. 2026-11-30에 네 번 났습니다.

### 걸리는 시간 (실측 2026-12-17, dev 서버 :3179)

| 단계 | 시간 |
|---|---|
| `screens` | 273초 |
| `scroll` | 747초 |
| `wrap`과 `tips`와 `gap`과 `shots`와 `consistency` | 합해서 17분쯤 |

넷째 줄 한 바퀴에 30분 넘게 봅니다. 밤에 두 번 실행할 작정이면 그만큼을 먼저 빼
두세요.

### 안 고친 이유

고치는 길은 `raven_check`가 `build` 다음에 서버를 다시 띄우는 것인데, 그러면 검사기가
서버를 쓰는 쪽에서 서버를 모는 쪽으로 바뀝니다. 그 변경은 이 밤의 항목이 아니고
(`tasks.json`의 어느 항목도 그것을 요구하지 않습니다), 검사기를 고치면서 그 검사기로
값을 구하는 형태가 됩니다. 그래서 적어 두고 두 바퀴로 실행합니다. 다음 사람이 열 자리입니다.

## 브라우저 검사기를 여러 바퀴 실행하면 **`rc=3221225794`로 한꺼번에 죽습니다**

2026-12-17 밤에 이렇게 끝난 바퀴가 있습니다.

    wrap         rc=3221225794     0.0s
    tips         rc=3221225794     0.0s
    gap          rc=3221225794     0.0s
    shots        rc=3221225794     0.0s
    consistency  rc=3221225794     0.0s

**0.0초**가 지문입니다. 로그에는 명령 한 줄만 있고 traceback도 없습니다. 그 수는
16진수로 `0xC0000142`이고 윈도가 프로세스를 못 띄웠다는 뜻입니다. 파이썬이 시작조차
못 했습니다. 결함이 아니라 **구하지 못한 것**입니다.

이유는 크롬이 샌 것이었습니다. 그때 센 수입니다.

    chrome 108 · node 56 · python 13 · 전체 프로세스 514

그 108 가운데 38이 `measure`가 쓰는 CDP 크롬(`--user-data-dir`에 `sauron-cdp`)이고
넷이 playwright가 남긴 헤드리스였습니다. 검사기를 여러 바퀴 실행하면 그것들이 쌓입니다.
내 것 40개만 끄니 크롬 32 전체 432가 되었고 다섯 단계가 그대로 실행됐습니다.

고르는 법이 중요합니다. **이름으로 고르지 마세요.** 같은 PC에 다른 작업트리의 크롬과
확장 프로그램이 붙은 크롬이 같이 떠 있습니다. `--user-data-dir`로 **내가 띄운 것만**
고릅니다.

    Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" |
      Where-Object { $_.CommandLine -like '*sauron-cdp*' }

그리고 끈 다음에는 포트를 전수 확인하세요. :8200과 :3900이 그대로인지 봅니다.
이 밤에 한 번은 `node.exe`를 명령줄 패턴으로 골라 75개를 껐습니다. 잃은 것은
없었지만 방법이 틀렸습니다. 피해가 0이었다는 것이 방법이 옳았다는 뜻은 아닙니다.

## 기준선 2026-12-17 저녁 (브랜치 `polish-2026-12-17`, 바탕 `d3d2cc51`)

두 바퀴로 제대로 구한 수입니다.

| 단계 | rc | 구한 것 |
|---|---|---|
| `typecheck` | 0 | |
| `unit` | 0 | |
| `tools-tests` | 2 | 막힌 것. `huginn-server/huginn/config.py:57`이 import 시각에 `.env`를 읽는다(`PROGRESS.md`의 막힌 것) |
| `build` | 0 | |
| `screens` | 1 | 1920×911과 1920×1080 둘 다 같다. 화면 64 · 200 아님 0 · 가로 넘침 0 · 잘린 글자 0 · 상자 안 넘침 0 · 가려서 못 닿음 0 · 바깥 서체 0 · 콘솔 시끄러움 1. 그 하나는 `huginn/t/th_step7_lan`이 404를 둘 내는 것이고, 그래서 이 단계의 실패는 그 404 하나뿐이다 |
| `scroll` | 0 | 1920×911에서 창이 구르는 화면 0 · 못 구한 칸 0 · 참고 창 경고 14(게이트를 안 멈춘다) · 패널 밖에서 구르는 상자 26(수만 적는다) |
| `data` | 1, 게이트 셈으로는 실패 0 | 어긋남 1은 `curve_src 스프레드 대사` 뿐이고 게이트가 `gate.unverifiable`로 센다. 원천에 2026-12-16 줄이 없다 |
| `freshness` | 1 | 알려진 결함 2. 적되 안 떨어뜨린다 |

브라우저 바퀴의 판정은 **rc 0 · 실패 0 · 구하지 못했다 0**입니다. 단계가 저마다 rc 1을
돌려주어도 게이트는 알려진 결함 규칙으로 셉니다(`screens` 1개 · `tips` 36개 ·
`gap` 7개를 적되 떨어뜨리지 않습니다).

그래서 2026-12-17 기준선은 **초록입니다.** 한 바퀴로 실행했을 때 나온 실패 8은
앱이 아니라 전부 죽은 서버 때문이었습니다.

| 브라우저 단계 | rc | 구한 수 |
|---|---|---|
| `wrap` | 0 | |
| `tips` | 1 | 화면 63 · 그림 201 · 툴팁 없는 그림 86 |
| `gap` | 1 | 표가 선 패널 130 중 200px 이상 빈 것 **29** |
| `shots` | 0 | |
| `consistency` | 1 | 램프 밖 크기 **13** · 팔레트 밖 색 **1** · 화살표 **550** · 소수 자리 **46** |

주의할 것이 있습니다. `raven/PROGRESS.md`의 Round 2는 12-14에 구한 수를 적고
있는데 오늘 수는 다릅니다. 화살표는 504가 아니라 **550**이고, 소수 자리는 0이
아니라 **46**이며, 램프 밖 크기는 12가 아니라 **13**입니다. B13을 열 때는
글에 적힌 수가 아니라 **그날 구한 수**를 보세요.

나머지 수는 그날 보고서에 있습니다
(`raven/reports/check-20261217-171512.json`).

## 툴팁 검사기가 아직 못 보는 것 (2026-12-17 · 바깥 리뷰가 찾았습니다)

`check_tip.py`를 고쳐서 한 그림을 한 번만 세게 했습니다. 그래도 남은 구멍이 셋입니다.
초록이 통과를 뜻하려면 무엇을 안 보는지가 같이 있어야 하므로 적어 둡니다.

### 하나. 그림이 0인 화면은 **조용히 초록**입니다

63화면 가운데 **25화면이 그림 0**입니다(`today/home`과 `scan/sleeve`와 `risk/*`와
`news/*`와 `docs/*`와 `admin/data-status`와 `huginn`). 그림이 없으면 툴팁 없는
그림도 없으니 그 화면은 늘 초록입니다. 즉 **그림이 사라져도 이 검사기는 모릅니다.**
화면별 바닥(이 화면은 그림이 몇이어야 한다)은 아직 없습니다.

### 둘. 심은 결함 모드는 **눈이 머는 쪽을 못 잡습니다**

`--sweep --plant`는 투명 덮개를 씌워 커서가 못 닿게 만들고, 검사기가 그 그림을
툴팁 없음으로 적는지 봅니다. 그런데 **엉뚱한 자리를 누르거나, 엉뚱한 것을 세거나,
그림을 통째로 버린 검사기도 똑같이 없음이라고 적습니다.** 즉 심은 결함은 그 반대
쪽(커서를 안 올렸는데 카드가 떠 있는 것)만 잡습니다.

눈이 머는 쪽을 막는 것은 **보고서 둘을 화면별로 대사하는 일**입니다. 2026-12-17에
63화면 전부를 그렇게 대사했고 그림이 0이 된 화면은 없었습니다. 검사기를 또 고칠
사람은 그 대사를 다시 하세요. 수만 보면 줄어든 것이 중복을 접은 몫인지 눈이 먼
것인지 가를 수 없습니다.

### 셋. 겹친 것을 접을 때 **조상의 크기를 안 봅니다**

조상이 `CHART_SEL`에 걸리면 안쪽을 버립니다. 그런데 그 조상이 40×40보다 작으면
조상 쪽은 크기 거르개에 먼저 걸려 빠지므로, **안쪽도 조상도 안 세어집니다.**
지금 DOM에는 그런 자리가 없습니다(`role="img"`를 단 것을 전부 확인했습니다).
그래도 배치가 한 번 바뀌면 그 그림은 **소리 없이** 사라집니다.

### 그리고 `_Col1`의 툴팁은 마우스 전용입니다

`<title>`을 걷고 `TipBox`를 달면서 받는 사건이 `onMouseEnter`와 `onMouseMove`와
`onMouseLeave`뿐입니다. 키보드와 터치로는 호가 수와 딜러 수와 `heldSince`를 읽을
길이 없습니다. 솔직하게 적으면 **전에도 없었습니다.** `<svg>`가 `role="img"`를
달고 있어 그 안의 `<title>`은 보조 기술에 닿지 않았고, 네이티브 쪽지도 키보드
초점에서는 안 떴습니다. 그러니 줄어든 것은 아니지만 **고쳐지지도 않았습니다.**
점마다 `tabIndex`를 다는 것은 답이 아닙니다. 점이 수백 개라 탭 순서가 망가집니다.
고치려면 표로 같은 수를 읽을 길을 주는 쪽입니다.

## 덤프 대사가 데스크 뿌리를 찾는 법 (2026-12-17, `68c644b7`)

`tools/check_d4_sources.py`는 이제 `ARGUS_PROJECT_DIR`을 먼저 봅니다.
`check_freshness._data_root()`(`d81e7aca`)와 같은 규약이고 둘째 길이 아닙니다.

왜 고쳤나. 데스크 뿌리 밖 워크트리에서 `ROOT.parents[1]`이 `IndexError`로 import
시각에 터졌습니다. 실측한 자리는 `D:\_v3check`이고 부모가 하나뿐입니다. 그 단계는
자료가 틀린 것이 아니라 검사기가 실행되지 못한 것이었고, 로그에는 traceback만
남았습니다.

못 찾으면 이제 글자로 적습니다.

    DB 를 못 열었다 — No module named 'dbro'
       까닭은 DB 가 아니다. 03_data/collect 를 못 찾았다: …
       트리가 데스크 뿌리 밖이면 ARGUS_PROJECT_DIR 를 데스크 뿌리로 주라

그래서 데스크 뿌리 밖에서 값을 구하려면 이렇게 합니다.

    ARGUS_PROJECT_DIR="C:\Users\<user>\Desktop\Assistant\Project" \
      python tools/raven_check.py --only data

그 트리에 덤프부터 넣어야 합니다. `python tools/worktree_bootstrap.py`가 합니다.
덤프를 다시 만들지 않습니다. 있는 것을 가져오기만 합니다. `dump_all.py`를
워크트리에서 실행하면 DB를 때리고 예약 덤프와 경쟁합니다.

## :3900 (터널 공개 주소)

이 리포가 아닙니다. 서비스는 `02_apps\argus-serve-tunnel` 워크트리에서 나갑니다.

    예약작업  \Raven-tunnel-web   (뿌리 폴더 \ 이고 하위 폴더가 아닙니다)
      에서 argus-serve-tunnel\tools\raven_serve.ps1 -Port 3900 을 부르고
      argus-serve-tunnel\apps\web-astryx 에서
      next start --port 3900 --hostname 127.0.0.1 을 띄웁니다

### 그 워크트리는 **빌드가 안 됩니다** (2026-12-02부터, 실측 2026-12-17)

`pnpm --filter @raven/web-astryx build`를 거기서 실행하면 이렇게 죽습니다.

    FATAL: An unexpected Turbopack error occurred
    Symlink apps/web-astryx/public/data could not be resolved:
      the symlink target leaves the filesystem root

이유. Next 16.4.6은 `next build`를 Turbopack으로 합니다. 이 앱은 그것을 못 바꿉니다
(`next.config.ts`가 `@stylexswc/nextjs-plugin/turbopack`을 씁니다). 그런데 그
워크트리의 `public/data` 둘은 **본 체크아웃을 가리키는 정션**입니다. 터널이 살아 있는
덤프를 내보내야 하므로 그렇게 되어 있습니다. Turbopack은 프로젝트 뿌리를 벗어나는
심링크를 거부합니다.

이것은 오늘 생긴 것이 아닙니다. **옛 커밋(`d3d2cc51`)으로 되돌려 다시 빌드해도 똑같이
죽습니다.** `.next/cache`의 날짜가 2026-12-02이고 그 정션이 생긴 날이 2026-12-02
11:15입니다. 그 뒤로 아무도 그 워크트리를 다시 빌드하지 않아서 드러나지 않았습니다.

안쪽 정션을 제 워크트리의 `apps/web/public/data`로 돌려 보았지만 그것도 정션이라
Turbopack이 따라가서 같은 곳에서 죽습니다. 원래 대상으로 되돌려 두었습니다.

### 그래서 바꾸는 차례가 **다섯 걸음**입니다

    # 하나. 내보낼 커밋으로 그 워크트리를 옮긴다
    git -C "…\02_apps\argus-serve-tunnel" checkout <머리>

    # 둘. 빌드는 **본 체크아웃에서** 한다. 거기서는 같은 정션이 뿌리 안에 있어 된다
    git -C "…\02_apps\argus" checkout <머리>
    cd "…\02_apps\argus" && pnpm --filter @raven/web-astryx build

    # 셋. 그 결과를 복사한다
    cp -r "…\02_apps\argus\apps\web-astryx\.next" "…\argus-serve-tunnel\apps\web-astryx\.next"

    # 넷. 산 포트를 건드리기 전에 **빈 포트에서** 뜨는지 본다
    cd "…\argus-serve-tunnel\apps\web-astryx"
    node --env-file=.env.local ./node_modules/next/dist/bin/next start --port 3901 --hostname 127.0.0.1
    curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:3901/api/gate-target   # 200 이어야 한다

    # 다섯. 그제서야 한 번 재시작한다
    schtasks /End /TN "\Raven-tunnel-web"
    schtasks /Run /TN "\Raven-tunnel-web"

**둘째 걸음을 건너뛰고 그 워크트리에서 빌드하지 마세요.** 실패한 빌드가 `.next`의
`BUILD_ID`와 매니페스트를 **지웁니다**. 그러면 지금 떠 있는 서버는 메모리로 계속
돌지만 **다음 재시작에서 안 뜹니다.** 로그인할 때 예약 작업이 띄우므로, 그 상태로
재부팅하면 :3900이 죽은 채로 월요일을 맞습니다. 2026-12-17에 제가 그 일을 했고
본 체크아웃에서 빌드해 복사하는 것으로 되살렸습니다. 깨진 `.next`는 지우지 않고
`_work/_overnight-2026-12-17/quarantine`에 두었습니다.

### 2026-12-17 저녁에 옮긴 수

| | 앞 | 뒤 |
|---|---|---|
| 프로세스 | pid 46124 | pid 50408 |
| 워크트리 커밋 | `d3d2cc51` | `dac76839` |
| BUILD_ID | (2026-12-02 판) | `mw8RzzPpvqSF0yVCcP0uN` |
| `/` | 307 | 307 |
| `/home/now` | | 200 |
주의할 것이 하나 있습니다. `schtasks /TN`은 하위 폴더를 못 찾습니다. 이 작업은 뿌리에
있어 괜찮지만, 다른 작업을 다룰 때는 `Get-ScheduledTask`로 `TaskPath`를 먼저 보세요.
