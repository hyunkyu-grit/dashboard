# 결정 로그 — **대체된 글**이 가는 곳

[OWNER 2026-11-05 결정 ③] 「대체된 글은 **인라인에 두지 말고** 결정 로그로 옮긴다.」

까닭: 낡은 문장을 본문에 남겨 두면 다음 사람이 **그걸 믿고 되돌린다**. 지우면 「왜 그렇게
됐나」를 잃는다. ⇒ 본문에서 빼고 **여기 날짜와 함께** 둔다. 본문은 **지금 참인 것만** 적는다.

---

## 2026-11-06 · 나라·지표 수 가드 — 세 후속 조치

### 허용목록은 **파일:줄이 아니라 (파일, 정확한 글자) → 횟수** [대체]

11-05 절 「나라·지표 수는 항상 파생」(아래)이 「허용목록에 파일:줄과 함께 올라간다」고
적었는데, 그건 **첫 판 얘기**다. 11-06 에 줄 번호 허용을 버렸다 — 위에 줄이 늘면 밀리고,
더 나쁘게는 같은 문단에 이미 허용된 문구가 한 번 더 들어와도 줄 단위 허용이 못 본다.
지금은 `(file, 정규식이 실제로 잡은 글자) → 허용 횟수` 다(`guards/country-count-literal.test.ts`
의 `ALLOW`). 허용 열일곱을 넷으로 분류했다: `six`(오너가 지정한 다섯 + `lib/flag.ts:66`
INERT 하나) · `history`(**우리 수**의 옛 값 — 9건) · `thirdparty`(**남의 수** — 코이핀
19개국, 2건) · `other`(이 체계와 **다른 도메인**이지만 범위 파일 안에 있어 걸린 것 —
국고채 지표종목 수·정론지 나라 목록, 2건). 합쳐 18건 + INERT 1건 = 19건.

### `lib/koNum.ts` 는 자동 범위에서 **파일째 제외** — 제 일이 옛 문자열을 예로 드는 것이다

`guards/country-count-literal.test.ts::scopeFiles()` 가 `app/`+`lib/` 아래에서
`flag`·`econCols`·`koNum` 을 import 하는 파일을 자동으로 모으는데, `lib/koNum.ts` **자신**은
그 합집합에서 뺀다. 한글 고유수사 맵(`ko()`)의 문서 주석이 「예시로 옛 수를 인용」하는 것이
그 파일의 일이라, 범위에 넣으면 제 설명문이 제 검사에 걸린다(이 리포의 「금지어를 설명한
글이 금지어로 잡힌다」함정과 같은 모양). 코드 주석에만 있던 것을 여기로도 옮긴다.

### pre-commit 훅 — 새 clone 에서 다시 설치

`tools/check_commit_scope.py` 가 커밋 스테이지의 데이터·코드 혼입을 막는 pre-commit 훅인데,
`.git/hooks/` 는 git 이 버전관리하지 않는다. **새로 clone 하거나 `.git` 을 새로 만들면
훅이 없다** — 다음 한 줄로 다시 건다:

    python tools/check_commit_scope.py --install

⛔ **`git commit --no-verify` 로 이 훅을 건너뛰지 않는다.** 훅이 막았다는 것은 스테이지에
데이터와 코드가 실제로 섞여 있다는 뜻이고, 답은 건너뛰는 것이 아니라 **커밋을 쪼개는 것**이다
(`CLAUDE.md` 「기준선은 제 덤프에 묶여 있다」에도 같은 줄이 있다).

### risk/loss 은퇴·PCA 이동·Scenario 개명·cal 병합·여덟 은퇴·호주·negatives — **이미 적혀 있다**

[오너 2026-11-06 질문에 대한 답] 이 다섯은 **새로 적을 것이 없다** — 아래 「2026-11-05 ·
11-04 결정 중 한 번도 적용되지 않은 것들」 절에 라우트 변경 넷·은퇴 여덟(까닭 포함)·호주
재확정·negatives 규칙이 **이미 전부 한 줄씩** 있다(그 절 자체가 이전 세션에서 쓰였다).
여기로 옮겨 적으면 같은 사실이 두 자리에 살고 한쪽이 낡는다 — 그래서 **옮기지 않고
가리키기만 한다.** 실제로 비어 있던 것은 그 절이 아니라 **2026-11-04 결정 원장**(바로
위 절) 쪽이었다 — 거기 도메인·커브 섹션 표가 25행뿐이었고 118곳의 인라인 주석과
`HANDOVER_2026-11-04_*.md` 둘을 다 안 돌았다. 그 표를 오늘 다시 돌아 빠진 줄들을
더했다(위 두 표 참조) — 추가분: 화면 밑비지 않음·구성 자유 원칙(+ 대차·전이경로 병합
적용 둘) · 호가 두께 이동 · 크레딧 탭 병합 명세 · MTD 지연 추가 · 계열색 고정 ·
브리핑 게이트 넷 · 소수점 서식 전문 · 「변화」 탭 되보내기 · **KDB 표기 오류 수정**
(아래 한 줄).

---

## 2026-11-05 · 기준선은 **제 덤프에 묶인다** · 적용 범위는 **검사**다 · biome 은 **설정만** · 변화 모양 둘은 **ratchet**

네 가지 다 같은 말의 네 얼굴이다 — **한 번 사람 눈으로 알아낸 것은 다음에 또 눈이 필요하다.**
그래서 넷 다 「고쳤다」가 아니라 **「기계가 다시 묻는다」**로 끝난다.

### ① 기준선에 덤프 꼬리표 [OWNER ①]
「Store the dump id / as-of inside every baseline file (numbers, text guard, brief). The
comparison refuses to run against a different dump id and reports *stale baseline — retake*,
instead of reporting moved screens as diffs.」

- 덤프 id = `public/data/*.json` **내용**의 sha256(이름 포함, 16자리). 브리프는 제 **그날
  폴더**(`brief_*.txt`)로 따로 센다 — 웹 덤프에 묶으면 상관없는 파일이 바뀔 때마다 묵어서
  사람이 장치를 꺼 버린다.
- ⚠ **`generated` 도 mtime 도 안 쓴다.** 실측: 23개 파일 mtime 이 11:19 인데 `generated` 는
  08:45 를 가리켰고 둘(`econ_gmd`·`gdp`)에는 그 자리가 **아예 없다**. mtime 은 같은 바이트를
  다시 써도 움직인다. **내용만이 「같은 자료인가」에 답한다.**
- 꼬리표가 **없는** 기준선도 거부다(rc 2). 「옛 파일이라 봐준다」가 이 사고가 난 자리다.
- 거부는 **rc 2**이고 차이는 rc 1 이다 — 섞으면 사람이 또 손으로 가려야 한다.

### ② 레지스트리 적용 범위는 검사다 [OWNER ②]
「Add a check that every series id any screen requests exists in the registry, run across all
35 screens, wired into the gate.」

- `tools/check_registry_coverage.py`. **레지스트리를 읽는 파일만** 본다(`@/lib/registry`나
  `@/lib/data` 를 import) ⇒ 화면이 이사해 오는 만큼 범위가 **저절로** 는다.
- 「부른다」는 **두 모양만**: 입구 함수에 곧장 넘긴 글자 · 이름이 `…_TO_ID`/`…IDS`/`…SERIES`
  인 표 안의 값. 넓게 잡으면 CSS 클래스가 걸리고, 거짓 양성 몇 건이면 다음 사람이 끈다.
- **부르는 자리가 0 이면 rc 2.** 「아무것도 안 봤다」가 「통과」와 글자가 같으면 안 된다.
- ⛔ 거꾸로는 안 센다 — 레지스트리에 있는데 아무도 안 부르는 id 는 결함이 아니다(브리프가 쓴다).

### ③ biome 은 설정만, 조판기는 끈다 [OWNER ③]
「biome.json sets formatter.enabled=false and a minimal lint rule set that matches the repo as
it is. Commit the config alone with zero source files changed. Never run `biome --write` across
the repo. The C3 bans stay in their own scripts.」

- 커밋 `610c74d` — `biome.jsonc` 한 파일, 소스 0줄.
- 「리포 그대로에 맞춘다」가 **리포가 이미 적어 둔 뜻을 따르는 것**임을 배웠다:
  `noExplicitAny`·`noArrayIndexKey` 를 끄려 했더니 소스에 박힌 `biome-ignore` 주석들이
  **「쓸모없는 억제」로 다시 울었다**(11건) ⇒ 리포는 그 둘을 켜 둘 생각이었다.
- C3 금지를 설정으로 안 옮기는 까닭은 편의가 아니다 — **금지 목록을 설정이 글자로 들면**
  이 리포가 다섯 번 겪은 사고가 난다(규칙을 적은 글이 규칙 위반으로 잡힌다).

