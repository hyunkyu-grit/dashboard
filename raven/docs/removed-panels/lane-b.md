# 화면에서 뺀 글 — 할 일 목록은 버리지 않는다

`frontend.md` §계보: 「할 일 목록 자체는 안 버린다. 화면에서 빼고 **한 자리로 모은다** — 모으는 자리는 `today/status`(다른 레인).」

```tsx
<Note>
            칸 값은 그 (등급, 잔존)에서 값 부른 오퍼의 중앙값이고 단위는 bp 예요. 큰 쪽이 싼
            거예요(같은 종목을 더 높은 금리에 파는 거니까요). 아래 작은 수는 「값 부른 것 /
            전체」 건수고, 레벨이 끝전 0.5 가정 위에 선 건이 있으면 그 수를 같이 적어요.
            중앙값에서는 「민평에」 오퍼는 빼요 — 그 행은 민평 대비가 0 이라 넣으면 중앙값이
            0 으로 내려앉아요. 지금 책의 {facts.atMmp}건이 거기예요({facts.offers}건 중).
            엔진의 히트맵 칸은 그걸 안 빼므로 이 화면은 같은 칸을 다시 셌고, 아래 대사가
            잔존 경계가 엔진과 같은지를 칸 수로 확인해요. 그 행에서 가장 싼 칸은 색이 아니라
            굵기로 집어요 — 싼 것이 우리한테 좋은지는 포지션을 알아야 하고, 이 화면은
            포지션을 몰라요.
          </Note>
```

```tsx
<Note>
            커브반영 민평대비(bpc)는 민평대비에서 같은 잔존 국고 커브의 오늘 이동을 뺀 값이에요.
            빼면 「시장이 움직인 만큼」이 아니라 「이 종목이 싸졌다」만 남아요. 닻은 그 만기 칸
            국고 종목들의 오늘 mid − 전일 민평 중앙값이고, 닻이 둘 미만이면 엔진이 아무것도
            안 빼고 bpc 를 비워요 — 0 이 아니라 못 잰 거예요. 지금 책에서 커브반영값을 가진
            오퍼는 {facts.curveAdjusted}건({facts.offers}건 중)이에요.
          </Note>
```

```tsx
<Note>
            이 표의 행은 <strong>우리가 보는 크레딧 여덟</strong>이에요 — {EIGHT_TEXT}. 섹터가
            아니라 <strong>섹터+등급이 한 칸</strong>이에요(「은행채」가 아니라 「은행채 AAA」).
            줄 세운 {cheapAll.length}건 가운데 {cheap.length}건이 거기 들어요 — 나머지{' '}
            {cheapAll.length - cheap.length}건은 <strong>숨긴 게 아니라 뺐어요</strong>(오너
            결정). 거르개에도 안 서요. 되돌리려면 `eight.ts` 의 목록 한 줄이에요. 위 격자와
            아래 「원천」의 수는 <strong>책 전체</strong>를 세요 — 「이 책에 무엇이 있나」는
            우리가 무엇을 보느냐와 다른 수예요.
          </Note>
```

```tsx
<Note>
            계열 이름은 <strong>종목 이름으로</strong> 지어요. 호가 책은 한국전력공사 ·
            서울특별시 · 농협중앙회 · 한국산업은행을 <strong>한 묶음</strong>으로 보내면서 그
            묶음에 <strong>국고채 · 통안채에만 쓸 수 있는 이름</strong>을 붙여요 — 틀린 이름이고
            무엇이 들었는지도 안 말해요. 그래서 그 이름을 안 쓰고, 이름이 대놓고 말하는 것만
            갈라요: 「국고」로 시작하면 국고채권 · 「통안」이면
            통안증권 · 이름에 「공사」나 「공단」이 있으면 공사채 · 한국산업은행이면 산금채 ·
            IBK기업은행이면 중금채 · 한국수출입은행이면 수은채. <strong>못 집은 건 배정하지
            않고</strong> 「가름 못 함」으로 둬요 — 지방채 · 발전 자회사 · 농협/수협중앙회 ·
            외국환평형기금채권이 거기 섞여 있어요. 가른 결과와 건수는 아래 「계열을 어떻게
            갈랐나」에 전부 적어 뒀어요. 위 격자는 줄이 오퍼가 아니라 <strong>엔진 버킷</strong>
            이라 이름으로 못 갈라요 — 거기서는 가르지 않고 이름만 「공사·지방·특수채」로
            바꿨어요(제대로 된 고침은 `lib/credit.ts` 가 버킷을 쪼개는 거예요).
          </Note>
```

