# 화면에서 뺀 글 — 할 일 목록은 버리지 않는다 (레인 1 · sweep1 · 2026-11-03)

`rules/frontend.md` §「계보 — 화면에서 뺀다」: 「**할 일 목록 자체는 안 버린다.** 화면에서 빼고
**한 자리로 모은다** — 그래야 `tools/check_gaps.py` 가 셀 대상이 남고, 「0 과 아직 못 잰다를
섞지 않는다」도 지켜진다. 모으는 자리는 오너 결정 전까지 `today/status`(상황판)로 둔다.」

형식은 앞 레인(`scratchpad/laneB/gaps_moved.md`)과 같다 — **화면 이름 · 제목 · 본문 그대로.**
아래 조각은 전부 **2026-11-03 레인 1 작업 직전의 원문**이고, 원본 파일 사본은
`scratchpad/sweep1/before_src/` 에 통째로 있다(줄 번호가 그 사본 기준이다).

★ 지운 패널 세 종류 — 「이 화면이 못 그리는 것」·「원천」·「올 자료(스키마)」 — 에 더해
  같은 성격의 둘을 같이 뺐다: 「먼저 가려야 하는 것/했던 것」(= 블로커 목록)과
  「N 표 원장」(= 원천 메타 표). 코이핀 어느 화면에도 그 칸이 없다.
★ **남긴 것**: 「대사」 패널(대차 · 체결) · 「대분류별」 · 「맞추지 못한 것」 표.
  그건 계보가 아니라 **같은 수를 두 번 센 것**이고, `flow/intraday`(앞 레인)도 같은 까닭으로
  두 원천 대사를 남겼다. 「무엇이 원천인가」는 계보고 「우리 셈이 원천과 맞나」는 내용이다.

★ 동적인 것 둘은 여기 글로 안 옮겼다 — **덤프가 들고 있고 화면만 안 그린다**:
  · `d.absent[]`(「이 화면이 못 그리는 것」의 항목) — 다섯 화면 전부. 메타 줄의 `미수집 N` 이 그 수를 센다.
  · `d.unmatched[].reason`(체결의 못 맞춤 까닭) — 표의 건·비중 열이 남아 있다.
  둘 다 `public/data/flow_*.json`·`fills.json` 안에 그대로 있으므로 `today/status` 는 **화면이 아니라
  그 파일에서** 읽어 와야 한다. 여기 글을 베껴 두면 수가 두 자리에서 갈린다.

★ `app/(shell)/flow/_schema.tsx` 는 **지웠다**(세 화면의 「올 자료(스키마)」 패널만 쓰던 파일).
  실측 스키마 원장 전문은 `before_src/_schema.tsx` 에 그대로 있다.


## flow/daily (수급 › 일별 수급)

### 테너 표 밑 설명 문단

`before_src/daily.tsx` 238~242행

```tsx
        <p className="text-label pt-2 text-[var(--color-fg-secondary)]">
          순매수 칸은 11분류를 더한 수이고 원천 총거래는 원천이 제 손으로 적은 수입니다. 원천
          반올림 탓에 몇 칸이 1~2 다릅니다 — 색은 결론인 왼쪽 칸에만 입히고 대사 칸은 잉크로
          둡니다.
        </p>
```

### LineageRow — 「이 화면이 못 그리는 것」 + 「원천」

`before_src/daily.tsx` 286~345행

```tsx
      <LineageRow>
        <Panel fold title="이 화면이 못 그리는 것" status="empty">
          {d.absent.length === 0 ? (
            <EmptyState kind="no-data" what="빠진 자료 없음" />
          ) : (
            <ul className="flex flex-col gap-2">
              {d.absent.map((a) => (
                <li key={a.id}>
                  <div className="text-strong">{a.label}</div>
                  <div className="text-label text-[var(--color-fg-secondary)]">{a.reason}</div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel fold title="원천" source={FLOW_DAILY_FILE} status={status}>
          <table className="sr-table">
            <thead>
              <tr>
                <th>항목</th>
                <th className="sr-num">값</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>표</td>
                <td className="sr-num sr-mono">{source.table}</td>
              </tr>
              <tr>
                <td>행</td>
                <td className="sr-num">{accounting(source.rows)}</td>
              </tr>
              <tr>
                <td>기준일</td>
                <td className="sr-num">{accounting(source.dates)}</td>
              </tr>
              <tr>
                <td>표준코드</td>
                <td className="sr-num">{accounting(source.codes)}</td>
              </tr>
              <tr>
                <td>구간</td>
                <td className="sr-num">
                  {source.min} ~ {source.max}
                </td>
              </tr>
              <tr>
                <td>나이 (KR 영업일)</td>
                <td className="sr-num">{accounting(source.ageBusinessDays)}</td>
              </tr>
              <tr>
                <td>덤프 시각</td>
                <td className="sr-num">{d.generated}</td>
              </tr>
            </tbody>
          </table>
          {stale && <p className="text-label pt-2 text-[var(--color-fg-secondary)]">{stale}</p>}
        </Panel>
      </LineageRow>
```


