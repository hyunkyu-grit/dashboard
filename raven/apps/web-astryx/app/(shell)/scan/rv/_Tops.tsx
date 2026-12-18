'use client'

import {Link} from '@astryxdesign/core/Link'
import {Table, pixel, proportional} from '@astryxdesign/core/Table'
import {HStack, StackItem} from '@astryxdesign/core/Layout'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {MISSING, level} from '@/lib/format'
import {ChgCell} from '@/src/ui/data/ChgCell'
import {DENSE} from '../_density'
import type {TopRow} from './_rv'

/* **Top 10 Cheap / Top 10 Rich** — 행렬 56칸을 z 로 세워 양 끝.
 *
 * ★ 색은 행렬과 **같은 축**이다(`toneOf(z, 'up')` — Cheap 초록 · Rich 빨강, [OWNER D5]).
 *
 * ★★★ **2026-12-01: 열을 목업의 넷으로 맞췄다** — 이름 · 스프레드 · 손익분기 · z.
 *   걷은 것은 `#`(36px) 과 `z 띠`(56px) 이고 **둘 다 목업에 없다**(검토가 「규칙이
 *   시키지 않는 추가」로 잡았다). 걷을 까닭이 하나 더 있었다 — 「손익분기」를 더하니
 *   반쪽이 넘쳐 **Rich 쪽 z 가 카드 밖으로 잘렸고**, 92px 을 돌려받아 넷이 다 든다.
 *   ⚠ `z 띠` 는 JPM A11a 의 「표 안 범위+현재점」 글리프라 **그 자체는 옳은 물건**이다
 *     (`flow.md` 가 유지라 적는다). 여기서 걷는 까닭은 **이 판의 승인된 열이 넷**이고
 *     그 자리에 **손익분기가 더 쓸모 있다**는 것이지, 글리프가 틀려서가 아니다.
 * ★★★ **「스프레드」 열이 2026-12-01 에 돌아왔다 — 승인된 목업에 있던 열이다.**
 *   앞 글은 이랬다: 「스프레드 bp 와 3M C+R 열을 뺐다 — 두 목록이 나란히 서면 한 쪽에
 *   약 290px 뿐이고(실측 1920 에서 패널 **640**) … 넣었더니 오른쪽 두 열이 카드 밖으로
 *   잘렸다」. **그 판단은 폭 640 에서는 옳았다.** 목업(`SCAN_RV.dc.html` 2026-11-24)이
 *   오른쪽 칸을 **865** 로 잡고 있고, 그러면 반쪽이 ~420px 이라 열이 **든다**.
 *   ⇒ 막고 있던 것은 자료도 디자인도 아니고 **내가 고른 폭**이었다.
 * ⛔ **「손익분기」 열은 안 세운다** — 목업에는 있지만 창고에 그 칸이 **없다**
 *   (`lib/scan.ts` 의 셀은 `nowBp`·`pct52`·`z52`, 후보는 `carryBp`·`rollBp` 뿐).
 *   목업의 수는 제 머리글이 「**예시 값**」이라 적고, 실제로 열 줄 전부 스프레드의
 *   **0.29~0.32배**라 생성된 비율이다 — 정의를 되짚을 수 없다. 지어내면 두 길로
 *   검증 못 한 수가 실린다 ⇒ 대기줄.
 */
