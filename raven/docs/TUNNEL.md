# Raven 공개 URL (Tailscale Funnel) — 2026-12-02

사외의 시니어 트레이더 **한 사람**이 주소 하나로 Raven 을 그대로 쓴다. 로그인 없음
[OWNER 결정]. 서빙하는 것은 **이 워크트리**(`serve/tunnel`)이고 본 체크아웃이 아니다.

```
https://<machine>.<tailnet>.ts.net/
```

> ⬜ **오너가 할 일이 하나 남았다** — 관리콘솔에서 기계 이름을 `machine` → `raven` 으로
> 바꾸면 주소가 `https://raven.tailnet.ts.net/` 가 된다. 코드·env 는 **안 고쳐도 된다**
> (`RAVEN_APP_HOSTS` 에 두 이름이 다 적혀 있다).
> ⚠ 바꾸면 **`/v2` 와 `/kbond` 의 공개 주소도 같이 바뀐다** — 그 둘을 북마크해 둔 사람이
> 있으면 먼저 알려야 한다.

## 무엇이 어디서 도나

| | 어디 | 포트 | 띄우는 자 |
|---|---|---|---|
| 공개 웹 (이 판) | `argus-serve-tunnel/apps/web-astryx` · `next start` | **3900** (127.0.0.1 전용) | 작업 `Raven-tunnel-web` |
| Huginn 백엔드 | `argus/huginn-server` — **본 체크아웃의 것을 같이 쓴다** | 8380 | 작업 `Raven-huginn` (남의 작업) |
| 사내 랜 판 | `argus/apps/web-astryx` | 3380 | 작업 `Raven-web` (남의 작업) |

★★★ **Huginn 을 두 번 띄우지 않는다** [OWNER 2026-12-02]. 원장이
`huginn-server/data/ledger/*.jsonl` **파일**이라 인스턴스마다 제 원장을 갖는다 ⇒ 둘이면
`budget_stop_usd = 190` 이 **두 번** 걸리고(선불 크레딧은 **$200**) 하루 300 질문도 두
배가 된다. 그래서 브리프의 `:8400` 을 **안 만들었다.**
⚠ 대가: Huginn 코드는 **본 체크아웃의 것**이라 이 트리와 함께 얼지 않는다. 저쪽이
바뀌고 `Raven-huginn` 이 다시 뜨면 공개 URL 의 Huginn 도 같이 바뀐다.

## 왜 `127.0.0.1` 에 묶나

Funnel 은 루프백으로 들어온다. 랜(`0.0.0.0`)에 또 내놓을 까닭이 없다 — 랜으로 쓰는
판은 옆 작업 `Raven-web`(:3380)이다.

## 문은 무엇이 지키나

로그인은 **없다**(`RAVEN_OPEN_ACCESS=1`). 그래도 꺼진 것은 로그인뿐이다:

- `Host` 가 **우리 주소 목록**에 있어야 한다(`RAVEN_APP_HOSTS`) — DNS 리바인딩을 막는다.
  실측: `Host: evil.example` 로 부르면 **400 bad_host**.
- `/api/*` 는 `Origin` 일치 + `Sec-Fetch-Site: same-origin` 까지 본다.
- Huginn BFF 는 제 문지기를 그대로 들고 있다(메서드 허용목록 · `application/json` 만).
- 상한: **$190 · 하루 300 질문 · 브라우저당 시간당 30**.

⚠⚠ **그래서 남는 위험은 「주소를 아는 사람은 누구나 쓴다」이다.** Funnel 주소는 비밀이
아니다 — HTTPS 인증서가 **공개 CT 로그에 올라가므로** 호스트 이름은 찾을 수 있다.
막는 것은 사실상 **상한**뿐이고, 상한은 **한 사람이 다 태울 수 있다**. 닫으려면
`RAVEN_OPEN_ACCESS` 를 지우면 **그 즉시** 로그인 세상으로 정확히 돌아간다.

## 자료는 어떻게 최신이 되나

화면 **72개가 전부 `force-dynamic`** 이고 요청 때 `process.cwd()/public/data` 를 읽는다.
그 자리는 본 체크아웃의 덤프 폴더로 **정션**돼 있다 ⇒ 예약 덤프(08:45·16:10·22:45)가
쓰면 **다시 빌드하지도, 다시 띄우지도 않고** 그대로 보인다.
실측 2026-12-02: `orderbook.json` 의 as-of 가 `11:10:05 → 11:11:05` 로 바뀌는 동안
서버 pid 는 **54712 그대로**였다.

### 정션이 둘인데 성격이 다르다

