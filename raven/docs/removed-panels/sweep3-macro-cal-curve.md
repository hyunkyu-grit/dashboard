# 화면에서 뺀 글 — 할 일 목록은 버리지 않는다

`rules/frontend.md` §계보: 「할 일 목록 자체는 안 버린다. 화면에서 빼고 **한 자리로 모은다**
— 모으는 자리는 `today/status`(다른 레인).」

2026-11-03 레인 3(매크로·캘린더·커브 아홉 화면). 아래는 **화면에서 뺀 글 전부**다 —
접기 패널 **26개**(`macro/mpc` 7 · `cal/policy` 5 · `macro/global` 4 · `cal/events` 3 ·
`macro/dash` 2 · `cal/auction` 2 · `curve/change` 1 · `curve/vol` 1 · `macro/transmission` 1)와
그 안팎의 산문. 그중 **셋은 지운 것이 아니라 접기를 푼 것**이다 — `cal/policy` 의 「FOMC
세부 일정」·「결정문 요지」와 `macro/global` 의 「지역 전용 경제지표」는 **계보가 아니라 자료**라
격자로 올렸다(접힌 자료는 없는 자료다). 뺀 **까닭**은 셋이다:

1. [OWNER 2026-11-03] 「**계보는 코이핀처럼**」 — 코이핀 어느 화면에도 「이 화면이 못
   그리는 것」 칸이 없다. 남기는 것은 패널 머리 오른쪽 **출처 한 줄과 기준일**뿐이다.
2. [OWNER 2026-11-03] 「**건조한 게 낫고**」 — 「~예요」·「~입니다」로 설명하지 않는다.
   같은 사실을 **수**로 옮길 수 있으면 그쪽이 짧고 틀릴 자리가 적다.
3. 「안 지은 것」의 설명(2027년 FOMC 확률 · 금통위 25bp 계단 확률 · GDP 트리맵)은
   **할 일 목록**이지 화면 내용이 아니다.

⚠ **뷰 모델에서는 안 뺐다.** `absent`·`sources`·`reconcile`·`method`·`limits` 는 그대로
   있고 `/api/calendar/*`·`/api/macro/*` 가 그대로 낸다 — `tools/check_gaps.py` 가 셀
   대상이 남아야 「0 과 아직 못 잰다를 섞지 않는다」가 지켜진다. 뺀 것은 **화면**에서다.

⚠ 산문 가운데 **덤프가 실어 보낸 글자**(`macro_core.embargo.rows[].detail` ·
   `macro_bbg.fed.frontHow` · `policy.json fedwatch.takeaway`)는 여기 없다. 그건 화면이
   쓴 글이 아니라 **자료**이고, 고칠 자리는 그 덤프 스크립트다(보고의 「남은 것」 참조).

