# Huginn Server

Raven 의 AI 쪽. **대화 모드만** 있다 — 위원회 모드는 다음 판이다.
한 질문이 들어오면 라우터가 전문가 하나를 고르고, 그 전문가가 **결정론 도구**로 MySQL 을
읽어 답한다. **모델은 수를 만들지 않는다** — 그게 이 서버의 한 줄 요약이다.

Muninn(`:8200`)과 **다른 프로세스**다. 이 서버는 그쪽을 부르지 않는다(이번 판).

## 시작

```powershell
.\start.ps1
```

처음 한 번만:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

`.env` 가 필요하다(git 이 무시한다). 키 여섯:
`ANTHROPIC_API_KEY` · `HUGINN_DB_HOST` · `HUGINN_DB_PORT` · `HUGINN_DB_USER` ·
`HUGINN_DB_PASSWORD` · `HUGINN_DB_NAME`.
⚠ `BW_MYSQL_*` 를 **쓰지 않는다** — Huginn 은 데이터 엔지니어가 발급한 **읽기 전용**
계정으로만 붙는다.

첫 질문:

```bash
curl -N -X POST http://127.0.0.1:8380/api/ask \
  -H 'content-type: application/json' -H 'X-Raven-User: local' \
  -d '{"question":"최근 5영업일 주체별 국고 순매수를 테너별로 보여줘"}'
```

## 이 폴더의 지도

| 파일 | 하는 일 |
|---|---|
| `config.toml` | **모델 자 · 가격 · 상한 · 한도 · 포트. 다른 어디에도 안 적는다** |
| `huginn/config.py` | `config.toml` + `.env` 를 읽는 **문 하나**. `scrub()` 이 자격을 지운다 |
| `huginn/db.py` | MariaDB **읽기 전용** 리더(세 겹). `LIMIT` 과 20초 제한을 **도구가** 붙인다 |
| `huginn/sql/*.sql` | 도구의 질의. **왜 이 질의인가**가 각 파일 머리말에 있다 |
| `huginn/tools.py` | 도구 아홉 + **쓰지 않는 표** 거부 목록 |
| `huginn/llm.py` | Anthropic SDK **직접** 호출. 캐시 끊는 자리와 `usage` 를 우리가 든다 |
| `huginn/prompts/*.md` | 라우터 + 공통 + 전문가 넷. **SQL 이 없다** |
| `huginn/validate.py` | 출력 스키마 + **수 검사**(코드가 한다) |
| `huginn/graph.py` | LangGraph `StateGraph` 세 노드 |
| `huginn/app.py` | FastAPI. SSE |
| `huginn/ledger.py` | 토큰 원장과 상한 |
| `huginn/threads.py` | 대화 저장소 |
| `data/` | 원장·대화. **git 이 무시한다**(쓰는 자리) |

---

## 계약 — spec B5 · B7 · B9 를 여기 옮겨 적는다

★★★ 읽기 전용 패스의 스펙(B1~B12)은 **오너 지시로 채팅 답으로만** 나갔고 리포에
파일이 없다. 그래서 이 판이 구현한 부분을 여기 적는다 — 다음 사람이 채팅 없이 읽게.

### B5 — SSE 사건 갈래

`POST /api/ask` 는 `text/event-stream` 이다. `data:` 한 줄에 JSON 한 덩이.
15초마다 `: keepalive` 주석.

| `type` | 언제 | 화면이 하는 일 |
|---|---|---|
| `message.start` | 맨 처음 | 말풍선 자리를 만든다 |
| `route` | 전문가가 정해진 뒤 | 한 줄로 「누가 답하나」 |
| `tool.start` | 도구에 들어갈 때 | 도구 줄을 `running` 으로 |
| `tool.end` | 도구에서 나올 때 | `complete`/`error` + `durationMs` + `rows` + `absent[]` |
| `table` | 도구가 표를 냈을 때 | 조밀한 표(**Markdown 표 아님**) |
| `text.delta` | 생성 중 | 말풍선에 이어 쓴다 |
| `escalate` | 모델을 올렸을 때 | 「sonnet 으로 올렸다 — 까닭」 |
| `usage` | 호출마다 하나 | 꼬리에 모델·토큰·금액 |
| `error` | 못 고칠 때 · 수를 지웠을 때 | 그대로 보인다(`recoverable` 이면 답은 이어진다) |
| `sources` | 끝 직전 | 읽은 표·기준일·행수 + `gaps[]` |
| `message.end` | 끝 | 입력창을 다시 켠다 |

**오류 (HTTP, 스트림 전)**

| 경우 | 코드 | 몸 |
|---|---|---|
| 빈 질문 | 400 | `{"error":"empty_question"}` |
| 하루 상한 | 429 | `{"error":"daily_cap","used","cap","resetsAt"}` |
| 예산 소진 | 402 | `{"error":"budget_exhausted","spentUsd","capUsd"}` |
| DB 끊김 | 503 | `{"error":"db_down","detail"}` — **모델을 안 부른다** |
| 모델 자 없음 | 503 | `{"error":"model_missing","detail"}` |
| 위원회 | 501 | `{"error":"not_built"}` — **가짜 보고서를 주지 않는다** |

모델 거절(`stop_reason == 'refusal'`)은 SSE `error(code=refusal)` 로 나가고
**다른 모델로 다시 보내지 않는다.**

