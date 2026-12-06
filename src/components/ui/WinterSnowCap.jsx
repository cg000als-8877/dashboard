'use client';

import { useId } from 'react';

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Each variant returns asymmetric [backPath, frontPath] in a 1200x20 viewBox.
// Zero rectangular fills: every pocket tapers smoothly to y=0 so parts of each rim stay bare.
const CARD_DRIFT_VARIANTS = [
  // 0: Deep left snowbank tapering to bare center + tiny right speck
  {
    back: 'M0,0 L480,0 C445,2.5 415,8 370,11 C315,15 260,6.5 210,13.5 C165,18 98,16.5 52,13 C22,10.5 8,14 0,11.5 Z M860,0 L1145,0 C1120,4 1085,7 1045,5.5 C1000,4 960,8.5 920,5 C892,2.5 876,2 860,0 Z',
    front: 'M0,0 L430,0 C392,2 365,6.5 322,8.5 C270,11 224,4.5 178,10.5 C130,15 76,13.5 34,9.5 C14,7.5 6,10 0,8.5 Z M905,0 L1120,0 C1095,3 1068,5 1030,3.8 C988,2.5 948,6 905,0 Z',
  },
  // 1: Mostly bare left, heavy asymmetrical snow pile on right corner
  {
    back: 'M75,0 L240,0 C208,3.8 175,5.2 142,3.4 C115,2 95,2 75,0 Z M580,0 L1200,0 L1200,13 C1170,17.5 1118,16 1066,11.5 C1010,6.5 964,14.5 908,11 C852,7.5 812,13 758,8 C705,3.2 664,7 616,3.5 C598,2 590,1.2 580,0 Z',
    front: 'M655,0 L1200,0 L1200,10 C1168,14 1122,12 1072,8 C1022,4 972,11 916,7.8 C865,4.8 820,9.5 768,5.2 C726,2 686,4.5 655,0 Z',
  },
  // 2: Split pockets — pillowy twin drifts with clean bare gap in center
  {
    back: 'M0,0 L410,0 C384,3 356,7.5 314,9.5 C260,12 212,5 156,11 C102,16 42,10.5 0,9 Z M640,0 L1185,0 C1155,4.5 1116,11 1060,9 C1002,7 960,14.5 896,11.5 C836,8.5 786,4 736,7.5 C696,10 668,4 640,0 Z',
    front: 'M0,0 L365,0 C340,2 315,5.5 278,6.8 C230,8.5 184,3.5 132,8 C84,12 36,7.5 0,6.5 Z M700,0 L1145,0 C1118,3.5 1078,8.5 1028,6.5 C972,4.5 934,11 878,8 C824,5 768,2.5 700,0 Z',
  },
  // 3: Soft center drift leaving both ends nearly clean
  {
    back: 'M245,0 L935,0 C902,3.5 866,8.5 808,7 C744,5.5 696,13.5 628,11.5 C558,9.5 508,14.5 446,11 C388,7.8 342,10.5 292,6 C272,4 258,2 245,0 Z',
    front: 'M295,0 L885,0 C852,2.5 820,6.2 768,5 C708,3.8 662,10.2 598,8.5 C534,6.8 490,11 434,8.2 C382,5.5 338,6.5 295,0 Z',
  },
  // 4: Minimal sparse winter frost — two delicate flat specks, 70% bare card rim
  {
    back: 'M120,0 L355,0 C320,4.5 278,6.2 232,4.2 C188,2.4 154,5 120,0 Z M825,0 L1030,0 C1002,3.8 966,6.8 924,5 C884,3.2 854,4 825,0 Z',
    front: 'M145,0 L325,0 C295,3 258,4.2 218,2.8 C184,1.6 164,3.2 145,0 Z M850,0 L1005,0 C980,2.6 948,4.8 912,3.4 C884,2.2 866,2.8 850,0 Z',
  },
  // 5: Thick sweeping wind-packed drift with deep undulating scoops
  {
    back: 'M0,0 L1200,0 L1200,8.5 C1155,14 1105,6 1052,11.5 C994,17.5 936,13.5 876,8 C818,3 766,12 706,10.5 C644,9 596,17 532,12 C472,7.2 426,3 364,8.5 C304,13.8 250,17 188,11 C134,5.8 72,14.5 24,10 C10,8.8 4,9.5 0,8.5 Z',
    front: 'M0,0 L1200,0 L1200,5.5 C1162,10.5 1112,4 1060,8.5 C1004,13.5 948,9.8 888,5.5 C830,1.5 774,8.8 714,7.5 C654,6 604,13 542,8.5 C484,4.5 432,1.8 370,6 C312,10 256,12.5 198,8 C142,3.8 80,10.5 28,7 C14,6 6,6.5 0,5.5 Z',
  },
  // 6: Diagonal scattered patches across left, center-left, and corner tip
  {
    back: 'M40,0 L295,0 C268,4.2 230,9.5 178,8 C126,6.5 82,9.2 40,0 Z M490,0 L710,0 C680,4 646,10 598,8 C550,6 520,7.5 490,0 Z M980,0 L1200,0 L1200,12 C1162,14.5 1120,8 1076,9.5 C1034,11 1004,5 980,0 Z',
    front: 'M68,0 L265,0 C238,3 204,6.5 158,5.5 C118,4.5 88,6 68,0 Z M520,0 L678,0 C652,2.8 622,7 582,5.5 C548,4.2 532,5 520,0 Z M1010,0 L1200,0 L1200,8.5 C1166,10.8 1126,5.5 1084,6.8 C1048,7.8 1024,3.5 1010,0 Z',
  },
  // 7: Ultra-light delicate trace on one shoulder (clean breath of air)
  {
    back: 'M815,0 L1130,0 C1100,4 1054,8 1002,6.2 C948,4.4 904,7.2 856,3.5 C836,2 824,1.2 815,0 Z',
    front: 'M848,0 L1095,0 C1068,2.8 1028,5.6 982,4.2 C936,2.8 892,4.8 848,0 Z',
  },
];