```tsx
<Note>
            줄 세우는 자는 「무리 중앙 대비」 하나예요. 순위는 <strong>책 전체</strong>에서
            매긴 수예요 — 엔진에 필터를 보내지 않았으니 여덟으로 좁혀도 순위의 뜻이 안 바뀌어요. 무리는 계열 × 등급 × 잔존칸이고 넷
            미만이면 등급을 품어 계열 × 잔존칸으로 한 단 넓혀요 — 무리 이름이 등급 없이
            적혀 있으면 넓힌 거예요. 무리 전원이 커브반영값을 가졌으면 그걸로 줄 세우고
            하나라도 없으면 전원 민평대비로 세워요(섞어서 재지 않아요). 넷 미만이라 엔진이
            아무 말도 안 한 {facts.noPeer}건은 이 표에 없어요 — 섞으면 「싸다」의 근거가
            행마다 달라져요. 색이 붙는 칸은 「민평 bp」 하나예요(오늘 금리가 어디로 갔나).
            「커브반영 bp」는 같은 bp 라도 국고가 움직인 만큼을 뺀 뒤라 「이 종목이 싸졌다」만
            남은 수라서, 순위·무리 중앙·무리 대비와 같이 색이 없어요 — 싸냐 비싸냐는 좋냐
            나쁘냐가 아니에요.
          </Note>
```

```tsx
<Note>
            문턱 {v.alarm_n_bp ?? '·'}bp 는 서버가 걸어 둔 값이고 화면이 정하지 않아요.
            이 목록은 상태가 없어서 창(60초) 안에 도착한 것만 실려요 — 대부분의 순간에
            0건이고, 그건 「싼 게 없다」가 아니라 「지금 창 안에 안 왔다」예요. 돈 칸은 그
            편차가 액면 1만원에 단가 몇 원인가예요. bp 는 짧은 잔존에서 돈이 아니라서요
            (잔존 0.01년의 3bp 는 100억에 3만원, 1년이면 289만원이에요). 여기도{' '}
            <strong>우리가 보는 여덟</strong>만 실려요 — 창에 온 {alarmsAll.length}건 가운데{' '}
            {alarms.length}건이에요. 빼진 {alarmsAll.length - alarms.length}건은 우리 묶음 밖
            계열·등급이고, 그 수를 여기 적어 두는 까닭은 <strong>알람이 조용히 줄면 안</strong>
            되기 때문이에요.
          </Note>
```

```tsx
<Note>
            이 표는 <strong>여덟으로 좁히지 않았어요.</strong> 매수 니즈의 섹터 이름은 책의
            계열과 <strong>다른 축</strong>이에요 — 실측(2026-11-03 · 39건)으로 「전체 ·
            여전채 · 지방/첨가 · 여전채|증권채 · 공사채 · 증권채」가 오고 등급은 거의 다
            비어 있어요. 여덟의 글자로 거르면 <strong>39건이 전부 떨어져요</strong> — 그건
            거르기가 아니라 표를 지우는 거예요. 니즈 쪽 축이 책의 계열로 들어오면 그때 같이
            좁혀요.
          </Note>
```

```tsx
<Note>
            이 시장은 반쪽이에요 — 종목을 찍은 레벨 호가의 99.9%가 매도라서, 매수면은 종목을
            안 찍고 (잔존, 섹터, 등급)으로 와요. 그래서 위 표의 「니즈」 칸은 그 오퍼에 맞는
            니즈 수이고, 이 표의 「맞는 오퍼」는 그 반대 방향 셈이에요. 둘 다 엔진이 센
            수예요.
          </Note>
```

