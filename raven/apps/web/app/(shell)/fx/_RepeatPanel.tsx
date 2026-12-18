import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { MISSING, signed, level } from '@/lib/format'
import type { RepeatWatch } from '@/lib/fx'

/* 「직전과 같은 값」 원장 — FX 화면과 원자재 화면이 **같이 쓴다.**
 *
 * 왜 `app/(shell)/fx/` 안에 있나: `components/` 는 이 세션의 소유가 아니다. 두 화면에
 * 복사해 두면 **갈리는데 아무도 모른다**(`guards/_source.ts` 머리가 적어 둔 바로 그 병).
 * 라우트 폴더 안의 `_` 파일은 Next 가 화면으로 안 세고 `check_routes.py` 도 `page.tsx` 만
 * 세므로 안전하다. 쓰는 곳이 세 화면을 넘으면 그때 `components/` 로 올린다.
 *
 * ── 왜 이 원장이 있나 ───────────────────────────────────────────────────────────
 * 실측(2026-11-03): 2026-11-02 은 월요일이고 직전 거래일이 금요일(10-30)인데 원자재 22 중
 * **9개**(LME 여섯 · 옥수수 · BDI · 유조선운임), 통화 27 중 **2개**(브라질 · 필리핀)가
 * 금요일 값과 **한 자리도 안 다르다.** 평소 중복 비율은 1.2~5.6% 라 오늘이 평소와 다른
 * 날이고, 같은 날 BCOM 은 143.69 → 138.03 으로 움직였으니 창고가 통째로 끌어온 것도 아니다.
 *   ⇒ 그 계열의 「전 영업일 0.00」을 「안 움직였다」로 읽으면 틀린다.
 *
 * ★ **까닭을 적지 않는다.** 끌어온 값인지 참으로 안 움직인 값인지 이 자료만으로는 못
 *   가른다(페그된 달러홍콩은 평소에도 자주 같다). 그래서 ① 오늘 같은가 ② 평소 얼마나
 *   그런가 **둘을 수로** 보이고 판정은 읽는 사람이 한다. 캐논 「까닭을 추측해 적지 않는다」.
 */
export function RepeatPanel({ watch, what }: { watch: RepeatWatch; what: string }) {
  return (
    <Panel
      fold
      title={`${what} — 직전과 값이 같은 계열 ${signed(watch.sameAsPrev)} / ${signed(watch.checked)}`}
      source={`${watch.asof ?? ''} 기준`}
      status={watch.rare.length > 0 ? 'partial' : 'live'}
    >
      {watch.rare.length === 0 ? (
        <EmptyState
          kind="no-data"
          what="평소와 다르게 직전과 같은 값인 계열"
          detail={`직전과 같은 값 ${watch.sameAsPrev}개 전부 평소에도 자주 같은 계열 — 그 0.00 은 안 움직인 것.`}
        />
      ) : (
        <table className="sr-table">
          <thead>
            <tr>
              <th>계열</th>
              <th className="sr-mono">티커</th>
              <th>직전 거래일</th>
              <th>이 날</th>
              <th className="sr-num">두 날의 값</th>
              <th className="sr-num">평소 중복 비율 (%)</th>
            </tr>
          </thead>
          <tbody>
            {watch.rare.map((r) => (
              <tr key={r.ticker}>
                <td>{r.label}</td>
                <td className="sr-mono text-label">{r.ticker}</td>
                <td className="sr-tnum">{r.prevAt ?? MISSING}</td>
                <td className="sr-tnum">{r.asof ?? MISSING}</td>
                {/* 수준은 잉크다 — 색을 입히지 않는다 */}
                <td className="sr-num">{level(r.now, 4)}</td>
                <td className="sr-num">
                  {r.repeatRate == null ? MISSING : level(r.repeatRate * 100, 1)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
        평소 중복 비율 {level(watch.rareThreshold * 100, 0)}% 밑인 계열만 · 문턱은 판정이 아니라 자리
      </p>
    </Panel>
  )
}
