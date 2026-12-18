'use client'

import * as stylex from '@stylexjs/stylex'
import {Grid} from '@astryxdesign/core/Grid'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Panel} from '@/src/ui/shell/Panel'
import {Absent} from '@/src/ui/shell/Absent'
import type {SnapGroup} from './_brief'
import {Delta} from './_cells'

/* SNAPSHOT — **이 화면에서 시장 수가 서는 유일한 칸** (2026-11-23).
 *
 * 앞판은 같은 수가 네 자리에 섰다: 머리의 사실 줄 칩 넷 · `key_numbers` 글줄 넷 ·
 * 수 타일 열 칸 격자 · 산문. 앞의 셋을 지우고 이 칸 하나로 모았다. 원천도 하나다
 * (`_brief.ts::snapshotOf`) — 앞판은 `brief_intraday` 와 `fx_bbg` 를 섞고 있었다.
 *
 * ── 꼴 ──────────────────────────────────────────────────────────────────────
 * 자산군이 **작은 머리**, 그 밑에 **한 줄에 둘**. 한 칸은 `이름 · 수준 · 변화` 셋이고
 * 변화만 색을 받는다(수준에는 색이 없다 — 캐논).
 * ⚠ **카드로 감싼 격자가 아니다** — 「촘촘한 자료는 줄로」(`.claude/CLAUDE.md`). 칸마다
 *   카드를 두르면 스무 장이 선다.
 * ⚠ 이 패널은 **안 구른다.** 구르는 것은 READ 와 아카이브 표뿐이다 [OWNER 2026-11-23] ⇒
 *   줄 수가 늘면 이 칸이 아니라 **묶음을 줄인다**(`_brief.ts::GROUPS`).
 */
const slot = stylex.create({
  /*  ★★★ `flexShrink: 0` — **실측 2026-11-23.** 없으면 `VStack width={60}` 이 **51px 로
      줄어** 안의 수가 7.1px 삐져나온다(`22,617.73`). 오른쪽 정렬이라 **열은 그대로 맞아서**
      편차 검사는 0.0px 로 조용하다 — 줄어드는 것은 **박스**이고 열이 아니다.
      이 리포가 열 폭에서 두 번 겪은 그 자리다(`_BriefView.tsx::col.fixed`). */
  fixed: {flexShrink: 0},
})

/**
 * 수 칸의 **고정 폭** — 이것이 「수준·변화가 열로 선다」의 전부다 [OWNER 2026-11-23 후속].
 *
 * 앞판은 슬롯이 없어 수준의 오른쪽 끝을 **그 옆 변화 글자의 폭**이 밀었다 — 실측 오른쪽
 * 끝 편차 자리0 **16.9px** · 자리1 **48.1px**(변화 칸만 0px 였다. 그 칸만 오른쪽에 붙어
 * 있었기 때문이다). 자리1 의 48.1px 은 **변화가 없는 줄**(외인 3선)의 수가 변화 칸
 * 자리까지 간 것이다 ⇒ 그 줄도 **빈 변화 슬롯**을 세운다. 지금 편차는 **0.0px** 다.
 *
 * ── 수를 어떻게 골랐나 (실측 1440x810 · 칸 폭 185 · **3년 최악**) ──────────────
 * ★★★ 폭은 **오늘 값이 아니라 3년 최악**에 맞춘다. 오늘 자료로만 맞추면 내일 더 긴 수가
 *   조용히 삐져나온다 — 자는 `tools/check_today_rail.py --worst` 가 고정물
 *   (`tools/today_worst_case.json`)을 꽂아 다시 잰다.
 *   · 수준 3년 최악 **67.1px**(`22,617.73` · 나스닥) ⇒ **70**
 *     ⚠ `+27,304계약`(77.2px)이 더 길었는데 **단위를 값 칸에서 뺐다** — 그 수는 이제
 *       `+27,304`(52.5px)다(`_brief.ts::cellOfFut3Y` 의 ★★★).
 *   · 변화 3년 최악 **46.5px**(일곱 글자 · VIX `+13.78%`) ⇒ **52**
 *   · 남는 이름 칸 185 − 70 − 52 − 8 = **55px** ⇒ 최장 이름 **49.8px**(KOSDAQ)이 든다
 * ⚠⚠ **캔버스 `measureText` 로 재지 마라 — 15% 작게 나온다.** 수 칸은
 *   `hasTabularNumbers`(고정폭 숫자)라 글자가 더 넓다: `22,617.73` 이 캔버스로
 *   58.1px 인데 **실제 67.1px** 다. 첫 판이 캔버스 수로 슬롯을 62 로 잡아 나스닥이
 *   5.1px 삐져나왔다 ⇒ 폭은 **DOM 에 꽂아서** 잰다(`--worst` 가 그렇게 한다).
 * ⚠ 이름이 접히면 줄 키가 **24 → 40** 이 되어 칸이 자란다 ⇒ 이름도 수도 `nowrap` 이고,
 *   긴 이름은 `_brief.ts::SHORT_LABEL` 이 **줄여서** 보낸다(말줄임 금지).
 * ⚠ 넷(편차 · 접힘 · 슬롯 넘침 · 키)은 **서로 묶여** 있다 — 자가 한 자리에서 같이 센다.
 *   하나만 재면 나머지로 샌다.
 */