## flow/holdings (수급 › 보유 잔고)

### 머리 밑 설명 문단

`before_src/holdings.tsx` 129~140행

```tsx
      <p className="text-label px-4 text-[var(--color-fg-secondary)]">
        {d.asof} 기준 주체별 상장 이후 누적 순매수. 머리의 수는 {d.unitHead} 이고 옆의 변화는
        20영업일 누적({d.unitHead})이며, 아래 표는 {unit} 입니다.{' '}
        <strong>
          원천의 열 이름은 「잔고수량」이지만 보유 잔고가 아닙니다 — 은행 표는{' '}
          {accounting(source.rows)}행 가운데 {bank?.negShare ?? 0}% 가 음수이고 보유 잔고는 음수가
          될 수 없습니다.
        </strong>{' '}
        1차 발행 배정을 못 받는 주체(보험기금 · 외국인 · 개인 · 기타법인)에서는 보유에 가깝고,
        국채전문유통시장 딜러인 은행에서는 2차시장 누적 흐름입니다. 화면 이름을 바꾸는 것은 오너
        결정이라 그대로 두고 수만 바로 적었습니다.
      </p>
```

### 주체별 표 note

`before_src/holdings.tsx` 153~162행

```tsx
          note={
            <>
              누적 순매수 열은 <strong>수준</strong>이라 색이 없고, 창 열은 변화분이라 색이
              있습니다(순매수라 오르면 초록). 「음수 행」은 그 표에서 값이 음수인 행의 비율이고
              이 화면의 이름이 자료와 어긋난다는 증거입니다. 「시작」이 다른 주체끼리는 그 앞
              구간을 견줄 수 없어서 창이 모자라면 빈 칸으로 둡니다 — 0 이 아니라 못 잰 것입니다.
              합계는 아홉을 더한 수이고 <strong>상장잔액이 아닙니다</strong>(증권사 재고를 담은
              표가 없습니다).
            </>
          }
```

### LineageRow — 「먼저 가려야 하는 것」·「못 그리는 것」·「원천」·「아홉 표 원장」·「올 자료(스키마)」

`before_src/holdings.tsx` 185~304행

