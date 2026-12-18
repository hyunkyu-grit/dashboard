/*  HuginnFilm — 위원회 한 바퀴, 24초 여섯 단계.
 *
 *  오너 참조본(`~/Downloads/raven-landing-reference.html`)의 애니메이션 SVG 를 **그대로**
 *  옮긴 것이다. 손으로 베끼지 않았다 — XML 로 파싱해 하이픈 속성만 camelCase 로 바꾸고,
 *  바꾼 뒤 요소 수 · `<animate>` 수 · `dur`/`keyTimes`/`values` 전수 · 보이는 글자를
 *  **다시 세어 대사했다**(변환기는 scratchpad 의 `svg2jsx.py`).
 *
 *  바꾼 것은 **색을 토큰으로** 돌린 것 하나다 — `scripts/verify-handover.mjs` 의
 *  「colour lives in one place」가 `src` 아래 TSX 안의 hex 를 거부하고 그 규칙이 맞다.
 *  타이밍 · 단계 · 이름표 · 설명문은 **한 글자도** 안 건드렸다.
 *
 *  ★ `data-rv-film` 은 `RvHoldStill` 이 찾는 열쇠다 — `prefers-reduced-motion` 일 때
 *    그 부품이 이 SVG 의 SMIL 시계를 세운다. **CSS 로는 SMIL 이 안 멈춘다.**
 *  ★ `fontFamily="inherit"` — 이 앱이 싣는 Paperlogy 를 받는다. 참조본은 구글 폰트
 *    Inter 를 링크하는데 **그건 안 가져왔다**(바깥 서체 요청 0 이 이 리포의 규율).
 */
