'use client'

import * as stylex from '@stylexjs/stylex'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {MISSING} from '@/lib/format'
import {TINT_PCT, stepTint} from '@/components/curve/heat'

/* **틴트 격자의 칸 한 벌** — 여섯 행렬이 같은 칸을 쓴다 [OWNER 2026-11-30 · R-3].
 *
 * 쓰는 자리 여섯: `curve/rates` · `curve/spreads`(둘 다 `HeatTable`) ·
 * `scan/rv` 의 **Rich/Cheap** 과 **3M 캐리+롤**(`scan/rv/_Matrix.tsx`) ·
 * `fx/fx` 와 `fx/commodity` 의 **Monthly Change**(`fx/_MonthlyChange.tsx`).
 *
 * ── 왜 «칸»이 공유 단위인가 ────────────────────────────────────────────────
 * 여섯의 **열 정의·폭·누르는 짓**은 정당하게 다르다(테너 축 ↔ 달 축, 분위 틴트 ↔ 열 안
 * 순위, 계열 켜기 ↔ 이력 고르기). 같아야 하는 것은 **칸의 생김새**다: 틴트가 어디까지
 * 칠해지나 · 둘째 줄이 서나 · 단위가 어디 붙나 · 못 잰 칸이 무엇으로 보이나 · 말풍선에
 * 무엇이 드나. 그 다섯이 여섯 자리에 **따로 적혀 있었고**, 그래서 갈렸다.
 * ⇒ 하나의 거대한 표 부품을 만들지 않는다(두 틴트 원천 × 두 상호작용 × 두 줄 수를 한
 *   부품에 넣으면 그 부품을 아무도 안 읽는다). **칸을 공유한다.**
 *
 * ── 지키는 규칙 ────────────────────────────────────────────────────────────
 * · **흰 틈이 없다** [OWNER 2026-11-30]. 칸은 `width: 100%` 로 가장자리까지 칠하고,
 *   표의 `dividers` 는 **`'rows'`** 다 — 세로 칸 사이에 선을 그으면 그 1px 이 흰 틈이
 *   되어 농도가 **띠로 안 읽힌다**. ⚠ `DESIGN_SPEC` §7 의 「칸 사이 1px 흰 틈」은 이
 *   결정이 **대체했다**(그 절을 같이 고쳤다).
 * · **색 규칙 하나** — 틴트는 `heat.ts::stepTint` 의 **네 단**(`TINT_PCT` = 8·18·28·40%)
 *   이고 색은 좋/나쁨 토큰이다. 두 번째 판본을 만들지 않는다.
 *   ⚠ 「연한 틴트」는 그 램프가 **이미** 그것이다 — `DESIGN_SPEC` §2 의 「알파 0.10~0.40」
 *     안이고, `theme/direction.css` 의 `--tint-1..4` 와 **같은 수**여야 하며
 *     `tools/contrast_grid.py` 가 그 위의 글자 대비를 잰다(최악 4.85). 수를 바꾸면 세
 *     자리를 같이 바꿔야 하고 그 대가가 이 판의 이득보다 크다 ⇒ **안 바꿨다.**
 * · **글자에 색을 안 입힌다** [OWNER 2026-11-30 「no coloured text」]. 뜻은 **틴트**가
 *   지고 수는 `text` 다. 둘째 줄은 `secondary` 다.
 * · **단위는 열 머리에** 선다 — 칸이 아니다. 앞 판은 **첫 줄 끝에 한 번만** 붙여서
 *   둘째 줄부터는 단위가 **없었다**(「units not only on the first row」가 가리킨 그것).
 *   열 머리는 `cols.ts::numWidth(kind, header)` 가 폭에 이미 세고 있다.
 * · **못 잰 칸은 틴트를 안 입는다** — 0 으로 칠하면 「안 움직였다」가 되고 거짓이다.
 * · **말풍선이 꼭 있다** [OWNER 2026-11-30]. 칸의 글자에 안 드는 사실(1D·1년 자리·
 *   스프레드 bp)이 거기 든다.
 */

