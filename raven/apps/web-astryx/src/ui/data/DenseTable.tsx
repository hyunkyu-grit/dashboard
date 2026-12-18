'use client'

/* 조밀한 표 — Astryx `Table` + `useTableGroupedRows` 위의 **앱 전용** 층 (2026-11-20 판정).
 *
 * 남긴 까닭(래퍼가 더하는 것):
 *   · 묶음 접기 · 줄/묶음 **계열 켜기 체크** + `max` 상한(기본 `MAX_PICKS` · `disabledMessage`)
 *   · 켜진 계열의 **색점** · 낡은 날짜 꼬리 · 열 머리 도움말 `Tooltip` · 늘 `Panel fill` 안
 * ⚠ **Astryx 에 없어서 여기 남는 것** — 「임의 토큰 색의 점」 부품(`StatusDot` 은 의미 변형만,
 *   `Token` 은 이름 팔레트만) ⇒ `src/ui/chart/swatch.ts` 의 동적 StyleX 한 자리.
 *   `density`·`dividers` 는 Table 프롭을 그대로 넘긴다(다시 짠 것 없음). `FIT.table` 은 안 쓴다 —
 *   Table 에 폭 프롭이 없어 `xstyle` 이 공식 통로이고, 이 표는 패널 폭을 다 쓰는 표라 안 필요하다.
 *   2026-11-20 에 색점 둘의 날 `style={{…}}` 을 그 StyleX 로 바꿨다 — 모양은 같다(8×8 · 토큰 반지름).
 */

/* ★ **`apps/web/src/ui` 에서 가져온 사본 (2026-11-16).** 새 앱이 제 키트를 가진다 —
 *   옛 앱은 `:3177` 로 돌고 있어서 거기서 고치면 쓰는 사람 화면이 같이 바뀐다.
 *   가져온 뒤의 수정은 **여기서만** 한다(옛 사본은 그날로 얼어붙는다). */


/* 빽빽한 목록 — **Astryx `Table` 판.** 옛 `components/curve/DenseList.tsx` 를 대신한다.
 *
 * ── 무엇이 바뀌나 (축 B) ─────────────────────────────────────────────────────
 * 옛 판은 `div` 를 `.cv-row` 한 격자에 올려 표를 **흉내 냈다**. 그래서:
 *   · 열 정렬이 `globals.css` 의 격자 한 줄과 부르는 쪽의 `width` 문자열에 **갈려** 있었고
 *   · 묶음 머리·열 머리·몸통 줄이 **각자** 그 격자를 다시 선언해야 했고
 *   · 실측에서 `curve/credit` 은 **표가 0개**인데 글자(잎)가 314개였다(0단계 §0.2).
 * 새 판은 `Table` 하나다 — 여백·정렬·줄선이 **열 정의 한 곳**에서 나온다.
 *
 * ── 무엇이 안 바뀌나 (축 A) ──────────────────────────────────────────────────
 * 줄·칸·이름표·단위·고를 수 있는 것 전부. 아래 규율도 그대로 옮겼다:
 *   · **부르는 쪽이 준 `max` 에서 멈춘다**(수급 여섯 `MAX_PICKS` · 커브 여덟 기본) — 말풍선이 줄마다 제 방울을
 *     띄우는 것이 여섯까지이고 그 위는 목록 꼴로 바뀐다. 색 칸은 여덟이지만 상한의
 *     근거는 **색 수가 아니다** — 그래서 수를 토큰 배열 길이에서 끌어오지 않는다.
 *     아홉째는 **끄고 까닭을 단다**(`disabledMessage`) — 조용히 무시하면 「왜 안 켜지지」가 된다.
 *   · **고를 수 없는 줄**(선물 — 이력이 없어 그림에 못 선다)은 체크칸이 **안 선다**.
 *   · 묶음 머리의 **전부 켜기/끄기**와 접기.
 *   · 단위는 **열 머리에** 적는다(칸마다 적지 않는다).
 *
 * ── Astryx 를 어떻게 쓰나 ───────────────────────────────────────────────────
 *   `useTableGroupedRows`  묶음 머리(접기 그림쇠 + 이름 + 수)를 **부품이 그린다**
 *   `pixel()`/`proportional()` 열 폭. ⚠ **폭을 생략하면 「등분 + 60px 하한」**이고 그것은
 *                           2026-11-13 에 재서 막아 둔 그 실패다(체크 열이 벌어진다)
 *   `CheckboxInput`        줄마다. ⛔ `useTableSelection` 은 **안 쓴다** — 그 훅은 머리에
 *                           「전부 고르기」를 **반드시** 세우는데 이 화면의 상한이 여섯이라
 *                           전부 고르기가 **성립하지 않는다**(17줄 중 6). 묶음별 전부 켜기는
 *                           옛 판에도 있었고 그것만 남긴다.
 *   `Text hasTabularNumbers` 수 칸. 옛 `.sr-num`/`.sr-tnum` 자리
 *   ⛔ `maxLines` 를 **쓰지 않는다** — 말줄임 금지(캐논). `textOverflow` 도 기본값 `wrap`.
 */

