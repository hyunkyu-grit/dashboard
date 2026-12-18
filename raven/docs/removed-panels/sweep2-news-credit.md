# 화면에서 뺀 글 — 할 일 목록은 버리지 않는다 (레인 2 · 뉴스·크레딧 · 2026-11-03)

`rules/frontend.md` §계보: 「**할 일 목록 자체는 안 버린다.** 화면에서 빼고 **한 자리로 모은다**
— 그래야 `tools/check_gaps.py` 가 셀 대상이 남고, 「0 과 아직 못 잰다를 섞지 않는다」도 지켜진다.
모으는 자리는 오너 결정 전까지 `today/status`(상황판).」 ⇒ **그 화면은 다른 레인 것이라 이
레인은 글을 안 잃는 것까지만 한다.**

[OWNER 2026-11-03] 「색은 우리가 맞고, **건조한 게 낫고**, **계보는 코이핀처럼** 하는 게 낫고,
코이핀이랑 생긴 거를 거의 **카피캣 뜬다고 생각하고 복제**해 주는 게 좋아」

## 코드에 **안 지운 것** — 이 글이 다시 필요할 때 집을 자리

| 무엇 | 어디 | 비고 |
|---|---|---|
| `LIVE_GAPS` · `SENTIMENT_GAPS` | `lib/news.ts` | export 그대로. 화면이 import 를 끊었을 뿐 |
| `ISSUER_GAPS` | `lib/credit.ts` | export 그대로 |
| `credit_curve.json` 의 `absent` | `public/data/credit_curve.json` | 덤프가 계속 싣는다 |
| `news.json` 의 `absent` | `public/data/news.json` | 〃 |

⇒ `today/status` 레인이 할 일은 **이 넷을 한 화면에 모으는 것**이고, 글을 다시 쓰는 것이 아니다.

## 뺀 덩어리 8묶음

### news/live · 원천 + 이 화면이 못 그리는 것 (`LineageRow` 통째)

```tsx
<LineageRow>
        <Panel
          fold
          title="원천"
          source={day ? `수집 ${day.raw.asof}` : undefined}
          status={day ? 'live' : 'empty'}
        >
          <ul className="flex flex-col gap-2">
            <li className="flex min-w-0 flex-col gap-0.5">
              <span className="text-strong sr-mono">{day?.file ?? GLOBAL_SOURCE}</span>
              <span className="text-label text-[var(--color-fg-muted)]">
                {day
                  ? `기사 ${day.raw.items.length} · 피드 ${day.raw.feeds.length} · ${GLOBAL_TASK}`
                  : '못 읽었어요.'}
              </span>
            </li>
            <li className="flex min-w-0 flex-col gap-0.5">
              <span className="text-strong sr-mono">
                imx-brief/data/{day?.stamp ?? '<YYYYMMDD>'}/global_ko.json
              </span>
              <span className="text-label text-[var(--color-fg-muted)]">
                {day
                  ? day.koMissing
                    ? '파일이 없어요 — 이 날은 번역을 한 적이 없어요.'
                    : `번역 캐시 ${Object.keys(day.ko).length}건 · 열쇠는 기사 id(정규화 링크 해시) · 렌더에 모델 호출 0`
                  : '못 읽었어요.'}
              </span>
            </li>
            <li className="flex min-w-0 flex-col gap-0.5">
              <span className="text-strong sr-mono">{ARCHIVE_SOURCE}</span>
              <span className="text-label text-[var(--color-fg-muted)]">
                {archive
                  ? `research.db ${archive.items.rows}행 · 원천 ${archive.sources.length} · ${ARCHIVE_TASK}`
                  : '못 읽었어요.'}
              </span>
            </li>
          </ul>
        </Panel>

        <Panel fold title="이 화면이 못 그리는 것" status="empty">
          <Gaps items={LIVE_GAPS} />
        </Panel>
      </LineageRow>
```

### news/archive · 원천(`Sources` 셋) + 이 화면이 못 그리는 것

