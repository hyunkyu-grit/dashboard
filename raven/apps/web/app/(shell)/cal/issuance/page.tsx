import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { MISSING, signed } from '@/lib/format'
/* 입구는 `lib/data.ts` 다 — 새 화면은 셈 모듈을 직접 못 부른다
   (`guards/calc-import.test.ts` ②, 새 파일 허용량 0). */
import { ISSUANCE_FILE, ISSUANCE_HOWTO, readIssuance } from '@/lib/data'

/* 캘린더 › 발행 통계 — **「이번 입찰이 셌나 약했나」** 한 질문.
 *
 * [OWNER 2026-11-10] 「국고채 발행 통계도 **캘린더로** 가야하고」 — `scan` 이 아니다.
 * 묻는 것이 「오늘 무엇이 있었나」라 달력 쪽이 맞다(옆 탭이 `원화 입찰` 일정이다).
 *
 * ── ★★★ 구분마다 «실리는 열이 다르다» ───────────────────────────────────────
 * 경쟁입찰만 응찰률·낙찰금리·부분낙찰률이 **다 있다.** 비경쟁Ⅱ·Ⅲ 는 금액과 기관수만 오고,
 * 교환은 거의 빈 칸이다(만기물도 없다). ⇒ **응찰 강도 표는 경쟁입찰만** 세운다.
 * 한 표에 다 넣고 0 으로 채우면 **「응찰률 0배」** 같은 거짓이 생긴다.
 *
 * ── 무엇을 읽나 ──────────────────────────────────────────────────────────────
 * · **응찰률**(원천이 %로 준다 — 303.0 = 3.03배): 높을수록 세게 들어왔다.
 * · **부분낙찰률**: 꼬리에서 얼마나 잘렸나. **100 이면 그 가격에 다 받았다** —
 *   낮을수록 그 금리에서 수요가 몰려 잘렸다는 뜻이다.
 * ⚠ 둘 다 **좋/나쁨이 아니다** — 우리 포지션을 모르면 「셌다」가 좋은지 나쁜지 알 수 없다
 *   ⇒ 색을 안 입힌다(`good='none'` 자리와 같은 규율).
 */

export const dynamic = 'force-dynamic'

