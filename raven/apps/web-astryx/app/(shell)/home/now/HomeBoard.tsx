'use client'

import {Button} from '@astryxdesign/core/Button'
import {HStack} from '@astryxdesign/core/HStack'
import {Link} from '@astryxdesign/core/Link'
import {StackItem} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {VStack} from '@astryxdesign/core/VStack'
import * as stylex from '@stylexjs/stylex'
import {useMemo, useState} from 'react'
import {MISSING} from '@/lib/format'
import type {FiccPanel, FiccRow, HomeBoardData} from '@/lib/home'
import {MOM_DEFAULT} from '@/lib/homefi'
import {FactorHeat, MomTabs} from './_FactorHeat'
import {FiccTable} from './_FiccTable'
import {More} from './_More'
import {GlobalYields} from './_GlobalYields'
import {NormChart} from './_NormChart'
import {Columns} from '@/src/ui/shell/Columns'
import {RowFit} from './_RowFit'
import {Panel} from '@/src/ui/shell/Panel'

/* 홈 — 세 **열** [OWNER 2026-11-20]. 왼쪽 표 셋 · 가운데(속보 · 그림 · 받치는 둘) ·
 * 오른쪽 표 셋. **옛 판과 같은 자리**이고 비율도 같다(25/50/25 — `src/ui/shell/Columns`).
 *
 * ★ 앞 판은 `dashboard` 템플릿의 **세 띠**였다. 값은 다 맞았는데 본문 상자 안에서
 *   **1,436px 이 접혀 있었다**(실측 2026-11-20 · 1440×900) — 패널 열을 위아래로 쌓으면
 *   열 개가 한 화면에 원리상 안 들어간다. 「창=금지」는 지켜졌지만 「한 화면에 다 보이게」가
 *   안 지켜진 것이고, 오너가 그 둘 중 **뒤쪽**을 골랐다.
 *
 * ★ **고른 것은 한 곳에 둔다.** 「계열은 아무 패널의 줄 체크박스로 켠다」가 명세라
 *   여섯 패널과 그림이 **같은 집합**을 본다. 패널마다 제 상태를 들면 같은 줄이 두 자리에서
 *   다르게 켜지고 그건 화면에서 안 보인다.
 * ★ 자료는 **서버가 다 읽어서** 넘긴다(`lib/home.ts::homeBoard`). 여기서 파일을 안 읽는다.
 *
 * ★ **패널·줄·값은 하나도 안 바뀐다 — 자리만 바뀐다.** 값 관문이 그것을 센다
 *   (`python scripts/gate_tab.py home/now`).
 */

/** 제 키로 서는 칸 — 열이 모자라도 **안 깎인다**.
 *
 *  ★★★ **`size="static"` 만으로는 안 됐다 (실측 2026-11-23).** 그 프롭이 깔아 주는
 *  `flexShrink: 0`(`Stack/stackItem.stylex.ts`)이 이 자리에서 **안 이겼다** — 빼 보니
 *  `Fixed Income` 이 215 → 203 으로 **12px 깎여 넷째 줄이 사라졌다.** 되돌려 적는다.
 *  ⚠ 「프롭이 이미 그걸 한다」는 **읽어서가 아니라 재서** 판정할 것. 한 번 틀렸다. */
const OWN = stylex.create({item: {flexShrink: 0}})

/** 곁열 폭 — **홈이 쥔다**(공유 `Columns.COL_W` 450 이 아니다).
 *
 *  까닭(실측 2026-11-23): 단위가 머리로 가고 화살표가 빠져 곁열 표가 **450 → 400** 이면
 *  충분해졌다. 그 50 씩 둘을 가운데로 넘기면 1440 에서 가운데 카드가 468 → **528** 이 되고
 *  `Global Yields` 의 일곱 열(484)이 **처음으로 다 들어간다** — 가로 막대의 마지막 뿌리다.
 *  ⚠ 400 이 아니라 **420** 인 까닭: 표는 376(+여백 24 = 400)이지만 패널 **머리**가
 *    `Commodities` 처럼 짧은 제목에서도 제목+기준일로 ~390 을 쓴다. 20 을 남겨 둔다.
 *  ⚠ 공유 `COL_W` 를 고치면 `flow/recap`·`macro/dash` 등 여섯 화면이 같이 움직인다 ⇒
 *    공유 단계로 넘긴다(`docs/RULE_CHANGES.md`).
 */
