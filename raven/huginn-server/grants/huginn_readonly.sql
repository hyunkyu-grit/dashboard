-- Huginn 읽기 전용 계정 — **생성된 파일이다. 손으로 고치지 말 것.**
--   다시 뽑기: .venv/Scripts/python gen_grants.py --write
--   지키는 자: tests/test_grants_script.py (허용 목록과 이 파일이 갈리면 빨개진다)
--
-- 스키마 6개 · 표 36개. 그 밖에는 **아무 권한도 없다.**
-- ⛔ 이 파일을 세션에서 실행하지 않았다. 실행은 데이터 엔지니어 + 오너 결정이다.
--
-- ★ `information_schema` 에는 GRANT 를 주지 않는다 — MariaDB 가 늘 노출하되
--   **그 계정이 권한을 가진 객체만** 보여 준다. 그래서 권한을 좁히면
--   `schema_peek` 과 `freshness` 가 저절로 허용 목록만 보게 된다(코드 가드의 짝).
-- ★ `mysql`·`performance_schema`·`sys`·`auth` 는 **이름조차 안 나온다** —
--   지금 계정은 그것들을 읽는다(2026-11-24 실측). 그게 이 파일의 목적이다.

-- ── 1. 계정 ───────────────────────────────────────────────────────────
CREATE USER IF NOT EXISTS 'huginn_ro'@'localhost' IDENTIFIED BY '<<PUT-A-STRONG-PASSWORD-HERE>>';
-- 세션을 읽기 전용으로 **서버가** 묶는다(코드 쪽 `SET SESSION … READ ONLY` 의 짝).
ALTER USER 'huginn_ro'@'localhost' WITH MAX_USER_CONNECTIONS 8;

-- ── 2. 표 단위 SELECT — 이것이 전부다 ───────────────────────────────
--   DB_FI(by ky) (4개)
GRANT SELECT ON `DB_FI(by ky)`.`국고통안_주체별순매수(daily)` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `DB_FI(by ky)`.`시가평가(daily)` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `DB_FI(by ky)`.`크레딧스프레드(daily)` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `DB_FI(by ky)`.`휴장일` TO 'huginn_ro'@'localhost';

--   bbg_data (1개)
GRANT SELECT ON `bbg_data`.`timeseries` TO 'huginn_ro'@'localhost';

--   ecos (3개)
GRANT SELECT ON `ecos`.`items` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `ecos`.`series` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `ecos`.`tables` TO 'huginn_ro'@'localhost';

--   infomax (12개)
GRANT SELECT ON `infomax`.`daily_data_pool_v3` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax`.`daily_ktb_price` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax`.`daily_lktb_price` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax`.`국고통_당일대차거래` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax`.`국고통_당일대차잔량` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax`.`국고통_상장잔액` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax`.`국고통_외국인_잔고수량` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax`.`국고통_전체_순매수거래량` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax`.`국채_발행정보` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax`.`국채_입찰` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax`.`입찰수급_3년` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax`.`통안채_발행정보` TO 'huginn_ro'@'localhost';

--   infomax_API (13개)
GRANT SELECT ON `infomax_API`.`check_fut_investor_daily` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax_API`.`check_rp_hist` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax_API`.`check_rp_intraday` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax_API`.`credit_supply_daily` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax_API`.`investor_intra` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax_API`.`irs_infomax` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax_API`.`kofia_siga_matrix` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax_API`.`ktb_auction_result` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax_API`.`ktb_investor` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax_API`.`msb_auction_schedule` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax_API`.`msb_buyback_result` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax_API`.`msb_regular_result` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `infomax_API`.`swap_hist` TO 'huginn_ro'@'localhost';

--   <dbname> (3개)
GRANT SELECT ON `<dbname>`.`credit_matrix` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `<dbname>`.`mkt_futures_investor_close` TO 'huginn_ro'@'localhost';
GRANT SELECT ON `<dbname>`.`mkt_irs_close` TO 'huginn_ro'@'localhost';

