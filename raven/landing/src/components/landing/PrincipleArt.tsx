/*  PrincipleArt — 원칙 셋의 12초 그림.
 *
 *  `HuginnFilm` 과 같은 길로 옮겼다(참조본 → XML 파싱 → camelCase → 수 대사).
 *  셋을 한 파일에 두는 까닭: 틀(`viewBox 0 0 520 210`)과 박자(12s)가 같고 **고르는
 *  것은 `which` 하나**다. 세 파일로 가르면 같은 머리말을 세 번 적게 된다.
 *
 *  ★ `data-rv-film` 은 필름과 같은 열쇠다 — `RvHoldStill` 이 같이 세운다.
 */
import type { ReactNode } from 'react';

export type PrincipleArtKind = 'tools' | 'sources' | 'onescreen';

const LABEL: Record<PrincipleArtKind, string> = {
  tools: 'A question becomes a query, and the query returns the figure',
  sources: 'An answer arrives with its tables, queries and as-of date',
  onescreen: 'A screen that overflows is rescaled until it fits',
};

function Tools(): ReactNode {
  return (
    <>
      <path d="M140 78 H200" fill="none" stroke="var(--hairline-strong)" strokeWidth="1.5" />
      <path d="M320 78 H380" fill="none" stroke="var(--hairline-strong)" strokeWidth="1.5" />
      <path d="M80 106 C80 172, 440 172, 440 106" fill="none" stroke="var(--hairline-strong)" strokeWidth="1.5" strokeDasharray="4 6" />
      <rect x="20" y="50" width="120" height="56" rx="10" fill="var(--ground)" stroke="var(--film-edge)" />
      <rect x="20" y="50" width="120" height="56" rx="10" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0">
        <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.020;0.032;0.250;0.262;1.000" />
      </rect>
      <text x="80.0" y="83.0" fill="var(--text)" fontSize="15" fontWeight="600" textAnchor="middle">
        Question
      </text>
      <rect x="200" y="50" width="120" height="56" rx="10" fill="var(--ground)" stroke="var(--film-edge)" />
      <rect x="200" y="50" width="120" height="56" rx="10" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0">
        <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.250;0.262;0.550;0.562;1.000" />
      </rect>
      <text x="260.0" y="83.0" fill="var(--text)" fontSize="15" fontWeight="600" textAnchor="middle">
        Tool
      </text>
      <rect x="380" y="50" width="120" height="56" rx="10" fill="var(--ground)" stroke="var(--film-edge)" />
      <rect x="380" y="50" width="120" height="56" rx="10" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0">
        <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.550;0.562;0.970;0.982;1.000" />
      </rect>
      <text x="440.0" y="83.0" fill="var(--text)" fontSize="15" fontWeight="600" textAnchor="middle">
        Figure
      </text>
      <text x="260" y="36" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="middle" opacity="0">
        Query or calculation
        <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.250;0.262;0.970;0.982;1.000" />
      </text>
      <circle r="6" fill="var(--accent)" opacity="0">
        <animateMotion dur="12s" repeatCount="indefinite" path="M140 78 H200" keyPoints="0;0;1;1" keyTimes="0.000;0.080;0.250;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.080;0.086;0.244;0.250;1.000" />
      </circle>
      <circle r="6" fill="var(--accent)" opacity="0">
        <animateMotion dur="12s" repeatCount="indefinite" path="M320 78 H380" keyPoints="0;0;1;1" keyTimes="0.000;0.380;0.550;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.380;0.386;0.544;0.550;1.000" />
      </circle>
      <circle r="5" fill="var(--tertiary)" opacity="0">
        <animateMotion dur="12s" repeatCount="indefinite" path="M80 106 C80 172, 440 172, 440 106" keyPoints="0;0;0.5;0.5" keyTimes="0.000;0.620;0.740;1.000" calcMode="linear" />
        <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.620;0.630;0.760;0.780;1.000" />
      </circle>
      <path d="M252 148 l16 16 M268 148 l-16 16" fill="none" stroke="var(--accent)" strokeWidth="2.5" pathLength="1" strokeDasharray="1" strokeDashoffset="1" strokeLinecap="round" strokeLinejoin="round">
        <animate attributeName="stroke-dashoffset" dur="12s" repeatCount="indefinite" values="1;1;0;0;1" keyTimes="0.000;0.760;0.800;0.975;1.000" />
      </path>
      <text x="260" y="196" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="middle" opacity="0">
        The model alone never reaches a figure
        <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.800;0.812;0.970;0.982;1.000" />
      </text>
    </>
  );
}

