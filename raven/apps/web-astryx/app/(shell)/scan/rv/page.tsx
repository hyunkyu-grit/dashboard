import {Absent} from '@/src/ui/shell/Absent'
import {Panel} from '@/src/ui/shell/Panel'
import {
  RV_CARRY_MONTHS,
  rvAnalysis,
  rvAnalysis3m,
  rvHistory,
  shortVia,
} from '@/app/(shell)/scan/_data'
import {RvScreen} from './_Screen'
import {buildMatrix, topEnds} from './_rv'

/* 탐색 › RV — **한 화면**. 왼쪽 행렬 둘 · 오른쪽 상위 목록과 고른 칸의 이력.
 *
 * ── 서버가 하는 일은 **한 번**이다 ─────────────────────────────────────────
 * `rvAnalysis()`(h=6) · `rvAnalysis3m()`(h=3) · 첫 칸의 이력. 그다음 **고르기는
 * 클라이언트**(`_Screen.tsx`)가 한다 — 칸을 누를 때마다 analysis 둘을 다시 긷던 앞 판은
 * 클릭 한 번에 중앙 3,775ms 였다(실측 2026-11-24).
 *
 * ── 왜 응답을 둘 부르나 [OWNER D1] ──────────────────────────────────────────
 * `rvAnalysis()`(h=6)는 **주간 리포트 [RV] 가 싣는 수**라 안 건드린다. 캐리 행렬만
 * `rvAnalysis3m()`(h=3)에서 온다. z 와 스프레드는 h 와 무관해서 둘이 안 갈린다.
 *
 * ⬜ **스왑포인트는 여기 없다** — 「무엇이 싸고 비싼가」가 아니라 「두 칸을 바꿔 타면
 *    얼마를 얻나」라서 다른 물음이다. 갈 자리는 `curve/spreads` 이고 이 레인 밖이다.
 */
export const dynamic = 'force-dynamic'

export default async function ScanRvPage() {
  const [h6, h3] = await Promise.all([rvAnalysis(), rvAnalysis3m()])
  if (!h6.ok) {
    return (
      <Panel title="SCAN › RV" status="empty">
        {/*  개발용 글자를 뺐다 [OWNER 2026-12-01 15:30]. 전에는 `sauron-v2 :8200
         *    /api/rv/analysis` 가 **데스크 화면에** 떴다 — 자료가 있는 날엔 안 보이므로
         *    스샷 관문이 **원리상** 못 잡던 자리다.
         *    ★ 「끊겼나 / 안 왔나」의 **구별은 남긴다** — 그것은 개발 정보가 아니라
         *      **트레이더가 알아야 하는 사실**이다(「0 과 아직 못 잰다를 섞지 않는다」).
         *    ⚠ `source` 를 안 준다: 이 화면에 `*_SOURCE` 상수가 **없고**, 셸 명령이나
         *      포트를 출처로 적는 것이 바로 지금 빼는 것이다. */}
        <Absent
          kind={h6.down ? 'source-down' : 'no-data'}
          what="섹터 × 테너 52주 z 행렬 · 3M 캐리+롤 · 상위 목록"
        />
      </Panel>
    )
  }

  const {rows, tenors} = buildMatrix(h6.data, h3.ok ? h3.data : null)
  const {cheap, rich} = topEnds(rows, 10)
  const first = cheap[0]?.id ?? ''

  /*  칸마다의 백분위·숏 수단을 **미리 풀어** 넘긴다 — 함수는 경계를 못 건넌다. */
  const pctOf: Record<string, number | null> = {}
  const shortOf: Record<string, string | null> = {}
  for (const r of rows) {
    for (const c of r.cells) {
      if (!c) continue
      pctOf[`${r.id}-${c.tenor}`] = c.pct
      shortOf[`${r.id}-${c.tenor}`] = shortVia(c.tenor)
    }
  }

  const cut = first.lastIndexOf('-')
  const got = cut > 0 ? await rvHistory(first.slice(0, cut), first.slice(cut + 1), '52w') : null
  const cells = rows.length * tenors.length

  return (
    <RvScreen
      rows={rows}
      tenors={tenors}
      cheap={cheap}
      rich={rich}
      initialId={first}
      initialHistory={got?.ok ? got.data : null}
      pctOf={pctOf}
      shortOf={shortOf}
      carryTitle={`${RV_CARRY_MONTHS}M Carry + Roll`}
      /*  ★★★ **범례가 머리줄에 선다** [OWNER 2026-11-25 · 목업 `SCAN_RV` 의 그 줄].
          앞 판은 「7섹터 × 8테너 = 56칸 · 52w 창」만 적었고 **큰 수가 무엇이고 작은 수가
          무엇인지, 초록이 어느 쪽인지, 칸을 누르면 무엇이 되는지**는 ⓘ 뒤에만 있었다 —
          말풍선은 **얹어야** 보이므로 처음 보는 사람에게는 없는 것과 같다. */
      /*  ⚠ **범례를 줄였다** [OWNER 2026-11-26 B5 「shorten the header legend」] — 칸이
          스스로 「Cheap」·「Rich」 를 적게 됐으니 색↔낱말을 잇는 문장이 필요 없다.
          남긴 것은 **칸에 없는 사실 둘**: 윗수가 무엇인가, 누르면 무엇이 되나. */
      matrixSource={
        `${rows.length}섹터 × ${tenors.length}테너 = ${cells}칸 · ${h6.data.window} 창` +
        ' · 위 = 52주 z · 아래 = Cheap/Rich' +
        ' · 칸을 누르면 오른쪽 아래에 그 칸의 이력'
      }
      matrixInfo="섹터별 기준 대비 스프레드의 52주 z(위)와 그 z 가 말하는 쪽(아래 · Cheap 은 평균보다 넓다는 뜻이고 채권을 사는 쪽에 좋다). 스프레드 bp 는 칸 툴팁에 있다. 용어·색·툴팁이 같은 자에서 난다."
      carrySource={
        h3.ok
          ? `아웃라이트 · ${RV_CARRY_MONTHS}개월 보유 · 조달 ${h3.data.funding.label}`
          : '3개월 판을 못 받았다. 칸이 빈다'
      }
      carryInfo="아웃라이트 채권을 3개월 들고 있을 때의 캐리+롤. 단위는 가격 bp."
      topsSource={`${cells}칸을 52주 z 로 세운 양 끝`}
      topsInfo="52주 z 가 가장 큰 열 칸과 가장 작은 열 칸. 단위는 σ."
    />
  )
}
