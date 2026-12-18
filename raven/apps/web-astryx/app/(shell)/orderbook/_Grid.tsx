'use client'

/* 탭 소유 **격자 표** — 공용 `Table` 을 안 쓴다.
 *
 * ★★★ **왜 제 것을 짓나 (실측 2026-11-24).** 공용 `Table` 로 짰더니 두 판에 **가로 내부
 *   스크롤 12px** 이 남았다. 원인은 표가 아니라 **`Panel` 몸통이 제가 담은 감싸개보다
 *   24px 좁은 것**이다(실측 몸통 528 ↔ 감싸개 552 @1920 · 384 ↔ 408 @1440). 공용 부품을
 *   고치는 것은 이 레인 밖이고, 「공용 결함이라 둔다」는 답이 아니다.
 *   ⇒ 목업이 그렇게 생겼으니(고정 px 열 + fr 열 · 줄마다 버튼) **격자로 짓는다.**
 *     곁따라 **첫 칸 버튼 꼼수도 없어진다** — 줄 전체가 버튼이다.
 *
 * ★★★ **줄 수는 «내용 상자»에서 센다.** `clientHeight` 는 padding 을 **포함**하므로 그걸로
 *   나누면 물받이만큼 더 세고, 그 한 줄이 넘쳐 세로 스크롤이 된다(앞 판 Consensus 1440 에서
 *   28px). 그래서 `getComputedStyle` 로 위·아래 padding 을 빼고, **꼬리 줄 높이도 받는다**.
 *
 * ⚠ 이 파일은 Astryx 의 「`<div>` 금지」를 **의도적으로 벗어난다** — 격자가 있어야 0px 이
 *   나오고, 벗어난 범위는 이 파일 하나다. 공용 단계 숙제로 올려 뒀다.
 */