```tsx
<Panel fold title="원천" source={`덤프 ${a.generated}`}>
          <Sources
            items={[
              {
                id: 'db',
                file: a.db.file,
                rows: a.items.rows,
                range: `${a.items.publishedMin} ~ ${a.items.publishedMax}`,
                note: `SQLite · ${a.db.bytes.toLocaleString('ko-KR')}B · 표 ${a.db.tables.length}. Next 가 못 읽어서 scripts/dump_news.py 가 읽기 전용으로 열어 옮겨 적어요.`,
              },
              {
                id: 'yaml',
                file: a.registry.file,
                rows: a.registry.rows,
                range: null,
                note: `켜짐 ${a.registry.enabled} · 꺼짐 ${a.registry.disabled}. 안 되는 곳을 지우지 않고 까닭을 남겨요.`,
              },
              {
                id: 'dump',
                file: ARCHIVE_SOURCE,
                rows: a.rows.length,
                range: null,
                note: `schema ${a.schema} · 기준일 ${a.today} · 대사 어긋남 ${a.mismatch.length}`,
              },
            ]}
          />
        </Panel>

        <Panel fold title="이 화면이 못 그리는 것" status="empty">
          <Gaps items={[...a.absent, ...EXTRA_GAPS]} />
        </Panel>
```

### news/archive · `EXTRA_GAPS` — 브리프 본문 · 판정 끝난 레인 아카이브

```tsx
const EXTRA_GAPS = [
  {
    id: 'brief-text',
    label: '지난 아침 브리프 본문',
    reason:
      '브리프를 읽고 조각으로 쪼개는 자리는 `lib/today.ts` 하나예요(「오늘」 탭). ' +
      '같은 글을 두 곳에서 읽으면 한 곳이 반드시 낡으므로, 여기서는 날짜별로 「있나 없나」만 세요.',
  },
  {
    id: 'lane-index',
    label: '판정 끝난 레인 아카이브',
    reason:
      '`lib/ia.ts` 가 적은 「아카이브 인덱스 4장」은 세션 메모' +
      '(`~/.claude/projects/C--Users-<user>/memory`)에 있고 이 리포 밖이에요. ' +
      '어댑터가 아직 없어서 건수도 못 세요.',
  },
]
```

### news/sentiment · 설명 문단 둘 + 원천 + 이 화면이 못 그리는 것

```tsx
<Note>
            어느 나라 경제지든 미국을 씁니다. 그래서 피드의 나라로 「그 나라 뉴스」를 고르면
            독일 칸에 일본은행이 섭니다. 아래는 그 재배치를 수로 본 것이고, 주제 표지가
            없는 기사는 옮기지 않습니다 — 틀리게 옮기는 것보다 안 옮기는 쪽이 쌉니다.
            </Note>


====

          <Note>
            점수를 지어내 채우지 않습니다. 목업에서 한 번 겪었습니다 — 손으로 찍은 곡선은
            눈이 먼저 알아채고, 알아채지 못한 수는 자료로 읽힙니다. 아래 패널들은 모델 없이
            세어지는 것만 담았습니다.
          </Note>


====

        <Panel fold title="원천" source={day ? `수집 ${day.raw.asof}` : undefined}>
          <ul className="flex flex-col gap-2">
            <li className="flex min-w-0 flex-col gap-0.5">
              <span className="text-strong sr-mono">{day?.file ?? GLOBAL_SOURCE}</span>
              <span className="text-label text-[var(--color-fg-muted)]">
                {day
                  ? `기사 ${items.length} · 수집물 있는 날 ${have.length} · ${GLOBAL_TASK}`
                  : '못 읽었어요.'}
              </span>
            </li>
            <li className="flex min-w-0 flex-col gap-0.5">
              <span className="text-strong sr-mono">{ARCHIVE_SOURCE}</span>
              <span className="text-label text-[var(--color-fg-muted)]">
                {archive
                  ? `글 ${archive.items.rows} · 범주 ${archive.categories.length} · 태그 ${archive.tags.length}`
                  : '못 읽었어요.'}
              </span>
            </li>
          </ul>
        </Panel>

        <Panel fold title="이 화면이 못 그리는 것" status="empty">
          <Gaps items={SENTIMENT_GAPS} />
        </Panel>
```

