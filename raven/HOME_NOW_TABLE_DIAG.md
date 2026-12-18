# home/now 표 두 판 — 고치기 전 진단 (2026-11-12)

범위: **FI Factor Heatmap** 과 **Global Yields** 의 **배치와 글자**만. 색값은 **하나도 안 바꾼다**
(히트맵 초록 틴트 · 변화 상승/하락 색 · 뒤진 줄의 흐린 색 전부 그대로).

---

## ① 두 판이 사는 파일

| 무엇 | 자리 | 줄 |
|---|---|---|
| 히트맵 | `apps/web/app/(shell)/home/now/FactorGrid.tsx` | 약 150 |
| 나라 × 테너 | `apps/web/app/(shell)/home/now/GlobalYields.tsx` | 약 90 |
| 둘을 세우는 자리 | `apps/web/app/(shell)/home/now/HomeBoard.tsx` | `Grow`/`Panel` 배분 |
| 셈(둘 다) | `apps/web/lib/home.ts`(`homeFactors`·`homeYields`) · `lib/homefi.ts`(`factorGrid`) | — |
| 패널 껍데기 | `apps/web/components/Panel.tsx` | 머리 = 제목 + 출처 한 줄 |
| 표 공통 규칙 | `apps/web/app/globals.css` `.sr-table` 절 (498~592) | — |
| 분절 컨트롤 본보기 | `apps/web/components/charts/RangeTabs.tsx:224-255` | 기간 탭 |

## ② 행 구분선이 **첫 열 다음부터 사라지는** 까닭 — 두 규칙이 겹친다

선을 긋는 자가 **칸 종류마다 다르다**:

```css
.sr-table th { box-shadow: inset 0 calc(-1 * var(--mark-hair)) 0 var(--color-line-strong); }
.sr-table td { border-bottom: var(--mark-hair) solid var(--color-hairline); }
```

★★★ **`th` 는 머리 칸만이 아니다.** 두 판 다 줄머리를 `<th scope="row">` 로 세운다
(히트맵의 `Short 3Y`, 나라 이름). 그래서 **본문 줄의 첫 칸**도 위 `th` 규칙을 받는다 —
`td` 와 **다른 색**(`line-strong` ↔ `hairline`)이고, 테두리가 아니라 **안쪽 그림자**다.

그 위에 두 번째 규칙이 얹힌다 (`globals.css:589`):

```css
@container (max-width: 700px) {
  .sr-table:not(:has(thead th:nth-child(7))) td { border-bottom-color: transparent; }
}
```

- 조건 둘 — **패널이 700px 보다 좁다** · **열이 여섯 이하**. 둘 다일 때 `td` 선을 **투명하게** 한다.
- 두 판 다 조건을 **둘 다 만족한다**: 히트맵 4열 · Global Yields 6열이고, 홈 가운데 열에서
  패널 폭이 **700px 미만**이다.

⇒ **`td` 선은 투명해지는데 `th` 의 그림자는 안 꺼진다.** 그래서 선이 **첫 칸에서만** 남고
둘째 칸부터 끊긴다. 결함은 「선을 안 그었다」가 아니라 **「끄는 자와 긋는 자가 서로 다른
칸을 본다」**이다.

⚠ **그래서 `globals.css` 를 못 고친다** — 저 두 규칙은 리포의 모든 표(실측 173개, 39화면)가
쓴다. 전역에서 고치면 이 두 판 말고 **전 화면의 표 선이 바뀐다.** 이 레인의 범위가 아니다.
⇒ **두 판에만 걸리는 수식 클래스**를 새로 두고 거기서만 덮는다.

## ③ 머리 글자와 줄 이름이 **파란** 까닭

같은 `th` 규칙의 한 줄이다 (`globals.css:524`):

```css
.sr-table th { color: var(--color-accent); font-weight: var(--font-weight-strong); }
```

`--color-accent` 는 **브랜드 파랑**이고, 링크색과 같은 토큰이다. 줄머리가 `th` 이므로
**나라 이름과 `Short 3Y` 도 같이 파랗다** — 누를 수 없는 글자가 링크처럼 보인다.
명세가 없애라는 「link-blue」가 이 한 줄에서 나온다.

⇒ 수식 클래스에서 머리는 **둘째 글자색 + 500**, 줄 이름은 **본문 글자색**으로 덮는다.
(`Panel` 의 상태 배지 파랑은 **안 건드린다** — 저건 표 글자가 아니라 상태다.)

## ④ 같이 드러난 것 — 이 레인이 고칠 것

| 자리 | 지금 | 까닭 |
|---|---|---|
| 열 폭 | `table-layout` 이 `auto` 다 | 내용이 바뀌면 열이 **흔들린다**. 명세가 고정 폭을 못박는다 |
| 히트맵 토글 | 몸통 맨 위에 한 줄 | 명세: 패널 머리 오른쪽으로. 몸통 한 줄이 그대로 비용이다 |
| 히트맵 범례 | 격자 아래 한 문장 | 명세: 제목 옆 info 아이콘 툴팁으로 |
| 국기 | `components/Flag.tsx` 가 줄머리에 | 명세: 뺀다 |
| 뒤진 줄 날짜 | 이름 옆 `text-legal` | 명세: 11px · 간격 4px · **줄 높이가 안 바뀌게** |
| `Panel` | 머리에 **동작 칸이 없다** · info 칸도 없다 | 토글·툴팁을 받으려면 부품에 자리를 내야 한다 |

⬜ **덧붙은 지시(같은 메시지)** — 「달러당 현지통화 · 원/100엔 · 달러/트로이온스 · 달러/배럴
… `2026-11-11 · curve_hist.json · govt` 요런것들도 다 없애 · 최대한 깔끔하게」.
⇒ 홈 패널 머리에서 **출처 파일 글자를 빼고 기준일만 남긴다**(기준일은 캐논이 요구하고
Global Yields 의 뒤진 줄 표시가 그 위에 선다). 단위는 **`%`·`bp` 만 남기고** 긴 꼬리를 뺀다.
히트맵 머리 글자는 명세가 못박은 `<날짜> · 조달 CD 91일 · 3M · bp` 를 쓴다.
