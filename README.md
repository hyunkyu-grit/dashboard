# dashboard

원화 금리와 FICC 데스크에서 쓰는 도구 둘을 한 저장소에 모아 둔 곳입니다.

| | 무엇 | 만든 것 |
|---|---|---|
| `rateslab/` | 원화 금리 데스크 화면. 커브, 북 손익, 전략 신호, 백테스트 | Next.js 프런트와 FastAPI 백엔드 |
| `raven/` | 원화 FICC 데스크 화면. 하루 열기, 커브, 수급, 발행, 해외, 종목 훑기, Huginn 채팅 | Next.js(Astryx)와 밤사이 스냅샷 JSON, Huginn(FastAPI) |

둘 다 데스크 PC 한 대에서 실행되고 사내 MariaDB를 읽기 전용으로 봅니다. 이 저장소에는
주소도 자격증명도 없고 이름만 있습니다.

두 앱은 한 방향으로 엮여 있습니다. Raven의 스냅샷 37개 가운데 7개가 Rateslab
백엔드 `:8200`을 읽습니다(`v2_cache`, `risk`, `risk_factor`, `momentum_sleeve`,
`mr_plan`, `today_card`, `sleeve_inputs`). Raven을 다 채우려면 Rateslab이 떠
있어야 합니다. 반대 방향은 없습니다. DB(MariaDB)만 읽어 Rateslab 없이 채우려면
`--kind sql` 입니다.

운영 화면은 `https://rateslab.vercel.app`에 있습니다. 그 주소는 인계하는 사람의 계정이라 2026-12-21에 닫습니다. Raven의 공개 주소는
`raven-trading-system.vercel.app` 이고, 코드 사본이 아니라 이 PC로 넘기는 프록시
하나입니다. 왜 그런지와 지나온 기록은 `docs/HANDOVER.md`에 있습니다.

## 요구 사항

Node 24, pnpm 11, Python 3.13(`playwright`, `pandas`, `pyarrow`), 사내망(MariaDB
읽기 계정). PowerShell 5.1 기준입니다.

공개 레지스트리에 없는 의존성이 둘 있습니다.

| 무엇 | 쓰는 쪽 | 새 PC가 할 일 |
|---|---|---|
| `dbro`와 `keys`(파이썬 모듈 둘) | `raven/`의 스냅샷 스크립트 | 이 저장소 밖, 데스크의 `03_data/collect/`에 있습니다. 그 폴더를 `PYTHONPATH`에 넣거나 같은 이름으로 읽기 전용 리더를 만들어 넣습니다 |
| 데스크의 다른 레인 파일(`03_data/collect/store_clean`, `krw-crs/out`, `imx-brief`의 `research.db`, `rawdata`) | `raven/`의 `parquet`, `bbg`, `sqlite` 스냅샷 아홉 | 그 레인들이 `<Project>/` 아래 제자리에 있어야 합니다. 스크립트가 `parents[4]`로 디렉터리 깊이를 셉니다. 딴 데 클론하면 `03_data` 정션을 옆에 만듭니다(`raven/README.md` 4.0절) |

Astryx(`@astryxdesign/*` 0.7.16)는 공개 npm에 있습니다(MIT). 사설 레지스트리가
필요하지 않습니다.

## 환경 변수

이름만 적습니다. 값은 사용자 환경 변수에 둡니다. 두 앱 모두 기본값으로 때우지
않습니다. 없으면 이름을 대며 죽습니다.

| 이름 | 쓰는 쪽 |
|---|---|
| `BW_MYSQL_HOST` `BW_MYSQL_PORT` `BW_MYSQL_USER` `BW_MYSQL_PASSWORD` `BW_MYSQL_DB` | 두 앱의 SQL |
| `ECOS_API_KEY` | Rateslab. 조달 기준의 기준금리 |
| `FRED_API_KEY` | Rateslab. `backend/data/raw/fred_*.csv`를 다시 받을 때만 |
| `BIGFOOT_OFFLINE=1` | Rateslab. 망을 안 타고 `backend/data/raw/` 캐시로만 실행됩니다 |
| `NEXT_PUBLIC_API_BASE` | Rateslab 프런트. 빈 값이라도 명시해야 합니다 |
| `AUTH_SECRET` `RAVEN_OPEN_ACCESS` `RAVEN_AUTH_BYPASS` `RAVEN_HUGINN_BASE` | Raven. `apps/web-astryx/.env.local` |
| `RAVEN_APP_ORIGINS` | Raven. 프록시 주소를 여기 적어야 Huginn 대화가 동작합니다 |
| `ARGUS_V2_BASE` | Raven에서 Rateslab 백엔드 주소. 기본값 `http://127.0.0.1:8200` |
| `ARGUS_PROJECT_DIR` | Raven. 저장소 밖 자료의 뿌리 |
| `PYTHONPATH` | Raven. `dbro`와 `keys`가 있는 폴더 |
| `SAURON_PYTHON` | Rateslab 백엔드 런처가 쓸 파이썬. 없으면 PATH의 python |
| `ANTHROPIC_API_KEY` | Huginn 채팅. 선택이고 인계는 신청하지 않습니다. 비면 화면이 200으로 응답하고 설정되지 않았다고 적습니다 |

