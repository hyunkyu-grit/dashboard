import {HStack, VStack} from '@astryxdesign/core/Layout'
import {Heading, Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {DEV_SOURCE, stripDevSource} from './devSource'

/* 「없다」를 **그대로 말하는** 칸 — 옛 `components/EmptyState` 를 받는다.
 *
 * ★★★ **글자를 옛것과 같게 둔다.** 제목(「자료 없음」·「원천 끊김」…) · 「올 자료:」 머리 ·
 *   `what`·`detail`·`source` 의 순서까지 같다. 값 관문은 표 밖 글자(잎)도 세므로, 같은
 *   뜻을 다른 말로 적으면 **「사라진 글자」로 걸린다**(실측 2026-11-18 `fx/gold` 에서 다섯).
 *
 * ★ 빈 칸에 그럴듯한 수를 채우지 않는다 — 어디서 올 자료인지만 적고 수는 비운다.
 *   「0」과 「아직 못 잰다」를 섞지 않는 이 리포의 규율이 여기서 글자가 된다.
 */
export type AbsentKind =
  | 'no-data'
  | 'source-down'
  | 'stale'
  | 'not-computed'
  | 'not-built'
  | 'soon'

const TITLE: Record<AbsentKind, string> = {
  'no-data': '자료 없음',
  'source-down': '원천 끊김',
  stale: '묵음',
  /*  ★★★ **「아직 안 셈함」에서 바꿨다** [OWNER 2026-12-02 1.6] 「"아직 안 섞함"
      becomes "데이터 없음" plus the data date in the standard component」.
      ⚠ 뜻이 좁아진 것을 **적어 둔다**: 「못 셈했다」와 「자료가 없다」는 이 리포가
        평소 가르는 둘이다(「0 과 아직 못 잰다를 섞지 않는다」). 오너가 **보는 쪽의
        말**로 합치라 했고, 가르는 일은 이제 `detail`(왜 없나)과 `asof`(언제 자료)가
        진다 — 낱말이 아니라 **줄 둘**이 가른다.
      ⚠ `'no-data'` 는 여전히 **「자료 없음」**이다. 둘이 한 글자가 되지 않게 둔다. */
  'not-computed': '데이터 없음',
  'not-built': '아직 안 만듦',
  soon: '곧',
}

export function Absent({
  kind,
  what,
  source,
  detail,
  asof,
}: {
  kind: AbsentKind
  /** 무엇이 없나. */
  what?: string
  /** 어디서 올 자료인가. 「모른다」와 「없다」를 가르는 줄이라 되도록 적는다. */
  source?: string
  /** 왜 없나 — 까닭을 아는 경우에만. 지어내지 않는다. */
  detail?: string
  /**
   * **자료의 기준일** — [OWNER 2026-12-02 1.6] 「plus the data date」.
   *
   * ★ 왜 필요한가: 「데이터 없음」만 적으면 **언제 자료의 없음인지**를 모른다. 어제 덤프가
   *   비어 있는 것과 오늘 아직 안 온 것은 **다른 일**이고, 이 칸이 그 둘을 가르는 유일한
   *   자리다. 모르면 **안 적는다**(지어내지 않는다).
   */
  asof?: string
}) {
  return (
    <VStack gap={1}>
      <Heading level={4}>{TITLE[kind]}</Heading>
      {what ? <Text color="secondary">{what}</Text> : null}
      {detail ? <Text color="secondary">{detail}</Text> : null}
      {asof ? (
        //   ★ 「기준일」과 날짜를 **두 조각**으로 — 「올 자료:」 줄과 같은 까닭이다
        //     (값 관문이 **직접 글자 잎**을 센다 · 아래 ⚠).
        <HStack gap={1} vAlign="center">
          <Text type="supporting" color="secondary">
            기준일:
          </Text>
          <Text type="supporting" color="secondary">
            {asof}
          </Text>
        </HStack>
      ) : null}
      {source ? (
        /*  ⚠ 「올 자료:」와 원천을 **두 조각으로** 둔다 — 옛 화면이 그렇고(`<p>올 자료:
            <span>…</span></p>`), 값 관문은 **직접 글자 잎**을 센다. 한 글자로 붙이면
            둘 다 「사라진 글자」로 걸린다(실측 2026-11-18).

            ★★★ **원천 식별자는 ⓘ 뒤로 간다** [감사 M12 · §8.1 ⒌ 「개발용 글자가 없나 —
              진단문·**파일 이름**」]. 2026-12-09 에 `fx/commodity` 가 하루 동안 통째로
              빈 화면이었는데, 거기 선 글자가 **`public/data/fx_bbg.json
              (scripts/dump_fx_bbg.py)`** 였다 — 트레이더에게 스크립트 경로를 보인 것이다.
            ⚠ `Panel.tsx` 가 **이미 이 일을 한다**(`devSource` 로 걷고 ⓘ 로 옮긴다).
              여기서 두 번째 길을 내지 않고 **같은 자를 부른다**.
            ⚠ 걷고 **남는 것이 없으면** 줄을 아예 안 세운다 — 빈 「올 자료:」 는 글자만
              차지하고 아무것도 안 말한다. 사실은 ⓘ 가 진다. */
        (() => {
          const shown = stripDevSource(source)
          const tip = DEV_SOURCE.test(source) ? `출처: ${source}` : null
          const line = shown ? (
            <HStack gap={1} vAlign="center">
              <Text type="supporting" color="secondary">
                올 자료:
              </Text>
              <Text type="supporting" color="secondary">
                {shown}
              </Text>
            </HStack>
          ) : null
          if (tip == null) return line
          return (
            <HStack gap={1} vAlign="center">
              {line}
              <Tooltip content={tip}>
                <Text type="supporting" color="secondary" aria-label={tip}>
                  i
                </Text>
              </Tooltip>
            </HStack>
          )
        })()
      ) : null}
    </VStack>
  )
}