function Sources(): ReactNode {
  return (
    <>
      <rect x="20" y="20" width="480" height="170" rx="10" fill="var(--ground)" stroke="var(--film-edge)" />
      <text x="44" y="54" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="start">
        Answer
      </text>
      <rect x="44" y="70" width="0" height="8" rx="2" fill="var(--text)">
        <animate attributeName="width" dur="12s" repeatCount="indefinite" values="0;0;400;400;0" keyTimes="0.000;0.040;0.100;0.975;1.000" />
      </rect>
      <rect x="44" y="88" width="0" height="8" rx="2" fill="var(--tertiary)">
        <animate attributeName="width" dur="12s" repeatCount="indefinite" values="0;0;340;340;0" keyTimes="0.000;0.100;0.160;0.975;1.000" />
      </rect>
      <rect x="44" y="106" width="0" height="8" rx="2" fill="var(--tertiary)">
        <animate attributeName="width" dur="12s" repeatCount="indefinite" values="0;0;260;260;0" keyTimes="0.000;0.160;0.220;0.975;1.000" />
      </rect>
      <g opacity="0">
        <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.360;0.372;0.970;0.982;1.000" />
        <rect x="44" y="140" width="110" height="32" rx="16" fill="none" stroke="var(--film-edge-strong)" />
        <circle cx="62" cy="156" r="4" fill="var(--accent)" />
        <text x="76" y="161" fill="var(--text)" fontSize="13" fontWeight="500">
          Tables
        </text>
      </g>
      <g opacity="0">
        <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.500;0.512;0.970;0.982;1.000" />
        <rect x="166" y="140" width="120" height="32" rx="16" fill="none" stroke="var(--film-edge-strong)" />
        <circle cx="184" cy="156" r="4" fill="var(--accent)" />
        <text x="198" y="161" fill="var(--text)" fontSize="13" fontWeight="500">
          Queries
        </text>
      </g>
      <g opacity="0">
        <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.640;0.652;0.970;0.982;1.000" />
        <rect x="298" y="140" width="140" height="32" rx="16" fill="none" stroke="var(--film-edge-strong)" />
        <circle cx="316" cy="156" r="4" fill="var(--accent)" />
        <text x="330" y="161" fill="var(--text)" fontSize="13" fontWeight="500">
          As-of date
        </text>
      </g>
      <rect x="20" y="20" width="480" height="170" rx="10" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0">
        <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.800;0.812;0.970;0.982;1.000" />
      </rect>
    </>
  );
}

function OneScreen(): ReactNode {
  return (
    <>
      <g transform="translate(120,30)">
        <g>
          <animateTransform attributeName="transform" type="scale" dur="12s" repeatCount="indefinite" values="1.3;1.3;1;1;1.3" keyTimes="0.000;0.300;0.500;0.975;1.000" />
          <g transform="translate(-120,-30)">
            <rect x="120" y="30" width="280" height="18" rx="3" fill="var(--hairline-strong)" />
            <rect x="120" y="56" width="134" height="104" rx="3" fill="var(--hairline-strong)" />
            <rect x="262" y="56" width="138" height="48" rx="3" fill="var(--hairline-strong)" />
            <rect x="262" y="112" width="138" height="48" rx="3" fill="var(--hairline-strong)" />
            <path d="M132 140 L160 118 L190 128 L240 84" fill="none" stroke="var(--text)" strokeWidth="2" />
          </g>
        </g>
      </g>
      <rect x="110" y="20" width="300" height="150" rx="8" fill="none" stroke="var(--film-edge-strong)" strokeWidth="1.5" />
      <rect x="110" y="20" width="300" height="150" rx="8" fill="none" stroke="var(--accent)" strokeWidth="2" opacity="0">
        <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.500;0.512;0.970;0.982;1.000" />
      </rect>
      <text x="260" y="196" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="middle" opacity="0">
        Overflow
        <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.020;0.032;0.300;0.312;1.000" />
      </text>
      <text x="260" y="196" fill="var(--body)" fontSize="13" fontWeight="400" textAnchor="middle" opacity="0">
        Fits 1920 x 911
        <animate attributeName="opacity" dur="12s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0.000;0.500;0.512;0.970;0.982;1.000" />
      </text>
    </>
  );
}

const BODY: Record<PrincipleArtKind, () => ReactNode> = {
  tools: Tools,
  sources: Sources,
  onescreen: OneScreen,
};

export function PrincipleArt({ which }: { which: PrincipleArtKind }) {
  const Body = BODY[which];
  return (
    <svg
      data-rv-film
      role="img"
      aria-label={LABEL[which]}
      viewBox="0 0 520 210"
      fontFamily="inherit"
      className="block h-auto w-full"
    >
      <Body />
    </svg>
  );
}