export function RvTops({
  cheap,
  rich,
  selected,
  onSelect,
}: {
  cheap: readonly TopRow[]
  rich: readonly TopRow[]
  selected: string
  onSelect: (id: string) => void
}) {
  const cols = (side: 'cheap' | 'rich'): TableColumn<TopRow & Record<string, unknown>>[] => [
    {
      key: 'name',
      header: side === 'cheap' ? 'Cheap · 섹터 · 테너' : 'Rich · 섹터 · 테너',
      /*  ★★★ 148 → 140 [실측 2026-11-24]. 이 열에서 가장 넓은 글자는 **머리글**
         「Cheap — 섹터 · 테너」 124px 이고 패딩 16 을 더해 140 이다(값 쪽 최악
         「캐피탈채 AA- 6M」은 그보다 짧다). 비례 열이라 남는 폭은 여기가 먹는다. */
      width: proportional(1, {minWidth: 140}),
      renderCell: (r) => (
        <Link onClick={() => onSelect(r.id)}>
          <Text weight={r.id === selected ? 'bold' : undefined}>{`${r.sector} ${r.tenor}`}</Text>
        </Link>
      ),
    },
    {
      /*  목업의 **「스프레드」 열** — 값은 `TopRow.bp`(그 칸의 오늘 스프레드 bp).
          폭은 **정의역**으로 잡는다: 머리글 「스프레드」가 ~52px 이고 값 최악은 세 자리에
          부호(`-103.0`) 라 패딩 16 을 더해 **72** 다(오늘 값 103 으로 재지 않는다). */
      key: 'bp',
      header: '스프레드',
      width: pixel(72),
      align: 'end',
      renderCell: (r) => <Text hasTabularNumbers>{r.bp == null ? MISSING : level(r.bp, 1)}</Text>,
    },
    {
      /*  ★★★ **목업의 「손익분기」 열 — 내가 「창고에 없다」고 적었던 것이 틀렸다.**
          `RvCandidate.bepBp` 가 있고(`lib/scan.ts:377`) **옛 앱이 이미 그 머리글로
          그린다**(`apps/web/app/(shell)/scan/rv/RvTables.tsx:230`). 내 앞 글은
          「후보는 carryBp·rollBp 뿐」이라 적었는데 그 열거가 **모자랐다**(trBp·bepBp 가
          더 있다). ⇒ 새 원천도 새 셈도 아니고 **이미 걷고 있는 응답의 칸 하나**다.
          ⚠ `candidates` 는 56칸 중 42~49칸만 덮는다 ⇒ 일부 줄은 `-` 가 정상이다. */
      key: 'bep',
      header: '손익분기',
      width: pixel(72),
      align: 'end',
      renderCell: (r) => <Text hasTabularNumbers>{r.bep == null ? MISSING : level(r.bep, 1)}</Text>,
    },
    {
      key: 'z',
      header: 'z',
      /*  `−1.79` 가 68px 에서 접혔다(실측) — `ChgCell`(옛 `Delta`) 이 부호·글리프를 같이
          그려서 숫자 넷보다 넓다. 머리가 아니라 **값**이 폭을 정한다. */
      /*  ★★★ 60 → 76 [실측 2026-11-25]. 60 에서 **수가 두 줄로 쪼개졌다** —
          「2.28」이 「2.2」/「8」로. 칸 안을 재니 TD 60 − 패딩 16 = 44 를
          아이콘 12 + 틈 4 + 글자 28 이 나눠 갖는데 「2.28」은 **29.1px** 이 필요했다
          (1.1px 모자랐고, Astryx `Text` 가 `word-break: break-word` 라 숫자 **안에서**
          끊었다 — 말줄임이 아니라 줄바꿈이라 말줄임 검사도 넘침 검사도 조용했다).
          ⇒ 필요한 폭 = 아이콘 12 + 틈 4 + 값 + 패딩 16. 값 최악은 오늘 자료에서
          「-1.78」 34.9px(= 67) 이고, 여섯 자(「-10.25」 ≈ 42)까지 받으려고 **76** 을 준다.
          남는 폭은 비례 열(이름)이 먹는다 — 1920 에서 173 → 157 로 `minWidth` 140 위다.
          ⚠ 재는 자는 `tools/check_wrap.py` 다(이미 이 화면을 돌고 있었는데 **관문에
            물려 있지 않아** 아무도 안 봤다 — `docs/SHARED_QUEUE.md`). */
      width: pixel(76),
      align: 'end',
      /*  ★ 색은 `ChgCell` 이 짓는다 — 날 `style` 로 글자색을 적으면 색 토큰이 화면
          코드에 흩어진다(`astryx-check` 의 `inline-style`). 서식만 넘긴다.
          z 는 스프레드 계열이라 % 줄은 안 세운다(ofRate 기본값). */
      /*  ★ `good="up"` → `good="none"` [OWNER 2026-12-01 15:30] 「remove invented
       *    judgement colour, use neutral」. z 는 **좋/나쁨이 없다**(§2 「z·저평가·DV01
       *    은 색 없음」) — 싸냐 비싸냐는 **포지션을 알아야** 좋은 일이 되고, 화면은 그것을
       *    모른다. [OWNER 09:27] 의 색 결정도 「**never raw sign alone**」이고, z 에서
       *    `good='up'` 은 결국 **부호로 칠하는 것**이다.
       *    ⚠ 이 자리의 옛 주석은 색 축의 근거로 「[OWNER D5]」를 댔는데,
       *    `docs/OWNER_RULES.md` 에 **D5 도, Cheap/Rich 를 칠하라는 규칙도 없다** —
       *    거기 적힌 scan/rv 결정은 「Cheap/Rich **글자**를 유지한다」뿐이다.
       *    ⇒ 코드 주석이 규칙 파일에 없는 오너 권위를 들고 있었다.
       *    ⚠⚠ 그리고 이 자리에서 내가 **오늘 두 번째로 같은 실수**를 했다: JSX 주석을
       *      괄호로 싼 반환식 안에 넣었다. JSX 주석은 **자녀 자리에서만** 된다 —
       *      하나의 식을 반환하는 자리에 넣으면 구문 오류다(아침에 ChgCell 에서 같은 것).
       *    ⚠⚠⚠ 그걸 고치면서 **또 하나** 밟았다: 이 주석 안에 JSX 주석의 **닫는 기호를
       *      글자로 적었더니 블록 주석이 그 자리에서 닫혀** 뒤가 코드로 읽혔다
       *      (tsc 가 파일 끝에서 「Unterminated template literal」 이라 말했다 — 참 자리와
       *      **40줄 떨어진 곳**을 가리키는 오류라 한 번 헛짚었다).
       *      ⇒ 주석 안에서 주석 기호를 **인용하지 않는다.** 말로 적는다.
       */
      renderCell: (r) => (
        <ChgCell abs={r.z} absText={r.z == null ? MISSING : level(r.z, 2)} good="none" />
      ),
    },
  ]

  return (
    <HStack gap={3} vAlign="start">
      <StackItem size="fill">
        <Table
          data={cheap as (TopRow & Record<string, unknown>)[]}
          columns={cols('cheap')}
          idKey="id"
          density="compact"
          dividers="rows"
          xstyle={DENSE.table}
        />
      </StackItem>
      <StackItem size="fill">
        <Table
          data={rich as (TopRow & Record<string, unknown>)[]}
          columns={cols('rich')}
          idKey="id"
          density="compact"
          dividers="rows"
          xstyle={DENSE.table}
        />
      </StackItem>
    </HStack>
  )
}