// Compact organic snow tufts sized for tabs, month pills & compact chips
const TAB_DRIFT_VARIANTS = [
  {
    back: 'M40,0 L620,0 C560,6 470,13 360,11 C250,9 155,15 80,8 C58,6 48,3 40,0 Z',
    front: 'M75,0 L565,0 C510,4.5 430,9.5 335,8 C240,6.5 160,11 75,0 Z',
  },
  {
    back: 'M590,0 L1170,0 C1135,7 1070,14 985,12 C895,10 825,15 735,9 C665,4.5 620,3 590,0 Z',
    front: 'M640,0 L1135,0 C1100,5 1042,10.5 965,9 C885,7.5 810,11.5 640,0 Z',
  },
  {
    back: 'M120,0 L460,0 C400,6 330,11 265,8 C205,5 155,8 120,0 Z M780,0 L1100,0 C1050,6.5 980,12 910,9 C850,6.5 810,5 780,0 Z',
    front: 'M155,0 L420,0 C370,4.5 310,8 255,6 C205,4 175,5.5 155,0 Z M815,0 L1065,0 C1022,4.8 962,8.5 900,6.5 C852,4.8 830,3.5 815,0 Z',
  },
  {
    back: 'M290,0 L910,0 C850,5.5 760,13.5 645,10.5 C530,7.5 445,13 365,8 C325,5.5 305,2.5 290,0 Z',
    front: 'M345,0 L855,0 C800,4 720,9.8 615,7.8 C515,5.8 440,9.5 345,0 Z',
  },
  // Ultra-bare whisper for natural alternating density across adjacent tabs
  {
    back: 'M780,0 L1040,0 C995,4.5 935,7.5 885,5.5 C838,3.8 805,3 780,0 Z',
    front: 'M815,0 L1005,0 C968,3.2 920,5.2 878,3.8 C845,2.8 828,2 815,0 Z',
  },
];