### ④ 변화 모양 둘을 같은 ratchet 에 [OWNER ④]
「Put the glyph ban on the same per-file ratchet as the calc imports. … That way the two shapes
cannot quietly become permanent.」

- `guards/delta-shape-allowance.json` — **32파일 / 133칸** 동결. 규칙 넷은 셈 import 쪽과
  **같은 모양**이다(읽는 사람이 둘을 따로 안 배우게).
- 세는 법: **주석을 걷고**, `<DeltaCell` **쓰임의 모양**만. 안 걷으면 「`<DeltaCell>` 에
  `good=` 이」라고 **설명한 주석**이 쓰임으로 잡힌다(실측에서 한 파일이 1 인데 2 로 세졌다).
- ★ 같은 덫에 **내 가드가 한 번 빠졌다**: 「두 모양이 다르다」 단언을 `/directionGlyph/`
  글자 찾기로 썼더니, 새 부품이 **머리말에서 그 이름을 설명한다는 이유로** 빨개졌다.
  ⇒ 부르는 모양(`directionGlyph(`)만 센다.
- 끝나는 법: 넷을 같이 고치는 날(`format::directionGlyph` · `check_font.py` MUST ·
  `missing-glyph.test.ts` · 펄 하나) 목록을 비우고 **파일을 지운다** ⇒ 금지가 절대가 된다.

## 2026-11-05 · 브리프의 **둘째 레지스트리** — 지금 은퇴시키지 않는다 (세션 6)

[OWNER 2026-11-05] 「`build_registry_from_rows` 를 **지금 은퇴시키지 마라**. 대신 기록해서
세션 6(브리프가 레지스트리로 옮기는 세션)이 **다시 발견하지 않게** 하라. 은퇴는 **같은
입력 행에 대해 옛 출력과 새 출력을 항목별로 대조한 뒤에만** 한다(`brief_base.json` 197개),
차이마다 등록된 규칙 변경이 설명해야 한다. **브리프는 매일 아침 데스크로 나간다 — 조용한
전환은 없다.**」

### 어디 있나

| | |
|---|---|
| 타입 | `02_apps/imx-brief/brief/metrics.py` — `Registry = dict[str, Metric]` |
| 짓는 곳 둘 | `build_registry_from_rows(rows, articles)`(벤더 단말 거시 Excel 행) · `build_registry(market, articles, bond_open)`(yfinance + 뉴욕채권 기사 + treasury.gov) |
| 영어 사본 | `brief/gate_en.py::en_registry(reg)` — **레이블만** 영어로 갈아 끼운다 |
| 쓰는 곳 | `brief/edition_en.py:247,269` · 게이트 검사들 |

### 제 손으로 정하는 칸 — `Metric` 의 아홉

| 칸 | 무엇 | Argus 레지스트리의 대응 |
|---|---|---|
| `key` | 토큰 이름(`{UST10Y_CLOSE}`) | `series.<id>` — **이름 규칙이 다르다** |
| `label` | 사람이 읽는 이름 | `labelKo` / `label` |
| `value` | 값 | (레지스트리는 값을 안 든다) |
| **`fmt`** | 서식 문자열 — `"{:.3f}%"` · `"{:+.1f}bp"` | `decimals` + `signed` + `unit` **셋을 합친 것** |
| `source` | 출처 글자 | `asofSource`(덤프 파일 이름) — **모양이 다르다** |
| `note` | 「대체」 같은 꼬리 | 없음 |
| `unit` | `%` · `bp` · `` | `unit` |
| `words` | 본문에서 이 지표를 가리키는 낱말들(리터럴 검사용) | **없다** — 브리프 고유 |
| `decimals`(파생) | `fmt` 에서 정규식 `\.(\d)f` 로 **뽑는다** | `decimals`(수) |

⚠ **소수가 수가 아니라 «서식 문자열에서 뽑히는 것»이다.** 그래서 「소수 규칙」을 기계가
  세려면 `fmt` 를 파싱해야 하고, `fmt` 가 바뀌면 소수가 조용히 바뀐다.

### 덮는 계열

| 묶음 | 열쇠 | 수 | Argus 와 겹치나 |
|---|---|---|---|
| 거시 Excel 행 | `{SID}_LAST` · `{SID}_CHG` | **동적**(`rows.items()` — 표가 주는 대로) | 미지수. 표의 sid 목록을 안 떠 봤다 |
| 주식·ETF | `SPX·NDX·DJI·EWY·XLK·XLV·XLU` + `_PCT` | 7 | `spx` · `nasdaq` 둘 |
| 미 국채 | `UST{2Y,5Y,10Y,30Y}_CLOSE` · `_CHG_BP` | 8 | `ust-2y·10y·30y` 셋 (**5Y 는 Argus 에 없다**) |
| CPI | `CPI_{HEADLINE,CORE}_{MOM,YOY}` + `_CONS` | 8 | 없음 |

### ★★★ 이미 드러난 충돌 하나 — **소수가 원천에 따라 바뀐다**

`build_registry` 의 미 국채 블록이 **원천마다 다른 `fmt`** 를 쓴다:

| 원천 | 수준 | 변화 |
|---|---|---|
| 뉴욕채권 기사(벤더 단말) | `{:.3f}%` — **소수 3** | `{:+.1f}bp` |
| treasury.gov CMT (대체) | `{:.2f}%` — **소수 2** | `{:+.0f}bp` — **소수 0** |

⇒ **같은 계열(미 국채 10Y)이 원천에 따라 `4.123%` 와 `4.12%` 로 찍힌다.** 헌법 A1①
  「같은 뜻, 같은 모양, 어디서나 · 한 이름, **한 소수 규칙**, 한 색」과 정면으로 어긋난다.
  Argus 레지스트리는 `rateLevel.decimals = 3` **하나**다.
  ⚠ 이것이 세션 6 의 **첫 번째 결정거리**다: 대체 원천이 소수를 덜 줄 때
  ① 3자리로 올려 적는가(없는 정밀도를 지어낸다) ② 2자리로 적고 **원천을 밝히는가**
  ③ 그 계열을 「못 받음」으로 두는가. **오너 결정**이고 내가 고르지 않는다.

### ★★★ 파생 방향이 **뒤집혀 있다** — 세션 6 이 뒤집는다

[OWNER 2026-11-05 ②] 「**소수가 기록의 수**여야 하고 서식 문자열이 **그것에서 파생**돼야
한다. 지금 브리프는 거꾸로다 — `fmt` 에서 정규식 `\.(\d)f` 로 소수를 **뽑는다**.」

| | 지금 (브리프) | 세션 6 뒤 |
|---|---|---|
| 기록되는 것 | **`fmt`** — `"{:.3f}%"` | **`decimals`** — `3` |
| 파생되는 것 | `decimals` (정규식으로 뽑는다) | `fmt` (서식기가 짓는다) |
| 소수를 바꾸려면 | **서식 문자열을 고친다** — 단위·부호가 같이 딸려 온다 | 레지스트리의 수 하나를 고친다 |

왜 뒤집어야 하나:
  · **서식 문자열은 넷을 한 덩어리로 묶는다**(소수 · 부호 · 단위 · 천단위). 하나를 고치면
    나머지 셋이 조용히 따라 바뀐다 — 실제로 미 국채가 원천마다 `{:.3f}%` / `{:.2f}%` 로
    갈렸고 **소수와 함께 아무것도 선언되지 않았다**.
  · 기계가 「소수 규칙」을 세려면 **문자열을 파싱해야** 한다. 파싱은 낡고, 낡으면 조용하다.
  · 레지스트리의 계열별 override(까닭 붙은 소수)를 브리프가 **읽을 수가 없다** —
    읽을 자리가 수가 아니라 문자열이므로.

**뒤집은 뒤의 린트 금지** [OWNER 2026-11-05 ②]: **서식 문자열 리터럴이 서식기 밖에 있으면
금지**다. `"{:.3f}%"` 같은 글자가 화면·브리프·덤프에 보이면 그 자리가 소수를 **다시**
정하는 자리이고, 그게 지금 상태의 원인이다.
⚠ 지금은 **안 넣는다** — 넣으면 브리프 전체가 즉시 빨개진다(그쪽이 아직 문자열로 산다).
  뒤집는 세션이 **같은 커밋에서** 금지와 고침을 함께 넣는다.

### 은퇴 절차 (세션 6)

1. **옛 출력을 먼저 떠 둔다** — 이미 있다: `diag/brief_base.json`(2026-11-05 · 3조각 · 197개).
2. 레지스트리를 읽는 새 경로를 짓고 **같은 입력 행**으로 돌린다.
3. **항목별로 대조한다**(197개). 차이마다 `docs/RULE_CHANGES.md` 의 규칙이 설명해야 한다 —
   설명 없는 차이는 실패다.