## 설치와 실행

이 순서를 클린룸에서 실제로 돌려 보고 올렸습니다(2026-12-14).

### 1. Rateslab 백엔드를 먼저 띄웁니다

```powershell
cd rateslab
pnpm install
powershell -File backend\serve.ps1 -Local -Port 8200
```

### 2. 그다음 Raven. `ARGUS_V2_BASE`가 그 백엔드를 가리키게 합니다

```powershell
cd ..\raven
pnpm install
$env:ARGUS_V2_BASE = 'http://127.0.0.1:8200'
```

### 3. 저장소 밖에서 찾는 것 둘

데스크 루트는 `C:\Users\<user>\Desktop\Assistant\Project` 입니다. `ARGUS_PROJECT_DIR`에 그 경로를 넣고,
`PYTHONPATH`에 그 아래 `03_data\collect`를 넣습니다.

`ARGUS_PROJECT_DIR` 아래에 `apps/web/lib/calendar.ts::SOURCE_PATHS`의 아홉
(기획재정부와 한국은행 공고 CSV와 `policy.json`)이 있어야 합니다. 안 주면
`cal/events`, `cal/moef`, `cal/bok`, `admin/data-status?v=recon`가 500 입니다.

`PYTHONPATH`에 데스크의 `03_data/collect`를 넣으면 `data` 단계와 신선도 51줄이
전부 측정됩니다. 안 주면 `data`가 rc 2 이고 42줄이 구하지 못한 값이 됩니다.

### 4. 자료 적재. Raven은 스냅샷이 없으면 자료가 없습니다

이 저장소에는 스냅샷이 한 톨도 없습니다(`apps/web/public/data/`는 gitignore).
벤더 단말과 데스크 MySQL에서 난 시장 계열이라 공개 저장소에 담지 않습니다.
데스크에서 다시 생성합니다. 순서와 명령은 `raven/README.md` 4절에 있습니다.

`macro/global`의 구조 네 열(명목 GDP, 정부부채 대 GDP, 경상수지 대 GDP, 인구)이
오는 `econ_gmd.json`은 생성하는 스크립트가 없습니다. Anansi Global Macro Database를
MCP로 부른 결과라 스냅샷 스크립트에서는 못 부릅니다. 데스크에서 그 파일을 받아
`apps/web/public/data/`에 둡니다. 없으면 그 네 열이 비고 `guards/econ-cells`와
`econ-series`가 실패합니다. 읽는 코드는 `apps/web/lib/macro.ts`, 생성하는 스크립트는
`apps/web/scripts/dump_macro_econ.py`, 가드는
`apps/web/guards/econ-cells.test.ts` 입니다. 그 파일이 스냅샷 어디에도 없다는
사실은 `tools/clean_caches.py`가 스스로 적어 두었습니다. 출처는 Anansi Global
Macro Database(`dataset='gmd'`, `release 2026_09`)이고 받는 호출이 파일 자신의
`_how`에 있습니다.

```
compare_countries(dataset='gmd', indicator=…, countries=[ISO3 18],
                  frequency='Annual', start_date='2025-01-01',
                  end_date='2025-12-31', max_points=1)
```

### 5. 백엔드 없이 프런트만 보려면

데이터베이스도 API 키도 필요 없습니다. 생김새와 이미 생성해 둔 포트폴리오
데이터만 봅니다.

```sh
cd rateslab
pnpm install
NEXT_PUBLIC_API_BASE= pnpm build
pnpm start
```

`NEXT_PUBLIC_API_BASE`를 빈 값으로 명시하는 것이 요점입니다. 아예 빼면 빌드가
일부러 죽습니다. `pnpm dev`에서도 똑같이 멈춥니다. 오너가 2026-12-10에 확인했습니다.

디자인만 보고 싶으면 `rateslab/design/mockup/`의 `*.dc.html`을 브라우저로 그냥
엽니다. 아무것도 설치하지 않습니다.