```tsx
      <LineageRow>
      <Panel fold title="먼저 가려야 하는 것" status="partial">
        <ul className="flex flex-col gap-2">
          <li>
            <div className="text-strong">잔고수량은 보유 잔고가 아니다 — 수로 확인했다</div>
            <div className="text-label text-[var(--color-fg-secondary)]">
              아홉 표의 음수 행 비율: {d.rows.map((r) => `${r.subject} ${r.negShare}%`).join(' · ')}.
              보유 잔고는 음수가 될 수 없으므로 이 계열은 상장 이후 누적 순매수입니다. 화면 이름을
              「누적 순매수」로 바꾸거나 진짜 보유 스톡 원천(한은 · 예탁원)을 들여오는 것은 오너
              결정입니다. 그 결정이 색 규칙도 가릅니다 — 누적 순매수면 변화에 good=up 이고, 보유
              스톡이면 레벨이라 색을 안 입힙니다.
            </div>
          </li>
          <li>
            <div className="text-strong">단위는 만원 — 이제 측정됐다</div>
            <div className="text-label text-[var(--color-fg-secondary)]">
              {source.unitProbe} 입니다. 앞 판은 문서 인용만 있었고 재지 않았습니다. 억원은
              ÷10,000 이고 덤프가 환산해 넘깁니다. 같은 infomax 스키마인데 대차 계열은 백만원이라
              100배 다릅니다 — 한 스키마 안에서 단위가 갈립니다.
            </div>
          </li>
          <li>
            <div className="text-strong">증권사 재고를 담은 표가 없다</div>
            <div className="text-label text-[var(--color-fg-secondary)]">
              아홉을 다 더한 {accounting(d.total.level)} {unit} 이 상장잔액 전부가 아닙니다.
              「합이 100%」로 그리는 원형 · 누적비율 그림은 이 자료로 만들 수 없어서 그리지
              않았습니다.
            </div>
          </li>
          <li>
            <div className="text-strong">표마다 시작일이 다르다</div>
            <div className="text-label text-[var(--color-fg-secondary)]">
              개인 2006-03-28 · 정부 2008-04-23 · 사모펀드 2008-08-18 · 종금 2005-10-27 입니다.
              공통 구간 밖은 0 이 아니라 못 잰 것이라 빈 칸으로 둡니다.
            </div>
          </li>
        </ul>
      </Panel>

        <Panel fold title="이 화면이 못 그리는 것" status="empty">
          {d.absent.length === 0 ? (
            <EmptyState kind="no-data" what="빠진 자료 없음" />
          ) : (
            <ul className="flex flex-col gap-2">
              {d.absent.map((a) => (
                <li key={a.id}>
                  <div className="text-strong">{a.label}</div>
                  <div className="text-label text-[var(--color-fg-secondary)]">{a.reason}</div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel fold title="원천" source={FLOW_HOLDINGS_FILE} status={status}>
          <table className="sr-table">
            <thead>
              <tr>
                <th>항목</th>
                <th className="sr-num">값</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>표</td>
                <td className="sr-num sr-mono">{source.table}</td>
              </tr>
              <tr>
                <td>표 수</td>
                <td className="sr-num">{accounting(source.tables ?? 0)}</td>
              </tr>
              <tr>
                <td>행</td>
                <td className="sr-num">{accounting(source.rows)}</td>
              </tr>
              <tr>
                <td>기준일</td>
                <td className="sr-num">{accounting(source.dates)}</td>
              </tr>
              <tr>
                <td>구간</td>
                <td className="sr-num">
                  {source.min} ~ {source.max}
                </td>
              </tr>
              <tr>
                <td>나이 (KR 영업일)</td>
                <td className="sr-num">{accounting(source.ageBusinessDays)}</td>
              </tr>
              <tr>
                <td>단위 비 (만원 ÷ 억원)</td>
                <td className="sr-num">{accounting(source.unitRatio ?? null)}</td>
              </tr>
              <tr>
                <td>덤프 시각</td>
                <td className="sr-num">{d.generated}</td>
              </tr>
            </tbody>
          </table>
        </Panel>

      <Panel fold title="아홉 표 원장" source="03_data/collect/dbro.py query()">
        <FlowTable
          cols={metaCols}
          rows={d.meta}
          keyOf={(r) => r.subject}
          note="표마다 열이 셋(일자 · 종목코드 · {주체}_잔고수량)이고 값 열 이름이 표 이름을 따릅니다. NULL 열이 0 인 것은 「빈 칸이 없다」는 뜻이고, 그래서 음수 행이 적재 실패가 아니라 실제 값입니다."
        />
      </Panel>

      <Panel fold title="올 자료 — 실측 스키마 (2026-11-02)" source="03_data/collect/dbro.py query()">
        <SourceSpec items={HOLDINGS} />
        <p className="text-label pt-3 text-[var(--color-fg-secondary)]">
          이 원장의 수는 2026-11-02 의 것이고 위 표는 돌 때마다 다시 셉니다 — 2026-11-03 실측에서
          최신일이 2026-10-30 → {source.max}, 행이 4,572,829 → {accounting(source.rows)} 로
          늘었습니다. 음수 비율 다섯(51% · 27% · 20% · 14% · 12%)은{' '}
          <strong>그대로 재현</strong>됐고, 단위는 인용이 아니라 측정으로 바뀌었습니다.
        </p>
      </Panel>
      </LineageRow>
```


## flow/lending (수급 › 대차 (숏))

### 머리 밑 설명 문단

`before_src/lending.tsx` 120~128행

```tsx
      <p className="text-label px-4 text-[var(--color-fg-secondary)]">
        {day.date} 국고 · 통안 대차잔량 {accounting(day.balance, 1)} {unit}(종목{' '}
        {accounting(day.codes)}). 머리는 {d.unitHead} 이고 아래 표는 {unit} 입니다. 색이 없는 것은
        규약입니다 — <strong>숏이 쌓인 게 우리에게 좋은지는 우리 북을 알아야</strong> 하고 화면은
        모르므로 판단을 지어내지 않습니다(글리프와 수는 그대로 섭니다). 단위는 원천이 적어 주지
        않아 측정했습니다: 이 표 ÷ {cross.table}{' '}
        {accounting(source.unitRatio ?? null, 1)} 배({accounting(source.unitRows ?? 0)}행 · 퍼짐{' '}
        {accounting(source.unitSpread ?? null, 1)}) ⇒ 원천은 백만원이고 억원은 ÷100 입니다.
      </p>
```

### 상위 종목 표 note

`before_src/lending.tsx` 140~149행

```tsx
          note={
            <>
              「잔량 ÷ 발행액」이 이 종목의 숏이 <strong>발행 규모 대비 얼마나 큰가</strong>이고,
              전체 종목의 중위는 {day.pctIssueMedian}% · 최대 {day.pctIssueMax}% 입니다. 「DB_FI
              대사」 열은 {cross.table} 의 같은 날 같은 ISIN 값이고 우리 억원 환산과{' '}
              <strong>같아야 합니다</strong> — 어긋나면 단위 가정이 깨진 것입니다. 「외국인 보유」는
              대차의 외국인 몫이 아니라 그 종목의 외국인 보유잔량입니다(실측으로 국고통_외국인_
              잔고수량과 비가 10,000.000 이었습니다).
            </>
          }
```

### 대사 표 note (패널 자체는 남겼다)

