import { CMDTY_SOURCE, CmdtyGroupPanel, readCmdty } from '../_CmdtyGroup'
import { DeltaCell } from '@/components/DeltaCell'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { signed, level } from '@/lib/format'
import {
  badge,
  eokWon,
  FX_GOOD,
  GOOD,
  MACRO_FX_SOURCE,
  pickSources,
  readMacroFx,
  stalest,
  statusOf,
} from '@/lib/data'

/* FX · 원자재 › 금 — **「금이 어디 있고 두 금이 같은 금인가」 한 질문.**
 *
 * ★ 2026-11-09 — `fx/commodity` 에서 갈라 나왔다([OWNER] 「창에서 스크롤하는거 싫은데 …
 *   상단탭에 양을 늘리면 그만임」). **지운 패널 0** — 세 패널이 한 질문의 세 토막이다.
 *
 * ── 두 창고를 섞지 않는다 ────────────────────────────────────────────────────────
 *   KRX  국내 야간 포함 거래대금 · 원/그램 · 월물이 있다
 *   bbg  글로벌 종가 · 달러/트로이온스 · 연결 선물 1번물
 * 기준일도 단위도 다르다 ⇒ **패널을 따로** 두고, 둘이 정말 같은 금인지는 「금 대사」가
 * 환산해 수로 보인다(잔차는 쪼개지 않는다 — 까닭을 모른다).
 *
 * ── 색 ─────────────────────────────────────────────────────────────────────────
 * 금 칸은 전부 색이 없다. 앞 판은 KRX 금에 `GOOD.price`('up')를 걸고 「가격이 오르면
 * 보유자에게 좋다」고 적어 뒀는데 **우리는 금을 들고 있지 않다.** 무엇보다 한 화면에서
 * KRX 금이 초록이고 COMEX 금이 무채색이면 **둘 중 하나는 거짓**이다.
 */

export const dynamic = 'force-dynamic'

