import { DeltaCell } from '@/components/DeltaCell'

/* 토큰 견본 — 단계 0 의 「눈으로 본다」.
 *
 * 수를 믿지 않고 **그려서** 본다. 가드는 글자를 읽을 뿐이라 16px SVG·반투명 틴트·배율 같은 것을
 * 못 본다(캐논 「그려 봐야 아는 것」). 이 장이 measure 하네스의 첫 과녁이기도 하다.
 *
 * 여기 있는 수는 전부 토큰에서 온다. 날 치수를 쓰지 않는다 — 쓰면 이 장이 거짓말이 된다.
 */

const TYPE = [
  ['display', '32 / 36', 'text-display'],
  ['stat-lg', '24 / 28', 'text-stat-lg'],
  ['stat', '16 / 20', 'text-stat'],
  ['title', '14 / 18', 'text-title'],
  ['strong', '12 / 16 · 600', 'text-strong'],
  ['body', '12 / 16', 'text-body'],
  ['label', '11 / 14', 'text-label'],
  ['legal', '10 / 14 · 500', 'text-legal'],
  ['micro', '9 / 12 · 500', 'text-micro'],
] as const

const SPACING = ['0', '0.5', '1', '1.5', '2', '3', '4'] as const
const ROWS = [
  ['head', '40', '패널 머리'],
  ['control', '32', '컨트롤 등고'],
  ['pick', '26', '고를 수 있는 행'],
  ['body', '22', '읽기만 하는 행'],
  ['colhead', '20', '표 머리'],
  ['grid', '18', '격자 칸'],
] as const

/** 표 견본 — 방향색이 실제로 앉는 자리를 그대로 만든다. */
const QUOTES = [
  { code: '국고03000-3909', tenor: '10Y', level: '3.187', chg: -2.1, mp: '3.185' },
  { code: '국고02750-2812', tenor: '3Y', level: '2.612', chg: -1.4, mp: '2.610' },
  { code: '통안02500-2709', tenor: '2Y', level: '2.598', chg: 0, mp: '2.598' },
  { code: '국고03250-5503', tenor: '30Y', level: '3.281', chg: 0.7, mp: '3.279' },
  { code: '국고02875-3006', tenor: '5Y', level: '2.784', chg: 1.3, mp: '2.781' },
] as const

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-panel border border-[var(--color-hairline)] bg-card">
      <header className="flex h-(--row-head) items-center border-b border-[var(--color-hairline)] px-3">
        <h2 className="text-strong">{title}</h2>
      </header>
      <div className="p-3">{children}</div>
    </section>
  )
}

export default function TokenSheet() {
  return (
    <main className="mx-auto flex max-w-[1152px] flex-col gap-3 p-4">
      <header className="flex h-(--row-head) items-center gap-3">
        <h1 className="text-title">Argus 토큰 견본</h1>
        <span className="text-label text-[var(--color-fg-muted)]">
          단계 0 · 값의 정본은 theme/direction.css 와 app/globals.css
        </span>
      </header>

      <Panel title="방향색 — 변화분에만">
        <table className="sr-table sr-table-pick">
          <thead>
            <tr>
              <th>종목</th>
              <th>만기</th>
              <th className="sr-num">민평</th>
              <th className="sr-num">레벨</th>
              <th className="sr-num">전일</th>
            </tr>
          </thead>
          <tbody>
            {QUOTES.map((q, i) => (
              <tr key={q.code} aria-current={i === 1 ? 'true' : undefined}>
                <td>{q.code}</td>
                <td>{q.tenor}</td>
                {/* 레벨은 잉크다. 수준에는 색을 입히지 않는다 — 색은 «변화»의 것이다. */}
                <td className="sr-num">{q.mp}</td>
                <td className="sr-num">{q.level}</td>
                <td className="sr-num">
                  <DeltaCell delta={q.chg} good="down" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-label mt-2 text-[var(--color-fg-muted)]">
          둘째 행은 고른 행(aria-current)이다 — 틴트가 그 위에 앉아도 대비가 남는지 본다.
          줄무늬는 두지 않는다. 호버·선택이 있는 표에서 줄무늬는 둘을 가린다.
        </p>
      </Panel>

      <Panel title="타이포 — 아홉 칸">
        <div className="flex flex-col gap-1">
          {TYPE.map(([name, spec, cls]) => (
            <div key={name} className="flex items-baseline gap-3">
              <span className="text-label w-20 shrink-0 text-[var(--color-fg-muted)]">
                {name}
              </span>
              <span className="text-micro w-24 shrink-0 text-[var(--color-fg-muted)]">
                {spec}
              </span>
              <span className={cls}>국고채 3년 2.612 가나다 ABC 0123</span>
            </div>
          ))}
        </div>
      </Panel>

      <div className="grid grid-cols-2 gap-3">
        <Panel title="간격 — 일곱뿐">
          <div className="flex flex-col gap-1">
            {SPACING.map((s) => (
              <div key={s} className="flex items-center gap-2">
                <span className="text-label w-12 text-[var(--color-fg-muted)]">{s}</span>
                <span
                  className="h-1 bg-[var(--color-accent)]"
                  style={{ width: `var(--spacing-${s})` }}
                />
              </div>
            ))}
          </div>
          <p className="text-label mt-2 text-[var(--color-fg-muted)]">
            Tailwind 기본 스케일은 지워 뒀다. 램프 밖 유틸은 존재하지 않아서 못 쓴다.
          </p>
        </Panel>

        <Panel title="세로 눈금 — 여섯뿐">
          <div className="flex flex-col gap-1">
            {ROWS.map(([name, px, what]) => (
              <div
                key={name}
                className="flex items-center gap-2 bg-[var(--color-surface-2)] px-2"
                style={{ height: `var(--row-${name})` }}
              >
                <span className="text-label w-16 text-[var(--color-fg-muted)]">{px}px</span>
                <span className="text-body">{what}</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <Panel title="브랜드 — 구조에만, 수에는 쓰지 않는다">
        <div className="flex flex-wrap gap-2">
          {[
            ['navy', '--color-rail'],
            ['accent', '--color-accent'],
            ['accent-wash', '--color-accent-wash'],
            ['rail', '--color-rail'],
            ['rail-fg-muted', '--color-rail-fg-muted'],
            ['hairline', '--color-hairline'],
          ].map(([name, v]) => (
            <div key={name} className="flex items-center gap-1.5">
              <span
                className="rounded-control h-4 w-4 border border-[var(--color-hairline)]"
                style={{ background: `var(${v})` }}
              />
              <span className="text-label">{name}</span>
            </div>
          ))}
        </div>
        <p className="text-label mt-2 border-l-2 border-[var(--color-accent)] bg-[var(--color-accent-wash)] px-2 py-1">
          골드는 포인트 하나다 — 선택·포커스·콜아웃. 이 상자가 그 콜아웃이고, 한 화면에 여럿 두지 않는다.
        </p>
      </Panel>
    </main>
  )
}