export function WinterSnowCap({
  className = '',
  size = 'card',
  variant,
  seed,
}) {
  const reactId = useId();
  const safeId = reactId.replace(/[^a-zA-Z0-9_-]/g, '');
  const hash = hashString(seed ? `${seed}-${reactId}` : reactId);

  const isTab = size === 'tab';
  const isBar = size === 'bar';

  const pool = isTab ? TAB_DRIFT_VARIANTS : CARD_DRIFT_VARIANTS;
  const idx =
    typeof variant === 'number'
      ? Math.abs(variant) % pool.length
      : hash % pool.length;
  const mirrored = ((hash >> 4) & 1) === 1;
  const softOpacity = 0.78 + ((hash >> 8) % 22) / 100; // 0.78 - 0.99 organic variance

  const drift = pool[idx];
  const heightClass = isTab
    ? 'h-2.5'
    : isBar
      ? 'h-3.5'
      : 'h-4';
  const svgHeightClass = isTab
    ? 'h-2'
    : isBar
      ? 'h-3'
      : 'h-3.5';

  return (
    <div
      aria-hidden="true"
      className={`winter-snow-only pointer-events-none select-none absolute inset-x-0 top-0 z-20 ${heightClass} overflow-hidden rounded-t-[inherit] ${className}`}
      style={{ opacity: softOpacity }}
    >
      <svg
        viewBox="0 0 1200 20"
        preserveAspectRatio="none"
        className={`winter-snow-drift absolute inset-x-0 top-0 w-full ${svgHeightClass}`}
        style={mirrored ? { transform: 'scaleX(-1)' } : undefined}
      >
        <defs>
          <linearGradient id={`${safeId}-b`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.58" />
          </linearGradient>
          <linearGradient id={`${safeId}-f`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
            <stop offset="100%" stopColor="#F0F9FF" stopOpacity="0.86" />
          </linearGradient>
        </defs>

        <path d={drift.back} fill={`url(#${safeId}-b)`} />
        <path d={drift.front} fill={`url(#${safeId}-f)`} />
      </svg>
    </div>
  );
}

// Organic irregular snow tuft silhouettes (each non-circular, flat bottom resting on letter tops)
const TITLE_PIECE_PATHS = [
  // Plump dual-bump drift
  {
    vb: '0 0 36 12',
    back: 'M1,12 C1,7 5,3 11,3.5 C15,4 17,1 22,1.5 C28,2 34,6 35,12 Z',
    front: 'M3,12 C3.5,8 7,4.5 12,5 C15.5,5.2 17.5,2.5 22,3 C27,3.5 31.5,7 33,12 Z',
  },
  // Small asymmetrical left-leaning tuft
  {
    vb: '0 0 22 10',
    back: 'M1,10 C1.5,4.5 5,1 9.5,1.5 C14,2 19,5 21,10 Z',
    front: 'M2.5,10 C3,5.5 6,2.5 9.8,3 C13.5,3.4 17.5,6 19.2,10 Z',
  },
  // Delicate sliver / crumb
  {
    vb: '0 0 16 8',
    back: 'M1,8 C2,3.5 5.5,1.5 9.5,2 C13,2.5 15,5 15.5,8 Z',
    front: 'M2.2,8 C3,4.5 6,2.8 9.2,3.2 C12,3.5 13.5,5.5 14,8 Z',
  },
  // Swooping asymmetrical ridge
  {
    vb: '0 0 32 11',
    back: 'M1,11 C3,6.5 7.5,5 12,5.5 C17,6 20,1.2 25.5,1.8 C29.5,2.2 31,6.5 31.5,11 Z',
    front: 'M2.5,11 C4.5,7.5 8,6.2 12.5,6.6 C17,7 20,2.6 25,3.2 C28.5,3.5 29.8,7 30,11 Z',
  },
];

// Scattered varied placements across UPPERCASE titles (sparse: 2-3 modest/tiny pieces max)
const TITLE_SCATTER_PRESETS = [
  [
    { left: '12%', w: 17, h: 5.5, piece: 0 },
    { left: '76%', w: 8, h: 3, piece: 2 },
  ],
  [
    { left: '8%', w: 9, h: 3.5, piece: 2 },
    { left: '58%', w: 18, h: 5.5, piece: 3 },
  ],
  [
    { left: '19%', w: 7, h: 3, piece: 2 },
    { left: '48%', w: 15, h: 5, piece: 1 },
    { left: '85%', w: 9, h: 3.5, piece: 2 },
  ],
  [
    { left: '10%', w: 14, h: 4.5, piece: 1 },
    { left: '81%', w: 16, h: 5.5, piece: 0 },
  ],
  [
    { left: '28%', w: 16, h: 5, piece: 3 },
    { left: '69%', w: 7, h: 2.8, piece: 2 },
  ],
];

export function WinterTitleSnow({ seed = 'title', variant, className = '' }) {
  const reactId = useId();
  const safeId = reactId.replace(/[^a-zA-Z0-9_-]/g, '');
  const hash = hashString(`${seed}-${reactId}`);
  const preset =
    TITLE_SCATTER_PRESETS[
      typeof variant === 'number'
        ? Math.abs(variant) % TITLE_SCATTER_PRESETS.length
        : hash % TITLE_SCATTER_PRESETS.length
    ];
  const mirror = ((hash >> 3) & 1) === 1;

  return (
    <span
      aria-hidden="true"
      className={`winter-snow-only pointer-events-none select-none absolute inset-x-0 h-[1px] z-20 ${className}`}
      style={{
        top: '0.28em',
        ...(mirror ? { transform: 'scaleX(-1)' } : undefined),
      }}
    >
      {preset.map((item, idx) => {
        const shape = TITLE_PIECE_PATHS[item.piece];
        const gradB = `${safeId}-tb-${idx}`;
        const gradF = `${safeId}-tf-${idx}`;
        return (
          <svg
            key={idx}
            viewBox={shape.vb}
            preserveAspectRatio="none"
            aria-hidden="true"
            className="winter-snow-drift block absolute bottom-0 max-w-[34%]"
            style={{
              left: item.left,
              width: `${item.w}px`,
              height: `${item.h}px`,
              transform: 'translateX(-30%)',
            }}
          >
            <defs>
              <linearGradient id={gradB} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.65" />
              </linearGradient>
              <linearGradient id={gradF} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.99" />
                <stop offset="100%" stopColor="#F0F9FF" stopOpacity="0.88" />
              </linearGradient>
            </defs>
            <path d={shape.back} fill={`url(#${gradB})`} />
            <path d={shape.front} fill={`url(#${gradF})`} />
          </svg>
        );
      })}
    </span>
  );
}

export function WinterLetterSnow({ variant = 0, className = '' }) {
  const reactId = useId();
  const safeId = reactId.replace(/[^a-zA-Z0-9_-]/g, '');
  const shape = TITLE_PIECE_PATHS[Math.abs(variant) % TITLE_PIECE_PATHS.length];

  return (
    <span
      aria-hidden="true"
      className={`winter-snow-only pointer-events-none select-none absolute inset-x-0 h-[1px] z-20 ${className}`}
      style={{ top: '0.28em' }}
    >
      <svg
        viewBox={shape.vb}
        preserveAspectRatio="none"
        aria-hidden="true"
        className="winter-snow-drift block absolute bottom-0 w-full h-[5.5px] sm:h-[6.5px]"
      >
        <defs>
          <linearGradient id={`${safeId}-lb`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.94" />
            <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.65" />
          </linearGradient>
          <linearGradient id={`${safeId}-lf`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.99" />
            <stop offset="100%" stopColor="#F0F9FF" stopOpacity="0.88" />
          </linearGradient>
        </defs>
        <path d={shape.back} fill={`url(#${safeId}-lb)`} />
        <path d={shape.front} fill={`url(#${safeId}-lf)`} />
      </svg>
    </span>
  );
}

/**
 * Miniature 3D-shaded snowman figurine sculpted without strokes or circular dots
 * for the mobile bottom nav bar in Winter theme.
 */
export function WinterBarSnowman({ className = '' }) {
  const reactId = useId();
  const safeId = reactId.replace(/[^a-zA-Z0-9_-]/g, '');

  return (
    <div
      aria-hidden="true"
      className={`winter-snow-only pointer-events-none select-none ${className}`}
    >
      <svg
        viewBox="0 0 32 36"
        aria-hidden="true"
        className="w-[27px] h-[31px] overflow-visible drop-shadow-[0_2px_4px_rgba(15,23,42,0.28)]"
      >
        <defs>
          <radialGradient id={`${safeId}-body`} cx="36%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="55%" stopColor="#F0F9FF" />
            <stop offset="86%" stopColor="#BAE6FD" />
            <stop offset="100%" stopColor="#93C5FD" />
          </radialGradient>
          <radialGradient id={`${safeId}-head`} cx="35%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="58%" stopColor="#F0F9FF" />
            <stop offset="90%" stopColor="#BAE6FD" />
            <stop offset="100%" stopColor="#93C5FD" />
          </radialGradient>
          <linearGradient id={`${safeId}-scarf`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#0284C7" />
          </linearGradient>
          <linearGradient id={`${safeId}-hat`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
        </defs>

        {/* Sculpted pine-twig arms extending gently outward */}
        <path
          d="M 9.2,22.2 L 3.8,19.1 L 2.2,17.2 L 3.3,16.4 L 4.6,18 L 4.8,16.1 L 5.8,16.2 L 5.6,18.7 L 9.8,21 Z"
          fill="#6B4423"
        />
        <path
          d="M 22.8,22.2 L 28.2,19.1 L 29.8,17.2 L 28.7,16.4 L 27.4,18 L 27.2,16.1 L 26.2,16.2 L 26.4,18.7 L 22.2,21 Z"
          fill="#6B4423"
        />

        {/* Soft shadow snow pedestal anchoring statue to the bar */}
        <path
          d="M 4.5,33.8 C 6.5,30.2 10.5,29.5 16,29.5 C 21.5,29.5 25.5,30.2 27.5,33.8 C 25.5,35.6 22,35.4 16,35.4 C 10,35.4 6.5,35.6 4.5,33.8 Z"
          fill="#E0F2FE"
        />

        {/* Lower torso snowball */}
        <path
          d="M 7.8,25 C 7.4,19.8 11,16.8 16,16.8 C 21,16.8 24.6,19.8 24.2,25 C 23.8,29.6 20.6,32.4 16,32.4 C 11.4,32.4 8.2,29.6 7.8,25 Z"
          fill={`url(#${safeId}-body)`}
        />

        {/* Cozy glacier scarf tail + collar */}
        <path
          d="M 18.6,18.2 L 21.6,17.8 L 23.4,24.4 C 22,25 20.2,24.8 19.2,23.8 Z"
          fill="#0369A1"
        />
        <path
          d="M 9.6,16.4 C 12.8,17.8 19.2,17.8 22.4,16.4 L 23,18.7 C 19.2,20.2 12.8,20.2 9,18.7 Z"
          fill={`url(#${safeId}-scarf)`}
        />

        {/* Head snowball */}
        <path
          d="M 10,12.2 C 9.8,8.5 12.4,6.4 16,6.4 C 19.6,6.4 22.2,8.5 22,12.2 C 21.8,15.5 19.4,17.3 16,17.3 C 12.6,17.3 10.2,15.5 10,12.2 Z"
          fill={`url(#${safeId}-head)`}
        />

        {/* Happy crescent winter eyes & warm tangerine carrot nose */}
        <path
          d="M 12.7,11.8 C 13.1,10.7 14.3,10.7 14.7,11.8 C 14.1,11.4 13.3,11.4 12.7,11.8 Z"
          fill="#0F172A"
        />
        <path
          d="M 17.5,11.8 C 17.9,10.7 19.1,10.7 19.5,11.8 C 18.9,11.4 18.1,11.4 17.5,11.8 Z"
          fill="#0F172A"
        />
        <path
          d="M 15.6,12.2 C 15.5,11.8 16.1,11.6 16.5,11.8 L 21.6,12.7 C 21.9,12.8 21.9,13.1 21.6,13.2 L 16.4,13.7 C 15.8,13.8 15.6,13 15.6,12.2 Z"
          fill="#F97316"
        />

        {/* Mini top hat tilted slightly with sky-blue band & snow puff on crown */}
        <g transform="rotate(-5 16 6)">
          <path
            d="M 11.4,1.6 C 11.4,1 12,0.8 16,0.8 C 20,0.8 20.6,1 20.6,1.6 L 20.1,6.8 L 11.9,6.8 Z"
            fill={`url(#${safeId}-hat)`}
          />
          <path d="M 11.8,5.1 L 20.2,5.1 L 20.1,6.4 L 11.9,6.4 Z" fill="#38BDF8" />
          <path
            d="M 8.6,6.8 C 8.6,6.2 9.4,6 16,6 C 22.6,6 23.4,6.2 23.4,6.8 C 23.4,7.4 22.6,7.7 16,7.7 C 9.4,7.7 8.6,7.4 8.6,6.8 Z"
            fill="#0F172A"
          />
          {/* Tiny puff of snow resting on hat crown */}
          <path
            d="M 11.6,1.5 C 12.4,0.2 14.4,-0.1 16.2,0.4 C 17.6,-0.1 19.4,0.4 20.3,1.5 C 18.8,1.2 17.3,1.8 15.8,1.4 C 14.3,1.8 12.8,1.3 11.6,1.5 Z"
            fill="#FFFFFF"
          />
        </g>

        {/* Front pillowy snow ridge blending base directly into the navbar rim drift */}
        <path
          d="M 4.2,34.4 C 7,31.2 10.6,32.5 14,31.4 C 17.2,30.4 20.4,32.8 23.6,31.6 C 25.5,31 27,32.4 28,34.4 C 25,35.8 20.5,36 16,36 C 11.5,36 7,35.8 4.2,34.4 Z"
          fill="#FFFFFF"
        />
      </svg>
    </div>
  );
}