4. 통과한 뒤에만 바꾼다. **브리프는 매일 아침 데스크로 나간다 — 조용한 전환은 없다.**
5. `words`(리터럴 검사용 낱말)는 Argus 레지스트리에 **없는 칸**이다 — 옮길 때 그 칸을
   레지스트리에 더하거나, 브리프 쪽에 남길지 정해야 한다.

---

## 2026-11-05 · `CLAUDE.md` 「배치」 — 없는 디렉터리를 적고 있었다

**뺀 글**(그대로 옮긴다):

```
apps/web     Next 16 App Router · BFF · 상위 13 × 하위 38
apps/api     FastAPI — legacy/(sauron-v2 흡수) + routers/(신규 6) + mcp/
apps/live    kbond :8301 — 손대지 않는다(수정 4줄 외)
packages/    argus-db · argus-adapters
```

**왜 뺐나.** `apps/api`·`apps/live`·`packages/` 가 **없다**(실측 2026-11-05 · `STATE.md` §1).
리포는 `apps/web` + `landing` + `side` + `tools` 뿐이다. 레거시 `:8200` 은 **다른 리포**
(`02_apps/sauron-v2`)에서 돌고, kbond `:8301` 도 **다른 리포**(`02_apps/kbond`)다.
⇒ 그 넷 줄은 **계획을 현재형으로 적은 것**이었고, 읽는 사람은 그 디렉터리가 있다고 믿는다.

## 2026-11-05 · 수락 기준 — `:8200` vs `:8210` byte-diff 0 을 **지웠다**

**뺀 글**:

```
- **흡수한 코드의 숫자를 바꾸지 않는다.** `apps/api/legacy/` 는 함수 본문을 고치지 않는다.
  수락 기준은 `:8200` 레거시와 `:8210` Argus 의 응답 **byte-diff 0**.
```

**왜 뺐나.** `:8210` 은 **뜬 적이 없고** `apps/api/legacy/` 는 **없다** ⇒ 그 수락 기준은
**없는 코드**를 가리킨다. 지키는지 아무도 셀 수 없으므로 기준이 아니다.

**대신 쓰는 기준** [OWNER 2026-11-05 결정 ③·6]: **스냅샷 패리티**.
  · **값은 정확히 같다.** 어긋나면 실패 — 예외 없다.
  · **렌더 글자**의 차이는 `docs/RULE_CHANGES.md` 에 **등록된 규칙 변경**이 설명할 때만
    통과하고, 차이마다 설명하는 규칙을 적는다. 설명 없는 차이는 실패다.
  · 재는 자: `apps/web/measure/numbers.py`(화면 35) · `tools/brief_snapshot.py`(브리프).

⚠ 백엔드가 생기는 날 그 수락 기준은 **「레거시와 byte-diff 0」이 아니라 「스냅샷 값 패리티」**
  다 — 같은 자를 쓴다. [OWNER 2026-11-05 결정 ①] 「계산을 백엔드로 옮기는 것은 화면이
  다 이사한 뒤의 **별 이정표**이고, **같은 스냅샷 값 패리티**로 판정한다.」

## 2026-11-05 · 「주간 리포트는 괄호」 — 오너가 뒤집었다

**뺀 글**(`CLAUDE.md` 오너 결정 원장):

```
| 소수 표기 | 「금리는 필요없으면 안 띄우고 띄워야 하면 3자리까지. bp 는 필요없어도 1자리까지」 | `lib/format.ts` 한 곳 |
```
(소수 부분은 **남는다**. 뺀 것은 아래 음수 표기다.)

```
`accounting()` — 주간 리포트 관례(음수에 괄호)
```

**왜 뺐나.** [OWNER 2026-11-05 Q1] 「**어디서나 마이너스 · `accounting()` 삭제**」.
앞선 2026-11-04 결정(「화면은 마이너스, 내보내기만 괄호」)을 **오너가 직접 뒤집었다**.
⇒ `accounting()` 은 지운다. 주간 리포트도 마이너스다.
⚠ 아직 안 지웠다 — 지우는 날 `docs/RULE_CHANGES.md` 에 「기대 차이」를 먼저 적는다.

## 2026-11-05 · 「글리프는 수를, 색은 좋/나쁨을」 — 글리프가 사라진다

**뺀 글**(`.claude/rules/frontend.md` 「좋/나쁨 색」):

```
| 글리프 ↗↘ | **수**가 올랐나 내렸나 |
둘이 어긋나는 것이 정상이다 — 금리가 3bp 내리면 **↘ 가 초록**이다.
글리프까지 같이 뒤집으면 화살표가 거짓말을 한다.
```

**왜 뺐나.** [OWNER 2026-11-05 C3] 린트 금지 목록에 **「화살표 글리프」**가 들어왔다 —
부호와 칠만 남는다. 그러면 「글리프는 수를, 색은 좋/나쁨을」이라는 **두 축 설계 자체**가
없어진다(축이 하나가 된다: 부호가 수를 말하고 칠이 좋/나쁨을 말한다).
⚠ 아직 안 지웠다 — `lib/format.ts::directionGlyph` · `tools/check_font.py` 의 MUST ·
  `guards/missing-glyph.test.ts` · 플랜트 한 펄이 **글리프가 있다는 전제**로 서 있고,
  넷을 같이 고쳐야 한다(`docs/RULE_CHANGES.md` 에 등록돼 있다).

---

## 2026-11-05 · 11-04 결정 중 **한 번도 적용되지 않은 것들** → [2026-11-06] **job3 가 적용했다**

이 절은 11-04 에 결정됐으나 코드에 한 줄도 안 들어가 있었다 — 2026-11-06 job3 이
전부 적용했다(여기 아래는 **원래 기록**, 지금 상태만 고쳐 적는다).

### 라우트 변경 넷

| 변경 | 11-04 결정 | 지금 상태 |
|---|---|---|
| `risk/loss` 라우트 은퇴 | 「합치면 되죠」로 들어온 패널 [E]「얼마나 잃을 수 있나」·[F]「헤지해도 남는 위험」을 **화면에서 뺀다** — 셈과 `app/api/risk/route.ts` 는 그대로 둔다(`lossSentence()`·`factorSentence()` 가 브리프·봇에 계속 먹인다) | ✅ 적용 — `risk/loss/page.tsx` 가 `/curve/rates` 로 되보낸다(VaR·헤지는 거기서 같은 함수를 이미 부른다) |
| PCA 세 패널을 `scan` 으로 | 「설명력과 로딩 전체」·「최근 250일」·「최근 N영업일 분해」는 **패널이지 화면이 아니다** — 설정 이동. `dump_risk_factor.py`·`risk_factor.json` 은 부호 약속 포함 그대로 | ✅ 적용 — `FactorPanels.tsx` 를 `scan/rv` 로 옮겼다(셈·import 그대로) |
| 「위험」 섹션 → **Scenario** | `risk/paper` 하나만 남긴다(패널 아홉, 안 바뀜) | ✅ 적용 — `lib/ia.ts` 의 `risk` 탭 label 이 `Scenario`, sub 는 `paper` 하나 |
| `cal/{events,auction,policy}` → 주간 카드 그리드 하나 | 세 라우트를 한 라우트로 | ✅ 적용 — `cal/events` 가 주 격자(입찰 예정·정책 회의 칩 포함) + 깊은 역사 패널을 전부 들고, `cal/auction`·`cal/policy` 는 거기로 되보낸다 |

### 은퇴 여덟 — 전부 의도됨, ✅ job3 가 지웠다(2026-11-06)

| 라우트 | 까닭 |
|---|---|
| `quotes/feed` · `quotes/bonds` · `quotes/fills` | kbond 은퇴. 기존 스택의 팬이 같은 일을 한다 — `:8301` 뒷받침 화면 둘을 잃는 것이 **목적**이지 부작용이 아니다. 대신할 라우트가 없어 **404**(되보내지 않는다) |
| `flow/intraday` · `flow/offshore` | 지어낸 화면, 연 적이 없다. 404 |
| `news/sentiment` | 지어낸 화면, 연 적이 없다. 404 |
| `equities/soon` · `ai/soon` | 빈 자리표시자였던 sub 가 그 탭의 전부라 **탭째** 나갔다. 404 |

### 호주 — 재검토, 제외 확정

11-04 의 「그럼 호주 빼버리자 걍」은 **13칸 중 다섯만 찬다**는 머리말 기록을 보고 내려졌다.
2026-11-05 재검토에서 **실측은 여섯**이었다(머리말이 하나 적었다 — 방향은 안 바뀐다):

| 찬 칸(6) | 빈 칸(7) — 전부 신규 원천(ABS/RBA) 필요 |
|---|---|
| 명목GDP · 정책금리 · 국채10년 · 정부부채/GDP · 경상수지/GDP · 인구 | GDP 전기(연율) · GDP 전년 · 소비자물가 전년 · 근원물가 전년 · 소매판매 전월 · 산업생산 전년 · 실업률 |

