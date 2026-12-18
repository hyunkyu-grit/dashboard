import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { Z_SPEC, auctionView } from '../_data'
import { MISSING, level, signed, todayStamp } from '@/lib/format'
import { Facts } from '../_parts'

/* 캘린더 › 원화 입찰 — **입찰이 어떻게 됐나.**
 *
 * ── 어디서 왔나 ───────────────────────────────────────────────────────────────
 * 이 라우트는 2026-11-06 에 `cal/events` 로 합쳐지며 **307 되보내기 스텁**이 됐다.
 * 2026-11-09 에 [OWNER] 「**창에서 스크롤하는거 싫은데** … 상단탭이나 좌측탭에 **양을
 * 늘리면 그만임**」으로 **제 화면으로 돌아왔다** — 합친 `cal/events` 가 1440×900 에서
 * 본문 6,994px 을 넘겼고, 그 길이의 대부분이 여기 있던 깊은 역사였다.
 *
 * ⇒ 옛 주소가 **되살아난 것**이라 되보내기가 필요 없다(죽은 주소 0). 주 격자의 「입찰」
 *   칩은 `cal/events` 에 그대로 있다 — 「이번 주 언제」와 「지난 입찰이 어땠나」는 다른
 *   질문이고, 앞의 것만 주 격자에 선다.
 *
 * ── 왜 둘뿐인가 ───────────────────────────────────────────────────────────────
 * 원화 발행·입찰은 **국고채 경쟁입찰**과 **한은 공개시장운영**(통안증권·RP·통안계정)
 * 둘이다. 미 재무부 입찰은 열 열두 개짜리 다른 표라 `cal/ust` 로 나갔다 — 한 줄에 나란히
 * 세우면 둘 다 가로로 구르고, **가로 스크롤 뒤의 열은 없는 열**이다.
 *
 * ⚠ `ScrollRows`(= `ScrollPort`)를 **걷었다.** `Panel` 몸통이 이미 스크롤 상자이고 겹치면
 *   폭 계산이 꼬여 글자가 잘린다(실측 2026-11-09 · `rules/frontend.md` 「창은 안 구른다」).
 *   긴 표는 패널 몸통에서 구른다 — [OWNER 2026-11-03] 「상자 안 스크롤 유지」.
 */

export const dynamic = 'force-dynamic'

