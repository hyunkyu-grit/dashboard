import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  /* ⛔ **왜 아직도 꺼 두나** — 2026-11-09 에 [OWNER] 「Quote 삭제」로 이 설정이 지키던
   * 것(`/api/kbond/events` SSE)이 없어졌다. 그래도 **켜지 않는다**:
   *   · 끄는 쪽이 안전한 기본값이다. 이 제품에 스트리밍 라우트가 다시 생기면(장중 테이프·
   *     호가) 같은 함정이 돌아오는데, 그때는 `curl` 로 멀쩡해 보여서 **아무도 못 찾는다**
   *     (브라우저만 `Accept-Encoding: gzip` 을 보낸다).
   *   · 압축은 앞단(Tailscale/리버스 프록시)이 한다 — 여기서 켜도 얻는 것이 없다.
   * ⇒ 켜려면 **재고 켜라**: 사내 몇 명이 쓰는 LAN 제품이라 바이트가 병목인지부터 재야 한다. */
  compress: false,

  /* 프로덕션을 dev 와 **나란히** 두기 위한 산출물 폴더.
   * `next build` 는 기본으로 `.next` 를 덮어 쓰는데 그게 `pnpm dev`(:3177, 다른 세션 셋이
   * 쓴다) 의 자리다. 환경변수로 가른다 — `ARGUS_DIST=.next-prod pnpm build` 가 따로 굽고,
   * 같은 값을 받은 `next start --port 3178` 이 그걸 서빙한다(`scripts/register_prod_task.ps1`).
   * 빌드와 start 가 **같은 값**을 받아야 한다 — 한쪽만 주면 start 가 dev 산출물을 집는다. */
  distDir: process.env.ARGUS_DIST ?? '.next',

  /* 측정 하네스가 127.0.0.1 로 들어오는데 Next 16 은 기본으로 그걸 교차출처로 막아
   * HMR 소켓이 끊긴다. dev 에서만 쓰는 허용목록이라 배포와 무관하다. */
  allowedDevOrigins: ['127.0.0.1'],

  /* 타입 오류로 빌드를 **세운다.** 흡수한 레거시가 `-> dict` 라 느슨한 자리가 생기겠지만,
   * 거기서 끄기 시작하면 코드젠(단계 3)이 끝나도 아무도 다시 켜지 않는다.
   * (`eslint` 키는 Next 16 에서 없어졌다 — 린트는 Biome 이 한다.) */
  typescript: { ignoreBuildErrors: false },

  /* Next 16 의 Cache Components 는 단계 1 에서 켠다.
   * 지금 켜면 아직 없는 화면의 캐시 경계를 상상해서 적게 된다 — 배관이 선 뒤에 켠다.
   * cacheComponents: true, */
}

export default nextConfig