### 고장이 어떻게 보이나

Rateslab은 화면을 열 때마다 백엔드가 셈합니다. 백엔드를 안 띄우면 화면 대부분이
백엔드가 필요하다고 적힌 빈 판이 됩니다. 고장이 보입니다. Raven은 밤사이
스냅샷이 생성해 둔 JSON을 읽습니다. 스냅샷을 실행하지 않으면 화면은 200으로 응답하는데 표가
빕니다. 고장이 조용합니다. 그래서 Raven 쪽은 자료 적재가 설치의 일부입니다.

둘 다 값을 화면에서 만들지 않습니다. 프런트는 받은 수를 옮겨 적기만 합니다.

## 테스트

```powershell
cd rateslab; pnpm test     # 2,579 통과, 46 건너뜀
cd ..\raven;  pnpm test
cd ..\raven;  pnpm raven:check
```

건너뛰는 것은 없음이 아니라 이유 있는 건너뜀입니다. 공개 트리에 안 담는
픽스처(`guards/lab-credit-dts.live.json`)나 `.env.production`이 없을 때, 테스트가
무엇이 없고 어떻게 만들면 되는지를 적고 건너뜁니다.

글 규약 검사기도 같이 실행됩니다. 두 앱 폴더에서 각각 한 번씩입니다.

```sh
python tools/ko_check.py tree .
python tools/ko_check.py selftest .
git config core.hooksPath .githooks     # 새 클론에서 한 번
```

## 처음 받는 사람이 할 일

### 0. 먼저 `restore/`를 엽니다

키 파일 하나를 채우고 스크립트를 한 번 실행하면 두 앱이 뜹니다.

| 파일 | 무엇 |
|---|---|
| `restore/RESTORE.md` | 순서와 이유. Claude Code에 붙여 넣을 영어 블록이 4절에 있습니다 |
| `restore/KEYS.template.env` | 이 시스템이 읽는 자격 증명의 이름만 적혀 있습니다. 어느 앱이 쓰고 어떻게 얻는지가 줄마다 있습니다 |
| `restore/restore.ps1` | 환경 변수를 세우고 `.env`를 쓰고 서비스를 띄우고 검사까지 합니다. `-WhatIf`로 먼저 돌려 보세요 |

값은 저장소 바깥 한 곳에만 둡니다. 자리는 `%USERPROFILE%\.handover-keys\keys.env`
이고, 어느 저장소 안에도 없으므로 실수로 커밋할 길이 없습니다. 새로 깔 것은 없습니다.

키로는 못 하는 것이 하나 있습니다. 이 책상의 벤더 단말 로그인입니다.
사람이 이 자리에 앉아 단말에 로그인해야 하고 파일로 옮길 수 없습니다.
단말이 필요한 것은 저장소 밖 레인
(`01_research/ktb-ta-lane`의 Excel 애드인) 하나뿐입니다. 두 앱이 그것 없이도
실행되는 것은 아래 1절 표에 적어 두었습니다.

주의할 것이 하나 있습니다. 복원 다음에 바로 해야 합니다. Rateslab 백엔드
`:8200`은 예약 작업이 아니라 로그인 시작 프로그램에 매달려 있었습니다
(실측 2026-12-16). `restore/RESTORE.md` 5절대로 자기 예약 작업으로 걸고
재부팅 한 번으로 확인하세요. 안 하면 재부팅 한 번에 백엔드와 공개 주소가
같이 죽고, 아무 데도 실패 표시가 뜨지 않습니다.

### 1. 받아야 하는 것

| 무엇 | 누구에게 | 없으면 |
|---|---|---|
| 벤더 단말 로그인 | 단말 담당자 | `01_research/ktb-ta-lane`의 Excel 애드인이 안 뜨고 KTB-Refresh가 실패합니다. 이 저장소의 두 앱은 이것 없이도 실행됩니다 |
| 자기 Vercel 계정 | 본인 | 프런트를 공개로 올릴 수 없습니다. 로컬 실행은 영향이 없습니다 |
| 자기 Tailscale 계정 | 본인 | 백엔드를 집 밖에서 못 엽니다. 사내망 안에서는 영향이 없습니다 |
| 자기 Anthropic API 키 | 본인 | Huginn 채팅이 모델을 못 부릅니다. 화면은 200으로 응답하고 설정되지 않았다고 적습니다 |

