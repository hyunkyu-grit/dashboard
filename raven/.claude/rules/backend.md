---
paths: ["apps/api/**/*.py", "packages/**/*.py", "tools/*.py"]
---

# 백엔드 규약

## 흡수한 코드(`apps/api/legacy/`)

- **숫자를 바꾸지 않는다.** 함수 본문을 고치는 것은 범위 밖이다. 옮기고·감싸고·이름을 바꿀 뿐이다.
- 수락 기준은 레거시 `:8200` 과 Argus `:8210` 의 응답 **byte-diff 0**
  (`/api/wall/summary`·`/api/mr/board`·`/api/paper`).
- `engine_port.py`·`valuation_port.py` 는 동결 소스와 대조하는 테스트가 붙어 있다. 건드리면 빨개진다.
- `cache.SCHEMA_VERSION` 을 올리지 않는다 — 전 캐시 재굽기 + 정적 트리 불일치.

## 마운트가 아니라 라우터

- `app.mount()` 를 쓰지 않는다. 서브앱 lifespan 이 **안 돌고**(Starlette 규약) OpenAPI 가 둘로 갈려
  코드젠 입력이 둘이 된다. `include_router` 로 합치고 lifespan 은 `startup.install_all(app)` 이 재현한다.
- 그 순서는 load-bearing 이다: `curve_cache → schedule → calendar → df_cache → bond_roll provider
  → irsdata set_dataset → dev_marker`. 순서를 assert 로 고정해 둔다.

## DB

- 읽기 전용 두 겹: 정규식(`SELECT|SHOW|DESCRIBE|EXPLAIN|WITH` 만, 세미콜론 복문 거부) +
  연결마다 `SET SESSION TRANSACTION READ ONLY`. 풀은 `pool_pre_ping=True`(원격 MariaDB 는 유휴 연결이 죽는다).
- env `BW_MYSQL_*` 다섯, **기본값 없음**. 죽는 시점은 import 가 아니라 **첫 연결**이고 빈 변수 이름을 댄다.
- 할인 보간은 **`df_linear_rate`**(KRX 청산제도). `df()` 신규 사용 금지. **별칭 import 금지** —
  `as df` 로 받으면 캐시가 「설치됐다」고 보고하면서 아무것도 안 한다.
- 레벨만 보는 점검으로는 못 잡는다. 노드에서는 0.08bp 안으로 같고 갈리는 건 노드 **사이**다.

## 새 라우터

- 전부 `response_model` 을 붙인다. 레거시가 `-> dict` 인 것은 어쩔 수 없지만 새로 짓는 것은 아니다.
- `ORJSONResponse` 를 쓰지 않는다(FastAPI 0.131 에서 deprecated — pydantic-core 가 Rust 로 직렬화한다).
- 오래 걸리는 수집을 동기 라우트에 넣지 않는다. `collect_status.tasks()` 는 PowerShell 180초다 —
  라우터는 **캐시된 `status.json` 을 읽고** 재수집은 예약작업이 한다. 상황판이 상황판을 죽이면 안 된다.

## 경로

- 리포 밖을 읽고 쓰는 자리는 **설정 하나로 모은다**(`settings.py`). 다만 밖의 프로그램이 «쓰는» 자리는
  리포 밖을 가리키는 것이 맞다 — K-Bond 메신저 로그를 리포 안으로 옮겼다가 3영업일 책이 비었다.
  `Path.home()` + 환경변수 탈출구를 둔다.

## 검증

- 새 검사는 **심은 결함에 빨개지는지 먼저** 본다. 초록은 아무것도 증명하지 않는다.
- 「0 이다」로 통과하는 시험을 믿지 않는다 — 셀 대상이 비어서 0 일 수 있다.
- 이름으로 찾지 말고 **실패로 센 요소**를 집는다.
