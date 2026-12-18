# 보류 중인 시각 결정 — 되살릴 자리까지 적어 둔다

브리프:

> “Do not carry over old styling decisions, the audit's §8 decisions, or owner style rules.
> **Those are on hold and will be revisited later as theme-token changes.**”

⇒ 이 판에서는 **Astryx 기본값**으로 짓는다. 아래는 **버린 것이 아니라 보류**이고,
되살릴 때는 전부 **테마 한 곳**에서 바뀐다(화면을 다시 고치지 않는다).

---

## 1. ★ 앞 세션이 테마에 **이미 구워 넣었던** 11개 — 걷어냈다

`themes/argus/argus.settings.json` 에 들어 있었다. 되살리려면 **아래 명령을 그대로** 치면 된다.

| # | 무엇 | 값 | 되살리는 명령 |
|---|---|---|---|
| 1 | 패널 반지름 | `4px` | `astryx experimental theme editor set argus --radius-container 4px` |
| 2 | 안쪽 반지름 | `3px` | `… set argus --radius-inner 3px` |
| 3 | 조작부 반지름 | `6px` | `… set argus --radius-element 6px` |
| 4 | 본문 글자 | `12.5px` | `… set argus --font-size-base 12.5px` |
| 5 | 작은 조작부 높이 | `26px` | `… set argus --size-element-sm 26px` |
| 6 | **표 줄 높이** | `26px` | `… set argus height 26px --on table-row` |
| 7 | **표 칸 여백** | `0 8px` | `… set argus padding "0 8px" --on table-cell` |
| 8 | **표 머리 칸 여백** | `0 8px` | `… set argus padding "0 8px" --on table-header-cell` |
| 9 | 본문 서체 | `Paperlogy,system-ui,sans-serif` | `… set argus --font-family-body "Paperlogy,system-ui,sans-serif"` |
| 10 | 제목 서체 | 같음 | `… set argus --font-family-heading "…"` |
| 11 | 강조색 | `#0054cc` | `… set argus accent "#0054cc"` |

명령 앞은 전부 `pnpm exec astryx experimental theme editor` 다. 한 번에 주려면
`new`/`set` 의 플래그로 묶을 수 있다(`--accent "#0054cc" --font ...`).

★★★ **값 11개가 전부 「옛 동결값」이었다.** 그래서 그 비계는 「나중에 쓸 빈 틀」이 아니라
**옛 디자인을 먼저 깔아 둔 것**이었고, 그 위에 재건하면 「Astryx 기본값을 따랐다」가
처음부터 거짓이 된다. 이것이 비계를 다시 만든 까닭이다(`INIT_DIFF.md` §5).

---

## 2. `CLAUDE.md` 의 오너 시각 결정 — 그대로 보류

이 판에서 **안 지킨다**. 어디서 되살리는지만 적는다.

| 결정 | 오너 말 | 되살릴 자리 |
|---|---|---|
| 라이트 고정 · 다크 없음 · 토글 없음 | [11-04] 「keep light-fixed, no dark mode, no toggle, no new hex」 | 테마 `mode` — `… set argus mode light-only`. **지금은 `both`** 이고 브리프의 탭별 관문이 **라이트·다크 스샷 둘**을 요구한다 |
| 서체 = 자체 호스팅 Paperlogy | [11-04] 「keep self-hosted Paperlogy」 | 위 §1 #9·#10 |
| 글자 램프 9/10/11/12/14/16/24/32 **+13·15** · 제목 15/700 · 본문 13 | [11-04 정정] 「the spec body is correct」 | 테마 `text-size` 다이얼 + `--text-*-size` 토큰 |
| 행 26px · 패널 물받이 8px · 반지름 2px | [11-04] | §1 #6·#7, 반지름은 #1(⚠ 오너 말은 **2px** 이고 비계에 구워진 값은 **4px** 였다 — 둘이 다르다. 되살릴 때 **어느 쪽인지 먼저 물어야 한다**) |
| 간격 램프 일곱 `0·2·4·6·8·12·16` · 세로 눈금 여섯 | `CLAUDE.md` 「램프 밖 수를 쓰지 않는다」 | 테마 `spacing` 다이얼 |
| 「색 팔레트 Navy/Cobalt/Orange — 접는다」 | [11-10] 「나중에 일괄로 color rule 넣어주지 뭐」 | `accent`/`neutral` 다이얼. **이미 접혀 있던 것**이라 새로 보류하는 것이 아니다 |

### ⚠ 보류가 **아닌** 것 하나 — 방향색

[OWNER 2026-11-09] 「이건 예외」 — 좋/나쁨 초록·빨강은 팔레트가 바뀌어도 **그대로 둔다**.
브리프도 같은 줄에 선다:

> “Direction/evaluation coloring: keep main's current semantics (axis A meaning),
> but implement it through Astryx tokens in ONE module (`src/ui/finance/semantics.ts`).”

⇒ **뜻(의미)은 축 A 라 안 바뀐다.** 바뀌는 것은 **어디에 적혀 있나**뿐이다:
`theme/direction.css` 의 `--sr-good`/`--sr-bad` → `src/ui/finance/semantics.ts` 가 Astryx
토큰(`--color-success-*`/`--color-danger-*` 또는 테마가 선언한 짝)으로 **한 곳에서** 짓는다.

---

## 3. 감사 §8 의 오너 결정 둘 — 브리프가 덮었다

`docs/audit/ASTRYX_LAYOUT_AUDIT.md` §8 이 「오너 결정 대기」로 남긴 둘:

| 감사 Q | 브리프가 어떻게 덮었나 |
|---|---|
| Q1 — 커브 표의 머리/값 정렬을 어느 쪽으로 맞출까 | **묻지 않는다.** 정렬은 Astryx `Table` 의 열 정의(`align`)가 머리와 칸을 **한 자리에서** 낸다 ⇒ 선택지가 사라진다 |
| Q2 — 열 폭을 적는 일을 어디까지 할까(148표·55파일) | **어차피 적는다.** Astryx `Table` 도 `width: pixel(n)`/`proportional(n,{minWidth})` 를 열마다 받고, 생략하면 「등분 + 60px 하한」이라 2026-11-13 에 재서 막아 둔 그 실패가 돌아온다 |

⇒ §8 은 **닫혔다.** 다시 열 일이 있으면 그것은 브리프를 바꾸는 일이다.