type TintCellBase = {
  /** 바탕 — `stepTint()` 가 낸 글자. `undefined` 면 안 칠한다. */
  tint?: string
  /** 말풍선 몸통. **없으면 안 세운다**(없는 말풍선을 짓지 않는다). */
  tip?: React.ReactNode
  /** 글자 정렬. 행렬은 가운데, 수 열은 오른쪽. */
  align?: 'center' | 'end'
  /** 못 잰 칸인가 — 첫 줄이 `secondary` 가 되고 틴트를 **안 입는다**. */
  missing?: boolean
  /** 첫 줄을 굵게(고른 칸). */
  strong?: boolean
}

/*  ★ **글자냐 부품이냐 — 둘 중 하나다.** `children` 을 주면 그 안에 `TintCellBody` 를 넣어
    두 줄을 세우는 쪽이고(누르는 칸), 안 주면 이 부품이 글자를 세운다. 합집합으로 적어
    **컴파일러가 그 규칙을 지키게** 둔다 — `text` 를 그냥 옵션으로 만들면 둘 다 빠뜨린
    칸이 **빈 칸으로 조용히** 선다(이 리포가 「조용한 고장」이라 부르는 그 모양이다). */
/*  ★★★ **날 `style={{…}}` 이 아니라 «동적 StyleX»다.** `astryx-check` 가 `style={{`
    를 막고, 그 자의 `astryx-ok` 면제 수는 **톱니**라 늘릴 수 없다(실측 2026-11-30:
    미분류 **50/50** — 천장에 닿아 있다). 이 리포가 쓰는 길은 `swatch.tsx` 에 적혀
    있다: **부품에 `xstyle`** 로 걸고 **낱개 속성**으로 적는다.
    ⚠⚠ **줄임 속성(`background`)을 쓰면 조용히 아무것도 안 칠해진다** — StyleX 는
      줄임을 컴파일 때 낱개로 펼치는데 값이 런타임이면 **그 선언을 버린다**
      (`@property` 만 남고 쓰는 규칙이 안 나온다). 재건 내내 색점이 투명했던 그
      결함이고 `tools/check_dyn_style.py` 가 관문에서 지킨다. ⇒ `backgroundColor`. */
const cell = stylex.create({
  //   ★★★ **`null` 이고 `undefined` 가 아니다.** styleq 는 동적 값이 `undefined` 면
  //     던진다(`undefined is not "string" or "null"`) — 틴트 없는 칸마다 한 번,
  //     `curve/spreads` 18개 · `scan/rv` 18개(실측 2026-11-30, CURVE 일꾼이 보고).
  //     `null` 은 StyleX 가 「값 없음」으로 받는 쪽이다. 타입으로 못 박아서 부르는
  //     쪽이 `undefined` 를 넣으면 **tsc 가 먼저** 막게 한다.
  //   ⚠ `stepTint()` 의 반환이 `string | undefined` 인데 그 함수는
  //     `apps/web/components/curve/heat.ts` — **얼어붙은 레거시 앱(:3177)도 부른다**
  //     ⇒ 저쪽 타입은 안 건드리고 **이 경계에서** `?? null` 로 받는다.
  box: (bg: string | null) => ({backgroundColor: bg, width: '100%'}),
  end: {textAlign: 'right'},
  center: {textAlign: 'center'},
  //   범례 칸 — 테두리를 **안 두른다**(§7 「흰 틈 없음」이 범례에도 걸린다).
  chip: (bg: string | null) => ({backgroundColor: bg, width: 12, height: 12}),
})

export type TintCellProps = TintCellBase &
  (
    | {
        /** 첫 줄 — **이미 지어진 글자**. 서식은 부르는 쪽이 짓는다. */
        text: string
        /** 둘째 줄(`scan/rv` 의 `Cheap`/`Rich`). 없으면 **한 줄 칸**이다. */
        sub?: string
        children?: undefined
      }
    | {
        /** 누르는 자리 — 부르는 쪽이 `Link`·`Button` 안에 `TintCellBody` 를 넣는다. */
        children: React.ReactNode
        text?: undefined
        sub?: undefined
      }
  )