const LEVEL_W = 70
const CHG_W = 52

/** 출처 줄 — 블록의 날 + **제 날이 다른 줄**들. 길이가 **예산 안에 있다는 것이 증명된** 꼴만 쓴다.
 *
 * ★★★ 왜 길이를 규칙으로 묶나 — 이 자리가 이틀에 **세 번** 터졌다.
 *   머리 행은 `제목 + 출처`가 **한 줄**이다. 실측 2026-11-24(세 창 모두 같다):
 *     출처 ≤246px → 머리 28px · 카드 **394px**(천장)
 *     출처  320px → 머리 56px · 카드 **422px**  ⛔
 *     출처  374px → 머리 76px · 카드 **442px**  ⛔
 *   그런데 글은 **어긋난 줄 수에 비례해** 길어지므로, 「이름을 이어 붙인다」는 어떤 형태든
 *   줄이 늘면 언젠가 넘는다. 그래서 **넘을 수 없는 꼴만** 쓴다.
 *
 * ★ SNAPSHOT 이 쓰는 이름 **열다섯**으로 모든 조합을 재서 고른 것이다(실측 2026-11-24):
 *     이름 0            최악 161px · 넘는 조합 0
 *     이름 1            최악 176px · 넘는 조합 0/15
 *     **묶음 하나·이름 둘  최악 224px · 넘는 조합 0/105**   ← 쓴다
 *     묶음 하나·이름 셋   최악 271px · 넘는 조합 102/455    ⛔
 *     날짜 둘(각 한 줄)   최악 259px · 넘는 조합 16/105     ⛔
 *     「다른 날 N줄」      최악 155px · 넘는 조합 0          ← 쓴다
 *   ⇒ **날짜 묶음이 하나이고 이름이 둘 이하일 때만** 이름을 적는다. 나머지는 전부 수로.
 *     자세한 것은 ⓘ 가 받는다 — 글자는 안 잃는다.
 *
 * ⚠ 이 주석의 수를 믿지 말고 **자가 지킨다**: `check_today_rail.py` 가 출처의 **실제 폭과
 *   접힘**을 직접 재고, `--plant-odd 1|2|3|6` 로 심은 결함에 우는지 증명한다.
 */
const UNIT_NOTE = '외인 3선 계약'

/** 예산 안이 **증명된** 이름 수. 이보다 많으면 수로 적는다. */
const NAMED_MAX = 2

function sourceLine(asof: string | null, groups: readonly SnapGroup[]): string {
  const byDay = new Map<string, string[]>()
  for (const c of groups.flatMap((g) => g.cells)) {
    if (!c.note) continue
    const key = c.asof ? c.asof.slice(5) : c.note
    byDay.set(key, [...(byDay.get(key) ?? []), c.label])
  }
  const names = [...byDay.values()].flat()
  const head = asof ? `${asof} 종가` : UNIT_NOTE
  if (names.length === 0) {
    return [head, asof ? UNIT_NOTE : null].filter(Boolean).join(' · ')
  }
  //  날짜가 둘 이상이거나 이름이 셋 이상이면 **수로** — 이름을 이으면 예산을 넘는다.
  const tail =
    byDay.size === 1 && names.length <= NAMED_MAX
      ? `${names.join('·')} ${[...byDay.keys()][0]}`
      : `다른 날 ${names.length}줄`
  return `${head} · ${tail}`
}

