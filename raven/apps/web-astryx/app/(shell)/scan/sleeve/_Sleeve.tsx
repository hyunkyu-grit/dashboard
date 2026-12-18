import {HStack, VStack} from '@astryxdesign/core/Layout'
import {Text} from '@astryxdesign/core/Text'
import {Panel} from '@/src/ui/shell/Panel'
import {Absent} from '@/src/ui/shell/Absent'
import {signed} from '@/lib/format'
import {
  readMomentumSleeve,
  sleeveAgeDays,
} from '@/app/(shell)/scan/_data'
import {OrderRuler} from './_Ruler'

/* **IRS 슬리브** — 오늘 칠 것(어제와의 차이) · 거시 테마 · 메타 한 줄.
 *
 * ★★★ **왼쪽 선물 추세와 다른 신호 체계다.** 여기는 **IRS par 금리**의 macross 합성
 *   (룩백 20 / 40 / 60 / 120 / 250)이고 저쪽은 **국채선물 종가 대 SMA 20/60/200** 이다.
 *   묶음 제목이 둘을 갈라 적는다 — 한 화면에 있다고 같은 신호가 아니다.
 *
 * ── 옛 판에서 바뀐 것 ───────────────────────────────────────────────────────
 * · 8열 주문표 → **자(ruler) 둘**. 「목표가 아니라 어제와의 차이」가 그림의 모양이 된다.
 * · macross 격자 표(10열)를 **지웠다** — 그 내용은 합성·동의 한 줄로 남고, 룩백별 신호를
 *   줄줄이 적는 것은 「다 보여 주기」이지 답이 아니다. 제목에서도 `macross` 를 뺐다.
 * · 표본내 성과 표 → **ⓘ 안**. 동결 전 구간의 수라 매일 보는 칸이 아니다.
 * · 거시 테마 이름을 한국어로(cycle 경기 · policy 정책 · trade 교역 · risk 위험).
 *
 * ── 2026-12-01 · S5 에서 바뀐 것 ──────────────────────────────────────────
 * ⛔⛔ **표본내 성과를 ⓘ 에서 걷었다** [OWNER, 하드 룰: 「NEVER display scored sleeve
 *   P&L anywhere — not a number, not a chart, not a tooltip」]. 앞 판은 `perf.rows[]` 의
 *   **연손익**과 **샤프**를 패널 ⓘ 글에 이어 붙이고 있었고(`perf.available === true` 라
 *   **오늘도 떠 있었다**: 「표본내 2017-01-09 ~ 2026-09-08 · 추세 연손익 +0.16 · 샤프
 *   +0.847 · …」), 「ⓘ 안이면 매일 보는 칸이 아니다」가 그 판단의 근거였다. 하드 룰은
 *   **말풍선도 센다** ⇒ `perf` 를 **읽지도 않는다**. 지우는 것이 고치는 것이다.
 * · 합성·동의·유지 한 줄과 거시 테마 줄 → **`_Signals.tsx` 의 판 둘**로 갔다. 이 판은
 *   이제 **주문 하나**만 말한다(액면·DV01·자). 제목이 그것을 적는다.
 */


export function SleeveBlock() {
  const d = readMomentumSleeve()
  if (!d) {
    return (
      <Panel title="IRS 트레이딩 신호 주문" status="empty" fill>
        {/*  덤프 파일 경로와 뜨는 법을 뺐다 [OWNER 2026-12-01 15:30]. */}
        <Absent kind="no-data" what="오늘 주문 · 액면과 자" />
      </Panel>
    )
  }

  const {registry, legs, unit} = d
  const age = sleeveAgeDays(d)
  const trading = legs.filter((l) => l.trade).length

  const meta = [
    `${registry.book ?? '트레이딩 신호'} · ${registry.instrument ?? ''}`,
    /*  ★★★ **「동결 2026-09-15」 라고 적으면 안 된다** [2026-11-30].
        그 등록은 `docs/REREG_sleeve_2026-11-30.md` 가 **그날부로 무효**로 했다(W4 를
        걷은 것은 규칙 변경이고, 수정안 제 조항이 그러면 등록이 무효라고 적어 뒀다).
        그런데 백엔드는 아직 옛 상수를 `freeze` 로 같이 내므로, 그대로 적으면 화면이
        **「계속 이어지는 등록」**으로 말한다 — 재등록이 금지한 바로 그것이다.
        ⇒ 덤프가 **창 시작**(`windowStart`)을 주면 그것을 적고, 아직 안 주는 덤프(= 재등록
          전에 뜬 것)에서는 **무효라고 같이 적는다.** 날짜를 화면에 박지 않는다. */
    d.windowStart == null
      ? `등록 ${d.freeze} · 무효(재등록 뒤 첫 덤프 전)`
      : `등록 재등록 ${d.windowStart} · 채점 창 시작`,
    `기준일 ${d.asof}${age == null ? '' : ` · ${signed(age)}일 전(달력)`}`,
    `목표 명목 ${signed(d.faceTotal, 2)}${unit}`,
    `증거금 ${signed(d.marginNeed, 2)} / 한도 ${signed(d.mrMargin, 2)}`,
    `최소 티켓 ${signed(d.minTicket, 2)}`,
    `주문 ${signed(trading)} / ${signed(legs.length)}`,
  ]

  return (
    <Panel
      title="IRS 트레이딩 신호 주문"
      /*  ★ 룩백 목록은 **신호 판의 출처 줄**로 갔다 [2026-12-01] — 같은 글자를 두 판이
          적으면 한쪽이 낡는다. 이 판의 출처는 **액면의 단위와 기준일**이다. */
      source={`${d.source.table} · 액면 단위 ${unit} · 종가 기준 · 기준일 ${d.asof}`}
      info={`사전등록 IRS 북의 오늘 주문 · 어제 자리와 목표의 차이. 단위는 ${unit}. 신호는 왼쪽 '신호 · 추세 · 거시 50/50' 판이 적는다.`}
    >
      <VStack gap={2}>
        {legs.map((l) => (
          <VStack key={l.tenor} gap={1}>
            <HStack gap={3} wrap="wrap" vAlign="center">
              <Text>{l.tenor}</Text>
              <Text type="supporting" color="secondary" hasTabularNumbers>
                {`DV01 ${signed(l.dv01, 0)}원/bp`}
              </Text>
              <Text hasTabularNumbers>{`주문 ${signed(l.order, 2)}${unit}`}</Text>
              <Text type="supporting" color={l.trade ? undefined : 'secondary'}>
                {l.trade ? '친다' : '안 친다'}
              </Text>
            </HStack>
            <OrderRuler prev={l.prevSigned} target={l.signedFace} band={l.band} unit={unit} />
          </VStack>
        ))}

        <HStack gap={3} wrap="wrap" vAlign="center">
          {meta.map((m) => (
            <Text key={m} type="supporting" color="secondary">
              {m}
            </Text>
          ))}
        </HStack>
      </VStack>
    </Panel>
  )
}