| 자리 | 쓰는 자 | 빌드 때 |
|---|---|---|
| `apps/web-astryx/public/data` | **서버**(요청 때 읽는다) | ⛔ **반드시 뗀다** |
| `apps/web/public/data` | **시험**(`guards/*`) | 그대로 둬도 된다 |

★★★ **왜 떼나.** Turbopack 이 `apps/web/lib/today.ts` 의 `readdirSync` 때문에 그
디렉터리를 추적하는데, 정션이 **프로젝트 뿌리 밖**(본 체크아웃)을 가리키면
`Symlink … leaves the filesystem root` 로 빌드가 죽는다. 화면이 전부 동적이라
**빌드에는 자료가 필요 없다** ⇒ 떼고 빌드하고 다시 세운다. `tunnel_up.ps1` 이 그 일을 한다.
⚠ 빌드를 네 번 돌려 **둘 중 앞엣것만** 문제라는 것을 갈랐다. 뒤엣것을 같이 떼면
덤프 가드 **62개**가 떨어진다(「덤프가 있다」 시험은 **일부러** 실패하게 돼 있다).

## 명령

```powershell
.\tools\tunnel_up.ps1              # 빌드 + 작업 재시작 + Funnel 못박기
.\tools\tunnel_up.ps1 -Pull        # ★ 갱신 한 줄 — astryx-rebuild 최신을 받아서 위를 다 한다
.\tools\tunnel_up.ps1 -SkipBuild   # 작업만 다시 세운다
.\tools\tunnel_up.ps1 -Remove      # 작업을 내린다 (Funnel 은 안 건드린다 — 아래 참조)
python tools\tunnel_shots.py       # 공개 URL 로 다섯 화면을 1920×911 로 찍는다
```

**갱신은 `-Pull` 한 줄이고 주소는 안 바뀐다.** 빌드가 실패하면 작업을 **안 건드린다**
(= 돌던 판이 계속 돈다). 다만 빌드 동안 정션을 떼므로 **그 몇 분은 자료가 빈다** —
어차피 끝에 다시 띄우므로 갱신에는 원래 짧은 끊김이 있다.

## ⚠ Funnel 은 경로 하나만 못 끈다

실측 2026-12-02:

- `tailscale serve|funnel --https=443 --set-path=/ off` → `handler does not exist`
  (CLI 가 `/` 를 빈 글자로 셈한다)
- `tailscale funnel --https=443 off` → **설정 전체가 날아간다.** `serve status --json`
  이 `{}` 가 됐고 **`/v2`·`/kbond` 까지 같이** 사라졌다 — 둘은 **남의 제품**이다.

⇒ 되돌리는 값은 `diag/raven-tasks/serve-config-backup.json` 에 떠 뒀다. 되세우는 순서:

```powershell
tailscale funnel --https=443 off
tailscale funnel --bg --yes --set-path=/v2 http://127.0.0.1:8200
tailscale funnel --bg --yes --set-path=/kbond http://127.0.0.1:8301
tailscale funnel --bg --yes 3900
```

⚠⚠ **Git Bash 에서 돌리지 마라.** MSYS 가 `/v2` 를 `C:/Program Files/Git/v2` 로 바꿔
그 이름으로 핸들러가 선다(그 사고를 실제로 냈고 PowerShell 로 고쳤다).

## 재부팅

- 웹: 작업 `Raven-tunnel-web` 이 **로그온에 뜨고 1분마다** 살았는지 본다.
  ⚠ `Stop-ScheduledTask` 는 손자(node)를 **안 죽인다** — 그래서 띄우는 자
  (`tools/raven_serve.ps1`)가 **포트를 먼저 비운다.** 실측: 멈춘 뒤에도 :3900 이
  살아 있었고, 다시 시작하자 그 고아를 죽이고 새 pid 로 떴다.
- Funnel: **예약작업이 아니다.** `--bg` 설정은 tailscaled 의 상태에 남아 재부팅을 넘어
  산다(`/v2`·`/kbond` 가 그렇게 살아 있었다).

## 파이썬으로 이 주소를 재지 마라

이 PC 의 **파이썬 CA 묶음이 낡았다** — `urllib` 가 ts.net 을
`CERTIFICATE_VERIFY_FAILED: certificate has expired` 로 거절한다. **인증서는 멀쩡하다**:
`openssl s_client` 로 재면 Let's Encrypt · notAfter **2027-01-03** 이고 curl·크롬·
외부 조회는 전부 통과한다. 그래서 `apps/web-astryx/tools/shots1920.py` 는 공개 URL 로
못 쓴다(그 자가 `urllib` 로 과녁을 대사한다) — 공개 URL 로 찍는 자는
`tools/tunnel_shots.py` 다.