export default async function CalAuctionPage() {
  const { iso } = todayStamp()
  const va = auctionView(iso)

  return (
    <PanelGrid rows={2}>
      <Panel
        title="국고채 경쟁입찰 결과"
        source={`ktb_auction.csv · ${va.range.min ?? MISSING} ~ ${va.range.max ?? MISSING} · z: ${Z_SPEC}`}
        status="partial"
      >
        <div className="flex flex-col gap-2">
          <Facts
            items={[
              { k: '전체 행', v: va.counts.rows },
              { k: '경쟁입찰', v: va.counts.competitive },
              { k: '비경쟁인수', v: va.counts.nonComp },
              { k: '교환', v: va.counts.exchange },
              { k: '바이백', v: va.counts.buyback },
              { k: 'z 잰 건', v: va.counts.zScored },
              { k: 'btc_z', v: '응찰률 프록시' },
              { k: 'surprise_std', v: '−btc_z' },
              { k: '민평 · tail', v: '미수집' },
            ]}
          />
          {va.auctions.length === 0 ? (
            <EmptyState
              kind="source-down"
              what="국고채 경쟁입찰"
              source="02_apps/rawdata/data/ktb_auction.csv"
            />
          ) : (
            <table className="sr-table">
              <thead>
                <tr>
                  <th>입찰일</th>
                  <th>테너</th>
                  <th>종목코드</th>
                  <th className="sr-num">입찰 억원</th>
                  <th className="sr-num">응찰 억원</th>
                  <th className="sr-num">낙찰 억원</th>
                  <th className="sr-num">응찰률 %</th>
                  <th className="sr-num">btc_z</th>
                  <th className="sr-num">surprise_std</th>
                  <th className="sr-num">가중평균 %</th>
                  <th className="sr-num">최고낙찰 %</th>
                  <th className="sr-num">부분낙찰 %</th>
                  <th className="sr-num">민평 %</th>
                  <th className="sr-num">tail bp</th>
                </tr>
              </thead>
              <tbody>
                {va.auctions.map((a) => (
                  <tr key={a.id}>
                    <td className="sr-tnum">{a.date}</td>
                    <td>{a.tenor}</td>
                    <td className="sr-mono">{a.code || MISSING}</td>
                    <td className="sr-num">{a.offerEok == null ? MISSING : signed(a.offerEok)}</td>
                    <td className="sr-num">{a.bidEok == null ? MISSING : signed(a.bidEok)}</td>
                    <td className="sr-num">{a.awardEok == null ? MISSING : signed(a.awardEok)}</td>
                    <td className="sr-num">{a.bidRatioPct == null ? MISSING : level(a.bidRatioPct, 1)}</td>
                    <td className="sr-num">
                      <DeltaCell delta={a.btcZ} good="none" digits={2} />
                    </td>
                    <td className="sr-num">
                      <DeltaCell delta={a.surpriseStd} good="none" digits={2} />
                    </td>
                    <td className="sr-num">{a.avgYieldPct == null ? MISSING : level(a.avgYieldPct)}</td>
                    <td className="sr-num">{a.highYieldPct == null ? MISSING : level(a.highYieldPct)}</td>
                    <td className="sr-num">{a.partialPct == null ? MISSING : level(a.partialPct, 1)}</td>
                    <td className="sr-num text-[var(--color-fg-muted)]">
                      {a.mmpYieldPct == null ? MISSING : level(a.mmpYieldPct)}
                    </td>
                    <td className="sr-num text-[var(--color-fg-muted)]">
                      {a.tailVsMmpBp == null ? MISSING : level(a.tailVsMmpBp, 1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Panel>

      <Panel
        title="통안증권 · RP · 통안계정 — 공고와 결과"
        source="omo.csv · omo_pre.csv · 한은 · 미래 행 0"
        status="partial"
      >
        <div className="flex flex-col gap-2">
          <Facts
            items={[
              { k: '결과', v: va.omoCounts.result },
              { k: '공고', v: va.omoCounts.notice },
              { k: '미래 행', v: va.omoCounts.future },
            ]}
          />
          {va.omo.length === 0 ? (
            <EmptyState
              kind="source-down"
              what="통안 · RP 입찰"
              source="02_apps/rawdata/data/omo.csv · omo_pre.csv"
            />
          ) : (
            <table className="sr-table">
              <thead>
                <tr>
                  <th>일자</th>
                  <th>단계</th>
                  <th>구분</th>
                  <th>종목</th>
                  <th className="sr-num">예정 억원</th>
                  <th className="sr-num">응찰 억원</th>
                  <th className="sr-num">낙찰 억원</th>
                  <th className="sr-num">금리 %</th>
                  <th className="sr-num">부분낙찰 %</th>
                  <th className="sr-num">응찰기관</th>
                  <th className="sr-num">입찰시각</th>
                  <th>만기일</th>
                </tr>
              </thead>
              <tbody>
                {va.omo.map((o) => (
                  <tr key={o.id}>
                    <td className="sr-tnum">{o.date}</td>
                    <td>{o.stage}</td>
                    <td>{o.kind}</td>
                    <td>{o.item || MISSING}</td>
                    <td className="sr-num">{o.planEok == null ? MISSING : signed(o.planEok)}</td>
                    <td className="sr-num">{o.bidEok == null ? MISSING : signed(o.bidEok)}</td>
                    <td className="sr-num">{o.awardEok == null ? MISSING : signed(o.awardEok)}</td>
                    <td className="sr-num">{o.ratePct == null ? MISSING : level(o.ratePct)}</td>
                    <td className="sr-num">{o.partialPct == null ? MISSING : level(o.partialPct, 1)}</td>
                    <td className="sr-num">{o.bidders == null ? MISSING : o.bidders}</td>
                    <td className="sr-num">{o.bidTime || MISSING}</td>
                    <td className="sr-tnum">{o.maturity || MISSING}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Panel>
    </PanelGrid>
  )
}