export default function FxGoldPage() {
  const view = readCmdty()
  const mfx = readMacroFx()

  if (view === null) {
    return (
      <Panel title="FX · 원자재 › 금" status="empty">
        <EmptyState
          kind="source-down"
          what="귀금속 종가 · 금 대사 · KRX 금 선물"
          source={CMDTY_SOURCE}
          detail="python scripts/dump_fx_bbg.py --write"
        />
      </Panel>
    )
  }

  const gold = view.d.gold
  const krxGold = mfx?.commodity.gold ?? null
  const krxSrc = mfx ? pickSources(mfx.sources, ['krx_fut']) : []

  return (
    <PanelGrid rows={2}>
      <CmdtyGroupPanel view={view} id="precious" />

      <Panel
        span={1}
        title="금 대사 — KRX ↔ COMEX"
        source={gold ? `${gold.date} 두 쪽 같은 날` : '겹치는 날 없음 — 대사 미산출'}
        status={gold ? 'live' : 'empty'}
      >
        {!gold ? (
          <EmptyState
            kind="no-data"
            what="두 쪽이 같은 날에 다 있는 날"
            source="krx_fut.parquet × bbg GC1 Comdty × bbg USDKRW Curncy"
            detail="KRX 기준일과 블룸버그 기준일이 안 겹치면 환산이 두 날을 섞는다 — 수를 내지 않는다."
          />
        ) : (
          <>
            <table className="sr-table">
              <thead>
                <tr>
                  <th>쪽</th>
                  <th className="sr-num">수</th>
                  <th>단위</th>
                  <th>근거</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>COMEX 금</td>
                  <td className="sr-num">{level(gold.gc1, 1)}</td>
                  <td className="text-label text-[var(--color-fg-muted)]">{gold.gc1Unit}</td>
                  <td className="sr-mono text-label">GC1 Comdty</td>
                </tr>
                <tr>
                  <td>달러원 (서울 종가)</td>
                  <td className="sr-num">{level(gold.usdkrw, 2)}</td>
                  <td className="text-label text-[var(--color-fg-muted)]">원/달러</td>
                  <td className="sr-mono text-label">USDKRW Curncy</td>
                </tr>
                <tr>
                  <td>그램 환산</td>
                  <td className="sr-num">{signed(gold.implied, 1)}</td>
                  <td className="text-label text-[var(--color-fg-muted)]">원/그램</td>
                  <td className="text-label text-[var(--color-fg-muted)]">
                    금 × 달러원 ÷ {gold.gPerOz}
                  </td>
                </tr>
                <tr>
                  <td>KRX 금 선물</td>
                  <td className="sr-num">{signed(gold.krxClose, 1)}</td>
                  <td className="text-label text-[var(--color-fg-muted)]">{gold.krxUnit}</td>
                  <td className="text-label text-[var(--color-fg-muted)]">{gold.krxContract}</td>
                </tr>
                <tr>
                  <td>잔차 (KRX − 환산)</td>
                  <td className="sr-num">{signed(gold.residual, 1)}</td>
                  <td className="text-label text-[var(--color-fg-muted)]">원/그램</td>
                  {/* 잔차는 「우리에게 좋은」 양이 아니다 — 쪼개지도 칠하지도 않는다.
                      수가 아니라 글자가 먼저 와야 이 칸이 「근거」 열이라는 걸 안 깬다. */}
                  <td className="text-label text-[var(--color-fg-muted)]">
                    환산 대비 <DeltaCell delta={gold.residualPct} good={FX_GOOD} digits={2} /> %
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
              환산 = COMEX 금 × 달러원 ÷ {gold.gPerOz} · 잔차는 안 쪼갬
            </p>
          </>
        )}
      </Panel>

      <Panel
        span={2}
        title="KRX 금 선물 — 국내 거래대금 (다른 창고)"
        source={
          krxGold ? badge(stalest(krxSrc), `${krxGold.asof} 정규장 · 원/그램`) : MACRO_FX_SOURCE
        }
        status={krxGold ? statusOf(stalest(krxSrc)?.level) : 'empty'}
      >
        {!krxGold || krxGold.rows.length === 0 ? (
          <EmptyState
            kind="no-data"
            what="그날 금 선물 행"
            source="krx_fut.parquet (PROD_NM = 금 선물)"
            detail="python scripts/dump_macro_fx.py --write · macro_fx.json"
          />
        ) : (
          <table className="sr-table">
            <thead>
              <tr>
                <th>상품</th>
                <th>대표 월물</th>
                <th className="sr-num">{`종가 (${krxGold.unit})`}</th>
                <th className="sr-num">전일 (%)</th>
                <th className="sr-num">거래량 (계약)</th>
                <th className="sr-num">거래대금 (억원)</th>
                <th className="sr-num">미결제 (계약)</th>
                <th className="sr-num">월물 수</th>
              </tr>
            </thead>
            <tbody>
              {krxGold.rows.map((r) => (
                <tr key={r.name}>
                  <td>{r.name}</td>
                  <td className="text-label">{r.contract}</td>
                  <td className="sr-num">{level(r.close, 2)}</td>
                  {/* COMEX 금과 같은 양이므로 같은 색 규칙을 쓴다 — 둘 다 색이 없다 */}
                  <td className="sr-num">
                    <DeltaCell delta={r.chgPct} good={GOOD.unknown} digits={2} />
                  </td>
                  <td className="sr-num">{signed(r.volume)}</td>
                  <td className="sr-num">{signed(eokWon(r.size), 1)}</td>
                  <td className="sr-num">{signed(r.openInterest)}</td>
                  <td className="sr-num">{signed(r.months)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
          국내 거래대금 · 원/그램 · 기준일이 글로벌 표와 다름 · 대표 월물 = 그날 거래대금 최대
          월물 · 거래대금 0 인 월물은 합에만 들고 종가 칸에는 안 섬(0 아니라 없음)
        </p>
      </Panel>
    </PanelGrid>
  )
}
