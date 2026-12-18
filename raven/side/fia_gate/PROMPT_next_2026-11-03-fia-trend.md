# 인계문 — FIA 추세 게이트 (T01) · 2026-11-03

**이 한 장이 시작점이고 자체완결이다.** 다른 문서를 먼저 읽지 않아도 된다.
적힌 사실은 **기계가 대사한다** — §0 의 0번을 먼저 돌려라.

> ★ 이 리포의 선례: 2026-10-30 에 인계문의 **사실 셋이 틀려 있었다**(「git 리포가
> 아니다」·없는 pid·통과 수). 그래서 이 문서는 **손으로 적은 수를 최소화**하고
> 나머지는 `tools/verify_trend_prompt.py` 에 넘긴다. **대사기는 문서를 고치지
> 않는다** — 빨개지면 사람이 본다.

---

## §0 먼저 할 것 — 순서대로

```
cd <repo-root>/side/fia_gate

python tools/verify_trend_prompt.py     # 0번. 이 문서가 책임지는 사실 대사
python -m pytest tests/ -qq             # ⚠ -q 가 아니라 -qq (addopts 에 이미 -q 가 있다)
python tools/verify_report.py           # FIA0 보고서 대사기
```

세 개가 다 초록이면 레인 상태가 인계문과 같다. 하나라도 빨개지면 **그것부터** 본다.

⛔ **판정일 전에 `out/T01_*` 를 열지 않는다.** §4 참조.

---

## §1 이 레인이 무엇인가 (세 줄)

1. **FIA-Gate(FIA0)** 는 원화 채권 차익거래 7갈래를 **평균회귀로서** 쟀고 끝났다.
   정본 `FIA0_feasibility_report.md`. 남은 것은 **L3 현물 본드-스왑 스프레드 GO 하나**와
   **L1 IRS 3s5s10s 플라이 CONDITIONAL-GO**(비용 규약에 걸려 있다).
2. 그 과정에서 L4·L5·L7 의 **분산비가 1 을 넘었다** — 「신호 없음」이 아니라 **「부호가
   반대」**다. [OWNER] 「평균 회귀가 아닌 것들에 대해서도 가능하지 않을까?」
3. **T01 이 그 질문의 사전등록이다.** 정본 **`PREREG_T01_trend_2026-11-03.md`**(동결,
   커밋 `3432fa4`, 자기 커밋). 이 인계문은 그 등록을 **집행하는 법**만 적는다.
   ⛔ **등록 내용을 이 문서에 옮겨 적지 않는다** — 같은 수를 두 자리에 적으면 한 자리는
   반드시 낡는다. 규칙·게이트·금지목록은 **PREREG 를 읽어라.**

---

## §2 왜 FIA-Gate 의 연장이 아니라 «새» 등록인가

**내가 이미 봤다.** VR 이 추세라고 알려 준 뒤에 반대 규칙을 돌려 봤고
(`out/DIAG_trend_direction.txt`, 커밋 `cd4a433`), 그 수는 **진단이지 판정이 아니다.**
PREREG §1 이 시행 원장(백테스트 **856**회)을 적어 뒀고 다음 세션은 그것을 그대로 물려받는다.

⇒ **표본내 수로는 어떤 게이트도 통과시킬 수 없다.** 판정은 전방 채점으로만 낸다(§4).

그리고 이 레인이 **왜 이렇게 조심하는지**의 근거:

> FIA0 초판은 **GO 둘을 지어냈다.** 선물 최근월물 계열의 **월물 교체 계단**을 손익에서
> 빼지 않아 L3 선물 3Y 가 +4.69bp, L2 가 +10.75bp(적중 **1.00**)로 나왔다. 계단을 빼면
> −0.36 / −2.23bp 다. **그 답은 이미 `01_research/bollinger-mr/REPORT4.md` 에 있었고**
> 그 문서는 「규칙을 못 박아 두지 않았다면 GO 를 지어낼 뻔했다」고까지 적어 뒀다.
> 내가 그것을 안 읽은 까닭은 **0단계 0번에 「문헌카드·선례 그렙」을 안 돌렸기** 때문이다.

★★★ **그래서 이 레인의 0번은 코드가 아니라 «선례 그렙»이다.** 아래 §6 을 먼저 돌려라.

---

## §3 지을 것 — 집행 코드 (등록은 이미 끝났다)

`PREREG_T01` 을 **그대로** 돌리는 얇은 집행기 하나. 새 규칙을 만들지 않는다.

