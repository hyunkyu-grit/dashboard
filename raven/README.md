# raven (argus)

원화 FICC 데스크 화면입니다. 제출 제품은 `apps/web-astryx` 이고, Astryx 디자인
시스템으로 다시 만든 Next.js 앱입니다. Huginn 채팅과 Muninn 자료를 한 자리에서
봅니다.

하루를 여는 화면(HOME)에서 시작해 커브(CURVE), 수급(FLOW), 발행 캘린더(CAL),
해외(GLOBAL), FICC, 종목 훑기(SCAN) 로 갑니다. 첫 화면은 `/` 이고 `/home/now`
로 넘어갑니다. 탭 주소는 메뉴 이름이 아니라 `app/(shell)/`의 폴더 이름입니다
(`/flow/recap`, `/macro/global`, `/fx/commodity`, `/scan/mr` 처럼). `/curve` 나
`/global`을 그대로 치면 404 입니다. 수는 하나도 화면에서 만들지
않습니다. 밤사이 스냅샷이 사내 MariaDB와 공개 API를 읽어
`apps/web/public/data/*.json`으로 생성하고, 화면은 그 파일을 읽어 옮겨 적기만 합니다.
그래서 스냅샷을 실행하지 않으면 화면은 뜨는데 표가 빕니다. 200 OK 인 채로이고
오류 메시지는 없습니다.

Huginn은 그 위에 얹힌 채팅입니다. 트레이더가 한국어로 묻고, 등록된 표에서만 수를
가져와 출처와 기준일을 붙여 답합니다.

이 폴더는 `argus` 저장소의 커밋 `fa538661` 한 그루를 떠 온 것입니다. 히스토리는 안
따라왔습니다. 왜 이렇게 되어 있는지와 지나온 기록은 저장소 루트의
`docs/HANDOVER.md`에 있습니다. 화면과 문서의 글 규약은 `docs/STYLE.md` 입니다.

## 요구 사항

| | 판 | 확인 |
|---|---|---|
| Node | 20.19 이상 (`package.json`의 `engines`) | `node -v` |
| pnpm | 11.10.0 (`packageManager`가 못박습니다) | `corepack enable` 이면 알아서 맞춥니다 |
| Python | 3.11 이상 | `python -V` |
| Git | 아무 최신판 | |

`npm i`를 쓰지 마세요. 이 저장소는 pnpm이 관리하고 `.npmrc`가
`node-linker=hoisted`를 켭니다. 윈도에서 심링크 `node_modules`가 `standalone` 빌드
때 EPERM으로 죽는 계정이 있습니다. `engine-strict=true` 라 판이 안 맞으면 경고가
아니라 실패합니다. 일부러 그렇게 뒀습니다.

스냅샷과 Huginn은 사내 MariaDB를 읽습니다. 그 서버는 사내망이나 Tailscale 안에서만
닿습니다. 공개 인터넷에서는 안 닿고, 이 저장소에는 주소도 자격증명도 없습니다.

- 읽는 스키마는 `<dbname>`, `infomax`, `infomax_API`, `imx_data`, `bbg_data` 입니다.
- 읽기 전용입니다. 리더(`dbro`)가 `SELECT`, `SHOW`, `DESCRIBE`, `EXPLAIN`, `WITH`로
  시작하지 않는 문장을 거부하고, 모든 연결을 `SET SESSION TRANSACTION READ ONLY`로
  엽니다.
- 공개 API도 씁니다. 한국은행 ECOS와 FRED와 각국 중앙은행입니다. 바깥으로 나가는
  길이 필요합니다.

공개 레지스트리에 없는 의존성이 셋 있습니다.

| 무엇 | 어디서 | 새 PC가 할 일 |
|---|---|---|
| `dbro`와 `keys`(파이썬 모듈 둘) | 이 저장소 밖, 데스크의 `03_data/collect/` | 스냅샷 스크립트가 `import dbro`로 부릅니다. 그 폴더를 `PYTHONPATH`에 넣거나, 같은 이름으로 읽기 전용 리더를 만들어 넣어야 합니다. `dbro.py`는 85줄이고 `BW_MYSQL_*`를 환경에서만 읽습니다 |
| `ktbta` | 이 저장소 밖, 데스크의 `01_research/ktb-ta-lane/` | `scan_ta` 스냅샷이 `ktbta.p2_indicators`를 부릅니다. 없으면 그 스냅샷 한 종류가 `ModuleNotFoundError`로 죽습니다 |
| `ta_classic` | 이 저장소 밖, 데스크의 `01_research/ktb-macro-ta/` | 같은 `scan_ta` 스냅샷이 지표 여섯과 사전등록 칩 일곱을 거기서 읽습니다 |

