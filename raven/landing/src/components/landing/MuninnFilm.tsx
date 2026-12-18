/*  MuninnFilm — 하루 기록에서 분해까지, 24초 여섯 단계.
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
export function MuninnFilm() {
  return (
    <svg
      data-rv-film
      role="img"
      aria-label="Muninn records the curve and flow, scans for signals, then backtests a rule and breaks the result down"
      viewBox="0 0 1600 660"
      fontFamily="inherit"
      className="block h-auto w-full"
    >
      <text x="40" y="44" fill="var(--body)" fontSize="12" fontWeight="500" textAnchor="start" letterSpacing="2.4">
        01
      </text>
      <text x="74" y="44" fill="var(--body)" fontSize="15" fontWeight="500" textAnchor="start">
        Record
      </text>
      <text x="74" y="44" fill="var(--text)" fontSize="15" fontWeight="600" textAnchor="start" opacity="0">
        Record
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.000;0.012;0.160;0.172;1.000" />
      </text>
      <rect x="40" y="58" width="215" height="2" fill="var(--hairline-strong)" />
      <rect x="40" y="58" width="215" height="2" fill="var(--accent)" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.000;0.012;0.160;0.172;1.000" />
      </rect>
      <text x="295" y="44" fill="var(--body)" fontSize="12" fontWeight="500" textAnchor="start" letterSpacing="2.4">
        02
      </text>
      <text x="329" y="44" fill="var(--body)" fontSize="15" fontWeight="500" textAnchor="start">
        Read flow
      </text>
      <text x="329" y="44" fill="var(--text)" fontSize="15" fontWeight="600" textAnchor="start" opacity="0">
        Read flow
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.160;0.172;0.320;0.332;1.000" />
      </text>
      <rect x="295" y="58" width="215" height="2" fill="var(--hairline-strong)" />
      <rect x="295" y="58" width="215" height="2" fill="var(--accent)" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.160;0.172;0.320;0.332;1.000" />
      </rect>
      <text x="550" y="44" fill="var(--body)" fontSize="12" fontWeight="500" textAnchor="start" letterSpacing="2.4">
        03
      </text>
      <text x="584" y="44" fill="var(--body)" fontSize="15" fontWeight="500" textAnchor="start">
        Scan
      </text>
      <text x="584" y="44" fill="var(--text)" fontSize="15" fontWeight="600" textAnchor="start" opacity="0">
        Scan
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.320;0.332;0.480;0.492;1.000" />
      </text>
      <rect x="550" y="58" width="215" height="2" fill="var(--hairline-strong)" />
      <rect x="550" y="58" width="215" height="2" fill="var(--accent)" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.320;0.332;0.480;0.492;1.000" />
      </rect>
      <text x="805" y="44" fill="var(--body)" fontSize="12" fontWeight="500" textAnchor="start" letterSpacing="2.4">
        04
      </text>
      <text x="839" y="44" fill="var(--body)" fontSize="15" fontWeight="500" textAnchor="start">
        Set the rule
      </text>
      <text x="839" y="44" fill="var(--text)" fontSize="15" fontWeight="600" textAnchor="start" opacity="0">
        Set the rule
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.480;0.492;0.620;0.632;1.000" />
      </text>
      <rect x="805" y="58" width="215" height="2" fill="var(--hairline-strong)" />
      <rect x="805" y="58" width="215" height="2" fill="var(--accent)" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.480;0.492;0.620;0.632;1.000" />
      </rect>
      <text x="1060" y="44" fill="var(--body)" fontSize="12" fontWeight="500" textAnchor="start" letterSpacing="2.4">
        05
      </text>
      <text x="1094" y="44" fill="var(--body)" fontSize="15" fontWeight="500" textAnchor="start">
        Backtest
      </text>
      <text x="1094" y="44" fill="var(--text)" fontSize="15" fontWeight="600" textAnchor="start" opacity="0">
        Backtest
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.620;0.632;0.820;0.832;1.000" />
      </text>
      <rect x="1060" y="58" width="215" height="2" fill="var(--hairline-strong)" />
      <rect x="1060" y="58" width="215" height="2" fill="var(--accent)" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.620;0.632;0.820;0.832;1.000" />
      </rect>
      <text x="1315" y="44" fill="var(--body)" fontSize="12" fontWeight="500" textAnchor="start" letterSpacing="2.4">
        06
      </text>
      <text x="1349" y="44" fill="var(--body)" fontSize="15" fontWeight="500" textAnchor="start">
        Decompose
      </text>
      <text x="1349" y="44" fill="var(--text)" fontSize="15" fontWeight="600" textAnchor="start" opacity="0">
        Decompose
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.820;0.832;0.970;0.982;1.000" />
      </text>
      <rect x="1315" y="58" width="215" height="2" fill="var(--hairline-strong)" />
      <rect x="1315" y="58" width="215" height="2" fill="var(--accent)" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.820;0.832;0.970;0.982;1.000" />
      </rect>
      <rect x="40" y="90" width="480" height="250" rx="10" fill="var(--ground)" stroke="var(--film-edge)" />
      <rect x="40" y="90" width="480" height="250" rx="10" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.000;0.012;0.160;0.172;1.000" />
      </rect>
      <text x="64" y="126" fill="var(--text)" fontSize="19" fontWeight="600" textAnchor="start">
        Curve
      </text>
      <text x="64" y="148" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="start" letterSpacing="2.4">
        RECORD
      </text>
      <rect x="560" y="90" width="480" height="250" rx="10" fill="var(--ground)" stroke="var(--film-edge)" />
      <rect x="560" y="90" width="480" height="250" rx="10" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.160;0.172;0.320;0.332;1.000" />
      </rect>
      <text x="584" y="126" fill="var(--text)" fontSize="19" fontWeight="600" textAnchor="start">
        Flow
      </text>
      <text x="584" y="148" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="start" letterSpacing="2.4">
        POSITIONING
      </text>
      <rect x="1080" y="90" width="480" height="250" rx="10" fill="var(--ground)" stroke="var(--film-edge)" />
      <rect x="1080" y="90" width="480" height="250" rx="10" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.320;0.332;0.480;0.492;1.000" />
      </rect>
      <text x="1104" y="126" fill="var(--text)" fontSize="19" fontWeight="600" textAnchor="start">
        Scan
      </text>
      <text x="1104" y="148" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="start" letterSpacing="2.4">
        SIGNALS
      </text>
      <rect x="40" y="370" width="1000" height="230" rx="10" fill="var(--ground)" stroke="var(--film-edge)" />
      <rect x="40" y="370" width="1000" height="230" rx="10" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.480;0.492;0.820;0.832;1.000" />
      </rect>
      <text x="64" y="406" fill="var(--text)" fontSize="19" fontWeight="600" textAnchor="start">
        Scenario
      </text>
      <text x="64" y="428" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="start" letterSpacing="2.4">
        RULE AND BACKTEST
      </text>
      <rect x="1080" y="370" width="480" height="230" rx="10" fill="var(--ground)" stroke="var(--film-edge)" />
      <rect x="1080" y="370" width="480" height="230" rx="10" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.820;0.832;0.970;0.982;1.000" />
      </rect>
      <text x="1104" y="406" fill="var(--text)" fontSize="19" fontWeight="600" textAnchor="start">
        Decompose
      </text>
      <text x="1104" y="428" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="start" letterSpacing="2.4">
        BY TENOR
      </text>
      <path d="M76 310 H484" fill="none" stroke="var(--hairline-strong)" strokeWidth="1.5" />
      <text x="90" y="330" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="middle">
        1Y
      </text>
      <text x="170" y="330" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="middle">
        3Y
      </text>
      <text x="250" y="330" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="middle">
        5Y
      </text>
      <text x="350" y="330" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="middle">
        10Y
      </text>
      <text x="470" y="330" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="middle">
        30Y
      </text>
      <path d="M90 304 C130 268,160 250,170 244 S230 216,250 210 S320 186,350 180 S440 164,470 160" fill="none" stroke="var(--tertiary)" strokeWidth="2.5" pathLength="1" strokeDasharray="1" strokeDashoffset="1" strokeLinecap="round" strokeLinejoin="round">
        <animate attributeName="stroke-dashoffset" dur="24s" repeatCount="indefinite" values="1;1;0;0;1" keyTimes="0.000;0.020;0.070;0.975;1.000" />
      </path>
      <path d="M90 290 C130 250,160 232,170 226 S230 200,250 194 S320 172,350 166 S440 152,470 148" fill="none" stroke="var(--text)" strokeWidth="3" pathLength="1" strokeDasharray="1" strokeDashoffset="1" strokeLinecap="round" strokeLinejoin="round">
        <animate attributeName="stroke-dashoffset" dur="24s" repeatCount="indefinite" values="1;1;0;0;1" keyTimes="0.000;0.060;0.120;0.975;1.000" />
      </path>
      <g opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.120;0.132;0.970;0.982;1.000" />
        <path d="M170 226 L350 166" stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="4 5" />
        <circle cx="170" cy="226" r="5" fill="var(--accent)" />
        <circle cx="350" cy="166" r="5" fill="var(--accent)" />
        <text x="262" y="184" fill="var(--accent)" fontSize="13" fontWeight="600" textAnchor="middle">
          3s10s
        </text>
      </g>
      <text x="300" y="128" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start" opacity="0">
        Today against yesterday
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.070;0.082;0.970;0.982;1.000" />
      </text>
      <path d="M588 240 H1012" fill="none" stroke="var(--hairline-strong)" strokeWidth="1.5" />
      <rect x="604" y="240" width="28" height="0" fill="var(--text)">
        <animate attributeName="height" dur="24s" repeatCount="indefinite" values="0;0;36;36;0" keyTimes="0.000;0.170;0.190;0.975;1.000" />
        <animate attributeName="y" dur="24s" repeatCount="indefinite" values="240;240;204;204;240" keyTimes="0.000;0.170;0.190;0.975;1.000" />
      </rect>
      <rect x="650" y="240" width="28" height="0" fill="var(--text)">
        <animate attributeName="height" dur="24s" repeatCount="indefinite" values="0;0;62;62;0" keyTimes="0.000;0.181;0.201;0.975;1.000" />
        <animate attributeName="y" dur="24s" repeatCount="indefinite" values="240;240;178;178;240" keyTimes="0.000;0.181;0.201;0.975;1.000" />
      </rect>
      <rect x="696" y="240" width="28" height="0" fill="var(--text)">
        <animate attributeName="height" dur="24s" repeatCount="indefinite" values="0;0;28;28;0" keyTimes="0.000;0.192;0.212;0.975;1.000" />
        <animate attributeName="y" dur="24s" repeatCount="indefinite" values="240;240;212;212;240" keyTimes="0.000;0.192;0.212;0.975;1.000" />
      </rect>
      <rect x="742" y="240" width="28" height="0" fill="var(--tertiary)">
        <animate attributeName="height" dur="24s" repeatCount="indefinite" values="0;0;30;30;0" keyTimes="0.000;0.203;0.223;0.975;1.000" />
      </rect>
      <rect x="788" y="240" width="28" height="0" fill="var(--tertiary)">
        <animate attributeName="height" dur="24s" repeatCount="indefinite" values="0;0;52;52;0" keyTimes="0.000;0.214;0.234;0.975;1.000" />
      </rect>
      <rect x="834" y="240" width="28" height="0" fill="var(--text)">
        <animate attributeName="height" dur="24s" repeatCount="indefinite" values="0;0;22;22;0" keyTimes="0.000;0.225;0.245;0.975;1.000" />
        <animate attributeName="y" dur="24s" repeatCount="indefinite" values="240;240;218;218;240" keyTimes="0.000;0.225;0.245;0.975;1.000" />
      </rect>
      <rect x="880" y="240" width="28" height="0" fill="var(--text)">
        <animate attributeName="height" dur="24s" repeatCount="indefinite" values="0;0;70;70;0" keyTimes="0.000;0.236;0.256;0.975;1.000" />
        <animate attributeName="y" dur="24s" repeatCount="indefinite" values="240;240;170;170;240" keyTimes="0.000;0.236;0.256;0.975;1.000" />
      </rect>
      <rect x="926" y="240" width="28" height="0" fill="var(--text)">
        <animate attributeName="height" dur="24s" repeatCount="indefinite" values="0;0;48;48;0" keyTimes="0.000;0.247;0.267;0.975;1.000" />
        <animate attributeName="y" dur="24s" repeatCount="indefinite" values="240;240;192;192;240" keyTimes="0.000;0.247;0.267;0.975;1.000" />
      </rect>
      <rect x="972" y="240" width="28" height="0" fill="var(--tertiary)">
        <animate attributeName="height" dur="24s" repeatCount="indefinite" values="0;0;24;24;0" keyTimes="0.000;0.258;0.278;0.975;1.000" />
      </rect>
      <path d="M618 285 L664 259 L710 247 L756 260 L802 282 L848 272 L894 243 L940 223 L986 233" fill="none" stroke="var(--accent)" strokeWidth="2.5" pathLength="1" strokeDasharray="1" strokeDashoffset="1" strokeLinecap="round" strokeLinejoin="round">
        <animate attributeName="stroke-dashoffset" dur="24s" repeatCount="indefinite" values="1;1;0;0;1" keyTimes="0.000;0.270;0.310;0.975;1.000" />
      </path>
      <text x="820" y="128" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start" opacity="0">
        Net buying and selling, then the running total
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.270;0.282;0.970;0.982;1.000" />
      </text>
      <text x="1104" y="190" fill="var(--text)" fontSize="15" fontWeight="400" textAnchor="start" opacity="0">
        Relative value
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.330;0.342;0.970;0.982;1.000" />
      </text>
      <rect x="1260" y="180" width="0" height="10" rx="2" fill="var(--tertiary)">
        <animate attributeName="width" dur="24s" repeatCount="indefinite" values="0;0;150;150;0" keyTimes="0.000;0.335;0.355;0.975;1.000" />
      </rect>
      <text x="1536" y="190" fill="var(--accent)" fontSize="13" fontWeight="600" textAnchor="end" opacity="0">
        Cheap
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.350;0.362;0.970;0.982;1.000" />
      </text>
      <text x="1104" y="226" fill="var(--text)" fontSize="15" fontWeight="400" textAnchor="start" opacity="0">
        Mean reversion
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.360;0.372;0.970;0.982;1.000" />
      </text>
      <rect x="1260" y="216" width="0" height="10" rx="2" fill="var(--tertiary)">
        <animate attributeName="width" dur="24s" repeatCount="indefinite" values="0;0;96;96;0" keyTimes="0.000;0.365;0.385;0.975;1.000" />
      </rect>
      <text x="1536" y="226" fill="var(--text)" fontSize="13" fontWeight="600" textAnchor="end" opacity="0">
        Rich
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.380;0.392;0.970;0.982;1.000" />
      </text>
      <text x="1104" y="262" fill="var(--text)" fontSize="15" fontWeight="400" textAnchor="start" opacity="0">
        Momentum
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.390;0.402;0.970;0.982;1.000" />
      </text>
      <rect x="1260" y="252" width="0" height="10" rx="2" fill="var(--tertiary)">
        <animate attributeName="width" dur="24s" repeatCount="indefinite" values="0;0;120;120;0" keyTimes="0.000;0.395;0.415;0.975;1.000" />
      </rect>
      <text x="1536" y="262" fill="var(--text)" fontSize="13" fontWeight="600" textAnchor="end" opacity="0">
        Up
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.410;0.422;0.970;0.982;1.000" />
      </text>
      <text x="1104" y="298" fill="var(--text)" fontSize="15" fontWeight="400" textAnchor="start" opacity="0">
        Carry and roll
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.420;0.432;0.970;0.982;1.000" />
      </text>
      <rect x="1260" y="288" width="0" height="10" rx="2" fill="var(--tertiary)">
        <animate attributeName="width" dur="24s" repeatCount="indefinite" values="0;0;70;70;0" keyTimes="0.000;0.425;0.445;0.975;1.000" />
      </rect>
      <text x="1536" y="298" fill="var(--text)" fontSize="13" fontWeight="600" textAnchor="end" opacity="0">
        Positive
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.440;0.452;0.970;0.982;1.000" />
      </text>
      <rect x="1094" y="168" width="452" height="32" rx="6" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.450;0.462;0.970;0.982;1.000" />
      </rect>
      <text x="68" y="456" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start">
        Entry
      </text>
      <path d="M170 452 H320" stroke="var(--hairline-strong)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="170" cy="452" r="7" fill="var(--text)">
        <animate attributeName="cx" dur="24s" repeatCount="indefinite" values="170;170;275;275;170" keyTimes="0.000;0.490;0.520;0.975;1.000" />
      </circle>
      <text x="68" y="483" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start">
        Exit
      </text>
      <path d="M170 479 H320" stroke="var(--hairline-strong)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="170" cy="479" r="7" fill="var(--text)">
        <animate attributeName="cx" dur="24s" repeatCount="indefinite" values="170;170;222;222;170" keyTimes="0.000;0.512;0.542;0.975;1.000" />
      </circle>
      <text x="68" y="510" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start">
        Lookback
      </text>
      <path d="M170 506 H320" stroke="var(--hairline-strong)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="170" cy="506" r="7" fill="var(--text)">
        <animate attributeName="cx" dur="24s" repeatCount="indefinite" values="170;170;252;252;170" keyTimes="0.000;0.534;0.564;0.975;1.000" />
      </circle>
      <text x="68" y="537" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start">
        Hold
      </text>
      <path d="M170 533 H320" stroke="var(--hairline-strong)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="170" cy="533" r="7" fill="var(--text)">
        <animate attributeName="cx" dur="24s" repeatCount="indefinite" values="170;170;290;290;170" keyTimes="0.000;0.556;0.586;0.975;1.000" />
      </circle>
      <text x="68" y="564" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start">
        Size
      </text>
      <path d="M170 560 H320" stroke="var(--hairline-strong)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="170" cy="560" r="7" fill="var(--text)">
        <animate attributeName="cx" dur="24s" repeatCount="indefinite" values="170;170;237;237;170" keyTimes="0.000;0.578;0.608;0.975;1.000" />
      </circle>
      <path d="M420 570 H1010" fill="none" stroke="var(--hairline-strong)" strokeWidth="1.5" />
      <path d="M420 430 V570" fill="none" stroke="var(--hairline-strong)" strokeWidth="1.5" />
      <path d="M668 496 L712 512 L756 534 L804 500 L804 496 Z" fill="var(--tertiary)" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;0.35;0.35;0;0" keyTimes="0.000;0.720;0.735;0.970;0.982;1.000" />
      </path>
      <path d="M420 556 L470 544 L520 550 L570 520 L620 528 L668 496 L712 512 L756 534 L804 500 L852 470 L900 478 L950 448 L1004 432" fill="none" stroke="var(--accent)" strokeWidth="3" pathLength="1" strokeDasharray="1" strokeDashoffset="1" strokeLinecap="round" strokeLinejoin="round">
        <animate attributeName="stroke-dashoffset" dur="24s" repeatCount="indefinite" values="1;1;0;0;1" keyTimes="0.000;0.620;0.800;0.975;1.000" />
      </path>
      <text x="760" y="556" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="middle" opacity="0">
        Drawdown
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.730;0.742;0.970;0.982;1.000" />
      </text>
      <path d="M420 430 V570" stroke="var(--text)" strokeWidth="1" opacity="0">
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;0.5;0.5;0;0" keyTimes="0.000;0.620;0.630;0.790;0.800;1.000" />
        <animateTransform attributeName="transform" type="translate" dur="24s" repeatCount="indefinite" values="0 0;0 0;584 0;584 0" keyTimes="0.000;0.620;0.800;1.000" />
      </path>
      <text x="1010" y="416" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="end" opacity="0">
        Run against history
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.620;0.632;0.970;0.982;1.000" />
      </text>
      <path d="M1104 520 H1536" fill="none" stroke="var(--hairline-strong)" strokeWidth="1.5" />
      <text x="1148" y="586" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="middle">
        2Y
      </text>
      <rect x="1124" y="520" width="48" height="0" fill="var(--text)">
        <animate attributeName="height" dur="24s" repeatCount="indefinite" values="0;0;28;28;0" keyTimes="0.000;0.830;0.850;0.975;1.000" />
        <animate attributeName="y" dur="24s" repeatCount="indefinite" values="520;520;492;492;520" keyTimes="0.000;0.830;0.850;0.975;1.000" />
      </rect>
      <text x="1232" y="586" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="middle">
        3Y
      </text>
      <rect x="1208" y="520" width="48" height="0" fill="var(--text)">
        <animate attributeName="height" dur="24s" repeatCount="indefinite" values="0;0;64;64;0" keyTimes="0.000;0.855;0.875;0.975;1.000" />
        <animate attributeName="y" dur="24s" repeatCount="indefinite" values="520;520;456;456;520" keyTimes="0.000;0.855;0.875;0.975;1.000" />
      </rect>
      <text x="1316" y="586" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="middle">
        5Y
      </text>
      <rect x="1292" y="520" width="48" height="0" fill="var(--tertiary)">
        <animate attributeName="height" dur="24s" repeatCount="indefinite" values="0;0;22;22;0" keyTimes="0.000;0.880;0.900;0.975;1.000" />
      </rect>
      <text x="1400" y="586" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="middle">
        10Y
      </text>
      <rect x="1376" y="520" width="48" height="0" fill="var(--text)">
        <animate attributeName="height" dur="24s" repeatCount="indefinite" values="0;0;40;40;0" keyTimes="0.000;0.905;0.925;0.975;1.000" />
        <animate attributeName="y" dur="24s" repeatCount="indefinite" values="520;520;480;480;520" keyTimes="0.000;0.905;0.925;0.975;1.000" />
      </rect>
      <text x="1484" y="586" fill="var(--body)" fontSize="12" fontWeight="400" textAnchor="middle">
        Total
      </text>
      <rect x="1460" y="520" width="48" height="0" fill="var(--accent)">
        <animate attributeName="height" dur="24s" repeatCount="indefinite" values="0;0;110;110;0" keyTimes="0.000;0.935;0.955;0.975;1.000" />
        <animate attributeName="y" dur="24s" repeatCount="indefinite" values="520;520;410;410;520" keyTimes="0.000;0.935;0.955;0.975;1.000" />
      </rect>
      <text x="800" y="634" fill="var(--body)" fontSize="16" fontWeight="400" textAnchor="middle" opacity="0">
        The curve is recorded every day, against the day before.
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.000;0.012;0.160;0.172;1.000" />
      </text>
      <text x="800" y="634" fill="var(--body)" fontSize="16" fontWeight="400" textAnchor="middle" opacity="0">
        Positioning is read from who bought and who sold.
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.160;0.172;0.320;0.332;1.000" />
      </text>
      <text x="800" y="634" fill="var(--body)" fontSize="16" fontWeight="400" textAnchor="middle" opacity="0">
        Rules scan for cheap, rich and trending points.
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.320;0.332;0.480;0.492;1.000" />
      </text>
      <text x="800" y="634" fill="var(--body)" fontSize="16" fontWeight="400" textAnchor="middle" opacity="0">
        A trader sets the rule with five knobs.
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.480;0.492;0.620;0.632;1.000" />
      </text>
      <text x="800" y="634" fill="var(--body)" fontSize="16" fontWeight="400" textAnchor="middle" opacity="0">
        The rule is run against history, drawdowns included.
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.620;0.632;0.820;0.832;1.000" />
      </text>
      <text x="800" y="634" fill="var(--body)" fontSize="16" fontWeight="400" textAnchor="middle" opacity="0">
        The result is broken down by tenor, so it can be checked.
        <animate attributeName="opacity" dur="24s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.820;0.832;0.970;0.982;1.000" />
      </text>
    </svg>
  );
}