`before_src/lending.tsx` 183~194행

```tsx
          note={
            <>
              {accounting(recon.cells)}칸 가운데 {accounting(recon.match)}칸({recon.share}%)에서{' '}
              <strong>당일잔량 − 전일잔량 = 거래 − 상환</strong> 이 정확히 맞습니다. 어긋나는 쪽은
              잡음이 아니라 위 몇 종목이 매일 같은 만큼 벌리는 것입니다 — 당일잔량이 0 인데
              전일잔량이 그대로 남아 있고 거래 · 상환이 0 이므로,{' '}
              <strong>원천의 전일대차잔량 행이 0 으로 안 내려간 것</strong>이고 우리 셈이 틀린 게
              아닙니다. KRC035 로 시작하는 코드는 원금이자분리채권입니다. 그리고 전일대차잔량(d)
              이 당일대차잔량(직전 거래일)과 늘 같지도 않습니다(실측 5,732 같고 450 다름) —
              「전일」을 직전 거래일로 가정하지 않습니다.
            </>
          }
```

### LineageRow 일부 — 「못 그리는 것」·「원천」·「네 표 원장」·「올 자료(스키마)」

`before_src/lending.tsx` 198~291행

```tsx
        <Panel fold title="이 화면이 못 그리는 것" status="empty">
          {d.absent.length === 0 ? (
            <EmptyState kind="no-data" what="빠진 자료 없음" />
          ) : (
            <ul className="flex flex-col gap-2">
              {d.absent.map((a) => (
                <li key={a.id}>
                  <div className="text-strong">{a.label}</div>
                  <div className="text-label text-[var(--color-fg-secondary)]">{a.reason}</div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel fold title="원천" source={FLOW_LENDING_FILE} status={status}>
          <table className="sr-table">
            <thead>
              <tr>
                <th>항목</th>
                <th className="sr-num">값</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>정본</td>
                <td className="sr-num sr-mono">{source.table}</td>
              </tr>
              <tr>
                <td>행 (4표 합)</td>
                <td className="sr-num">{accounting(source.rows)}</td>
              </tr>
              <tr>
                <td>기준일</td>
                <td className="sr-num">{accounting(source.dates)}</td>
              </tr>
              <tr>
                <td>종목</td>
                <td className="sr-num">{accounting(source.codes ?? 0)}</td>
              </tr>
              <tr>
                <td>구간</td>
                <td className="sr-num">
                  {source.min} ~ {source.max}
                </td>
              </tr>
              <tr>
                <td>나이 (KR 영업일)</td>
                <td className="sr-num">{accounting(source.ageBusinessDays)}</td>
              </tr>
              <tr>
                <td>대사 원천</td>
                <td className="sr-num sr-mono">{cross.table}</td>
              </tr>
              <tr>
                <td>대사 원천 행 · ISIN</td>
                <td className="sr-num">
                  {accounting(cross.rows)} · {accounting(cross.codes)}
                </td>
              </tr>
              <tr>
                <td>외국인 보유 열이 있는 행</td>
                <td className="sr-num">
                  {accounting(cross.frgnRows)} ({cross.frgnFrom} ~)
                </td>
              </tr>
              <tr>
                <td>덤프 시각</td>
                <td className="sr-num">{d.generated}</td>
              </tr>
            </tbody>
          </table>
        </Panel>

      <Panel fold title="네 표 원장" source="03_data/collect/dbro.py query()">
        <FlowTable
          cols={metaCols(unit)}
          rows={d.meta}
          keyOf={(r) => r.item}
          note="표마다 열이 셋(일자 · 종목코드 · {항목})이고 값 열 이름이 표 이름을 따릅니다. 음수 행이 0 인 것이 「잔량은 음수가 될 수 없다」와 맞고, 그래서 이 계열은 보유 잔고와 달리 이름 그대로 읽을 수 있습니다."
        />
      </Panel>

      <Panel fold title="올 자료 — 실측 스키마 (2026-11-02)" source="03_data/collect/dbro.py query()">
        <SourceSpec items={LENDING} />
        <p className="text-label pt-3 text-[var(--color-fg-secondary)]">
          ⛔ 이 원장의 두 줄은 2026-11-03 실측으로 고쳐졌습니다. ① 「단위는 만원으로 추정한다」 →{' '}
          <strong>백만원</strong>(두 원천 비 100.0000 · 발행액 대비 중위 약 9%). 인용된
          DATA_LAYER_KRW.md §13.3 의 0.2~0.5% 는 만원 가정에서 나온 수입니다. ②{' '}
          <strong>frgn_balance 는 대차의 외국인 몫이 아니라 외국인 보유잔량</strong>이고 같은 수가
          infomax 쪽에 이미 있습니다 — 그래서 「외국인 잔량은 여기에만 있다」가 정본 선택의
          가름돌이 되지 못합니다. 고친 근거는 scripts/dump_flow_lending.py 머리글에 수로 있습니다.
        </p>
      </Panel>
```