⇒ **제외 재확정.** 6/13 은 다섯 나라 평균(미 12·한 10·유로존 10·영 10·일 8)의 절반 수준이고,
빈 일곱이 전부 같은 까닭(신규 원천 없음)으로 막혀 있다. 되살리는 조건은 바뀌지 않았다 —
RBA 또는 ABS 를 들이는 날. `public/flags/au.svg` 는 그대로 둔다.
구현: `scripts/dump_macro_econ.py`, `lib/flag.ts::COUNTRIES`.

### 나라·지표 수는 **항상 파생**, 다시는 글로 안 적는다

11-04 이후 「나라 여섯」·「다섯 나라 × 지표 열셋」이 **다섯 자리**(`lib/flag.ts` ·
`macro/dash/page.tsx` 둘 · `lib/ia.ts` · `EconTable.tsx`)에 **글자로** 박혀 있었고 전부
호주가 빠진 뒤로 거짓말이었다. ⇒ 규칙: **나라 수는 `lib/flag.ts::COUNTRIES.length`,
지표 수는 `lib/econCols.ts::ECON_COLUMNS.length` 로 센다.** 한글 고유수사는
`lib/koNum.ts::ko()` 한 곳. 글로 적는 것은 **역사 기록**(「다섯 → 여섯이 됐다」류)에서만
허용되고, `guards/country-count-literal.test.ts` 의 허용목록에 올라간다.
⚠ [대체 2026-11-06] 이 줄은 **처음에** 「파일:줄과 함께」였다 — 지금은 파일:줄이 아니라
**(파일, 정확한 글자) → 허용 횟수** 다. 위 「나라·지표 수 가드 — 세 후속 조치」절 참조.

### negatives 규칙 — ✅ job5 가 적용했다(2026-11-06)

11-04 커브 명세에서 처음 결정됐고 11-05 에 전역으로 일반화됐다: **「어디서나 마이너스
표기 · `accounting()` 의 괄호 음수 삭제」.** 2026-11-06 job5 가 적용했다 —
`lib/format.ts::accounting()` 을 지우고 `signed()` 로 바꿨다(`bp()`·`eokman()` 도
내부에서 그걸 불러 같이 바뀐다). 「38개 호출부」추정은 **틀렸다** — 재서 보니 164개
(29개 파일)였고 그걸 한 판에 옮겼다. 기대 차이는 `docs/RULE_CHANGES.md` 「2026-11-06 ·
음수 표기」절에 먼저 적고 실측(113칸, 덤프 `b1078994f42d5eb2`)으로 맞췄다. `accounting()`
의 괄호를 **지키려고** 지어진 가드(`guards/spread-matrix.test.ts` 「리포 정본은 그대로
괄호다」)가 있었고, 지금은 **일치를 지키는 시험**으로 뒤집었다.

---

## 2026-11-04 · 결정 원장 — **흩어져 있던 것을 한 자리로**

[감사 2026-11-05/06] 이 날의 결정이 `CLAUDE.md` 두 표·두 인계문·`CURVE_SECTION_DIAG.md`·
코드 안 주석 118곳(재확인 2026-11-06, 전수 `grep`)에 흩어져 있었다 — **다시 읽을 목록이
없었다**는 것이 11-05 의 누락(risk/loss 은퇴·PCA 이동·Scenario 개명·cal 병합·negatives
규칙)의 **기계**였지 누구의 기억 탓이 아니다. 여기 한 번에 모은다 — **오너 말** · **뜻** ·
**구현 파일** 한 줄씩. [2026-11-06 재감사] 네 원천(`CLAUDE.md`·`HANDOVER_2026-11-04_brief_curve.md`·
`HANDOVER_2026-11-04_curve_guards.md`·`CURVE_SECTION_DIAG.md`)과 118곳 전부를 다시 대조해
빠진 줄 여럿을 더하고 **틀린 줄 하나를 고쳤다**(KDB 표기 — 아래).

### 도메인 — 어디까지 본다

| 결정 | 오너 말(줄임) | 구현 |
|---|---|---|
| 나라 다섯, 호주 제외 | 「미국 한국 일본 유로존(독일) 영국 호주가 끝」→「그럼 호주 빼버리자 걍」 — 1Y·3Y 를 RBA·AOFM·OECD 어디서도 못 받았다 | `lib/flag.ts` |
| 국기로 표시, 유로존=EU기, **그림**(이모지 아님) | 「국가 표시 시에는 국기로 표시해 주기, 유로존은 유럽연합기로」·「국기를 그림으로」 — 유니코드 국기 이모지가 윈도우 기본 글꼴에 글리프가 없어 `KR`·`US` 글자로 보였다 | `components/Flag.tsx`, `lib/flag.ts` |
| 유로존 커브 ECB 로 통일 | 「「유로존」 — ECB 로 통일」 — 1Y·3Y 만 ECB 라 섞이면 기울기 부호가 뒤집혔다(−4.8→+2.1bp) | `scripts/dump_macro_bbg.py` |
| 커브는 한 줄에 한 원천 | (위와 같은 결정의 근거) 기관마다 커브를 다르게 맞춘다(영국 2Y 괴리 −14.8bp) | `scripts/dump_macro_bbg.py` |
| 크레딧 섹터는 코드로 잇는다 | 「join by code (SPB, KDB, BD, CARD, OFB, CB1, MSB), not display name」 | `lib/sectors.ts` |
| 화면 글자는 한 지도에서만 — **KDB 는 특은채** | 「one code-to-label map used everywhere, including the brief scoreboard: KDB shows 특은채, not 「산금채 AAA」」 — **화면 글자는 특은채**다. 「산금채 AAA」는 덤프 파일의 이름일 뿐이고 `DUMP_LABELS` 에 **짝짓는 열쇠로만** 남는다 | `lib/sectors.ts`, `lib/briefRows.ts`, `lib/today.ts` |
| 캘린더 주 보기 | 「밑에 내릴 필요도 없어 · 이번 주에 해당하는 11-08까지만」 — 한 주가 한 화면, 스크롤 없음 | `app/(shell)/cal/events/page.tsx` |
| 인터랙션 — 누르면 창 | 「누르거나 어떻게 했을 때 인터랙션들도 다 있거든? … 창 하나가 위에 새로 떠서」 — 부품은 한 벌 | `components/Sheet.tsx` |
| 홈 가운데 그림 = Chart | 「국고 이력이 아니라 그냥 Chart 이고 원하면 나라별 테너에 해당하는 것들도 넣을 수 있는 거고」 — 계열을 고르는 그림, 국고로 못박지 않는다 | `app/(shell)/home/now/HomeBoard.tsx` |
| 덤프 기준일 — 패널마다 적는다 | (실측 11-02·11-03·11-04 셋) — 패널마다 as-of 를 적고 날짜 다른 패널끼리 안 뺀다 | `CLAUDE.md`, `components/Panel.tsx` |
| 엔원은 달러엔으로 파생 | 「명세가 없으면 달러엔으로 해주시고」 — `JPYKRW` 가 창고에 없어 달러원÷달러엔×100 으로 셈 | `lib/homefi.ts` |
| 보간기는 선형 | 「보간기는 선형보간이야. KRX 가 선형보간을 쓴다」 | `lib/homefi.ts` |
| IRS − 국고가 맞다 | 「IRS - 국고가 맞음」 — 레거시가 옳고 당시 덤프 부호가 틀렸다 | `scripts/dump_curve_hist.py`, `lib/home.ts` |
| 끊긴 그림은 살아있는 일별로 | 「살아 있는 일별로 갈아탄다」 — 장전 ②는 UST 2s10s 기울기로(일별 10Y 는 ①에 이미 있다) | `scripts/dump_brief_intraday.py`, `app/(shell)/today/_exhibits.tsx` |
| **화면은 밑이 비면 안 되고 창을 굴리면 안 된다 · 구성은 자유롭게 바꿔도 된다** | 「밑에 비어서도 안 되고, 창을 스크롤해서도 안 되고」·「구성이나 비율 … 좌측에 있는 홈, 오늘, 커브 따위의 것들이나 세부 탭으로 들어간 … 구성을 자유롭게 바꿔도 된다」 — 패널이 남는 자리를 `flex-grow` 로 나눠 갖고, 섹션 경계를 넘나드는 병합도 허용된다 | `app/(shell)/home/now/HomeBoard.tsx`, `components/PanelGrid.tsx`, `components/EmptyState.tsx` |
| └ 「대차(숏)」을 `flow/holdings` 로 합침 | 위 원칙의 적용 — 실측 바닥 여백 120px + 80px | `lib/ia.ts`, `app/(shell)/flow/holdings/LendingPanels.tsx` |
| └ 「전이 경로」를 `macro/global` 로 합침 | 위 원칙의 적용 — 같은 질문(정책기대·기대인플레와 ACM 위험중립·기간프리미엄이 같은 쪼개기 가족) | `lib/ia.ts`, `app/(shell)/macro/global/AcmPanels.tsx` |
| 호가 두께 패널을 크레딧에서 호가로 옮김 | 「The 호가 두께 panel … is not credit: move it unchanged to the 호가 section.」 — 셈·그림 그대로, 자리만 이동 | `app/(shell)/quotes/bonds/page.tsx` |
| 브리핑 계열색 고정 | 「Fixed series color map in theme (UST 10Y amber, Nasdaq teal, and one color each for KTB 3Y, KTB 10Y, USDKRW, KOSPI)」 — 장전·장마감 여러 그림에 같은 계열이 서므로 색을 그림마다 다시 안 고른다 | `components/charts/briefSeries.ts`, `components/charts/series.ts` |
| 브리핑 게이트 넷 | 「Exhibit gates: freshness(종가 대비 stale) · subtitle/note 는 한 window 필드 · curve-bar 제목은 자료에서 생성(자유 글 금지) · 계열은 마지막 공통 시각에서 끝(장중 전시물 제외)」 | `lib/brief.ts` |
| risk/factor 를 risk/loss 로 합침 | 「합치면 되죠」 ⇒ `risk/factor` 를 `risk/손실·헤지` 로 합쳤다 | `app/(shell)/risk/loss/FactorPanels.tsx` |
| ⚠ **11-05 에 다시 갈린다**: PCA 세 패널이 `scan` 으로 옮겨가고 `risk/loss` 자체가 은퇴한다 — 아래 11-05 절 참조. | | |
| risk/loss 내용을 더 깎는다 | 「더 극단적으로 깎아야 할 거 같다」(코이핀 실물을 올리고) | `app/(shell)/risk/loss/page.tsx` |
| news/archive 접기를 더 깎는다 | 「더 극단적으로 깎아라」(같은 말을 재사용) | `app/(shell)/news/archive/page.tsx` |
| today 읽는 시간 — 수만 남긴다 | 「더 극단적으로 깎아라」(같은 말을 재사용 — 「읽는 시간 3분 · 본문 1,414자 ÷ 분당 500자」에서 셈 과정을 지운다) | `app/(shell)/today/_parts.tsx`, `lib/today.ts::readingTime` |