벤더 단말 로그인만 회사 것이라 요청해야 하고, 나머지 셋은 본인 것을 새로
만들면 됩니다. **사내 DB는 신청하지 않습니다.** 받는 사람이 이미 가진 읽기
계정을 그대로 씁니다(오너 결정 2026-12-17). 두 앱이 읽는 스키마와 테이블은
`docs/HANDOVER.md`가 이름으로 적어 두었으니 본인 계정에 권한이 있는지 거기서
맞춰 보면 됩니다.
이 저장소에는 어느 값도 없습니다.

### 2. 자기 PC에 걸 예약 작업

이 저장소의 두 앱이 쓰는 것만 적습니다. 경로의 `<repo-root>`는 클론한 자리이고
`<python>`은 쓰는 파이썬입니다. 작업은 로그인 때 뜨게 걸고, 상주 서비스의 결과
코드 `267009`는 실행 중이라는 뜻이라 정상입니다.

| 작업 이름 | 무엇을 하나 | 언제 | 명령 |
|---|---|---|---|
| `SauronV2Backend` | Rateslab 백엔드를 `:8200`에 띄웁니다. 두 앱이 다 이것을 읽습니다 | 로그인 때, 상주 | `powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "<repo-root>\rateslab\backend\serve.ps1"` |
| `SauronV2Refresh` | 백엔드가 읽는 캐시를 다시 받습니다(ECOS, FRED, MySQL) | 30분마다 | `powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "<repo-root>\rateslab\backend\refresh.ps1"` |
| Raven 스냅샷 | 밤사이 스냅샷 37개를 생성합니다. 실행되지 않으면 Raven 화면이 200으로 응답하면서 표가 빕니다 | 장 마감 뒤 하루 한 번 | `<python> <repo-root>\raven\apps\web\scripts\dump_all.py --write` |
| Raven 자료 정션 | 새 앱이 같은 스냅샷을 보게 맞춥니다. 한 번만 걸면 됩니다 | 스냅샷 뒤 | `<python> <repo-root>\raven\apps\web-astryx\tools\link_data.py` |

걸기 전에 확인할 것이 둘 있습니다. `SauronV2Refresh`가 쓰는
`rateslab/backend/refresh.ps1`은 76번째 줄에 파이썬 경로를 글자로 들고 있으니 제
파이썬으로 고칩니다. 그리고 Raven 스냅샷은 `ARGUS_PROJECT_DIR`과 `PYTHONPATH`가
있어야 실행됩니다(위 환경 변수 절).

데스크에는 이 저장소 밖 레인의 예약 작업이 26개 더 있고, Raven 스냅샷
아홉이 그 레인들이 쓴 파일을 읽습니다. 그 목록은 데스크의
`HANDOVER/OPS_INVENTORY.md`에 있고, 어느 파일을 읽는지는 위 자료 적재 절에
적혀 있습니다. 두 앱만 세우는 데는 그 작업들이 필요하지 않습니다.

### 3. 공개 주소는 2026-12-21에 닫힙니다

`rateslab.vercel.app`과 `raven-trading-system.vercel.app`은 인계하는 사람의
Vercel 계정에 있고 2026-12-21에 닫습니다. 그때부터 두 주소는 응답하지
않습니다. 로컬 실행과 사내망 사용은 그대로입니다.

자기 주소로 다시 여는 법입니다.

- Rateslab 프런트는 `rateslab/`에서 자기 Vercel 계정으로 새 프로젝트를 만들고
  `NEXT_PUBLIC_API_BASE`에 자기 백엔드 주소를 넣습니다. 그 값이 없으면 빌드가
  일부러 죽습니다.
- Raven의 공개 주소는 코드가 아니라 프록시 하나입니다. `raven/deploy/`
  `vercel-front-door/`의 `vercel.json`에서 Funnel 호스트 이름을 자기 것으로
  바꾸고 자기 계정으로 한 번 올립니다. 규칙 순서를 지켜야 남의 제품이 그 주소로
  열리지 않습니다(자세히는 `docs/HANDOVER.md`).
- 자기 Funnel 주소를 `apps/web-astryx/.env.local`의 `RAVEN_APP_ORIGINS`에도
  적어야 Huginn 대화가 동작합니다.

## 알려진 문제와 남은 작업

인계 시점에 열려 있는 것입니다. 끝난 것은 적지 않습니다.

2026-12-17 저녁에 다시 한 줄씩 그날 상태와 대사했습니다. 끝난 줄 셋을 지웠고
(취소선으로 남기지 않습니다), 두 줄은 그날 고쳐서 다시 썼으며, 두 줄의 수를
바로잡았습니다. 남은 줄은 그날도 그대로 참입니다.

