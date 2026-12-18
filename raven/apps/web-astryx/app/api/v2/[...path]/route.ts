/* v2 프록시 — **옛 앱의 그 길을 그대로 쓴다.**
 *
 * ★★★ 두 번째 판본을 짓지 않는다. 이 길에는 **보안 규약이 박혀 있다**(캐논 결정):
 *   POST 허용목록(`instruments/expand`·`simulate`·`credit-curve/series` 셋) · 절대 금지
 *   접두사(`paper/`·`market-data/live`) · `application/json` 만 받기. 베껴 오면 그 규약이
 *   두 자리에 서고, 한 자리는 **반드시** 낡는다 — 그 낡은 자리가 쓰기 권한이다.
 *
 * ⚠ 실측 2026-11-17: 이 파일이 없어서 Scenario 두 화면이 **404 를 조용히 먹었다**.
 *   화면은 「아직 없음」만 적었고(돌려도 아무 일이 안 났다) 콘솔에만 404 가 있었다 —
 *   「아무것도 실패조차 안 하는 고장」의 모양이다.
 */
export {GET, POST} from '@/app/api/v2/[...path]/route'

/*  ⚠ 라우트 구역 설정은 **이 파일에 글자로** 있어야 한다 — 다시 내보내면 Next 가
    「route-segment-config 가 아니다」로 빌드를 멈춘다(실측 2026-11-17). 값은 옛 길과 같다. */
export const dynamic = 'force-dynamic'
