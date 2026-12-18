# 손으로 쓴 CSS — 원장 (목표: **0에 가깝게**)

규칙(브리프): Astryx 의 **프롭·토큰·테마 덮어쓰기 가운데 어느 것으로도** 표현할 수 없을 때만
CSS 를 쓴다. 쓸 때마다 **파일·줄·까닭·먼저 확인한 Astryx 수단**을 여기 적는다.

| 파일 | 줄 | 무엇 | 왜 Astryx 로 안 되나 | 먼저 확인한 것 |
|---|---:|---|---|---|
| `app/globals.css` `.cv-list` | **1** | `flex: 3 1 380px` → `3 1 520px` | **옛 층을 고친 것이지 새 CSS 가 아니다.** 화면 뼈대(`.cv-body`/`.cv-list`/`.cv-right`)는 아직 `globals.css` 에 있고(3단계에 Astryx `Layout` 으로 옮긴다) 그 비율 한 수가 Astryx `Table` 의 **안 접히는 머리 칸**을 못 담았다 | ① 열 폭을 재서 줄여 봤다 — 머리 글자가 **522px** 를 요구한다 ② 머리를 `Text type="supporting"` 으로 줄였다(그래도 모자람) ③ `textOverflow` 는 **몸통 전용**이고 머리는 늘 자른다(문서) ⇒ 남은 길은 폭뿐 |

**새로 쓴 CSS 0줄** · **옛 층에서 고친 1줄.** 1단계·2단계에서 늘면 그 줄이 여기 선다.

⚠ 이 한 줄은 `COMPOSITION_CHANGES.md` C1 과 **같은 변경**이다 — 치수라서 여기, 비율이라서
거기에 적는다. 두 자리에 적는 대신 한쪽이 다른 쪽을 가리킨다.

---

## 적기 전에 묻는 순서

1. **부품 프롭** — `pnpm exec astryx component <Name> --dense` 로 읽는다. 추측한 프롭은 쓰지 않는다.
2. **토큰** — `pnpm exec astryx docs tokens`. 역할에 맞는 토큰이 있나.
3. **테마 덮어쓰기** — `pnpm exec astryx theme targets <Part>` 가 주는 자리에 **표준 CSS** 를 쓴다
   (`astryx experimental theme editor set <theme> <prop> <value> --on <part>`).
   ★ 감사 게이트 3번: 행 26px·본문 12.5px 까지 **전부 여기서 된다** — `swizzle` 도
   StyleX 빌드설정도 필요 없다.
   ⚠ 단, 이 판에서 테마는 **Astryx 기본값 그대로** 둔다(`ON_HOLD_STYLE.md`) ⇒
   「테마로 되는 일」을 CSS 로 적는 것은 특히 안 된다. **보류 목록에 한 줄 더하는 것**이 맞다.
4. 셋 다 아니면 — **`GAPS.md` 에 적고 마른 실행**을 돌린다. 그래도 지금 필요하면 여기 적는다.

## 철거할 옛 층 (3단계)

| 층 | 어디 | 지금 참조하는 자리 |
|---|---|---|
| `app/globals.css` | 904줄 — 토큰 · `.sr-table` · 패널 규칙 | 전 화면 (2단계가 줄여 간다) |
| `theme/direction.css` | `--sr-good` · `--sr-bad` | `src/ui/finance/semantics.ts` 로 이사 |
| `theme/motion.css` | 전이·동작 | |
| 화면 전용 CSS (`spreads.css` 류) | 커브 섹션 | 그 탭을 옮길 때 |
| Tailwind 4 | `@tailwindcss/postcss` · `tailwindcss` | **마지막까지 남는다** — 다리를 타는 자리를 3단계가 목록으로 적는다 |

⛔ **순서를 뒤집지 마라.** `globals.css` 를 먼저 지우면 아직 안 옮긴 탭이 민무늬가 된다.
「아무것도 참조하지 않는다」를 **센 뒤에** 지운다.
