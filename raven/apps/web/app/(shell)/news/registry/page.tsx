import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { PanelGrid } from '@/components/PanelGrid'
import { MISSING } from '@/lib/format'
import { ARCHIVE_SOURCE, readArchive } from '../_data'

/* 뉴스 › 레지스트리 · 탐사 — **원천을 몇 곳 켜 뒀고, 새로 찾은 집은 어디인가.**
 *
 * 2026-11-09 에 `news/archive`(2,981px 넘침)의 **접힌 원장 둘**이 여기로 왔다
 * ([OWNER] 「**창에서 스크롤하는거 싫은데** … 상단탭에 **양을 늘리면 그만임**」).
 * 접기를 **폈다** — 제 화면에서는 이것이 내용이고, 원장을 「접거나 **다른 화면으로**」가
 * `rules/frontend.md` §세 층의 말이다.
 *
 * ★ **꺼진 원천을 숨기지 않는다.** `sources.yaml` 은 안 되는 곳을 지우지 않고
 *   `enabled: false` + 까닭을 남긴다(「왜 없나를 다음 사람이 다시 알아내지 않도록」).
 *   화면은 **수**만 적는다 — 까닭 글자의 정본은 그 yaml 의 `note` 이고, 2026-11-04 에
 *   화면에서 뺀 43문단이 그것이다(화면이 yaml 을 다시 적고 있었을 뿐이다).
 * ★ **빈 판정 칸은 「아직 판정 안 함」이고 통과가 아니다** — 글자로 가른다.
 * ★ 인용·점수는 **수준**이라 색을 입히지 않는다.
 */

export const dynamic = 'force-dynamic'

export default async function NewsRegistryPage() {
  const a = readArchive()

  if (!a) {
    return (
      <Panel title="뉴스 › 레지스트리 · 탐사" status="empty">
        <EmptyState
          kind="source-down"
          what="원천 레지스트리 · 탐사"
          source={ARCHIVE_SOURCE}
          detail="python scripts/dump_news.py --write"
        />
      </Panel>
    )
  }

  return (
    <PanelGrid rows={2}>
      {/* ── 레지스트리 ─────────────────────────────────────────────────────── */}
      <Panel
        title="레지스트리 — 켜진 것과 꺼진 것"
        source={`${a.registry.file} · ${a.registry.rows}곳(켜짐 ${a.registry.enabled} · 꺼짐 ${a.registry.disabled})`}
        status="partial"
      >
        <div className="grid grid-cols-2 gap-3">
          <table className="sr-table">
            <thead>
              <tr>
                <th>범주</th>
                <th className="sr-num">등록</th>
                <th className="sr-num">켜짐</th>
              </tr>
            </thead>
            <tbody>
              {a.registry.byCategory.map((r) => (
                <tr key={r.id}>
                  <td>{r.id}</td>
                  <td className="sr-num">{r.rows}</td>
                  <td className="sr-num">{r.enabled}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <table className="sr-table">
            <thead>
              <tr>
                <th>읽는 방법</th>
                <th className="sr-num">등록</th>
                <th className="sr-num">켜짐</th>
              </tr>
            </thead>
            <tbody>
              {a.registry.byMethod.map((r) => (
                <tr key={r.id}>
                  <td>{r.id}</td>
                  <td className="sr-num">{r.rows}</td>
                  <td className="sr-num">{r.enabled}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* ── 탐사 ───────────────────────────────────────────────────────────── */}
      <Panel
        title="탐사 — 인용에서 찾아낸 집"
        source={`research.db discovery ${a.discovery.length}행`}
        status={a.discovery.length === 0 ? 'empty' : 'partial'}
      >
        {a.discovery.length === 0 ? (
          <EmptyState kind="no-data" what="탐사한 도메인" source={ARCHIVE_SOURCE} />
        ) : (
          <table className="sr-table">
            <thead>
              <tr>
                <th>도메인</th>
                <th>어디서</th>
                <th className="sr-num">인용</th>
                <th className="sr-num">점수</th>
                <th>판정</th>
                <th>까닭</th>
                <th>찾은 길</th>
                <th className="sr-num">건</th>
                <th>가장 새 글</th>
              </tr>
            </thead>
            <tbody>
              {a.discovery.map((d) => (
                <tr key={d.domain}>
                  <td className="sr-mono">{d.domain}</td>
                  <td className="text-[var(--color-fg-muted)]">{d.via}</td>
                  <td className="sr-num">{d.mentions}</td>
                  <td className="sr-num">{d.score}</td>
                  <td>{d.verdict || '판정 전'}</td>
                  <td className="text-[var(--color-fg-muted)]">{d.reason || MISSING}</td>
                  <td>{d.probe.method || MISSING}</td>
                  <td className="sr-num">{d.probe.items ?? MISSING}</td>
                  <td className="sr-tnum">{d.probe.newest || MISSING}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </PanelGrid>
  )
}