export function TintCell({
  text,
  sub,
  tint,
  tip,
  align = 'center',
  missing = false,
  strong = false,
  children,
}: TintCellProps) {
  const body = (
    <VStack gap={0}>
      <Text
        hasTabularNumbers
        color={missing ? 'secondary' : 'primary'}
        weight={strong ? 'bold' : undefined}
      >
        {missing ? MISSING : text}
      </Text>
      {sub == null ? null : (
        <Text type="supporting" color="secondary">
          {sub}
        </Text>
      )}
    </VStack>
  )
  const inner = children ?? body
  return (
    /*  칸을 **가장자리까지** 칠한다 — 틴트가 맞닿아야 농도가 띠로 읽힌다.
        ⚠ 못 잰 칸은 `tint` 를 **버린다** — 부르는 쪽이 잊어도 여기서 막힌다. */
    <StackItem
      xstyle={[
        cell.box(missing ? null : (tint ?? null)),
        align === 'end' ? cell.end : cell.center,
      ]}
      data-tint-cell=""
    >
      {tip == null ? inner : <Tooltip content={tip}>{inner}</Tooltip>}
    </StackItem>
  )
}

/** 칸 몸통만 — 부르는 쪽이 `Link`·`Button` 안에 넣을 때. */
export function TintCellBody({
  text,
  sub,
  missing = false,
  strong = false,
}: Pick<TintCellProps, 'text' | 'sub' | 'missing' | 'strong'>) {
  return (
    <VStack gap={0}>
      <Text
        hasTabularNumbers
        color={missing ? 'secondary' : 'primary'}
        weight={strong ? 'bold' : undefined}
      >
        {missing ? MISSING : text}
      </Text>
      {sub == null ? null : (
        <Text type="supporting" color="secondary">
          {sub}
        </Text>
      )}
    </VStack>
  )
}

/* **범례는 판 머리에 선다** [OWNER 2026-11-30 · R-3].
 *
 * ★★★ 앞 규율은 **「농도 범례를 안 단다」**였다(코이핀 행렬 둘 어디에도 색 눈금이 없다는
 *   실측에서 왔다). [OWNER 2026-11-30] 이 그것을 덮었다 — 「legend in the header」.
 *   ⚠ 되돌릴 자리는 **이 한 부품**이다. 여섯 판이 각자 범례를 그리면 못 되돌린다.
 * ★ 범례는 **단의 뜻**만 적는다(옅다 → 짙다 · 좋음/나쁨). **수를 적지 않는다** — 단은
 *   분위라 패널마다 경계가 다르고, 수를 적으면 그 수가 다음 날 거짓이 된다.
 */
export function TintLegend({
  good = '좋음',
  bad = '나쁨',
  single,
}: {
  /** 좋은 쪽 이름표(`Cheap`·`내림`). */
  good?: string
  /** 나쁜 쪽 이름표. */
  bad?: string
  /** 단색 램프일 때 그 이름(「1년 자리」·「열 안 순위」) — 주면 좋/나쁨 대신 선다. */
  single?: string
}) {
  const steps = TINT_PCT.map((_, i) => i)
  //   범례 칸 하나 — **칸과 같은 틴트 함수**를 써야 눈이 범례와 칸을 잇는다.
  const chip = (i: number, token: string, key: string) => (
    <StackItem key={key} xstyle={cell.chip(stepTint(i, token) ?? null)} />
  )
  return (
    <StackItem>
      <VStack gap={0}>
        <Text type="supporting" color="secondary">
          {single ?? `${bad} ← → ${good}`}
        </Text>
        {/*  칸이 **맞닿는다** — 틈이 생기면 네 단이 네 조각으로 보인다(§7). */}
        <HStack gap={0}>
          {single
            ? steps.map((i) => chip(i, '--color-accent', `s${i}`))
            : [
                ...[...steps].reverse().map((i) => chip(i, '--color-error', `b${i}`)),
                ...steps.map((i) => chip(i, '--color-success', `g${i}`)),
              ]}
        </HStack>
      </VStack>
    </StackItem>
  )
}