| 무엇 | 어디 | 왜 열려 있나 |
|---|---|---|
| Rateslab 배치 불만 넷, Simulation과 MR 항목 **(2026-12-18 오너 결정으로 열어 둡니다)** | `rateslab/` | 다섯 가운데 Portfolio 성과 잘림은 2026-12-15에 고쳤습니다(행 비 `[1, 1.43]`). 남은 넷은 그대로입니다 |
| 게이트 실패 둘. `viewport911`과 `measure` | `rateslab/`, `npm run gate` | 실측 2026-12-17(`8aaeadc7`). `measure`는 실패 8이고 원인은 **둘**입니다. `창 · 시뮬 결과`의 `colgroup`이 `thead`를 덮는다고 세는 것(폭 3 곱하기 배색 2, 검사기의 거짓 양성)과 `Main (MA 다섯 켬)`이 w1152에서 창을 못 여는 것입니다. 2026-12-09에 적힌 '열 수 없는데 등록된 창 셋' 18건은 **사라졌습니다**. `viewport911`은 실패 104줄이고 구성은 카드 안 스크롤 73 · 바닥 여유 8 · 겹친 스크롤바 8 · 단어 중간 5 · 세로 잘림 4 · 가림 4 · 패널 가로구름 1 · 도달 1 입니다. 73줄은 아래 '카드 안 스크롤' 줄과 같은 뿌리입니다 |
| Portfolio Trading의 시뮬레이션 탭이 안내문 한 줄입니다 | `rateslab/src/pm/book/BookTabs.tsx`의 `tab === 'sim'` 분기 | 오너가 2026-12-15에 비우기로 했습니다. 탭은 탭 줄에 두고 몸통만 비웠습니다. 되살리려면 그 분기를 `<SimulationView />`로 되돌리고 그 파일 맨 위에 적어 둔 임포트 한 줄을 넣습니다. 엔진과 `/api/pf-sim/*`와 `src/pm/trading/`과 최상위 Simulation 화면은 그대로 있습니다 |
| Raven Round 2. A2 `fx/commodity`, B의 나머지 12개, C **(2026-12-18 오너 결정으로 열어 둡니다)** | `raven/`, 목록과 실측 수는 `raven/raven/PROGRESS.md` | B12는 빈 패널 29, B13은 화살표 **550**(ChgCell 먼저). 2026-12-17에 다시 구한 수입니다. `PROGRESS.md`가 적은 12-14의 504와 다르고, 소수 자리도 0이 아니라 46, 램프 밖 크기도 12가 아니라 13입니다. 글에 적힌 수가 아니라 그날 구한 수를 보세요 |
| 원천 둘이 멈췄습니다. `cd-issue-daily`와 `mmf-balance-daily` | `DB_FI`(사내 DB), 2026-11-13부터 | 상류가 멈춘 것이라 코드로 못 고칩니다. 채우는 쪽이 재개해야 합니다 |
| KTB-Refresh는 단말 로그인이 필요합니다 | `01_research/ktb-ta-lane`(이 저장소 밖) | 스크립트는 고쳤고 실행됩니다. 남은 실패는 벤더 단말에 로그인해 Excel 애드인이 뜨는 것 하나입니다 |
| `econ_calendar.csv`는 안 담았습니다 | `raven/apps/web/data/calendar/`에 없습니다 | 상업 벤더(investing)에서 긁은 것이라 공개 저장소에 못 싣습니다. 그 칸은 비고 그 테스트는 이유를 말하며 건너뜁니다 |
| `SauronMorningBake`의 둘째 동작을 뺐습니다 | 예약 작업(이 저장소 밖). 그 스크립트는 `rateslab`의 `momentum-honest-2026-12-08` 브랜치 `backend/scripts/forward_ledger_step.ps1`(`d6a66891`) 에만 있습니다 | 그 파일이 디스크에 없는데 작업이 매일 불렀고, 결과는 0x0 초록이라 조용했습니다. 파일은 안 가져왔습니다. 그 브랜치는 제품 절반이 기준수(+9.46억, 1.38, −6.86억)를 바꾸므로 통째로 못 들입니다. 되살리려면 그 파일 하나만 떼어 와야 하고 그건 사람이 가를 일입니다. 2026-12-15에 동작만 뺐고 첫째 동작과 07:20 트리거는 그대로입니다. 정의 백업은 `backup/schedtask/SauronMorningBake_2026-12-15.xml` 입니다 |
| Huginn 채팅은 꺼진 채로 넘어갑니다 | 환경 변수 `ANTHROPIC_API_KEY` | 오너 결정 2026-12-16으로 이 키는 신청하지 않습니다. 남은 작업이 아니라 정해진 상태입니다. 화면이 200으로 응답하고 설정되지 않았다고 적습니다. 나중에 쓰기로 정하면 그때 넣습니다. **2026-12-18 고침**: 그날 아침 Huginn 백엔드 `:8380`이 **자신이 안 떴습니다**. `huginn/config.py`가 이 키를 DB 자격과 똑같이 필수로 세어 import 시각에 터졌기 때문입니다. 12-16 기준이 이 주소를 200으로 적은 것은 키를 지우기 전에 뜬 프로세스가 실행되고 있었기 때문이고, 재부팅이 그것을 드러냈습니다. 키를 되돌리지 않고 **없어도 뜨게** 고쳤습니다. 서버는 200으로 답하며 키가 없다고 적고, `/api/ask`만 화면과 같은 문장으로 503을 돌려줍니다. 상류는 한 번도 안 부릅니다. 자세한 것은 `docs/HANDOVER.md`의 `:8380` 절입니다 |
| 카드 안 스크롤의 뿌리를 구했습니다. 진단만 했고 배치는 한 줄도 안 고쳤습니다 | `rateslab/src/table/InstrumentTable.tsx:682`. 그 아래는 CDS `@coinbase/cds-web/esm/tables/Table.css`의 `.tableContainerCss{overflow:auto;height:var(--table-height)}` | 카드가 구한 픽셀을 표의 창으로 먹이므로, 줄이 그보다 많으면 `scrollHeight > clientHeight`가 상수가 됩니다. 실측 2026-12-16에 실패한 줄의 선택자가 전부 `div.tableContainerCss-...` 였습니다. 면 58개 곱하기 배색 둘, 곧 칸 116개 가운데 실패는 한 규칙이 아니라 세 집안에서 납니다. 첫째는 위 CDS 표이고 높이를 먹이는 자리가 셋입니다(`src/app/page.tsx:853`, `src/ui/OverviewColumns.tsx:110`, `src/app/scale/page.tsx:72`). 둘째는 손으로 짠 순위·행렬 표로 `src/theme/type.css:2223`의 `.sr-rv-rank-scroll{position:absolute;inset:0;overflow:auto}` 이고 부르는 자리가 일곱입니다. 셋째는 북 보유 몸통 셋입니다(`src/pm/book/RvHoldings.tsx:188`, `MrHoldings.tsx:105`, `MomHoldings.tsx:197`). 첫째와 둘째만으로 칸 74 입니다. 안 걸리는 나머지는 높이를 안 받는 통이라 `overflow:auto` 여도 안 넘칩니다 |
| 그 규칙을 지워서 고치는 길은 없습니다 | 같은 자리와 `rateslab/guards/` | 가상화가 그 높이를 요구하고(`InstrumentTable.tsx:186-196`의 `useScrollElement`가 첫 `overflow:auto` 조상을 찾습니다) 가드 여섯이 그 통을 요구합니다. `guards/rv-analysis.test.tsx:373,374`와 `guards/mr-book.test.ts:100`과 `guards/flow-demo.test.tsx:286`과 `guards/virtualization.test.tsx:76,113`(없으면 줄이 하나도 안 그려집니다)과 `guards/theta-column.test.tsx:160`과 `guards/hover-preview.test.tsx:74`와 `guards/roving-tabindex.test.tsx:79` 입니다. 그래서 고칠 길은 통을 없애는 것이 아니라 내용이 들어가게 하는 것입니다. `guards/ruler-glance.test.ts:161`이 `overflow:auto` 지만 안 넘치는 통은 결함이 아니라고 이미 적어 두었습니다. 제안은 이렇습니다. `useFillHeight`가 주는 높이를 카드가 다 주게 하고, 1920×911에서도 안 들어가는 섹션은 보이는 줄 수와 모자란 px를 수로 올려 목록을 줄일지 쪽을 나눌지 구르게 둘지를 오너가 고르게 합니다. 주의할 것은 높이를 늘리면 `guards/spacing-scale.test.ts`의 천장이 먼저 실패한다는 점입니다. 그 상수는 **303줄**의 `BOOK_INLINE_CEILING`이고 지금 값은 **52**입니다. 2026-12-09에 54에서 내려 적었으므로 여유가 그만큼 더 줄었습니다 |
| 툴팁이 정말 없는 그림 셋 | `raven/`, `curve/factor`와 `curve/curve`의 `svg 700x128`(같은 부품), `orderbook`의 `svg 528x289` | 검사기가 한 그림을 여러 번 세던 것은 2026-12-17에 고쳤습니다(`b3faea0a`). 그림 201 중 86이 아니라 **그림 48 중 3**입니다. 줄어든 몫은 결함이 사라진 것이 아니라 같은 그림을 두 번 세던 것입니다(맨 `canvas` 하나에 위젯 캔버스 여럿, 그리고 `role="img"` 상자와 그 안의 `.tv-lightweight-charts`). 화면별로 두 보고서를 대사했고 그림이 0이 된 화면은 없습니다. 남은 셋은 진짜이고 `RAVEN_CHECKS.json`의 `chart-tooltip` 항목이 듭니다. 검사기에 남은 구멍 셋은 `raven/docs/HANDOVER.md`에 적었습니다 |
| 덤프 스크립트 24개가 아직 데스크 뿌리를 디렉터리 깊이로 찾습니다 | `raven/apps/web/scripts/dump_*.py`의 `ROOT = HERE.parents[4]` | `raven:check`의 `data` 단계는 2026-12-17에 고쳤습니다(`68c644b7`와 `72286da6`). 그 단계가 부르는 `tools/check_d4_sources.py`는 이제 `ARGUS_PROJECT_DIR`을 먼저 보고 없으면 깊이로 물러섭니다. `check_freshness._data_root()`와 같은 규약입니다. 데스크 뿌리 밖 워크트리에서 앞서는 `IndexError`로 아예 실행되지 못했고, 뒤에는 실패 0에 구하지 못한 것 0입니다. 남은 것은 덤프 스크립트 쪽인데 `apps/web`의 `lib/` 밖은 오너 결정 2026-12-08으로 읽기 전용이고 `raven_scope.py`가 막습니다. 막힌 것은 우회하지 않고 적습니다. 예약 덤프는 데스크 뿌리 안에서 실행되므로 거기서는 깊이 셈이 맞습니다 |
| `viewport911`의 '새 실패'는 같은 나무에서 다시 구해야 판정이 되는 항목 | `rateslab/measure/viewport911.mjs`, 그리고 그 검사기를 부르는 `scripts/gate.mjs` | 실측 2026-12-16. 고친 나무와 기준선을 견주니 '새 실패'가 17개 나왔는데, 같은 나무를 한 번 더 구하니 17개가 전부 통과했습니다. 장중에는 줄 수와 칸 내용이 바뀌어 `가림` · `세로 잘림` · `바닥 여유` 같은 잣대가 실행마다 흔들립니다. 그 가운데 둘은 아예 '배색을 dark로 못 맞췄' 였습니다. 즉 재기에 실패한 것이지 결함이 아닙니다. 그래서 규약을 글로 둡니다. 차집합에서 새 실패가 나오면 고친 나무에서 한 번 더 구해 그 자리가 또 실패하는지 보고, 다시 구해 통과하면 결함으로 세지 않습니다. 검사기는 안 고칩니다. 문턱을 올리거나 잣대를 빼면 진짜 결함까지 같이 사라지기 때문입니다. 재현 명령은 `SAURON_ONLY`로 그 면만 추려 다시 실행하는 것입니다 |
| 조사 짝 검사가 숫자 뒤만 봅니다 | `rateslab/tools/ko_check.py`와 `raven/tools/ko_check.py`의 `MISMATCH` | 한글 음절 뒤까지 보게 두었더니 88건이 전부 거짓 실패였습니다. 이유와 실측은 `docs/HANDOVER.md`에 있습니다. 형태소 분석기를 들이면 한글 뒤까지 넓힙니다. 코드에 `shortcut:`으로 적어 두었습니다 |
| 덤프 한 바퀴를 실제로 끝까지 본 기록이 없습니다 | `raven/apps/web/scripts/dump_all.py --write --morning` | 2026-12-18 아침 바퀴는 격리 44.7 GB를 지우기 **전**인 08:45~08:56에 돌았습니다(성공 36 · 실패 1). 지운 **뒤**에 `--force`로 다시 돌렸으나 15:00 동결까지 끝나지 않았습니다. 끝내는 길은 그 한 줄을 다시 실행하고 마지막 줄의 '성공 36 · 실패 1' 을 보는 것입니다. 실패 하나는 `scan_intraday`의 벤더 쪽이고 우리 것이 아닙니다. 예약 작업이 월요일 08:45에 같은 줄을 스스로 돌리므로 그때 `diag` 로그를 봐도 됩니다 |
| 게이트 과녁 워크트리가 없어져 테스트 하나가 건너뜁니다 | `raven/tools/tests/test_clean_caches_keeps_served_trees.py` | `02_apps/argus-muninn-l2`(`:3852`)를 2026-12-18에 격리와 함께 지웠습니다. 없는 트리에는 지킬 `.next`가 없으므로 그 못은 **트리가 없을 때만** 건너뜁니다(돌아오면 다시 요구합니다). 끝내는 길은 그 워크트리를 다시 만들거나, 안 쓰기로 정했으면 `clean_caches.py`의 `LIVE_TREE_NAMES`에서 그 이름을 빼는 것입니다 |
| Vercel에서 Instant Rollback을 한 번 쓰면 그 뒤 새 배포에 프로덕션 도메인이 자동으로 안 붙습니다 | Vercel 프로젝트 `rateslab` | 2026-12-16에 한 번 되돌렸다가 다시 승격했습니다. 다음 배포가 자동으로 공개 주소를 받지 못하면 프로젝트 설정에서 자동 할당을 다시 켜거나 그 배포를 손으로 승격합니다. 명령은 `vercel promote <배포 주소> --yes`입니다 |

