'use client'

import {Link} from '@astryxdesign/core/Link'
import {Table, pixel, proportional} from '@astryxdesign/core/Table'
import {StackItem} from '@astryxdesign/core/Layout'
import type {TableColumn} from '@astryxdesign/core/Table'
import {Text} from '@astryxdesign/core/Text'
import {Tooltip} from '@astryxdesign/core/Tooltip'
import {ChgCell} from '@/src/ui/data/ChgCell'
import {TintCell} from '@/src/ui/data/TintCell'
import {MISSING, level} from '@/lib/format'
import {DENSE} from '../_density'
import {stateText} from '../_state'
import {ZStrip} from './_Strip'
import {deltaText} from '../../home/now/_fmt'
import type {BoardRow} from './_rows'

/* MR 보드 표 — **「지금 밴드 밖에 선 것이 무엇인가」** 한 질문, 25줄, 구르지 않는다.
 *
 * ★ 색이 하나도 없다. 수준·전일·z 는 전부 「싸냐 비싸냐」이고 「우리에게 좋은가」가
 *   아니다 — 포지션을 모르는 화면이 방향에 색을 입히면 판단을 지어낸다.
 *   ⚠ RV 의 Cheap/Rich 는 **다른 결정**이다(D5) — 거기는 색이 있다.
 * ★ **줄의 이름을 누르면** 오른쪽 그림과 티켓이 그 계열로 간다. 주소가 상태다(`?s=`) —
 *   이력 25벌을 브라우저로 보내지 않고 **고른 하나만** 서버가 긷는다(실측: 25벌 병렬
 *   703~836ms · 한 벌 160ms). 붙여 넣을 수 있는 주소가 덤으로 따라온다.
 * ★ **가족 머리줄은 1920 에서만** [OWNER D3]. 1440 에서는 653px 안에 25줄 + 머리줄 다섯이
 *   안 들어간다(산수는 `../_density.ts` 머리) ⇒ 거기서는 가족 이름이 **그 가족 첫 줄의
 *   첫 칸**에 선다.
 */
type Row = BoardRow & Record<string, unknown>

/** 「금리 수준에 끌려다닌다」로 읽는 문턱 — 목업 `SCAN_MR` 의 「0.5 이상 빨강」. */
const LEVEL_BETA_HOT = 0.5

/*  이 판에서 **색을 쓰는 단 한 자리**. 까닭은 열 안에 적었다. 토큰은 앱의 의미색이고
    홈의 변화 칸(`home/now/_cellsUI.tsx`)이 쓰는 그것과 **같은 것**이다. */