```tsx
<Note>
              호가 책은 계열을 일곱으로만 줘요. 그중 한 묶음에{' '}
              <strong>한국전력공사 · 서울특별시 · 농협중앙회</strong>가 다 들어 있는데, 그
              묶음에 붙은 이름은 국고채 · 통안채에만 쓸 수 있는 말이라 <strong>틀렸어요.</strong>{' '}
              그래서 그 이름을 안 쓰고 <strong>종목 이름</strong>으로 갈라요: 「국고」로 시작 →
              국고채권 · 「통안」 → 통안증권 · 이름에 「공사」나 「공단」 → 공사채 ·
              한국산업은행 → 산금채 · IBK기업은행 → 중금채 · 한국수출입은행 → 수은채.
              이름이 대놓고 말하지 않으면 <strong>배정하지 않고</strong> 「
              {UNSORTED}」으로 둬요 — 지방채 · 발전 자회사 · 농협/수협중앙회 ·
              외국환평형기금채권이 거기예요. 추측해서 넣으면 같은 종목이 날마다 다른 묶음에
              들어요. 규칙을 늘리는 자리는 `eight.ts` 의 `BY_NAME` 한 곳이에요.
            </Note>
```

```tsx
{/* ★ [OWNER 2026-11-03] 「가른 규칙과 못 가른 건수를 **화면이 말하게** 하라.
            조용히 줄면 안 된다.」 — 여기가 그 말이다. 「여덟에 들었나」가 아니라 **책 전체가
            어떻게 갈렸나**라서, 어떤 줄이 어디로 갔는지(그리고 어디로도 못 갔는지)를 센다. */}
        <Panel
          fold
          title="계열을 어떻게 갈랐나 — 종목 이름 규칙"
          source={`책 전체 ${facts.offers}건 · 계열 ${tally.length}개`}
        >
          <div className="flex flex-col gap-2">
            <SectorTallyTable rows={tally} />
            
          </div>
        </Panel>
```

```tsx
<Panel fold title="이 화면이 못 그리는 것" status="empty">
          <Gaps
            items={[
              {
                id: 'bid-side',
                label: '양면 호가 (비드)',
                reason:
                  `지금 책의 오퍼 ${facts.offers}건이 전부 매도예요. 크레딧에서 종목을 찍은 ` +
                  '레벨 호가의 99.9%가 매도라서 비드·오퍼 사다리를 세울 수가 없어요. ' +
                  '매수면은 위 「매수 니즈」가 종목 없이 범주로 보여 줘요.',
              },
              {
                id: 'tenor-1-3-5-10',
                label: '섹터 × 1 / 3 / 5 / 10Y',
                reason:
                  'IA 가 적은 모양이지만 엔진의 잔존 칸은 ~1년·1~2·2~3·3~5·5~10·10년+ ' +
                  '여섯이에요. 1Y·3Y·5Y·10Y 로 쪼개려면 칸을 다시 잘라야 하고, 그러면 ' +
                  '엔진의 무리(peer_rank)와 격자가 서로 다른 축을 말해요. 칸을 엔진에 맞춰요.',
              },
              {
                id: 'week-change',
                label: 'Δ1주 스프레드 변화',
                reason:
                  '이 응답은 오늘 책 한 장이라 주 단위 변화가 없어요. 민평 대비는 어제 ' +
                  '민평과의 차이라서 하루치뿐이에요. IA 가 적은 kofia_siga_matrix(26만·매일) ' +
                  '를 아직 열어 보지 않아서 열 이름을 몰라요 — 추측해서 짜지 않아요.',
              },
              {
                id: 'verdict',
                label: '판정 (주의 · 해석보류)',
                reason:
                  '주간 리포트 [크레딧] 블록의 글이고 이 응답에 없어요. 문턱을 화면이 ' +
                  '지어내면 리포트와 웹이 서로 다른 말을 해요.',
              },
            ]}
          />
        </Panel>
```

