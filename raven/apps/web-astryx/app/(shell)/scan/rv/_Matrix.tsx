'use client'

import {Link} from '@astryxdesign/core/Link'
import {Table, pixel, proportional} from '@astryxdesign/core/Table'
import {StackItem, VStack} from '@astryxdesign/core/Layout'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {MISSING, level} from '@/lib/format'
import {stepTint} from '@/components/curve/heat'
import {toneOf} from '@/src/ui/finance/semantics'
import {TintCell, TintCellBody} from '@/src/ui/data/TintCell'
import {DENSE} from '../_density'
import {rankStepInColumn, zStep} from '../_scale'
import type {MatrixRow} from './_rv'

/* 행렬 둘 — **Rich / Cheap** 과 **3M 캐리+롤**. 같은 7×8 격자이고 칠하는 규칙만 다르다.
 *
 * ── ① Rich / Cheap [OWNER D5] ───────────────────────────────────────────────
 * 칸 하나에 **52주 z 가 위, 스프레드 bp 가 작게 아래**. 칠은 `|z|` 의 못 박은 단
 * (0.5 · 1 · 1.5 · 2 — `../_scale.ts`)이고 **색은 `toneOf(z52, 'up')`** 이다:
 * z 가 크다 = 제 평균보다 넓다 = **Cheap** = 채권을 사는 쪽에 좋다 = 초록. 반대가 Rich.
 *
 * ★★★ **이것은 캐논을 덮은 결정이다.** 종전 세 자리가 「z 는 싸냐 비싸냐이고 좋/나쁨이
 *   아니므로 색을 안 입힌다」라 적고 있었다(옛 `_Ends.tsx`·`_Heat.tsx`·RV 패널의 ⓘ).
 *   [OWNER 2026-11-23] 「Cheap is green and Rich is red (cheap is favourable for a long
 *   bond position)」이 그것을 덮었다. `docs/RULE_CHANGES.md` 에 날짜와 까닭을 적었다.
 * ★ **새 색 함수를 만들지 않았다** — `toneOf` 와 `stepTint` 를 그대로 쓴다.
 *
 * ── ② 3M 캐리+롤 [OWNER D2] ─────────────────────────────────────────────────
 * 값은 **아웃라이트 채권의 3개월 캐리+롤, 가격 bp**(`candidates[].carryBp + rollBp` ·
 * 듀레이션으로 **안 나눈** 쪽). 테너가 길수록 커서 거의 단조라 **열 안 순위**로 칠한다 —
 * 물음이 「이 테너에서 어느 섹터가 제일 버나」이기 때문이다.
 * ★ 보유 기간 안에 만기가 오는 칸(`maturityHold`)은 **「제외」**다. 듀레이션이 0 이라
 *   버퍼가 정의되지 않고 어떤 순위에도 안 들어간다(빗금 대신 글자 — 빗금 부품이 없다).
 */