## flow/offshore (수급 › 해외 포지셔닝)

### 머리 밑 설명 문단

`before_src/offshore.tsx` 155~163행

```tsx
      <p className="text-label px-4 text-[var(--color-fg-secondary)]">
        CFTC 는 {d.asofCftc} 보고주(화요일 기준), 미 프라이머리 딜러는 {d.asofPd} 보고일(수요일
        기준)입니다. 색이 없는 것은 규약입니다 —{' '}
        <strong>이건 남의 포지션이고 우리에게 좋은지는 우리 북을 알아야</strong> 하므로 화면이
        판단을 지어내지 않습니다. 금리 계열 {cftc.series}개 가운데 최근주에 행이 있는 것은{' '}
        {cftc.alive}개이고 {cftc.dead}개는 끊겼습니다 — <strong>0 이 아니라 못 잰 것</strong>이라
        빈 칸으로 둡니다. 채운 행(_is_filled)은 두 원천 다 {cftc.filled}개이고 이상치 후보만 CFTC{' '}
        {accounting(cftc.outliers)} · 딜러 {accounting(pd.outliers)}개입니다.
      </p>
```

### CFTC 계열 표 note

`before_src/offshore.tsx` 192~202행

```tsx
          note={
            <>
              「상태」가 「끊김」인 {dead.length}개는 최근주에 행이 없습니다 — 순포지션 칸이 0 이
              아니라 <strong>빈 칸</strong>입니다. UST 2Y · 5Y · 10Y · BOND 는 2022-02-01 에
              끊겼고 같은 주에 CFTC 가 이름 체계를 바꿨으니(3-MONTH SOFR → SOFR-3M 은 코드
              134741 로 이어집니다) 수집기가 못 집은 것으로 읽힙니다. 묶는 열쇠는{' '}
              <strong>이름이 아니라 코드</strong>입니다: 「원천이 쓴 이름」이 둘인 행은 한 계열이
              이름을 바꾼 것이고, SOFR-3M 은 코드가 둘이라 두 줄로 섭니다(거래소가 다릅니다).
              백분위는 그 계열 제 역사 안의 자리이고 분포의 크기는 「보고주」 열이 말합니다.
            </>
          }
```

### 프라이머리 딜러 표 note

`before_src/offshore.tsx` 216~225행

```tsx
          note={
            <>
              구간 합 {accounting(pd.sum)} 대 원천 합계 {accounting(pd.total)} —{' '}
              <strong>차 {accounting(pd.gap)}</strong> 입니다. 합계가 맞으려면 TIPS 네 칸이
              들어가야 합니다(계열코드가 PDPOSTIPS 로 시작해서 PDPOSGS 만 더하면 모자랍니다).
              만기 구간은 2022-01-05 에 쪼개졌습니다 — 11년 초과 한 칸이 11~21년과 21년 초과
              둘로 갈려서, 끊긴 칸은 0 이 아니라 빈 칸입니다. 주간변화는 원천이 따로 주는 계열
              (끝에 C 가 붙은 짝)이라 화면이 차분을 만들지 않습니다.
            </>
          }
```

### LineageRow — 「먼저 가려야 했던 것」·「못 그리는 것」·「원천」·「올 자료(스키마)」

`before_src/offshore.tsx` 231~358행