import { CheckboxInput } from '@astryxdesign/core/CheckboxInput'
import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout'
import { Table, pixel, useTableGroupedRows } from '@astryxdesign/core/Table'
import type { TableColumn } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { Tooltip } from '@astryxdesign/core/Tooltip'
import { useMemo, useState } from 'react'
import { SeriesDot, SeriesSlot } from '../chart/swatch'
import { DENSE_LABEL_CAP, PICK_W, denseNumW, labelWidth } from './cols'
import type { NumKind } from './cols'
import { groupState } from './picks'
import { FIT } from './fit'
import { MAX_SERIES } from '../finance/semantics'
import { Panel } from '../shell/Panel'

/** 한 줄. `id` 는 **계열색 지도의 열쇠**이자 고른 것의 신원이다 — 옛 판과 같은 뜻이다. */
export type DenseRow = {
  id: string
  label: string
  /** 수 칸. `null` 은 **못 잰 것**이고 0 이 아니다. */
  cells: readonly (React.ReactNode | null)[]
  /** 이 계열의 마지막 날짜가 탭 기준일과 다르면 그 날짜. */
  staleAt?: string | null
  /** 고를 수 없는 줄(참고용). 체크칸이 **안 선다.** */
  pickable?: boolean
  /** 고를 수 없는 까닭 — 주면 체크칸이 **사라지지 않고 꺼진 채로 선다**(말풍선이 이 글).
   *
   * ★★★ [OWNER 2026-12-01 15:15] 「A row without daily history keeps a **disabled grey
   *   checkbox with tooltip 「일별 이력 없음」** — **never a missing checkbox**.」
   * ⚠ **옵트인이다.** `pickable: false` 만으로 저절로 켜면 이 레인 밖 화면(`flow/*`)의
   *   빠진 체크칸이 같이 서서 남의 화면이 조용히 바뀐다 — 이 파일의 `hideHeaderPick`·
   *   `noClip` 이 같은 까닭으로 옵트인이다. 부르는 쪽이 켠다. */
  pickNote?: string
  /** 이름 **둘째 줄** — 종목의 식별자(`{ISIN} · {테너}`). 보조 글씨 · 흐린 색.
   *  ⚠ 줄의 **이름**은 첫 줄이다(값 관문이 첫 글자 칸으로 줄을 가린다). */
  sub?: string
  /** 줄 **전체에 붙는 ⓘ** — 표에서 뺀 칸(비중 · 발행액)이 여기로 온다.
   *  ★ 열을 하나 더 세우면 1440 에서 수 열이 카드 밖으로 나간다(실측) ⇒ 열이 아니라 말풍선이다. */
  tip?: string
}