const HOME_COL_W = 420

/** 「외 N」이 보내는 자리 — **그 표를 가진 탭**이다. 홈은 머리만 보여 주는 칸이다. */
const OWNS: Record<string, string> = {
  fi: '/curve/rates',
  cf: '/curve/curve',
  sp: '/curve/spreads',
  cr: '/curve/credit',
  fx: '/fx/fx',
  cm: '/fx/commodity',
  gy: '/macro/global',
}

/** `Global Yields` 의 ⓘ — 표 칸에서 뺀 둘을 한 줄로 든다.
 *
 *  ① **변화 두 열이 어느 테너인가**(머리는 다른 패널과 같은 `Chg (bp)`·`%` 로 맞췄다)
 *  ② **뒤진 줄의 기준일** — 줄마다 원천이 달라 날짜가 다르다. 앞 판은 이름 칸에 `11-19` 를
 *     붙였고 그 꼬리가 이름 열을 68 → 112 로 밀어 표를 카드 밖으로 밀어냈다.
 */
function yieldsNote(y: HomeBoardData['yields']): string {
  const behind = y.rows
    .filter((r) => r.behind > 0 && r.asof)
    .map((r) => `${r.label} ${(r.asof as string).slice(5)}`)
  const head = '변화 두 열은 10Y 기준'
  return behind.length === 0 ? head : `${head} / 기준일 다른 줄: ${behind.join(', ')}`
}

