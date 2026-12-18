'use client'

import * as stylex from '@stylexjs/stylex'
import {Icon} from '@astryxdesign/core/Icon'
import {HStack, VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {MISSING} from '@/lib/format'
import {type Good, toneColor, toneOf} from '../finance/semantics'

/* 변화 한 칸 — **절대와 %가 한 칸에** [OWNER 2026-11-30 · 대기줄 #2].
 *
 * ── 왜 한 칸인가 ────────────────────────────────────────────────────────────
 * 체크리스트가 「Changes are shown as both absolute and percent」인데 지금은 둘을 쓰려면
 * **열을 둘로 나눠야** 한다. 그러면 그 탭만 폭이 달라져 이웃 탭과 정렬이 갈린다 — 실측:
 * FICC 두 탭은 **%만**, CURVE·GLOBAL 은 **bp만** 서 있었다. ⇒ **칸 부품이 진다.**
 * 열은 하나이고 칸이 두 줄이다(위 절대 · 아래 작은 %).
 *
 * ── 색은 글자에 **입힌다** [OWNER 2026-12-01 09:27] ─────────────────────────
 * ★★★ **2026-11-05 의 「no coloured text」 규칙은 이 결정이 대체한다.** 변화 값은
 *   **좋으면 초록 · 나쁘면 빨강**이고, 판정은 **좋/나쁨 의미**(`lib/format` 의 `Good`/
 *   `toneOf`)가 한다 — **날 부호만으로는 절대 칠하지 않는다.**
 *   까닭은 2026-11-24 목업이다: 승인된 열다섯 판 **전부**가 변화 값을 색으로 적었다.
 *   ⇒ 15/15 는 「디자이너가 규칙을 열다섯 번 어겼다」보다 **「규칙이 낡았다」는 증거**다.
 * ⚠ 글리프는 **수의 부호**를 따르고 색은 **좋/나쁨**을 따른다 — 금리 −3bp 는 **↘ 가
 *   초록**이다. 어긋남이 설계다(`docs/argus-good-bad-color`). 색이 글자에도 오는 지금,
 *   그 어긋남이 **한 칸 안에서** 보인다: 내려가는 화살표 + 초록 수.
 * ⚠ **`toneOf` 가 `null` 을 주는 두 자리는 여전히 안 칠한다** — 못 잰 값과
 *   `good:'none'`(z·저평가·DV01 처럼 좋/나쁨이 없는 양). 「모르는 것에 색을 입히면
 *   거짓말이다」(`lib/format` 머리말). 중립을 부르는 쪽이 따로 덮어쓰지 않는다.
 * ── 절대냐 %냐 — **한 칸에 색은 하나다** [OWNER 2026-12-01 09:43 · 목업 실측] ────────
 * ★★★ **목업을 세어서 정했다**(열다섯 판 전수, `_overnight/mockups/raven_mockups/`):
 *   · 금리·bp 판(`CURVE_*` · `GLOBAL_Policy` · `Main` · `SCAN_*` · `CAL_Mof` ·
 *     `FLOW_Holdings`) — **절대가 색을 받고** % 열은 **아예 없다**(절대 색 143칸).
 *   · `FICC_Commodity` — 절대와 %가 **나란히** 서는 유일한 꼴이고, 거기서 **절대는
 *     민무늬**(`<td>+0.93</td>` · 스타일 0)이고 **% 만** `color:#C2412D` 다(% 32칸).
 *   · `FICC_FX` — **둘 다 민무늬**다. USD/KRW 의 오름은 데스크에 좋/나쁨이 아니다
 *     ⇒ 우리 쪽 `good:'none'` 과 같은 판단이고, `toneOf` 가 `null` 을 주므로 **이미 맞다**.
 *   ⇒ 규칙: **% 줄이 서면 색은 % 가 받고 절대는 민무늬 · % 가 없으면 절대가 받는다.**
 *     「둘 다 칠한다」가 아니다 — 목업에 그런 칸이 **하나도 없다**.
 * ⚠ `SUMMARY.md` 의 (h) 줄은 이 점에서 **틀렸다** — 「Chg 1D/% 1D … all plain colored
 *   text」라 적었지만 원문의 `Chg 1D` 칸에는 스타일이 **없다**. 요약이 뭉갠 자리를
 *   **원문에서** 확인했다. 요약은 지도이고 원문이 땅이다.
 *
 * ★★★ **대비 — 2026-12-02 에 다시 쟀고 아래 수는 그 실측이다.**
 *   이 칸이 입히는 색은 **Astryx 의 의미 토큰**이다(`semantics.ts::TONE_TEXT` →
 *   `--color-text-success`/`-error`). 깔린 테마(`@astryxdesign/theme-neutral`)에서
 *   그 둘의 라이트 값은 **`#2f7d33` / `#c0262c`** 다:
 *
 *       흰 카드 (`--color-background-card` #ffffff)   5.12 / 5.91
 *       페이지 바탕 (`--color-background-body` #f1f1f1) 4.53 / 5.23
 *
 *   둘 다 AA(4.5)를 넘는다. **틴트 위에 글자를 얹는 자리는 없다** — `toneTint` 의
 *   소비자가 이 앱에 **0** 이다(실측 2026-12-02).
 * ⛔⛔ **이 주석이 반년 가까이 틀린 수를 들고 있었다 — 까닭을 남긴다.**
 *   앞 판은 여기에 `#07663d`/`#ab1a28` 과 **6.81 / 6.97**(카드)·**6.23 / 6.37**(바탕)·
 *   **4.87 / 4.85**(고른 줄 + 틴트)를 적었다. 그 수는 **옛 앱의 층**
 *   (`apps/web/theme/direction.css` 의 `--sr-good`/`--sr-bad`)이고 `tools/contrast_grid.py`
 *   가 **그 파일만** 읽고 있었다 ⇒ 「16/16 통과」는 **이 칸의 색을 센 적이 없다.**
 *   게다가 두 층이 **뒤바뀌어** 적혀 있었다: `rgb(47,125,51)`(=`#2f7d33`)을 「레거시
 *   `--sr-good`」이라 불렀는데 그것이 **바로 이 칸의 Astryx 토큰**이고, 레거시 쪽이
 *   `#07663d` 다. ⇒ **이름이 아니라 깔린 값을 읽어야 한다** — 그래서 2026-12-02 에
 *   `contrast_grid.py` 에 **새 앱 절**을 붙였다(토큰 이름은 `semantics.ts` 에서, 값은
 *   깔린 테마 CSS 에서 읽는다 · 심은 결함 3/3 에 빨개진다).
 * ✅ **`docs/SHARED_QUEUE.md` #24 는 닫혔다 — 2026-12-02 [OWNER A.2] 갈래 ⒝(왼쪽 선).**
 *   그 3.45:1 은 다른 층이 아니라 **바로 이 색**이었다(`#2f7d33` 을 고른-줄 표면
 *   `#d4d4d4` 위에서 재면 3.454 · 빨강 3.985 — 산수가 그 수를 그대로 재현했다).
 *   ★★★ **그런데 그 표면을 칠하는 자리가 제품에 없었다.** `aria-selected` 를 거는 자는
 *     Astryx `useTableSelection` 이고 **소비자가 0 개**이며(실측), 3.45 를 실측한 표
 *     (`cal/events` 「Overseas Data」)는 그 뒤 **없어졌다**. 아침 판(`6f1a7031`)이
 *     `globals.css` 의 범위 선언으로 4.57 을 만들었지만 **한 픽셀도 안 바꿨다.**
 *   ⇒ 고른 줄은 **바탕을 안 칠하고 왼쪽 선**으로 말한다(ORDERBOOK 격자 ·
 *     `inset 3px 0 0 var(--color-accent)`). 그러면 이 칸의 색이 서는 표면은 **흰 카드**
 *     하나이고 그 칸이 아래 게이트(4칸)에 이미 있다.
 *   ⚠ 아침 판의 발견 하나는 **참이고 남긴다**: 대기줄 #24 의 「**240** 이상이면 4.5 를
 *     넘는다」는 한 단계 낙관적이다 — 240(`#f0f0f0`)은 **4.492** 다.
 *   지키는 자: `apps/web/guards/selected-row-accent.test.ts`(바탕 칠과 범위 토큰
 *     재선언이 돌아오면 빨강 · 심은 결함 5/5).
 *
 * ── % 를 **언제 안 세우나** ─────────────────────────────────────────────────
 * ★★★ **금리와 스프레드의 % 변화는 뜻이 없다.** 3.650% → 3.620% 를 「−0.82%」로 적으면
 *   읽는 사람이 그것을 **−0.82%p** 로 읽는다(실제는 −3.0bp). 퍼센트의 퍼센트다.
 *   ⇒ `ofRate` 가 참인 칸은 **% 줄을 안 세운다**(빈 줄도 안 남긴다). 세우는 칸은
 *   **수준이 가격·지수·금액**인 것들뿐이다(환율 · 원자재 · 주가지수 · 잔액).
 * ⚠ 「% 를 못 셈했다」(`pct == null`)와 「% 가 뜻이 없다」(`ofRate`)는 **다른 일**이다.
 *   ★★★ **2026-12-01 12:50/12:55 — 그 차이를 «대시»가 지던 것을 «말풍선»으로 옮겼다.**
 *   전에는 `pct == null` 이면 % 줄이 **맨 대시**로 섰다. 그런데 그 칸은 색을 못 받으므로
 *   (색은 % 쪽이라고 적혀 있고 % 가 없으니) **대시가 떠 있는데 아무것도 안 칠해진** 칸이
 *   됐다 — 뜻을 지지도 못하면서 자리만 먹었다. ⇒ 이제 **% 줄이 아예 안 서고**, 색은
 *   **절대 줄**이 받고, 「못 셈했다」는 **칸의 말풍선**이 적는다(`pctMissingTip`).
 *   한 칸에 칠하는 수는 **늘 정확히 하나**다 — 이것이 그 불변식을 완성한다.
 *   앞은 자료가 없는 것이고 뒤는 정의가 없는 것이다 — 둘을 한 꼴로 적으면 다음 사람이
 *   「왜 어떤 줄만 %가 없나」를 묻는다. 그래서 꼭지가 둘이다.
 */

export type ChgCellProps = {
  /** 절대 변화 — bp(금리·스프레드)나 가격 단위. 색·글리프를 이 수가 정한다. */
  abs: number | null | undefined
  /**
   * 절대 변화의 **이미 지어진 글자**. 서식은 **부르는 쪽**이 짓는다 — 화면마다 부호
   * 규약과 소수가 다르고(`lib/format` 의 `signed`·`deltaText`), 여기서 한 꼴로 밀면
   * 그 화면의 수가 옛 판과 달라진다(`_fmt.tsx::Delta` 가 그 까닭을 적어 둔 그것).
   */
  absText: string
  /** 백분율 변화. `null`·`undefined` 면 **못 셈한 것**이고 아래 줄이 `-` 다. */
  pct?: number | null
  /** % 의 이미 지어진 글자. 없으면 `pct` 를 소수 둘로 적는다. */
  pctText?: string
  /** 좋/나쁨 짝. 기본은 `'down'`(내리면 좋음 — 금리·스프레드). */
  good?: Good
  /**
   * **이 칸의 수준이 금리냐 스프레드냐.** 참이면 % 줄을 **안 세운다**(위 머리말).
   * 기본이 `true` 인 까닭: 이 앱의 변화 칸은 대부분 bp 다. 가격·지수·금액 칸에서
   * **일부러 `false`** 를 적게 해서, 빠뜨렸을 때 **뜻 없는 %가 서는 쪽이 아니라
   * 안 서는 쪽**으로 틀리게 한다.
   */
  ofRate?: boolean
  /**
   * **열을 둘로 가른 꼴** — 이 칸이 둘 중 어느 쪽인가 [lane-c · 2026-12-02].
   *
   * ★★★ 왜 생겼나: 이 부품의 기본은 「한 칸 두 줄」이고 그것이 [OWNER 2026-11-30 대기줄 #2]
   *   다. 그런데 **FLOW 두 화면을 한 쌍으로** 맞추라는 지시(2026-12-02)가 「Chg 와 % 는
   *   **두 열**, 한 줄, 화살표 없음」이다 — 두 줄짜리 칸이 보유·대차의 줄 키를 **49** 로
   *   밀어 올려 수급의 **30** 과 안 맞는 뿌리였다.
   *   ⇒ **부품을 쪼개지 않는다.** 색을 고르는 규칙(§2.2 — % 가 서면 % 가 색을 받는다)이
   *     두 자리로 갈리면 한 자리는 반드시 낡는다. 프롭 하나로 **한 줄만** 그린다.
   * ⚠ 주면 **글리프를 안 세운다**(「no arrow glyphs」) — 한 줄이라 글리프가 수와 같은 줄에
   *   서고, 두 열이 나란히 서면 화살표가 두 번 보인다.
   * ⚠ 색은 여전히 **한 칸에 하나**다: % 를 셈했으면 `'pct'` 쪽만 칠하고 `'abs'` 는 민무늬 ·
   *   못 셈했으면 `'abs'` 가 칠하고 `'pct'` 는 대시다.
   * ⚠ 안 주면 **지금까지와 똑같다**(두 줄 · 글리프). 다른 부르는 쪽은 안 움직인다.
   */
  split?: 'abs' | 'pct'
}

/** `pct` 를 글자로 — 부르는 쪽이 글자를 주면 그것이 이긴다. */
function pctLabel(pct: number | null | undefined, text: string | undefined): string {
  if (text != null) return text
  if (pct == null || !Number.isFinite(pct)) return MISSING
  return `${pct > 0 ? '+' : ''}${pct.toFixed(2)}%`
}

/*  ★★★ **날 `style={{…}}` 이 아니라 «동적 StyleX»다** — `astryx-check` 가 `style={{` 를
 *    막고, 줄임 속성은 StyleX 가 **조용히 버린다**(`tools/check_dyn_style.py`).
 *    그래서 **낱개 속성** `color` 로 적는다.
 *  ★★★ **`null` 이고 `undefined` 가 아니다.** styleq 는 동적 값이 `undefined` 면 던진다
 *    — 색 없는 칸마다 한 번이고, 그 사고는 2026-11-30 에 이미 한 번 났다
 *    (`curve/spreads` 18개 · `scan/rv` 18개). `toneColor` 의 반환이 `string | undefined`
 *    인데 그 함수는 얼어붙은 레거시 앱도 보는 자리이므로 **저쪽 타입은 안 건드리고
 *    이 경계에서 `?? null`** 로 받는다(`TintCell` 과 같은 손).
 */
const ink = stylex.create({
  v: (c: string | null) => ({color: c}),
})

export function ChgCell({
  abs,
  absText,
  pct,
  pctText,
  good = 'down',
  ofRate = true,
  split,
}: ChgCellProps) {
  const tone = toneOf(abs, good)
  //   ★★★ **묻는 것이 바뀌었다** [OWNER 2026-12-01 12:50]. 09:43 판은 「금리인가」로 색을
  //     갈랐고(`showPct = !ofRate`), 그래서 **금리가 아니면서 % 를 셈할 수 없는 칸**에서
  //     % 줄이 **맨 대시**로 서고 「% 가 있다」는 이유로 절대 줄이 민무늬가 됐다 —
  //     **대시만 뜨고 아무것도 안 칠해졌다.** 규칙은 맞았고 **조건이 틀린 질문**이었다.
  //   ⇒ 이제 「**보일 % 가 있나**」로 묻는다. 셈이 안 되면 그 줄은 **서지 않고**(강제 대시
  //     없음) 색은 절대 줄이 받는다. 한 칸에 칠하는 수는 **늘 정확히 하나**다.
  const pctStr = pctLabel(pct, pctText)
  const hasPct = !ofRate && pctStr !== MISSING
  //   「% 를 못 셈했다」는 **사실을 안 버린다** — 말풍선으로 옮긴다 [OWNER 2026-12-01 12:55].
  //   ⚠ 「못 셈했다」(`pct == null`)와 「뜻이 없다」(`ofRate`)는 여전히 **다른 일**이다:
  //     앞은 자료가 없는 것이고 뒤는 정의가 없는 것이다. 전에는 대시가 그 차이를 졌는데,
  //     대시가 아무것도 안 칠하는 칸이라 **뜻을 못 지고 있었다** ⇒ 자리를 옮겼다.
  //   ⚠ **`title` 은 Astryx 어느 부품에도 못 준다** — `BaseProps` 가 「footgun」 이라며 전
  //     부품에서 **일부러 뺐다**. 말풍선은 `Tooltip` 부품이 지고, 그 꼴은 사촌 칸
  //     `TintCell.tsx:140` 과 **같다**(`tip == null ? inner : <Tooltip …>`). 두 번째 길을
  //     내지 않는다.
  const pctMissingTip = !ofRate && pctStr === MISSING
    ? '% 변화를 셈하지 못했다. 밑변(직전 값)이 없다. 절대 변화만 적는다.'
    : undefined
  const glyph = tone === 'good' || tone === 'bad'
  /*  ── 열을 둘로 가른 꼴 — **한 줄 · 글리프 없음** [lane-c · 2026-12-02] ─────────
      색 규칙은 위 머리말의 그것 그대로다(§2.2): 보일 % 가 있으면 **% 가 칠하고** 절대는
      민무늬 · 없으면 **절대가 칠한다**. 두 열이 각자 이 함수를 부르므로 두 칸의 판정이
      **같은 줄에서** 나온다 — 그래서 부품을 쪼개지 않았다. */
  if (split) {
    const litPct = pctStr !== MISSING
    const text = split === 'abs' ? absText : pctStr
    const lit = split === 'abs' ? !litPct : litPct
    const one = (
      <Text
        hasTabularNumbers
        color={text === MISSING ? 'secondary' : undefined}
        xstyle={text === MISSING || !lit ? null : ink.v(toneColor(abs, good) ?? null)}
      >
        {text}
      </Text>
    )
    return pctMissingTip == null || split === 'pct' ? (
      one
    ) : (
      <Tooltip content={pctMissingTip}>{one}</Tooltip>
    )
  }
  const inner = (
    <VStack gap={0} hAlign="end">
      <HStack gap={1} vAlign="center" hAlign="end">
        {glyph ? (
          <Icon
            icon={(abs ?? 0) >= 0 ? 'arrowUp' : 'arrowDown'}
            size="xsm"
            color={tone === 'good' ? 'success' : 'error'}
          />
        ) : null}
        {/*  ★ **% 줄이 없을 때만** 이 수가 색을 받는다(머리말의 목업 실측). % 가 서는
         *    칸에서는 색이 **% 쪽**이고 이 줄은 민무늬다 — `FICC_Commodity` 가 그 꼴이다.
         *    못 잰 값은 `secondary` 그대로: `MISSING` 에 방향색을 입히면 없는 판정을
         *    지어내는 것이다. */}
        <Text
          hasTabularNumbers
          color={absText === MISSING ? 'secondary' : undefined}
          xstyle={absText === MISSING || hasPct ? null : ink.v(toneColor(abs, good) ?? null)}
        >
          {absText}
        </Text>
      </HStack>
      {/*  ★ 이 줄이 서면 **색은 이 줄이 받는다**(위 절대 줄은 민무늬) — 목업 실측.
       *    ⚠ 전에 여기 적혀 있던 「못 셈한 `-` 는 `secondary` 로 남는다」는 **낡았다** —
       *    이제 셈이 안 되면 **이 줄이 아예 서지 않는다**(강제 대시 없음). 못 셈한 사실은
       *    칸의 말풍선이 진다. */}
      {hasPct ? (
        <Text
          type="supporting"
          hasTabularNumbers
          xstyle={ink.v(toneColor(abs, good) ?? null)}
        >
          {pctStr}
        </Text>
      ) : null}
    </VStack>
  )
  //   말풍선은 **있을 때만** 씌운다 — 없는 칸에 빈 포장을 두르지 않는다(`TintCell` 과 같은 꼴).
  return pctMissingTip == null ? (
    inner
  ) : (
    <Tooltip content={pctMissingTip}>{inner}</Tooltip>
  )
}