```tsx
<p className="text-label mt-2 text-[var(--color-fg-secondary)]">
          순위와 점수는 레거시가 낸 것을 그대로 씁니다(가중 {weights}). 여기서 다시 매기면 같은
          양이 두 자리에서 다른 순위가 되고 주간 리포트와 갈립니다. 「버티는 폭」은 캐리 + 롤이고,
          스프레드가 그만큼 벌어져도 보유 기간 손익이 0 입니다. z 와 백분위에는 색을 입히지
          않습니다 — 싼지 비싼지는 수가 말하지만 그게 우리에게 좋은지는 포지션이 말합니다.
          열 머리를 누르면 그 열로 정렬하고, 「열」 단추로 볼 열을 고릅니다 — 「z 섹터 · z
          커브 · 점수 · 순위 변화」 넷은 기본에서 꺼 뒀습니다(지운 게 아니라 켜면 나옵니다.
          열 15개가 패널 폭을 넘겨 문서 전체가 가로로 넘치고 있었습니다).
        </p>
```

```tsx
<p className="text-label mt-2 text-[var(--color-fg-secondary)]">
          데스크의 질문은 「싼가」 하나가 아니라 「싸고, 틀려도 버티나」입니다. 오른쪽 위가 둘을
          같이 가진 칸입니다. 점 색은 계열색이고 방향색이 아닙니다 — 점은 오른 것도 내린 것도
          아닙니다.
        </p>
```

```tsx
<p className="text-label mt-2 text-[var(--color-fg-secondary)]">
          한 섹터가 두 줄입니다 — 위는 기준 대비 수준(bp), 아래는 그 수준의 52주 z. 한 칸에 둘을
          넣으면 어느 수를 읽는지 알 수 없습니다. 기준은 섹터마다 다릅니다(국고 또는 산금채).
        </p>
```

```tsx
<p className="text-label mt-2 text-[var(--color-fg-secondary)]">
          손익분기는 그 칸이 0 이 되는 스프레드 확대폭입니다. 빈 칸은 0 이 아니라 레거시가 못 낸
          것입니다(만기까지 보유하는 칸은 정의되지 않습니다).
        </p>
```

```tsx
<p className="text-label mt-2 text-[var(--color-fg-secondary)]">
            |z| 가 큰 쪽부터 세웠습니다. %B 는 0~100 밖으로 나가는 것이 정상입니다 — 밴드 밖이라는
            뜻입니다. 문턱에 닿은 계열 {mrReached(mr.data.rows).length}개. 묶음{' '}
            {mr.data.watch.label}: 밴드 밖 위{mr.data.watch.outHigh} · 아래
            {mr.data.watch.outLow} · 안{mr.data.watch.inside} · 재진입{mr.data.watch.reentry}, 평균
            |z| {level(mr.data.watch.meanAbsZ, 2)}.
          </p>
```

```tsx
<LineageRow>
      <Panel fold title="이 화면이 못 그리는 것" status="empty">
        <ul className="flex flex-col gap-2">
          <li>
            <div className="text-strong">스프레드의 전일 변화 (크레딧 RV)</div>
            <div className="text-label text-[var(--color-fg-secondary)]">
              레거시 `credit.items` 가 전일 수준을 안 넘겨줍니다. 0 으로 지어내지 않고 비웠습니다.
              필요하면 `/api/rv/history?sector=&tenor=` 로 계열을 받아 화면이 아니라 lib 에서
              냅니다.
            </div>
          </li>
          <li>
            <div className="text-strong">3개월 적중 · 평균 되돌림 (IA 가 적어 둔 둘)</div>
            <div className="text-label text-[var(--color-fg-secondary)]">
              `/api/rv/analysis` 에 그 두 칸이 없습니다. `/api/mr/strategy` 의 `diag.forward` 가
              가장 가까운 양이고 백테스트 화면에 있습니다 — 같은 이름으로 다른 양을 적지 않습니다.
            </div>
          </li>
          <li>
            <div className="text-strong">호가로 따라 들어가기 (IA 의 drill)</div>
            <div className="text-label text-[var(--color-fg-secondary)]">
              kbond 엔진 :8301 이 응답하지 않습니다(실측 2026-11-02 · 연결 0). 라이브 호가 책이
              메모리에만 있어 DB 로 재현되지 않습니다.
            </div>
          </li>
        </ul>
      </Panel>
      </LineageRow>
```