### 커브 섹션 — 명세보다 이 다섯이 위

[OWNER 2026-11-04] 「these override the curve prompt's Visual spec and any conflicting
design-spec text」.

| 결정 | 오너 말(줄임) | 구현 |
|---|---|---|
| 색 축 유지(좋/나쁨, 상승/하락 아님) | 「keep the existing good/bad axis · Do not flip screens or guards」 | `theme/direction.css`, `guards/direction-color.test.ts` |
| 라이트 고정, 새 hex 0개 | 「keep light-fixed, no dark mode, no toggle, no new hex」 | `app/globals.css` |
| Paperlogy 유지, 램프 +13·15 | 「keep self-hosted Paperlogy and the existing ramp」→[정정] 「the spec body is correct (title 15/700, body 13, ramp + 13 and 15)」 — ⚠ **11-05 토큰 재편으로 대체됨**(`ae0e213`), 역사 기록으로 남긴다 | `app/globals.css`(당시) |
| PlotBox = FitChart 재사용 | 「Reuse FitChart as the PlotBox implementation」 — 새로 안 짓는다 | `components/charts/FitChart.tsx` |
| 스프레드 종류 넷 | 「SPRD 에서는 우리가 가진 Curve, Fly, Bond Swap, Future Swap 이런 식으로 보여주기」 | `lib/curve.ts`, `scripts/dump_curve_hist.py` |
| 크레딧 탭 — 둘을 하나로 합친다 | 「크레딧 tab merges both 스프레드 사다리 and 등급 커브·DTS into one list + one chart + rankings; 발행사 hidden, 호가 두께 moves to 호가」 | `app/(shell)/curve/credit/CreditTab.tsx` |
| CreditTab 기본 21D, MTD 조건부 | 「default the toggle to 21D, disable MTD with a tooltip giving the reason」 — 셀 수 있으면 MTD, 못 세면 21D | `app/(shell)/curve/credit/CreditTab.tsx` |
| credit_curve 덤프에 MTD 지연을 더함 | 「add an MTD lag (vs the previous month's last business day) to the credit_curve.json builder, same as-of as the other lags; no legacy source」 — `CURVE_SECTION_DIAG.md` §6.4 가 「오너 결정 대기」로 남겼던 자리가 이렇게 풀렸다 | `scripts/dump_credit_curve.py` |
| 격자선 유지(요청 기각) | 「격자선 없애고」 요청 — **재 보니 코이핀에도 격자가 있다**(화소 실측 19.0/255) ⇒ 디자인 층은 실측이 이긴다는 11-03 규칙대로 **유지** | `components/charts/theme.ts` |
| 코이핀 실측 제공 | 코이핀 12장을 직접 찍어 올리고 차이를 손으로 세어 줌 | `guards/curve-koyfin.test.ts` |
| 끝 라벨은 숨기지 않고 쌓는다 | 「배지는 쌓는데 점 라벨은 안 쌓는다 — 숨기지 말고 쌓아라」 | `components/charts/CurveChart.tsx`, `components/charts/theme.ts` |
| 소수점·부호 서식 | 「Yields 3 dp; spreads and bp changes 1 dp; futures price 2 dp; cheapness 3 dp; σ 1 dp; σ change 2 dp; percentiles 1 dp %. Negatives "-", never parentheses. Signed changes always carry + or -. No arrows. Units in column headers, not in every cell. No raw floats.」 — negatives 규칙의 원문(아래 11-05 절 「negatives 규칙」 참조) | `lib/format.ts` |
| 「변화」 탭 없앰 | 「금리 replaces 커브 › 변화」 — 내용(기간 고르개 + 순위)은 각 탭의 `PeriodToggle`·순위 타일로. 옛 주소는 지우지 않고 307 로 되보낸다 | `app/(shell)/curve/change/page.tsx`, `lib/ia.ts` |

### 방법론 — 반복해서 걸린 함정

| 원칙 | 왜 생겼나 | 어디 적혔나 |
|---|---|---|
| 칸을 세우기 전 질문 셋: 원천에 있나 · 적재됐나 · **매일 오나** | 영란은행 3M 이 분기에 한 번 와서(253일 중 3일) 거의 매일 몇 달 묵은 값이 섰다 | `CLAUDE.md` |
| 「원천이 다르다」로 적기 전 같은 날로 빼 본다 | 홈 국고 4.0bp 차가 날짜 차였다(같은 날로 재면 0.0bp) — 같은 날 세 번 났다 | `CLAUDE.md` |

---

## 적는 법

| | |
|---|---|
| 언제 | 본문(어느 `.md` 든)에서 문장을 **빼거나 뒤집을 때** |
| 무엇을 | **뺀 글을 그대로** + **왜** + **대신 무엇이 참인가** |
| 어디에 | 날짜 내림차순으로 이 파일 위쪽에 |
| 안 적어도 되는 것 | 오타·다듬기. **뜻이 바뀌지 않으면** 로그가 아니다 |

## 2026-11-09 — 차팅·그림 결정 일곱

[OWNER] 「자연스럽고 최대한 **라이브러리를 존중**하는 방법으로」로 한 번에 풀었다.

| # | 물음 | 결정 | 어디 |
|---|---|---|---|
| 1 | ECharts 를 뗄 때 무엇으로 | **`visx`**(직접 SVG 아님) — 라이브러리 조각을 쓴다 | `rules/frontend.md` §그림 |
| 2 | 죽은 차트 부품 | **지웠다** — `Surface`·`CreditLadder`·`RankPills`·`SmallMultiples` + 딸린 `tiles`·`pills` | 커밋 |
| 3 | flow 캔들 창 | **250거래일** — 선물 일봉(`WINDOW_1Y`)과 **같은 수**. 다르면 두 화면을 겹쳐 읽고 틀린다 | `dump_flow_intraday.OHLC_DAYS` |
| 4 | 짧은 창(종금저축 246·정부 247) | **타일이 적는다** — 안 움직인 날이 빠진 것이지 덤프 결함이 아니다 | `flow/intraday/Tiles.tsx` |
| 5 | `prim/Delta` 가 레지스트리 밖 계열을 못 그림 | **넓힌다** — ⬜ 아직 안 했다 | 아래 ⬜ |
| 6 | 글자 가드 1,526건 | **레인으로 잡는다** — ✅ **2026-11-11 닫음**(`e91ca29`·`66cbb02`). 다시 재니 **1,092** 였고(11-03 수는 낡았다) 뿌리 **아홉**이었다 — 그중 **셋은 가드의 거짓 양성**(0×0 SVG 측정 노드 · 구르는 상자 밖 글리프 · **닫힌 `details` 안 글자**). 지금 **0/60화면×3폭** | `measure/text_guard.py` · `theme.ts::AXIS_BOTTOM_GUTTER`·`END_BADGE_GAP_PCT` |
| 7 | flow 를 다 차팅 | **코이핀 틀 ①** — 왼쪽에 스무 계열, 오른쪽 `lot` 3×3(상한 아홉) | `flow/intraday` |
| 7b | ⇧ 그 자리가 **장중뿐인가** | **아니다** [OWNER 2026-11-10] 「자리는 `flow/intraday` 말고도 **그냥 일별 외국인 매수세** 이런거(이런거 할 때는 어쩔 수 없이 **OHLC를 포기**해야겠지..)」 ⇒ 일별 계열은 **막대 + 누적 선** · 창 250거래일(#3 과 같은 수) | `flow/series` (새 탭 「주체 추이」) |

★ 「3D 표면」은 **없앨 것이 없었다.** `Surface.tsx` 는 이름과 달리 2D 히트맵이었고(소비자 0),
  [OWNER 2026-11-03] 이 지우기로 한 3D 서피스는 `:8200 /api/surface3d` — **자료 입구**라
  `risk.json`·PCA 가 읽는다. 그 결정은 이미 지켜져 있었다. **입구를 건드리지 마라.**

## 2026-11-11 · C3(화살표 글리프 금지) 집행을 **보류로 굳힌다**

[OWNER 2026-11-11] 「보수적인 방향으로 적당히 정해서 일단 밀자」 ⇒ **화면도 가드도 안 건드린다.**
⬜(「아직 안 했다」)를 ⏸(**보류 · 까닭 · 다시 열 조건**)으로 바꾼다 — ⬜ 로 두면 다음 세션이
집어 들고(2026-11-11 에 실제로 내가 그랬다) 매번 같은 값을 다시 잰다.

**잰 것 (2026-11-11)**

| | 수 |
|---|---|
| 옛 모양 `DeltaCell` 을 쓰는 파일 | **40** |
| 새 모양 `prim/Delta` 를 쓰는 파일 | **2** (`curve/curve/CurveTab` · `scan/sleeve`) |
| 옛 모양 ratchet(`delta-shape-allowance`) | 36파일 · **98건** · `milestones.delta-unified = false` |
| C3 를 전제로 선 자 | 넷 — `format::directionGlyph` · `check_font.py` MUST · `guards/missing-glyph` · 플랜트 한 펄 |

**왜 보류인가.** 집행하면 **40파일의 렌더 글자가 바뀌고**(스냅샷 패리티가 전부 빨개진다)
2026-11-02 의 **두 축 설계**(「글리프는 **수**를, 색은 **좋/나쁨**을」)가 **한 축으로 접힌다**.
그 설계는 `rules/frontend.md` 와 `lib/format.ts` 가 **일부러** 적어 둔 것이고, 금리 −3bp 가
`↘` 이면서 **초록**인 어긋남이 그 설계의 요점이다. ⇒ **되돌릴 수 없는 쪽이 아니라 멈추는 쪽**을 고른다.

⚠ **보류는 「C3 를 뒤집었다」가 아니다.** 오너 조항은 살아 있고, 다만 **집행 시점이 오너 몫**
이다. 그래서 두 ratchet 은 **그대로 둔다** — 옛 모양이 **더 늘지는 못한다**(새 파일 허용량 0).
⇒ 지금 상태: **옛 모양 40 · 새 모양 2 · 둘 다 안 늘어남.**

**다시 열 조건.** 오너가 ⓐ(집행) 또는 ⓑ(철회)를 고르는 것. 그때 같이 해야 하는 일:
  · ⓐ 라면 — 98건 이주 + 자 넷 수정 + `RULE_CHANGES.md` 에 등록(그래야 스냅샷 패리티 통과)
  · ⓑ 라면 — `prim/Delta` 에 글리프를 주고(두 모양이 같아진다) `delta-shape` ratchet 의 과녁을
    **「레지스트리 기반 방향」**으로 다시 적는다. ★ `prim/Delta` 의 진짜 값은 글리프 유무가
    아니라 **`good` 을 레지스트리에서 읽는 것**이다(손으로 적는 것을 **못 하게** 만든다) —
    그 값은 어느 쪽을 고르든 남는다.

---

⬜ **남은 레인 둘**
- ~~**`prim/Delta` 넓히기**~~ → ⏸ **2026-11-11 보류로 굳힌다 · 코드 변경 0.**
  적혀 있던 길은 둘이었다 — ⓐ 손잡이로 방향을 받게 **넓히거나** ⓑ 그 계열을 **레지스트리에
  넣는다**. 재 보니 **둘 다 틀린 길**이다.
  **잰 것**: 레지스트리 밖에서 `signed()` 로 변화를 적는 자리가 **223건**(flow 수량 · 입찰·발행
  금액 · FX·원자재 · 대차). 이것들은 **계열(Reading)이 아니다** — 레지스트리는 「읽은 값」의
  대장이고 거래량·금액은 거기 들어갈 것이 아니다 ⇒ ⓑ 는 대장의 뜻을 바꾼다.
  ⓐ 는 더 나쁘다: **`good` 을 손잡이로 받는 순간 손으로 적을 수 있게 된다.** 이 부품의 값은
  글리프 유무가 아니라 **`good` 을 레지스트리에서 읽는 것**이고(바로 위 ⏸ 항목이 같은 말을
  한다), `guards/delta-good` 의 「반드시 적어라」를 **적을 수 없게** 만든 것이 그 가드보다
  셌던 자리다. 넓히면 그 문을 다시 연다.
  ⇒ **갈래가 둘인 것이 맞다.** 레지스트리 계열의 변화는 `prim/Delta`(방향을 **못 고른다**),
  레지스트리 밖 수의 변화는 `lib/format` 의 `signed` + `toneClass`(색 이름을 짓는 곳은
  **거기 한 곳**이라 규약은 지켜진다). 「부품 하나가 둘을 다 해야 한다」가 전제였고 그 전제가
  틀렸다.
  **다시 열 조건**: 레지스트리 밖 자리에서 **색을 손으로 적는 일**이 실제로 생기는 것
  (= `toneClass` 를 안 거치고 `--sr-good`/`--sr-bad` 를 직접 쓰는 파일이 나오는 것). 그때는
  넓히는 것이 아니라 **그 한 줄을 막는 자**를 세운다.
- ~~**글자 가드 1,526건**~~ → ✅ **2026-11-11 · 0**. 11-03 의 수(`size-min` 726 · `size-hangul` 393 ·
  `overlap` 328 · `contrast` 30 · `outside-panel` 30 · `clip-y` 19)는 다시 재니 **1,092** 였다.
  「램프와 실제 렌더의 어긋남」이 맞았다 — 뿌리 아홉 중 여섯이 **FitChart 가 8px 로 지어진 것**
  (11-04)과 **램프가 11-05 에 닫힌 것** 사이의 틈이었고, **셋은 가드가 틀린 것**이었다
  (닫힌 `details` 안 글자가 상자를 갖는다 · 0×0 SVG 측정 노드 · 구르는 상자 밖 글리프).
  ⇒ ★ **1,526 을 한 줄씩 고치는 일이 아니었다** — 틴트 1,440 이 규칙 한 줄이었던 그 모양.
  ⚠ 지금은 `pnpm measure` 가 **1/5 빨강**으로 선다 — 「초록이 아니다」를 알고 있는 상태다.

---

## 2026-11-24 · 대차 종목 순위는 **비율 순**이다 [OWNER 결정]

> [OWNER 2026-11-24] 「Lending rank: record "ratio order (balance / issue size)" as an owner
> decision dated 2026-11-24 in the decisions file. No code change.」

`flow/holdings` 의 `Lending Monitor` 가 세우는 종목은 **오늘 `대차잔량 ÷ 발행액` 이 큰 순**
상위다. 코드는 이미 그렇게 돌고 있었고(`apps/web/scripts/dump_flow_monitor.py` 의
`sort_values("ratio")`) **고칠 것이 없다** — 이 글은 그 순위가 **누가 고른 것인지**를 못 박는다.

### 무엇이 대체됐나

| | 2026-11-20 까지 | 지금 |
|---|---|---|
| 순위 열쇠 | **잔량 절대액** | **비율(÷발행액)** |
| 그래서 뜨는 것 | 상위 열둘이 **전부 20·30년물**(큰 종목이 큰 잔량을 가진다) | 제 크기보다 많이 빌려간 종목 — 테너가 섞인다 |
| 묻는 물음 | 「시장에서 제일 많이 빌려간 종목」 | 「**제 크기보다** 많이 빌려간 종목」 |

둘 다 틀리지 않고 **다른 물음**이다. 비율로 고르는 쪽이 이 판의 나머지와 맞는다 —
자(`LEND_RULER_MAX` 0-50%)·1년 범위 띠·변화 점수가 **전부 비율 위에 서 있어서**, 순위만
절대액으로 되돌리면 자의 눈금과 띠가 뜻을 잃는다.

⚠ 이 결정 전까지 그 순위는 **레인의 판단이었고 등록된 적이 없었다**(커밋 `bcaf684` ·
까닭은 덤프 머리말에만 글자로). `docs/GAPS.md` 2026-11-24 절이 그걸 ⬜ 로 적어 뒀고,
이 결정으로 **닫혔다**.

---

## 2026-11-24 · 현물 표의 **축이 둘**이다 — PD 두 줄은 제 묶음으로 [OWNER 결정]

> [OWNER 2026-11-24] 「the two PD-adjusted rows are secondary-market net buying plus an
> auction share (60:40, [OWNER 2026-10-20]); the other nine rows are cash-axis figures from
> a different table. Move the two PD rows into their own group directly below.」

`flow/recap` › `Investor Monitor` 의 `KTB Cash` 자리는 **한 표 안에 축이 둘**이었다.

| 묶음 | 줄 | 수가 뜻하는 것 | 원천 |
|---|---|---|---|
| `국고 현물 (억원)` | 외국인 · 보험+기금 · 자산운용(공모/사모) · 종금/상호 · 정부 · 기타법인 · 개인 … | **현물 창구에서 그 주체가 산 양** | `DB_FI(by ky).국고통안_주체별순매수` |
| `PD 보정 — 유통 + 입찰 몫 60:40 (억원)` | 은행 (PD 보정) · 금융투자 (PD 보정) | **유통에서 산 양 + 그 날 입찰에서 받은 몫** | `infomax_API.ktb_investor` + `infomax_API.ktb_auction_result` |

★★★ **왜 떼나.** 같은 열에 선 수는 **같은 물음의 답**이라고 읽힌다. 축이 다른 줄을 한 묶음에
두면 열을 가로질러 더하거나(주체 합) 서로 견주게 된다 — 그 둘은 **더할 수 없는 수**다.
머리가 바탕을 몇 자로 적고(한 줄을 넘기면 표가 판을 넘는다 · 실측), 식과 원천 둘은
**머리 말풍선**이 한 문장으로 받는다. 60:40 은 [OWNER 2026-10-20] 이고 **나눠 받는다는
것이 사실 · 60 이라는 수가 가정**이라는 가름도 그 문장에 그대로 있다.

⚠ **수는 한 자도 안 바뀐다** — 줄도 값도 그대로이고 **서는 자리만** 옮겼다.
⚠ 대가 하나: 묶음 머리가 **줄 하나만큼**(37px) 자리를 먹으므로 1920×911 에서 보이는 주체가
  열에서 **아홉**이 된다(숨는 줄 1 → 2, 「외 N」이 그 수를 적는다). 맞춤 자에 그 머리를
  세어 줬다(`FlowBoard.tsx::pdHead`) — 안 세면 표가 판을 넘거나 줄이 조용히 숨는다.

---

## 2026-11-25 · **산점과 점 플롯은 한 관용구다** [OWNER 결정 · MUNINN 레인 1]

> [OWNER 2026-11-25] 「Scatter and dot plot become one idiom: the chart library's native
> scatter series (a dot plot is a scatter with one categorical axis). No hand-drawn SVG
> charts for either.」

전 탭 체크리스트의 「선·막대 밖의 관용구는 **둘**(산점·점 플롯)」이 **하나**가 됐다.

| | |
|---|---|
| 무엇이 바뀌나 | 점 플롯을 따로 세지 않는다 — **한 축이 범주인 산점**이고, 그리는 길도 산점과 같다 |
| 어떻게 그리나 | **차트 라이브러리의 산점 계열**. 손으로 그린 SVG 는 둘 다 금지다 |
| 왜 | 같은 그림을 두 이름으로 부르면 두 벌로 지어진다. 실제로 그렇게 됐다 — 2026-11-25 전수에서 `flow/recap`·`flow/holdings` 가 **손으로 그린 사분면 SVG** 이고, 목업이 요구한 점 플롯은 **제품에 하나도 없었다** |
| 언제 | **이 레인이 아니다.** 바꾸는 일은 FLOW 레인이고, 부품이 공유라 `docs/SHARED_QUEUE.md` #4 에 올려 뒀다 |

⚠ 같이 선 결정 둘(같은 날, 같은 자리에서 — 되물을 일을 줄이려 같이 적는다):

| 결정 | 오너 말 | 뜻 |
|---|---|---|
| **백분위 창은 1년** | 「Percentile window: stays 1 year, as labelled. Remove the "3-year" item from the checklist.」 | 화면의 `1Y Range`·`1년 자리`가 **맞다**. 체크리스트에서 그 항목을 뺀다 ⚠ `apps/web/lib/sources.json` 의 `bbg` 메모가 아직 「[D3] 백분위 창은 **3년 고정**」이라 적는다 — **둘이 어긋난다.** 레지스트리는 공유 자료층이라 이 레인이 안 고쳤다 |
| 히트맵·트리맵·워터폴은 **남는다** | 「Heat tables, the ORDERBOOK treemap and the SCENARIO waterfall stay.」 | 전수에서 「관용구가 둘을 넘는다」고 적은 셋은 **치지 않는다** |
| FICC Commodity 21계열 | 「FICC Commodity keeps its 21 series.」 | 목업의 일곱으로 줄이지 않는다 |

---

## 2026-11-26 · FICC Commodity 의 `1Y` 열은 **뺀 채로 둔다** [OWNER 결정 · A3]

> [OWNER 2026-11-26] 「fx/commodity lost the 1Y column without a note. Decision: it stays
> removed (1Y Range already shows it).」

| | |
|---|---|
| 언제 빠졌나 | `e57bca9`(2026-11-25) — 목업 `FICC_Commodity` 의 여덟 칸을 세우며 `CMDTY_COLUMNS` 에서 뺐다. FX 탭(`FX_COLUMNS`)은 그대로 들고 있다 |
| 왜 조용했나 | 커밋 글에 적히긴 했지만 **폭 산수 주석 안**이었다(「`1Y` 열을 뺐다 — 목업에도 없다」). 열이 사라지는 일은 **결정**이고 결정은 이 파일에 적는다 |
| 지금 | **뺀 채로 둔다.** 1년 자리는 `1Y Range`(250영업일 창의 백분위 + 띠)가 이미 들고, 1년 변화는 `Monthly Change` 열두 달이 든다 |
| 코드 변경 | **없다** |

---

## 2026-11-26 · 최신값 스냅샷은 **공표증명 규칙의 예외**다 [OWNER 결정 · B2]

> [OWNER 2026-11-26] 「Exempt latest-value snapshot cells from the publication-proof rule.
> Fill KR CPI from ECOS 901Y009 with the reference month. Add `ecos-901Y009` to the registry
> as snapshot-only with `used: false` for backtest and signal consumers.」

**규칙은 그대로 산다.** 바뀐 것은 그 규칙이 **어느 자리**를 지키는가다.

| | |
|---|---|
| 규칙 | 「ECOS 의 `date` 는 관측 기간이고 공표 시각이 아니다 — 공표를 증명한 계열만 그린다」(`dump_macro_common.EMBARGO_RULE`) |
| 까닭 | **미래참조.** 아직 공표 안 된 수를 과거 어느 날의 신호로 쓰면 백테스트가 그날 못 본 것을 본다 |
| 예외 | **최신값 스냅샷 한 칸.** 「지금 가장 최근 공표치가 얼마인가」 한 수이고 **과거로 되감지 않으므로** 미래참조가 성립할 자리가 없다 |
| 대가 | 공표 시각을 못 증명하는 대신 **기준월을 값과 같이 적는다**. 날짜 없는 최신값이 제일 위험하다 |
| 여전히 금지 | **되감는 소비자** — 백테스트 · 신호 · 사전등록 레인. 레지스트리의 `ecos-901Y009` 가 `used: false` 로 그 선을 들고, 같은 사실이 덤프의 `embargo.rows[].exemptWhy` 에도 선다 |
| 어디에 적혀 있나 | 까닭의 정본은 `apps/web/scripts/dump_macro_core.py::cpi_snapshot_block` 머리 **한 곳**이다. 화면(`macro/policy/page.tsx::SNAP_ECOS`)과 레지스트리는 **가리키기만** 한다 |

**첫 소비자 — 한국 소비자물가.** ECOS 901Y009 총지수(2020=100)에서 전년동월비를 낸다.

| | 앞(OECD 빈티지) | 뒤(ECOS 901Y009) |
|---|---|---|
| 값 | 2.88% | **2.82%** |
| 기준월 | 2026-09 | **2026-10** (한 달 빠르다) |
| 직전 공표 대비 | **없었다**(둘째 원천에 직전 공표 칸이 없다 ⇒ 변화가 `-`) | **−0.06%p**(2026-09 2.88% → 2026-10 2.82%) |
| 지수 | — | 120.73 / 117.42 |

OECD 빈티지는 **지우지 않았다** — ECOS 가 비는 날 그쪽으로 떨어진다(되돌아가는 순서).

### ⛔ 근원물가(한국)는 **이 예외로 안 열린다**

실측 2026-11-26: `ecos.parquet` 이 들고 있는 STAT_CODE 는 여섯
(`102Y001` · `191Y001` · `301Y013` · `802Y001` · `817Y002` · `901Y009`)이고, 그 여섯의
항목 이름 전수에서 「제외」·「근원」·`core` 가 든 것이 **0건**이다. 901Y009 는 COICOP
계층(총지수 → 식료품 → … )뿐이라 **특수분류(농산물및석유류제외 등)가 아예 없다.**
⇒ 근원물가를 세우려면 **수집기의 열쇠에 통계 코드를 더해야** 하고(`scripts/sources_gl.py`),
그것은 「수집을 넓히는」 결정이라 **오너 몫**이다. 지어내지 않고 빈 줄로 둔다
(그래서 `Core CPI y/y` 줄은 KR 칸이 비어 여전히 빠진다).

---

## 2026-11-26 · CURVE 열 셋을 뺀다 [OWNER 결정 · B6]

> [OWNER 2026-11-26] 「curve/curve 왼쪽 금리 표에서 **C+R/σ** 를 뺀다 · curve/spreads 에서
> **IRS z** 를 뺀다 · curve/credit 에서 **1Y** 와 **3Y** 를 뺀다.」

| 어디 | 뺀 열 | 무엇이었나 | 수는 어디로 |
|---|---|---|---|
| `curve/rates`(CURVE › 금리) | **C+R/σ** 62px | 3M 캐리+롤 ÷ σ(250일) | **줄 ⓘ** — 「C+R/σ +0.54」 짧은 이름표와 함께. 오너가 허락한 자리 |
| `curve/spreads` | **IRS z** 64px | IRS 다리의 PCA 적정가 괴리 z(스프레드가 아니다) | **아무 데도.** 호스트를 지어내지 않았다 — `pcaResidualZ` 는 `curve/factor`(PCA 탭)에 그대로 산다 |
| `curve/credit` | **1Y** 46 · **3Y** 46 | **스프레드의** 1년·3년 범위 자리 % | **아무 데도.** 남은 범위 자리 열은 「금리」(수준의 3년) 하나다 |

⚠ **오너가 적은 라우트 이름이 하나 어긋난다.** 「curve/curve 왼쪽 금리 표」로 적힌 것은
  실제로 **`curve/rates`**(CURVE › 금리)다 — `C+R/σ` 열 · 「변화 ↔ 100억 위험」 토글 ·
  기간 다섯(1D·MTD·1M·YTD·1Y) · 선물 줄이 **전부 그 탭**에 있고, `curve/curve` 는 커브
  겹쳐보기 표(커브·날짜·테너 여덟)뿐이라 그 열이 없다. **표로 가리킨 것이 분명해서 그 표를
  고쳤다.**

### 폭 — 뺀 만큼 상자도 내렸다

| 표 | 표 폭 | 왼쪽 상자 | 가로 넘침 |
|---|---|---|---|
| `curve/rates` | 549 → **492** | 560 → **500** | 0 (모든 토글·기간) |
| `curve/spreads` | 538 → **474** | 540 → **476** | 0 (기간 다섯) |
| `curve/credit` | 556 → **464** | 568 → **476** | 0 (기간 넷 × 테너 둘 × 열 6/6·3/6) |

남은 열은 **하나도 늘리지 않았다** — 빈 자리는 오른쪽 그림·행렬이 받는다.
`curve/rates` 의 Δ 열만 64 → 69 로 **5px** 올렸고 그 까닭은 아래 선물 줄 항목이다.

### 「열 6/6」 이름표가 **참이 됐다**

`curve/credit` 의 토글 글자가 「열 6/6 ↔ 열 3/6」인데 넓은 보기의 수 열이 실은 **여덟**
이었다(스프레드·Δ·벌어짐·수준·1Y·3Y·금리·평소). 둘을 빼서 **정확히 여섯**이 됐다 — 고치려고
한 것이 아니라 뺀 결과다.

### 선물 줄 — 머리와 뜻이 다른 것은 **일부러**이고, 이제 줄이 스스로 말한다

`curve/rates` 의 국채선물 세 줄은 열 머리가 「수준 · Δ 1D · %」인데 든 것은
**가격 · 내재금리 · 저평가**다(묶음 머리가 그렇게 적고 있었다). 선물에는 %수준도 Δ 도
1년 자리도 없어서 그 열들을 그대로 쓸 수 없고, 그래서 **의도된** 겹쳐 쓰기다.
⚠ 그런데 줄만 보면 `3.578` 이 「Δ 1D」 아래에 서서 **1일 변화로 읽힌다**(금리 변화가
3.578bp 인 것도 그럴듯하다 — 그게 고약한 점이다). 고친 길 셋:

1. 이름 아래 **둘째 줄**(`sub`)이 세 수의 차례를 적는다 — 「가격 · 내재 · 저평가」
2. 내재금리에 **`%`** 를 붙인다 — Δ 는 bp 라 `%` 가 붙을 수 없어 **한 글자가 가른다**
3. 줄 **ⓘ** 가 한 문장으로 적는다

②가 공짜가 아니었다: `3.578%` 는 잉크 **44px** 이고 64px 칸의 글자 자리가 41 이라
`tools/check_wrap.py` 가 세 창에서 **접힘 6건**을 집었다 ⇒ 그 열만 **69px**(5px 더)로
올렸다. 표가 492 로 상자 500 에 든다.

### 체크 줄과 안 체크 줄의 이름이 **한 왼쪽 끝**에 선다

실측 2026-11-26(1920×911): 고른 줄의 이름 글자가 안 고른 줄보다 **16px** 오른쪽에서
시작했다(`curve/rates` 69 ↔ 85 · `curve/spreads` 69 ↔ 85 · `curve/credit` 61 ↔ 77).
까닭은 고른 줄 앞에만 서는 **계열 색점**(8px) + 틈(8px)이다.

고친 자리는 **공유 부품 둘**이고, B6 가 그 예외다:
`src/ui/chart/swatch.ts` 에 색 없는 **빈 자리**(`slot`)를 더하고
`src/ui/data/DenseTable.tsx` 에 **옵트인 프롭 `alignNames`**(기본 **거짓**)를 뒀다.
기본을 참으로 두면 이 부품을 쓰는 **모든** 화면의 안 고른 줄 이름이 16px 옮겨 간다
([OWNER 2026-11-23] 「남의 화면은 한 자도 안 바뀌게」 · 같은 까닭으로 `hideHeaderPick`·
`noClip` 도 옵트인이다). 켠 곳은 CURVE 표 **셋**뿐이고, 리포 전체의 기본값으로 뒤집는
일은 `docs/SHARED_QUEUE.md` 에 올려 뒀다.
⇒ 셋 다 이제 **85px 한 선**이다(안 고른 줄·고른 줄·못 고르는 줄 전부).

### 같이 지운 것 — **그 열만 섬기던 것들**

`SpreadRow.pcaZ` 타입 · `zCell()`·`Z_BOLD`·`PCA_Z_DEF` · `page.tsx` 의 `pcaResidualZ`
호출과 `irsZ()` · 출처 줄의 「IRS z 는 … 스프레드를 잰 것이 아니다」 한 문장 · ⓘ 의
「IRS z — IRS 8테너 · 분해 N일 · 설명력 …」 · `CreditSector` 의 `pct`·`pct3y` 와
덤프 읽기 `spreadRange1y`·`spreadRange3y` · `curve/credit` 출처 줄의
「1Y·3Y 는 스프레드의 범위 자리 %」.
⇒ `tools/check_dump_consumers.py` 재실행: **마지막 독자를 잃은 상위 열쇠 0건**
(그 자는 상위 열쇠만 세고 `spreadRange*` 는 `credit_curve` 안의 **아래** 칸이다 ·
`risk.json::swap` 은 테너×테너 행렬이 계속 읽는다). 빨간 둘
(`flow_futures.products`·`ktb_redemption.redeemedCount`)은 **이 레인 전부터** 그렇다.

### ⚠ 남겨 둔 어긋남 하나 — 「금리」 열의 창이 **3년**이다

`curve/credit` 에 남은 범위 자리 열(「금리」)은 **수준의 3년** 백분위다. [OWNER 2026-11-25]
「Percentile window: stays 1 year, as labelled」와 어긋난다. 이 레인은 **빼라고 한 둘만**
뺐고 남은 열의 창을 바꾸지 않았다 — 바꾸는 것은 오너 결정이다.
