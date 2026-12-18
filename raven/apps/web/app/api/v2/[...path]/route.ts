import { NextResponse } from 'next/server'

/* BFF — 브라우저와 sauron-v2(:8200) 사이.
 *
 * 왜 거치나: 브라우저가 백엔드에 직접 닿으면 CORS·오리진·토큰을 브라우저가 알아야 한다.
 * 2026-10-30 에 그 셋으로 하루를 썼다. 여기서 끝내면 브라우저는 같은 오리진만 본다.
 *
 * 읽기만 한다. `/v2` 에 POST 하지 않는다 — 가동 중인 북을 건드릴 수 있다.
 *
 * ★★★ **예외 하나 — 2026-11-10.** [OWNER] 「허용하세요」.
 *   `POST /api/simulate` **딱 하나**를 연다. 까닭은 그 엔드포인트가 **아무것도 안 바꾸기**
 *   때문이다 — 받은 포지션으로 numpy 재평가를 하고 수를 돌려줄 뿐이고(v2
 *   `backend/irs_pricer/services/simulation/orchestrator.py::run_simulation`), **POST 인
 *   것은 입력이 커서**이지 변경이라서가 아니다. 위 금지의 까닭(「가동 중인 북」)은
 *   이 자리에 해당하지 않는다.
 *   ⛔ **허용목록을 넓히지 마라.** 다른 경로를 더하는 것은 **새 오너 결정**이다 —
 *     위 금지는 지워진 것이 아니라 **구멍 하나가 뚫린 것**이고, 그 구멍의 이름이
 *     여기 글자로 적혀 있어야 가드가 셀 수 있다(`guards/v2-post.test.ts`).
 */

const UPSTREAM = process.env.ARGUS_V2_BASE ?? 'http://127.0.0.1:8200'

/**
 * POST 를 보내도 되는 경로 — **이 목록이 전부다.**
 *
 * 경로는 `/api/v2/<여기>` 의 `<여기>` 를 `/` 로 이은 글자다. 접두사 일치가 아니라
 * **정확히 같아야** 한다 — 접두사로 열면 `simulate/run-and-save` 같은 것이 같이 열린다.
 *
 * ★★★ **무엇을 여는지를 가르는 선** [OWNER 2026-11-10] 「넓혀서 계산 성능이 많이 필요하거나
 *   한 것들을 **백엔드에 몰아줘야지** 당연히 · 당연히 **백엔드 서버가 있어야** 하는 거야」.
 *   v2 의 POST 를 전수로 세어 보니(2026-11-10) **열둘**이고 둘로 갈린다:
 *     · **계산·읽기만 한다** — `instruments/expand`(상품 → DV01 중립 다리들) ·
 *       `simulate`(영업일별 풀재평가) · `credit-curve/series`(묶음 조회)
 *     · **상태를 바꾼다** — `paper/{enroll,retire,trade,leg,leg/knobs,leg/close,reset,
 *       close}` 여덟 **+ `market-data/live`**. 원래 금지의 까닭이 정확히 이것들이다.
 *   ⇒ 계산용을 열고 바꾸는 것은 **영구히 닫는다.** 금지가 사라진 것이 아니라 **선이
 *     그어진 것**이다.
 *
 * ⛔⛔ **갈랐던 자를 한 번 틀렸다 — 2026-11-10, 보안 검토가 잡았다.**
 *   첫 판은 `market-data/live` 를 **계산 쪽에 뒀다.** 경로 이름이 「live 시세」로 읽혀서다.
 *   핸들러를 열어 보니 `market_data_service.update_live(...)` — **라이브 스냅샷을 쓴다.**
 *   그 스냅샷 위에서 모든 가격이 선다(xlwings RTD 폴러가 밀어 넣는 자리다).
 *   ⇒ ★★★ **경로 이름으로 가르지 마라. 핸들러가 무엇을 «하는지»를 읽어라.**
 *     이 리포가 되풀이한 「셀 대상을 틀리게 잡는 것」이고, 이번엔 과녁이 **쓰기 권한**이었다.
 */
const POST_ALLOWED: readonly string[] = [
  'instruments/expand',
  'simulate',
  'credit-curve/series',
]

/**
 * ⛔ **절대 금지 접두사** — 허용목록보다 **세다.**
 *
 * 허용목록은 사람이 늘릴 수 있고, 늘리다 보면 「이것도 계산만 하잖아」로 번진다.
 * 그래서 **상태를 바꾸는 쪽**은 목록이 아니라 **코드가 거부한다** — 누가 실수로
 * `paper/trade` 를 위 목록에 적어도 여기서 막힌다.
 * 까닭:
 *   · `paper/*` — **가동 중인 북**(사전등록 종이거래)을 고친다.
 *   · `market-data/live` — **라이브 시세 스냅샷을 쓴다**(`update_live`). 그 위에서 모든
 *     가격이 서므로, 여기로 들어간 한 줄이 **전 화면의 수를 바꾼다.** 밀어 넣는 자리는
 *     xlwings RTD 폴러이지 브라우저가 아니다.
 * Argus 는 둘 다 **읽기만** 한다 — 되돌릴 수 없는 일을 화면이 저지르지 않는다.
 */