Astryx(`@astryxdesign/core`, `@astryxdesign/theme-neutral`, `@astryxdesign/cli`,
0.7.16)는 공개 npm에 있습니다(MIT). 사설 레지스트리가 필요하지 않고 `pnpm install`
이 그냥 받아 옵니다.

## 환경 변수

이름만 적습니다. 값은 이 저장소 어디에도 없습니다. 데스크 PC 에서는 사용자 환경
변수로 들어 있습니다.

| 이름 | 누가 읽나 | 없으면 |
|---|---|---|
| `BW_MYSQL_HOST` `BW_MYSQL_PORT` `BW_MYSQL_USER` `BW_MYSQL_PASSWORD` `BW_MYSQL_DB` | 스냅샷 스크립트(`dbro`) | 첫 연결에서 `MissingCredentials`로 죽습니다. 기본값으로 때우지 않습니다 |
| `HUGINN_DB_HOST` `HUGINN_DB_PORT` `HUGINN_DB_USER` `HUGINN_DB_PASSWORD` `HUGINN_DB_NAME` | `huginn-server` | 채팅이 수를 못 가져옵니다 |
| `ANTHROPIC_API_KEY` | `huginn-server` | 채팅이 모델을 못 부릅니다 |
| `RAVEN_AUTH_BYPASS` `AUTH_SECRET` `RAVEN_OPEN_ACCESS` `RAVEN_HUGINN_BASE` | `apps/web-astryx/.env.local` | 넷이 없으면 모든 화면이 307 이고 검사기가 로그인 화면을 검사합니다. `RAVEN_AUTH_BYPASS=1`은 개발 전용이라 공개 배포에 켜 두지 마세요 |
| `RAVEN_APP_ORIGINS` | `apps/web-astryx/.env.local` | 프록시 주소가 없으면 Huginn 대화가 403으로 끊깁니다 |
| `AUTH_SECRET` | 같은 파일 | 루프백 개발에서 `RAVEN_AUTH_BYPASS=1` 이면 아무 문자열이어도 됩니다. `landing/`과 세션을 나눌 때만 그쪽과 같은 값이어야 하는데, `landing/.env.local`은 커밋하지 않으므로 그 값은 데스크에서 받습니다 |
| `ARGUS_PROJECT_DIR` | 화면과 스냅샷 | 저장소 밖 자료의 뿌리입니다. 저장소가 `<Project>/02_apps/<이름>` 밖에 있으면 반드시 줘야 합니다. 없으면 `ConfigError: 리포 밖 자료의 뿌리를 못 찾았다`로 화면이 500이 됩니다(실측 2026-12-14, 화면 열 개) |
| `ARGUS_V2_BASE` | `:8200`을 읽는 스냅샷 여덟 | Rateslab 백엔드 주소입니다. 기본은 `http://127.0.0.1:8200` 이고, 그 포트가 남의 세션 백엔드면 스냅샷이 남의 수를 생성합니다. 제 백엔드를 띄웠으면 그 주소를 줍니다 |

`huginn-server/.env`와 `landing/.env.local`은 커밋하지 않습니다(`.gitignore`가 두
겹으로 막습니다). 틀만 `.env.example`에 있습니다.

## 설치와 실행

```sh
corepack enable
pnpm install --frozen-lockfile
```

Huginn은 제 venv를 따로 씁니다. 이 레인 env에 `langgraph`를 넣지 않기로
했습니다.

