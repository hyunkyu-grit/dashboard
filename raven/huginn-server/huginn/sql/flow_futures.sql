-- 국채선물 투자자별 일별 순포지션 — `infomax_API`.`check_fut_investor_daily`
-- (실측 2026-11-24: 75,616행 · trade_date 최신 20261123 · 19열)
--
-- ⚠⚠ `trade_date` 는 **CHAR(8)** 이다(`20261123`). DATE 가 아니므로 날짜 비교를
--    글자로 한다 — `DATE_SUB` 을 쓰려면 변환이 한 겹 더 들어간다.
-- product: KTB3 · KTB10 · KTB30
-- ★★★ `investor_nm` 열여섯에 **합계 줄이 섞여 있다**: 기관계 · 종합계 · 기타합계 ·
--   미분류. 그걸 같이 더하면 **두 번 센다.** 그래서 제외 목록을 여기 글자로 둔다 —
--   코드로 거르면 다음 사람이 이 사실을 못 본다.
SELECT
  trade_date AS asof, product, investor_nm,
  net_qty, buy_qty, sell_qty, net_amt
FROM `infomax_API`.`check_fut_investor_daily`
WHERE trade_date <= %(asof)s
  AND trade_date >= %(since)s
  AND product IN %(products)s
  AND investor_nm NOT IN ('기관계', '종합계', '기타합계', '미분류')
ORDER BY trade_date DESC, product, investor_nm
