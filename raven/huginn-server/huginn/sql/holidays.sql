-- 휴장일 — `DB_FI(by ky)`.`휴장일` (실측 2026-11-24: 350행 · 기준일 최신 **2026-10-09**)
--
-- ★★★ 이 표는 **지난 휴장일의 기록**이고 앞날을 안 담는다(최신이 10-09 다).
--   그래서 `event_calendar` 는 「다음 주 일정」을 **못 답한다** — 그 사실을 `absent` 에
--   적는다. 앞을 보는 달력(지표 공표·FOMC)은 `03_data/collect/store_clean` 의 parquet
--   이고 그건 pyarrow 가 필요해서 이번 판에 안 들였다.
SELECT CAST(기준일 AS CHAR) AS d, 확인경로
FROM `DB_FI(by ky)`.`휴장일`
WHERE 기준일 > DATE_SUB(%(asof)s, INTERVAL %(days)s DAY)
  AND 기준일 <= DATE_ADD(%(asof)s, INTERVAL %(ahead)s DAY)
ORDER BY 기준일 DESC
