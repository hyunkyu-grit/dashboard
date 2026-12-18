'use client'

import * as stylex from '@stylexjs/stylex'
import {Divider} from '@astryxdesign/core/Divider'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout'
import {Heading, Text} from '@astryxdesign/core/Text'
import {Panel} from '@/src/ui/shell/Panel'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import type {Brief, Sleeve} from './_brief'

/* RATES VIEW — **티켓**. 이 쪽에서 제일 무거운 칸이다 (2026-11-23).
 *
 * 앞판의 고장: 제일 중요한 칸이 제일 작았고, 쪽에서 제일 무거운 것은 **검은 으뜸 단추**
 * (「지난 장전 리포트 보기」)였다 — 눈이 콜이 아니라 단추로 갔다. ⇒
 *   · 콜(`pitch.trade`)이 **큰 글자**로 선다(`Heading level={1}`).

 *   · 콜 밑에 **근거 그림 한 장**: 밤사이 美 2년 대 어제 국고 3년(bp) 막대 둘.
 *
 * ★★★ 오른쪽 칸은 **본 콜 + 슬리브 띠 다섯 줄**이다 [OWNER 2026-11-23 후속].
 *   앞판의 근거 그림(美 2년 대 국고 3년 막대 둘)은 **뺐다** — 새 명세에 없고, 그것이
 *   말하던 것을 듀레이션 슬리브 줄이 상품·부름·근거 수로 같이 말한다.
 * ★ 칸 가르개(`Divider`)를 **안 쓴다** — 1440x810 에서 이 열이 안 구르려면 넷이 먹던
 *   36px 이 모자랐다(실측). 가름은 각 칸의 작은 머리글(`Rationale I` · `Invalidation`)이 한다.
 * ★ Rationale 은 글의 문장 **그대로**다. 문장에서 수를 뽑아 굵게 하지 않는다 [OWNER
 *   2026-11-23] — 정규식으로 뽑으면 그날 글이 판형을 바꾸는 날 엉뚱한 수가 굵어진다.
 *   「근거마다 핵심 수 한 칸」은 생성기(`ficc_morning.py::FIELDS`)의 일로 등재돼 있다.
 */
/** 슬리브 이름 칸의 폭 — 최장 「듀레이션」이 든다. */
const SLEEVE_LABEL_W = 52

const ROMAN = ['I', 'II', 'III', 'IV', 'V']

const ink = stylex.create({
  /*  무효화 줄은 **붉다** [OWNER 2026-11-23]. 토큰은 `semantics::TONE_TEXT.bad` 의 그것이고
      `today-spec` 가드가 둘을 대사한다(stylex 가 들여온 상수를 못 펴서 글자로 적는다). */
  risk: {color: 'var(--color-text-error)'},
})


/** 슬리브 한 줄 — 이름 · 상품+부름 · 근거 수. **까닭은 말풍선**이다. */
function SleeveRow({s}: {s: Sleeve}) {
  const line = (
    <HStack gap={1} vAlign="center" data-sleeve="">
      <VStack width={SLEEVE_LABEL_W}>
        <Text type="supporting" color="secondary" textWrap="nowrap">
          {s.title}
        </Text>
      </VStack>
      <StackItem size="fill">
        <Text type="supporting" color={s.none ? 'secondary' : undefined} textWrap="nowrap">
          {s.none ? '뷰 없음' : `${s.instrument} ${s.call}`}
        </Text>
      </StackItem>
      <Text type="supporting" hasTabularNumbers textWrap="nowrap">
        {s.keyText || ''}
      </Text>
    </HStack>
  )
  //   까닭이 없는 줄(뷰 없음)에는 말풍선을 안 단다 — 얹어도 나올 것이 없다.
  return s.why ? <Tooltip content={s.why}>{line}</Tooltip> : line
}

/**
 * 슬리브 띠 — **다섯 줄**. 본 콜(위)과 **같은 자료**에서 나오고, 본 콜은 이 다섯 중 하나다.
 *
 * ★ 까닭(`why`)은 **말풍선**으로 간다. 줄에 다 적으면 다섯 줄이 열다섯 줄이 되고
 *   오른쪽 칸(589px)이 구른다 — 이 레인은 구르는 칸이 둘뿐이다.
 * ★ 「뷰 없음」은 **줄을 세운 채** 적는다. 줄이 사라지면 「안 부른 것」과 「슬리브가 없는
 *   옛 글」이 같아 보인다.
 */