export default function IssuancePage() {
  /* 동기다 — 덤프 파일을 읽는 것뿐이라 기다릴 것이 없다. */
  const d = readIssuance()

  if (!d) {
    return (
      <PanelGrid rows={1}>
        <Panel title="캘린더 › 발행 통계" status="empty">
          <EmptyState
            kind="not-built"
            what="경쟁입찰 응찰률·부분낙찰률·낙찰금리 · 만기물별 올해 공급 · 구분별 회수"
            source="infomax_API.ktb_auction_result → public/data/issuance.json"
            detail={`덤프 없음 (${ISSUANCE_FILE}) · 뜨는 법 ${ISSUANCE_HOWTO}`}
          />
        </Panel>
      </PanelGrid>
    )
  }

  const { recent, byTenor, byKind, unit, source } = d
  const supply = byTenor.reduce((a, t) => a + (t.amount ?? 0), 0)

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* 메타 줄 — **명사로 끝낸다.** */}
      <div className="text-label flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[var(--color-fg-secondary)]">
        <span className="text-[var(--color-fg)]">기준일 {d.asof}</span>
        <span>
          {source.min} ~ {source.max}
        </span>
        <span>입찰일 {signed(source.dates)}</span>
        <span>행 {signed(source.rows)}</span>
        <span>단위 {unit}</span>
        <span>금리 %</span>
      </div>

      <div className="min-h-0 flex-1">
        <PanelGrid rows={2}>
          <Panel
            span={2}
            title={`최근 경쟁입찰 — ${signed(recent.length)}회`}
            source={`${source.table} · 응찰률은 % (303.0 = 3.03배)`}
          >
            <table className="sr-table">
              <thead>
                <tr>
                  <th>입찰일</th>
                  <th>만기</th>
                  <th>종목</th>
                  <th className="sr-num">입찰 ({unit})</th>
                  <th className="sr-num">응찰 ({unit})</th>
                  <th className="sr-num">응찰률 %</th>
                  <th className="sr-num">낙찰금리</th>
                  <th className="sr-num">최저 ~ 최고</th>
                  <th className="sr-num">부분낙찰 %</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((r) => (
                  <tr key={`${r.date}-${r.name}`}>
                    <td>{r.date}</td>
                    <td>{r.tenor == null ? MISSING : `${r.tenor}년`}</td>
                    <td className="text-[var(--color-fg-secondary)]">{r.name}</td>
                    {/* ⚠ 전부 **잉크**다 — 응찰이 셌다는 것이 우리에게 좋은지 나쁜지는
                        포지션을 알아야 말할 수 있다. 화면이 판단을 지어내지 않는다. */}
                    <td className="sr-num text-[var(--color-fg-muted)]">{signed(r.offered, 0)}</td>
                    <td className="sr-num text-[var(--color-fg-muted)]">{signed(r.bid, 0)}</td>
                    <td className="sr-num">{signed(r.bidToCover, 1)}</td>
                    <td className="sr-num">{signed(r.stopYield, 3)}</td>
                    <td className="sr-num text-[var(--color-fg-muted)]">
                      {r.lowYield == null || r.highYield == null
                        ? MISSING
                        : `${signed(r.lowYield, 3)} ~ ${signed(r.highYield, 3)}`}
                    </td>
                    <td className="sr-num">{signed(r.partial, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-label pt-1 text-[var(--color-fg-secondary)]">
              응찰률이 높을수록 세게 들어왔다 · 부분낙찰 100 이면 그 가격에 다 받았다 ·
              비경쟁은 원천에 응찰 강도가 없어 여기 안 선다
            </p>
          </Panel>

          <Panel
            span={1}
            title={`만기물별 공급 — ${d.year}년`}
            source={`경쟁 + 비경쟁Ⅱ·Ⅲ · ${unit}`}
          >
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <span className="text-stat sr-tnum">{signed(supply, 0)}</span>
                <span className="text-label text-[var(--color-fg-muted)]">
                  올해 공급 {unit}
                </span>
              </div>
              <table className="sr-table">
                <thead>
                  <tr>
                    <th>만기</th>
                    <th className="sr-num">회</th>
                    <th className="sr-num">금액 ({unit})</th>
                  </tr>
                </thead>
                <tbody>
                  {byTenor.map((t) => (
                    <tr key={t.tenor}>
                      <td>{t.tenor}</td>
                      <td className="sr-num text-[var(--color-fg-muted)]">{signed(t.times)}</td>
                      <td className="sr-num">{signed(t.amount, 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel span={2} title={`구분별 — ${d.year}년`} source={`회수와 낙찰금액 · ${unit}`}>
            <table className="sr-table">
              <thead>
                <tr>
                  <th>구분</th>
                  <th className="sr-num">회</th>
                  <th className="sr-num">낙찰금액 ({unit})</th>
                  <th>무엇인가</th>
                </tr>
              </thead>
              <tbody>
                {byKind.map((k) => (
                  <tr key={k.kind}>
                    <td>{k.kind}</td>
                    <td className="sr-num text-[var(--color-fg-muted)]">{signed(k.times)}</td>
                    <td className="sr-num">{signed(k.amount, 0)}</td>
                    <td className="text-[var(--color-fg-secondary)]">
                      {k.kind === '경쟁'
                        ? 'PD 경쟁입찰 — 응찰 강도가 여기 있다'
                        : k.kind.startsWith('비경쟁')
                          ? 'PD 인수 — 금액과 기관수만'
                          : k.kind === '매입'
                            ? '정부가 되산다 — 공급에서 뺀다'
                            : k.kind.startsWith('교환')
                              ? '맞교환 — 발행과 매입이 짝이라 합이 0'
                              : 'PD 가 아니다 — 공급에 안 센다'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>

          <Panel span={1} title="원천이 안 주는 것" source={`${signed(d.absent.length)}건`}>
            {/* ⚠ 「못 그리는 것」의 **모으는 자리는 `docs/GAPS.md`** 다([OWNER 2026-11-09]
                「화면에서 빼고 문서로만」). 여기 서는 것은 그 목록이 아니라 **이 표를 읽는 데
                필요한 사실**이다 — 왜 비경쟁 줄이 위 표에 없는지 모르면 표가 거짓말로 읽힌다. */}
            <table className="sr-table">
              <tbody>
                {d.absent.map((a) => (
                  <tr key={a.id}>
                    <td>{a.label}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-label pt-2 text-[var(--color-fg-secondary)]">
              {d.absent[0]?.reason}
            </p>
          </Panel>
        </PanelGrid>
      </div>
    </div>
  )
}
