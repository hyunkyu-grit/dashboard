# Raven 공개 현관 (Vercel front door)

## 이것은 무엇인가

사람에게 주는 주소:  https://raven-trading-system.vercel.app/
폴백(살려 둔다):     https://raven-ten-theta.vercel.app/
(raven.vercel.app 은 남이 이미 쓰고 있어 못 받았다.)

주소 하나를 깨끗하게 만들기 위한 **빈 Vercel 프로젝트**다. 들어온 요청을 그대로
Tailscale Funnel 주소로 넘기는 것이 전부다.

```
브라우저 → https://raven-trading-system.vercel.app/…  (Vercel · 코드 없음)
         → https://<machine>.<tailnet>.ts.net/…  (Funnel)
         → 127.0.0.1:3900  (이 PC 의 next start = Raven)
```

## 이것이 아닌 것

- Raven 코드가 **없다.** 이 폴더에 있는 것은 `vercel.json` 과 404 한 장이다.
- Vercel 함수가 **없다.** DB·열쇠·자료가 Vercel 에 **하나도** 안 올라간다.
- 자료 사본이 **없다.** 화면이 보는 JSON 은 끝까지 이 PC 의 `public/data` 다.
- 그래서 **PC 가 꺼지면 이 주소도 안 뜬다.** 이 현관은 주소를 예쁘게 하는 것이고
  가용성을 올리는 것이 아니다.

## 규칙은 순서가 전부다 (`vercel.json`)

위에서부터 **처음 맞는 하나만** 쓴다.

| 순서 | 길 | 가는 곳 | 까닭 |
|---|---|---|---|
| 1 | `^/v2(?:/.*)?$` | **404** | Rateslab — 남의 제품 |
| 2 | `^/kbond(?:/.*)?$` | **404** | K-Bond 테이프 — 남의 제품 |
| 3 | `^/(.*)$` | Funnel 의 같은 길 | Raven 은 `/` 에 있다 |

⚠ `rewrites` 가 아니라 `routes` 다. `rewrites` 로 404 를 가리키면 몸통은 막히지만
**상태가 200** 으로 나간다(실측). `routes` 만 `"status": 404` 를 적을 수 있고 둘은
한 파일에 같이 못 쓴다.

⚠ `/api/v2/*` 는 **Raven 의 제 길**이라 안 막는다 — 1번 규칙은 `/v2` 로 **시작하는**
길만 맞힌다(실측: `/api/v2/health` 200 · `/v2/api/health` 404).

★★★ **차단 목록이 먼저 와야 한다.** Raven 이 `/` 에 있으므로 마지막 규칙은
**모든 길**을 먹는다. 차단 규칙이 아래로 내려가면 그 순간 `/v2` 가 이 주소로 열린다.

★★★ **Funnel 에 서비스를 하나 더 붙이는 날, 이 파일을 같이 고쳐야 한다.**
안 고치면 그 새 길이 공개 Raven 주소로 **자동으로 같이 열린다**(마지막 규칙이 먹는다).
지금 Funnel 에 무엇이 붙어 있는지는 `tailscale serve status` 가 답한다.

⚠ `/V2`(대문자)·`/v2abc` 는 **차단 목록에 없어도 된다.** Funnel 이 조각 경계로만
맞히므로 그것들은 Rateslab 에 **닿지 않고** Raven 이 받아 404 를 준다(실측 2026-12-04).

## ⚠ 공개 사본의 `vercel.json` 은 **표시자**를 들고 있다

이 폴더가 `dashboard` 공개 리포로 갈 때 마지막 규칙의 `dest` 가
`https://machine.tailnet.ts.net/$1` 로 **가려진다**(진짜 Funnel 호스트를 공개하지
않기 위해서다). **그 상태로 `npx vercel --prod` 를 돌리면 현관이 깨진다** —
없는 호스트로 넘기므로 모든 길이 502 가 된다.

⇒ 배포하기 **전에** 그 한 줄을 이 데스크의 진짜 Funnel 호스트로 되돌려라.
지금 무엇이 붙어 있는지는 `tailscale serve status` 가 답한다.
⚠ 깨지면 **조용하지 않다**(502) — 그래서 표시자를 쓰는 쪽이 진짜 호스트를
공개 리포에 싣는 것보다 낫다.

## 다시 배포하기

이 폴더에서:

```powershell
npx vercel --prod
```

`vercel.json` 을 고쳤을 때나 Funnel 주소가 바뀌었을 때만 하면 된다.
**Raven 을 고친 날에는 할 일이 없다** — 이 프로젝트는 넘기기만 하므로 PC 쪽이 바뀌면
그대로 보인다.

## Funnel 호스트 이름이 바뀌면

1. `vercel.json` 의 마지막 규칙 `destination` 에 있는 호스트를 고친다.
2. `npx vercel --prod` 로 다시 배포한다.
3. 끝. 사람이 쓰는 `*.vercel.app` 주소는 **안 바뀐다**(그게 이 현관을 둔 까닭이다).

## 이 주소를 Raven 이 알아야 한다

Raven 은 낯선 `Origin` 의 `/api/*` 요청을 403 으로 끊는다(DNS 리바인딩·CSRF 방어).
그래서 이 현관 주소를 `apps/web-astryx/.env.local` 의 **`RAVEN_APP_ORIGINS`** 에
적어 둬야 Huginn 대화가 돈다. 코드가 아니라 **env 한 줄**이다.
적는 자리와 까닭은 `docs/TUNNEL.md` 의 「공개 주소(Vercel 현관)」 절에 있다.
