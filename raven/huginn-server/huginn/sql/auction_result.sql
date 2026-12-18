-- 국고채 입찰 결과 — `infomax_API`.`ktb_auction_result`
-- (실측 2026-11-24: 2,211행 · 입찰일 최신 2026-11-24 · 24열)
--
-- ★ `부분낙찰률` 이 **있다.** 읽기 전용 패스에서 UNKNOWN 으로 올려 둔 자리이고
--   SHOW COLUMNS 로 확인했다(`decimal(5,1)`).
-- 구분(실측 최근 1년): 경쟁 · 비경쟁Ⅱ · 비경쟁Ⅲ(스트립) · 교환매입 · 교환발행 · 매입
--   ⚠ 교환·매입 줄은 `만기물` 이 NULL 이다 — 만기물로 거르면 그 줄이 사라진다.
-- 금액 단위는 억원(앞 세션 실측).
SELECT
  CAST(입찰일 AS CHAR) AS asof, 구분, 만기물, 종목명,
  입찰금액, 응찰금액, 응찰률, 낙찰금액, 낙찰금리,
  최저낙찰금리, 최고낙찰금리, 부분낙찰률, 기관수
FROM `infomax_API`.`ktb_auction_result`
WHERE 입찰일 <= %(asof)s
  AND 입찰일 > DATE_SUB(%(asof)s, INTERVAL %(days)s DAY)
ORDER BY 입찰일 DESC, 구분, 만기물
