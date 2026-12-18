# `astryx init` 이 바꾼 것 — 전수 · 2026-11-16

앞 세션이 설치와 `init` 을 **중간까지** 하고 멈췄다. 이 문서는 **디스크를 읽어서** 그것을
가르고, 무엇을 끝냈고 무엇을 **되돌렸는지** 적는다.

> ⚠ 작업 트리에는 Astryx 와 **상관없는** 미커밋 변경이 섞여 있다. 아래 §4 가 그것을 가른다 —
> 가르지 않으면 다음 사람이 「init 이 `globals.css` 를 고쳤다」로 읽는다.

---

## 1. 의존성 — 정확한 버전 넷 (스테이지에 올라 있다)

`apps/web/package.json` · `pnpm-lock.yaml`

| 패키지 | 버전 | 자리 |
|---|---|---|
| `@astryxdesign/core` | `0.7.16` | dependencies |
| `@astryxdesign/theme-neutral` | `0.7.16` | dependencies |
| `@stylexjs/stylex` | `0.19.1` | dependencies (Core 의 peer) |
| `@astryxdesign/cli` | `0.7.16` | devDependencies |

✅ **`^`·`~` 가 없다** — 베타 패키징이라 못 박는 것이 맞다(감사 게이트 6번: 0.6→0.7 에
테마 호환 선택자가 **제거된 전례**).

⬜ **`engines.node` 는 아직 `>=20.19`** 다(리포 뿌리 `package.json`). Astryx CLI 는
`>=22.13.0` 을 요구하고 이 PC 는 `v24.18.0` 이라 **돌기는 돈다** — 선언만 낡았다.
올리는 것은 한 줄이고 **다른 세션의 예약작업까지 보는 결정**이라 여기서 안 건드렸다.

## 2. `apps/web/AGENTS.md` — Astryx 안내 블록

`<!-- ASTRYX:START -->` … `<!-- ASTRYX:END -->` **32줄**이 붙었다(설정·워크플로·규칙·명령).
`next dev` 가 쓰는 `<!-- …:nextjs-agent-rules -->` 블록 **아래**에 있고 서로 안 겹친다.
⇒ **그대로 둔다.** 이 파일은 `next dev` 가 스스로 다시 쓰는 파일이라
(파일 자신이 그렇게 적는다) 미커밋으로 남겨 두면 다음 세션이 또 본다 ⇒ **같이 커밋한다.**

## 3. `pnpm-workspace.yaml` — ★ **자리표를 그대로 남겨 두고 멈췄다**

`init` 이 적은 것은 **글자 그대로**:

```yaml
allowBuilds:
  '@astryxdesign/cli': set this to true or false
  '@astryxdesign/core': set this to true or false
```

★★★ **이 줄 때문에 `pnpm` 의 모든 명령이 rc 1 로 죽었다** — `pnpm test` 도 못 돌았다
(`[ERR_PNPM_IGNORED_BUILDS]` → `Command failed with exit code 1`). 「init 이 중간에 멈췄다」가
아니라 **리포가 멈춰 있었다.**

⇒ 둘 다 **`false`** 로 적었다. 브리프 지시(「승인하지 말 것」)와 같고, 까닭을 파일에 적었다:
배포 패키지는 **미리 컴파일돼** 오므로 postinstall 없이 `astryx doctor` 가 **fail 0** 이다.

## 4. ⛔ init 이 **안 한** 변경 — 섞여 있던 것 넷

| 파일 | 무엇 | 누가 |
|---|---|---|
| `apps/web/app/globals.css` | `.cv-row` 의 가로 여백에 **「8px 을 12px 로 올리지 마라」** 주석 7줄 | 2026-11-16 배치 감사(§5.1 의 되돌린 수리) |
| `apps/web/tsconfig.json` | `include` 에 `.next-check/**`·`.next-audit/**` 넷 | 감사 하네스 |
| `apps/web/next-env.d.ts` | `.next-prod/types` → `.next/dev/types` | **`next dev` 가 스스로 쓴다** |
| `diag/scroll_audit.json` · `diag/text_guard.json` | 측정 산출물 | 감사 |

⇒ **커밋을 쪼갠다.** Astryx 커밋에는 §1~§3 만 담고 위 넷은 따로 간다.

## 5. 테마 — ★★★ **되돌렸다.** 앞 세션이 «동결값 11개»를 이미 구워 넣었다

`astryx experimental theme editor new argus --like neutral` 로 만든 비계가
**깨끗한 neutral 사본이 아니었다.** `themes/argus/argus.settings.json` 에 **설정 11개**가
들어 있었고 그것은 전부 **옛 동결값**이다(행 26px · 본문 12.5px · 반지름 4px ·
Paperlogy · 칸 여백 8px …).

브리프가 정면으로 금한 것이다:

> “Do not carry over old styling decisions, the audit's §8 decisions, or owner style rules.”
> “Theme: Astryx neutral, defaults only. … make no visual changes to it in this pass.”

⇒ `themes/argus/` · `src/themes/argus/` · `src/astryx-themes.ts` 를 **지우고 다시 만들었다**:

```
pnpm exec astryx experimental theme editor new argus --like neutral     # settings: []
pnpm exec astryx theme add argus                                        # src/astryx-themes.ts 생성
```

지금 `argus.settings.json` 은 `"settings": []` 이고 `"like": "neutral"` · `"mode": "both"` 다.
**지운 11개는 한 줄도 안 버렸다** — 되살릴 명령까지 `ON_HOLD_STYLE.md` 에 옮겼다.

⚠ `argus.theme.ts`(「한 번 쓰고 네 것」)에는 **손으로 고친 자리가 없었다**(생성 골격 그대로).
그래서 지우고 다시 만드는 것이 아무것도 안 잃었다.

## 6. `init` 이 쓴 파일 — 전수 (전부 미추적)

```
apps/web/src/astryx-themes.ts                  ← `theme add` 가 쓴다. 앱 뿌리에서 한 번 배선한다
apps/web/src/themes/argus/*                    ← 앱 사본(8파일). **손으로 안 고친다**
apps/web/themes/argus/*                        ← 테마 편집기의 원본(settings·history·pictures 등)
```

⬜ **아직 배선 안 했다** — `astryx doctor` 의 warn `theme-module-import` 가 그 사실이다.
배선은 **1단계**에서 `app/layout.tsx` 에 한 번 한다:

```tsx
import {Theme} from '@astryxdesign/core/theme'
import {themes, defaultThemeSlug} from '@/src/astryx-themes'
<Theme theme={themes[defaultThemeSlug]}><App /></Theme>
```

## 7. `astryx doctor` — 재검 (브리프 지시)

```
pass 18 · warn 3 · fail 0 · info 9
```

| warn | 뜻 | 언제 사라지나 |
|---|---|---|
| `theme-module-import` | `src/astryx-themes.ts` 를 앱이 아직 안 가져온다 | 1단계 배선 |
| `theme-fonts` | 외부 서체 import 때문에 `Paperlogy`·`Figtree` 적재를 **증명 못 한다** | Paperlogy 는 자체 호스팅이라 증명이 원리상 안 될 수 있다 — 2단계에 다시 본다 |
| `themes` | 위 둘의 묶음 | — |

✅ **postinstall 없이 fail 0** 이다 — §3 의 `false` 가 안전하다는 증거다.