```tsx
      <Panel fold title="먼저 가려야 했던 것 — 어떻게 닫혔나" status="partial">
        <ul className="flex flex-col gap-2">
          <li>
            <div className="text-strong">계열마다 길이가 다르다 → 넷은 끊긴 것이다</div>
            <div className="text-label text-[var(--color-fg-secondary)]">
              길이가 다른 게 아니라 UST 2Y · 5Y · 10Y · BOND 가 2022-02-01 에 멈춘 것입니다.
              코드 042601 · 044601 · 043602 · 020601 뒤로 한 행도 없습니다. 「짧은 계열이 0 으로
              읽힌다」를 connectNulls 로 막는 문제가 아니라, 표에 상태와 구간을 적어 0 을 아예
              안 그리는 것으로 닫았습니다.
            </div>
          </li>
          <li>
            <div className="text-strong">계열 2,290종에서 쓸 것을 고른다 → 14칸 + 합계</div>
            <div className="text-label text-[var(--color-fg-secondary)]">
              쿠폰 7구간(2022년 전에는 6) · 빌 · FRN · TIPS 4구간입니다. 합계 대사가 차 0 으로
              맞아서 「고른 것이 전부인가」를 수로 답할 수 있습니다. 파일 전체는{' '}
              {pd.allFrom} 부터지만 이 계열들은 {pd.min} 부터입니다.
            </div>
          </li>
          <li>
            <div className="text-strong">단위가 둘이다 → 섞지 않고 패널을 갈랐다</div>
            <div className="text-label text-[var(--color-fg-secondary)]">
              CFTC 는 계약 수이고(계약당 액면은 아래 원장의 units 열) 딜러는 백만달러입니다. 한
              축에 두지 않고 패널을 따로 세웠고 단위는 열 머리에만 적었습니다.
            </div>
          </li>
          <li>
            <div className="text-strong">품질 열을 읽는다 → 채운 행은 0 이었다</div>
            <div className="text-label text-[var(--color-fg-secondary)]">
              두 parquet 다 _is_filled 0행 · _is_stale_run 0 · _null_as_zero 0 입니다.
              「채운 행을 원자료처럼 그린다」는 걱정이 지금 자료에는 없고, 이상치 후보만 CFTC{' '}
              {accounting(cftc.outliers)}행 · 딜러 {accounting(pd.outliers)}행 있어 표의 계열마다
              셉니다.
            </div>
          </li>
        </ul>
      </Panel>

        <Panel fold title="이 화면이 못 그리는 것" status="empty">
          {d.absent.length === 0 ? (
            <EmptyState kind="no-data" what="빠진 자료 없음" />
          ) : (
            <ul className="flex flex-col gap-2">
              {d.absent.map((a) => (
                <li key={a.id}>
                  <div className="text-strong">{a.label}</div>
                  <div className="text-label text-[var(--color-fg-secondary)]">{a.reason}</div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel fold title="원천" source={FLOW_OFFSHORE_FILE}>
          <table className="sr-table">
            <thead>
              <tr>
                <th>항목</th>
                <th className="sr-num">값</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>CFTC 파일</td>
                <td className="sr-num sr-mono">{cftc.file}</td>
              </tr>
              <tr>
                <td>CFTC 금리 행 · 열</td>
                <td className="sr-num">
                  {accounting(cftc.rows)} · {accounting(cftc.cols)}
                </td>
              </tr>
              <tr>
                <td>CFTC 보고주 · 계열(코드)</td>
                <td className="sr-num">
                  {accounting(cftc.weeks)} · {accounting(cftc.series)}
                </td>
              </tr>
              <tr>
                <td>CFTC 구간</td>
                <td className="sr-num">
                  {cftc.min} ~ {cftc.max}
                </td>
              </tr>
              <tr>
                <td>딜러 파일</td>
                <td className="sr-num sr-mono">{pd.file}</td>
              </tr>
              <tr>
                <td>딜러 행 · 전체 계열</td>
                <td className="sr-num">
                  {accounting(pd.rows)} · {accounting(pd.allSeries)}
                </td>
              </tr>
              <tr>
                <td>딜러 쓰는 계열 보고일</td>
                <td className="sr-num">{accounting(pd.weeks)}</td>
              </tr>
              <tr>
                <td>딜러 구간</td>
                <td className="sr-num">
                  {pd.min} ~ {pd.max}
                </td>
              </tr>
              <tr>
                <td>합계 대사 차</td>
                <td className="sr-num">{accounting(pd.gap)}</td>
              </tr>
              <tr>
                <td>덤프 시각</td>
                <td className="sr-num">{d.generated}</td>
              </tr>
            </tbody>
          </table>
        </Panel>

      <Panel fold title="올 자료 — 실측 스키마 (2026-11-02)" source="pandas read_parquet">
        <SourceSpec items={OFFSHORE} />
        <p className="text-label pt-3 text-[var(--color-fg-secondary)]">
          ⛔ 이 원장의 세 줄은 2026-11-03 실측으로 고쳐졌습니다. ① 「UST 2Y/5Y/10Y/BOND 는
          93주」 → <strong>2022-02-01 에 끊긴 계열</strong>입니다. ② 「ULTRA US T BOND(2주)」는
          별 계열이 아니라 <strong>ULTRA UST BOND 와 같은 코드 020604</strong> 이고, SOFR-3M 은
          거래소가 둘이라 코드가 둘입니다 — 묶는 열쇠는 이름이 아니라 코드입니다. ③ 「만기 구간
          일곱」은 <strong>2022-01-05 전에 여섯</strong>이었고 11년 초과가 둘로 갈렸습니다. 또
          합계 PDPOSGST-TOT 는 PDPOSGS 22계열만으로는 안 맞고 PDPOSTIPS 네 칸이 더 필요합니다.
          고친 근거는 scripts/dump_flow_offshore.py 머리글에 수로 있습니다.
        </p>
      </Panel>
```


## quotes/fills (호가 › 체결)

### 머리 밑 설명 문단 둘

`before_src/fills.tsx` 347~373행