export type DenseGroup = {
  id: string
  label: string
  /** 묶음 머리의 짧은 덧말 — 「민평」·「스왑 종가」. */
  note?: string
  /** 묶음 머리에 얹는 **한 문장** — 그 묶음의 수가 **어디서 어떻게** 나왔나.
   *  ⚠ 머리는 **한 줄**이어야 하므로(접히면 표가 판을 넘는다) 긴 글은 이 말풍선이 받는다. */
  tip?: string
  /** 고르는 단위가 **줄이 아니라 묶음**일 때(크레딧 — 그림이 섹터마다 한 선이다). */
  pickId?: string
  /** 묶음 머리의 체크칸을 **안 세운다** — 고를 것이 하나도 없는 묶음(대차 종목별: 일별
   *  이력이 없어 그림에 못 오른다). 누를 수 있는데 아무 일도 안 나는 칸을 없애려는 것이다.
   *  ⚠ 기본값은 **세운다**다 — 빈 묶음의 죽은 체크칸은 `curve/credit` 에서 **옛 판부터**
   *    서 있었고, 조건으로 자동 판단하면 그 화면이 이 레인 밖에서 조용히 바뀐다
   *    [OWNER 2026-11-23: 「남의 화면은 한 자도 안 바뀌게」]. 그래서 **부르는 쪽이 켠다**. */
  hideHeaderPick?: boolean
  rows: readonly DenseRow[]
}

export type DenseColumn = {
  label: string
  /** px. **생략하면 종류와 머리 글자가 정한다**(`cols.ts`) — 등분은 절대 안 된다. */
  width?: number
  /** 무엇이 찍히나 — 폭의 하한을 고른다. 생략하면 `bp`. */
  kind?: NumKind
  /** 열 머리의 한 줄 정의(DEFS-LOCK D1). `Tooltip` 으로 선다. */
  help?: string
}

/** 표가 들고 다니는 한 줄. 묶음 머리는 `kind: 'group'` 으로 들어온다. */
type Item = Record<string, unknown> & {
  rowId: string
  group: string
  label: string
  pickable: boolean
  staleAt: string | null
  sub: string | null
  tip: string | null
  pickNote: string | null
  cells: readonly (React.ReactNode | null)[]
  pickIndex: number
}