import {useEffect, useState} from 'react'
import type React from 'react'
import {VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'

export type GridCol = {
  key: string
  header: string
  /** 열 머리에 붙는 설명 — **줄인 이름표의 뜻이 사는 자리** [OWNER 2026-12-02 7.3].
   *
   * ★ 왜 생겼나: `매수 · 매도 의향` 의 **머리가 29px 넘쳤다**(머리 75.3 ↔ 칸 40.3)이고
   *   그 판의 폭 예산은 이미 꽉 차 있었다 ⇒ 오너가 이름표를 **`의향`** 으로 줄이고
   *   「Tooltip keeps the full meaning」이라 정했다.
   * ⚠ 안 주면 지금까지와 같다(머리가 그냥 글자다) — 다른 열은 한 글자도 안 움직인다. */
  headerTip?: string
  /** 고정 px. 안 주면 `fr` 로 남는 폭을 받는다 — 하나 이상 있어야 한다. */
  w?: number
  align?: 'start' | 'end' | 'center'
  cell: (row: never, i: number) => React.ReactNode
}

/** 몸통의 **내용 높이**로 줄 수를 센다.
 *
 * ★★★ **몸통에 «접히는 문단»을 두지 않는다 — 설명은 ⓘ 로 간다.** 처음엔 표 아래 설명
 *   글줄을 두고 높이를 `foot = 34` 로 박았는데, 실측에서 그 글줄이 1920 에서 **40px**,
 *   1440 에서 **60px** 였다(폭이 좁아 줄이 늘어난다) — 짐작한 6·26px 이 그대로 세로 내부
 *   스크롤이 됐고, 재서 빼 보니 그 문단이 **목표 줄 수(Consensus 12 · Cheap 15)를 두 줄씩
 *   깎고** 있었다. ⇒ 문단을 판 머리 ⓘ 로 옮기고 몸통은 **표 하나**만 든다. 그래서 여기 셈이
 *   `몸통 − 물받이 − 머리` 로 끝난다 — 빼야 할 것이 더 있으면 그건 몸통에 있을 것이 아니다.
 * ★ 2px 쿠션은 글자 금속이 소수라 `scrollHeight` 가 1px 커지는 것을 받는다(실측). */
export function useRows(panelId: string, rowH: number, headH: number,
                        ssr: number): number {
  const [n, setN] = useState(ssr)
  useEffect(() => {
    const body = document.querySelector<HTMLElement>(
      `[data-panel-id="${panelId}"] [data-panel-body]`,
    )
    if (body == null) return
    const read = () => {
      const cs = getComputedStyle(body)
      const pad = parseFloat(cs.paddingTop || '0') + parseFloat(cs.paddingBottom || '0')
      //   ★ 2px 쿠션 — 글자 금속(line-height·ascent)이 소수라 `scrollHeight` 가 합보다
      //     1px 커지는 일이 있었다(실측 Cheap @1920 에서 1px). 줄 높이가 24~28 이므로
      //     쿠션 2px 로 줄 수가 달라지는 일은 없고, **0px 가 보장된다.**
      const inner = body.clientHeight - pad - headH - 2
      //   바닥을 1 로 둔다 — 0 줄짜리 표는 「자료 없음」과 구별이 안 된다.
      setN(Math.max(1, Math.floor(inner / rowH)))
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(body)
    const t = window.setTimeout(read, 400)   // 서체가 늦게 오면 줄 높이가 바뀐다
    return () => {
      ro.disconnect()
      window.clearTimeout(t)
    }
  }, [panelId, rowH, headH])
  return n
}

/** 판 몸통의 **남은 높이** — 그림의 높이를 상수로 박지 않기 위해.
 *
 * ★ 까닭은 `useRows` 와 같다: Intraday 를 150 으로 박아 뒀더니 1440 에서 판 머리가 두 줄이
 *   되며 몸통이 16px 줄고 그만큼 넘쳤다. 머리 글을 줄여 1920 은 들어갔지만 **글 길이로
 *   맞추는 것은 자가 아니다** — 종목 이름이 길어지면 다시 넘친다. */
export function useBoxH(panelId: string, ssr: number): number {
  const [h, setH] = useState(ssr)
  useEffect(() => {
    const body = document.querySelector<HTMLElement>(
      `[data-panel-id="${panelId}"] [data-panel-body]`,
    )
    if (body == null) return
    const read = () => {
      const cs = getComputedStyle(body)
      const pad = parseFloat(cs.paddingTop || '0') + parseFloat(cs.paddingBottom || '0')
      setH(Math.max(80, Math.floor(body.clientHeight - pad - 2)))
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(body)
    const t = window.setTimeout(read, 400)
    return () => {
      ro.disconnect()
      window.clearTimeout(t)
    }
  }, [panelId])
  return h
}

const JUS: Record<string, string> = {start: 'flex-start', end: 'flex-end', center: 'center'}

export function GridTable<T>({
  cols,
  rows,
  rowH,
  headH,
  selected,
  onPick,
  rowKey,
  rowTip,
}: {
  cols: readonly GridCol[]
  rows: readonly T[]
  rowH: number
  headH: number
  selected?: (r: T) => boolean
  onPick?: (r: T) => void
  rowKey: (r: T, i: number) => string
  rowTip?: (r: T) => string
}) {
  /*  고정 열은 px, 나머지는 `minmax(0, 1fr)` — 0 으로 줄 수 있어야 **절대 안 넘친다**. */
  const template = cols.map((c) => (c.w ? `${c.w}px` : 'minmax(0, 1fr)')).join(' ')
  /*  ★ 감싸개는 **`VStack gap={0}` 이어야 한다.** 날 `div` 를 지우려고 조각(`<>`)으로
   *    바꿨더니 줄들이 판 몸통의 직계 자식이 되어 **몸통의 간격이 줄마다 붙었고**
   *    세로 내부 스크롤이 되살아났다(실측 Consensus 9px · All Quotes 18px).
   *    ⇒ 「날 상자를 없앤다」와 「간격을 0 으로 묶는다」 둘 다 필요하다. */
  return (
    <VStack gap={0}>
      <div
        role="row"
        // astryx-ok(data-driven): 격자 틀(`gridTemplateColumns`)이 부르는 쪽 열 정의에서 런타임에 온다
        style={{
          display: 'grid',
          gridTemplateColumns: template,
          columnGap: 'var(--spacing-1-5)',
          height: headH,
          alignItems: 'center',
          borderBottom: 'var(--border-width) solid color-mix(in srgb, currentColor 18%, transparent)',
          minWidth: 0,
        }}
      >
        {cols.map((c) => (
          <span
            key={c.key}
            /*  ★★★ S4c [실측 2026-11-30] `justifySelf` 가 `stretch` 가 아니면(`end`·`center`)
                그리드 칸이 **제 칸 폭이 아니라 내용 폭**으로 선다 — `overflow:hidden` 은
                박스가 내용보다 작을 때만 자르는데, 박스 자체가 내용 크기로 커지면 자를
                것이 없다. 그 커진 박스가 **옆 칸 위에 겹쳐 그려졌다**(머리글 「매수호가
                비중」이 「매도 의향」 위에 겹쳤다·스크린샷으로 잡았다). `width:'100%'` 로
                칸을 **제 트랙 폭에 못박아야** `overflow:hidden` 이 비로소 자른다. */
            // astryx-ok(data-driven): 열 자리(`justifySelf`)가 그 열의 `align` 정의에서 온다
            style={{
              justifySelf: JUS[c.align ?? 'start'],
              width: '100%',
              minWidth: 0,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textAlign: c.align ?? 'start',
            }}
          >
            {/*  ★ 줄인 이름표의 **뜻이 사는 자리** [OWNER 2026-12-02 7.3]. 설명이 없으면
                  지금까지와 똑같이 글자만 선다 — 말풍선을 빈 글로 세우지 않는다. */}
            {c.headerTip ? (
              <Tooltip content={c.headerTip}>
                <Text type="supporting" color="secondary">{c.header}</Text>
              </Tooltip>
            ) : (
              <Text type="supporting" color="secondary">{c.header}</Text>
            )}
          </span>
        ))}
      </div>
      {rows.map((r, i) => {
        const on = selected?.(r) ?? false
        return (
          <button
            key={rowKey(r, i)}
            type="button"
            title={rowTip?.(r)}
            onClick={onPick ? () => onPick(r) : undefined}
            // astryx-ok(data-driven): 같은 격자 틀 + 줄 키(rowH) 가 런타임 — 게다가 줄이 **버튼**이라 Astryx Grid 로 못 바꾼다
            style={{
              all: 'unset',
              display: 'grid',
              gridTemplateColumns: template,
              columnGap: 'var(--spacing-1-5)',
              height: rowH,
              alignItems: 'center',
              cursor: onPick ? 'pointer' : 'default',
              minWidth: 0,
              boxSizing: 'border-box',
              borderBottom: 'var(--border-width) solid color-mix(in srgb, currentColor 8%, transparent)',
              fontSize: 'var(--font-size-sm)',
              /*  ★★★ **고른 줄은 «왼쪽 선»이다 — 바탕을 안 칠한다**
                  [OWNER 2026-12-02 A.2 · `docs/SHARED_QUEUE.md` #24 갈래 ⒝].
                  앞 판은 `currentColor 7%` 로 **줄 전체를 칠했다**. 그러면 ① 그 줄의
                  변화 수(초록·빨강)가 칠한 바탕 위에 서서 대비가 떨어지고 ② 같은 화면의
                  격자가 「묶음」을 이미 왼쪽 선으로 말하므로 표시가 **둘로 갈린다**.
                  ⇒ 선 하나로 모은다. 색은 **있는 테마 토큰**(`--color-accent`)이고
                    새 hex 를 안 짓는다. 바탕은 늘 투명이라 변화 수는 **흰 카드 위**(5.12:1).
                  ⚠ `borderLeft` 가 아니라 `inset box-shadow` 다 — 테두리는 칸 폭을
                    먹어 **고른 줄만 글자가 밀리고**(지터), 그림자는 자리를 안 먹는다.
                  ⚠ 굵기는 **`--spacing-0-5`**(2px) — 줄의 왼쪽 여백과 **같은 토큰**이라
                    정확히 앉는다. 3px 으로 뒀더니 첫 글자(「3Y」의 3)를 덮었다(실측 스샷). */
              background: 'transparent',
              boxShadow: on ? 'inset var(--spacing-0-5) 0 0 var(--color-accent)' : undefined,
              paddingInline: 'var(--spacing-0-5)',
            }}
          >
            {cols.map((c) => (
              <span
                key={c.key}
                /*  ★ 머리글과 같은 까닭으로 `width:'100%'` 를 못박는다(`_Grid.tsx` 머리말
                    위쪽 ★★★) — 안 박으면 `justifyContent` 가 내용 폭으로 칸을 키워
                    옆 칸과 겹친다(실측: 좁은 창에서 `종목` 칸이 그렇게 겹쳤다). */
                // astryx-ok(data-driven): 몸통 칸도 같은 열 정의로 자리를 잡는다(`justifySelf`)
                style={{
                  justifySelf: JUS[c.align ?? 'start'],
                  width: '100%',
                  display: 'flex',
                  justifyContent: JUS[c.align ?? 'start'],
                  alignItems: 'center',
                  gap: 4,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  minWidth: 0,
                }}
              >
                {c.cell(r as never, i)}
              </span>
            ))}
          </button>
        )
      })}
    </VStack>
  )
}