### B7 — 도구와 그 표 (실측 2026-11-24)

| 도구 | 표 | 행 | 기준일 |
|---|---|---|---|
| `freshness` | 아래 열 표의 날짜열 | — | — |
| `curve_level` | `<dbname>.mkt_irs_close` · `credit_matrix` | 2,693 · 20,292 | 2026-11-23 |
| `flow_investor` | `DB_FI(by ky).국고통안_주체별순매수(daily)` | 625,347 | 2026-11-23 |
| `flow_futures` | `infomax_API.check_fut_investor_daily` | 75,616 | 2026-11-23 |
| `auction_result` | `infomax_API.ktb_auction_result` | 2,211 | 2026-11-24 |
| `global_series` | `bbg_data.timeseries` | 297,337 | 2026-11-23 |
| `event_calendar` | `DB_FI(by ky).휴장일` + `ktb_auction_result` | 350 + | 휴장일은 **2026-10-09** |
| `schema_peek` | `information_schema.COLUMNS` | — | — |
| `sql_read` | 읽을 수 있는 아무 표(거부 목록 제외) | — | — |

**결과의 모양**: `{ok, data, source:{table, asof, rows, latencyMs}, absent:[{what, reason}]}`.
`null` 은 **「없다」**이고 0 이 아니다.
모델 맥락에는 **200줄**까지, UI 에는 **전체**(상한 5,000)가 `table` 사건으로 간다.

**다음 판**: `dv01` · `carry_roll` · `scenario_pnl` · 보유·대차 도구.

**쓰지 않는 표**는 `tools.py::DENY` 에 **까닭과 함께** 있다 — 그 목록이 없으면 다음
사람이 「자료가 있는데 왜 안 쓰나」를 또 조사한다(앞 세션들이 세 번 했다).

### B9 — 저장 자리

```
data/ledger/YYYY-MM.jsonl     한 모델 호출 한 줄
data/threads/<threadId>.json  한 대화 한 파일
data/threads_index.jsonl      목록이 읽는 **파생물**(틀리면 다시 만든다)
```

대화 스키마: `schemaVersion · threadId · source · project · user · startedAt ·
endedAt · title · tags · turns[] · dropped`.
지난 Claude Code 대화를 긁어 와도 **같은 스키마**로 들어온다(B9 의 요지).

---

## 돈

| 모델 | 입력 | 5분 캐시쓰기 | 캐시읽기 | 출력 |
|---|---|---|---|---|
| `claude-haiku-5-5` (≤100K) | 0.10 | 0.125 | **0.01** | 0.50 |
| `claude-haiku-5-5` (>100K) | 0.50 | 0.625 | **0.05** | 2.50 |
| `claude-sonnet-5-5` | 2.00 | 2.50 | **0.10** (0.05×) | 10.00 |

전부 공식 가격 페이지에서 확인했다(2026-11-24). UNVERIFIED 없음.
★ Haiku 5.5 는 **프롬프트 길이로 단가가 갈리고** 그 길이에 캐시 읽기·쓰기가 포함된다.
★ Sonnet 5.5 의 캐시 읽기는 **0.05×** 다 — 0.1× 로 적으면 두 배로 과대계상한다.

상한 [D5]: 하루 질문 **120**(KST) · 원장 합계 **190 USD** 에서 chat 거절.
아직 신원이 없어(web-astryx 에 인증 없음) **전역**이다.

## 검사가 **원리상 못 잡는 것** (2026-11-24, V6 이 찾았다)

`validate.check_numbers` 가 묻는 것은 **「그 수가 이 턴의 도구 결과에 있나」** 하나다.
그래서 **지어낸 수**는 잡지만 **눈으로 센 셈이 틀린 것**은 못 잡는다 — 고른 수 자체는
결과 안에 있기 때문이다.

실제로 한 번 났다: 커브 답이 「10영업일 최저는 11/10의 5.75bp」라 적었는데 그 창의 실제
최저는 **2.75bp(11/23)** 였고, 그것은 **같은 답이 두 문장 앞에서 적은 값**이었다.
5.75 는 11/10·11/11 에 실재하므로 검사는 조용했다.

- 막는 자: 프롬프트가 **최고·최저·평균·개수·순위를 눈으로 세지 말라**고 적는다.
  `SELECT MIN/MAX/AVG/COUNT` 로 물으면 그 수가 **자료로 들어와** 검사 범위 안에 든다.
  ⇒ 결함의 **종류를 옮겨서** 없앤다. 검사기를 똑똑하게 만드는 길은 말을 읽는 일이라
    이 판의 몫이 아니다.
- 재는 자: `prove_hand_check.py` — 라이브 답 하나의 SQL 을 **다시 돌려** 주장마다 센다.
  ⚠ 이것은 **사람이 돌리는 자**다. 게이트에 없다 — 과녁이 그날의 답이기 때문이다.

## 하지 않는 것

- 위원회 모드(분석가 넷 → 토론 → 트레이더 → 리스크 → PM) — 다음 판
- 쓰기. 어느 경로에도 INSERT/UPDATE/DDL 이 없다
- `BW_MYSQL_*` 자격
- 모델이 자를 못 찾았을 때 **다른 모델로 떨어지기**