## macro/dash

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

      <Panel fold title="원천" source={`덤프 ${d.generated}`}>
        <table className="sr-table">
          <thead>
            <tr>
              <th>원천</th>
              <th>파일</th>
              <th className="sr-num">행</th>
              <th>처음</th>
              <th>마지막</th>
              <th>박자</th>
              <th className="sr-num">나이 (달력일)</th>
              <th>판정</th>
              <th>적어 둔 것</th>
            </tr>
          </thead>
          <tbody>
            {d.sources.map((s) => (
              <tr key={s.id}>
                <td>{s.id}</td>
                <td className="sr-mono text-label">{s.file}</td>
                <td className="sr-num">{accounting(s.rows)}</td>
                <td className="sr-tnum">{s.min}</td>
                <td className="sr-tnum">{s.max}</td>
                <td>{s.cadence}</td>
                <td className="sr-num">{s.ageDays ?? MISSING}</td>
                <td>{s.level}</td>
                <td className="text-label text-[var(--color-fg-muted)]">{s.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
      </LineageRow>
```

```tsx
        <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
          개정폭은 첫 공표 회차 대비 퍼센트입니다. 수준의 차로 적으면 한 열에 지수 포인트와
          퍼센트 포인트와 원이 섞여 비교가 되지 않습니다. 최신 기간은 회차가 하나뿐이라 개정폭이
          언제나 0 이므로, 회차가 둘 이상인 가장 최근 기간으로 재고 그 기간을 같이 적습니다.
        </p>
```

```tsx
? `${r.revision.period} · ${r.revision.editions}회차`
                    : '회차가 하나뿐이라 아직 못 잼'}
```

```tsx
        <p className="text-label mt-2 text-[var(--color-fg-secondary)]">{d.dash.recon.note}</p>
```

```tsx
        <p className="text-body mb-2 text-[var(--color-fg-secondary)]">{d.embargo.rule}</p>
```

```tsx
            . 원천이 이 계열을 하루 먼저 끊었습니다. 0 이 아니라 못 잰 것이라 비워 둡니다.
          </p>
```

```tsx
            기준일 {d.dash.rates.asof} 에 값이 없는 계열 —{' '}
```

```tsx
detail="python scripts/dump_macro_core.py --write 를 돌리면 생깁니다."
```

```tsx
          <p className="text-label mt-2 text-[var(--color-fg-secondary)]">{d.dash.bop.why}</p>
```

## macro/global

```tsx
      <LineageRow>
        <Panel fold title="지역 전용 경제지표" source={badge(stalest(indSrc))}>
          {b.indicators.others.map((grp) => (
            <div key={grp.region} className="mb-3">
              <p className="sr-eyebrow mb-1">{grp.label}</p>
              <table className="sr-table">
                <thead>
                  <tr>
                    <th>지표</th>
                    <th>단위</th>
                    <th>기준일</th>
                    <th className="sr-num">최신</th>
                    <th className="sr-num">직전 발표 대비</th>
                    <th>직전 발표일</th>
                    <th>추이</th>
                  </tr>
                </thead>
                <tbody>
                  {grp.rows.map((r) => (
                    <tr key={r.id}>
                      <td>{r.label}</td>
                      <td>{r.unit}</td>
                      <td className="sr-tnum">{r.asof ?? MISSING}</td>
                      <td className="sr-num">{level(r.now, 2)}</td>
                      <td className="sr-num">
                        <DeltaCell delta={r.chg} good={GOOD.unknown} digits={2} />
                      </td>
                      <td className="sr-tnum">{r.prevDate ?? MISSING}</td>
                      <td>
                        <Spark points={r.series} label={`${r.label} 추이`} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </Panel>

        <Panel fold title="원천" source={`덤프 ${b.generated}`}>
          {/* Apache-2.0 고지 — 그림 부품마다 적으면 같은 줄이 셋 서므로 화면이 한 번 싣는다. */}
          <div className="mb-2">
            <ChartAttribution />
          </div>
          <p className="text-body mb-2 text-[var(--color-fg-muted)]">
            {b.store.table} — 행 {b.store.rows.toLocaleString('ko-KR')} · 계열{' '}
            {b.store.tickers} · 묶음 {b.store.categories} · {b.store.min} ~ {b.store.max} · 적재{' '}
            {b.store.insertedAt}. {b.store.note}
          </p>
          <table className="sr-table">
            <thead>
              <tr>
                <th>원천</th>
                <th>무엇</th>
                <th className="sr-num">관측일</th>
                <th>처음</th>
                <th>마지막</th>
                <th className="sr-num">나이 (일)</th>
                <th>판정</th>
                <th>메모</th>
              </tr>
            </thead>
            <tbody>
              {b.sources.map((s) => (
                <tr key={s.id}>
                  <td className="sr-mono">{s.id}</td>
                  <td>{s.file}</td>
                  <td className="sr-num">{s.rows.toLocaleString('ko-KR')}</td>
                  <td className="sr-tnum">{s.min}</td>
                  <td className="sr-tnum">{s.max}</td>
                  <td className="sr-num">{s.ageDays ?? ''}</td>
                  <td>{s.level}</td>
                  <td className="text-label text-[var(--color-fg-muted)]">{s.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        <Panel
          fold
          title={`쓴 계열 ${b.used.count} · 안 쓴 계열 ${b.unused.count} (창고 ${b.store.tickers})`}
          source="합이 맞는지 덤프가 단언합니다"
        >
          <table className="sr-table">
            <thead>
              <tr>
                <th>묶음</th>
                <th className="sr-num">계열</th>
                <th>어디서 쓰나</th>
              </tr>
            </thead>
            <tbody>
              {b.unused.groups.map((g) => (
                <tr key={g.category}>
                  <td>{g.category}</td>
                  <td className="sr-num">
                    {b.unused.rows.filter((r) => r.category === g.category).length}
                  </td>
                  <td className="text-label text-[var(--color-fg-muted)]">{g.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        <Panel fold title="이 화면이 못 그리는 것" status="empty">
          {/* ★★★ 실측해서 센 것 — 「나라별 금리 이력」이 이 화면의 숙제였는데 **덤프에 없다.**
              있는 것으로 비슷한 그림을 만들지 않고 없다고 적는다. */}
          <EmptyState
            kind="not-built"
            what="나라별 수익률곡선 «이력» (나라 × 테너 × 날짜)"
            source={MACRO_BBG_SOURCE}
            detail={
              `덤프의 curves 는 한 날의 단면입니다 — levels[].points 가 테너 ${b.curves.axis.length}개 ` +
              `값이고 matrix[].cells 도 그 날의 수준·Δ뿐이라 «날짜» 축이 없습니다. ` +
              `${b.curves.matrix.length}개국 이력을 그리려면 덤프가 테너마다 series 를 실어야 하고, ` +
              `창고(bbg_data.timeseries)에는 2020-01-02 부터 있으니 수집이 아니라 덤프의 일입니다. ` +
              `대신 이 화면이 그리는 이력은 정책금리 ${b.policy.rows.length}개국 · BEI ${b.bei.rows.length}테너 · ` +
              `미 커브 스프레드 ${spreadHist.length}개입니다.`
            }
          />
          {b.absent.map((a) => (
            <EmptyState key={a.id} kind="not-built" what={a.label} detail={a.reason} />
          ))}
          {d && (
            <EmptyState
              kind="not-built"
              what={d.absent.find((a) => a.id === 'gdp-treemap')?.label ?? 'GDP 트리맵'}
              source={MACRO_CORE_SOURCE}
              detail={d.absent.find((a) => a.id === 'gdp-treemap')?.reason}
            />
          )}
        </Panel>
      </LineageRow>
```

```tsx
source="같은 원천 · 수준과 단위가 달라 패널을 나눴습니다 · 금리라 내리면 채권 강세"
```

```tsx
what="전일이 없는 날입니다"
```

```tsx
        <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
          계단선입니다 — 정책금리는 바뀐 날에만 점이 있어서 직선으로 이으면 「두 달에 걸쳐
          서서히 올랐다」로 읽혀요. 점 간격이 나라마다 다릅니다(미국·ECB·BOJ·영국은 주간,
          한국은 금통위 때만 약 118일). 그래서 짧은 기간 탭은 창 왼쪽 밖의 관측 하나를
          끌어와 선을 만들고, 그림이 <strong>실제로 그린 구간</strong>을 오른쪽 위에 적어요.
        </p>
```

```tsx
source={badge(stalest(polSrc), '계단선 · 바뀐 날에만 점이 있습니다')}
```

```tsx
          <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
            기울기라 좋/나쁨이 없어요 — 스팁이 우리에게 좋은지는 포지션이 말하고 이 화면은
            포지션을 몰라요. 그래서 선에 방향색이 없습니다(계열색이에요).
          </p>
```

```tsx
        <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
          넷은 익일물 지수스왑(OIS)이고 한국만 CD 스왑입니다. 바닥이 CD91 이라 기준금리 대비
          스프레드에 CD 베이시스가 섞여 있어요 — 같은 축에 세웠지만 한국 선은 다른 바닥에서
          출발합니다.
        </p>
```

```tsx
        <p className="text-label mt-2 mb-3 text-[var(--color-fg-secondary)]">{b.indicators.note}</p>
```

```tsx
        <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
          오르는 게 우리에게 좋은지 정해져 있지 않은 양이라 색을 입히지 않았습니다. 글리프와
          수만 섭니다.
        </p>
```

```tsx
detail="python scripts/dump_macro_bbg.py --write 를 돌리면 생깁니다. 원격 MariaDB 를 읽으므로 접속 정보(BW_MYSQL_*)가 환경에 있어야 합니다."
```

```tsx
                <p className="text-label mt-3 text-[var(--color-fg-secondary)]">
                  이 나라의 경제지표는 덤프의 공통 일곱 지표에 없습니다.
                </p>
```

## macro/transmission

```tsx
      <LineageRow>
      <Panel fold title="이 화면이 못 그리는 것" status="empty">
        <EmptyState
          kind="not-computed"
          what="미 충격 → 원화 ΔEXP/ΔTP 2×2 경로행렬 · 만기 프로파일 계수"
          source="krw-transmission-path 레인 산출물"
          detail={matrix?.reason}
        />
      </Panel>
      </LineageRow>
```

```tsx
source="같은 원천 · 단위가 달라 패널을 나눴습니다"
```

```tsx
what="전일이 없는 날입니다"
```

```tsx
              : '겹치는 날이 없습니다'
```

```tsx
              <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
                날짜를 맞춰 자른 수입니다. 원화 10년의 다른 화면 값과 다르면 그 화면이 더 최근
                영업일을 보고 있는 것입니다 — ACM 은 미 영업일, 원화는 한국 영업일이라 끝나는
                날이 다릅니다.
              </p>
```

```tsx
          <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
            대사: 항등식이 세 성분을 묶으므로 최대 오차가 0 이 아니면 그림이 아니라 열 고르기가
            틀린 것입니다. 색은 합에만 입힙니다 — 성분이 오르는 게 좋은지는 포지션이 말합니다.
          </p>
```

## macro/mpc

```tsx
      <LineageRow>
      <Panel fold title="계산 방법과 한계" source="화면이 글자로 적습니다">
        <p className="text-body mb-2">{f.method}</p>
        <ul className="flex flex-col gap-1">
          {f.limits.map((x) => (
            <li key={x} className="text-body text-[var(--color-fg-muted)]">
              {x}
            </li>
          ))}
        </ul>
      </Panel>

      <Panel
        fold
        title={`대사 — 과거 FOMC ${f.recon.n}회 (적중 ${f.recon.hits}/${f.recon.n} · ${f.recon.hitRate}%)`}
        source={`|오차| 평균 ${f.recon.meanAbsErrBp}bp · 최대 ${f.recon.maxAbsErrBp}bp`}
      >
        <table className="sr-table">
          <thead>
            <tr>
              <th>회의일</th>
              <th>잰 날</th>
              <th>쓴 계약</th>
              <th className="sr-num">암묵 (bp)</th>
              <th>최빈 결과</th>
              <th className="sr-num">그 확률</th>
              <th className="sr-num">실제 (bp)</th>
              <th>맞았나</th>
            </tr>
          </thead>
          <tbody>
            {[...f.recon.rows].reverse().map((r) => (
              <tr key={r.meeting}>
                <td className="sr-tnum">{r.meeting}</td>
                <td className="sr-tnum">{r.asof}</td>
                <td className="text-label text-[var(--color-fg-muted)]">{r.how}</td>
                <td className="sr-num">
                  <DeltaCell delta={r.impliedBp} good={GOOD.unknown} digits={1} />
                </td>
                <td>{r.label}</td>
                <td className="sr-num">
                  <PctBar pct={r.p} />
                </td>
                <td className="sr-num">
                  <DeltaCell delta={r.actualBp} good={GOOD.unknown} digits={0} />
                </td>
                <td>{r.hit ? '맞음' : '틀림'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
          회의 전 마지막 거래일에 같은 계산을 돌려 그 뒤 FF 목표 상단이 실제로 얼마나 바뀌었나와
          맞춰 봤어요. 틀린 회의{' '}
          {f.recon.misses.length === 0
            ? '없음'
            : f.recon.misses.map((x) => x.meeting).join(' · ')}
          . 이 표는 표본 안에서 잰 것이고 앞을 맞춘다는 뜻이 아닙니다 — 시장이 가격에 넣은
          것을 우리가 제대로 읽었나만 말해요.
        </p>
      </Panel>

      <Panel fold title="대사 — 계약 명세와 앵커" source="계산이 서는 가정 둘을 수로 잽니다">
        <table className="sr-table">
          <thead>
            <tr>
              <th>무엇을 재나</th>
              <th className="sr-num">표본</th>
              <th className="sr-num">|차| 평균 (bp)</th>
              <th className="sr-num">|차| 최대 (bp)</th>
              <th>뜻</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>결제 대사</td>
              <td className="sr-num">{f.settleCheck.n}</td>
              <td className="sr-num">{level(f.settleCheck.meanAbsBp, 2)}</td>
              <td className="sr-num">{level(f.settleCheck.maxAbsBp, 2)}</td>
              <td className="text-label text-[var(--color-fg-muted)]">
                월 마지막 거래일 하루 전의 FF1 이 그 달 실현 EFFR 의 달력일 평균과 같아야
                합니다(계약 명세). 맞으면 롤 판정·단위·평균 규약 셋이 동시에 맞다는 뜻이에요.
              </td>
            </tr>
            <tr>
              <td>앵커 대사</td>
              <td className="sr-num">{f.anchorCheck.n}</td>
              <td className="sr-num">{level(f.anchorCheck.meanAbsBp, 2)}</td>
              <td className="sr-num">{level(f.anchorCheck.maxAbsBp, 2)}</td>
              <td className="text-label text-[var(--color-fg-muted)]">
                회의가 없는 달의 계약은 EFFR 과 같아야 합니다. 최대값이 큰 날은 계산이 틀린 게
                아니라 EFFR 이 목표 범위 중앙에서 벌어진 날이에요
                {f.anchorCheck.worst
                  ? ` — 가장 큰 날은 ${f.anchorCheck.worst.t}(계약 ${f.anchorCheck.worst.contract} ${f.anchorCheck.worst.ff}% 대 EFFR ${f.anchorCheck.worst.effr}%)입니다.`
                  : '.'}
              </td>
            </tr>
          </tbody>
        </table>
      </Panel>

      {m && (
        <Panel fold title="금통위 피처 정의와 추이" source="PHASE1_PREREG01.md §4 에 동결된 정의">
          <table className="sr-table">
            <thead>
              <tr>
                <th>피처</th>
                <th>단위</th>
                <th className="sr-num">최근</th>
                <th>추이</th>
                <th>사전등록된 정의</th>
              </tr>
            </thead>
            <tbody>
              {m.defs.map((def) => (
                <tr key={def.id}>
                  <td>{def.label}</td>
                  <td className="text-label text-[var(--color-fg-muted)]">{def.unit}</td>
                  <td className="sr-num">{level(m.latest.values[def.id] ?? null, 3)}</td>
                  <td>
                    <Spark points={m.series[def.id] ?? []} label={`${def.label} 추이`} />
                  </td>
                  <td className="text-label text-[var(--color-fg-muted)]">{def.def}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}

      {m && (
        <Panel fold title="원천에서 잘라낸 것" status="empty">
          <EmptyState
            kind="not-computed"
            what={`꼬리 ${m.cut.rows}회 — ${m.cut.dates.join(' · ')}`}
            source="features_X.csv 마지막 행들"
            detail={m.cut.why}
          />
          {m.cut.future.length > 0 && (
            <p className="text-label text-[var(--color-fg-secondary)]">
              그중 오늘보다 미래인 회의: <span className="sr-mono">{m.cut.future.join(' · ')}</span>
            </p>
          )}
        </Panel>
      )}

      <Panel fold title="이 화면이 못 그리는 것" status="empty">
        {b.absent.map((a) => (
          <EmptyState key={a.id} kind="not-built" what={a.label} detail={a.reason} />
        ))}
        <EmptyState
          kind="not-built"
          what="결정문 · 의사록 · 기자간담회 본문 910건"
          source="Mirae.금통위 결정문_의사록_기자간담회 (MariaDB)"
          detail="본문은 MariaDB 에 있고 이 덤프는 parquet·CSV·bbg_data 만 읽습니다. 톤 점수는 bok-mpc-sentiment 레인이 그 본문에서 이미 뽑아 둔 것을 쓰고 있어요."
        />
        {!m && (
          <EmptyState
            kind="not-built"
            what="금통위 톤 피처"
            source={MACRO_CORE_SOURCE}
            detail={d?.absent.find((a) => a.id === 'mpc')?.reason ?? 'macro_core.json 을 못 읽었습니다.'}
          />
        )}
      </Panel>

      <Panel fold title="원천" source={`덤프 ${b.generated}`}>
        <p className="text-body mb-2 text-[var(--color-fg-muted)]">
          {b.store.table} — 행 {b.store.rows.toLocaleString('ko-KR')} · 계열 {b.store.tickers} ·{' '}
          {b.store.min} ~ {b.store.max} · 적재 {b.store.insertedAt}. {b.store.note}
        </p>
        <table className="sr-table">
          <thead>
            <tr>
              <th>원천</th>
              <th>무엇</th>
              <th className="sr-num">관측일</th>
              <th>처음</th>
              <th>마지막</th>
              <th className="sr-num">나이 (일)</th>
              <th>판정</th>
              <th>메모</th>
            </tr>
          </thead>
          <tbody>
            {b.sources.map((s) => (
              <tr key={s.id}>
                <td className="sr-mono">{s.id}</td>
                <td>{s.file}</td>
                <td className="sr-num">{s.rows.toLocaleString('ko-KR')}</td>
                <td className="sr-tnum">{s.min}</td>
                <td className="sr-tnum">{s.max}</td>
                <td className="sr-num">{s.ageDays ?? ''}</td>
                <td>{s.level}</td>
                <td className="text-label text-[var(--color-fg-muted)]">{s.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
      </LineageRow>
```

```tsx
detail="python scripts/dump_macro_bbg.py --write 를 돌리면 생깁니다. 원격 MariaDB 를 읽으므로 접속 정보(BW_MYSQL_*)가 환경에 있어야 합니다."
```

```tsx
            <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
              FF1~FF12 의 값은 가격이 아니라 그 계약월의 암묵 월평균 EFFR 입니다(원천의 항목
              이름이 「내재금리」이고 실측으로 확인했어요). 계약월은 앞달 {f.frontMonth} 에서
              한 달씩 밀어 매겼습니다.
            </p>
```

```tsx
what="FF 선물 계열이 비어 있습니다"
```

```tsx
        <p className="text-label mt-2 text-[var(--color-fg-secondary)]">{bok.note}</p>
```

```tsx
            <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
              원천의 변동폭과 기준금리 계열(KORP7DR)의 변화가 {bok.recon.agree}/{bok.recon.n}회
              일치합니다. {bok.reconNote}
            </p>
```

```tsx
          <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
            서프라이즈 계단별 회의 수 —{' '}
            {Object.entries(m.rungs)
              .map(([k, v]) => `계단 ${k}: ${v}회`)
              .join(' · ')}
            . 계단 2 는 1년 IRS 변화(2016년 이후), 계단 3 은 기준금리 변화입니다. 레인이 계단 3 을
            WEAKLY-IDENTIFIED 로 적어 뒀으므로 두 계단을 섞어 평균하지 않습니다.
          </p>
```

```tsx
detail={next?.why ?? '앞으로의 FOMC 날짜가 원천에 없거나 그 달 계약이 FF1~FF12 밖입니다.'}
```

## macro/_parts.tsx

```tsx
                {!pol && (
                  <div className="text-label text-[var(--color-fg-secondary)]">
                    이 나라의 정책금리는 덤프에 없습니다 — 0 이 아니라 못 잰 것입니다.
                  </div>
                )}
```

```tsx
                <p className="text-label mt-3 text-[var(--color-fg-secondary)]">
                  이 나라의 경제지표는 덤프의 공통 일곱 지표에 없습니다.
                </p>
```

```tsx
              <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
                왼쪽에서 나라를 고르면 그 나라의 테너 단면 · 정책금리 · 지표가 여기 섭니다.
              </p>
```

## cal/events

```tsx
              <Note>
              TE 와 Investing 이 같은 지표를 각각 들고 옵니다. 합치지 않고 원천을 적어 둘 다
              보입니다 — 컨센서스가 두 곳에서 다르게 오는 것이 사실이기 때문입니다.
              </Note>
```

```tsx
              <Note>
              위 표의 econ_calendar 는 ±7일만 들고 옵니다. 그 밖은 이 표가 메웁니다 — 발표
              기관이 제 손으로 공고한 일정이라 컨센서스는 없고 날짜와 시각만 있습니다. 시각이
              ET 인 줄은 그대로 둡니다. 이 자료는 「오늘」 탭 세션이 떨군 덤프를 그대로 읽습니다.
              </Note>
```

```tsx
              <Note>
              국내 공표시각을 분까지 들고 있는 자리는 이 원천뿐입니다. 다만 실제로 정시가 아닌
              행은 전체에서 아래 수만큼이고 모두 지난 시기에 몰려 있어서, 최근 창은 전부 정시로
              찍힙니다 — 분을 쓰는 행을 아래 두 번째 표에 따로 뽑아 뒀습니다. 그리고 이것은 한은
              통계 공표 일정이라 금통위 항목이 없고 미래 행도 없어서, 이 표로는 D-n 을 세지
              않습니다.
              </Note>
```

```tsx
      <Panel fold
        span={1}
        title="한은 공표시각 — 국내 유일의 분 단위"
        source={`bok_schedule.parquet · publict_at_kst · ${v.bok.minDate ?? '?'} ~ ${v.bok.maxDate ?? '?'}`}
        status="partial"
      >
        <div className="flex flex-col gap-2">
          <Facts
            items={[
              { k: '행', v: v.bok.rows },
              { k: '통계 종류', v: v.bok.kinds },
              { k: '시각 종류', v: v.bok.distinctTimes },
              { k: '분이 00 아닌 행', v: v.bok.minuteRows },
              { k: '그 행들의 시기', v: v.bok.minuteRange },
              { k: '금통위 항목', v: v.bok.mpcKinds },
              { k: '미래 행', v: v.bok.futureRows },
            ]}
          />
          {v.bokRecent.length === 0 ? (
            <EmptyState
              kind="source-down"
              what="한은 공표 일정"
              source="public/data/calendar_tab.json (scripts/dump_calendar_tab.py)"
            />
          ) : (
            <div className="flex flex-col gap-2">
              <table className="sr-table">
              <thead>
              <tr>
              <th>날짜</th>
              <th className="sr-num">공표시각</th>
              <th>통계</th>
              <th>대상</th>
              </tr>
              </thead>
              <tbody>
              {v.bokRecent.map((b) => (
              <tr key={`${b.date}-${b.kind}-${b.hhmm}`}>
              <td className="sr-tnum">{b.date}</td>
              <td className="sr-num">{b.hhmm || '·'}</td>
              <td>{b.kind}</td>
              <td>{b.target || '·'}</td>
              </tr>
              ))}
              </tbody>
              </table>
              <Note>
              국내 공표시각을 분까지 들고 있는 자리는 이 원천뿐입니다. 다만 실제로 정시가 아닌
              행은 전체에서 아래 수만큼이고 모두 지난 시기에 몰려 있어서, 최근 창은 전부 정시로
              찍힙니다 — 분을 쓰는 행을 아래 두 번째 표에 따로 뽑아 뒀습니다. 그리고 이것은 한은
              통계 공표 일정이라 금통위 항목이 없고 미래 행도 없어서, 이 표로는 D-n 을 세지
              않습니다.
              </Note>
            </div>
          )}

          {/* 「분 단위를 들고 있다」를 적어 두고 보이는 줄이 전부 정시면 그 말은 화면에
              없는 말이다. 그래서 그 행들을 골라 같이 보인다 — 고른 줄임을 머리가 말한다. */}
          {v.bokMinute.length === 0 ? (
            <EmptyState
              kind="no-data"
              what="정시가 아닌 공표시각"
              detail="이 원천의 모든 행이 정시로 찍혀 있습니다."
            />
          ) : (
            <table className="sr-table">
              <thead>
                <tr>
                  <th>정시가 아닌 행 — 날짜</th>
                  <th className="sr-num">공표시각</th>
                  <th>통계</th>
                  <th>대상</th>
                </tr>
              </thead>
              <tbody>
                {v.bokMinute.map((b) => (
                  <tr key={`m-${b.date}-${b.kind}-${b.hhmm}`}>
                    <td className="sr-tnum">{b.date}</td>
                    <td className="sr-num">{b.hhmm || '·'}</td>
                    <td>{b.kind}</td>
                    <td>{b.target || '·'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Panel>
```

```tsx
        <Panel fold title="원천" source={v.generated ? `덤프 ${v.generated}` : undefined}>
          <Sources items={v.sources} />
        </Panel>
```

```tsx
        <Panel fold title="이 화면이 못 그리는 것" status="empty">
          {v.absent.length === 0 ? (
            <EmptyState kind="no-data" what="빠진 자료 없음" />
          ) : (
            <Gaps items={v.absent} />
          )}
        </Panel>
```

```tsx
      <LineageRow>
        {/* ★ 「한은 공표시각」은 **지운 것이 아니라 내린 것**이다 [OWNER 2026-11-03].
            이 화면의 한 질문은 **「앞으로 무슨 지표가 언제 나오나」**인데, 그 패널이 내는
            수는 원천의 **전수 조사**다(행 2,274 · 통계 종류 51 · 분이 00 아닌 행 · 미래 행 0).
            제 머리에 「이 표로는 D-n 을 세지 않습니다」라고 적혀 있다 — 즉 답이 아니라
            **왜 이 원천을 안 쓰는지의 기록**이고, 그건 계보다. */}
      <Panel fold
        span={1}
        title="한은 공표시각 — 국내 유일의 분 단위"
        source={`bok_schedule.parquet · publict_at_kst · ${v.bok.minDate ?? '?'} ~ ${v.bok.maxDate ?? '?'}`}
        status="partial"
      >
        <div className="flex flex-col gap-2">
          <Facts
            items={[
              { k: '행', v: v.bok.rows },
              { k: '통계 종류', v: v.bok.kinds },
              { k: '시각 종류', v: v.bok.distinctTimes },
              { k: '분이 00 아닌 행', v: v.bok.minuteRows },
              { k: '그 행들의 시기', v: v.bok.minuteRange },
              { k: '금통위 항목', v: v.bok.mpcKinds },
              { k: '미래 행', v: v.bok.futureRows },
            ]}
          />
          {v.bokRecent.length === 0 ? (
            <EmptyState
              kind="source-down"
              what="한은 공표 일정"
              source="public/data/calendar_tab.json (scripts/dump_calendar_tab.py)"
            />
          ) : (
            <div className="flex flex-col gap-2">
              <table className="sr-table">
              <thead>
              <tr>
              <th>날짜</th>
              <th className="sr-num">공표시각</th>
              <th>통계</th>
              <th>대상</th>
              </tr>
              </thead>
              <tbody>
              {v.bokRecent.map((b) => (
              <tr key={`${b.date}-${b.kind}-${b.hhmm}`}>
              <td className="sr-tnum">{b.date}</td>
              <td className="sr-num">{b.hhmm || '·'}</td>
              <td>{b.kind}</td>
              <td>{b.target || '·'}</td>
              </tr>
              ))}
              </tbody>
              </table>
              <Note>
              국내 공표시각을 분까지 들고 있는 자리는 이 원천뿐입니다. 다만 실제로 정시가 아닌
              행은 전체에서 아래 수만큼이고 모두 지난 시기에 몰려 있어서, 최근 창은 전부 정시로
              찍힙니다 — 분을 쓰는 행을 아래 두 번째 표에 따로 뽑아 뒀습니다. 그리고 이것은 한은
              통계 공표 일정이라 금통위 항목이 없고 미래 행도 없어서, 이 표로는 D-n 을 세지
              않습니다.
              </Note>
            </div>
          )}

          {/* 「분 단위를 들고 있다」를 적어 두고 보이는 줄이 전부 정시면 그 말은 화면에
              없는 말이다. 그래서 그 행들을 골라 같이 보인다 — 고른 줄임을 머리가 말한다. */}
          {v.bokMinute.length === 0 ? (
            <EmptyState
              kind="no-data"
              what="정시가 아닌 공표시각"
              detail="이 원천의 모든 행이 정시로 찍혀 있습니다."
            />
          ) : (
            <table className="sr-table">
              <thead>
                <tr>
                  <th>정시가 아닌 행 — 날짜</th>
                  <th className="sr-num">공표시각</th>
                  <th>통계</th>
                  <th>대상</th>
                </tr>
              </thead>
              <tbody>
                {v.bokMinute.map((b) => (
                  <tr key={`m-${b.date}-${b.kind}-${b.hhmm}`}>
                    <td className="sr-tnum">{b.date}</td>
                    <td className="sr-num">{b.hhmm || '·'}</td>
                    <td>{b.kind}</td>
                    <td>{b.target || '·'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Panel>
        <Panel fold title="원천" source={v.generated ? `덤프 ${v.generated}` : undefined}>
          <Sources items={v.sources} />
        </Panel>

        <Panel fold title="이 화면이 못 그리는 것" status="empty">
          {v.absent.length === 0 ? (
            <EmptyState kind="no-data" what="빠진 자료 없음" />
          ) : (
            <Gaps items={v.absent} />
          )}
        </Panel>
      </LineageRow>
```

## cal/auction

```tsx
          <Note>
            진짜 auction tail(낙찰금리 − 오후 1시 WI)은 무료 원천에 없습니다. 여기 있는 두
            z 는 응찰률로 만든 프록시이고, 국고채에서 surprise_std 는 btc_z 에 음수를 씌운
            것일 뿐입니다 — 서로 다른 두 측정이 아니라 같은 수를 부호 규약(양수 = 약세)에
            맞춰 다시 적은 것입니다. 정본 수집기가 그 이름으로 넘기므로 같이 둡니다.
            z 규약: {Z_SPEC}. 민평과 tail 두 열은 사내 단말에서 조인할 자리라 의도적으로
            비어 있습니다 — 0 이 아니라 아직 못 잰 것입니다.
          </Note>
```

```tsx
          <Note>
            한은 공고가 입찰 당일 아침에 나오는 자료라 미래 행이 없습니다. 그래서 이 패널은
            「예정」이 아니라 「공고와 결과」입니다.
          </Note>
```

```tsx
          <Note>
            auctionDate 가 66행 중 11행만 차 있어서 발행일(date)과 공고일로 세웠습니다. 낙찰
            금리는 Bill 이 할인율(highRate) · Note 와 Bond 가 수익률(highYield) 로 열이 갈려
            둘을 따로 둡니다. 한 만기당 관측이 최대 8건이라 사전 8관측을 요구하는 z 는 한 건도
            못 잽니다 — 응찰배수와 PD 비중은 수준으로만 읽습니다.
          </Note>
```

```tsx
        <Panel fold title="원천" source={v.generated ? `덤프 ${v.generated}` : undefined}>
          <Sources items={v.sources} />
        </Panel>
```

```tsx
        <Panel fold title="이 화면이 못 그리는 것" status="empty">
          {v.absent.length === 0 ? (
            <EmptyState kind="no-data" what="빠진 자료 없음" />
          ) : (
            <Gaps items={v.absent} />
          )}
        </Panel>
```

```tsx
      <LineageRow>
        <Panel fold title="원천" source={v.generated ? `덤프 ${v.generated}` : undefined}>
          <Sources items={v.sources} />
        </Panel>

        <Panel fold title="이 화면이 못 그리는 것" status="empty">
          {v.absent.length === 0 ? (
            <EmptyState kind="no-data" what="빠진 자료 없음" />
          ) : (
            <Gaps items={v.absent} />
          )}
        </Panel>
      </LineageRow>
```

## cal/policy

```tsx
            <Note>{v.fedwatch.takeaway}</Note>
```

```tsx
              <Note>
              결정 칸이 빈 앞쪽 행은 원천에 분류가 없는 회의입니다. 비운 채로 둡니다 — 요지를
              읽어 채워 넣으면 그 수가 어디서 왔는지 아무도 모르게 됩니다.
              </Note>
```

```tsx
              <Note>
              원천의 날짜 칸은 그 달 1일이라 month 와 days 를 펼쳐야 실제 날짜가 나옵니다. 시각은
              ET 그대로 둡니다 — KST 로 바꾸려면 미 일광절약시간 경계를 알아야 하고, 그걸 여기서
              지어내면 한 해에 두 번 한 시간 틀린 시각이 나갑니다.
              </Note>
```

```tsx
      <Panel fold
        span={1}
        title="FOMC 세부 일정"
        source="fed_calendar.parquet · 시각은 ET"
        status={v.fomc.length === 0 ? 'empty' : 'live'}
      >
        <div className="flex flex-col gap-2">
          {v.fomc.length === 0 ? (
            <EmptyState
              kind="no-data"
              what="오늘 이후의 FOMC 일정"
              source="public/data/calendar_tab.json (scripts/dump_calendar_tab.py)"
            />
          ) : (
            <div className="flex flex-col gap-2">
              <table className="sr-table">
              <thead>
              <tr>
              <th>날짜</th>
              <th className="sr-num">시각</th>
              <th>시간대</th>
              <th>항목</th>
              </tr>
              </thead>
              <tbody>
              {v.fomc.map((f) => (
              <tr key={`${f.date}-${f.title}`}>
              <td className="sr-tnum">{f.date}</td>
              <td className="sr-num">{f.time || '·'}</td>
              <td>{f.tz}</td>
              <td>{f.title}</td>
              </tr>
              ))}
              </tbody>
              </table>
              <Note>
              원천의 날짜 칸은 그 달 1일이라 month 와 days 를 펼쳐야 실제 날짜가 나옵니다. 시각은
              ET 그대로 둡니다 — KST 로 바꾸려면 미 일광절약시간 경계를 알아야 하고, 그걸 여기서
              지어내면 한 해에 두 번 한 시간 틀린 시각이 나갑니다.
              </Note>
            </div>
          )}
        </div>
      </Panel>
```

```tsx
        <Panel fold
          span={1}
          title="결정문 요지"
          source={`mpc.csv · 최근 ${v.summaries.length}회`}
          status={v.summaries.length === 0 ? 'empty' : 'live'}
        >
          {v.summaries.length === 0 ? (
            <EmptyState kind="no-data" what="결정문 요지" source="02_apps/rawdata/data/mpc.csv" />
          ) : (
            <div className="flex flex-col gap-3">
              {v.summaries.map((m) => (
                <div key={m.date} className="flex flex-col gap-0.5">
                  <div className="flex items-baseline gap-2">
                    <span className="text-strong sr-tnum">{m.date}</span>
                    <span className="text-label text-[var(--color-fg-muted)]">{m.decision || '·'}</span>
                  </div>
                  {/* 한 글자도 자르지 않는다. 표 칸은 줄을 안 바꾸므로 여기 단락으로 둔다. */}
                  <p className="text-body text-[var(--color-fg-secondary)]">{m.summary}</p>
                </div>
              ))}
            </div>
          )}
        </Panel>
```

```tsx
      <Panel
        fold
        title="대사 — 같은 사실이 적힌 두 자리"
        source={`어긋남 ${v.reconcileBroken} / ${v.reconcile.length}`}
        status={v.reconcileBroken === 0 ? 'live' : 'partial'}
      >
        {v.reconcile.length === 0 ? (
          <EmptyState
            kind="not-computed"
            what="대사할 짝이 없음"
            detail="policy.json 또는 mpc.csv 를 못 읽어 두 자리를 견주지 못했습니다."
          />
        ) : (
          <ul className="flex flex-col gap-1.5">
            {v.reconcile.map((c) => (
              <li key={c.id} className="flex items-baseline gap-2">
                <span className="text-label text-[var(--color-fg-muted)]">{c.ok ? '같다' : '어긋남'}</span>
                <span className="text-body">{c.text}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
```

```tsx
        <Panel fold title="원천">
          <Sources items={v.sources} />
        </Panel>
```

```tsx
        <Panel fold title="이 화면이 못 그리는 것" status="empty">
          {v.absent.length === 0 ? (
            <EmptyState kind="no-data" what="빠진 자료 없음" />
          ) : (
            <Gaps items={v.absent} />
          )}
        </Panel>
```

```tsx
      <LineageRow>
        {/* ★ 아래 셋은 **지운 것이 아니라 내린 것**이다 [OWNER 2026-11-03]:
            「일단 접는 계보로 넣어두고 나중에 필요없다는 판단이 들게 되면 싹 지울 거야」.
            이 화면의 한 질문은 **「다음 회의가 언제이고 지금 금리는 얼마이며 시장은 뭘 보나」**다.
            셋은 거기 안 쓰인다 — 「FOMC 세부」는 연준 달력 전수, 「금통위 결정 이력」은
            23회 전수(=원장), 「결정문 요지」는 지난 회의의 글이다. 앞쪽 네 패널이 답이고
            이 셋은 그 답의 뒤다. 접혀도 DOM 에 있어 Ctrl+F 가 찾는다. */}
      <Panel fold
        span={1}
        title="FOMC 세부 일정"
        source="fed_calendar.parquet · 시각은 ET"
        status={v.fomc.length === 0 ? 'empty' : 'live'}
      >
        <div className="flex flex-col gap-2">
          {v.fomc.length === 0 ? (
            <EmptyState
              kind="no-data"
              what="오늘 이후의 FOMC 일정"
              source="public/data/calendar_tab.json (scripts/dump_calendar_tab.py)"
            />
          ) : (
            <div className="flex flex-col gap-2">
              <table className="sr-table">
              <thead>
              <tr>
              <th>날짜</th>
              <th className="sr-num">시각</th>
              <th>시간대</th>
              <th>항목</th>
              </tr>
              </thead>
              <tbody>
              {v.fomc.map((f) => (
              <tr key={`${f.date}-${f.title}`}>
              <td className="sr-tnum">{f.date}</td>
              <td className="sr-num">{f.time || '·'}</td>
              <td>{f.tz}</td>
              <td>{f.title}</td>
              </tr>
              ))}
              </tbody>
              </table>
              <Note>
              원천의 날짜 칸은 그 달 1일이라 month 와 days 를 펼쳐야 실제 날짜가 나옵니다. 시각은
              ET 그대로 둡니다 — KST 로 바꾸려면 미 일광절약시간 경계를 알아야 하고, 그걸 여기서
              지어내면 한 해에 두 번 한 시간 틀린 시각이 나갑니다.
              </Note>
            </div>
          )}
        </div>
      </Panel>
        <Panel fold
          span={1}
          title="결정문 요지"
          source={`mpc.csv · 최근 ${v.summaries.length}회`}
          status={v.summaries.length === 0 ? 'empty' : 'live'}
        >
          {v.summaries.length === 0 ? (
            <EmptyState kind="no-data" what="결정문 요지" source="02_apps/rawdata/data/mpc.csv" />
          ) : (
            <div className="flex flex-col gap-3">
              {v.summaries.map((m) => (
                <div key={m.date} className="flex flex-col gap-0.5">
                  <div className="flex items-baseline gap-2">
                    <span className="text-strong sr-tnum">{m.date}</span>
                    <span className="text-label text-[var(--color-fg-muted)]">{m.decision || '·'}</span>
                  </div>
                  {/* 한 글자도 자르지 않는다. 표 칸은 줄을 안 바꾸므로 여기 단락으로 둔다. */}
                  <p className="text-body text-[var(--color-fg-secondary)]">{m.summary}</p>
                </div>
              ))}
            </div>
          )}
        </Panel>
      {/* 대사는 **원장**이다 — 매일 보는 수가 아니라 「두 자리가 아직 같나」의 기록.
          머리에 어긋남 수가 적혀 있어서 닫힌 채로도 「0 / N」이 보인다. 접어도 세기는 멈추지 않는다. */}
      <Panel
        fold
        title="대사 — 같은 사실이 적힌 두 자리"
        source={`어긋남 ${v.reconcileBroken} / ${v.reconcile.length}`}
        status={v.reconcileBroken === 0 ? 'live' : 'partial'}
      >
        {v.reconcile.length === 0 ? (
          <EmptyState
            kind="not-computed"
            what="대사할 짝이 없음"
            detail="policy.json 또는 mpc.csv 를 못 읽어 두 자리를 견주지 못했습니다."
          />
        ) : (
          <ul className="flex flex-col gap-1.5">
            {v.reconcile.map((c) => (
              <li key={c.id} className="flex items-baseline gap-2">
                <span className="text-label text-[var(--color-fg-muted)]">{c.ok ? '같다' : '어긋남'}</span>
                <span className="text-body">{c.text}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

        <Panel fold title="원천">
          <Sources items={v.sources} />
        </Panel>

        <Panel fold title="이 화면이 못 그리는 것" status="empty">
          {v.absent.length === 0 ? (
            <EmptyState kind="no-data" what="빠진 자료 없음" />
          ) : (
            <Gaps items={v.absent} />
          )}
        </Panel>
      </LineageRow>
```

## curve/change

```tsx
      <LineageRow>
        <Panel fold title="이 화면이 못 그리는 것" status="empty">
          <ul className="flex flex-col gap-2">
            {/* ★★★ 실측해서 센 것 — 이 화면의 본 원천에 이력이 **아예 없다.** */}
            <li>
              <div className="text-strong">보간 커브(credit_matrix)의 이력</div>
              <div className="text-label text-[var(--color-fg-secondary)]">
                이 화면의 원천 <span className="sr-mono">/api/universe</span> 는 행 {u.rows.length}개
                전부 수준 · 변화 셋 · 1년 레인지만 줍니다 — 응답 어디에도{' '}
                <span className="sr-mono">series</span> 가 없어요(2026-11-03 실측). 그래서 위의
                표·그림은 「오늘 하루」이고, 위 패널의 타일은 <strong>다른 원천</strong>
                (ECOS 지표물 종가)이에요. 보간 커브를 선으로 보려면 레거시가 테너별 이력을 주거나 덤프가 실어야
                합니다 — 두 수를 섞어 그리는 것이 더 나쁜 답이라 그러지 않았어요.
              </div>
            </li>
            <li>
              <div className="text-strong">Δ1주</div>
              <div className="text-label text-[var(--color-fg-secondary)]">
                레거시가 주는 변화분은 전일·월초·연초 셋입니다. 주간 리포트 폼의 Δ1주 자리라
                월초로 대신 적었습니다 — 월초를 1주라고 부르지 않습니다.
              </div>
            </li>
            <li>
              <div className="text-strong">크레딧 판정 (주의 · 해석보류)</div>
              <div className="text-label text-[var(--color-fg-secondary)]">
                「스프레드 무변화일 비중」이 필요한데 레거시가 그 비중을 안 줍니다. 수준과
                변화만 적었습니다.
              </div>
            </li>
            <li>
              <div className="text-strong">종목별 민평 변화</div>
              <div className="text-label text-[var(--color-fg-secondary)]">
                종목 단위 민평은 호가 탭의 자료이고 이 화면은 만기·섹터 단위입니다.
              </div>
            </li>
            {u.absent.map((a) => (
              <li key={a.id}>
                <div className="text-strong">{a.label}</div>
                <div className="text-label text-[var(--color-fg-secondary)]">{a.reason}</div>
              </li>
            ))}
          </ul>
        </Panel>
      </LineageRow>
```

```tsx
detail={e instanceof UpstreamDown ? '백엔드가 응답하지 않습니다.' : undefined}
```

```tsx
        <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
          막대는 bp(왼쪽 축) · 선 둘은 수준 %(오른쪽 축). 두 선의 차에 100 을 곱한 것이
          막대이므로 셋이 같은 수를 말합니다. 한 축에 올리면 bp 의 폭이 축을 지배해 커브가
          평평한 직선으로 보입니다.
        </p>
```

```tsx
        <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
          열마다 수준(bp)과 변화를 나란히 둡니다. 레거시가 주는 순서를 그대로 세웁니다 —
          신용 사다리 순입니다.
        </p>
```

```tsx
          <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
            위의 표·그림과 <strong>다른 원천</strong>이에요. 위는{' '}
            <span className="sr-mono">{src?.table ?? 'credit_matrix'}</span> 의 보간 커브({u.asof}{' '}
            기준)이고 여기는 ECOS 의 지표물 종가({rates.asof} 기준)예요 — 테너 이름이 비슷해도
            같은 수가 아니라서 한 그림에 올리지 않았어요. 순서는 덤프가 정한 데스크 순서(3년·10년
            먼저)를 그대로 지킵니다. 타일 선은 날짜 비례가 아니라 점 순번이에요 — 날짜가 중요한
            비교는 계열을 고르는 그림으로 보세요.
          </p>
```

```tsx
volumeNote="코이핀의 같은 틀에는 타일 바닥에 옅은 거래량 막대가 깔립니다. 우리는 안 그려요 — 장외 채권에는 종목별 거래량이라는 수가 애초에 없어요(체결이 T+1 이고 종목으로 안 모여요). 빈 막대를 그리면 「거래가 없었다」로 읽힙니다."
```

```tsx
unitNote="전부 % · 타일마다 아래·위가 다릅니다(오른쪽 눈금)"
```

```tsx
detail="python scripts/dump_macro_core.py --write 를 돌리면 생깁니다. 이 화면의 본 원천(/api/universe)에는 이력이 없어서, 이력은 이 덤프만 책임집니다."
```

## curve/vol

```tsx
      <LineageRow>
        <Panel fold title="이 화면이 못 그리는 것" status="empty">
          <ul className="flex flex-col gap-2">
            <li>
              <div className="text-strong">레인지 돌파</div>
              <div className="text-label text-[var(--color-fg-secondary)]">
                돌파를 세려면 「어느 레인지를 돌파로 볼 것인가」를 먼저 정해야 하는데 주간
                리포트에 그 규약이 없습니다. 분포 자리(백분위)로 대신 적었습니다.
              </div>
            </li>
            {(d?.absent ?? [])
              .filter((a) => a.id === 'position' || a.id === 'govt10y')
              .map((a) => (
                <li key={a.id}>
                  <div className="text-strong">{a.label}</div>
                  <div className="text-label text-[var(--color-fg-secondary)]">{a.reason}</div>
                </li>
              ))}
            {sf != null && sf.missingNodes.length > 0 && (
              <li>
                <div className="text-strong">표면의 빈 노드</div>
                <div className="text-label text-[var(--color-fg-secondary)]">
                  {sf.missingNodes.join(' · ')}
                </div>
              </li>
            )}
          </ul>
        </Panel>
      </LineageRow>
```

```tsx
detail={`아직 덤프를 안 돌렸습니다. ${RISK_HOWTO}`}
```

```tsx
            <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
              {`분포는 구르는 σ${SIGMA_SHORT_DAYS} 을 날마다 다시 재서 최근 ${DIST_WEEKS}주(${rows[0]?.obs ?? 0}개 관측) 안의 분위를 잡은 것입니다. 현재선이 P90 위에 있으면 평소보다 큽니다.`}
            </p>
```

```tsx
            <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
              {`σ 는 종가-종가 표본 표준편차 × √${TRADING_DAYS} · 연율 bp 입니다. σ${SIGMA_SHORT_DAYS} 의 상대표준오차는 1÷√(2×${SIGMA_SHORT_DAYS}) = 16% 이므로 한 칸 차이를 신호로 읽지 않습니다.`}
            </p>
```

```tsx
              {`종가-종가 표본 표준편차 × √${TRADING_DAYS}. 부록이 적어 둔 대로 Yang-Zhang 은 2026-08-21 에 은퇴했습니다 — 실측 효율이 종가-종가 대비 1.0~2.3배로 이론 최대 14배에 못 미쳤습니다.`}
```

```tsx
              {`${SIGMA_SHORT_DAYS}영업일과 ${SIGMA_LONG_DAYS}영업일. 분포 룩백은 ${DIST_WEEKS}주입니다.`}
```

```tsx
              <span className="sr-eyebrow">원천</span> 분포는 IRS 제로커브, 표면은 레거시
              `/api/surface` 입니다. 주간 리포트는 국고 민평이라 같은 수가 아닙니다 — 국고 풀이
              2020년부터라 10년 룩백이 안 됩니다.
```

```tsx
detail={sfErr instanceof UpstreamDown ? '백엔드가 응답하지 않습니다.' : undefined}
```

```tsx
            <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
              색은 금리 수준의 농도입니다 — 방향색이 아닙니다. 같은 자료를 면으로 봅니다.
            </p>
```

```tsx
ariaLabel={`커브 표면 — ${sf.tenors.length}개 구간 × ${sf.dates.length}개 시점, 색이 진할수록 금리가 높습니다`}
```

## curve/_parts.tsx

```tsx
              <p className="text-label text-[var(--color-fg-secondary)]">
                이 테너의 이력은 커브 이력 덤프에 없어요. 덤프가 싣는 것은 국고
                1Y·2Y·3Y·5Y·10Y·20Y·30Y·50Y 이고, 왼쪽 표는 레거시의 테너라 6M·9M·1.5Y·7Y 가
                더 있어요. 없는 것을 지어내지 않아요.
              </p>
```

```tsx
            <p className="text-label mt-2 text-[var(--color-fg-secondary)]">
              한 테너를 세로로 자른 것입니다 — 같은 만기의 국고 · 크레딧 스프레드(국고 대비 bp) ·
              스왑스프레드 · 선물이 한 표에 섭니다. 스프레드의 변화는 좁아지면 보유 채권이
              강세라 초록이고, 퓨처스왑은 좋/나쁨을 포지션이 말하므로 색이 없습니다.
              {droppedN > 0 &&
                ` 원천의 ${atTenor.length}계열 중 ${droppedN}계열(회사채 AA+ · AA · AA− · A)은 오너 결정으로 뺐습니다.`}
            </p>
```

## 지운 그릇 셋 — `cal/_parts.tsx`

`Sources` · `Gaps` · `Note` 를 파일에서 지웠다(위 블록들이 그 셋의 **마지막 사용처**였다).
앞 둘은 계보를 그리는 부품이고 `Note` 는 그 계보를 설명하는 산문의 그릇이다.
⚠ 되살리려면 **그릇이 아니라 자리**를 먼저 정해라 — 그릇만 되살리면 다음 사람이 같은
산문을 같은 자리에 다시 쓴다. 옛 몸통은 `scratchpad/sweep3/orig/cal__parts.tsx` 에 있다.

## 판정어 — `lib/curve.ts`

```ts
export const RANGE_WORDS = [
  '1년 최저 부근이에요',
  '1년 레인지 아래쪽이에요',
  '1년 레인지 한가운데예요',
  '1년 레인지 위쪽이에요',
  '1년 최고 부근이에요',
] as const
export const RANGE_WORD_UNKNOWN = '1년 자리를 아직 못 쟀어요'
```

[OWNER 2026-11-03] 「건조하게는 **「1년 레인지 위쪽」**이다」 ⇒ 말끝을 잘랐다.
가치중립(싸다·비싸다를 안 쓴다)은 그대로이고, 두 규약 모두 `lib/curve.test.ts` 가 못박는다.
⚠ 이 낱말은 `curve/curve/Spreads.tsx`(이 레인 범위 밖)도 쓴다 — 거기도 같이 건조해졌다.

## 「안 지은 것」의 글자 — 덤프가 싣고 화면이 그리던 것

위 블록들은 그 글을 **그리는 JSX** 다. 글자 자체는 덤프 안에 있어서 여기 같이 붙인다 —
안 그러면 「2027년 FOMC 확률을 왜 안 짓나」를 읽으려고 JSON 을 열어야 한다.
**2026-11-03 에 읽은 값**이고, 덤프가 다시 돌면 바뀐다(정본은 덤프다).

### `public/data/macro_bbg.json`

**absent**

- **2027년 FOMC 확률** — store_clean/fed_calendar.parquet 의 FOMC 행이 2026-12-09 까지예요. FF 선물은 12개월 앞까지 있지만 회의 날짜가 없으면 그 달의 며칠에 금리가 바뀌는지 모르고, 날짜를 지어내면 확률이 통째로 틀려요. 그래서 날짜가 있는 회의만 내요.
- **금통위 25bp 계단 확률** — 한국에는 월평균 정책금리 선물이 없어요. 정책기대-한국 세 계열은 CD 스왑이고 CD91 을 바닥으로 하므로 기준금리 대비 스프레드에 CD 베이시스가 섞여 있어요. 그 스프레드를 25bp로 나누면 확률처럼 보이지만 베이시스만큼 틀려요 — 그래서 스프레드만 적고 확률은 내지 않아요.

**unused.groups**

- **환율** — FX 탭 담당 — lib/fx.ts 와 app/(shell)/fx 가 읽어요.
- **실질실효환율** — FX 탭 담당.
- **주가지수** — 매크로 탭의 질문(정책이 어디로 가나)에 쓰이지 않아요.
- **M7** — 주식 개별종목이라 이 데스크 범위 밖이에요.
- **커머디티** — FX · 원자재 탭 담당.
- **CDS-5Y** — 크레딧 탭 담당.
- **크레딧-AI인프라** — 크레딧 탭 담당.
- **회사채-하이퍼스케일러** — 크레딧 탭 담당.

### `public/data/macro_core.json`

**absent**

- **4.2.1. 소비자물가지수 (ECOS 901Y009)** — 한은 공표 일정표(bok_schedule)에 이 통계 코드의 공표 행이 없어요. 공표 시각을 증명할 수 없어서 날짜만 보고 그리지 않아요.
- **1.5.3. 주요 국공채 발행액/잔액 (ECOS 191Y001)** — 한은 공표 일정표(bok_schedule)에 이 통계 코드의 공표 행이 없어요. 공표 시각을 증명할 수 없어서 날짜만 보고 그리지 않아요.
- **GDP 트리맵 (칸 크기 = GDP)** — store_clean 의 parquet 35개에 나라별 GDP 가 없어요. 올 자료는 GMD(anansi 플러그인, 1850~2031)인데 MCP 로만 닿고 덤프 스크립트가 못 불러요. 트리맵 자체는 FX 탭에서 KRX 선물 거래대금으로 서 있어요.
- **미 충격 → 원화 ΔEXP/ΔTP 2×2 경로행렬** — 원화 일별 금리가 ECOS 에 286일(2025-08-28~)뿐이라 회귀 계수를 이 자료로 다시 낼 수 없어요. 계수는 krw-transmission-path 레인의 산출물이고 이 화면은 분해된 «수준»만 보여요.

### `public/data/calendar.json`

**absent**

- **금통위 일정** — bok_schedule.parquet 은 한은 «통계 공표» 일정 51종이고 금통위 항목이 0개예요. 최대 날짜도 2026-10-29 로 과거라 다음 일정이 없어요.

### `macro_bbg.fed` — 「계산 방법과 한계」 패널이 적던 글

**method**

> 30일 연방기금선물은 그 달의 일별 실효연방기금금리(EFFR)를 달력일로 평균한 값에 결제돼요. 회의가 그 달 D일이고 그 달이 N일이면 암묵평균 = (D x 회의전 + (N-D) x 회의후) / N 이므로, 회의후 금리 = (N x 암묵평균 - D x 회의전) / (N-D) 로 풀려요. 새 금리는 결정 다음 날부터 듣는다고 봐요(실측: 결정 2026-09-16, EFFR 반영 09-17). 회의가 월말이라 남은 날이 그 달의 25%보다 적고 다음 달에 회의가 없으면, 분모가 작아 잡음이 커지므로 다음 달 계약을 그대로 회의후 금리로 써요. 마지막으로 기대 변화폭을 25bp 계단 둘에 나눠요 — k = 변화폭/0.25 일 때 floor(k)와 그 다음 계단에 (1-소수부)와 소수부를 줘요.

**limits**

- CME 공식 FedWatch 수치와 다를 수 있어요. 우리 계산이고, 그쪽은 우리가 못 보는 호가와 결제 규약을 써요. 두 수가 다르면 공식판이 정본이에요.
- 결과를 인접한 두 계단에만 나눠요. 그래서 0bp와 50bp에 동시에 확률이 붙는 꼬리 모양은 이 계산이 표현하지 못해요.
- EFFR과 목표 범위 중앙이 벌어지면 앵커가 흔들려요. 2020년 3월 실측으로 그 차가 50bp를 넘은 날이 있어요 — 앵커 대사 수가 그걸 보여 줘요.
- 한 달에 FOMC가 둘이면 계약 하나로 두 회의를 가를 수 없어요. 표본 63회에는 그런 달이 없었어요.

**bok.note · bok.reconNote · indicators.note**

- CD 스왑은 CD91 을 바닥으로 해서 기준금리 대비 스프레드에 CD 베이시스가 섞여 있어요. 확률로 읽지 말고 스프레드로 읽어요 — 변화분은 베이시스가 천천히 움직이니까 기대의 이동을 거의 그대로 읽어요.
- 원천의 변동폭과 KORP7DR 기준금리 계열의 변화가 몇 회 일치하나를 세요. 결정 칸이 빈 회의는 동결로 메우지 않고 비워 둬요 — 옆 칸의 기준금리 변화가 0bp 인 것으로 읽으면 돼요.
- 기준일은 그 값이 원천에 처음 나온 날이에요. 2026-08-14 전 구간은 월말(관측 기간 끝)에 한 행씩 들어 있어서 공표 전 날짜에 값이 앉아 있을 수 있어요 — 그래서 최신값과 직전 계단만 읽고 과거 구간으로 회귀를 돌리지 않아요.

### `macro_core` — 화면이 그리던 산문 둘

- `dash.recon.note` — 원화 성장률과 「달러 성장률 × 환율 변화」의 차가 잔차예요. 정의가 다른 두 통계(OECD 총수출 대 한은 상품수출)라 정확히 0 이 되지는 않아요 — 수준이 맞는지만 봐요. 환율은 그 달 평균이에요.
- `embargo.rule` — ECOS 의 date 열은 관측 기간이고 공표 시각이 아니에요. 공표를 증명한 계열만 그려요 — bok_schedule 의 publict_at_kst 조인(schedule) 또는 그날 장의 관측치(market-daily). 증명 못 한 것은 0 이 아니라 못 잰 것이라 비워 둬요.

⚠ `embargo.rows[].detail` 은 **아직 화면에 선다**(공표 엠바고 표의 「까닭」 열).
   그 글자는 화면이 쓴 것이 아니라 덤프가 실어 보낸 것이라 고칠 자리가
   `scripts/dump_macro_core.py` 다 — 이 레인에서 안 건드렸다.
