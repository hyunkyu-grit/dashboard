# CLAUDE

Project-specific guidance for AI coding agents.

<!-- ASTRYX:START -->
Astryx v0.7.16 · 174 components
CLI: run every command as `pnpm exec astryx <cmd>` (shown below as `astryx ...`).

SETUP (once, in app entry e.g. main.tsx) — without these, components render unstyled:
  import "@astryxdesign/core/reset.css";
  import "@astryxdesign/core/astryx.css";

WORKFLOW — start every page from a template, never from scratch:
1. `astryx build "<idea>"` — names the template to scaffold from and the parts it lacks.
2. `astryx template <name> <path>` — scaffold it; keep its frame, gap and padding; replace the content.
3. `astryx template <Block>` for parts it lacks; `astryx component <Name>` to read props before using one.
Changing an existing page? Keep it: skip step 2 and add blocks/components inside its sections.
Before you deliver a build, run `astryx doctor --built <dir>`; don't deliver it if it fails.

RULES:
- No <div> — components handle all layout and spacing.
- Read `astryx docs layout` before changing a template's frame.
- Dense data = rows (Table, List/Item), not Card-wrapped lists. Badge = counts only.
- Style with component props first, then tokens (var(--color-*|--spacing-*|--radius-*)). No raw hex/px. No StyleX/Tailwind compiler here — don't use xstyle/utility classes directly. Some templates use StyleX and need a compiler plugin; see `astryx docs styling-overview`.
- THEMES: palettes and custom colors go through the theme, never :root overrides. To make or change a theme (colors, fonts, corners, spacing, a look from a picture), prefer the experimental theme editor over hand-written theme files: `astryx experimental theme editor new <name> --like neutral`, then `editor set <name> <thing> <value>` or `editor how "<what you want>"`; wire it with `astryx theme add <name>`; after each change look at it with `astryx experimental theme editor show <name> --png` and open the PNGs it writes (changes nothing in the app); a theme change is not done until you have looked at the pictures. In code, extend an imported theme to customize it; `theme eject <slug>` only forks source. See `astryx docs theme`.
- SELF-CHECK: re-read the file; replace any raw <div>/<span>, imported .css/@apply, or hardcoded #hex/px with the component or a token.

`astryx help` lists every command. Key ones beyond the workflow:
  search "<query>"   find any component / hook / doc / template
  discover <words>   integrations you could add
  docs <topic>       getting-started, principles, tokens, theme … (`astryx docs` lists all)
  docs cli           commands and API reference
  docs authoring     build an integration package, and every field it holds
  upgrade --from <old version> --apply   run after a dependency bump
<!-- ASTRYX:END -->

## Argus 규칙, 배치와 래퍼 (2026-11-20)

- 배치를 바꾸는 변경(Layout/Grid/Stack 구조 · 간격 · 열 나누기)은 `astryx docs layout`을 먼저 실행하고,
  실행한 명령을 보고서에 적는 것으로 시작한다. 부품 프롭은 추측하지 않는다. `astryx component <Name>`.
- TODAY는 `course-detail` 템플릿을 접고 대시보드 형태다. 오너 결정 2026-11-23. `today/home`은
  제목 한 줄 + `HStack` 세 열(왼 400 `SNAPSHOT`·`LOOKING AHEAD` · 가운데 fill `OVERNIGHT`·`READ` ·
  오른 400 `RATES VIEW`), `today/archive`는 표 하나다. 둘 다 1440x810·1920x1080에서 창이 스크롤되지 않고
  스크롤되는 칸은 `today.read`·`today.archive` 둘뿐이다(검사기: `tools/check_today_rail.py`).
- RATES 티켓의 근거 번호를 '칸'으로 가르지 마라 [실측 2026-11-23]. `VStack width=18~20px`로
  떼면 글자 폭이 374 → 352px로 줄고 88자가 세 줄에서 네 줄이 된다. 근거 셋이 188 → 296px,
  1440 최악에서 남는 자리가 −54px다(게이트가 막는다). 번호는 글과 같은 흐름(`I 가나다…`)이다.
  `ROMAN_W`라는 이름이 돌아오면 `today-spec.test.ts`가 실패한다. 캡은 `ficc_morning.SCHEMA`와
  `tools/today_worst_case.json::ticket.caps` 두 곳이 같아야 하고 테스트가 그 둘을 댄다.
- 그래서 TODAY도 `Panel`(`src/ui/shell/Panel.tsx`)을 쓴다. 측정 손잡이(`sr-panel`·`data-panel-id`)와
  ⓘ 슬롯이 거기 있고, '숫자 N/N' 같은 자료 품질 계기는 ⓘ 뒤다. 템플릿 구조를 되살리지 마라.
- 래퍼는 앱 전용 동작(제목·ⓘ·측정 손잡이·고정 열 폭·계열 켜기)만 든다. Astryx가 프롭/패턴으로 주는 것
  (padding · gap · density · size · borders · 제목+스크롤되는 몸통 = Card+Layout)을 래퍼가 다시 짜면 뺀다.
  순수 통과 래퍼는 지우고 부품을 바로 쓴다.
- 옛 앱 UI를 수입하지 않는다. `@/components/**`·`@/app/**` 가운데 `.tsx`는 금지다(`astryx-check`가 막는다).
  `.ts`(자료 `_data`·`_read` · 셈 `heat`·`delta`·`curveAxis`)만 허용한다. 이 레인의 전제는 '자료와 셈은 그대로'다.
- `xstyle`로 `Card`에 padding/width/height를 적지 않는다. 프롭이 있다(`astryx-check`가 막는다).
  `Table`은 폭 프롭이 없어 `xstyle`(`FIT.table`)이 공식 통로다.
