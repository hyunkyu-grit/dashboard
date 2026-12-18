'use client'

import * as stylex from '@stylexjs/stylex'
import {HStack, VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {Panel} from '@/src/ui/shell/Panel'
import {Absent} from '@/src/ui/shell/Absent'
import {MISSING, level, signed} from '@/lib/format'
import type {SleeveBlendDay} from '@/lib/data'
import {BACKFILL_DAYS, ROW_WORD, WIN_WORD, type ReContract} from './_recompute'

/*  ⚠ **`@/lib/trendsig` 를 값으로 안 들여온다** — 이 파일은 `'use client'` 이고 저 모듈은
    `@/lib/risk` 를 거쳐 `node:fs` 를 들고 있다(터보팩이 죽는 그 함정 · `_recompute.ts`
    머리말). 기간 목록은 서버가 건넨 `windows` 다. */

/* 「신호 이력」 — 계약마다 **하루 한 칸**, 기간 셋 + 합성 넉 줄.
 *
 * [OWNER 2026-12-02 5.2] 「Signal history strip under 신호 감시판: per contract (3선, 10선),
 *   last 60 trading days, one cell per day, four rows (20일, 60일, 200일, 합성).
 *   **Green = 매수/리시브 side, red = 매도/페이 side, gray = neutral/missing**;
 *   thin divider on FLIP days; cell tooltip with date, close, each rule's state, blend.
 *   Same data as 5.1.」
 *
 * ── 왜 표가 아니라 **띠**인가 ────────────────────────────────────────────────
 * 60일 × 넉 줄 × 계약 둘을 `Table` 로 세우면 열이 **60개**다 — 가로 스크롤이 금지이고
 * (아침 브리프) 한 화면이 911 에 들어야 하므로 설 자리가 없다. 칸을 **8px 격자**로
 * 깔면 계약 하나가 **54px**(칸 12 × 4 + 틈 2 × 3) 높이이고, 폭은 **상자를 따라간다**.
 *
 * ── ★★★ 색 — 여기는 **칠한다** ──────────────────────────────────────────────
 * [OWNER 2026-12-02 3] 이 「판정어(매수·매도)는 **안 칠한다**」라 정했고 이 탭은 그걸
 * 지킨다(`_Monitor.tsx` 의 그 줄). 이 판은 **그 결정의 예외가 아니라 다른 물건**이다 —
 * [OWNER 2026-12-02 5.2] 가 이 띠를 **색으로 정의했다**(「Green = 매수 side, red = 매도
 * side, gray = neutral/missing」). 칸에 **낱말이 설 자리가 8px 밖에 없으므로** 색이 뜻을
 * 지는 유일한 길이고, 뜻은 **말풍선이 낱말로** 다시 적는다(색만으로 지지 않는다).
 * ⇒ 어긋남이 아니라 **더 늦고 더 구체적인 결정**이다(`OWNER_RULES` §0 ① 「날짜가 선다」).
 *
 * ⚠ **「중립」과 「못 잼」은 같은 회색이 아니다.** 오너 말은 「gray = neutral/missing」이고
 *   둘을 한 낱말로 묶었지만, 이 리포의 상시 규율은 「**0 과 못 잼을 섞지 않는다**」다
 *   ⇒ 중립은 **찬 회색**, 못 잼은 **옅은 회색**이다. 둘 다 회색이라 오너 말을 지키면서
 *   눈으로 갈린다. 말풍선이 어느 쪽인지 낱말로 적는다.
 *   ★ 첫 판은 못 잼을 **테두리**로 적었다가 걷었다 — 동적 StyleX 에서 `border*` 는 줄임
 *     속성이라 **조용히 사라진다**(아래 `S.cell` 주석). 농도로 가르면 낱개 속성 하나다.
 *
 * ⚠ **상품을 섞지 않는다.** 넉 줄은 전부 **국채선물**(종가 대 SMA 20/60/200)이고 `합성` 은
 *   그 셋의 점수다 — **IRS 50/50 이 아니다**. 50/50 은 오른쪽 판(IRS par)의 수이고, 오너가
 *   말풍선에 같이 적으라 했으므로 **말풍선에서만** 「IRS 3Y」라 이름을 붙여 적는다.
 *   (`_Monitor.tsx`: 「그 합성은 IRS par 에서 나므로 선물 표에 섞으면 상품이 뒤섞인다」.)
 */

/** 줄 키 — 칸 **12px** × 넉 줄 + 틈 2 × 셋 = 계약 하나가 **54px**.
 *
 *  ★★★ **폭은 여기 없다 — 상자를 따라간다.** 실측 2026-12-02: 칸을 8px 로 못 박았더니
 *    1440 에서 판 몸통 **639px** 에 속 내용이 **988px** 이었다(판 안 가로 스크롤 = 금지).
 *    날짜 기둥을 `flexGrow` 로 두면 어느 창에서도 안 넘치고, **줄 키는 폭과 따로** 가므로
 *    줄 이름을 11px 로 세울 수 있다(9px 한글은 타이포 램프 밖이다 — 램프의 9 는 라틴이다).
 *  ⚠ 칸이 창마다 **폭이 다른 네모**가 된다(1920 에서 ~15px · 1280 에서 ~6px). 네모의
 *    크기는 뜻이 없고 **색과 자리**만 뜻을 진다 — 그 점이 이 띠가 정사각형을 안 고집해도
 *    되는 까닭이다.
 */
const CELL = 12
const GAP = 2

const S = stylex.create({
  /*  띠 한 줄 — 날짜 기둥들이 **상자를 나눠 갖는다**(위 머리말의 그 까닭).
      ⚠ `flex` 줄임을 안 쓰고 낱개 셋으로 적는다(`check_dyn_style` 의 그 규율을 정적
        선언에서도 지킨다 — 다음 사람이 동적으로 옮길 때 같이 틀리지 않게). */
  rail: {display: 'flex', gap: `${GAP}px`, flexGrow: 1, flexShrink: 1, minWidth: 0},
  /*  하루 한 칸의 기둥 — 넉 줄이 세로로 쌓이고 **폭은 상자가 준다**. */
  day: {
    display: 'flex',
    flexDirection: 'column',
    gap: `${GAP}px`,
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 'var(--spacing-0-5)',
  },
  /*  FLIP 날의 **얇은 구분선** — 칸을 안 덮고 왼쪽에 선다(기준 표시라 회색이다 · §2.3).
   *
   *  ⛔⛔ **첫 판은 `borderLeft: '1px solid …'` 였고 한 픽셀도 안 그려졌다** (실측
   *    2026-12-02: 스물한 날이 뒤집혔는데 `getComputedStyle(…).borderLeftWidth` 가
   *    **전부 `0px`**). StyleX 가 **줄임 속성**을 버린 것이고, 이 리포가 적어 둔 그 고장이
   *    **정적 선언에서도** 난다는 뜻이다(`tools/check_dyn_style.py` 머리말은 동적만 적는다).
   *  ★★★ 「초록은 아무것도 증명하지 않는다」의 그 모양이다 — 빌드도 타입도 린트도 초록이고
   *    화면도 200 인데 **없는 것은 선 하나**다. 1px 회색이라 눈으로도 못 봤다.
   *    ⇒ 낱개 셋으로 적고 **DOM 에서 읽어** 확인했다(`flips: 0 → 21`).
   */
  flip: {
    borderLeftWidth: 'var(--border-width)',
    borderLeftStyle: 'solid',
    borderLeftColor: 'var(--color-text-secondary)',
    marginLeft: '-1px',
  },
  /*  ⚠ **줄임 속성을 쓰지 않는다.** 동적 StyleX 에 `background`·`border` 같은 줄임을 적으면
      그 선언이 조용히 사라진다(`tools/check_dyn_style.py` 머리말 — 계열 색점이 재건 내내
      안 칠해진 그 고장). 그래서 `backgroundColor` 낱개 하나로 끝낸다 — 테두리로 「못 잼」을
      적던 첫 판을 두 회색으로 바꾼 까닭이 그것이다. 그리고 `null` 이고 `undefined` 가
      아니다(styleq 가 `undefined` 면 던진다). */
  /*  ⚠ **색만** 여기서 준다 — 칸의 키와 폭은 `VStack` 의 **프롭**이다.
      첫 판은 `height`·`width` 를 이 `xstyle` 에 넣었는데 `VStack` 안에서 **안 먹어**
      합성 줄이 통째로 사라졌다(실측 스샷). 부품이 주는 것은 부품에게 받는다. */
  cell: (bg: string) => ({backgroundColor: bg}),
  /*  줄 이름 — 띠 왼쪽에 선다. 칸과 **같은 줄 키**여야 띠가 안 밀린다.
      ⚠ 글자가 9px 다 — 램프의 가장 작은 단이고(라틴 9) 8px 줄에 드는 유일한 수다.
        11px 로 두면 넉 줄 이름이 서로 겹친다(실측 2026-12-02). */
  name: {height: `${CELL}px`, lineHeight: `${CELL}px`},
  /*  계약 이름 — **왼쪽으로 뺐다.** 계약마다 이름을 제 줄에 세우면 판이 40px 길어지고,
      그만큼 아래 「실행 기록」이 줄어든다(실측: 그 판의 몸통이 0px 이 됐다). */
  who: {width: 'var(--spacing-9)'},
})

/* 네 가지 칸 색 — **Astryx 의 의미 토큰**이다(탭이 hex 를 안 적는다 · `semantics.ts` 와 같은
 * 토큰). 회색이 **둘**인 까닭은 머리말 §중립과 못 잼: 오너 말은 「gray = neutral/missing」
 * 이지만 이 리포의 상시 규율이 「0 과 못 잼을 섞지 않는다」다 ⇒ 둘 다 회색이되 농도가 다르다. */
const BUY = 'var(--color-success)'
const SELL = 'var(--color-error)'
/** 중립 — **찬** 회색(0 이라고 판정했다). */
const FLAT = 'var(--color-text-secondary)'
/** 못 잼 — **옅은** 회색(판정이 아예 없다 · 종가 창이 덜 찼다). */
const GONE = 'var(--color-border)'

/** 신호 → 칸 색. */
function sideBg(s: '매수' | '매도' | null): string {
  return s === '매수' ? BUY : s === '매도' ? SELL : GONE
}

/** 합성 점수 → 칸 색. 0 은 **중립**(찬 회색)이고 못 잼(옅은 회색)과 다르다. */
function scoreBg(v: number | null): string {
  if (v == null) return GONE
  return v > 0 ? BUY : v < 0 ? SELL : FLAT
}

export function HistoryStrip({
  contracts,
  windows,
  history,
  at,
  source,
}: {
  contracts: readonly ReContract[]
  /** 기간 목록(20 · 60 · 200) — 서버가 `MOM_WINDOWS` 에서 건넨다. */
  windows: readonly number[]
  /** 엔진의 혼합 이력 — 말풍선이 그 날의 IRS 50/50 을 같이 적는다. 없으면 `-`. */
  history: readonly SleeveBlendDay[] | null
  /** 되셈한 시각(종가 덤프의 `generated`). */
  at: string
  source: string
}) {
  const hist = new Map((history ?? []).map((h) => [h.date, h]))
  const days = contracts[0]?.days.length ?? 0

  return (
    <Panel
      title="신호 이력"
      source={`국채선물 · 하루 한 칸 · ${days}거래일 · 장마감 종가 기준 · 재계산 ${at}`}
      info={`지난 ${BACKFILL_DAYS}거래일을 지금 규칙으로 다시 셈한 띠다. 계약마다 넉 줄(단기 20일 · 중기 60일 · 장기 200일 · 그 셋의 합성)이고 하루가 한 칸이다. 초록이 매수 쪽, 빨강이 매도 쪽, 찬 회색이 중립, 옅은 회색은 구하지 못했다(종가 창이 그날까지 덜 찼다. 0 이 아니다). 신호가 뒤집힌 날에는 얇은 회색 선이 표시된다. 칸의 툴팁이 날짜·종가·기간별 상태·그날의 IRS 50/50 을 적는다. 넉 줄은 전부 국채선물이고 50/50 은 IRS par 다. 테너가 같아도 다른 물건이라 툴팁이 이름을 붙여 적는다. 출처: ${source}`}
    >
      {days === 0 ? (
        <Absent kind="no-data" what="되셈한 신호 이력" source={source} />
      ) : (
        <VStack gap={3}>
          {contracts.map((c) => (
            <HStack key={c.id} gap={2} vAlign="start" width="100%">
              {/*  계약 이름이 같은 줄 왼쪽에 선다 — 제 줄을 안 쓴다(위 `who` 의 까닭). */}
              <Text weight="bold" type="supporting" xstyle={S.who}>
                {c.short}
              </Text>
              <HStack gap={2} vAlign="start" width="100%">
                {/*  줄 이름 — 넉 줄의 이름이 칸과 **같은 박자**로 선다.
                     ⚠⚠ `gap={2}` 는 **8px**(`--spacing-2`)이고 칸의 고랑은 **2px**(`GAP`)다 —
                       이름 박자가 20, 칸 박자가 14 라 넉째 이름(「합성」)이 띠 **아래로**
                       흘러내렸다(실측 스샷 2026-12-02 · 이름 403/423/443/463 ↔ 칸
                       403/417/431/445). 숫자가 같아 보이는 두 단위(Astryx 간격 단 ↔ px)를
                       섞은 자리다. ⇒ `gap={0.5}` = `--spacing-0-5` = **2px**. */}
                <VStack gap={0.5}>
                  {ROW_WORD.map((w) => (
                    <Text key={w} type="supporting" color="secondary" xstyle={S.name}>
                      {w}
                    </Text>
                  ))}
                </VStack>
                <HStack gap={0} xstyle={S.rail}>
                  {c.days.map((d) => {
                    const h = hist.get(d.date)
                    const blend = h?.blendRate[c.tenor] ?? null
                    const rules = windows
                      .map((w, j) => `${WIN_WORD[w] ?? `${w}일`} ${d.states[j] ?? MISSING}`)
                      .join(' · ')
                    /*  말풍선이 **오너가 적으라 한 넷**을 다 적는다 — 날짜 · 종가 ·
                        기간별 상태 · 그날의 혼합. 색만으로 뜻을 지지 않는다. */
                    const tip = `${d.date} · ${c.short} 종가 ${
                      d.close == null ? MISSING : level(d.close, 2)
                    } · ${rules} · 합성 ${signed(d.strength, 3)}${
                      d.flips.length > 0
                        ? ` · 뒤집힘 ${d.flips.map((f) => `${f.n}일 ${f.from}→${f.to}`).join(' , ')}`
                        : ''
                    } · IRS ${c.tenor} 50/50 ${blend == null ? MISSING : signed(blend, 3)}${
                      blend == null ? ' (엔진 이력에 그 날이 없다)' : blend < 0 ? ' (리시브)' : blend > 0 ? ' (페이)' : ' (중립)'
                    } · 50/50 은 선물이 아니라 IRS par 의 수다.`
                    return (
                      <Tooltip key={d.date} content={tip}>
                        {/*  ★ **Astryx 부품으로 쌓는다** — 날 `<div>` 는 `astryx-check` 의
                            `raw-layout` 이고, 면제를 더하면 그 갈래의 천장(4)을 넘는다.
                            `VStack` 이 세로 쌓기와 고랑을 그대로 주므로 면제가 **필요 없다**:
                            칸의 **색**만 `xstyle` 로 얹는다(토큰 — hex 가 아니다). */}
                        <VStack
                          gap={0}
                          xstyle={[S.day, d.flips.length > 0 ? S.flip : null]}
                          data-strip-day={d.date}
                        >
                          {d.states.map((s, j) => (
                            <VStack
                              key={windows[j] ?? j}
                              aria-hidden
                              height={CELL}
                              width="100%"
                              xstyle={S.cell(sideBg(s))}
                            />
                          ))}
                          <VStack
                            aria-hidden
                            height={CELL}
                            width="100%"
                            xstyle={S.cell(scoreBg(d.strength))}
                          />
                        </VStack>
                      </Tooltip>
                    )
                  })}
                </HStack>
              </HStack>
            </HStack>
          ))}
        </VStack>
      )}
    </Panel>
  )
}