function SleeveStrip({sleeves}: {sleeves: Sleeve[] | null}) {
  if (sleeves === null) {
    //   2026-11-23 이전 아홉 장 — 그날 글에는 슬리브가 **없었다**. 꾸미지 않는다.
    return (
      <Text type="supporting" color="secondary">
        이전 형식 · 그날 글에는 트레이딩 신호가 없다
      </Text>
    )
  }
  /*  ★ **본 콜의 슬리브는 띠에서 뺀다** — 바로 위에 큰 글자로 서 있다. 같은 줄을 두 번
       적으면 다섯 줄 가운데 하나가 아무 말도 안 하는 셈이고, 그 20px 이 캡으로 간다.
   ★ **「뷰 없음」은 한 줄로 모은다** — 넷을 각각 세우면 「안 부른 칸」이 화면의 절반을
       먹는다. 이름만 남기면 **무엇을 안 불렀는지**는 그대로 읽힌다. */
  const rows = sleeves.filter((x) => !x.none && !x.isMain)
  const quiet = sleeves.filter((x) => x.none)
  return (
    <VStack gap={0.5}>
      {rows.map((x) => (
        <SleeveRow key={x.id} s={x} />
      ))}
      {quiet.length > 0 ? (
        <Text type="supporting" color="secondary">
          {`no view - ${quiet.map((x) => x.title).join(' - ')}`}
        </Text>
      ) : null}
    </VStack>
  )
}

export function RatesTicket({brief}: {brief: Brief}) {
  const r = brief.rates
  return (
    <Panel
      id="today.rates"
      title="RATES VIEW"
      source={brief.day}
      info="오늘 국고에 무엇을 거는가. 근거 그림은 밤사이 美 2년과 어제 국고 3년의 전일 대비를 «같은 눈금»에 얹은 것이다. 낙폭 차이가 이 콜의 근거다."
      status={r && r.call !== 'No call' ? 'live' : 'empty'}
      fill
    >
      {/*  ★ 간격이 **2**다 — 이 칸은 길이가 날마다 다른 **모델 글**을 담고, 1440x810 에서
           400x589 안에 들어가려면 그만큼이 한계다(실측 2026-11-23: 528/535). */}
      {/*  ★ 간격이 **1**이다 — 본 콜 + 슬리브 띠 다섯이 589px 안에 들어가려면
           가르개 일곱이 56 → 28px 로 줄어야 한다(실측 2026-11-23). */}
      <VStack gap={1}>
        {/*  콜 — **큰 글자 하나**. 배지가 아니다(배지는 날짜·결손 자리의 꼴이다). */}
        <Heading level={1} maxLines={2}>
          {r?.call ?? 'No call'}
        </Heading>
        {r?.thesis ? <Text>{r.thesis}</Text> : null}

        {/*  ★ **근거 그림을 뺐다** [OWNER 2026-11-23 후속]. 새 명세의 오른쪽 칸은
             「본 콜(View · Rationale I-III · Risk) + 슬리브 띠 다섯 줄」이고 그림이 없다 —
             그리고 그 그림이 말하던 것(美 2년 대 국고 3년)은 이제 **듀레이션 슬리브 줄**이
             상품·부름·근거 수로 같이 말한다. 589px 안에 둘을 다 두면 칸이 구른다
             (실측: 그림 76px + 띠 98px ⇒ 몸통 639 vs 535). */}
        {r && r.rationale.length > 0 ? (
            <VStack gap={1}>
              {r.rationale.map((x, i) => (
                /*  ★ 번호를 **같은 줄에** 둔다 — 「Rationale I」가 제 줄을 차지하면 셋이
                     48px 을 먹는다. 그 자리를 **글자 수**로 돌렸다(근거 캡 58 → 88). */
                /*  ★ 번호를 **글의 머리**에 붙인다 — 칸으로 가르면 글자 폭이 20px 줄어
                     88자가 세 줄에서 **네 줄**이 된다(실측: 근거 셋이 296px). 한 흐름에
                     두면 폭이 안 줄고 88자가 **세 줄**에 든다. */
                <Text key={x} data-rationale="">{`${ROMAN[i] ?? i + 1} ${x}`}</Text>
              ))}
            </VStack>
        ) : null}

        {r?.invalidation ? (
            <VStack gap={0.5}>
              <Text type="supporting" color="secondary">
                Risk · Invalidation
              </Text>
              {/*  ★ 색은 **감싼 칸**에 칠하고 글자는 물려받는다 — `Text` 에 `xstyle` 로
                   색을 직접 주면 부품의 제 색 클래스가 이긴다(`_cells.tsx` 의 ★★★ 실측). */}
              <HStack gap={0} xstyle={ink.risk}>
                <Text color="inherit" data-invalidation="">{r.invalidation}</Text>
              </HStack>
            </VStack>
        ) : null}

        {/*  슬리브 띠 — 본 콜 밑에 **다섯 줄**. 가르개 하나로 「본 콜 ↔ 나머지 칸」을 가른다. */}
        <Divider />
        <SleeveStrip sleeves={brief.sleeves} />

        {/*  ★ 「지난 장전 뷰」 링크를 **뺐다** [OWNER 2026-11-23] — 바로 위 탭 줄의
             「아카이브」가 같은 자리로 간다. 두 번째 길을 두느라 20px 을 쓰지 않는다.
             그 자리는 근거의 **글자 수**로 갔다(캡 58 → 88). */}
      </VStack>
    </Panel>
  )
}