export function HomeBoard({data}: {data: HomeBoardData}) {
  /*  ★ **두 바퀴** [OWNER 2026-11-23 「no inner scroller … last line reads 외 N」].
      `null` 이면 **재는 바퀴**다 — 줄을 다 그려 놓고 `RowFit` 이 잰다. 잰 뒤 패널마다
      몇 줄인지가 여기 들어오고, 그 수대로 그린다. 창이 바뀌면 `null` 로 돌아간다.
      ⚠ `useLayoutEffect` 라 「다 그린」 한 바퀴는 **칠해지기 전에** 지나간다. */
  const [limits, setLimits] = useState<Record<string, number> | null>(null)
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set(data.chartDefault))
  const [mom, setMom] = useState<string>(MOM_DEFAULT)
  const [newsOpen, setNewsOpen] = useState(true)

  const byId = useMemo(() => {
    const m = new Map<string, FiccPanel>()
    for (const p of data.panels) m.set(p.id, p)
    return m
  }, [data.panels])

  /** 켜진 줄 — **패널 차례대로**. 고른 차례로 세우면 색이 날마다 바뀐다. */
  const chosen = useMemo<FiccRow[]>(() => {
    const out: FiccRow[] = []
    for (const p of data.panels) {
      for (const g of p.groups) {
        for (const r of g.rows) if (r.series && picked.has(r.id)) out.push(r)
      }
    }
    return out
  }, [data.panels, picked])

  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  /*  곁열의 표 — **열 높이를 나눠 가진다.** `StackItem size="fill"` + `Panel fill` 이라
      남는 높이를 받고, 넘치면 **제 몸통에서** 구른다(열은 안 구른다).
      ★ 깎이는 몫은 `flex-basis: auto` 라 **제 키에 비례**한다 — 긴 표가 더 많이 깎이고
        짧은 표는 덜 깎인다(옛 판이 `flex-shrink` 를 «줄 수»로 준 것과 같은 결과다).
      ⛔ **「짧은 표는 제 키로」는 해 보고 접었다** — 그러면 짧은 표 둘이 열을 다 먹고
        여섯 줄짜리 `Credit` 이 **50px 로 눌려 화면에서 사라졌다**(실측 2026-11-20).
        한 열에 안 깎이는 패널을 두려면 **그 열의 다른 패널이 설 자리**부터 세야 한다. */
  /**
   * @param own 제 키로 서나 — **열의 남는 키를 안 받는다.**
   *   `Fixed Income` 이 그 자리다 [OWNER 2026-11-20] 「Fixed Income must show all KTB
   *   tenors it lists without scrolling」. 넷째 줄(국고 10Y)이 1920 에서 **안 보였다**
   *   (실측: 필요 161px · 받은 114px). 제 키로 세우면 네 줄이 다 서고, 그만큼을
   *   아래 두 칸이 나눠 갖는다.
   */
  /** 그 패널이 **안 그리는 줄 수**. 재는 바퀴에서는 자리표 1(머리 키를 재려고). */
  const hiddenOf = (p: FiccPanel): number => {
    const total = p.groups.reduce((n, g) => n + g.rows.length, 0)
    if (limits === null) return 1
    return Math.max(0, total - (limits[p.id] ?? total))
  }

  const table = (id: string, own = false) => {
    const p = byId.get(id)
    if (!p) return null
    const card = (
        /*  머리 규약 **한 꼴** [OWNER 2026-11-23] — 왼쪽 제목 · 오른쪽 **기준일만** ·
            나머지는 ⓘ 뒤. `Credit` 의 「동일 만기 국고 대비」가 제목 줄을 밀어 머리가
            두 줄로 접히던 자리다(실측 1440). 그 글자는 **지우는 게 아니라 옮긴다.** */
        <Panel
          id={p.id}
          title={p.title}
          source={p.asof ?? MISSING}
          info={p.sub}
          /*  ★ 「외 N」은 **제목 줄**이다 — 몸통에 제 줄을 두면 1440 오른쪽 열에서 셋이
              84px 을 먹는다(실측 2026-11-23). 재는 바퀴에서는 **자리표 1** 을 세워
              머리 키를 정직하게 재게 한다(머리가 접히면 그만큼이 테두리다). */
          actions={<More n={hiddenOf(p)} href={OWNS[p.id] ?? '/'} />}
          fill
          rowsAll={own}
        >
          {p.groups.length === 0 ? (
            <Text type="supporting" color="secondary">{`${p.title} 덤프 미수신 · ${p.source}`}</Text>
          ) : (
            <FiccTable
              panel={p}
              picked={picked}
              onToggle={toggle}
              limit={limits?.[p.id]}
            />
          )}
        </Panel>
    )
    return (
      /*  ⚠ 「다 보여라」 칸(`own`)은 **제 키로 선다** — 키는 `RowFit` 이 박는다.
          `rowsAll` 은 공유 `Panel` 의 손잡이라 그대로 두지만, 홈에서 키를 정하는 것은
          `RowFit` 하나다(공유 `RowSnap` 은 홈에서 안 돈다). */
      <StackItem key={id} size={own ? 'static' : 'fill'} xstyle={own ? OWN.item : undefined}>
        {card}
      </StackItem>
    )
  }

  return (
    <>
    {/*  구르는 패널의 키를 **줄 경계**에 맞추고 남는 조각을 이웃에게 준다 — 아무것도 안 그린다.
         공유 `RowSnap` 이 아니라 **홈 판**이다(`_RowFit` 머리말에 까닭 둘). */}
    <RowFit active={limits === null} onFit={setLimits} />
    <Columns
      cols={[
        {
          key: 'left',
          w: HOME_COL_W,
          body: (
            <>
              {table('fi', true)}
              {table('cf')}
              {table('sp')}
            </>
          ),
        },
        {
          key: 'mid',
          body: (
            <>
          {/*  ★ **제 키로 선다** — 세 줄은 깎일 자리가 아니다. 깎이는 몫은 아래 그림이 받는다. */}
          <StackItem size="static" xstyle={OWN.item}>
          {/*  ★ 접개는 **머리 오른쪽 같은 줄**이다 [OWNER 2026-11-23 「header action sits on
               the same row, right of the date」]. 앞 판에서 몸통 첫 줄로 내렸던 것을
               되돌린다 — 규약이 조작부 자리를 머리로 못박았다. */}
          <Panel
            id="news"
            title="Market News"
            source={data.news.asof ?? MISSING}
            info={`미국 매체 / FICC 와 주식 관련만 / ${data.news.source}`}
            actions={
              <Button
                variant="ghost"
                size="sm"
                label={newsOpen ? '접기' : `펴기 ${data.news.lines.length}`}
                onClick={() => setNewsOpen((v) => !v)}
              />
            }
          >
            {!newsOpen ? null : data.news.lines.length === 0 ? (
              //   거를 것을 걸러 0 줄이면 **그렇게 적는다** — 관계없는 기사로 칸을 안 메운다.
              <Text type="supporting" color="secondary">관련 뉴스 없음</Text>
            ) : (
              <VStack gap={2}>
                {data.news.lines.map((n) => (
                  <HStack key={n.id} gap={2} vAlign="center" hAlign="between">
                    <Link href={n.link} target="_blank">
                      {n.title}
                    </Link>
                    <HStack gap={2} vAlign="center">
                      <Text type="supporting" color="secondary">
                        {n.media}
                      </Text>
                      <Text type="supporting" color="secondary" hasTabularNumbers>
                        {n.hhmm ?? MISSING}
                      </Text>
                    </HStack>
                  </HStack>
                ))}
              </VStack>
            )}
          </Panel>
          </StackItem>

          {/*  그림이 **남는 자리를 다 가진다** — 홈에서 가장 큰 칸이다(옛 판과 같다). */}
          <StackItem size="fill">
            {/*  패널을 **그림이 제 손으로** 그린다 — 머리의 기준일이 창의 날짜 범위라
                 그 수를 아는 쪽이 여기가 아니다(`_NormChart`). */}
            <NormChart rows={chosen} calendars={data.calendars} onDrop={toggle} />
          </StackItem>

          {/*  ★ 받치는 것은 그림 **밑에** 선다(명세). 둘을 반씩 나누면 각 276px 라
               「Global Yields」의 일곱 열 중 넷이 카드 밖이었다(실측 2026-11-20 · 220px) ⇒
               넓은 쪽(일곱 열)은 **가운데 전폭**, 좁은 쪽(네 열)은 **오른쪽 열**로 보낸다.
               옛 판은 둘을 나란히 뒀지만 그쪽 표가 더 좁다(열 폭이 이 키트의 절반). */}
          {/*  ★ **제 키로 선다** [OWNER 2026-11-23 「1440 에서 구르는 칸은 다섯뿐」] —
               나라 다섯이 다 서야 하고, 깎이면 머리줄까지 굴러 나간다(붙이는 자가 몸통에
               붙으므로 몸통이 구르면 그때만 머리가 산다 — 안 구르는 것이 먼저다). */}
          <StackItem size="static" xstyle={OWN.item}>
          <Panel
            id="gy"
            title="Global Yields"
            source={data.yields.asof ?? MISSING}
            info={yieldsNote(data.yields)}
            actions={
              <More
                n={
                  limits === null
                    ? 1
                    : Math.max(0, data.yields.rows.length - (limits.gy ?? data.yields.rows.length))
                }
                href={OWNS.gy ?? '/'}
              />
            }
          >
            {data.yields.rows.length === 0 ? (
              <Text type="supporting" color="secondary">
                {`글로벌 커브 덤프 미수신 · ${data.yields.source}`}
              </Text>
            ) : (
              <GlobalYields data={data.yields} limit={limits?.gy} />
            )}
          </Panel>
          </StackItem>
        </>
          ),
        },
        {
          key: 'right',
          w: HOME_COL_W,
          body: (
            <>
              {/*  ★ **제 키로 선다** — 테너 셋이 다 서야 한다(1440 에서 `Long` 이 안 보였다). */}
              <StackItem size="static" xstyle={OWN.item}>
              <Panel
                id="heat"
                title="FI Factor Heatmap"
                source={data.factors?.asof ?? MISSING}
                info={
                  //   조달 이름표는 **ⓘ 뒤**로 — 기준일 옆에 붙어 머리 줄을 밀고 있었다.
                  `단위 bp / 양수 = 롱 유리(= 채권에 좋다) / 농도 = 열 안에서의 크기${
                    data.factors ? ` / 조달 ${data.factors.funding}` : ''
                  }`
                }
                /*  ★ 창 고르개가 **제목 줄**로 올라왔다 — 몸통 첫 줄에서 32 + 간격 8 을
                    먹고 있었고, 그 40px 이 오른쪽 열의 줄이었다(실측 2026-11-23). */
                actions={<MomTabs mom={mom} onMom={setMom} />}
              >
                {/*  고르개는 **몸통 첫 줄**이다(`_FactorHeat`) — 머리에 두면 표와 4px 로 붙는다. */}
                {data.factors === null ? (
                  <Text type="supporting" color="secondary">
                    팩터 덤프 미수신 · curve_hist.json · risk.json
                  </Text>
                ) : (
                  <FactorHeat board={data.factors} mom={mom} />
                )}
              </Panel>
              </StackItem>
              {table('cr')}
              {table('fx')}
              {table('cm')}
            </>
          ),
        },
      ]}
    />
    </>
  )
}
