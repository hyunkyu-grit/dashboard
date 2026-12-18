-- IRS 종가 — `<dbname>.mkt_irs_close` (실측 2026-11-24: 2,693행 · irs_date 최신 2026-11-23)
--
-- 열은 `irs_date` + `irs_6m irs_9m irs_1y irs_18m irs_2y irs_3y irs_4y irs_5y irs_6y
-- irs_7y irs_8y irs_9y irs_10y` + `call_rate` + `cd_rate` 열여섯이 전부다(SHOW COLUMNS 실측).
-- ⚠ 1D·15Y·20Y·30Y 는 **이 표에 없다**. 없는 테너를 물으면 도구가 `absent` 에 적는다.
--
-- 두 날을 한 번에 받아 **변화**를 같이 낸다 — 변화는 셈이고 모델이 하지 않는다.
SELECT
  CAST(irs_date AS CHAR) AS asof,
  irs_6m, irs_9m, irs_1y, irs_18m, irs_2y, irs_3y, irs_4y, irs_5y,
  irs_6y, irs_7y, irs_8y, irs_9y, irs_10y, call_rate, cd_rate
FROM <dbname>.mkt_irs_close
WHERE irs_date <= %(asof)s
ORDER BY irs_date DESC
LIMIT 2
