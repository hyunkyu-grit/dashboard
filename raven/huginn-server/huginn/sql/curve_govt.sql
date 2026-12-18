-- 국고·크레딧 커브 — `<dbname>.credit_matrix`
-- (실측 2026-11-24: 20,292행 · bas_dt 최신 2026-11-23 · bond_type 열둘 각 1,691일)
--
-- bond_type: KTB(국고) MSB(통안) KDB(산금) SPB(특수) BD(은행) CARD(카드) OFB(기타금융)
--            CB1..CB5(회사채, 등급순)
-- 테너 열 열셋: rt_3m rt_6m rt_9m rt_1y rt_18m rt_2y rt_30m rt_3y rt_5y rt_7y rt_10y
--               rt_20y rt_30y
-- ⚠ **MSB 는 3Y 넘는 테너가 «없다».** 그 칸의 0.0 은 **금리가 아니라 빈 칸을
--   메운 값**이다(이 표는 결측을 NULL 이 아니라 0.0 으로 채운다 — NULL 은 전
--   구간에 0개다). 0 을 금리로 읽으면 「통안 10년 0.00%」가 되고 10Y−3Y 가
--   **−368bp** 로 나온다 — 데스크 수치처럼 생긴 쓰레기다.
--   ⇒ 도구(`tools.sql_read`·`curve_level`)가 그 칸을 **null 로 바꿔** 돌려주고
--     `zeroFilledCells` 에 센다. 집계(`AVG`·`MIN`)는 **실행 전에 거부**된다.
--   ⚠ 앞 판의 이 주석은 「0.0 이 **실제 값**이다 … 도구가 0.0 을 그대로
--     넘긴다」라고 적혀 있었다. 뜻이 **뒤집혀** 있었고(의도는 「그 테너가
--     없다」), 1a(2026-12-02) 뒤로는 「그대로 넘긴다」도 **거짓**이다.
SELECT
  CAST(bas_dt AS CHAR) AS asof, bond_type,
  rt_3m, rt_6m, rt_9m, rt_1y, rt_18m, rt_2y, rt_30m, rt_3y, rt_5y, rt_7y,
  rt_10y, rt_20y, rt_30y
FROM <dbname>.credit_matrix
WHERE bas_dt IN (
        SELECT bas_dt FROM (
          SELECT DISTINCT bas_dt FROM <dbname>.credit_matrix
          WHERE bas_dt <= %(asof)s ORDER BY bas_dt DESC LIMIT 2
        ) d
      )
  AND bond_type IN %(types)s
ORDER BY bas_dt DESC, bond_type