```powershell
cd huginn-server
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

### 자료 적재를 먼저, 그다음 화면

스냅샷은 37개인데 그냥 실행하면 36개가 실행됩니다. 37번째는
`today_card` 이고 `morning=True` 라 `--morning`을 줘야 실행됩니다. 출력의 첫 줄이
`덤프 36/37` 이라 적는 이유가 이것입니다. 종류는 넷이고 종류마다 저장소
밖에 기대는 것이 다릅니다.

| 종류 | 수 | 읽는 곳 | 갓 클론한 트리에서 |
|---|---|---|---|
| `sql` | 21 | 사내 MariaDB(`dbro`) | 실행됩니다. `PYTHONPATH`에 `03_data/collect`만 있으면 됩니다 |
| `parquet`, `bbg`, `sqlite` | 9 | 데스크의 다른 레인 파일. `03_data/collect/store_clean/*.parquet`, `03_data/collect/out/*.csv`, `krw-crs/out/*.parquet`, `imx-brief`의 `research.db`, `rawdata` 금통위 원장 | 그 레인이 제자리에 있어야 실행됩니다 |
| `http` | 7 | Rateslab 백엔드가 다 생성한 뒤. `:8200`. `v2_cache`, `risk`, `risk_factor`, `momentum_sleeve`, `mr_plan`, `today_card`, `sleeve_inputs` | Rateslab이 떠 있어야 실행됩니다 |

`ARGUS_PROJECT_DIR`은 화면 쪽만 고칩니다. `parquet`과 `bbg`와 `sqlite`
종류 아홉은 그 변수를 안 보고 `parents[4]`를 그대로 쓰므로, 저장소를 데스크
자리 밖에 두었다면 정션이 필수입니다. 변수를 다 채워도 그 아홉은 빕니다.

자리를 글자로 세지 않고 디렉터리 깊이로 셉니다. 스크립트가 `ROOT = HERE.parents[4]`로 데스크
루트를 짚습니다. 저장소가 `<Project>/02_apps/<이름>`에 있다고 전제합니다. 딴 데
클론하면 `ROOT`가 엉뚱한 곳을 가리키고 `03_data`를 못 찾습니다(실측 2026-12-14:
`D:\handover\fresh\raven`에서 `ROOT`가 `D:\handover\fresh`가 됐습니다).

둘 중 하나로 맞춥니다.

1. 저장소를 `<Project>/02_apps/` 아래 둡니다. 데스크의 원래 자리입니다.
2. 클론 옆에 정션을 만듭니다. `dashboard` 저장소 안에서 돌릴 때는 `raven/`이
   한 칸 아래라 `parents[4]`가 클론의 부모 디렉터리로 떨어집니다. 그래서
   정션은 클론이 아니라 그 부모에 걸고, `03_data`와 `02_apps`를 둘 다
   겁니다(`02_apps`는 `news` 종류가 `imx-brief`의 `research.db`를 찾습니다).
   `mklink /J <클론의 부모>\03_data "<Project>\03_data"`
   `mklink /J <클론의 부모>\02_apps "<Project>\02_apps"`

백엔드가 떠 있는 것과 다 생성한 것은 다릅니다. 막 띄운 직후에 `http` 종류를
실행하면 `mr_plan`이 '저쪽이 아직 생성 중이다 · 쓰지 않는다'로 떨어집니다.
`forwards`와 `surface` 캐시가 찰 때까지 몇 분 기다린 뒤 실행합니다.

`sleeve_inputs`는 `public/data` 밖에도 씁니다(`03_data` 세 레인). 남의 레인에 쓰고
싶지 않으면 그 단계를 빼세요.

```sh
# 무엇을 어떤 순서로 돌릴지 찍어만 봅니다. 안 돕니다
python apps/web/scripts/dump_all.py

# 창고(MariaDB)만. :8200 도 남의 레인도 안 건드립니다
python apps/web/scripts/dump_all.py --write --kind sql

# 실제로 굽습니다
python apps/web/scripts/dump_all.py --write

# 새 앱이 같은 파일을 보게 정션을 만듭니다 (한 번만)
python apps/web-astryx/tools/link_data.py
python apps/web-astryx/tools/link_data.py --check   # rc 1 이면 안 만들어졌습니다
```

`link_data.py`를 빼먹으면 화면이 200으로 뜨는데 표가 빕니다. 자료 모듈 일부가
스냅샷을 `process.cwd()` 기준으로 읽어서, `apps/web-astryx`에서 띄우면 제 빈
`public/data`를 보기 때문입니다. 셈 코드를 안 고치고 같은 파일을 가리키는 것이 이
도구입니다.

`apps/web/public/data/`는 추적하지 않습니다(`.gitignore`). 스냅샷이 쓰는 자리이고
다시 실행하면 됩니다. 그래서 갓 클론한 트리에는 자료가 하나도 없습니다.

### 띄우기

```sh
pnpm --filter @raven/web-astryx dev     # 제품 :3179
pnpm --filter @raven/web-astryx build
pnpm --filter @raven/web-astryx start   # :3179
```

```powershell
cd huginn-server; .\start.ps1           # 127.0.0.1 만 듣습니다
```

- 포트를 바꾸려면 `--port`를 줍니다. 한 워크트리에 한 포트가 이 저장소의
  규율입니다(`tools/target.py`가 그 주소의 정본입니다). 둘이 같은 포트를 쓰면
  검사기가 남의 트리를 검사하고 그 수를 제 결과라고 적습니다. 실제로 그렇게 세 번
  틀렸습니다.
- `apps/web`(옛 ARGUS UI)은 `pnpm dev`로 `:3177`에 뜹니다. 제품이 아니라 공유 자료
  층(`apps/web/lib/`)을 들고 있어서 남아 있습니다. 포트를 바꾸지 마세요. 3000과
  3100은 같은 폴더의 `landing/`이 씁니다.
- `:3178` 프로덕션 작업은 실행되지 않습니다(2026-11-03부터 Disabled).
  `register_prod_task.ps1`과 `ARGUS_DIST=.next-prod`는 죽은 배선입니다.

### Huginn은 뼈대로 넘어갑니다

오너가 Anthropic API 키를 일부러 폐기했고 다시 넣지 않습니다(2026-12-14). 코드와
화면과 서버는 그대로 있고 API 키만 없습니다.

- API 키가 없어도 앱은 뜹니다. `/huginn`은 200으로 뜨고 API 키가 설정되지
  않았다고 평범하게 적습니다. 터지지 않습니다(실측 2026-12-14).
- BFF(`app/api/huginn/[...path]/route.ts`)가 upstream을 부르지도 않고 그 사실을
  돌려줍니다. `{"error":"api_key_not_set","envVar":"ANTHROPIC_API_KEY"}` 이고 HTTP
  503 입니다.
- 서버가 죽었다(`upstream_unreachable`, 502)와 다른 사실입니다. 화면이 두 경우를
  다른 문장으로 적습니다. 뭉뚱그리면 다음 사람이 없는 서버를 띄우려고 한나절을 씁니다.
- 켜려면 환경 변수 `ANTHROPIC_API_KEY`를 넣고 `huginn-server`를 띄웁니다. API 키는
  이 저장소 어디에도 없고 적지 않습니다.
- `huginn-server` 자체는 `.env`가 없으면 import 시각에 죽습니다(`huginn/config.py`).
  그래서 API 키 없이 인계된 상태에서는 그 서버를 안 띄우는 것이 정상이고, 위 화면
  상태가 그 사실을 말합니다.

### 공개 주소 `raven-trading-system.vercel.app`

코드 사본이 아닙니다. 빈 Vercel 프로젝트가 요청을 Tailscale Funnel로 넘기기만
합니다. 코드와 함수와 자료가 Vercel에 하나도 없고, 이 PC가 꺼지면 그 주소도 안
뜹니다.

인계하는 사람의 계정이라 2026-12-21에 닫습니다. 자기 계정으로 다시 여는
법은 저장소 루트 README의 '처음 받는 사람이 할 일'에 있습니다.

| 물음 | 답 |
|---|---|
| 어떻게 배포되나 | 손으로 CLI 입니다. `serve/tunnel` 워크트리의 `deploy/vercel-front-door/`에서 `npx vercel --prod`를 돌립니다. 자동 배포와 깃 연동과 예약 작업은 없습니다 |
| 어느 커밋에서 | 아무 커밋도 아닙니다. 올라가는 것은 `vercel.json`과 404 한 장뿐이라 Raven 커밋과 안 묶입니다 |
| 언제 다시 배포하나 | `vercel.json`을 고쳤거나 Funnel 호스트 이름이 바뀐 때만입니다. Raven을 고친 날에는 할 일이 없습니다 |
| 폴백 주소 | `raven-ten-theta.vercel.app`을 살려 둡니다 |

`vercel.json`의 규칙 순서가 전부입니다. Raven이 `/`에 있어 마지막 규칙이 모든 길을
먹으므로 차단 목록(`/v2`, `/kbond`)이 위에 있어야 합니다. Funnel에 서비스를 하나 더
붙이는 날 그 파일을 같이 고쳐야 합니다. 이 프록시 주소가
`apps/web-astryx/.env.local`의 `RAVEN_APP_ORIGINS`에 있어야 Huginn 대화가 실행됩니다.
낯선 `Origin`의 `/api/*`는 403으로 끊깁니다.

이 인계는 그 주소에 배포하지 않았고 설정도 안 건드렸습니다.

### `dashboard` 저장소 안에서 돌릴 때

`raven/`은 제 저장소가 아니라 `dashboard`의 하위 폴더입니다. 그래서 git 최상위를
묻는 도구들이 한 칸 위를 가리킵니다. `tools/target.py`와 `tools/devstart.py`가
워크트리를 `dashboard` 루트로 보고 `apps/web-astryx`를 못 찾습니다. 그럴 땐 포트를
손으로 고르고 직접 띄웁니다.

```sh
ARGUS_PROJECT_DIR=<데스크 루트> pnpm --filter @raven/web-astryx dev --port 3185
```

## 테스트

```sh
pnpm --filter @raven/web-astryx typecheck   # tsc --noEmit, 실측 7초
pnpm test                                   # vitest. 이 저장소의 단위 테스트
pnpm lint                                   # biome (포매터는 꺼져 있습니다)
python -m pytest tools/tests                # 도구 테스트
pnpm raven:check                            # 전체 검사를 한 번에 실행하고 통과 여부를 알려 줍니다
pnpm raven:check --list                     # 무엇을 돌리고 무엇을 안 검사하는지
python tools/ko_check.py tree .             # 글 규약
python tools/ko_check.py selftest .         # 심은 결함에 빨개지나
git config core.hooksPath .githooks         # 새 클론에서 한 번
```

마지막 한 줄이 훅 둘을 같이 켭니다. `commit-msg`는 커밋 메시지를 보고,
`pre-commit`은 스냅샷과 코드를 한 커밋에 섞는 것을 막습니다. 2026-12-15
전에는 `python tools/check_commit_scope.py --install`로 깔았는데, 그 훅이
`.githooks/`로 옮겨 가서 이제 그 명령은 필요하지 않습니다.

`pnpm raven:check`는 지휘자입니다(`tools/raven_check.py`). 스스로 아무것도 검사하지
않고 이미 있는 검사기들을 실행합니다. typecheck, vitest, `tools/tests`, `next build`,
`check_screens`, `check_scroll`, `check_wrap`, `check_tip --sweep`,
`check_d4_sources`(수와 MySQL 대사), `check_freshness`, `shots1920` 입니다.

- 결과는 `raven/reports/check-<때>.json`에 남습니다.
- rc 2는 구하지 못했다는 뜻이고 rc 1은 실패입니다. 둘을 섞지 마세요. 실행되지
  않은 검사는 증거가 아닙니다.
- 브라우저 검사는 dev 서버가 떠 있어야 하고 한 번에 한 일꾼만 브라우저를 씁니다.
- `--`를 넣지 마세요(`pnpm raven:check -- --list`). pnpm이 그대로 넘겨 argparse가
  거절합니다.

Huginn 쪽은 제 venv로 검사합니다. 이 레인 pytest는 `huginn-server`를 일부러
수집하지 않습니다. `langgraph`가 여기 없어서 아홉 파일이 import에서 죽고 수집
자체가 멈춥니다.

```powershell
huginn-server\.venv\Scripts\python -m pytest huginn-server
```

## 알려진 문제와 남은 작업

실측 2026-12-14, 이 커밋(`fa538661`)에서 데스크의 제자리(`<Project>/02_apps/`)에
워크트리를 두고 제 포트로 검사해서 아홉 중 여섯이 초록입니다.

| 단계 | rc | 이유 |
|---|---|---|
| `typecheck` | 0 | |
| `unit` (vitest 2,008) | 0 | |
| `tools-tests` (pytest 104) | 0 | |
| `build` | 0 | |
| `scroll` | 0 | 묶는 창에서 구르는 화면 0. 참고 창 경고 15는 게이트를 멈추지 않습니다 |
| `data` (수와 MySQL 대사) | 0 | 전부 초록 |
| `screens` | 1 | ORDERBOOK 화면에서 글자 하나가 잘립니다(날짜 칸). 이 저장소에서 유일하게 코드가 고쳐야 하는 실패입니다 |
| `wrap` | 1 | 접힌 칸 1. 검사기 스스로 새 실패 0 이라 적습니다. 래칫에 이미 있던 자리입니다 |
| `freshness` | 1 | 원천이 낡은 것이지 코드가 아닙니다. `ecos-103Y002`(75일), `cd-issue-daily`와 `mmf-balance-daily`(둘 다 2026-11-13에서 멈춤). 커밋으로 못 고칩니다 |

`raven:check`의 브라우저 단계는 지금 제 주소를 못 받습니다. `raven_check.py`는
`--base`를 줬을 때만 `RAVEN_MEASURE_BASE`를 export 하는데,
`apps/web-astryx/tools/check_screens.py`는 그 환경을 안 읽고 제 기본값
`http://127.0.0.1:3179`로 갑니다. 그래서 어느 워크트리에서 실행해도 `screens`는 공용
`:3179`를 검사합니다. 거기가 떠 있으면 경고 없이 남의 트리를 검사하고, 꺼져 있으면
`ERR_CONNECTION_REFUSED`로 죽습니다. 이 저장소 자신이 경고하는 바로 그 사고입니다.
고치기 전까지는 직접 부르는 것이 유일하게 믿을 수 있는 길입니다.

```sh
python apps/web-astryx/tools/check_screens.py --base http://127.0.0.1:<내포트> --sizes 1920x911,1920x1080
python tools/check_scroll.py --base http://127.0.0.1:<내포트> --app web-astryx
python tools/check_wrap.py   --base http://127.0.0.1:<내포트>
```

| 무엇 | 상태 | 이유 |
|---|---|---|
| `check_d4_sources`와 스냅샷을 읽는 모든 스크립트 | 사내망 밖에서는 못 검사합니다(rc 2) | 사내 MariaDB에 안 닿습니다. 실패가 아니라 구하지 못했다는 뜻입니다 |
| `huginn-server` 테스트 | 이 레인 `pytest`가 수집하지 않습니다 | 위 테스트 절에 있습니다. 의도된 것이고 테스트가 없는 것이 아닙니다. 지우지 마세요 |
| 전수 스크린샷 | 이 저장소에 없습니다 | 큰 이진 파일이라 뺐습니다. `measure/shots.py`로 다시 찍습니다 |
| `public/data/econ_gmd.json` | 만드는 것이 없습니다 | 스냅샷 37개 어디에도 없고 세션이 손으로 박아 둔 파일입니다. 없으면 `guards/econ-cells`와 `econ-series` 둘이 실패합니다. 새 PC는 데스크에서 파일을 받아야 합니다 |
| `momentum_sleeve` 스냅샷 | Rateslab 쪽 `backend/data/macro_themes_daily.csv`가 있어야 실행됩니다 | 그 파일은 아침 스냅샷 생성이 쓰는 것이라 공개 저장소에 없습니다. 없으면 `guards/sleeve*` 셋이 실패합니다 |

| 무엇 | 어디 | 왜 열려 있나 |
|---|---|---|
| Round 2 A2. `fx/commodity`가 빈 화면입니다 | `fx/_rows.ts`, `fx/_spec.ts` | 자료 탓이 아닙니다. `public/data/fx_bbg.json`은 807KB에 묶음 다섯이 멀쩡합니다. 줄 id와 스냅샷 `rows[].id`의 짝이 끊겼습니다. 고치려면 스물셋을 전수 대사해야 합니다 |
| Round 2 B의 나머지 12개 | 목록과 실측 수는 `raven/PROGRESS.md`의 Round 2 표 | B12(죽은 고랑)는 빈 패널 29 이고 B13은 화살표 504 라 `--fail`을 먼저 켜면 게이트가 멈춥니다. ChgCell의 `split`부터 봅니다. 수는 이미 재어 적어 뒀습니다 |
| Round 2 C. `check_gap`을 `data-panel-id` 없는 패널까지 | `tools/` | 넓히기 전에 심은 고랑에 실패하는지 먼저 봅니다. 새 발견은 backlog로 보냅니다. `KNOWN.json`에 넣지 않습니다 |
| `scan/mr` 접힌 칸 하나 | `scan/mr@1920x1080`, 칸 내용 `-26.17 · -21.05 · -27.44` | `wrap` 단계를 멈추는 유일한 것입니다(1440×810 에서는 참고 경고). `defn`도 `z`도 아닙니다. 세 수를 가운뎃점으로 잇는 자리를 찾으면 됩니다 |
| 테스트 하나가 막혀 있습니다 | `apps/web/guards/today-spec.test.ts:319` | 저장소 밖 `imx-brief/brief/ficc_morning.py`를 디렉터리 깊이로 찾습니다. 명제 자체는 참입니다. 생성기의 네 캡(`_s(20)`, `_s(88)`, `_arr(3,3,88)`, `_s(58)`)이 테스트가 기대하는 수와 글자 그대로 같습니다(손대사). `apps/web`의 `lib/` 밖은 읽기 전용이라 못 고쳤습니다 |
| `tools-tests`가 수집 단계에서 죽습니다 | `tools/tests/test_freshness_parity.py`, `test_golden_generator_parity.py` | `huginn-server/huginn/config.py`가 import 시각에 `.env`를 읽어 터집니다. 두 테스트는 제 맨 위에 DB와 망을 안 탄다고 적은 순수 함수 테스트입니다. 제안은 `_ENV`를 lazy로 바꾸는 것입니다 |
| 원천 둘이 멈췄습니다. `cd-issue-daily`와 `mmf-balance-daily` | `DB_FI`(사내 DB), 2026-11-13부터 | 상류입니다. 코드로 못 고칩니다. 채우는 쪽이 재개해야 `cal/bok`의 단기 자금이 다시 찹니다. 드는 항목은 `cal-bok-staleness-1` 입니다 |
| `econ_calendar.csv`는 안 담았습니다 | `apps/web/data/calendar/`에 없습니다. 나머지 여덟은 있습니다 | 상업 벤더(investing)에서 긁은 것이라 공개 저장소에 못 싣습니다. cal 경제지표 칸은 비고 그 테스트는 이유를 말하며 건너뜁니다. 데스크에서는 `ARGUS_PROJECT_DIR` 아래의 산 파일을 읽습니다 |
| `calendar_tab` 스냅샷이 rc 1 인데 파일은 씁니다 | `apps/web/scripts/` | `KeyError: 'minuteOnly'`로 떨어지면서 결과 파일을 남깁니다. 실패와 '썼다' 가 같이 나오므로 새로 받은 사람이 새 고장인지 못 가립니다 |
| `next dev`가 트리에 `AGENTS.md`를 씁니다 | `apps/web-astryx/` | 도구가 쓰는 것이고 gitignore 라 `git status`는 깨끗합니다. 지워도 됩니다 |
| Huginn은 API 키가 있어야 실행됩니다 | 환경 변수 `ANTHROPIC_API_KEY` | API 키를 일부러 폐기했습니다. 지금은 `/huginn`이 200으로 뜨고 설정되지 않았다고 적습니다. 넣고 `huginn-server`를 띄우면 켜집니다 |

## 저장소에서 제외한 항목

- 스냅샷과 측정 산출물. `apps/web/public/data/`(생성하는 자리)와 `diag/`와 `reports/`
  아래 스크린샷 1,018장(144MB). 전부 다시 만들 수 있고 PNG는 디프가 안 읽힙니다.
  글(`reports/*.md`)과 수 스냅샷(`*.json`)은 남겼습니다. 그건 증거입니다.
- 자격증명과 내부 주소. API 키, 비밀번호, 사내 호스트, Tailscale 이름, 개인 PC 경로를
  뺐거나 `<mysql-host>`, `<machine>.<tailnet>.ts.net`, `<user>` 같은 표시자로
  바꿨습니다.
- 남은 `infomax.*`, `infomax_API.*`, `imx_data.*`, `<dbname>.*`, `인포맥스소분류`는
  데이터베이스 스키마와 표와 열 이름이고 코드가 그 이름으로 질의합니다. 접속 주소가
  없으므로 이름만으로는 아무 데도 닿지 않습니다.

## 알아 둘 것

- 값 하나의 정의는 `apps/web/lib/registry.json` 한 곳입니다. 화면은 읽기만 합니다.
  TS는 `lib/registry.ts`, 파이썬은 `tools/registry.py`, 둘이 갈리는지
  `tools/check_registry_parity.py`가 셉니다(실제로 한 번 갈렸습니다).
- 자료가 없다를 적기 전에 DB를 다 보세요. `python tools/census_bbg.py`가
  먼저입니다. 2026-11-02에 세 세션이 없음을 적고 셋 다 틀렸습니다.
- 패널마다 제 기준일을 적고 기준일이 다른 패널끼리 빼지 않습니다.
- 말줄임은 금지입니다. `truncate`, `line-clamp`, `text-overflow`, `.slice()` 뒤에
  말줄임표를 붙이는 것 전부입니다.
- 만들기 전에 `docs/OWNER_RULES.md`를 읽습니다. 이 문서와 다르면 더 늦은 오너 결정이
  이깁니다.