-- ── 2b. ⚠ 자매 표 묶음 — **사람이 펼쳐야 한다** ─────────────────────
--   아래는 레지스트리가 «묶음»으로 든 이름이고 위 GRANT 에는 신선도를 재는
--   **대표 한 장**만 들어 있다. MySQL 의 GRANT 는 표 이름에 와일드카드를
--   안 받으므로 이 자가 메울 수 없다 ⇒ 같은 패턴의 표를 **다 펼쳐** 같은
--   GRANT 를 줘라. 대표만 열면 모델이 자매 표를 물을 때 1142 로 조용히
--   거절당하고, 그 침묵은 「자료가 없다」와 구별되지 않는다.
--   infomax.국고통_*_순매수거래량
--   infomax.국고통_*_잔고수량
--   infomax.입찰수급_*년

FLUSH PRIVILEGES;

-- ── 3. 확인 ───────────────────────────────────────────────────────────
SHOW GRANTS FOR 'huginn_ro'@'localhost';
--   표 수가 위와 같아야 한다.
SELECT TABLE_SCHEMA, COUNT(*) AS tables_visible
  FROM information_schema.TABLES GROUP BY TABLE_SCHEMA ORDER BY TABLE_SCHEMA;
--   기대: DB_FI(by ky)=4, bbg_data=1, ecos=3, infomax=12, infomax_API=13, <dbname>=3
--   `mysql`·`performance_schema`·`sys` 가 **한 줄도 안 나와야** 한다.
-- 쓰기가 막혔나 (둘 다 거부돼야 한다):
--   INSERT INTO `<dbname>`.`mkt_irs_close` (irs_date) VALUES ("2000-01-01");
--   SELECT user, password FROM mysql.user LIMIT 1;

-- ── 4. 바꿔 끼우는 자리 · 무엇이 달라지나 ───────────────────────────
-- 설정 열쇠: `huginn-server/.env` 의 **HUGINN_DB_USER · HUGINN_DB_PASSWORD**
--   (`config.toml` 이 아니다 — 자격은 `.env` 에만 산다. `huginn/config.py::ENV_KEYS`)
--   `HUGINN_DB_HOST`·`PORT`·`NAME` 은 그대로. 바꾼 뒤 **서버 재기동**이 필요하다.
--
-- 달라지는 것 (실측 2026-11-25):
--   · `freshness`  — 멀쩡하다. FRESH 의 표 전부에 권한이 있다(시험이 지킨다).
--   · `sql_read`   — 위 표 밖은 1142 로 거부된다. **그게 목적이다** —
--                    코드 가드와 권한이 처음으로 같은 경계를 본다.
--   · `schema_peek` — ⚠ **탐색이 좁아진다.** MariaDB 가 권한 있는 객체만 보이므로
--                    안 준 표는 **이름조차** 안 나온다. 「없다를 적기 전에 여기부터
--                    본다」는 그 도구의 쓰임이 「준 것만 확인한다」로 바뀐다.
--                    ⇒ 새 표를 쓰려면 **권한을 먼저** 늘려야 한다(오너 결정).
--   · ✅ `kbond`    — **2026-11-25 에 `allow_schemas` 에서 빠졌다**(오너 결정:
--                    딜러 이름이 붙은 호가 자료는 정해지기 전까지 Huginn 이 안 본다).
--                    빼기 전에도 권한이 **한 줄도 없었다**(쓰는 도구·레지스트리
--                    항목 0) ⇒ 이 파일은 그 결정 전후로 **바이트가 같다**.
--                    그래서 이 계정으로 바꾸는 일과 그 결정은 서로 무관하다.

-- ── 5. 되돌리기 ───────────────────────────────────────────────────────
-- REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'huginn_ro'@'localhost';
-- DROP USER 'huginn_ro'@'localhost';
--   되돌리면 Huginn 은 `.env` 의 옛 계정으로 돌아간다 — 서버 재기동이 필요하다.