### credit/curve · 원천(`Sources` 둘) + 이 화면이 못 그리는 것

```tsx
<LineageRow>
        <Panel fold title="원천" source={dump ? `덤프 ${dump.generated}` : undefined}>
          <Sources
            items={[
              ...(dump?.sources.map((s) => ({
                id: s.id,
                file: s.file,
                rows: s.rows,
                range: s.range,
                note: s.note,
              })) ?? [
                {
                  id: 'credit_matrix',
                  file: '<dbname>.credit_matrix',
                  rows: null,
                  range: null,
                  note: `덤프(${CURVE_DUMP})를 못 읽어서 행 수를 못 세요. ${CURVE_DUMP_SCRIPT} --write 를 돌려야 해요.`,
                },
              ]),
              {
                id: 'creditdts',
                file: 'sauron-v2 :8200 /api/lab/creditdts',
                rows: dts?.items.length ?? null,
                range: dts ? `${dts.asof} · 표본 ${dts.days}일 · 창 ${dts.window}일` : null,
                note: dts
                  ? `섹터 ${new Set(dts.items.map((i) => i.sector)).size}개 × 테너 ` +
                    `${new Set(dts.items.map((i) => i.tenor)).size}개 = ${dts.items.length}칸. ` +
                    `z 와 순위를 레거시가 내고 이 화면은 적기만 해요. 국고·통안은 분자에서 ` +
                    `빠져요 — 국고 대비 스프레드의 기준이라서요.`
                  : '닿지 못했어요. 0 이 아니라 모르는 거예요.',
              },
            ]}
          />
        </Panel>

        <Panel fold title="이 화면이 못 그리는 것" status="empty">
          <Gaps
            items={[
              ...(dump?.absent ?? []),
              {
                id: 'dts-vs-matrix',
                label: 'DTS 와 커브를 한 표에 합치기',
                reason:
                  'DTS 는 섹터 10 × 테너 12(3M~20Y)이고 커브는 종별 12 × 테너 13(3M~30Y)이라 ' +
                  '축이 어긋나요. 국고·통안은 DTS 에 없고, 30Y 는 커브에만 있어요. 합치면 ' +
                  '빈 칸이 「0」으로 읽혀요 — 두 표로 둬요.',
              },
            ]}
          />
        </Panel>
      </LineageRow>
```

### credit/issuer · 이 화면을 세우려면 먼저 할 일 + 설명 문단 둘

```tsx
<Panel span={1} title="이 화면을 세우려면 먼저 할 일" status="empty">
        <Gaps items={ISSUER_GAPS} />
      </Panel>


====

          <Note>
            키는 리포 밖이 아니라 `02_apps/rawdata/.env` 에 있고 그 파일은 BOM 이 있어서
            utf-8-sig 로 읽어야 해요. 인자 이름이 끝점마다 달라요 — 틀리게 보내면 status
            100 에 빠진 이름이 글자로 와요. 그래서 문서보다 응답이 먼저 가르쳐 줘요.
          </Note>


====

          <Note>
            cprndNrdmpBlce 의 만기벽 일곱 칸이 yy1_below(1년 이하) · yy1_excess_yy2_below ·
            yy2_excess_yy3_below · yy3_excess_yy4_below · yy4_excess_yy5_below ·
            yy5_excess_yy10_below · yy10_excess 이고 sm 이 합계예요. 금액은 숫자가 아니라
            쉼표가 든 글자로 오고, 빈 칸은 0 이 아니라 「-」로 와요 — 그 둘을 섞으면 만기벽에
            없는 막대가 서요. detScritsIsuAcmslt 는 마지막 행이 isu_cmpny 가 「합 계」인
            총계 행이라 자료 행과 섞여 와요.
          </Note>
```

### credit/_parts · `Gaps` · `Sources` 부품 — 쓰는 화면이 없어져 지웠다

