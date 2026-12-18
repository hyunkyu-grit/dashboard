'use client'

import {useMemo, useState} from 'react'
import {Badge} from '@astryxdesign/core/Badge'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Link} from '@astryxdesign/core/Link'
import {Table, pixel, proportional} from '@astryxdesign/core/Table'
import type {TableColumn} from '@astryxdesign/core/Table'
import {TextInput} from '@astryxdesign/core/TextInput'
import {ToggleButton, ToggleButtonGroup} from '@astryxdesign/core/ToggleButton'
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu'
import {OverflowList} from '@astryxdesign/core/OverflowList'
import {Text} from '@astryxdesign/core/Text'
import {MISSING} from '@/lib/format'
import {Panel} from '@/src/ui/shell/Panel'
import {sharedDomain} from '@/src/lib/briefTable'
import {DivergingBar} from '../../cal/_DivergingBar'
import type {BriefDay} from '../_brief'

/* TODAY › 아카이브 — **표 하나** (2026-11-23 재설계).
 *
 * 앞판은 날마다 카드 한 장이었고 그 안에 그날 미 국채 막대 그림이 있었다. 고장 셋:
 *   ① **카드마다 제 눈금**이라 −2.6bp 짜리 날과 −17.6bp 짜리 날의 막대가 **같은 길이**로
 *      섰다 ⇒ 카드끼리 못 대 봤다. 그게 아카이브가 있는 까닭인데.
 *   ② 막대가 **한 색**이었다 — `SeriesChart` 의 색은 계열 차례로 정해져서 칸마다 부호로
 *      칠할 수가 없었다(그 파일이 스스로 그렇게 적어 뒀다).
 *   ③ 카드 한 장에 막대 **둘**이 반을 채우고 나머지가 비었다.
 * ⇒ **줄 하나가 하루**인 표로 바꾸고, 막대는 **모든 줄이 같은 눈금**(`sharedDomain`)을 쓴다.
 *   눈금은 **보이는 줄**에서 다시 잰다 — 거르개를 걸면 거른 줄만으로 다시 잰다.
 *
 * ★ 색은 캐논 그대로 — 금리가 내리면 초록(`good='down'`). 2s10s 는 **기울기**라 좋/나쁨이
 *   없어 수만 적고 색을 안 입힌다.
 * ★ 커브 이름표는 `src/lib/briefTable.ts::curveTag` 가 짓는다(시험이 그 자를 지킨다).
 * ⚠ 수는 **그날 나간 글**에서 꺼낸다(`ustBars`) — 우리 덤프는 오늘치 한 장이라 지난 날을
 *   못 센다. 못 읽은 날은 `-` 이고 **0 이 아니다**.
 */
export type Day = BriefDay

type Row = BriefDay & Record<string, unknown>

/** 부호 붙은 bp 한 글자 — 막대 옆에 **수가 글자로** 서야 읽을 것이 있다. */
const bpText = (v: number | null): string =>
  v == null ? MISSING : `${v > 0 ? '+' : ''}${v.toFixed(1)}`

function BpCell({value, domain, label}: {value: number | null; domain: number; label: string}) {
  return (
    <HStack gap={2} vAlign="center" hAlign="end">
      {/*  ★ 모든 줄이 **같은 `max`** 를 받는다 — 이것이 카드 판의 고장을 닫는 한 줄이다. */}
      <DivergingBar value={value} max={domain} good="down" label={label} />
      <Text hasTabularNumbers color={value == null ? 'secondary' : undefined}>
        {bpText(value)}
      </Text>
    </HStack>
  )
}