```tsx
      <p className="text-label px-4 text-[var(--color-fg-secondary)]">
        {asof} 장외 체결 {count(day.n)}건 · 종목 {count(day.names)} · 액면 {num(day.face, 1)}
        {unitFace}. 머리의 금리 둘은 그 원만기에서 <strong>액면이 가장 큰 종목 하나</strong>의
        액면가중 체결금리이고({win.pins.map((p) => `${p.tenor} ${p.name ?? '·'}`).join(' · ')}),
        옆의 변화는 {d.prev ?? '직전 기준일'} 의 <strong>같은 종목</strong>과 견준 하루 금리
        변화입니다 — 전일의 액면 최대를 따로 고르면 종목이 갈아타는 날 수십 bp 로 찍힙니다.
        「민평 대비」는 체결금리에서 <strong>당일</strong> 민평을 뺀 값이라 싸냐 비싸냐를
        말하고 좋냐 나쁘냐를 말하지 않습니다 — 그래서 색이 없습니다.
      </p>

      {/* 기준일이 원천 최신일과 다르면 **반드시** 말한다 — 안 적으면 「오늘」로 읽힌다. */}
      <p className="text-label px-4 text-[var(--color-fg-secondary)]">
        기준일 <strong>{asof}</strong> 는 원천 최신 기준일({source.max})이 아니라{' '}
        {d.asofHasMp ? '민평이 나온 가장 마지막 체결일' : '민평을 못 찾아 떨어진 최신 기준일'}
        입니다. 이 화면의 답이 전부 민평 대비에 걸려 있고 민평은 장 마감 뒤에 산출되므로,
        진행 중인 장은 답을 낼 수 없는 날입니다.{' '}
        {live ? (
          <>
            지금 {live.to} 에 <strong>{count(live.n)}건</strong> · 종목 {count(live.names)} ·
            액면 {num(live.face, 1)}
            {unitFace}이 들어와 있고 그중 민평이 붙은 건 {count(live.mp)}건입니다 — 쌓이는
            중이라 아래 표에 넣지 않았습니다.
          </>
        ) : (
          '지금은 기준일 뒤에 들어온 체결이 없습니다.'
        )}
      </p>
```

### 원만기별 표 note

`before_src/fills.tsx` 388~396행

```tsx
        <p className="text-label pt-2 text-[var(--color-fg-secondary)]">
          원만기는 원천의 분류(<span className="sr-mono">cclassnm</span>)이고{' '}
          <strong>잔존이 아닙니다</strong> — 그래서 만기일과 잔존 칸이 같이 섭니다. 20Y 칸의
          액면 최대가 2009년 발행 종목(잔존 3년)인 날이 있고, 잔존 칸이 없으면 「20Y 가
          3.77%」로 읽힙니다. 「액면 최대 종목」을 지표물이라 적지 않은 까닭도 그것입니다 —
          재는 것은 액면이 가장 큰 종목입니다. 민평 대비는 {DEV_MEANING}. 민평 1일은{' '}
          {D1MP_MEANING}. ⚠ 당일 민평은 장 마감 기준이고 체결은 하루에 흩어져 있어, 금리가
          오른 날은 민평 대비가 음수로 쏠립니다 — 오른쪽 민평 1일 칸을 같이 보고 깎아 읽으세요.
        </p>
```

### 시간대별 표 note

`before_src/fills.tsx` 406~411행

```tsx
          <p className="text-label pt-2 text-[var(--color-fg-secondary)]">
            시각은 원천의 <span className="sr-mono">deal_time</span> 이고 민평 대비는 그
            시간대의 <strong>국고 원만기</strong>만 모은 액면가중 값입니다(민평이 국고·통안만
            있습니다). 건이 0 인 시간대는 0 으로 적고, 민평을 못 받은 시간대는 가운뎃점으로
            비웁니다 — 둘은 다른 사실입니다.
          </p>
```

### 최근 기준일 표 note 둘

`before_src/fills.tsx` 421~434행

```tsx
          <p className="text-label pt-2 text-[var(--color-fg-secondary)]">
            ★ <strong>「기준일」이지 「영업일」이 아닙니다.</strong> 원천이 가진 날만 셉니다 —
            이 창 안에도 원천에 없는 영업일이 {count(win.missingBusinessDays)}개 있습니다.
          </p>
          <p className="text-label pt-1 text-[var(--color-fg-secondary)]">
            ★ 금리 두 열은 <strong>한 종목에 고정</strong>했습니다 —{' '}
            {win.pins
              .map((p) => `${p.tenor} ${p.name ?? '(없음)'} (만기 ${p.maturity ?? '·'})`)
              .join(' · ')}
            . 「그 날 액면 최대 종목」으로 두면 날짜축에서 거짓이 됩니다: 실측으로 10-20·21
            이틀 동안 3Y 에서 액면이 가장 큰 것이 <strong>잔존 0.14년</strong>짜리 옛 3년물이라
            열이 3.867 → 3.171 → 3.110 → 3.826 으로 튀었습니다. 시장이 아니라 악기가 바뀐
            것입니다. 고정 종목이 안 돈 날은 다른 종목으로 메우지 않고 비웁니다.
          </p>
```

### 액면 상위 표 note

`before_src/fills.tsx` 443~450행