```tsx
/* ══ 원천 ═════════════════════════════════════════════════════════════════════ */
export type CreditSource = {
  id: string
  file: string
  /** 실제로 센 행 수. 못 읽었으면 `null`(0 이 아니다). */
  rows: number | null
  range: string | null
  /** 되는 것과 안 되는 것. 이 탭에서는 **비울 수 없다**(머리말 ⚠). */
  note: string
}

export function Sources({ items }: { items: readonly CreditSource[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {items.map((s) => (
        <li key={s.id} className="flex flex-col gap-0.5">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-strong sr-mono">{s.file}</span>
            <span className="text-label text-[var(--color-fg-muted)]">
              {s.rows == null ? '행 ·' : `행 ${s.rows.toLocaleString('ko-KR')}`}
              {s.range ? ` · ${s.range}` : ''}
            </span>
          </div>
          <div className="text-label text-[var(--color-fg-secondary)]">{s.note}</div>
        </li>
      ))}
    </ul>
  )
}

/* ══ 못 그리는 것 ═════════════════════════════════════════════════════════════
 * 그냥 빈 칸으로 두면 읽는 사람이 「0」 또는 「없음」으로 읽는다 — 그게 이 목록의 이유 전부다.
 */
export function Gaps({
  items,
}: {
  items: readonly { id: string; label: string; reason: string }[]
}) {
  return (
    <ul className="flex flex-col gap-2">
      {items.map((a) => (
        <li key={a.id}>
          <div className="text-strong">{a.label}</div>
          <div className="text-label text-[var(--color-fg-secondary)]">{a.reason}</div>
        </li>
      ))}
    </ul>
  )
}
```

### credit/issuer · `lib/credit.ts::ISSUER_PROBES` 의 `result` 넷 — 건조하게 줄인 **원문**

화면에서 **지운 것이 아니라 줄였다.** 사라진 사실(발행사별 status · 신한카드 013 · 「합 계」 행이 자료 행과 섞여 와 세면 두 번 들어간다 · 사전 붙이기가 첫 일)은 전부 `lib/credit.ts` 의 **주석**으로 내려갔다. 원문은 아래.

```tsx
  {
    id: 'bdRs',
    result:
      '발행사 다섯(삼성전자·삼성카드·신한카드·현대캐피탈·한국전력공사) × 2020-01-01~2026-11-02 ' +
      '창에서 행이 하나도 안 왔어요. 삼성카드·현대캐피탈은 status 000(정상)에 list 0건이고 ' +
      '나머지 셋은 013(조회된 데이타가 없습니다). 즉 「성공처럼 보이는 실패」가 섞여 있어요 — ' +
      'status 만 보면 통과로 읽혀요. 발행계획을 이 끝점으로는 못 지어요.',
  },
  {
    id: 'cprndNrdmpBlce',
    result:
      '만기벽이 여기 있어요. 한 (발행사, 연도, 보고서)마다 3행(공모·사모·합계)이고 ' +
      '삼성전자·삼성카드·현대캐피탈·한국전력공사가 2024·2025 × 11011·11014 에서 전부 ' +
      'status 000 · 3행이에요. 신한카드는 넷 다 013 이라 발행사마다 있고 없고가 갈려요. ' +
      '금액은 쉼표가 든 글자이고 빈 칸은 0 이 아니라 「-」 로 와요.',
  },
  {
    id: 'detScritsIsuAcmslt',
    result:
      '채무증권 발행실적이에요. 삼성전자 2025·11011 에서 2행. 마지막 행이 isu_cmpny 가 ' +
      '「합 계」인 총계 행이라 자료 행과 섞여 와요 — 세면 한 건이 두 번 들어가요. ' +
      'evl_grad_instt·mngt_cmpny 안에 줄바꿈이 들어 있어요.',
  },
  {
    id: 'corpCode',
    result:
      'zip 3,632,941바이트 · 안에 CORPCODE.xml 하나 · 28,867,377글자 · ' +
      '법인 119,879건이에요. 세 끝점이 전부 corp_code 를 요구하므로 이 사전이 먼저 ' +
      '필요해요. 호가 책의 종목명(「엔에이치농협캐피탈223-3」)에서 법인명을 뽑아 이 ' +
      '11만9천건에 붙이는 일이 이 화면의 첫 일이고, 아직 안 했어요.',
  },
```