export function Library({days}: {days: readonly Day[]}) {
  const [month, setMonth] = useState('전체')
  const [q, setQ] = useState('')

  const months = useMemo(() => ['전체', ...new Set(days.map((d) => d.day.slice(0, 7)))], [days])

  const shown = useMemo(() => {
    let xs = month === '전체' ? [...days] : days.filter((d) => d.day.startsWith(month))
    const s = q.trim().toLowerCase()
    if (s) {
      xs = xs.filter(
        (d) =>
          d.headline.toLowerCase().includes(s) ||
          d.themes.some((t) => t.toLowerCase().includes(s)) ||
          d.day.includes(s),
      )
    }
    return xs as Row[]
  }, [days, month, q])

  /*  ★★★ 눈금은 **보이는 줄 전부**에서 한 번 잰다 — 2Y 와 10Y 를 **같이** 넣는다.
      따로 재면 두 열이 서로 다른 눈금이 되어 「2Y 가 더 움직였다」를 그림이 못 말한다. */
  const domain = useMemo(
    () => sharedDomain(shown.flatMap((d) => [d.bp2, d.bp10])),
    [shown],
  )

  const columns: TableColumn<Row>[] = [
    {
      key: 'day',
      header: '날짜',
      /*  ★ 176 이다 — 136 에서는 「옛 글」 배지가 **말줄임으로 잘렸고**(실측 2026-11-23)
          이 리포는 말줄임을 금지한다. 날짜(10글자) + 배지가 한 줄에 서는 폭이다. */
      width: pixel(176),
      renderCell: (d) => (
        <HStack gap={1} vAlign="center">
          <Text hasTabularNumbers color="secondary">
            {d.day}
          </Text>
          {/*  옛 글은 **쪼개지지 않은 날**이다 — 그 사실을 적는다. */}
          {d.legacy ? <Badge label="옛 글" /> : null}
        </HStack>
      ),
    },
    {
      key: 'bp2',
      header: 'UST 2Y bp',
      width: pixel(148),
      align: 'end',
      renderCell: (d) => <BpCell value={d.bp2} domain={domain} label={`${d.day} 미 2년 전일 대비`} />,
    },
    {
      key: 'bp10',
      header: 'UST 10Y bp',
      width: pixel(148),
      align: 'end',
      renderCell: (d) => (
        <BpCell value={d.bp10} domain={domain} label={`${d.day} 미 10년 전일 대비`} />
      ),
    },
    {
      key: 'slope',
      header: '2s10s bp',
      width: pixel(96),
      align: 'end',
      /*  기울기는 **좋/나쁨이 없다** — 스팁이 좋은지는 포지션이 정한다(캐논). 색 없이 수만. */
      renderCell: (d) => (
        <Text hasTabularNumbers color={d.slope == null ? 'secondary' : undefined}>
          {bpText(d.slope)}
        </Text>
      ),
    },
    {
      key: 'tag',
      header: '커브',
      width: pixel(88),
      renderCell: (d) => (
        <Text color={d.tag == null ? 'secondary' : undefined}>{d.tag ?? MISSING}</Text>
      ),
    },
    {
      key: 'headline',
      header: '제목',
      width: proportional(1, {minWidth: 320}),
      renderCell: (d) =>
        /*  ★ 안 나간 날은 **링크가 아니다** — 눌리게 생겼는데 열 글이 없으면 고장이다. */
        d.absent ? (
          <Text color="secondary">미발행</Text>
        ) : (
          <Link href={`/today/home?d=${d.day}`} color="primary">
            {d.headline}
          </Link>
        ),
    },
    {
      key: 'themes',
      header: '주제',
      width: pixel(200),
      /*  ★ 칩이 아니라 **한 줄 글자**다. 까닭 둘: ① `Badge` 는 이 앱에서 **셈한 수**의 꼴이다
          (`.claude/CLAUDE.md` 「Badge = counts only」) ② 칩 넷이 200px 에서 **두 줄로 접혀**
          줄 키가 53px 이 되고, 그러면 1440x810 에 **아홉 줄**밖에 못 선다(실측 2026-11-23).
          한 줄 글자로 두면 같은 자리에 **열여섯 줄**이 선다. 가르개 ` · ` 는 이 리포의
          구분자다(`lib/format.ts` 머리말 — 새 글의 `-` 규칙과 다른 물건이다). */
      renderCell: (d) => (
        <Text type="supporting" color="secondary">
          {d.themes.length > 0 ? d.themes.join(' · ') : MISSING}
        </Text>
      ),
    },
  ]

  return (
    <VStack gap={2} height="100%">
      <HStack gap={2} vAlign="center">
        <StackItem size="fill">
          <TextInput
            label="찾기"
            isLabelHidden
            placeholder="제목 · 주제 · 날짜"
            value={q}
            onChange={setQ}
            size="sm"
          />
        </StackItem>
        <ToggleButtonGroup
          label="달로 거르기"
          value={month}
          onChange={(v) => setMonth(v ?? '전체')}
        >
          {/*  ⚠ 템플릿의 `overflowRenderer` 를 **지우면 안 된다** — 폭이 모자랄 때 넘친 달이
               그냥 **안 보인다**(실측 2026-11-18: 달 단추를 못 눌렀다). */}
          <OverflowList
            gap={1}
            behavior="observeParent"
            overflowRenderer={(overflowItems) => (
              <DropdownMenu
                button={{label: `+${overflowItems.length}`, variant: 'ghost', size: 'sm'}}
                items={overflowItems.map(({index}) => ({
                  label: months[index] ?? '',
                  onClick: () => setMonth(months[index] ?? '전체'),
                }))}
              />
            )}
          >
            {months.map((m) => (
              <ToggleButton key={m} label={m} value={m} size="sm" />
            ))}
          </OverflowList>
        </ToggleButtonGroup>
      </HStack>

      <StackItem size="fill">
        <Panel
          id="today.archive"
          title="브리프 아카이브"
          source={`${shown.length}일${domain > 0 ? ` · 막대 눈금 ±${domain.toFixed(1)}bp` : ''}`}
          info="줄 하나가 하루다. 두 막대는 «보이는 줄 전부»의 같은 눈금을 쓴다. 거르개를 걸면 눈금을 다시 구한다. 수는 그날 나간 글에서 꺼낸 것이고, 못 읽은 날은 0 이 아니라 «-» 다."
          status={shown.length > 0 ? 'live' : 'empty'}
          fill
        >
          {shown.length === 0 ? (
            <Text type="supporting" color="secondary">
              조건에 맞는 브리프 없음
            </Text>
          ) : (
            <Table
              data={shown}
              columns={columns}
              idKey="day"
              density="compact"
              dividers="rows"
            />
          )}
        </Panel>
      </StackItem>
    </VStack>
  )
}

export function LibraryHead({n}: {n: number}) {
  return (
    <HStack gap={2} vAlign="center">
      <Text type="label" color="secondary">
        지난 장전 뷰
      </Text>
      <Text hasTabularNumbers>{`${n}일`}</Text>
    </HStack>
  )
}
