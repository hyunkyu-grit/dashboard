import { ScrollPort } from '@/components/ScrollPort'
import type { ScreenStatus } from '@/lib/ia'

/* 패널 — 제목 + 출처 + 내용.
 *
 * 머리에 **출처 배지**를 둔다. 「이 수가 어디서 왔나」를 화면이 말하지 않으면, 수가 이상할 때
 * 어디를 봐야 할지 모른다. 데스크 도구에서 그건 수가 없는 것과 비슷하게 나쁘다.
 *
 * 테두리는 헤어라인 하나, 머리에 바탕을 깔지 않는다. 상자 안의 상자를 만들면 전부 같은 무게가
 * 되어 위계가 사라진다 — 층은 **명도 단차**가 만든다.
 *
 * ── 높이는 패널이 정하지 않는다 (2026-11-03) ─────────────────────────────────
 * [OWNER] 「코이핀에서는 정말 필요한 경우에만 창 스크롤을 했지만, 정말 대부분의 경우에는
 * **창 자체가 스크롤 되는 경우는 없었음**」.
 *
 * 앞 판은 거꾸로였다: **내용이 패널 높이를 정했다.** 그래서 ① 한 줄 안에서 키 작은 패널
 * 아래가 최대 443px 비고(`news/sentiment`) ② 39화면 중 **29화면이 창을 굴렸다**(실측
 * 1440×1000). 코이핀 실측은 반대다 — 넷 다 `document.body.scrollHeight = 0` 이고 창
 * 스크롤 가능량이 `0` 인데 `gyld` 의 표 상자는 `6,896px / 677px` 로 **안에서** 구른다.
 *
 * ⇒ 바뀐 것 둘:
 *   · 몸통이 `ScrollPort` 다 — 넘치면 **패널이 커지지 않고 몸통이 구른다.** 머리는 고정.
 *   · 상자에 `min-h-0` 이 있다. 격자 칸이 준 높이보다 내용이 길 때 **줄어들 수 있어야**
 *     몸통이 구른다. 없으면 flex/grid 자식의 기본 최소높이가 «내용»이라 패널이 칸을
 *     뚫고 자라고, 그러면 구르는 자리가 다시 창이 된다.
 */

/* 패널 머리의 **상태**.
 *
 * ── 2026-11-04 — 테두리 배지를 **출처 줄에 합쳤다** ───────────────────────────
 * 앞 판은 제목 바로 옆에 테두리 알약(「일부」·「SOON」)을 달았다. 코이핀 실측
 * (`C:\Users\<user>\Desktop\koyfin\` 12장)에서 저쪽 패널 머리는 **제목 글자 하나 + 오른쪽
 * 끝 작은 회색 아이콘 하나**뿐이다 — `082311` 한 화면의 패널 15개가 전부 그렇고, 상태 배지가
 * 설 칸이 아예 없다(`panelhead_usequity` 4배 확대).
 *
 * 그렇다고 **지우지는 않는다.** 「일부」는 자료가 덜 찼다는 사실이고, 지우면 화면이 덜 찬 표를
 * 다 찬 표처럼 보여 준다 — 그건 디자인이 아니라 거짓말이다. ⇒ 테두리와 알약만 떼고
 * **출처 줄 맨 앞**으로 옮긴다. 저쪽에 없는 것은 「칸」이지 「사실」이 아니다.
 *
 * 색은 남긴다. `--color-accent` 는 브랜드색이지만 여기는 **수 자리가 아니라 상태**다 —
 * `.claude/rules/frontend.md` 「캐논이 틀린 자리」가 그 경계를 적어 뒀다(코이핀도 정렬 중인
 * 열 머리를 파랑으로 쓴다).
 */
const STATUS: Record<ScreenStatus, { label: string; cls: string } | null> = {
  live: null, // 정상은 말하지 않는다. 모든 패널에 초록 배지를 달면 아무 뜻이 없다.
  partial: { label: '일부', cls: 'text-[var(--color-accent)]' },
  empty: { label: '빈칸', cls: 'text-[var(--color-fg-muted)]' },
  /* 「아직」은 「없음」과 다르다. 자료가 없어서 못 짓는 것이지 비어 보이는 게 아니다. */
  soon: { label: 'SOON', cls: 'text-[var(--color-accent)]' },
}

/** 격자에서 몇 칸을 쓰나. `components/PanelGrid.tsx` 머리에 까닭이 있다. */
export type PanelSpan = 'full' | 2 | 1