```tsx
<p className="text-label mt-2 text-[var(--color-fg-secondary)]">
          한 줄이 모든 조건을 답할 수 있는 것이 아닙니다. 답할 수 없는 조건을 걸면 그 줄은
          탈락이 아니라 「답할 수 없음」으로 따로 세어집니다 — 떨어뜨리면 화면이 「조건에 안
          맞는다」고 거짓말합니다.
        </p>
```

```tsx
<LineageRow>
      <Panel fold title="이 화면이 못 그리는 것" status="empty">
        <ul className="flex flex-col gap-2">
          <li>
            <div className="text-strong">kbond 무리순위 (peer_rank)</div>
            <div className="text-label text-[var(--color-fg-secondary)]">
              kbond 엔진 :8301 이 응답하지 않습니다(실측 2026-11-02 · 연결 0). 무리는 계열 × 등급
              × 잔존칸으로 묶이고 그 묶음이 메모리에만 있는 라이브 호가 책에서 나옵니다 — DB 로
              재현하지 않습니다(캐논: 라이브 책을 재구현하지 않는다). 정본은
              `02_apps/kbond/kbond_view.py::peer_rank` 이고 BFF 자리는 `/api/kbond/view` 입니다.
            </div>
          </li>
          <li>
            <div className="text-strong">커브 조건 (IA 가 적어 둔 넷 중 하나)</div>
            <div className="text-label text-[var(--color-fg-secondary)]">
              MR 보드의 `IRC-*` 줄이 IRS 커브이므로 z 로는 걸립니다. 국고 커브의 기울기·플라이는
              `/api/universe` 가 테너별 수준만 주고 커브 계열을 안 줍니다 — 화면에서 빼서 만들면
              같은 양이 두 자리에서 다르게 계산됩니다.
            </div>
          </li>
          <li>
            <div className="text-strong">크레딧 RV 와 MR 보드의 기술지표</div>
            <div className="text-label text-[var(--color-fg-secondary)]">
              30종 가운데 12종이 고가·저가를 필요로 합니다(스토캐스틱 · Williams %R · ATR ·
              Keltner · Donchian · 일목 · PSAR · Vortex · DMI · CCI · MFI · 피봇). IRS·크레딧
              계열은 종가만 있어 그 12종을 세울 수 없습니다. 종가만으로 세울 수 있는 것만 따로
              내면 같은 이름의 지표가 종목에 따라 다른 정의가 됩니다.
            </div>
          </li>
        </ul>
      </Panel>
      </LineageRow>
```

```tsx
<LineageRow>
        <Panel fold title="원천" source={`T ${hms(v.T)} · 책 ver ${v.ver ?? '·'}`}>
          <Sources
            items={[
              {
                id: 'kbond-cr',
                file: 'kbond :8301 /api/view?lane=cr',
                rows: facts.offers,
                range: `${v.now ?? '?'} 기준 · 책 ver ${v.ver ?? '?'}`,
                note:
                  `오퍼 ${facts.offers}건 · 매수 니즈 ${facts.needs}건 · 종별×등급 버킷 ` +
                  `${(v.buckets ?? []).length}개 · 격자 칸 ${facts.gridCells}개. 토큰은 ` +
                  `서버(app/api/kbond/_upstream.ts)가 붙여요. 엔진의 /health 는 토큰이 ` +
                  `틀려도 200 을 주므로 생사만 보면 「살아 있다」가 나와요 — 이 화면은 ` +
                  `자료가 안 오면 그 까닭을 이름으로 적어요.`,
              },
            ]}
          />
        </Panel>

      </LineageRow>
```