위 둘은 **2026-12-18 오너 결정으로 열린 채 넘어갑니다.** 진단과 수는 그 줄에 적힌
그대로이고 더 보태지 않았습니다. 고치는 길이 제품 결정에서 끝나기 때문입니다.
Rateslab 쪽은 카드에 높이를 더 준다고 닫히지 않습니다(`포워드`가 692px 통에
+7,830px 모자랍니다). Raven 쪽은 `ChgCell` 배선과 `--fail`을 **붙여서** 해야 합니다.

공개 안전 스캔에서 0이 아닌 두 줄의 분류는 `docs/HANDOVER.md`에 있습니다.

## 저장소에서 제외한 항목

공개 저장소라서 뺐습니다. 자세히는 각 폴더 README의 같은 절에 있습니다.

- 자료와 산출물. 벤더 단말 수기 export, MySQL에서 뜬 시장 시계열, 데스크의 포지션과
  손익 데이터, Raven의 스냅샷 JSON, 측정 스크린샷 1,018장. 전부 다시 만들 수 있거나
  사내 자료입니다.
- 자격증명과 내부 주소. API 키, 비밀번호, 사내 호스트 이름, Tailscale 이름, 개인 PC
  경로를 뺐거나 `<mysql-host>`, `<machine>.<tailnet>.ts.net`, `<repo-root>`,
  `<user>` 표시자로 바꿨습니다.