/* 패널 **상자**와 **머리**의 클래스 — 한 자리에 둔다.
 *
 * 왜 내보내나: 브리핑 전시물(`components/charts/FitChart.tsx`)은 머리 오른쪽에 **범례**를
 * 세워야 해서 이 부품의 고정된 머리(제목 + 출처)를 못 쓴다. 그래서 상자를 따로 짓는데,
 * 클래스를 **베끼면 갈린다** — 이 리포에서 `grid.left` 가 8·44·48·52 넷으로 갈렸던 것과
 * 같은 병이다(`components/charts/theme.ts` 머리말).
 * ⇒ 글자를 베끼지 말고 **이 상수를 가져다 쓴다.** 그러면 테두리·배경·반지름이 한 번에 바뀐다.
 */
export const PANEL_BOX =
  /*  `sr-panel` 은 **자가 잡을 손잡이**다(그림도 안 그린다). 글자 가드
      (`measure/text_guard.py`)가 「겹침은 패널 «안에서만» 센다」·「글자가 패널 밖으로
      나갔나」를 재려면 패널의 «경계»를 알아야 하는데, 이 상수를 쓰는 자리가 여덟이라
      자리마다 `data-panel` 을 달면 하나를 빠뜨린다 — 빠뜨린 패널은 **조용히 안 재진다**. */
  'sr-panel rounded-panel flex min-h-0 min-w-0 flex-col border border-[var(--color-hairline)] bg-card'
export const PANEL_HEAD = 'flex shrink-0 items-center gap-2 px-3'

/* `full` 은 **클래스를 더하지 않는다** — 전폭은 격자의 기본 규칙(`globals.css`
 * `.sr-grid > :where(*)`)이 준다. 첫 판은 `col-span-full` 을 달았는데, 그 클래스가 **남의 격자**
 * 안에서도 섰다: 아직 안 옮긴 화면의 `grid grid-cols-2` 가 두 패널을 세로로 쌓았다(실측
 * 2026-11-03 `curve/curve` 전판 스크린샷). 패널은 `PanelGrid` 밖(오늘 탭의 `grid-cols-3`)에도
 * 서므로, 격자 밖에서는 아무 말도 안 하는 것이 맞다.
 * `2` 는 **3열일 때만 2/3** 이고 그 아래에서는 전폭이다(`@cols3` = `--container-cols3`).
 * 1열 격자에 `span 2` 를 그대로 두면 암시적 열이 생겨 패널이 화면 밖으로 넘친다. */
const SPAN: Record<PanelSpan, string> = {
  full: '',
  2: 'col-span-full @cols3:col-span-2',
  1: 'col-auto',
}

/** 화면에 안 세울 출처 글자의 모양 — 감사 M12 와 같은 자(파일·표·함수·포트·라틴 식별자). */
export const DEV_SOURCE =
  /infomax|bbg_data|DB_FI|\.json|\.py\b|\.parquet|::|:8\d{3}|\{[^}]*\}|[A-Za-z]+_[A-Za-z]|^public\//

/** ` · ` 로 나뉜 토막 중 식별자인 것만 걷는다 — 날짜·단위는 남는다. 전부 식별자면 `null`. */
export function stripDevSource(source: string): string | null {
  const kept = source.split(' · ').filter((part) => !DEV_SOURCE.test(part))
  return kept.length > 0 ? kept.join(' · ') : null
}