const POST_NEVER: readonly string[] = ['paper/', 'market-data/live']

export const dynamic = 'force-dynamic'

export async function GET(
  req: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params
  const qs = new URL(req.url).search
  const target = `${UPSTREAM}/api/${path.join('/')}${qs}`

  try {
    const r = await fetch(target, {
      signal: AbortSignal.timeout(60_000), // 레거시가 느린 자리가 있다(paper/live 3초, wall 수초)
      cache: 'no-store',
      headers: { accept: 'application/json' },
    })
    const body = await r.text()
    return new NextResponse(body, {
      status: r.status,
      headers: {
        'content-type': r.headers.get('content-type') ?? 'application/json',
        'cache-control': 'no-store',
      },
    })
  } catch (_e) {
    /* 까닭을 지어내지 않는다 — 우리가 아는 사실은 「닿지 못했다」 하나다.
     * 화면은 이걸 받아 「원천에 닿지 못했습니다」로 그린다(0 이 아니라 모름). */
    return NextResponse.json(
      { error: 'upstream_unreachable', target: `/api/${path.join('/')}` },
      { status: 502 },
    )
  }
}

/**
 * POST — **허용목록에 있는 경로만.** 그 밖은 upstream 에 **닿지도 않고** 405 로 끊는다.
 *
 * ⚠ 몸통은 **그대로 흘려보낸다**(`req.body` 를 읽어 다시 짓지 않는다). 우리가 중간에서
 *   JSON 을 파싱해 다시 만들면 **우리가 모르는 필드를 떨어뜨린다** — 시뮬레이션 입력은
 *   v2 가 정의하고 Argus 는 그 모양을 모른다. 모르는 것을 손대지 않는 것이 규율이다.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params
  const route = path.join('/')

  /* ⛔ **먼저** 절대 금지를 본다 — 허용목록보다 세다. 누가 `paper/trade` 를 위 목록에
     적어 넣어도 여기서 막힌다. 되돌릴 수 없는 일은 목록이 아니라 코드가 거부한다. */
  if (POST_NEVER.some((p) => route === p.replace(/\/$/, '') || route.startsWith(p))) {
    return NextResponse.json(
      {
        error: 'post_forbidden',
        target: `/api/${route}`,
        why: '가동 중인 북을 바꾸는 경로다 — Argus 는 읽기만 한다',
      },
      { status: 403 },
    )
  }

  /* 몸통은 **JSON 만** 받는다. 셋 다 JSON 을 받는 엔드포인트이고, 다른 꼴(폼·멀티파트)을
     그대로 흘려보내면 우리가 모르는 길이 하나 열린다 — 모르는 것을 넘기지 않는다. */
  const ctype = req.headers.get('content-type') ?? ''
  if (!/^application\/json\b/i.test(ctype)) {
    return NextResponse.json(
      { error: 'content_type_required', target: `/api/${route}`, need: 'application/json' },
      { status: 415 },
    )
  }

  /* 허용목록 밖이면 **upstream 을 부르지 않는다.** 막는 자리가 여기여야 한다 —
     저쪽에 보내 놓고 응답으로 가르면 이미 늦다. */
  if (!POST_ALLOWED.includes(route)) {
    return NextResponse.json(
      { error: 'post_not_allowed', target: `/api/${route}`, allowed: POST_ALLOWED },
      { status: 405 },
    )
  }

  const qs = new URL(req.url).search
  const target = `${UPSTREAM}/api/${route}${qs}`

  try {
    const r = await fetch(target, {
      method: 'POST',
      /* 시뮬레이션은 영업일마다 풀재평가라 GET 보다 오래 걸린다. */
      signal: AbortSignal.timeout(180_000),
      cache: 'no-store',
      headers: {
        accept: 'application/json',
        'content-type': req.headers.get('content-type') ?? 'application/json',
      },
      body: await req.text(),
    })
    const body = await r.text()
    return new NextResponse(body, {
      status: r.status,
      headers: {
        'content-type': r.headers.get('content-type') ?? 'application/json',
        'cache-control': 'no-store',
      },
    })
  } catch {
    /* GET 쪽과 **같은 모양**으로 답한다 — 까닭을 지어내지 않는다. */
    return NextResponse.json(
      { error: 'upstream_unreachable', target: `/api/${route}` },
      { status: 502 },
    )
  }
}