```
tools/run_trend.py        # T-CR 8 + T-FD 2 = 10구조. HOP 주가설 + 보조가설.
                          #   산출: out/T01_signals.parquet · out/T01_trades.csv
                          #        out/T01_gates.csv       (G1~G7)
tools/t01_gates.py        # G1~G7 을 «함수로». 산문으로 판정하지 않는다.
tests/test_t01_rules.py   # 규칙이 등록과 같은지 재는 시험 (아래)
```

### 재사용할 것 — 새로 쓰지 말 것

| 쓸 것 | 어디 |
|---|---|
| 자료 적재 (XKRX 컷·중복·복사행·단위) | `loaders.py` |
| 스프레드 가중·**롤 보정**·롤 마스크 | `spreads.py` (`roll_adjust`, `mask_roll_days`) |
| 비용 두 모형·캐리(달력일)·체결지연·`direction` | `econ.py` (`run_rule(direction="momentum")`) |
| 레짐 라벨 (사전등록, **고치지 않는다**) | `regime.py` + `regime_config.yaml` |
| MDE 규약 (2.802·1.645 둘 다 찍는다) | `mde.py` |
| 구조 등록 패턴 (`a_signal`/`a_pnl`/`allowed_pos`) | `lanes.py` |
| 레인 커밋 (HEAD 를 안 건드린다) | `tools/lane_commit.sh` |

### 반드시 넣을 시험 — 등록과 코드가 같은지

1. `test_hop_lookbacks_are_frozen` — 룩백이 **21·63·252 등가중**이고 코드에 다른 룩백이
   없다(소스를 읽어 센다. 값 비교는 우연히 맞는 날 통과한다).
2. `test_unexecutable_signals_are_dropped_not_inverted` — 체결 불가 방향 신호의 거래 수가
   **0** 이고, 그 신호를 뒤집은 거래가 **없다**.
3. `test_pnl_marks_the_instruments_held` — `a_pnl` 과 다리가 같은 악기, `w = -a_pnl`.
   (FIA0 에서 **실제로 틀렸던** 자리다 — L4 가 CD91 로 손익을 쐈다.)
4. `test_roll_adjusted_pnl_for_futures_derived_series` — 선물에서 유도된 손익계열이
   롤 보정을 **실제로 받았는지**(교체일 변화가 0 인지).
5. `test_carry_accrues_calendar_days` — 금→월이 **3일**로 쌓인다.
6. `test_no_grid_search` — 소스에 룩백·문턱·보유상한의 **후보 목록이 없다**.
7. `test_gates_are_functions_not_prose` — G1~G7 이 전부 `t01_gates.py` 의 함수이고
   `out/T01_gates.csv` 가 그 함수의 출력이다.

★ **새 시험은 심은 결함에 빨개지는지 먼저 본다.** 초록은 아무것도 증명하지 않는다.

---

## §4 판정일 — 그리고 중간에 무엇을 볼 수 있나

PREREG §6 이 정본이다. 요지:

- 채점 시작 **2026-11-04**. 최소 조건 **500 채점 영업일 또는 신호 방향전환 8회 중 늦은 것.**
- ⛔ **그 전에 손익을 열면 등록이 무효다.**
- 중간에 볼 수 있는 것은 **배관뿐**: 계열이 들어오나 · 신호가 생성되나 · 거래가 기록되나 ·
  시험이 초록인가. **`out/T01_gates.csv` 와 손익 열은 열지 않는다.**
- 표본내 복제는 **허용**하되 `label = "in-sample"` 로 찍고 **게이트 통과로 세지 않는다**.
  목적은 배관 검증이다.
- 실무 제안: 집행기에 `--plumbing-only` 플래그를 두고 **기본값으로** 손익 열을 안 찍게 한다.
  그러면 「실수로 열어 버리는」 경로가 없어진다.

---

## §5 이미 답이 난 것 — 다시 묻지 말 것