export function SnapshotBlock({
  groups,
  asof,
  isLatest,
  day,
}: {
  groups: readonly SnapGroup[]
  asof: string | null
  isLatest: boolean
  day: string
}) {
  if (!isLatest || groups.length === 0) {
    return (
      <Panel
        id="today.snapshot"
        title="SNAPSHOT"
        status="empty"
        info="시장 수준표는 «오늘치 한 장»짜리 덤프에서 온다. 지난 날 글 옆에 세우면 그 수가 그날 수인 척한다."
      >
        <Absent
          kind="no-data"
          what={`${day} 의 시장 수준표`}
          source="today_snapshot.json · curve_hist.json · flow_futures.json"
          detail="덤프는 오늘치 한 장이다. 지난 날의 수준표는 표시하지 못한다"
        />
      </Panel>
    )
  }
  return (
    <Panel
      id="today.snapshot"
      title="SNAPSHOT"
      /*  ★ 값 칸에서 뺀 단위가 **사라지지 않게** 머리에 한 줄로 적는다 [OWNER 2026-11-23].
           이름에 붙이는 안(「외인 3선 (계약)」)은 **안 든다** — 실측 73.7px vs 이름 칸 55px
           (붙여 쓰기·괄호 빼기도 65~71px 로 전부 넘는다). 나머지 단위는 줄 이름이 말한다. */
      source={sourceLine(asof, groups)}
      info="외인 3선은 계약 수다. 이 화면에서 시장 수가 표시되는 유일한 칸이다. 단위는 줄 이름이 말한다. 금리는 %, 커브는 bp, 외인 3선은 계약(순매수), 나머지는 지수·가격이다. 색은 «우리에게 좋은가»를 말한다. 금리가 내리면 초록. 환율·지수·커브 기울기·수급은 좋/나쁨이 없어 부호만 적고 색을 안 입힌다."
      status="live"
    >
      {/*  ★ 간격이 **1**이다 — 1440x810 에서 이 열이 안 구르려면 리듬을 좁혀야 한다(실측). */}
      <VStack gap={1}>
        {groups.map((g) => (
          <VStack key={g.id} gap={1}>
            <Text type="label" color="secondary">
              {g.title}
            </Text>
            {/*  한 줄에 **둘** — 칸 하나가 좁으면 수가 이름 밑으로 접힌다. */}
            <Grid columns={2} gap={1}>
              {g.cells.map((c) => (
                <HStack key={c.key} gap={1} vAlign="center" data-row={c.key}>
                  <StackItem size="fill">
                    {/*  ★ 접히면 안 된다 — 두 줄이 되면 이 열이 키를 넘긴다. 긴 이름은
                         `_brief.ts::SHORT_LABEL` 이 **줄여서** 보낸다(말줄임 금지). */}
                    <Text type="supporting" color="secondary" textWrap="nowrap">
                      {c.label}
                    </Text>
                  </StackItem>
                  <VStack width={LEVEL_W} hAlign="end" xstyle={slot.fixed}>
                    <Text hasTabularNumbers textWrap="nowrap">{c.value}</Text>
                  </VStack>
                  {/*  ★ 변화가 **없는 종류**의 줄도 **슬롯은 선다** — 비워 두어야 그 줄의
                       수준이 다른 줄의 수준과 **같은 자리**에 선다(`hasDelta` 의 ★).
                       `-` 를 찍으면 수 옆에서 빼기표로 읽힌다. */}
                  <VStack width={CHG_W} hAlign="end" xstyle={slot.fixed}>
                    {c.hasDelta ? (
                      <Delta value={c.delta} text={c.deltaText} good={c.good} />
                    ) : null}
                  </VStack>
                  {/*  꼬리말은 **이름 칸 안**에 있다(위 ★★★). 여기 두면 슬롯이 깨진다. */}
                </HStack>
              ))}
            </Grid>
          </VStack>
        ))}
      </VStack>
    </Panel>
  )
}