```tsx
        <p className="text-label pt-2 text-[var(--color-fg-secondary)]">
          국채만이 아니라 그 날 돈 <strong>모든</strong> 종목에서 액면 상위입니다 — 금융채·
          회사채가 섞여 올라옵니다. 민평은 국고·통안만 있으므로 그 밖의 종목은 민평 두 칸이
          비고, 약호가 비는 행은 원천이 <span className="sr-mono">isin</span> 을 안 채운
          행입니다(빼지 않고 둡니다). <strong>원만기 칸은 국채에서만 섭니다</strong> — 국채가
          아닌 종목의 <span className="sr-mono">cclassnm</span> 은 만기가 아니라 발행체라,
          안 비우면 이 칸에 「하나은행」이 서게 됩니다.
        </p>
```

### 「원천」 패널 전부

`before_src/fills.tsx` 455~484행

```tsx
        <Panel fold title="원천" source={FILLS_FILE} status={status}>
          <ColTable
            cols={kvCols}
            rows={[
              { k: '체결 표', v: source.table, mono: true },
              { k: '종목 사전', v: source.dict, mono: true },
              { k: '민평 표', v: source.mp, mono: true },
              { k: '행', v: count(source.rows) },
              { k: '기준일', v: count(source.dates) },
              { k: 'ISIN · 종목명', v: `${count(source.isins)} · ${count(source.names)}` },
              { k: '구간', v: `${source.min} ~ ${source.max}` },
              { k: '화면 기준일', v: `${asof} (민평 ${d.asofHasMp ? '있음' : '없음'})` },
              { k: '★ 빠진 영업일', v: count(source.missingBusinessDays) },
              {
                k: '★ 끊김 없는 꼬리',
                v: `${source.contiguousFrom} 부터 ${count(source.contiguousDates)}`,
              },
              { k: '시장', v: source.market },
              { k: '나이 (KR 영업일)', v: count(source.ageBusinessDays) },
              { k: '덤프 시각', v: d.generated },
            ]}
            rowKey={(r) => r.k}
          />
          <p className="text-label pt-2 text-[var(--color-fg-secondary)]">
            ★ <strong>이 표는 「매일」이 아닙니다.</strong> 기준일 {count(source.dates)}개
            사이에 원천이 안 가진 영업일이 {count(source.missingBusinessDays)}개 있습니다.
            원천 단위는 {source.rawUnit}이고 화면은 {unitFace}으로 바꿔 적습니다. ISIN 조인은{' '}
            {source.join} 입니다.
          </p>
        </Panel>
```

### 대사 패널 note (패널 자체는 남겼다)

`before_src/fills.tsx` 501~505행

```tsx
          <p className="text-label pt-2 text-[var(--color-fg-secondary)]">
            원천이 제 손으로 적은 대금과 우리가 「액면 × 단가 ÷ 10,000」으로 다시 잰 수를
            나란히 둡니다 — 맞으면 단위 해석이 맞다는 증거이고, 갈리면 어디를 볼지 알게
            됩니다. 색은 결론 칸에만 입히므로 대사 칸 둘은 잉크입니다.
          </p>
```

### 대분류별 패널 note (패널 자체는 남겼다)

`before_src/fills.tsx` 510~516행

```tsx
        <p className="text-label pt-2 text-[var(--color-fg-secondary)]">
          대분류는 원천 사전의 <span className="sr-mono">aclassnm</span> 입니다. 그 아래 분류
          둘(<span className="sr-mono">bclassnm</span>·<span className="sr-mono">cclassnm</span>)은
          <strong> 국채일 때만</strong> 믿을 수 있어서 원만기 표를 국채로 먼저 걸러
          지었습니다 — 실측에 「금융채 / 국고채권 / KDB산업은행」과 「통안증권 / 국고채권 /
          인천광역시」가 있었고, 안 걸렀으면 국고 10Y 칸에 산금채가 들어왔을 것입니다.
        </p>
```

### 「맞추지 못한 것」 의 까닭 목록 (표는 남겼다)

`before_src/fills.tsx` 521~527행

```tsx
          <ul className="flex flex-col gap-2 pt-2">
            {d.unmatched.map((u) => (
              <li key={u.id} className="text-label text-[var(--color-fg-muted)]">
                {u.reason}
              </li>
            ))}
          </ul>
```

### 「이 화면이 못 그리는 것」 패널 전부

`before_src/fills.tsx` 530~543행

```tsx
        <Panel fold title="이 화면이 못 그리는 것" status="empty">
          {d.absent.length === 0 ? (
            <EmptyState kind="no-data" what="빠진 자료 없음" />
          ) : (
            <ul className="flex flex-col gap-2">
              {d.absent.map((a) => (
                <li key={a.id}>
                  <div className="text-strong">{a.label}</div>
                  <div className="text-label text-[var(--color-fg-secondary)]">{a.reason}</div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
```