| 묻지 말 것 | 어디에 답이 있나 |
|---|---|
| 선물 베이시스·선물 BSS 가 되나 | **안 된다.** 롤 계단을 빼면 0 근방. `bollinger-mr/REPORT4.md` · `ktb-d0/out/EFFICACY_REPORT.md` · FIA0 §0 |
| 현물 BSS 가 되나 | **조건부로 된다.** FIA0 L3 GO(+3.25bp/거래) · `bollinger-mr` BSS-3Y n39 t+3.30 · `krw-bss-r0` R0_v7 조건부 GO |
| 커브 TA 전수탐색 | **죽었다.** `ktb-ta-lane` Phase 3 — DV01 중립 규칙 **285,130개**, 검증 샤프 전부 음수 |
| TSMOM 이 되나 | **약하다.** `ktb-tsmom` SR 0.38, **98% 가 한 국면의 숏 다리**, 룩백 선택은 손실 |
| 매크로 점수 → 금리 | **한 사건이었다.** `macrosynergy-kb` — 전표본 −0.52~−0.59 가 비중첩 블록에서 +0.005 |
| 매크로 → 커브 모멘텀 | **이미 사전등록돼 있고 열면 무효다.** `01_research/krw-curve-mom/PREREG.md`(2026-09-04 동결) |
| CRS 베이시스를 조건변수로 | **NO.** `03_data/krw-crs/RESULT_basis_conditioner_2026-09-08.md`(위약 둘이 실물을 이겼다) |
| 크레딧 RV | DTS(β=1) 정규화 단면 + **63일 이상 보유**로 조건부 GO. 선물 헤지는 **미측정(걸음 A)**. `01_research/credit-rv-dts` · `krw-credit-port/NEXT_PROMPT.md` §6 |
| 미 금리 → 원화 전이 | 실측 끝. 상수 β 헤지는 값 있고(OOS RMSE −37%) **성분조건부 가지는 닫혔다**. `krw-transmission-path` |

---

## §6 레인을 열 때 0번 — 선례 그렙 (코드보다 먼저)

FIA0 초판의 GO 둘이 **이것을 안 해서** 생겼다. 새 가지를 열 때마다 돌린다.

```
cd C:/Users/<user>/Desktop/Assistant/Project/01_research
grep -ril "<내가 재려는 대상의 낱말>" --include=*.md . | head -40
ls */PREREG*.md */REPORT*.md */RESULT*.md 2>/dev/null | head -60
grep -ril "사전등록\|PREREG\|판정\|숙제\|열린 것" --include=*.md . | head -40
```

그리고 **문헌카드**: `01_research/project-troyka/troika/research/literature/cards/*.md` 와
`LIT_POSITION_*.md`. 거기에 **내가 돌려는 질문이 숙제로 적혀 있을 수 있다** — FIA0 에서
실제로 그랬다(`choi-2010-krw-irs-mispricing.md` 가 「KRW IRS 대 KTB 갭이 평균회귀인가
구조적 수준인가」를 **중심 미해결 질문**으로 적어 뒀다).

---

## §7 레인 상태 (대사기가 세는 것)

손으로 적는 수는 여기 **네 개뿐**이고 나머지는 `verify_trend_prompt.py` 가 파일에서 읽는다.

- 가지 `side/fia-gate` · `master` 는 **미탄생 그대로** · 가지에 레인 밖 경로 **0**
- PREREG T01 커밋 **`3432fa4`** (자기 커밋, T01 산출보다 앞)
- 진단 커밋 **`cd4a433`** (`out/DIAG_trend_direction.txt`)
- 시험·대사기 통과 수는 **적지 않는다** — §0 을 돌려서 보라. 적으면 낡는다.

### 격리 규약 (고치지 말 것)

- 이 레인은 `side/fia_gate/` **밖에 아무것도 쓰지 않는다.**
- 커밋은 **`tools/lane_commit.sh`** 로만. `git checkout -b` 를 쓰면 `master` 가 미탄생인
  리포에서 **HEAD 가 옮겨진다** — 스크래치 인덱스 + `commit-tree` 로 피한다.
- ⚠ argus 루트 `.gitignore` 에 **`out/`** 가 있다(Next 빌드 규칙). 레인의 **결과
  디렉터리를 삼킨다** — `lane_commit.sh` 가 `git add -Af` 로 강제한다. 직접 `git add`
  하지 말 것.

---

## §8 남은 오너 결정 — 셋 (T01 판정을 기다리지 않는다)

1. ★★★ **플라이·커브 왕복이 포지션당인가 다리마다인가.** 선례 **네 갈래**
   (오너 포지션당 1.0bp · `krw-bss-r0` FLY_v2 다리셋 0.90bp · `bollinger-mr` 플라이 2bp ·
   FIA0 다리합 4.0bp). **FIA0 의 L1 판정이 이 수 하나에 걸려 있다.**
2. ★★ **크레딧 현물 실제 왕복 bid-offer** — 자리값 2.0bp 대 실측 LCS 0.70bp.
   T01 의 G2 가 여기 걸릴 수 있다.
3. ★★ **현물 롱의 실제 레포 조달** — CD91 대리. 선례 셋(기준금리+10bp · 콜 O/N · CD91).

그리고 하나 더: **`per_position` 이 선물 2다리를 단일 3년 틱보다 싸게 매긴다**
(FIA0 §5-2). 듀레이션 평균 단계는 FIA0 의 선택이고 규약 확정이 필요하다.
