"""덤프 **전부**를 «한 바퀴» — 순서·실패·시각을 한 곳에서 다룬다 → `public/data/*.json`.

⚠ **수를 여기 적지 않는다.** 앞 판 머리말은 「19개」라 적어 뒀고 그사이 26개가 됐다 —
  세는 자는 아래 `STEPS` 와 `python scripts/dump_all.py`(인자 없이) 자신이다.

    python scripts/dump_all.py                         # 무엇을 어떤 순서로 돌릴지 찍어만 본다(안 돈다)
    python scripts/dump_all.py --write                 # 전부 --write 로 돌린다(아침 전용 today_card 는 뺀다)
    python scripts/dump_all.py --write --morning       # today_card 까지 — 09:00 개장 전 사전등록 창
    python scripts/dump_all.py --write --kind sql      # 사내 MariaDB 를 읽는 것만(장마감 뒤 재갱신)
    python scripts/dump_all.py --write --only scan_ta,flow_intraday
    python scripts/dump_all.py --write --skip scan_ta
    python scripts/dump_all.py --probe                 # 자식을 --write 없이 돌려 배관만 본다(파일 안 씀)

**왜 있는가.** `scripts/dump_*.py` 가 19개(+공용 `dump_macro_common.py`)인데 전부 손으로 돌려야
`public/data/*.json` 이 갱신됐다. 네 세션이 「자동화 미설정」을 보고하고 그대로 뒀다. 20개를
예약작업 20개로 걸면 순서(today → today_card)·실패·소요가 스무 자리에 흩어진다. 그래서
**한 바퀴를 한 프로세스**가 돌고, 예약작업은 이 파일 하나를 세 시각에 건다
(`scripts/register_dump_tasks.ps1`).

── 규율 ────────────────────────────────────────────────────────────────────────
① **하나가 죽어도 다음을 돈다.** 종료코드는 실패한 덤프의 **수**다(0 이면 전부 성공). 예약작업
   의 `LastTaskResult` 가 그 수를 그대로 들고, 상황판(`ops-board/collect_status.py`)이 0 이
   아니면 빨갛게 칠한다 — 「조용히 실패」가 이 레인의 병이라 종료코드를 삼키지 않는다.
② **rc 0 인데 산출물이 안 바뀌면 실패다.** 「썼다」와 「돌았다」는 다르다 — argv 를 잘못
   받아 「안 썼다」를 찍고 0 으로 끝나는 길이 실제로 있다(`--write` 를 `sys.argv` 로 보는
   스크립트들). 그래서 돌기 전후의 **mtime** 을 견준다. 예외는 `today_card` 하나 —
   「한 번 쓰면 안 고친다」가 그 파일의 규율이라 두 번째부터는 안 바뀌는 게 정상이다.
③ **등록되지 않은 덤프가 디스크에 생기면 죽는다.** `dump_*.py` 가 하나 늘었는데 여기 없으면
   그 덤프는 영영 손으로만 돌게 된다 — 그걸 조용히 지나치지 않고 2 로 죽는다(`check()`).
④ **순서는 의존 순서다.** `today_card` 는 `today` 가 쓴 `today_snapshot.json` 을 읽는다.
   느린 SQL 은 **뒤**에 둔다 — 아침 바퀴에서 09:00 전에 카드가 먼저 적히게.
⑤ **로그는 파일에.** 예약작업은 콘솔이 없다(`conhost --headless`). `scripts/logs/` 에
   날짜별 로그와 `dump_all.last.json`(기계가 읽는 요약)을 남긴다. 값은 어디에도 안 찍는다
   (자식이 DB 접속정보를 찍지 않으니 자식 출력을 그대로 받아도 된다).

── 자식에게 주는 환경 ─────────────────────────────────────────────────────────────
`PYTHONUTF8=1`·`PYTHONIOENCODING=utf-8` — 자식들이 ★·⛔·한글을 찍는다. 예약작업의 콘솔은
cp949 라 이게 없으면 **print 에서** UnicodeEncodeError 로 죽는다(산출물은 멀쩡한데 rc 1).
`BW_MYSQL_*` 는 사용자 환경변수에 있고 같은 사용자의 Interactive 작업이 상속한다 — 여기서
기본값으로 때우지 않는다(`dbro.py` 의 규율과 같다).
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import subprocess
import sys
import time
from dataclasses import dataclass
from pathlib import Path

HERE = Path(__file__).resolve().parent          # apps/web/scripts
WEB = HERE.parent                               # apps/web
DATA = WEB / "public" / "data"
LOGS = HERE / "logs"
#   리포 뿌리의 `tools/` — 경보 자가 거기 있다(U3).
ROOT_TOOLS = WEB.parent.parent / "tools"

#   공용 모듈 — 덤프가 아니다. 여기 적힌 것(과 이 파일 자신)만 「덤프가 아닌 dump_*.py」로 인정한다.
#   이름은 `dump_` 를 뗀 것이다(`check()` 가 그렇게 센다).
LIBS = {"macro_common", Path(__file__).stem[len("dump_"):]}

#   ★★★ **제 예약작업으로 따로 도는 덤프** — 밤 한 바퀴(`STEPS`)에 **일부러** 안 넣은 것.
#     줄마다 **작업 이름과 까닭**을 적는다. 까닭 없는 줄은 항목이 아니다.
#
#   ⚠⚠ **이 갈래가 없어서 2026-11-24~26 에 예약 덤프가 여섯 번 조용히 죽었다.**
#     `dump_orderbook.py` 가 11-24 에 생겼고 제 작업으로 돌고 있었는데, `check()` 는
#     「디스크에 있는데 목록에 없는 덤프」로 읽어 **한 바퀴 전체를 rc 2 로** 죽였다.
#     예약작업의 결과 코드는 `conhost.exe` 의 것이라 **0 으로 찍혔고**(파이썬 rc 가 아니다)
#     `launch.log` 에는 줄이 계속 쌓여서 「돌고 있다」처럼 보였다 — 그날치 로그와
#     `last.json` 이 11-24 에서 멈춘 것만이 신호였다.
#   ⇒ 새 덤프를 지으면 **셋 중 하나**를 반드시 고른다: `STEPS`(밤 한 바퀴) ·
#     `OWN_TASK`(제 작업) · `LIBS`(덤프가 아니다). 고르지 않으면 한 바퀴가 죽는다.
OWN_TASK = {
    "orderbook": "예약작업 `Argus-dump-orderbook` 이 따로 돈다 — 장외 메신저 호가는 장중 "
                 "책이라 밤 한 바퀴의 박자와 다르다(되감기 옵션 `--day`·`--asof` 가 있다). "
                 "밤에 같이 돌리면 같은 날 책을 두 번 뜬다. [2026-11-26 등재]",
}


@dataclass(frozen=True)
class Step:
    name: str          # dump_<name>.py
    kind: str          # parquet · sqlite · http · bbg · sql
    reads: str         # 무엇을 읽나(머리말에서 옮김 — 수는 적지 않는다, 낡으니까)
    out: str           # public/data/ 아래 산출물
    timeout: int = 600  # 초. 넘으면 죽이고 실패로 센다
    morning: bool = False   # --morning 에서만 돈다(09:00 전 사전등록)

    @property
    def script(self) -> Path:
        return HERE / f"dump_{self.name}.py"

    def product(self, today: dt.date) -> Path:
        return DATA / self.out.replace("<YYYYMMDD>", today.strftime("%Y%m%d"))


#   ★ 순서가 곧 의존 순서다. 앞이 뒤의 입력을 쓴다. 느린 SQL 은 끝에.
STEPS: list[Step] = [
    Step("today", "bbg", "bbg_data.timeseries 12계열 + store_clean/cboe.parquet",
         "today_snapshot.json", 300),
    Step("today_card", "http", "today_snapshot.json + :8200 /api/universe (09:00 전 사전등록 · 있으면 안 고침)",
         "today_cards/<YYYYMMDD>.json", 120, morning=True),
    #   ★ 2026-12-02 신설 (레인 SPEED) — `:8200` 의 **무거운 응답**을 떠 둔다.
    #     까닭: 화면 75개의 TTFB 중앙이 64 ms 인데 셋(`/scan/rv` 2,038 · `/curve/credit` 763
    #     · `/scan/mr` 511)만 꼭대기에 섰고 그 무게가 거의 전부 `:8200` 대기였다. 저쪽은
    #     **한 번에 하나**를 처리해서(나란히 불러도 TTFB 가 합에 앉는다) 우리 쪽에서
    #     빨리 부르는 길이 없다 ⇒ 안 부른다. 값은 `payload` 에 글자 그대로 담고 파일이
    #     없으면 읽는 쪽이 **살아 있는 `:8200`** 으로 떨어진다.
    #   ⚠ **순서가 뜻이 있다** — `today_card` 뒤, 나머지 앞. SQL 을 안 읽어 빠르고
    #     (실측 ~8초) 느린 단계가 `:8200` 을 같이 두드리면 저쪽 큐에서 서로 기다린다.
    Step("v2_cache", "http",
         ":8200 /api/{rv/analysis(h=6·h=3), rv/history 56칸, lab/creditdts, mr/board, "
         "mr/history 25벌} — 셈을 다시 하지 않고 응답을 그대로 떠 둔다",
         "v2_cache/_index.json", 300),
    #   ★ parquet 셋 **말고** `03_data/collect/out/` 의 CSV 둘도 읽는다. 앞 판 머리말에
    #     parquet 만 적혀 있어서 「이 덤프에 컨센서스가 없다」는 틀린 문장이 두 번 나왔다.
    Step("calendar", "parquet",
         "store_clean fed_calendar·bls_schedule·bok_schedule + collect/out "
         "econ_calendar.csv(±7일 창) · econ_calendar_history.csv(과거 회차)",
         "calendar.json"),
    Step("calendar_tab", "parquet", "store_clean bok_schedule·fed_calendar·treasury_announced", "calendar_tab.json"),
    #   ★ 2026-11-10 신설 — [OWNER] 「국고채 발행 통계도 **캘린더로** 가야하고」. 캘린더
    #     묶음이라 여기에 둔다(`scan` 이 아니다). 한 표만 읽어 빠르다.
    Step("issuance", "sql", "infomax_API.ktb_auction_result — 경쟁입찰 응찰 강도", "issuance.json", 300),
    #   ★ 2026-11-24 신설 — [OWNER] 「add redemption and net issuance columns」.
    #     같은 캘린더 묶음이고 `issuance` 와 **짝**이다(발행 ↔ 상환). 사내 상장잔액
    #     표를 두 번 읽어 느리므로 넉넉히 준다.
    Step("ktb_redemption", "sql", "infomax.국고통_상장잔액 — 테너별 만기 상환",
         "ktb_redemption.json", 600),
    #   ⛔ **`flow_offshore` 를 거뒀다 — 2026-11-11.** 화면 `flow/offshore` 는 [job3
    #     2026-11-06] 에 은퇴했고(404) `lib/today.ts:577` 이 「**주인이 없다**」라고 이미
    #     적어 뒀다. 그런데 덤프는 **밤마다 계속 돌았다** — 읽는 코드 0(전수 grep).
    #     `tools/check_dump_consumers.py` 가 그 꼴을 세는 자이고, 이것이 그 자가 찾은
    #     **첫 번째 통째 고아**다. `fills` 를 거둔 그 모양 그대로 **스크립트와 같이**
    #     거둔다 — 여기서만 지우면 `check()` 가 rc 2 로 죽는다.
    #     되살리려면 `git log -- apps/web/scripts/dump_flow_offshore.py` 에 그대로 있다.
    #     ⚠ 원자료(CFTC COT · NY Fed PD)는 `03_data/collect` 가 계속 모은다 — 사라지는
    #       것은 **그걸 되모양 짓는 일**뿐이다.
    Step("macro_core", "parquet", "store_clean parquet 전부 + bok-mpc-sentiment 피처표", "macro_core.json"),
    Step("macro_fx", "parquet", "store_clean fred·bis_eer·krx_fut + krw-crs/out parquet", "macro_fx.json"),
    Step("news", "sqlite", "imx-brief research.db(읽기 전용) + sources.yaml", "news.json"),
    Step("risk", "http", ":8200 surface3d·dv01·universe/series", "risk.json"),
    Step("risk_factor", "http", ":8200 surface3d → PCA", "risk_factor.json"),
    #   ★ 2026-11-10 신설 둘. 같은 `:8200` 묶음이라 여기 붙인다.
    #   ⚠ 저쪽이 죽어 있으면 둘 다 `SystemExit` 으로 **그 단계만** 실패한다(규율 ①) —
    #     그게 옳다. 쓰기 전에 죽으므로 **앞 판 덤프가 그대로 남고** 화면은 어제 수를 띄운다.
    #     ⛔ 빈 덤프로 덮지 마라 — 멀쩡한 자료를 「자료 없음」으로 바꾸는 것이 더 나쁜 거짓이다.
    #   ★★★ 2026-11-30 신설 — **`momentum_sleeve` 보다 먼저**다 [개정 1 §1(1)].
    #     슬리브 거시 다리의 입력 넷을 받고(예약작업이 받는다 — 사람은 아무것도 고르지
    #     않는다) 영수증 한 장을 남긴다. 저 아래 `momentum_sleeve` 는 `:8200` 이 **이미
    #     구운 것**을 받아 오므로, 입력이 먼저 서야 같은 날 수가 맞는다.
    #   ⚠ 이 자는 **`public/data` 밖에도 쓴다**(`03_data` 의 세 레인) — 등록부의 다른
    #     단계와 다른 점이고, 그래서 산출물을 **영수증 JSON** 으로 뒀다. 한 바퀴가
    #     mtime 으로 「돌았나」를 세는 자리가 그 파일이다.
    #   ⚠ **원장 단계는 조건부로 돈다** — 개정 가지가 라이브 체크아웃에 머지되기 전에는
    #     까닭을 적고 건너뛴다(사전등록 원장에 승인 전 줄을 쓰지 않는다).
    #     느리다: ECOS 15계열 + NEER 전수 + OECD 네 측정 + 테마 재조립.
    Step("sleeve_inputs", "http",
         "ECOS 817Y002 15계열 + krw-neer pull_neer + OECD EDITION 빈티지 + build_themes "
         "(지문 7/7 대사) · 원장은 개정이 머지된 뒤에만",
         "sleeve_inputs.json", 1200),
    Step("momentum_sleeve", "http", ":8200 /api/momentum/sleeve (노브 0 · 저쪽이 굽는다)",
         "momentum_sleeve.json", 300),
    Step("mr_plan", "http", ":8200 /api/mr/plan (조건이 서버에 박혀 노브가 없다 · 25계열 백테스트)",
         "mr_plan.json", 900),
    Step("macro_bbg", "bbg", "bbg_data.timeseries 전계열 + fed_calendar + rawdata 금통위 원장", "macro_bbg.json"),
    #   ★ `macro_bbg` **뒤**다 — `fetch`·`step_row` 를 거기서 가져다 쓴다(복사하지 않는다).
    Step("macro_econ", "bbg",
         "bbg_data.timeseries 경제지표·금리 + store_clean bis_cbpol·oecd_vintage + econ_gmd.json",
         "macro_econ.json"),
    Step("fx_bbg", "bbg", "bbg_data.timeseries 환율·커머디티·실효환율 + fred.parquet + gdp.json", "fx_bbg.json"),
    #   ★ 2026-11-23 신설 — FICC › FX 탭의 **단기·자금 줄 열둘**. `fx_bbg` 뒤에 둔다
    #     (같은 탭이고, 저쪽이 먼저 떠야 화면이 반쪽으로 안 뜬다).
    #     ⚠ 원천이 **넷**이라 `fx_bbg` 에 끼우지 않았다 — 끼우면 저쪽의 원천 목록과
    #       기준일 줄이 뜻을 잃는다. 종류를 `sql` 로 적은 까닭은 셋이 SQL 이고 파케가
    #       하나(krw-crs)라서다. ⛔ **krw-crs 는 수집기가 없다**(설계) — 그 넷은 늘
    #       낡은 채로 오고, 덤프는 그 사실을 `stale` 로 넘기고 화면이 값을 안 그린다.
    Step("fx_funding", "sql",
         "DB_FI(by ky).시가평가(daily) MSB + bbg USGG3M·USGG12M + infomax_API.swap_hist KOFR"
         " + krw-crs/out crs_irs_basis.parquet",
         "fx_funding.json"),
    Step("credit_curve", "sql", "sim_portfolio.credit_matrix", "credit_curve.json"),
    Step("curve_hist", "sql", "bbg_data.timeseries(금리-한국) + sim_portfolio.credit_matrix — 커브·쌍 일별 이력",
         "curve_hist.json", 900),
    Step("flow_daily", "sql", "DB_FI(by ky).국고통안_주체별순매수(daily)", "flow_daily.json"),
    #   ★ 2026-11-10 신설 — 같은 수급 묶음. `ktb_investor`(유통) + `ktb_auction_result`(인수)를
    #     둘 다 읽어 PD 보정을 셈한다. 250거래일 창이라 느리다.
    Step("flow_pd", "sql", "infomax_API.ktb_investor + ktb_auction_result — PD 인수 보정",
         "flow_pd.json", 900),
    #   ★ 2026-11-12 신설 둘. Flow 재건축 Panel A 가 쓴다 — 둘 다 **아무도 안 읽던 표**를 연다.
    #   ⚠ 등록을 빼먹으면 `check()` 가 rc 2 로 죽어 **밤 한 바퀴 전체가** 안 돈다(아래 ⚠ 참고).
    #     `flow_futures` 는 어제 지었는데 등록이 빠져 있었다 — 같이 넣는다.
    Step("flow_futures", "sql",
         "infomax_API.check_fut_investor_daily(1,683일) + infomax.선물_발행정보 — 선물 일별 투자자별·롤 달력",
         "flow_futures.json", 300),
    #   ⚠ 이쪽은 **23거래일뿐**이다(2026-10-12~). 1년·3년 백분위는 원리상 못 만든다 —
    #     「없어서」가 아니라 「얕아서」다. 그래도 밤마다 돌려 하루씩 쌓는다.
    Step("flow_credit", "sql",
         "infomax_API.bis_otc_investor_daily — 크레딧 섹터별 투자자 순매수(side=순매수)",
         "flow_credit.json", 120),
    Step("flow_lending", "sql", "infomax.국고통_당일대차* + ktb_lending_balance", "flow_lending.json"),
    Step("flow_holdings", "sql", "infomax.국고통_*_잔고수량 9표", "flow_holdings.json", 900),
    #   ★ 2026-11-23 신설 — FLOW 모니터가 더 받는 셋(종목별 대차 «비율» 이력 · 잔존만기 칸 ·
    #     외국인 보유 비중). **새 파일이라 기존 `flow_*.json` 을 한 바이트도 안 고친다.**
    Step("flow_monitor", "sql",
         "infomax.국고통_당일대차잔량 × 발행액 · 만기일 · ktb_lending_balance.frgn_balance × 국고통_상장잔액",
         "flow_monitor.json", 900),
    Step("flow_intraday", "sql", "investor_intra + check_fut_investor_30s", "flow_intraday.json", 900),
    #   ★ 2026-11-04 신설. `flow_intraday` 와 **다른 물건**이다 — 저쪽은 장중 «수급», 이쪽은
    #     장중 «가격»이다. 브리핑 장마감 판의 첫 그림이 이것을 쓴다.
    #     원천이 둘이다: SQL(1분 선물 가격) + 레거시 :8200(가격→bp 기울기를 «재는» 데만).
    #     레거시가 죽어 있으면 멈추지 않고 `slope=null` 로 적고 넘어간다(화면이 가격점으로 그린다).
    Step("brief_intraday", "sql", "infomax.intraday_{ktb,lktb}_m_price + :8200 FUT-KTB*-IY",
         "brief_intraday.json", 900),
    #   ★ 2026-11-04: 원천이 둘이 됐다 — SQL(선물 일봉) + 레거시 :8200(MR 25계열의 이력).
    #     레거시가 죽어 있으면 **멈추지 않고** `mrLab.ok=false` 로 적고 넘어간다(MR 칩만 빈다).
    Step("scan_ta", "sql", "infomax.daily_ktb_price·positions + pandas_ta + :8200 mr/history",
         "scan_ta.json", 900),
    #   ★ 2026-11-09 신설 — [OWNER] OHLC 박자 「일봉 + **1분봉까지**」. `scan_ta` 의 일봉
    #     캔들과 **짝**이고 화면은 다르다(`scan/intraday`).
    #   ⚠ **등록은 고르는 일이 아니었다.** `check()` 가 「디스크에 있는데 목록에 없는 덤프」를
    #     보면 rc 2 로 죽는다 — 안 넣으면 **밤마다 도는 한 바퀴 전체가** 안 돈다.
    #     밤 예산에서 빼려면 여기서 지우지 말고 **스크립트와 같이** 거두어야 한다.
    #   ⚠ `scan_ta` 와 **한 파일에 안 담았다** — 저쪽은 지표 30종을 세느라 오래 걸리고
    #     이쪽은 안 쓴다. 섞으면 분봉 한 줄을 고치려고 지표 전부를 다시 센다.
    Step("scan_intraday", "sql", "infomax.intraday_{ktb,lktb}_m_price — 1분봉 캔들(최근 세션 다섯)",
         "scan_intraday.json", 900),
    #   ★★★ 2026-11-26 신설 **다섯** — D4(아직 안 쓰던 원천 열셋 묶음). [OWNER 2026-11-26]
    #     「every available-but-unused source that fits a KRW rates and credit desk will be
    #     used … **do not change any screen in this part**」 ⇒ 다섯 다 **새 파일**이고 기존
    #     `*.json` 을 한 바이트도 안 고친다. 화면은 다음 판에서 옮겨 온다.
    #   ⚠ 자리는 **쓸 탭**으로 묶었다(원천 하나에 덤프 하나가 아니다) — 한 탭이 한 파일을
    #     읽어야 기준일 줄이 뜻을 갖는다. 어느 탭이 무엇을 읽는지는 `docs/DATA_MAP.md`.
    Step("curve_src", "sql",
         "infomax_API.kofia_siga_matrix(등급 축) + DB_FI(by ky).크레딧스프레드(daily) "
         "+ infomax_API.irs_infomax(11Y~30Y·장중) + infomax.daily_data_pool_v3(OIS·KOFR)",
         "curve_src.json", 600),
    Step("flow_src", "sql",
         "infomax.국고통_*_잔고수량 9 + 국고통_*_순매수거래량 9 — **종목 축**", "flow_src.json", 900),
    Step("cal_mof", "sql",
         "infomax.입찰수급_*년 7 + 국채_입찰 + 국채_발행정보 + 국고통_상장잔액(종목별)",
         "cal_mof.json", 900),
    Step("cal_bok", "sql",
         "infomax.통안채_{입찰,발행정보} + infomax_API.{msb_buyback_result, check_rp_hist, "
         "check_rp_intraday} + DB_FI(by ky).{CD 발행내역, MMF 잔고}", "cal_bok.json", 600),
    Step("cal_supply", "sql",
         "infomax_API.credit_supply_daily — 섹터 열둘의 발행·만기·순발행·잔액(앞날 포함)",
         "cal_supply.json", 300),
    #   ⛔ `fills` 를 뺐다 — 2026-11-09, [OWNER] 「Quote 삭제」. 가장 비싼 단계였고
    #     (예산 1,500초 = 밤마다 25분) **읽는 화면이 0** 이었다. 호가 레인이 통째로
    #     없어졌으므로 자료를 뜰 까닭도 같이 없어졌다. 되살리려면 `git log` 에 스크립트가 있다.
]

KINDS = sorted({s.kind for s in STEPS})


def check() -> list[str]:
    """디스크의 `dump_*.py` 와 이 목록을 **대사**한다.

    돌려주는 것은 **경고 줄 목록**이다(`last.json` 의 `warnings` 로 간다).
    배선이 끊긴 둘(`gone`·`dup`)은 그대로 **rc 2 로 죽는다** — 돌릴 스크립트가 없거나
    한 산출물을 두 번 쓰는 것이라 그 바퀴는 뜻이 없다.

    ★★★ **`missing` 만 경고다** [OWNER 2026-11-26 U2]. 「디스크에 있는데 목록에 없다」는
      **하나가 덜 도는 것**이고 나머지는 멀쩡한데, 2026-11-24 16:10 ~ 11-26 08:45 에
      예약 덤프 **여섯 번**이 그것 하나로 통째로 죽었다(`dump_orderbook.py` 가 제 작업으로
      따로 도는데 `check()` 가 그 갈래를 몰랐다). 그 뒤 `OWN_TASK` 가 생겼지만, **다음에
      또 새 덤프를 안 적는 사람**이 나오면 같은 사고가 난다 ⇒ 무게를 낮춘다.
    ⇒ 종료코드는 **실패한 단계 수**다. 등록 안 된 파일 하나만 있으면 **rc 0 + 경고**이고,
      단계가 하나라도 실패하면 그대로 0 이 아니다.
    """
    on_disk = {p.stem[len("dump_"):] for p in HERE.glob("dump_*.py")}
    listed = {s.name for s in STEPS} | LIBS | set(OWN_TASK)
    #   공용 모듈이 사라져도 안다 — 덤프들이 그걸 import 하므로 그 순간 전부 죽는다.
    listed_files = {s.name for s in STEPS} | set(OWN_TASK) | {"macro_common"}
    on_disk_for_gone = on_disk | {Path(__file__).stem[len("dump_"):]}
    missing = sorted(on_disk - listed)
    gone = sorted(listed_files - on_disk_for_gone)
    dup = [n for n in {s.name for s in STEPS} if sum(1 for s in STEPS if s.name == n) > 1]
    warn: list[str] = []
    for name in missing:
        warn.append(
            f"등록 안 된 덤프 `dump_{name}.py` — 이 바퀴에서 **안 돈다**. "
            f"셋 중 하나를 골라라: STEPS(밤 한 바퀴) · OWN_TASK(제 예약작업) · LIBS(덤프가 아님)"
        )
        print(f"⚠ {warn[-1]}")
    if gone or dup:
        if gone:
            print(f"✗ 목록에 있는데 디스크에 없는 것 {len(gone)}: {', '.join(gone)}")
        if dup:
            print(f"✗ 목록에 두 번 적힌 것: {', '.join(dup)}")
        raise SystemExit(2)
    return warn


def task_name(a: argparse.Namespace) -> str:
    """이 호출이 **어느 예약작업의 바퀴**인가.

    ★ 끝의 경보 자가 쓰던 셈을 **한 자리로 올렸다** — 하루 깃발과 경보가 같은 이름을
      봐야 「어느 바퀴가 돌았나」가 둘로 갈리지 않는다.
    """
    return ("Argus-dump-morning" if a.morning
            else f"Argus-dump-{a.kind}" if a.kind
            else "Argus-dump-evening")


def done_flag(task: str, day: dt.date) -> Path:
    """그 작업이 **그날 한 바퀴를 끝냈다**는 표. 반복 방아쇠를 멱등하게 만드는 자."""
    return LOGS / "done" / f"{task}.{day:%Y-%m-%d}.flag"


def claims_the_day(a: argparse.Namespace) -> bool:
    """이 호출이 **그날의 한 바퀴**인가 — 조각 실행은 하루를 가져가지 않는다.

    `--only`/`--skip` 은 손으로 한 조각만 돌리는 길이라 그 호출이 깃발을 꽂으면
    **그날의 진짜 바퀴가 안 돈다.** 깃발은 전체 바퀴만 꽂고 전체 바퀴만 본다.
    """
    return bool(a.write) and not a.only and not a.skip


def interpreter() -> str:
    """자식은 `python.exe` 로. 부모가 `pythonw` 여도 자식의 stdout 은 파이프라 상관없지만,
    이름을 맞춰 두면 작업관리자에서 「무엇이 도나」가 읽힌다."""
    exe = Path(sys.executable)
    if exe.name.lower() == "pythonw.exe":
        cand = exe.with_name("python.exe")
        if cand.exists():
            return str(cand)
    return str(exe)


def child_env() -> dict[str, str]:
    env = dict(os.environ)
    env["PYTHONUTF8"] = "1"
    env["PYTHONIOENCODING"] = "utf-8"
    env["PYTHONUNBUFFERED"] = "1"
    return env


def mtime(p: Path) -> float | None:
    try:
        return p.stat().st_mtime
    except OSError:
        return None


def tail(text: str, n: int) -> str:
    lines = text.rstrip().splitlines()
    return "\n".join(lines[-n:]) if len(lines) > n else "\n".join(lines)


def attempt(step: Step, cmd: list[str]) -> tuple[int | None, str, str, str, float]:
    """한 번 돌린다 → (rc, stdout, stderr, 덧말, 초). rc `None` 은 **죽인 것**이다."""
    flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    t0 = time.monotonic()
    rc: int | None
    out = err = ""
    note = ""
    try:
        p = subprocess.run(cmd, cwd=str(WEB), env=child_env(), capture_output=True,
                           text=True, encoding="utf-8", errors="replace",
                           timeout=step.timeout, creationflags=flags)
        rc, out, err = p.returncode, p.stdout or "", p.stderr or ""
    except subprocess.TimeoutExpired as exc:
        rc = None
        out = (exc.stdout or b"").decode("utf-8", "replace") if isinstance(exc.stdout, bytes) else (exc.stdout or "")
        err = (exc.stderr or b"").decode("utf-8", "replace") if isinstance(exc.stderr, bytes) else (exc.stderr or "")
        note = f"{step.timeout}초 안에 안 끝나 죽였다"
    except OSError as exc:
        rc = None
        note = f"실행 자체가 안 됐다: {exc}"
    return rc, out, err, note, time.monotonic() - t0


#   ★★★ **시간 제한에 죽은 단계는 한 번 더 돈다** [2026-11-24].
#   까닭은 실측이다: `today` 가 08:45 에 305.4초로 죽었고 **같은 기계·같은 명령이 1시간
#   뒤에 4.4초**에 끝났다(70배). 즉 그 죽음은 코드가 아니라 **그 시각의 환경**이었고,
#   그런 죽음은 **한 번 더 돌리면 대개 산다.** 아침 판이 그날 `today_snapshot.json` 을
#   영영 못 쓴 채 끝난 것이 이 규칙이 없어서였다.
#   ⚠ **제한(300초)은 안 올렸다.** 올리면 「느린 것」을 「정상」으로 만든다. 다시 도는
#     것은 **죽은 경우에만**이고, 두 번 죽으면 **실패로 남는다**(조용히 넘기지 않는다).
#   ⚠ rc 가 0 이 아닌 「제대로 실패」는 **다시 안 돈다** — 그건 환경이 아니라 코드이고,
#     두 번 돌리면 로그만 두 배가 된다.
RETRY_ON_KILL = 1


def run_one(step: Step, write: bool, today: dt.date, log) -> dict:
    """자식 하나. 절대 예외를 밖으로 던지지 않는다 — 실패는 **행**으로 남긴다."""
    product = step.product(today)
    before = mtime(product)
    cmd = [interpreter(), str(step.script)] + (["--write"] if write else [])

    tries: list[tuple[int | None, str, str, str, float]] = []
    for i in range(RETRY_ON_KILL + 1):
        if i:
            msg = (f"  ↻  {step.name:14} {tries[-1][4]:7.1f}s  제한에 죽었다 — "
                   f"{i}/{RETRY_ON_KILL} 번째 다시")
            print(msg)
            log.write(msg + "\n")
            log.flush()
        tries.append(attempt(step, cmd))
        #   죽은 경우(rc None + 제한 덧말)에만 다시 돈다.
        if not (tries[-1][0] is None and "안 끝나 죽였다" in tries[-1][3]):
            break
    rc, out, err, note, sec = tries[-1]
    if len(tries) > 1:
        #   **두 시도를 다 적는다** — 어느 쪽이 느렸는지가 다음 진단의 자료다.
        note = (f"{note + ' · ' if note else ''}"
                f"시도 {len(tries)}회 ({' → '.join(f'{x[4]:.1f}s' for x in tries)})")
    after = mtime(product)
    wrote = after is not None and after != before

    if rc == 0 and write and not wrote and not step.morning:
        #   규율 ② — 돌았는데 안 썼다. 이걸 초록으로 두면 화면이 낡은 수를 「오늘」로 보인다.
        verdict, why = "fail", "rc 0 인데 산출물 mtime 이 그대로다(안 썼다)"
    elif rc == 0:
        verdict, why = "ok", note
    elif rc is None:
        verdict, why = "fail", note
    else:
        verdict, why = "fail", f"rc {rc}" + (f" · {tail(err, 1)}" if err.strip() else f" · {tail(out, 1)}")

    row = {
        "name": step.name, "kind": step.kind, "rc": rc, "sec": round(sec, 1),
        "wrote": wrote, "out": str(product.relative_to(WEB)).replace("\\", "/"),
        "bytes": product.stat().st_size if product.exists() else None,
        "verdict": verdict, "why": why,
    }
    mark = {"ok": "ok", "fail": "✗ "}[verdict]
    line = f"  {mark} {step.name:14} {sec:7.1f}s  rc={rc!s:4} {'썼다' if wrote else '안 바뀜'}  {why}"
    print(line)
    log.write(line + "\n")
    #   자식 출력 — 성공이면 꼬리만, 실패면 전부. 로그가 길어도 실패의 까닭이 잘리면 안 된다.
    keep = 15 if verdict == "ok" else 400
    if out.strip():
        log.write("    ── stdout ──\n" + "\n".join("    " + l for l in tail(out, keep).splitlines()) + "\n")
    if err.strip():
        log.write("    ── stderr ──\n" + "\n".join("    " + l for l in tail(err, keep).splitlines()) + "\n")
    log.flush()
    return row


def select(a: argparse.Namespace) -> list[Step]:
    only = {s.strip() for s in (a.only or "").split(",") if s.strip()}
    skip = {s.strip() for s in (a.skip or "").split(",") if s.strip()}
    kinds = {s.strip() for s in (a.kind or "").split(",") if s.strip()}
    names = {s.name for s in STEPS}
    for bad in (only | skip) - names:
        raise SystemExit(f"✗ 모르는 덤프 이름: {bad} (있는 것: {', '.join(s.name for s in STEPS)})")
    for bad in kinds - set(KINDS):
        raise SystemExit(f"✗ 모르는 kind: {bad} (있는 것: {', '.join(KINDS)})")
    picked = []
    for s in STEPS:
        if s.morning and not a.morning and s.name not in only:
            continue
        if only and s.name not in only:
            continue
        if s.name in skip:
            continue
        if kinds and s.kind not in kinds:
            continue
        picked.append(s)
    return picked


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=(__doc__ or "").split("\n", 1)[0])
    ap.add_argument("--write", action="store_true", help="자식에게 --write 를 준다(이게 없으면 계획만 찍는다)")
    ap.add_argument("--probe", action="store_true", help="자식을 --write 없이 돌린다(배관 점검 · 파일 안 씀)")
    ap.add_argument("--morning", action="store_true", help="아침 전용(today_card)까지 돈다")
    ap.add_argument("--kind", help="이 kind 만 (쉼표 구분): " + ", ".join(KINDS))
    ap.add_argument("--only", help="이 이름만 (쉼표 구분)")
    ap.add_argument("--skip", help="이 이름은 뺀다 (쉼표 구분)")
    ap.add_argument("--force", action="store_true",
                    help="오늘 이미 돈 바퀴라도 **다시** 돈다(하루 깃발을 무시한다)")
    a = ap.parse_args(argv)

    #   ★ 어떤 모드로 뜨든 **먼저** 흔적을 남긴다 — 예약작업은 콘솔이 없어서, 여기서 조용히
    #     끝나면 「돌았다」와 「안 돌았다」를 아무도 가르지 못한다(2026-11-03 에 실제로 그랬다:
    #     rc 0 · 로그 0 · 산출물 그대로). 계획만 찍는 호출도 한 줄 남긴다.
    LOGS.mkdir(parents=True, exist_ok=True)
    with (LOGS / "dump_all.launch.log").open("a", encoding="utf-8") as f:
        f.write(f"{dt.datetime.now():%Y-%m-%d %H:%M:%S} argv={argv} exe={sys.executable} "
                f"cwd={os.getcwd()} pid={os.getpid()}\n")

    #   ── ★★★ **하루 한 바퀴 깃발** [5.3 S1] ────────────────────────────────────
    #   까닭: 이 작업들은 방아쇠가 **하루 한 번**뿐이고 `RestartCount` 가 0 이다 ⇒
    #   `schtasks /End` 로 끊기거나 그 분에 기계가 자다 깨면 그날 바퀴는 **다음 평일까지
    #   사라진다**(실측: 2026-11-25 는 로그가 아예 없고 11-24 는 10:16 손 실행이다).
    #   Raven 서버 셋이 그 구멍을 **1분 반복 방아쇠 + IgnoreNew** 로 막았으므로(그쪽은
    #   「늘 귀를 열고 있어야」 하니 반복이 곧 복구다) 덤프도 같은 양을 쓴다.
    #   ⚠⚠ **그런데 덤프는 서버가 아니다 — 하루 한 번 돌아야 한다.** 반복 방아쇠만 달면
    #     10분마다 일곱 분짜리 바퀴를 다시 돌려 상류를 두드린다 ⇒ 반복을 **멱등하게**
    #     만드는 깃발이 같이 와야 한다. 그것이 이 자리다.
    #   ★ 깃발은 **끝났을 때** 꽂는다 — rc 가 0 이 아니어도 그렇다. 규율 ①이 「하나가
    #     죽어도 다음을 돈다」이고, 죽은 원천은 10분 뒤에도 죽어 있다 ⇒ 다시 도는 것은
    #     상류만 두드리고 아무것도 못 고친다. 빨강을 말하는 자는 경보(`dump_alert.py`)다.
    if claims_the_day(a) and not a.force:
        flag = done_flag(task_name(a), dt.date.today())
        if flag.exists():
            msg = (f"이미 돌았다 — {flag.name} · {flag.read_text(encoding='utf-8').strip()[:80]}"
                   "  (다시 돌리려면 --force)")
            print(msg)
            with (LOGS / "dump_all.launch.log").open("a", encoding="utf-8") as f:
                f.write(f"{dt.datetime.now():%Y-%m-%d %H:%M:%S} 건너뜀 — {msg}\n")
            return 0

    warnings = check()
    steps = select(a)
    today = dt.date.today()
    label = "--write" if a.write else ("--probe" if a.probe else "계획")

    print(f"덤프 {len(steps)}/{len(STEPS)} · {label} · {dt.datetime.now():%Y-%m-%d %H:%M:%S} · 파이썬 {interpreter()}")
    for s in steps:
        print(f"  {s.name:14} [{s.kind:7}] {s.reads} → {s.out}" + ("  (아침 전용)" if s.morning else ""))
    if not steps:
        print("✗ 고른 덤프가 0 이다")
        return 2
    if not (a.write or a.probe):
        print("\n(계획만 찍었다. 돌리려면 --write, 배관만 보려면 --probe)")
        return 0

    LOGS.mkdir(parents=True, exist_ok=True)
    started = dt.datetime.now()
    logfile = LOGS / f"dump_all.{started:%Y-%m-%d}.log"
    rows: list[dict] = []
    with logfile.open("a", encoding="utf-8") as log:
        log.write(f"\n=== {started:%Y-%m-%d %H:%M:%S} dump_all {' '.join(argv)} · {len(steps)}개 ===\n")
        print()
        for s in steps:
            rows.append(run_one(s, a.write, today, log))
        n_fail = sum(1 for r in rows if r["verdict"] == "fail")
        total = sum(r["sec"] for r in rows)
        finished = dt.datetime.now()
        summary = (f"끝 {finished:%H:%M:%S} · {total:.0f}초 · 성공 {len(rows) - n_fail} · 실패 {n_fail}"
                   + (" — " + ", ".join(r["name"] for r in rows if r["verdict"] == "fail") if n_fail else ""))
        print("\n" + summary)
        log.write(summary + "\n")

    #   기계가 읽는 요약 — 마지막 바퀴 한 장. 날짜별 로그는 쌓이고 이 파일은 덮인다.
    (LOGS / "dump_all.last.json").write_text(json.dumps({
        "started": started.isoformat(timespec="seconds"),
        "finished": finished.isoformat(timespec="seconds"),
        "args": argv, "write": a.write, "n": len(rows), "n_fail": n_fail,
        "warnings": warnings,
        "sec": round(total, 1), "log": str(logfile.relative_to(WEB)).replace("\\", "/"),
        "steps": rows,
    }, ensure_ascii=False, indent=1), encoding="utf-8")

    #   ★ **깃발은 last.json 뒤 · 경보 앞이다.** 경보가 못 보내도 「오늘 바퀴는 돌았다」는
    #     사실은 그대로이고(그 실패는 경보의 실패다), 거꾸로 두면 경보가 느린 날 반복
    #     방아쇠가 두 번째 바퀴를 띄운다.
    if claims_the_day(a):
        flag = done_flag(task_name(a), started.date())
        flag.parent.mkdir(parents=True, exist_ok=True)
        flag.write_text(f"{started:%H:%M:%S}~{finished:%H:%M:%S} · 성공 {len(rows) - n_fail} "
                        f"· 실패 {n_fail} · argv={argv}\n", encoding="utf-8")

    #   ── 끝에 **알려 주는 자** [OWNER 2026-11-26 U3] ────────────────────────────
    #   ★★★ 종료코드가 맞게 돌아와도 **사람이 그 수를 안 본다**. 2026-11-24~26 에 여섯 번이
    #     조용히 죽은 뒤로 남은 구멍이 이것이다 ⇒ 바퀴 끝에서 기준일 자를 돌리고
    #     **빨강일 때만** 한 줄 보낸다(초록이면 아무것도 안 보낸다).
    #   ⚠ `--write` 일 때만 — 계획만 찍는 손 실행이 방을 울리면 아무도 안 읽게 된다.
    #   ⚠ 경보가 터져도 **바퀴의 종료코드를 바꾸지 않는다**(보내기 실패가 덤프 실패로
    #     읽히면 안 된다). 그 실패는 로그에만 남는다.
    if a.write:
        task = task_name(a)
        try:
            r = subprocess.run(
                [interpreter(), str(ROOT_TOOLS / "dump_alert.py"), "--task", task,
                 "--rc", str(n_fail)],
                cwd=str(ROOT_TOOLS.parent), capture_output=True, text=True,
                encoding="utf-8", errors="replace", timeout=900)
            with (LOGS / "dump_all.launch.log").open("a", encoding="utf-8") as f:
                f.write(f"{dt.datetime.now():%Y-%m-%d %H:%M:%S} 경보 rc={r.returncode} "
                        + (r.stdout or "").strip().replace("\n", " | ")[:300] + "\n")
        except Exception as exc:  # noqa: BLE001 — 보내기 실패는 바퀴의 실패가 아니다
            with (LOGS / "dump_all.launch.log").open("a", encoding="utf-8") as f:
                f.write(f"{dt.datetime.now():%Y-%m-%d %H:%M:%S} ⚠ 경보를 못 보냈다: "
                        f"{type(exc).__name__} {str(exc)[:160]}\n")
    return n_fail


if __name__ == "__main__":
    try:
        rc = main(sys.argv[1:])
    except SystemExit:
        raise
    except BaseException as exc:  # noqa: BLE001 — 죽는 까닭을 파일에 남기고 다시 던진다
        import traceback
        LOGS.mkdir(parents=True, exist_ok=True)
        with (LOGS / "dump_all.launch.log").open("a", encoding="utf-8") as f:
            f.write(f"{dt.datetime.now():%Y-%m-%d %H:%M:%S} ✗ 죽음 pid={os.getpid()}\n"
                    + "".join(traceback.format_exception(exc)))
        raise
    raise SystemExit(rc)
