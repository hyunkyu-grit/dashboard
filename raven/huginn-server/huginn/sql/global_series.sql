-- 해외·환율·원자재 계열 — `bbg_data`.`timeseries`
-- (실측 2026-11-24: 297,337행 · trade_date 최신 2026-11-23 · 7열)
--
-- 열: trade_date category item ticker field value inserted_at
-- category 는 29 종(실측): 환율 29계열 · 커머디티 22 · 주가지수 21 · 경제지표-미국 21 ·
--   정책기대-미국 17 · 실질실효환율 15 · 금리-미국 10 · 금리-한국 8 · … · 금리-호주 2
-- ★ `field` 를 꼭 건다. 한 ticker 에 여러 field 가 있고 섞으면 수가 뜻을 잃는다.
SELECT
  CAST(trade_date AS CHAR) AS asof, category, item, ticker, field, value
FROM `bbg_data`.`timeseries`
WHERE trade_date <= %(asof)s
  AND trade_date > DATE_SUB(%(asof)s, INTERVAL %(days)s DAY)
  AND field = %(field)s
  AND category IN %(categories)s
ORDER BY trade_date DESC, category, ticker
