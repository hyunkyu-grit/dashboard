'use client'

import * as stylex from '@stylexjs/stylex'
import {HStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {MISSING, type Good} from '@/lib/format'
import {toneOf} from '@/src/ui/finance/semantics'

/* TODAY 의 **변화 한 칸** — 부호 붙은 수 하나, **글리프 없음**.
 *
 * ★★★ 색 규칙은 **HOME 과 같다**: 초록 = 원화 채권 데스크에 좋다(`toneOf(delta, good)`).
 *   금리 −11.5bp 는 **초록**이고, `good:'none'` 인 줄(환율 · 지수 · 커브 기울기 · 수급)은
 *   **부호만 적고 색을 안 입힌다** — 오르는 게 우리에게 좋은지는 포지션이 정하고 이 화면은
 *   포지션을 모른다. [OWNER 2026-11-23] 「새 색 함수를 만들지 않는다」 ⇒ 판정은
 *   `lib/format::toneOf` 하나뿐이고 여기서는 **어느 토큰을 칠하나**만 고른다.
 *
 * ★ 왜 **화살표가 없나**: HOME 의 `Delta` 는 템플릿을 따라 방향을 화살표 아이콘의
 *   success/error 색으로 말하고 수는 기본 잉크로 둔다. [OWNER 2026-11-23] TODAY 는
 *   **수 자체에 색**을 입히고 글리프를 뺀다 — 한 줄에 수가 둘(수준·변화)이라 화살표까지
 *   넣으면 줄이 세 토막이 된다.
 * ⚠ 그래서 이 부품은 **TODAY 안에만** 산다. 공유 `_fmt.tsx` 를 고치면 HOME·CAL 의 같은
 *   칸이 같이 바뀌므로 그 치환은 2단계의 제 커밋이다(`reports/` 에 등재).
 *
 * ── ⛔ **[OWNER 2026-11-30] 「no coloured text」의 «등재된 예외»다** (S4a) ──────────
 *
 * 그 결정은 수에서 색을 걷고 뜻을 **글리프와 바탕 틴트**에 싣는다 — 다른 자리는 전부
 * 옮겼다(`src/ui/data/ChgCell.tsx`). **이 한 화면만 안 옮겼고 그 까닭은 실측이다:**
 *
 *     python apps/web-astryx/tools/check_today_rail.py --worst   (2026-11-30)
 *       정렬 — 수준 0.0px · 변화 0.0px · 줄 키 최대 **24**
 *       키 — SNAPSHOT **394 ≤ 394**      ← **여유가 0px 다**
 *
 * ★★★ `check_today_rail.py::SNAPSHOT_MAX_H = 394` 이고 그 자의 주석이 **「늘리려면
 *   오너 결정」**이라 적는다. 그리고 그 자가 재는 셋은 **서로 묶여 있다**(그 머리말):
 *   슬롯을 넓히면 이름 칸이 줄어 **이름이 접히고**, 접히면 줄 키가 **24 → 40** 이 되어
 *   칸이 자란다(실측 2026-11-23: `LEVEL_W` 80 에서 `+12,541계약` 이 두 줄이 돼
 *   SNAPSHOT 이 394 → 410px 였다). ⇒ 글리프가 나올 **예산이 없다**.
 * ★ 그리고 이 자리에서는 그 규칙의 **까닭도 성립하지 않는다**: 색 글자를 막는 실측
 *   근거는 대비였고(`cal/events` 고른 줄의 **3.45:1**), 그것은 Astryx 의 **회색 고른-줄
 *   표면** 위에서 난 일이다. 이 화면의 수는 **흰 바탕**이고 같은 초록이 **5.1:1** 이다.
 *   `cal/events` 쪽은 원인에서 닫혔다(수가 `text` 가 됐다).
 * ⬜ **여는 길은 둘이고 둘 다 오너 몫이다**: ⒜ `SNAPSHOT_MAX_H` 를 올린다(= 카드가
 *   자란다 · 「창이 안 구른다」와 부딪칠 수 있다) ⒝ 이 칸의 수를 하나로 줄인다
 *   (수준이나 변화 하나를 뺀다). ⇒ `docs/SHARED_QUEUE.md` #27.
 * ⛔ **압축 `ChgCell` 변종을 만드는 길은 안 간다** — 변화 칸이 다시 **두 가지**가 되고
 *   그것이 R-7 이 없애려던 바로 그 상태다(FICC 는 %만, CURVE 는 bp만 서 있던 일).
 *
 * ⚠ 글자는 **부르는 쪽이 이미 지어서** 넘긴다(`_brief.ts::signedText`). 두 번째 서식기를
 *   만들면 반올림 경계에서 반드시 갈리고 그 차이는 눈에 안 띈다.
 */
const ink = stylex.create({
  /*  토큰은 `src/ui/finance/semantics.ts::TONE_TEXT` 의 그것이다 — stylex 는 들여온 상수를
      못 펴므로 글자로 적고, `today-spec` 가드가 둘이 같은지 **대사한다**. */
  good: {color: 'var(--color-text-success)'},
  bad: {color: 'var(--color-text-error)'},
})

export function Delta({
  value,
  text,
  good,
}: {
  /** 색을 고르는 **날 수**. 글자가 아니라 이것이 판정으로 간다. */
  value: number | null
  /** 이미 서식된 글자(부호·단위 포함). 빈 글자면 `-` 가 선다. */
  text: string
  good: Good
}) {
  if (!text) {
    return (
      <Text type="supporting" color="secondary" hasTabularNumbers>
        {MISSING}
      </Text>
    )
  }
  const tone = toneOf(value, good)
  if (tone !== 'good' && tone !== 'bad') {
    //   좋/나쁨이 없는 수(환율 · 지수 · 기울기 · 수급)는 **부호만** 적고 색을 안 입힌다.
    return (
      <Text type="supporting" hasTabularNumbers textWrap="nowrap">
        {text}
      </Text>
    )
  }
  /*  ★★★ **색은 감싼 칸에 칠하고 글자는 물려받는다** — 실측 2026-11-23: `Text` 에 `xstyle`
      로 색을 직접 주면 **안 먹는다.** 규칙은 CSS 에 분명히 있는데
      (`.x1caiuuo:not(#\\#)…{color:var(--color-text-success)}`) 부품이 제 색 클래스를
      따로 얹어서 둘이 안 합쳐지고 부품 쪽이 이긴다(글자가 회색 `rgb(71,71,71)` 로 섰다).
      ⇒ `color="inherit"` 로 부품의 색 규칙을 **비우고** 바깥 칸에서 물려준다. */
  return (
    <HStack gap={0} vAlign="center" xstyle={tone === 'good' ? ink.good : ink.bad}>
      <Text type="supporting" color="inherit" hasTabularNumbers textWrap="nowrap">
        {text}
      </Text>
    </HStack>
  )
}