- 문서와 코드에 남은 `infomax.*`, `infomax_API.*`, `imx_data.*`, `<dbname>.*`,
  `인포맥스소분류` 같은 이름은 데이터베이스 스키마와 표와 열 이름입니다. 코드가 그
  이름으로 질의하기 때문에 남겼습니다. 접속 주소가 없으므로 이름만으로는 아무 데도
  닿지 않습니다. 남은 자리는 `SCHEMA_NAME_SITES.md`에 `file:line`으로 있습니다.
- 값이 든 파일은 하나도 없습니다. `.env.example`만 있고 값은 비었거나
  `example.com` 같은 표시자입니다.
- `.secrets.baseline`은 `detect-secrets`의 기준선입니다. 걸린 것은 전부 lock
  파일의 무결성 해시와 내용 지문(코드와 스냅샷의 sha256)이고 자격증명이 아닙니다.
  확인은 `detect-secrets scan --baseline .secrets.baseline` 입니다.

## 문서가 어디 있나

- `rateslab/README.md`와 `raven/README.md`. 실행, 환경 변수, 게이트, 실패한 것
- `docs/HANDOVER.md`. 왜 이렇게 되어 있는지와 지나온 기록
- `rateslab/docs/STYLE.md`와 `raven/docs/STYLE.md`. 화면과 문서의 글 규약
- `rateslab/PRODUCT.md`. 누구를 위한 화면인지
- `rateslab/DATA.md`, `rateslab/BACKEND.md`, `rateslab/API.md`. 어떤 표에서 무엇이 오는지
- `rateslab/DECISIONS.md`, `rateslab/CANON-screen-and-rules.md`. 화면이 지키는 규약
- `raven/docs/OWNER_RULES.md`. Raven의 오너 규칙과 탭별 결정. 만들기 전에 읽습니다
- `raven/STATE.md`, `raven/docs/INTEGRATION.md`. 지금 상태와 여럿이 같이 일할 때의 정본
- `*/HANDOFF*.md`, `*/REPORT*.md`, `*/HANDOVER*.md`. 날짜별 작업 기록