export function DenseTable({
  id,
  title,
  source,
  info,
  columns,
  groups,
  checked,
  onToggle,
  actions,
  labelHeader = '이름',
  labelCap = DENSE_LABEL_CAP,
  note,
  max = MAX_SERIES,
  noClip = false,
  initialCollapsed,
}: {
  /** 흔들리지 않는 자 — `Panel` 로 그대로 흘린다. */
  id?: string
  title: string
  source?: string
  info?: string
  columns: readonly DenseColumn[]
  groups: readonly DenseGroup[]
  checked: readonly string[]
  onToggle: (id: string) => void
  /** 머리 오른쪽 — 기간 고르개·보기 토글. */
  actions?: React.ReactNode
  /** 표가 **줄어들며 잘리지 않게** 한다 — 넘침을 바로 위 칸(`overflow-y: auto`)으로 올려
   *  굴러서 닿게 만든다. 까닭과 실측은 `./fit.ts` 의 `noShrink`.
   *  ⚠ 기본값 `false` 다 — 저절로 켜면 이 레인 밖 화면(`curve/rates`·`curve/credit`)의
   *    잘림도 같이 풀려 그 화면이 바뀐다 [OWNER 2026-11-23]. */
  noClip?: boolean
  /** 첫(이름) 열의 **머리 글자**. 기본은 `'이름'` — 지금 선 글자 그대로다.
   *
   * ★★★ [OWNER 2026-11-26 레인2 2.2 · SHARED_QUEUE #12] 이 부품이 글자를 **박고** 있어서
   *   FICC 두 탭(`fx/fx`·`fx/commodity`)의 첫 열만 한국어였다 — [OWNER 2026-11-23 D7]
   *   「All FICC column heads short English」와 어긋난다. 부품이 일곱 화면 공유라 글자를
   *   여기서 바꾸면 **한국어 탭 다섯이 같이 영어**가 된다 ⇒ 부르는 쪽이 적는다.
   * ⚠ 머리는 이름 열의 **폭 셈에 든다**(`labelWidth(..., {header})`) — 긴 글자를 주면
   *   그 열이 넓어진다. 짧게.
   */
  labelHeader?: string
  /** 이름 열의 **천장**. 기본은 `DENSE_LABEL_CAP`(136).
   *
   * ★★★ **왜 표마다인가** [2026-11-26 레인2 1.1]. 천장은 「긴 이름 하나 때문에 열 둘이
   *   카드 밖으로 나가는 것」을 막는 **그 표의 예산**이다. 136 은 `flow/recap` 의 넘침
   *   (+86px)에서 나온 수이고, 그 수가 `fx.table` 에는 **모자란다**(`Natural gas (HH)` 가
   *   필요 164). 한 수로 둘을 섬길 수 없다 — 부르는 쪽이 제 예산을 안다.
   * ⚠ 올리기 전에 **그 표가 제 상자에 드는지 재라**. 올린 값은 글자가 요구하는 만큼이고
   *   남는 폭을 채우려고 올리는 것이 아니다. */
  labelCap?: number
  /** 표 **위** 한 줄 — 「무엇이 왜 바뀌었나」(단위가 바뀌어 줄을 비웠다). 없으면 안 선다. */
  note?: React.ReactNode
  /** 한 번에 켤 수 있는 줄 수.
   *
   * ★ 기본은 **색 칸 수**(`MAX_SERIES` · 여덟)로 **앞 판 그대로** 둔다 — 커브 네 화면이
   *   이 표를 쓰고 있어서 기본을 내리면 **내 레인 밖 화면의 동작이 조용히 바뀐다**.
   * ★ 수급 두 화면은 **여섯**을 준다(`MAX_PICKS` · [OWNER 2026-11-20] — 말풍선이 줄마다
   *   제 방울을 띄우는 것이 여섯까지다). 상한은 **그 화면의 결정**이라 프롭이다. */
  max?: number
  /** 처음에 **접혀 서는** 묶음의 `label` 들. 빠뜨린 묶음은 펴진다.
   *
   * ★ [OWNER 2026-12-01 15:15] 「국고 expanded, others collapsed」 — 줄이 수십이면 첫
   *   화면이 **무엇을 먼저 보라고 말해야** 한다. 사람이 접는 것은 그대로 이긴다(첫 상태만
   *   정한다 · `useState` 초기값이라 다시 그려도 안 되돌아간다).
   * ⚠ 안 주면 **전부 펴짐**이다 — 앞 판 그대로이고 이 레인 밖 화면이 안 움직인다. */
  initialCollapsed?: readonly string[]
}) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set(initialCollapsed ?? []))
  const full = checked.length >= max

  const data: Item[] = useMemo(
    () =>
      groups.flatMap((g) =>
        g.rows.map((r) => ({
          rowId: r.id,
          group: g.label,
          label: r.label,
          pickable: r.pickable !== false,
          staleAt: r.staleAt ?? null,
          sub: r.sub ?? null,
          tip: r.tip ?? null,
          pickNote: r.pickNote ?? null,
          cells: r.cells,
          //   고른 **차례**가 색을 정한다 — 끄고 켜도 남은 선의 색이 안 바뀐다.
          pickIndex: checked.indexOf(g.pickId ?? r.id),
        })),
      ),
    [groups, checked],
  )

  /** 묶음 머리의 「전부 켜기」가 건드릴 id 들. 묶음 단위로 고르는 탭은 `pickId` 하나다. */
  const idsOf = (g: DenseGroup) =>
    g.pickId ? [g.pickId] : g.rows.filter((r) => r.pickable !== false).map((r) => r.id)

  const grouped = useTableGroupedRows<Item>({
    data,
    groupBy: (it) => it.group,
    collapsedGroups: collapsed,
    onToggleGroup: (key) =>
      setCollapsed((s) => {
        const next = new Set(s)
        if (next.has(key)) next.delete(key)
        else next.add(key)
        return next
      }),
    getRowKey: (it) => it.rowId,
    groupOrder: groups.map((g) => g.label),
    renderGroupHeader: (key) => {
      const g = groups.find((x) => x.label === key)
      if (!g) return key
      const ids = idsOf(g)
      /*  ★ **세 가지**다 — 일부만 켠 묶음을 「꺼짐」으로 그리지 않는다(`./picks::groupState`). */
      const state = groupState(ids, checked)
      const allOn = state === true
      /*  묶음 단위로 고르는 탭(크레딧)은 **그림의 선이 묶음마다 하나**다 ⇒ 계열색 점이
          묶음 머리에 선다(줄이 아니라). 색은 **고른 차례**라 목록과 그림이 늘 같다 —
          섹터마다 못 박힌 색을 따로 들고 다니면 둘이 갈리는 날이 온다. */
      const gi = g.pickId ? checked.indexOf(g.pickId) : -1
      return (
        <HStack gap={2} vAlign="center">
          {/*  ★ 체크칸은 **맨 왼쪽**이다 [OWNER 2026-11-16] — 줄의 체크칸과 같은 쪽.
              앞서는 오른쪽 끝에 밀어 뒀는데, 한 표 안에서 고르는 자리가 둘이면
              눈이 두 번 움직인다. */}
          {/*  ★ 고를 것이 **하나도 없는 묶음**은 체크칸이 안 선다(대차 종목별 — 일별 이력이
               없어 그림에 못 오른다). 세워 두면 눌러도 아무 일이 안 나고 까닭이 없다.
               ⚠ **부르는 쪽이 켤 때만**이다(`hideHeaderPick`) — `ids.length` 로 저절로
                 판단하면 `curve/credit` 의 빈 묶음 셋이 이 레인 밖에서 칸을 잃는다. */}
          {!g.hideHeaderPick && (
          <CheckboxInput
            size="sm"
            /*  ★ 이름표가 **두 가지**다 — 고르는 단위가 무엇이냐에 달렸다.
                · 줄 단위 묶음(금리·스프레드): 「전부 켜기/끄기」 — 옛 판의 글자 단추와 같다.
                · 묶음 단위(크레딧): **묶음 이름 그대로**(`통안`·`공사채` …) — 옛 판도
                  머리 체크칸의 `aria-label` 이 묶음 이름이었다. 「전부 끄기」로 적으면
                  일곱 줄의 접근 이름이 **전부 같아져** 어느 섹터인지 못 가린다. */
            label={g.pickId ? g.label : allOn ? '전부 끄기' : '전부 켜기'}
            isLabelHidden={!!g.pickId}
            value={state}
            isDisabled={!allOn && ids.some((i) => !checked.includes(i)) && full}
            disabledMessage={`한 번에 ${max}개까지 · 하나를 끄고 켜라`}
            onChange={() => {
              for (const i of ids) {
                const on = checked.includes(i)
                if (allOn ? on : !on) onToggle(i)
              }
            }}
          />
          )}
          {gi >= 0 && (
            <SeriesDot index={gi} />
          )}
          {g.tip == null ? (
            <Text type="label" weight="semibold">
              {g.label}
            </Text>
          ) : (
            //   말풍선은 **머리 글자에만** 얹는다 — 줄 전체에 얹으면 체크칸을 누를 때도 뜬다.
            <Tooltip content={g.tip}>
              <Text type="label" weight="semibold">
                {g.label}
              </Text>
            </Tooltip>
          )}
          {g.note && (
            <Text type="supporting" color="secondary">
              {g.note}
            </Text>
          )}
        </HStack>
      )
    },
  })

  const tableColumns: TableColumn<Item>[] = useMemo(
    () => [
      {
        key: 'pick',
        header: '',
        //   체크 열은 **어느 표에서나 같은 폭**이라 이름 시작점이 같다(`cols.ts`).
        width: pixel(PICK_W),
        renderCell: (it) => {
          /*  ★ 못 고르는 줄에 **까닭이 있으면 칸이 선다 — 꺼진 채로** [OWNER 2026-12-01
              15:15]. 빠진 체크칸은 「이 줄은 다르다」를 말하지 못하고 빈 자리로만 읽힌다. */
          if (!it.pickable) {
            if (it.pickNote == null) return null
            return (
              <CheckboxInput
                size="sm"
                label={it.label}
                isLabelHidden
                value={false}
                isDisabled
                disabledMessage={it.pickNote}
                onChange={() => undefined}
              />
            )
          }
          const on = it.pickIndex >= 0
          return (
            <CheckboxInput
              size="sm"
              label={it.label}
              isLabelHidden
              value={on}
              isDisabled={!on && full}
              disabledMessage={`한 번에 ${max}개까지 · 하나를 끄고 켜라`}
              onChange={() => onToggle(it.rowId)}
            />
          )
        },
      },
      {
        key: 'label',
        header: labelHeader,
        /*  ★★★ **남는 폭을 안 먹는다** [OWNER 2026-11-20]. 종전에는 `proportional` 이라
            카드가 넓을수록 이 열이 늘어 이름과 첫 수가 멀어졌다(실측 1920: Global Yields
            이름 열 570px · 글자 81px). 이제 **가장 긴 이름이 요구하는 만큼**이고,
            남는 폭은 카드 오른쪽에 **빈 채로** 남는다(`FIT.table`). */
        width: pixel(
          labelWidth(data.map((it) => it.label), {
            chip: true,
            header: labelHeader,
            cap: labelCap,
          }),
        ),
        /*  ★★★ **줄의 신원을 DOM 에 남긴다** [OWNER 2026-11-24]. 이름표는 **짧은 글자**
            (`30Y 14-7`)이고 신원은 ISIN 이라, 글자만 보는 자는 이름이 바뀌면 줄을 잃는다 —
            `flow/holdings` 의 종목 열둘이 값 관문에서 통째로 「없어짐」으로 찍힌 자리다
            (옛 열쇠가 ISIN 이었는데 재설계가 이름을 짧게 바꿨다).
            · **안 보이는 자리**에 둔다 — 글자로 적으면 관문이 그걸 **줄 이름으로** 집는다
              (실측 2026-11-20: 가려 둔 체크칸 이름표를 열쇠로 집어 44줄이 「없어짐」으로
              찍혔다). `data-*` 는 Astryx 가 `BaseProps` 로 보장하는 통로이고 글자가 아니다.
            · 자리는 **이름 칸의 몸통**이다. Astryx `Table` 은 `data=` 꼴에서 줄마다 프롭을
              안 받으므로(`<tr>` 에 손잡이가 없다) 줄 안에서 가장 가까운 자리가 여기다.
            · 묶음 머리 줄에는 안 선다 — 재는 자가 거기선 빈 글자를 담는다.
            ⚠ 사본이 **둘**이다: `apps/web/src/ui/…` 와 이 파일. 별칭 `@/src/ui/*` 는
              `tsconfig.json` 에서 **이 쪽**(`./src/ui/*`)을 가리킨다 — 2026-11-24 에 옛
              사본을 고치고 DOM 에 아무것도 안 나와서 한 번 헛돌았다. */
        renderCell: (it) => {
          const body = (
            <HStack gap={2} vAlign="center" data-row-id={it.rowId}>
              {it.pickIndex < 0 && (
                /*  ★★★ **이름은 한 왼쪽 끝에 선다** [OWNER 2026-11-26 레인2 1.1 ·
                    SHARED_QUEUE #15 닫음]. 고른 줄의 색점이 먹는 **자리만** 비워 둔다
                    (색은 없다) — 그래서 고른 줄·안 고른 줄·못 고르는 줄의 이름 글자가
                    같은 x 에서 시작한다. 실측: 안 하면 16px(점 8 + 틈 8) 들쭉날쭉했다.
                    ⚠ 2026-11-26 레인 1 에서는 **옵트인 프롭**(`alignNames`)이었다 —
                      공유 부품을 건드리는 레인이 아니어서 남의 화면을 안 움직이려고
                      그랬다. 이 레인이 그 기본값을 뒤집었고 프롭은 **지웠다**(두 길을
                      남기면 어느 화면이 어느 쪽인지 다시 세야 한다). */
                <SeriesSlot />
              )}
              {it.pickIndex >= 0 && (
                /*  고른 줄의 **계열색 표식** — 목록과 그림을 잇는 유일한 단서라 축 A 다.
                    옛 판은 줄 왼쪽의 3px 띠였고, 여기서는 이름 앞의 점이다(자리는 축 B).
                    ⚠ 색이 **계열마다 다르므로** 토큰 이름을 프롭으로 줄 수 없다(`StatusDot` 은
                      의미 변형만 받는다) ⇒ 동적 StyleX `swatch.box(색)`(`src/ui/chart/swatch.ts`).
                      2026-11-20 까지는 날 `style` 통로였다 — 모양은 같다. */
                <SeriesDot index={it.pickIndex} />
              )}
              {/*  둘째 줄이 있으면 **세로**다 — 종목 이름과 식별자를 한 줄에 붙이면
                   이름 열이 천장을 넘어 수 열이 카드 밖으로 나간다(`cols.ts` 의 실측). */}
              {it.sub == null ? (
                <Text type="label">{it.label}</Text>
              ) : (
                <VStack gap={0}>
                  <Text type="label">{it.label}</Text>
                  <Text type="supporting" color="secondary" hasTabularNumbers>
                    {it.sub}
                  </Text>
                </VStack>
              )}
              {it.staleAt && (
                <Text type="supporting" color="secondary">
                  {it.staleAt}
                </Text>
              )}
            </HStack>
          )
          //   표에서 **뺀 칸**이 여기로 온다 — 열이 아니라 ⓘ 다(`DenseRow.tip` 의 까닭).
          return it.tip == null ? body : <Tooltip content={it.tip}>{body}</Tooltip>
        },
      },
      ...columns.map((c, i) => ({
        key: `c${i}`,
        /*  ★★★ **열 머리는 «안 접힌다»** — Astryx 문서가 「Header cells always truncate」라
            못박는다. 이 리포는 말줄임이 **금지**라 접을 수도 자를 수도 없다 ⇒ 남은 길은
            ① 글자를 작게(`supporting`) ② 폭을 **글자가 요구하는 만큼** 주기 둘뿐이다.
            폭은 추측하지 않고 **브라우저에서 재서** 적었다(`docs/rebuild/PATTERNS.md` §열 폭).
            원장: `docs/rebuild/GAPS.md` G5. */
        header: c.help ? (
          //   한 줄 정의(DEFS-LOCK D1)는 **머리 글자 자체**에 붙인다 — 따로 줄을 세우면
          //   표 위에 설명 띠가 하나 더 생기고, 그건 코이핀 어느 화면에도 없다.
          <Tooltip content={c.help}>
            <Text type="supporting" color="secondary" aria-label={`${c.label} — ${c.help}`}>
              {c.label}
            </Text>
          </Tooltip>
        ) : (
          <Text type="supporting" color="secondary">
            {c.label}
          </Text>
        ),
        /*  부르는 쪽이 준 폭은 **브라우저에서 잰 값**이라 그대로 믿는다. 안 주면
            종류의 하한과 **머리 글자** 중 큰 쪽 — 머리는 접히지도 잘리지도 못한다
            (Astryx: 「Header cells always truncate」). */
        width: pixel(denseNumW(c)),
        align: 'end' as const,
        renderCell: (it: Item) => {
          const v = it.cells[i]
          return (
            <Text type="label" hasTabularNumbers color={v == null ? 'secondary' : 'primary'}>
              {v ?? '-'}
            </Text>
          )
        },
      })),
    ],
    /*  ★ `data` 가 **빠져 있었다**(2026-11-20) — 이름 열 폭은 `data` 의 이름들로 재는데
        의존성에 없어서 **줄 이름만 바뀌면**(테너를 갈아타면) 폭이 앞 목록의 것으로 남았다.
        긴 이름 쪽에서 갈아타면 열이 넓은 채로 굳고, 짧은 쪽에서 가면 이름이 접힌다. */
    [columns, data, full, labelCap, labelHeader, onToggle],
  )

  const table = (
    <Table
      data={grouped.data}
      columns={tableColumns}
      idKey={grouped.idKey}
      density="compact"
      dividers="rows"
      //   **표 폭 = 열의 합**이다(100% 가 아니다) — 남는 폭은 오른쪽에 빈 채로 둔다.
      xstyle={FIT.table}
      plugins={{ grouped: grouped.plugin }}
    />
  )

  return (
    <Panel id={id} title={title} source={source} info={info} actions={actions} fill>
      {note}
      {/*  ★★★ `noClip` 은 **`StackItem` 으로 감싸서** 건다 — 실측 2026-11-23.
           `Table` 의 `xstyle` 은 `<table>` 에 붙고, **줄어들며 자르는 것은 그 바깥의
           `astryx-table-scroll-wrapper`** 다(플렉스 자식 · `overflow-y: hidden`).
           그래서 `xstyle` 로 `flexShrink: 0` 을 줘도 **아무 일도 안 난다**(한 번 그렇게
           짜 보고 71px 이 그대로 남는 것을 봤다). `StackItem` 은 기본이 `static` 이라
           제 키를 지키고, 그 안에서 스크롤 칸이 온전한 높이를 받는다. */}
      {noClip ? (
        <StackItem>{table}</StackItem>
      ) : (
        table
      )}
    </Panel>
  )
}