export function MrBoardTable({
  rows,
  zLabel,
  k,
  selected,
  onSelect,
  showFamily,
}: {
  rows: readonly BoardRow[]
  /** `z (20일 · 2σ · 표본)` 또는 계열별 판의 머리. 창을 머리말이 진다(DEFS-LOCK D3). */
  zLabel: string
  k: number
  selected: string
  /*  ★ 부르는 쪽이 **클라이언트**(`_Screen.tsx`)라 콜백이 그대로 건너온다. 주소로
      고르던 앞 판은 줄 하나에 보드 전체를 다시 그렸다 — 그 실측은 그 파일 머리에. */
  onSelect: (id: string) => void
  /** 1440 에서 참 — 가족 머리줄 대신 **첫 줄 첫 칸**에 가족 이름을 얹는다. */
  showFamily: boolean
}) {
  const columns: TableColumn<Row>[] = [
    {
      key: 'label',
      header: '계열',
      /*  ★ 196 → 204 [OWNER 2026-11-24 — 접힘 금지]. 둘째 줄이 `defn` 이고 그 중 가장
           넓은 것이 `선물 내재금리 · KTB10 내재금리` **181px** 이다(실측, 14px). 칸
           패딩 12+8 을 더하면 **201px** 이라 196 에서 **다섯 픽셀이 모자라** 두 줄로
           접혔다 — 리포 전체에서 접힘 자가 잡은 마지막 빨강이었다. */
      width: pixel(showFamily ? 204 : 176),
      renderCell: (r) =>
        r.isGroup ? (
          <Text type="supporting" color="secondary">
            {r.groupLabel}
          </Text>
        ) : (
          /*  누르는 것은 **줄 전체**가 아니라 이름이다 — Astryx `Table` 에 줄 링크가 없다.
              `href` 없는 `Link` 는 **링크 모양의 버튼**으로 서고 탭 자리를 지킨다
              (`@astryxdesign/core/src/Link/Link.tsx:208-211`) ⇒ 키보드로도 닿는다. */
          <Link onClick={() => onSelect(r.id)}>
            <Text weight={r.id === selected ? 'bold' : undefined}>
              {showFamily && r.family ? `${r.family} · ${r.label}` : r.label}
            </Text>
          </Link>
        ),
    },
    {
      key: 'v',
      header: '수준',
      width: pixel(88),
      align: 'end',
      renderCell: (r) =>
        r.isGroup ? null : (
          <Text hasTabularNumbers>
            {r.v == null ? MISSING : `${level(r.v, 2)}${r.unit}`}
          </Text>
        ),
    },
    {
      key: 'd1',
      header: '전일 (bp)',
      width: pixel(80),
      align: 'end',
      /*  ★ **변화 칸은 공유 부품이 진다** [OWNER 「use the shared change-cell component,
          do not re-roll it」]. 앞 판은 `<Text>{deltaText(...)}</Text>` 로 **직접 짰다**.
          ★★★ **중립 덮어쓰기를 걷었다** [OWNER 2026-12-01 · 「no coloured text」 철회].
          잠깐 `good="none"` 을 줬는데 그 근거(「이 판은 색이 하나도 없다」)가 **없어졌다** —
          변화 값은 **좋/나쁨으로 색이 선다**. ⇒ 기본값 `'down'`(내리면 좋음)을 쓴다:
          스프레드가 **좁아지는 것이 리시브에 유리**하고, 그것이 이 리포의 금리·스프레드
          규약이다. ⚠ **부호로 칠하는 것이 아니다** — −3bp 가 초록인 까닭은 음수라서가
          아니라 **유리해서**다. 색은 공유 부품과 그 토큰이 한 자리에서 정한다.
          % 줄은 `ofRate` 기본값(참)이 막는다 — bp 의 % 는 퍼센트의 퍼센트다(DESIGN §5). */
      renderCell: (r) => (r.isGroup ? null : <ChgCell abs={r.d1} absText={deltaText(r.d1, 1)} />),
    },
    {
      key: 'strip',
      /*  머리를 **짧게** — `−3σ ~ +3σ (밴드 ±2σ)` 는 128px 에서 두 줄로 접혔다(실측).
          축과 밴드가 무엇인지는 패널 ⓘ 가 적는다(거기 자리가 있다). */
      header: 'z 자리',
      width: pixel(128),
      /*  ★ 수는 **옆 칸**에 선다 — 이 칸은 `aria-hidden` 그림이다(그 까닭은 `_Strip.tsx` 머리). */
      renderCell: (r) =>
        r.isGroup ? null : (
          <ZStrip today={r.z} yesterday={r.zy} min={r.zMin} max={r.zMax} k={k} />
        ),
    },
    {
      key: 'z',
      header: zLabel,
      //   머리가 `z (20일 · 2σ · 표본)` 이라 **머리가 폭을 정한다** — 좁히면 접힌다(실측).
      width: pixel(152),
      align: 'end',
      renderCell: (r) => (r.isGroup ? null : <Text hasTabularNumbers>{deltaText(r.z, 2)}</Text>),
    },
    {
      key: 'halfLife',
      header: '반감기 (일)',
      width: pixel(96),
      align: 'end',
      /*  ⚠ `null` 은 **「못 쟀다」가 아니라 「평균회귀가 아니다」**이다(AR(1) φ 가 (0,1) 밖).
          `-` 로 적으면 두 사실이 섞인다 — 그 창은 되돌아올 이유가 없다는 뜻이라 글자로 적는다. */
      renderCell: (r) =>
        r.isGroup ? null : r.halfLife == null ? (
          <Text type="supporting" color="secondary">
            평균회귀 아님
          </Text>
        ) : (
          <Text hasTabularNumbers>{level(r.halfLife, 0)}</Text>
        ),
    },
    {
      key: 'levelBeta',
      header: '레벨 베타',
      /*  머리글 「레벨 베타」 56px + 패딩 20 = 76 이고 값 최악 「-0.08」 34px 이라
          **머리가 폭을 정한다**(`_Tops.tsx` 의 그 산수와 같다). 88 로 쉬어 준다. */
      width: pixel(88),
      align: 'end',
      renderCell: (r) => {
        if (r.isGroup) return null
        if (r.levelBeta == null) {
          return (
            <Text type="supporting" color="secondary">
              {MISSING}
            </Text>
          )
        }
        /*  ★★★ **이 열에만 뜻 색이 있다** — z·수준은 「싸냐 비싸냐」라 좋/나쁨이 아니고,
            레벨 베타는 「이 신호가 금리 수준에 끌려다니나」라 **끌려다니면 나쁘다**.
            ⚠ **2026-12-01 에 색을 글자에서 걷어 바탕으로 옮겼다** [OWNER 「NO coloured
            text」 · `DESIGN_SPEC` §5 ★★★ 「수에 색을 안 입힌다 — 뜻은 글리프와 바탕
            틴트가 진다」]. 앞 판은 `var(--color-error)` 를 **글자**에 입혔고, 그것이
            `cal/events` 에서 대비 3.45:1 을 만든 바로 그 모양이다. 뜻은 그대로 서고
            (틴트 + 말풍선 문장) **대비 문제는 원인에서** 없어진다.
            ⚠ 색만으로 나르지 않는다 — 말풍선이 「끌려다니는 신호다」를 글자로 적는다. */
        const hot = Math.abs(r.levelBeta) >= LEVEL_BETA_HOT
        return (
          <Tooltip
            content={`${r.label} · 레벨 베타 ${level(r.levelBeta, 2)}. 국채선물 10년 내재금리가 1bp 움직일 때 이 계열이 ${level(r.levelBeta, 2)}bp 따라간다는 뜻이다(일별 변화 회귀). ${
              hot ? '0.5 이상이라 금리 수준에 끌려다니는 신호다.' : '0.5 아래라 수준과 거의 따로 움직인다.'
            }`}
          >
            {/*  ★ 빨강 틴트를 **걷었다** [OWNER 2026-12-01 15:30] 「remove invented
             *    judgement colour, use neutral」. 레벨 베타는 **좋/나쁨 축이 없다**
             *    (§2.4 · CLAUDE.md: 베타·DV01·포지션은 `good='none'`) — 「색을 안
             *    입힌다 … 없는 판단을 농도로 지어내지 않는다」. 베타가 큰 것이
             *    **나쁜 일이 아니다**: 그것은 수취냐 지급이냐를 알아야 말할 수 있고,
             *    화면은 그 포지션을 모른다. 빨강은 모르는 것을 아는 척한 것이다.
             *    ⚠ 농도가 꼭 필요하면 **크기를 말하는 단색 램프**를 쓴다
             *    (`curve/curve/Spreads.tsx` 의 파랑 램프) — 좋/나쁨 빨강은 아니다. */}
            <TintCell align="end">
              <Text hasTabularNumbers>{level(r.levelBeta, 2)}</Text>
            </TintCell>
          </Tooltip>
        )
      },
    },
    {
      key: 'state',
      header: '상태',
      width: proportional(1, {minWidth: 120}),
      /*  ★ 글자는 `scan/_state.ts::stateText` **한 곳**에서 온다(그 함수 머리에 까닭).
           여기서 다시 이어 붙이면 25줄 중 19줄이 「inside null일」로 선다(실측 2026-11-23). */
      renderCell: (r) =>
        r.isGroup ? (
          <Text type="supporting" color="secondary">
            {r.defn}
          </Text>
        ) : (
          <Text type="supporting" color="secondary">
            {stateText(r.state)}
          </Text>
        ),
    },
  ]

  return (
    <StackItem xstyle={DENSE.noShrink}>
      {/*  ★ `StackItem` 이 **칸의 키를 지킨다** — Astryx `Table` 의 스크롤 칸은
           `overflow-y: hidden` 인 플렉스 자식이라 제 내용보다 작게 줄며 **자른다**
           (까닭과 실측은 `src/ui/data/fit.ts::noShrink` 머리말). */}
      <Table
        data={rows as Row[]}
        columns={columns}
        idKey="id"
        density="compact"
        dividers="rows"
        hasHover
        xstyle={DENSE.table}
      />
    </StackItem>
  )
}
