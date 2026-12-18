'use client'

import {Button} from '@astryxdesign/core/Button'
import {Icon} from '@astryxdesign/core/Icon'
import {
  Layout,
  LayoutContent,
  LayoutFooter,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout'
import {HStack, StackItem, VStack} from '@astryxdesign/core/Stack'
import {Step, Stepper} from '@astryxdesign/core/Stepper'
import {Heading, Text} from '@astryxdesign/core/Text'
import {useMediaQuery} from '@astryxdesign/core/hooks'

/* 여러 걸음짜리 화면의 **틀 한 벌** — `form-wizard-vertical` 템플릿 그대로.
 *
 * [OWNER 2026-11-17] 「좌측에 저렇게 **넘버링해서 내려오는 스타일** 사용하기로 했잖아」
 *
 * ── 템플릿에서 **그대로 가져온 것** ─────────────────────────────────────────
 * · `Layout` 의 네 칸(머리 · 왼쪽 레일 · 본문 · 바닥)과 `padding={4}`.
 * · 레일이 `start` 에 살아 **본문과 따로 구른다** — 다섯 걸음 깊이에서도 남은 길이 보인다.
 * · 단추가 `footer` 에 있어 **긴 걸음의 바닥까지 안 내려가도 닿는다**.
 * · 좁아지면 레일을 **줄이지 않고 눕힌다** — 세로 스테퍼를 120px 로 짜부라뜨리면
 *   그걸 고른 까닭인 설명이 먼저 잘린다(템플릿의 그 문장).
 * · 걸음 수는 **다섯이 천장**. 그 위는 레일을 늘릴 것이 아니라 묶음을 가른다.
 *
 * ── 우리 사정으로 **다르게 한 것** ──────────────────────────────────────────
 * · 템플릿은 화면 전체를 쓰지만 우리는 **셸 안**이다(상단 탭 + 하위 탭). 그래서
 *   머리에 이름을 또 적지 않고 **그 걸음이 답하는 것**만 적는다.
 * · 바닥의 오른쪽 단추는 「계속」이 아니라 **부르는 쪽이 준다** — 이 레인의 작업대는
 *   「다음」이 아니라 「돌린다」가 본 동작이다.
 * · 설명(`description`)은 레일이 세로일 때만 싣는다 — 가로로 누우면 자리가 없다.
 */
export type WizardStep = {
  /** 레일에 서는 이름 — **한 줄**이다(넘치면 자가 자른다). */
  label: string
  /** 레일이 세로일 때만 선다. 이름만으로 안 되는 걸음에 한 문장. */
  description?: string
  /** 이 걸음이 답하는 물음 — 본문 머리에 선다. */
  asks?: string
  /** 빨갛게 세울 까닭. 있으면 번호 대신 경고 글리프가 선다(색만으로 말하지 않는다). */
  error?: string | null
  /** 다 된 걸음인가 — 레일의 진행도. 안 주면 `activeStep` 앞이 다 된 것으로 읽힌다. */
}

export function Wizard({
  steps,
  step,
  onStep,
  label,
  meta,
  actions,
  children,
}: {
  steps: readonly WizardStep[]
  step: number
  onStep: (index: number) => void
  /** 레일을 읽어 줄 이름 — 「무엇의 진행인가」. */
  label: string
  /** 머리줄 — 기준일·엔진·단위 따위. 글자 조각들로 준다. */
  meta?: React.ReactNode
  /** 바닥 오른쪽 — 이 화면의 **본 동작**(「돌린다」). 왼쪽 「뒤로」는 자가 그린다. */
  actions?: React.ReactNode
  children: React.ReactNode
}) {
  /*  레일은 ~300px + 읽을 만한 본문이 있어야 값을 한다. 그 아래에서는 설명하는 값보다
      자리값이 더 비싸다 ⇒ 머리가 진행도를 넘겨받는다(템플릿의 그 판단). */
  //  분기점은 간격·치수가 아니라 **칸을 더한 폭**이다(레일 300 + 본문 640 + 셸 여백).
  //  astryx-ok: 미디어 질의의 분기점 — 템플릿도 같은 자리에 같은 수를 적는다
  const hasRail = useMediaQuery('(min-width: 1000px)')

  const nodes = (withDescription: boolean) =>
    steps.map((s, i) => (
      <Step
        key={s.label}
        step={i}
        label={s.label}
        description={withDescription ? s.description : undefined}
        status={s.error ? 'error' : undefined}
        /*  끝까지 **번호**다 — 다 된 걸음이 체크로 바뀌면 사람들이 레일을 부르던 번호를
            잃는다. 빨간 걸음만 예외다: `status` 는 칠만 하므로 번호를 두면 **색이
            유일한 표시**가 된다(템플릿의 그 까닭). */
        indicator={s.error ? <Icon icon="warning" size="sm" /> : 'number'}
      />
    ))

  const cur = steps[step]

  return (
    <Layout
      height="fill"
      /*  네 칸이 다 이 한 수에서 제 여백을 뽑는다 — 4 다(5 가 아니다): `padding` 은 바깥
          모서리만 몰고, 칸 사이 솔기는 `--layout-padding-inner-y`(기본 spacing-4)가 민다.
          맞춰 둬야 머리·바닥 띠가 위아래로 고르게 선다. */
      padding={4}
      header={
        <LayoutHeader hasDivider>
          <VStack gap={3}>
            {meta ? (
              <HStack gap={3} wrap="wrap" vAlign="center">
                {meta}
              </HStack>
            ) : null}
            {!hasRail && (
              <Stepper
                activeStep={step}
                orientation="horizontal"
                onStepClick={onStep}
                label={label}
              >
                {nodes(false)}
              </Stepper>
            )}
          </VStack>
        </LayoutHeader>
      }
      start={
        hasRail ? (
          <LayoutPanel width={RAIL_W}>
            <Stepper
              activeStep={step}
              orientation="vertical"
              onStepClick={onStep}
              label={label}
            >
              {nodes(true)}
            </Stepper>
          </LayoutPanel>
        ) : undefined
      }
      content={
        <LayoutContent>
          <VStack gap={4} height="100%">
            <VStack gap={1}>
              <Heading level={1}>{cur?.label ?? ''}</Heading>
              {cur?.asks ? (
                <Text type="body" color="secondary">
                  {cur.asks}
                </Text>
              ) : null}
              {/* 빨간 걸음은 **까닭을 글자로** 적는다 — 레일의 칠만으로는 무엇이
                  틀렸는지 알 수 없다. */}
              {cur?.error ? (
                <Text type="supporting" color="secondary">
                  {cur.error}
                </Text>
              ) : null}
            </VStack>
            <StackItem size="fill">{children}</StackItem>
          </VStack>
        </LayoutContent>
      }
      footer={
        <LayoutFooter hasDivider>
          <HStack gap={3} vAlign="center">
            <Button
              label="뒤로"
              variant="secondary"
              isDisabled={step === 0}
              onClick={() => onStep(Math.max(0, step - 1))}
            />
            <StackItem size="fill" />
            {actions}
            <Button
              label="다음"
              variant="primary"
              isDisabled={step >= steps.length - 1}
              onClick={() => onStep(Math.min(steps.length - 1, step + 1))}
            />
          </HStack>
        </LayoutFooter>
      }
    />
  )
}

/** 레일 폭 — 템플릿의 300. 설명 한 문장이 안 잘리는 폭이다. */
const RAIL_W = 300