export function HuginnFilm() {
  return (
    <svg
      data-rv-film
      role="img"
      aria-label="Eight agents exchange signals in six steps, from reading the data to signing one ticket"
      viewBox="0 0 1600 660"
      fontFamily="inherit"
      className="block h-auto w-full"
    >
      <text x="40" y="44" fill="var(--body)" fontSize="12" fontWeight="500" textAnchor="start" letterSpacing="2.4">
        01
      </text>
      <text x="74" y="44" fill="var(--body)" fontSize="15" fontWeight="500" textAnchor="start">
        Read
      </text>
      <text x="74" y="44" fill="var(--text)" fontSize="15" fontWeight="600" textAnchor="start" opacity="0">
        Read
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.000;0.012;0.150;0.162;1.000" />
      </text>
      <rect x="40" y="58" width="215" height="2" fill="var(--hairline-strong)" />
      <rect x="40" y="58" width="215" height="2" fill="var(--accent)" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.000;0.012;0.150;0.162;1.000" />
      </rect>
      <text x="295" y="44" fill="var(--body)" fontSize="12" fontWeight="500" textAnchor="start" letterSpacing="2.4">
        02
      </text>
      <text x="329" y="44" fill="var(--body)" fontSize="15" fontWeight="500" textAnchor="start">
        Compare
      </text>
      <text x="329" y="44" fill="var(--text)" fontSize="15" fontWeight="600" textAnchor="start" opacity="0">
        Compare
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.150;0.162;0.300;0.312;1.000" />
      </text>
      <rect x="295" y="58" width="215" height="2" fill="var(--hairline-strong)" />
      <rect x="295" y="58" width="215" height="2" fill="var(--accent)" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.150;0.162;0.300;0.312;1.000" />
      </rect>
      <text x="550" y="44" fill="var(--body)" fontSize="12" fontWeight="500" textAnchor="start" letterSpacing="2.4">
        03
      </text>
      <text x="584" y="44" fill="var(--body)" fontSize="15" fontWeight="500" textAnchor="start">
        Debate
      </text>
      <text x="584" y="44" fill="var(--text)" fontSize="15" fontWeight="600" textAnchor="start" opacity="0">
        Debate
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.300;0.312;0.500;0.512;1.000" />
      </text>
      <rect x="550" y="58" width="215" height="2" fill="var(--hairline-strong)" />
      <rect x="550" y="58" width="215" height="2" fill="var(--accent)" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.300;0.312;0.500;0.512;1.000" />
      </rect>
      <text x="805" y="44" fill="var(--body)" fontSize="12" fontWeight="500" textAnchor="start" letterSpacing="2.4">
        04
      </text>
      <text x="839" y="44" fill="var(--body)" fontSize="15" fontWeight="500" textAnchor="start">
        Express
      </text>
      <text x="839" y="44" fill="var(--text)" fontSize="15" fontWeight="600" textAnchor="start" opacity="0">
        Express
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.500;0.512;0.660;0.672;1.000" />
      </text>
      <rect x="805" y="58" width="215" height="2" fill="var(--hairline-strong)" />
      <rect x="805" y="58" width="215" height="2" fill="var(--accent)" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.500;0.512;0.660;0.672;1.000" />
      </rect>
      <text x="1060" y="44" fill="var(--body)" fontSize="12" fontWeight="500" textAnchor="start" letterSpacing="2.4">
        05
      </text>
      <text x="1094" y="44" fill="var(--body)" fontSize="15" fontWeight="500" textAnchor="start">
        Check
      </text>
      <text x="1094" y="44" fill="var(--text)" fontSize="15" fontWeight="600" textAnchor="start" opacity="0">
        Check
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.660;0.672;0.820;0.832;1.000" />
      </text>
      <rect x="1060" y="58" width="215" height="2" fill="var(--hairline-strong)" />
      <rect x="1060" y="58" width="215" height="2" fill="var(--accent)" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.660;0.672;0.820;0.832;1.000" />
      </rect>
      <text x="1315" y="44" fill="var(--body)" fontSize="12" fontWeight="500" textAnchor="start" letterSpacing="2.4">
        06
      </text>
      <text x="1349" y="44" fill="var(--body)" fontSize="15" fontWeight="500" textAnchor="start">
        Sign
      </text>
      <text x="1349" y="44" fill="var(--text)" fontSize="15" fontWeight="600" textAnchor="start" opacity="0">
        Sign
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.820;0.832;0.970;0.982;1.000" />
      </text>
      <rect x="1315" y="58" width="215" height="2" fill="var(--hairline-strong)" />
      <rect x="1315" y="58" width="215" height="2" fill="var(--accent)" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.820;0.832;0.970;0.982;1.000" />
      </rect>
      <path d="M320 142 C 370 142, 370 310, 420 310" fill="none" stroke="var(--hairline-strong)" strokeWidth="1.5" />
      <path d="M320 246 C 370 246, 370 310, 420 310" fill="none" stroke="var(--hairline-strong)" strokeWidth="1.5" />
      <path d="M320 350 C 370 350, 370 310, 420 310" fill="none" stroke="var(--hairline-strong)" strokeWidth="1.5" />
      <path d="M320 454 C 370 454, 370 310, 420 310" fill="none" stroke="var(--hairline-strong)" strokeWidth="1.5" />
      <path d="M180 184 L180 204" fill="none" stroke="var(--hairline-strong)" strokeWidth="1.5" />
      <path d="M180 288 L180 308" fill="none" stroke="var(--hairline-strong)" strokeWidth="1.5" />
      <path d="M180 392 L180 412" fill="none" stroke="var(--hairline-strong)" strokeWidth="1.5" />
      <path d="M660 310 L720 310" fill="none" stroke="var(--hairline-strong)" strokeWidth="1.5" />
      <path d="M980 310 L1040 310" fill="none" stroke="var(--hairline-strong)" strokeWidth="1.5" />
      <path d="M1260 310 L1320 310" fill="none" stroke="var(--hairline-strong)" strokeWidth="1.5" />
      <path d="M1150 180 C1150 120, 850 120, 850 180" fill="none" stroke="var(--hairline-strong)" strokeWidth="1.5" strokeDasharray="4 6" />
      <path d="M0 142 H40" stroke="var(--hairline-strong)" strokeWidth="1.5" />
      <rect x="40" y="100" width="280" height="84" rx="10" fill="var(--ground)" stroke="var(--film-edge)" />
      <rect x="40" y="100" width="280" height="84" rx="10" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.020;0.032;0.300;0.312;1.000" />
      </rect>
      <text x="60" y="134" fill="var(--text)" fontSize="19" fontWeight="600" textAnchor="start">
        Growth-Inflation
      </text>
      <text x="60" y="160" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="start" letterSpacing="2.4">
        ANALYST
      </text>
      <rect x="56" y="146" width="250" height="22" fill="var(--ground)" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.030;0.042;0.970;0.982;1.000" />
      </rect>
      <text x="60" y="162" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start" opacity="0">
        Reading CPI and GDP surprises
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.030;0.042;0.970;0.982;1.000" />
      </text>
      <circle r="4" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M0 142 H40" keyPoints="0;0;1;1" keyTimes="0.000;0.010;0.030;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.010;0.015;0.025;0.030;1.000" />
      </circle>
      <circle r="4" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M0 142 H40" keyPoints="0;0;1;1" keyTimes="0.000;0.060;0.080;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.060;0.065;0.075;0.080;1.000" />
      </circle>
      <path d="M0 246 H40" stroke="var(--hairline-strong)" strokeWidth="1.5" />
      <rect x="40" y="204" width="280" height="84" rx="10" fill="var(--ground)" stroke="var(--film-edge)" />
      <rect x="40" y="204" width="280" height="84" rx="10" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.050;0.062;0.300;0.312;1.000" />
      </rect>
      <text x="60" y="238" fill="var(--text)" fontSize="19" fontWeight="600" textAnchor="start">
        Policy
      </text>
      <text x="60" y="264" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="start" letterSpacing="2.4">
        ANALYST
      </text>
      <rect x="56" y="250" width="250" height="22" fill="var(--ground)" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.060;0.072;0.970;0.982;1.000" />
      </rect>
      <text x="60" y="266" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start" opacity="0">
        Reading BOK and Fed pricing
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.060;0.072;0.970;0.982;1.000" />
      </text>
      <circle r="4" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M0 246 H40" keyPoints="0;0;1;1" keyTimes="0.000;0.040;0.060;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.040;0.045;0.055;0.060;1.000" />
      </circle>
      <circle r="4" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M0 246 H40" keyPoints="0;0;1;1" keyTimes="0.000;0.080;0.100;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.080;0.085;0.095;0.100;1.000" />
      </circle>
      <path d="M0 350 H40" stroke="var(--hairline-strong)" strokeWidth="1.5" />
      <rect x="40" y="308" width="280" height="84" rx="10" fill="var(--ground)" stroke="var(--film-edge)" />
      <rect x="40" y="308" width="280" height="84" rx="10" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.080;0.092;0.300;0.312;1.000" />
      </rect>
      <text x="60" y="342" fill="var(--text)" fontSize="19" fontWeight="600" textAnchor="start">
        Flow
      </text>
      <text x="60" y="368" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="start" letterSpacing="2.4">
        ANALYST
      </text>
      <rect x="56" y="354" width="250" height="22" fill="var(--ground)" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.090;0.102;0.970;0.982;1.000" />
      </rect>
      <text x="60" y="370" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start" opacity="0">
        Reading futures and auction flow
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.090;0.102;0.970;0.982;1.000" />
      </text>
      <circle r="4" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M0 350 H40" keyPoints="0;0;1;1" keyTimes="0.000;0.070;0.090;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.070;0.075;0.085;0.090;1.000" />
      </circle>
      <circle r="4" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M0 350 H40" keyPoints="0;0;1;1" keyTimes="0.000;0.100;0.120;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.100;0.105;0.115;0.120;1.000" />
      </circle>
      <path d="M0 454 H40" stroke="var(--hairline-strong)" strokeWidth="1.5" />
      <rect x="40" y="412" width="280" height="84" rx="10" fill="var(--ground)" stroke="var(--film-edge)" />
      <rect x="40" y="412" width="280" height="84" rx="10" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.110;0.122;0.300;0.312;1.000" />
      </rect>
      <text x="60" y="446" fill="var(--text)" fontSize="19" fontWeight="600" textAnchor="start">
        Cross-asset
      </text>
      <text x="60" y="472" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="start" letterSpacing="2.4">
        ANALYST
      </text>
      <rect x="56" y="458" width="250" height="22" fill="var(--ground)" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.120;0.132;0.970;0.982;1.000" />
      </rect>
      <text x="60" y="474" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start" opacity="0">
        Reading curve, FX and commodities
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.120;0.132;0.970;0.982;1.000" />
      </text>
      <circle r="4" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M0 454 H40" keyPoints="0;0;1;1" keyTimes="0.000;0.100;0.120;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.100;0.105;0.115;0.120;1.000" />
      </circle>
      <circle r="4" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M0 454 H40" keyPoints="0;0;1;1" keyTimes="0.000;0.120;0.140;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.120;0.125;0.135;0.140;1.000" />
      </circle>
      <circle r="5" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M180 184 L180 204" keyPoints="0;0;1;1" keyTimes="0.000;0.150;0.180;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.150;0.156;0.174;0.180;1.000" />
      </circle>
      <circle r="5" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M180 184 L180 204" keyPoints="1;1;0;0" keyTimes="0.000;0.180;0.210;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.180;0.186;0.204;0.210;1.000" />
      </circle>
      <circle r="5" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M180 184 L180 204" keyPoints="0;0;1;1" keyTimes="0.000;0.215;0.245;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.215;0.221;0.239;0.245;1.000" />
      </circle>
      <circle r="5" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M180 184 L180 204" keyPoints="1;1;0;0" keyTimes="0.000;0.245;0.275;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.245;0.251;0.269;0.275;1.000" />
      </circle>
      <circle r="5" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M180 288 L180 308" keyPoints="0;0;1;1" keyTimes="0.000;0.162;0.192;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.162;0.168;0.186;0.192;1.000" />
      </circle>
      <circle r="5" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M180 288 L180 308" keyPoints="1;1;0;0" keyTimes="0.000;0.192;0.222;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.192;0.198;0.216;0.222;1.000" />
      </circle>
      <circle r="5" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M180 288 L180 308" keyPoints="0;0;1;1" keyTimes="0.000;0.227;0.257;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.227;0.233;0.251;0.257;1.000" />
      </circle>
      <circle r="5" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M180 288 L180 308" keyPoints="1;1;0;0" keyTimes="0.000;0.257;0.287;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.257;0.263;0.281;0.287;1.000" />
      </circle>
      <circle r="5" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M180 392 L180 412" keyPoints="0;0;1;1" keyTimes="0.000;0.174;0.204;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.174;0.180;0.198;0.204;1.000" />
      </circle>
      <circle r="5" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M180 392 L180 412" keyPoints="1;1;0;0" keyTimes="0.000;0.204;0.234;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.204;0.210;0.228;0.234;1.000" />
      </circle>
      <circle r="5" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M180 392 L180 412" keyPoints="0;0;1;1" keyTimes="0.000;0.239;0.269;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.239;0.245;0.263;0.269;1.000" />
      </circle>
      <circle r="5" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M180 392 L180 412" keyPoints="1;1;0;0" keyTimes="0.000;0.269;0.299;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.269;0.275;0.293;0.299;1.000" />
      </circle>
      <rect x="420" y="180" width="240" height="260" rx="10" fill="var(--ground)" stroke="var(--film-edge)" />
      <rect x="420" y="180" width="240" height="260" rx="10" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.300;0.312;0.500;0.512;1.000" />
      </rect>
      <text x="440" y="216" fill="var(--text)" fontSize="19" fontWeight="600" textAnchor="start">
        Debate
      </text>
      <text x="440" y="240" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="start" letterSpacing="2.4">
        BASE VS ALT
      </text>
      <text x="440" y="284" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start">
        Base case
      </text>
      <rect x="440" y="294" width="0" height="12" rx="2" fill="var(--text)">
        <animate attributeName="width" dur="24s" repeatCount="indefinite" values="0;0;170;170;140;140;0" keyTimes="0.000;0.360;0.410;0.455;0.490;0.975;1.000" />
      </rect>
      <text x="440" y="344" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start">
        Alt case
      </text>
      <rect x="440" y="354" width="0" height="12" rx="2" fill="var(--tertiary)">
        <animate attributeName="width" dur="24s" repeatCount="indefinite" values="0;0;90;90;120;120;0" keyTimes="0.000;0.380;0.420;0.455;0.490;0.975;1.000" />
      </rect>
      <text x="440" y="414" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start" opacity="0">
        One round, then it moves on
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.490;0.502;0.970;0.982;1.000" />
      </text>
      <circle r="6" fill="var(--accent)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M320 142 C 370 142, 370 310, 420 310" keyPoints="0;0;1;1" keyTimes="0.000;0.300;0.350;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.300;0.306;0.344;0.350;1.000" />
      </circle>
      <circle r="6" fill="var(--accent)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M320 246 C 370 246, 370 310, 420 310" keyPoints="0;0;1;1" keyTimes="0.000;0.312;0.362;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.312;0.318;0.356;0.362;1.000" />
      </circle>
      <circle r="6" fill="var(--accent)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M320 350 C 370 350, 370 310, 420 310" keyPoints="0;0;1;1" keyTimes="0.000;0.324;0.374;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.324;0.330;0.368;0.374;1.000" />
      </circle>
      <circle r="6" fill="var(--accent)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M320 454 C 370 454, 370 310, 420 310" keyPoints="0;0;1;1" keyTimes="0.000;0.336;0.386;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.336;0.342;0.380;0.386;1.000" />
      </circle>
      <circle r="5" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M320 246 C 370 246, 370 310, 420 310" keyPoints="1;1;0;0" keyTimes="0.000;0.420;0.455;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.420;0.426;0.449;0.455;1.000" />
      </circle>
      <circle r="5" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M320 350 C 370 350, 370 310, 420 310" keyPoints="1;1;0;0" keyTimes="0.000;0.425;0.460;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.425;0.431;0.454;0.460;1.000" />
      </circle>
      <circle r="6" fill="var(--accent)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M320 142 C 370 142, 370 310, 420 310" keyPoints="0;0;1;1" keyTimes="0.000;0.460;0.490;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.460;0.466;0.484;0.490;1.000" />
      </circle>
      <circle r="6" fill="var(--accent)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M320 454 C 370 454, 370 310, 420 310" keyPoints="0;0;1;1" keyTimes="0.000;0.465;0.495;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.465;0.471;0.489;0.495;1.000" />
      </circle>
      <rect x="720" y="180" width="260" height="260" rx="10" fill="var(--ground)" stroke="var(--film-edge)" />
      <rect x="720" y="180" width="260" height="260" rx="10" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.500;0.512;0.660;0.672;1.000" />
      </rect>
      <text x="740" y="216" fill="var(--text)" fontSize="19" fontWeight="600" textAnchor="start">
        Trader
      </text>
      <text x="740" y="240" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="start" letterSpacing="2.4">
        EXPRESSION
      </text>
      <text x="752" y="292" fill="var(--text)" fontSize="15" fontWeight="400" textAnchor="start" opacity="0">
        KTB 3Y futures
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.530;0.542;0.970;0.982;1.000" />
      </text>
      <text x="752" y="332" fill="var(--text)" fontSize="15" fontWeight="400" textAnchor="start" opacity="0">
        IRS 2s5s steepener
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.555;0.567;0.970;0.982;1.000" />
      </text>
      <text x="752" y="372" fill="var(--text)" fontSize="15" fontWeight="400" textAnchor="start" opacity="0">
        IRS receive 3Y
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.580;0.592;0.970;0.982;1.000" />
      </text>
      <rect x="740" y="310" width="220" height="32" rx="6" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.620;0.632;0.970;0.982;1.000" />
      </rect>
      <text x="740" y="414" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start" opacity="0">
        Picks the cleanest expression
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.620;0.632;0.970;0.982;1.000" />
      </text>
      <circle r="6" fill="var(--accent)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M660 310 L720 310" keyPoints="0;0;1;1" keyTimes="0.000;0.500;0.525;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.500;0.506;0.519;0.525;1.000" />
      </circle>
      <rect x="1040" y="180" width="220" height="260" rx="10" fill="var(--ground)" stroke="var(--film-edge)" />
      <rect x="1040" y="180" width="220" height="260" rx="10" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.660;0.672;0.820;0.832;1.000" />
      </rect>
      <text x="1060" y="216" fill="var(--text)" fontSize="19" fontWeight="600" textAnchor="start">
        Risk
      </text>
      <text x="1060" y="240" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="start" letterSpacing="2.4">
        DV01, LIMITS
      </text>
      <text x="1092" y="292" fill="var(--text)" fontSize="15" fontWeight="400" textAnchor="start" opacity="0">
        DV01
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.690;0.702;0.970;0.982;1.000" />
      </text>
      <path d="M1062 286 l6 6 l12 -13" fill="none" stroke="var(--accent)" strokeWidth="2.5" pathLength="1" strokeDasharray="1" strokeDashoffset="1" strokeLinecap="round" strokeLinejoin="round">
        <animate attributeName="stroke-dashoffset" dur="24s" repeatCount="indefinite" values="1;1;0;0;1" keyTimes="0.000;0.700;0.715;0.975;1.000" />
      </path>
      <text x="1092" y="332" fill="var(--text)" fontSize="15" fontWeight="400" textAnchor="start" opacity="0">
        Event calendar
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.725;0.737;0.970;0.982;1.000" />
      </text>
      <path d="M1062 326 l6 6 l12 -13" fill="none" stroke="var(--accent)" strokeWidth="2.5" pathLength="1" strokeDasharray="1" strokeDashoffset="1" strokeLinecap="round" strokeLinejoin="round">
        <animate attributeName="stroke-dashoffset" dur="24s" repeatCount="indefinite" values="1;1;0;0;1" keyTimes="0.000;0.735;0.750;0.975;1.000" />
      </path>
      <text x="1092" y="372" fill="var(--text)" fontSize="15" fontWeight="400" textAnchor="start" opacity="0">
        Book overlap
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.760;0.772;0.970;0.982;1.000" />
      </text>
      <path d="M1062 366 l6 6 l12 -13" fill="none" stroke="var(--accent)" strokeWidth="2.5" pathLength="1" strokeDasharray="1" strokeDashoffset="1" strokeLinecap="round" strokeLinejoin="round">
        <animate attributeName="stroke-dashoffset" dur="24s" repeatCount="indefinite" values="1;1;0;0;1" keyTimes="0.000;0.770;0.785;0.975;1.000" />
      </path>
      <text x="1060" y="414" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start" opacity="0">
        Can send it back
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.755;0.767;0.970;0.982;1.000" />
      </text>
      <circle r="6" fill="var(--accent)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M980 310 L1040 310" keyPoints="0;0;1;1" keyTimes="0.000;0.660;0.685;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.660;0.666;0.679;0.685;1.000" />
      </circle>
      <circle r="5" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M1150 180 C1150 120, 850 120, 850 180" keyPoints="0;0;1;1" keyTimes="0.000;0.755;0.790;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.755;0.761;0.784;0.790;1.000" />
      </circle>
      <circle r="6" fill="var(--accent)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M980 310 L1040 310" keyPoints="0;0;1;1" keyTimes="0.000;0.790;0.810;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.790;0.795;0.805;0.810;1.000" />
      </circle>
      <rect x="1320" y="180" width="240" height="260" rx="10" fill="var(--ground)" stroke="var(--film-edge)" />
      <rect x="1320" y="180" width="240" height="260" rx="10" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.820;0.832;0.970;0.982;1.000" />
      </rect>
      <text x="1340" y="216" fill="var(--text)" fontSize="19" fontWeight="600" textAnchor="start">
        PM
      </text>
      <text x="1340" y="240" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="start" letterSpacing="2.4">
        TICKET
      </text>
      <text x="1340" y="276" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start" opacity="0">
        View
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.850;0.862;0.970;0.982;1.000" />
      </text>
      <rect x="1440" y="267" width="0" height="8" rx="2" fill="var(--text)">
        <animate attributeName="width" dur="24s" repeatCount="indefinite" values="0;0;100;100;0" keyTimes="0.000;0.855;0.875;0.975;1.000" />
      </rect>
      <text x="1340" y="301" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start" opacity="0">
        Rationale I
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.868;0.880;0.970;0.982;1.000" />
      </text>
      <rect x="1440" y="292" width="0" height="8" rx="2" fill="var(--text)">
        <animate attributeName="width" dur="24s" repeatCount="indefinite" values="0;0;88;88;0" keyTimes="0.000;0.873;0.893;0.975;1.000" />
      </rect>
      <text x="1340" y="326" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start" opacity="0">
        Rationale II
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.886;0.898;0.970;0.982;1.000" />
      </text>
      <rect x="1440" y="317" width="0" height="8" rx="2" fill="var(--text)">
        <animate attributeName="width" dur="24s" repeatCount="indefinite" values="0;0;76;76;0" keyTimes="0.000;0.891;0.911;0.975;1.000" />
      </rect>
      <text x="1340" y="351" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start" opacity="0">
        Rationale III
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.904;0.916;0.970;0.982;1.000" />
      </text>
      <rect x="1440" y="342" width="0" height="8" rx="2" fill="var(--text)">
        <animate attributeName="width" dur="24s" repeatCount="indefinite" values="0;0;64;64;0" keyTimes="0.000;0.909;0.929;0.975;1.000" />
      </rect>
      <text x="1340" y="376" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start" opacity="0">
        Risk
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.922;0.934;0.970;0.982;1.000" />
      </text>
      <rect x="1440" y="367" width="0" height="8" rx="2" fill="var(--tertiary)">
        <animate attributeName="width" dur="24s" repeatCount="indefinite" values="0;0;52;52;0" keyTimes="0.000;0.927;0.947;0.975;1.000" />
      </rect>
      <rect x="1340" y="394" width="200" height="30" rx="6" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.940;0.952;0.970;0.982;1.000" />
      </rect>
      <text x="1440" y="414" fill="var(--accent)" fontSize="12" fontWeight="600" textAnchor="middle" letterSpacing="2.4" opacity="0">
        ISSUED 07:00 KST
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.940;0.952;0.970;0.982;1.000" />
      </text>
      <circle r="6" fill="var(--accent)" opacity="0">
        <animateMotion dur="24s" repeatCount="indefinite" path="M1260 310 L1320 310" keyPoints="0;0;1;1" keyTimes="0.000;0.820;0.845;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.820;0.826;0.839;0.845;1.000" />
      </circle>
      <text x="800" y="634" fill="var(--body)" fontSize="16" fontWeight="400" textAnchor="middle" opacity="0">
        Each analyst pulls its own numbers from the database.
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.000;0.012;0.150;0.162;1.000" />
      </text>
      <text x="800" y="634" fill="var(--body)" fontSize="16" fontWeight="400" textAnchor="middle" opacity="0">
        Analysts compare notes and flag where they disagree.
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.150;0.162;0.300;0.312;1.000" />
      </text>
      <text x="800" y="634" fill="var(--body)" fontSize="16" fontWeight="400" textAnchor="middle" opacity="0">
        A base case is argued against an alternative, once.
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.300;0.312;0.500;0.512;1.000" />
      </text>
      <text x="800" y="634" fill="var(--body)" fontSize="16" fontWeight="400" textAnchor="middle" opacity="0">
        The trader lists ways to express the view and picks one.
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.500;0.512;0.660;0.672;1.000" />
      </text>
      <text x="800" y="634" fill="var(--body)" fontSize="16" fontWeight="400" textAnchor="middle" opacity="0">
        Risk checks size, events and overlap, and can send it back.
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.660;0.672;0.820;0.832;1.000" />
      </text>
      <text x="800" y="634" fill="var(--body)" fontSize="16" fontWeight="400" textAnchor="middle" opacity="0">
        The PM signs one ticket: View, Rationale, Risk.
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.820;0.832;0.970;0.982;1.000" />
      </text>
    </svg>
  );
}