export function Panel({
  title,
  source,
  info,
  action,
  status = 'live',
  fold = false,
  fill = false,
  span = 'full',
  children,
}: {
  title: string
  /** 어디서 온 수인가. 적을 수 없으면 그 패널은 아직 못 짓는 패널이다. */
  source?: string
  /**
   * 제목 **바로 뒤**에 서는 작은 ⓘ 의 글. 몸통에서 뺀 한 문장(범례·자의 뜻)이 여기로 온다.
   *
   * ★ 왜 몸통이 아니라 머리인가(2026-11-12): 범례 한 줄은 **매번 읽을 글이 아닌데** 몸통
   *   한 줄을 영구히 먹는다. 코이핀도 그 자리에 글을 안 두고 머리의 작은 아이콘을 쓴다.
   * ⚠ **지우는 것이 아니다** — 지우면 색이 무슨 뜻인지 화면이 말하지 않는다. 네이티브
   *   `title` 속성이라 키보드 포커스·확대에서도 읽히고, 부품을 새로 짓지 않는다.
   */
  info?: string
  /**
   * 머리 **오른쪽 끝**에 서는 작은 조작부(분절 토글 따위). 출처 뒤에 선다.
   * ⚠ 여기 넣는 것은 **그 패널이 무엇을 보여줄지 고르는 것**만이다. 동작(저장·내보내기)은
   *   이 리포에 없다(`CLAUDE.md` §하지 않는다).
   */
  action?: React.ReactNode
  status?: ScreenStatus
  /**
   * **계보를 접는다.** 출처·가드 원장·스키마 전수·레지스트리처럼 «매일 볼 것이 아닌» 패널에 쓴다.
   *
   * [OWNER 2026-11-03] 「전반적인 디자인 … 좀 개판이던데」. 재 보니 **큰 수는 다 있었고**
   * (첫 화면에 답 없는 화면 0) 길이가 문제였다 — `scan/ta` 8,193px · `credit/ladder` 9,341px.
   * 그 길이의 대부분이 **계보 패널**이었다. 지우면 「어디서 왔나」를 잃고, 펴 두면 답이 묻힌다.
   * ⇒ 접는다. `<details>` 라 키보드로 열리고 Ctrl+F 가 **닫힌 내용도 찾는다**(브라우저가 연다).
   *
   * ⚠ 내용 패널에는 쓰지 마라. 접는 것은 **계보**이지 답이 아니다.
   */
  fold?: boolean
  /**
   * **몸통이 상자를 채운다.** 안에 선 것이 그림처럼 «높이를 받아야» 그려지는 물건일 때만 켠다.
   *
   * ⛔ 왜 필요한가(실측 2026-11-04, 홈 레인): 몸통(`.sr-panel-body`)은 높이가 **내용**이다.
   *   그 안의 그림이 `height: 100%` 로 서면 퍼센트가 `auto` 를 받아 **0 으로 풀리고**, 캔버스가
   *   빈 채로 뜬다(오류 없음 · 빈 흰 칸). 그림에 수를 박으면 뷰포트마다 바닥이 비거나 잘린다.
   *   ⇒ `ScrollPort` 는 이미 `flex-1` 이라 **제 높이가 있다.** 몸통만 그걸 물려받으면 된다.
   * ⚠ 표에는 켜지 마라. 표는 내용 높이로 서야 짧은 표가 안 늘어난다.
   */
  fill?: boolean
  /**
   * **격자에서 몇 칸을 쓰나.** 기본은 전폭이라 격자를 깔아도 지금 화면이 안 깨진다.
   *
   * [OWNER 2026-11-03] 「코이핀처럼 공간을 오밀조밀하게」. 판단은 **패널이** 한다 — 격자는
   * 패널 안에 무엇이 있는지 모른다. 규칙 하나: **표가 넓으면 전폭**이다. 10열 넘는 표를 1/3
   * 폭에 넣으면 가로 스크롤이 생기고, 스크롤 뒤의 열은 없는 열이다.
   *   · `1` — 큰 수 띠 · 3×3 행렬 · 열 넷~여섯의 짧은 표 · 계보(`fold`)
   *   · `2` — 그림 + 짧은 표처럼 「옆에 하나 더 설 수 있는」 패널. 3열일 때만 2/3 이다
   *   · `full` — 넓은 표 · 프레임
   */
  span?: PanelSpan
  children: React.ReactNode
}) {
  const badge = STATUS[status]
  /* 출처 줄에 **원천 식별자**(`infomax_API.…`·`bbg_data.timeseries`·`.json`·`::`)가 들면 화면에
     안 적고 ⓘ 툴팁 뒤에 붙인다 — 감사 2026-11-12 M12 86건·33화면. 화면 글자는 기준일·단위만. */
  const devSource = source != null && DEV_SOURCE.test(source)
  const shown = devSource ? stripDevSource(source as string) : source
  const tip = devSource ? [info, source].filter(Boolean).join('\n출처: ') : info
  /* 머리는 **제목 하나**, 그리고 오른쪽 끝에 **출처 한 줄**. 상태는 그 줄의 맨 앞 낱말이다.
     둘 다 없으면 오른쪽에 아무것도 안 선다 — 빈 칸을 만들지 않는다. */
  const head = (
    <>
      <h2 className="text-strong whitespace-nowrap">{title}</h2>
      {tip && (
        /* ⓘ — 누르는 것이 아니라 **얹으면 뜬다**. `tabIndex` 로 키보드에서도 닿는다
           (규약 「마우스로 되는 것은 키보드로도 된다」). 과녁은 글자보다 넓게 받는다. */
        <span
          tabIndex={0}
          title={tip}
          aria-label={tip}
          className="text-label -m-1 shrink-0 cursor-help p-1 text-[var(--color-fg-muted)]"
        >
          ⓘ
        </span>
      )}
      {/*  ★ 출처 줄은 **접힌다** — 앞 판은 `whitespace-nowrap` 이었고 긴 출처
           (`관측 2671일 · bp · PC…` · 파일 경로)가 패널 오른쪽 밖으로 **최대 762px** 나갔다
           (2026-11-11 글자 가드 `outside-panel` 23건 · 6화면). 말줄임은 금지라 자르지 않고
           `min-w-0` 으로 줄어들며 ` · ` 에서 접는다. ⚠ 빈칸 없는 경로 글자는 `keep-all` 아래서
           못 접힌다 — 그건 부르는 쪽이 **짧게 적을** 일이다(코이핀도 출처는 한 줄이다). */}
      {(badge || shown) && (
        <span className="text-label ml-auto flex min-w-0 items-baseline gap-1 text-right">
          {badge && <span className={`${badge.cls} whitespace-nowrap`}>{badge.label}</span>}
          {/*  `break-words`(= `overflow-wrap: break-word`) — 빈칸 없는 경로 한 토막이 줄에 못 들어갈 때
               **그때만** 끊는다. `break-all`·`wrap-anywhere` 는 규약이 금지하지만 이건 그 둘이 아니다:
               평소엔 `keep-all` 그대로이고 넘칠 때만 든다(2026-11-11 실측 5건 · 3~10px). */}
          {shown && (
            <span className="sr-mono min-w-0 break-words text-[var(--color-fg-muted)]">{shown}</span>
          )}

        </span>
      )}
      {/* 조작부는 **맨 오른쪽**.
          ⚠ `ml-auto` 는 **둘 중 하나만** 든다 — 출처 줄과 조작부가 둘 다 들면 남는 자리를
            반씩 나눠 가져 출처가 가운데로 밀린다(flex 의 auto 마진 두 개). */}
      {action && (
        <span className={`flex shrink-0 items-center ${badge || source ? '' : 'ml-auto'}`}>{action}</span>
      )}
    </>
  )
  /* `min-h-0` — 격자가 준 칸보다 내용이 길 때 **상자가 줄어들 수 있어야** 몸통이 구른다. */
  const box = `${PANEL_BOX} ${SPAN[span]}`
  const headCls = PANEL_HEAD

  if (fold) {
    return (
      <details className={box}>
        {/* `list-style: none` 을 쓰지 않는다 — 삼각형이 「접혔다」를 말하는 유일한 표시다.
            `cursor-pointer` 와 등고(`--row-head`)는 펼친 패널과 같게 둔다. */}
        <summary
          className={`${headCls} cursor-pointer border-b border-transparent`}
          style={{ height: 'var(--row-head)' }}
        >
          {head}
        </summary>
        <ScrollPort label={title} className="min-w-0 border-t border-[var(--color-hairline)]">
          <div className="sr-panel-body p-3">{children}</div>
        </ScrollPort>
      </details>
    )
  }

  return (
    <section className={box}>
      <header
        className={`${headCls} border-b border-[var(--color-hairline)]`}
        style={{ height: 'var(--row-head)' }}
      >
        {head}
      </header>
      {/* 넘치면 **여기가** 구른다 — 패널은 안 자란다. 높이는 격자가 준다.
          여백이 «안쪽 상자»에 붙는 까닭은 둘이다:
            ① 표 머리가 `sticky` 일 때 상자에 여백이 있으면 행이 머리 **위로** 비친다
               (실측 2026-11-03 — 첫 판이 그랬다). 여백이 안으로 들어가면 머리가 상자
               꼭대기에 붙어 그 틈이 없어진다.
            ② `.sr-panel-body` 가 있어야 표를 **가장자리까지** 내보낼 수 있다
               (`globals.css` 의 「표는 패널 폭을 끝까지 쓴다」). */}
      <ScrollPort label={title} className="min-w-0">
        <div className={`sr-panel-body p-3 ${fill ? 'h-full' : ''}`}>{children}</div>
      </ScrollPort>
    </section>
  )
}