export function RvMatrix({
  rows,
  tenors,
  kind,
  selected,
  onSelect,
}: {
  rows: readonly MatrixRow[]
  tenors: readonly string[]
  kind: 'z' | 'carry'
  /** `섹터-테너` — 고른 칸. 오른쪽 이력이 이것을 따라간다. */
  selected: string
  /*  ★ 주소가 아니라 콜백이다 — `?c=` 로 고르던 앞 판은 칸 하나에 `/api/rv/analysis` 를
      두 번 다시 긷고 중앙 3,775ms 였다(실측 2026-11-24 · `_Screen.tsx` 머리). */
  onSelect: (id: string) => void
}) {
  /*  캐리 행렬은 **열 안**에서 순위를 매긴다 ⇒ 열마다 값 묶음을 미리 모은다. */
  const columns = tenors.map((_, ti) => rows.map((r) => r.cells[ti]?.carry ?? null))

  const cols: TableColumn<MatrixRow & Record<string, unknown>>[] = [
    {
      key: 'sector',
      header: '섹터',
      width: proportional(1, {minWidth: 108}),
      /*  ★★★ **캐리 표는 섹터를 한 줄로 적는다** [실측 2026-11-25]. 값 칸이 한 줄
          (캐리 수 하나)인데 섹터가 두 줄이라 **줄 키를 섹터가 정하고 있었다** — 49px.
          한 줄로 펴면 30px 이 되고 표가 372 → 240px 으로 준다. 그 132px 이 위 행렬의
          일곱째 줄을 세우는 자리다(`_Screen.tsx` 의 키 나눔).
          ⚠ 위 행렬은 **두 줄 그대로** — 거긴 값 칸도 두 줄(z·bp)이라 펴도 안 줄고,
            바로 위아래에 같은 이름이 두 번 서므로 **아래쪽만** 짧게 적는 쪽이 맞다. */
      renderCell: (r) =>
        kind === 'carry' ? (
          <Text>
            {r.label}
            <Text type="supporting" color="secondary">{` vs ${r.baseLabel}`}</Text>
          </Text>
        ) : (
          <VStack gap={0}>
            <Text>{r.label}</Text>
            <Text type="supporting" color="secondary">
              {`vs ${r.baseLabel}`}
            </Text>
          </VStack>
        ),
    },
    ...tenors.map((t, ti) => ({
      key: `t${ti}`,
      header: t,
      width: pixel(kind === 'z' ? 72 : 64),
      align: 'end' as const,
      renderCell: (r: MatrixRow) => {
        const c = r.cells[ti]
        if (!c) return <Text>{MISSING}</Text>

        if (kind === 'carry') {
          if (c.maturityHold) {
            return (
              <Text type="supporting" color="secondary">
                제외
              </Text>
            )
          }
          /*  ★ 칸의 생김새는 **공유 부품**이 진다 [R-3] — 여섯 행렬이 한 칸을 쓴다
              (`src/ui/data/TintCell.tsx` 머리말). 틴트 함수와 색 토큰은 그대로다.
              말풍선이 **꼭 있다** [OWNER 2026-11-30] — 캐리 칸은 전에 없었다. */
          return (
            <TintCell
              text={c.carry == null ? MISSING : level(c.carry, 1)}
              missing={c.carry == null}
              align="end"
              tint={stepTint(rankStepInColumn(c.carry, columns[ti] ?? []), '--color-accent')}
              tip={
                `${r.label} vs ${r.baseLabel} ${c.tenor} · 3M 캐리+롤 `
                + `${c.carry == null ? MISSING : level(c.carry, 1)}bp`
                + ' · 농도는 이 테너 안에서의 순위다(열 안 비교)'
              }
            />
          )
        }

        /*  ⚠ 토큰은 **Astryx 의 의미색**이다. 옛 층의 `--sr-good`/`--sr-bad` 는
            `apps/web/theme/direction.css` 것이라 이 앱에 **없고**, 없는 변수를 넘기면
            `color-mix` 가 통째로 무효가 되어 **칸이 안 칠해진다**(실측 2026-11-23:
            캐리 행렬만 칠해지고 z 행렬이 하얬다). `src/ui/finance/semantics.ts` 의
            그 줄과 같은 판단이다. */
        const tone = toneOf(c.z, 'up')
        const token =
          tone === 'good' ? '--color-success' : tone === 'bad' ? '--color-error' : null
        const s = zStep(c.z)
        /*  `zStep` 의 0 은 **안 칠함**이고 단이 아니다 — `stepTint` 의 네 단에 넣을 때
            하나를 뺀다(`../_scale.ts` 머리). */
        const bg = token == null || s == null || s === 0 ? undefined : stepTint(s - 1, token)
        const on = `${r.id}-${c.tenor}` === selected
        /*  ★★★ **칸이 어느 쪽인지 낱말로 말한다 — 칸 «안에서»** [OWNER 2026-11-26 B5
            「Cheap/Rich as cell text: line 1 the 52-week z, line 2 the word」].
            ⚠ 앞 판은 「칸 안에는 못 적는다 — 셋째 줄이 되면 줄이 50 → 71px」이라 적고
              말풍선으로 보냈다. **셋째 줄을 만들지 않는 길이 있었다**: 둘째 줄의
              스프레드 bp 를 낱말로 **바꾸고** 그 수를 말풍선·`aria-label` 로 옮기면
              줄은 그대로 둘이다. 잃는 사실이 0 인데(말풍선이 둘 다 든다) 보이는 쪽은
              「이 칸이 싼가 비싼가」가 되고, 그게 이 행렬이 답하는 물음이다.
            ⚠ 낱말·색·말풍선이 **한 자**(`toneOf(z,'up')`)에서 난다 — 두 벌로 적으면 어느
              날 색과 낱말이 갈린다. 중립은 **`-`** 다(「중립」을 적으면 두 글자가 72px
              칸에서 수보다 넓고, 없는 판단을 낱말로 세우는 꼴이 된다).
            ★ 폭: 칸 72px − 여백 23 = 잉크 49px 이고 「Cheap」이 11px 자로 **30px**,
              「Rich」가 24px 다(실측 2026-11-26) ⇒ 열을 넓히거나 여백을 줄일 일이 없었다. */
        const word = tone === 'good' ? 'Cheap' : tone === 'bad' ? 'Rich' : '중립'
        const cellWord = tone === 'good' ? 'Cheap' : tone === 'bad' ? 'Rich' : MISSING
        const tip =
          `${word} · ${r.label} vs ${r.baseLabel} ${c.tenor}` +
          ` · 52주 z ${c.z == null ? MISSING : level(c.z, 2)}` +
          ` · 스프레드 ${c.bp == null ? MISSING : level(c.bp, 1)}bp` +
          ' · 누르면 오른쪽 아래에 이 칸의 이력이 표시된다'
        /*  ★ 공유 칸 [R-3]. **두 줄은 그대로다** [OWNER 2026-11-30 「keep scan/rv
            two-line cells」] — 첫 줄 52주 z · 둘째 줄 `Cheap`/`Rich`. 그 두 줄을
            `TintCellBody` 가 들고, 누르는 짓은 이 화면이 그대로 들고 있다
            (여섯 행렬의 상호작용은 정당하게 다르다 — 부품 머리말의 그 까닭). */
        return (
          <TintCell align="end" tint={bg} missing={c.z == null}>
            {/*  누르면 오른쪽 이력이 이 칸으로 간다. `href` 없는 `Link` 는 **링크 모양의
                 버튼**으로 서고 탭 자리를 지킨다(`core/src/Link/Link.tsx:208-211`). */}
            <Tooltip content={tip}>
              <Link onClick={() => onSelect(`${r.id}-${c.tenor}`)} aria-label={tip}>
                <TintCellBody
                  text={c.z == null ? MISSING : level(c.z, 2)}
                  sub={c.z == null ? MISSING : cellWord}
                  missing={c.z == null}
                  strong={on}
                />
              </Link>
            </Tooltip>
          </TintCell>
        )
      },
    })),
  ]

  return (
    <StackItem xstyle={DENSE.noShrink}>
      <Table
        data={rows as (MatrixRow & Record<string, unknown>)[]}
        columns={cols}
        idKey="id"
        density="compact"
        dividers="rows"
        xstyle={DENSE.table}
      />
    </StackItem>
  )
}
