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

// Pure smooth cel-shaded vector snow caps (inspired directly by vector soft snow & snow-cap sheets:
// creamy billowing white top pillows + cool ice-blue shaded underside & graceful hanging drips/icicles).
// viewBox: 600 x 32 for cards/bars
const CARD_SNOW_CAPS = [
  // 0: Wide rolling multi-hill drift (top banner style) with twin small left drips + triple right-cluster drips
  {
    shadow:
      'M 10,9.5 C 14,5.5 34,2.8 66,3.2 C 98,3.6 122,7.2 158,6.8 C 194,6.4 228,2.2 268,2.5 C 308,2.8 334,6.2 374,5.4 C 414,4.6 446,1.8 486,2.2 C 522,2.6 566,3.6 588,7.6 C 594,9.2 586,12.2 568,12.4 C 556,12.6 550,15.5 546,20.2 C 542,20.2 540,14.5 530,13.6 C 520,12.8 518,22.4 511,22.4 C 504,22.4 503,14.2 496,15.4 C 489,16.6 487,27.8 480,27.8 C 473,27.8 471,16.5 456,14.2 C 430,10.2 396,14.8 358,13.2 C 320,11.6 292,15.6 254,14 C 216,12.4 182,11 146,12.8 C 122,14 114,20.6 108,20.6 C 102,20.6 100,13.8 90,14.6 C 82,15.2 79,19 74,19 C 69,19 67,13.2 46,12 C 24,10.8 6,12.8 10,9.5 Z',
    snow:
      'M 13,9 C 17,5.5 36,3.1 66,3.5 C 97,3.9 122,7.3 158,6.9 C 194,6.5 228,2.5 268,2.8 C 308,3.1 334,6.3 374,5.5 C 414,4.7 446,2.1 486,2.5 C 520,2.8 562,3.9 582,7.4 C 584,8.6 576,10.2 558,10.2 C 534,10.2 518,9.8 494,10.8 C 474,11.6 462,10.2 440,10 C 402,9.8 368,11.4 334,10.4 C 298,9.4 266,11.8 232,10.8 C 194,9.6 154,9.8 118,10.6 C 88,11.2 64,9.6 38,9.8 C 20,9.9 11,10.6 13,9 Z',
  },
  // 1: Small left plump tuft with dual slim drips + heavy rolling right hill with slender hanging icicles
  {
    shadow:
      'M 22,9.2 C 32,3.2 64,2.6 88,5.6 C 104,7.6 108,11 94,12 C 86,12.6 84,18.4 79,18.4 C 74,18.4 73,12.6 66,13.4 C 60,14.2 58,21.2 53,21.2 C 48,21.2 47,13.6 32,12.4 C 18,11.2 16,12.2 22,9.2 Z M 274,8.2 C 296,6.8 338,7.4 374,4.8 C 412,2.2 454,1.6 494,3.8 C 534,6 574,5 588,8.4 C 594,10 584,12.4 568,12.8 C 556,13 552,21.6 547,21.6 C 542,21.6 540,13.6 530,14 C 520,14.4 516,27.2 510,27.2 C 504,27.2 501,15.2 486,14.4 C 452,12.6 416,15.8 378,13.8 C 340,11.8 308,13 282,11 C 266,9.8 264,8.8 274,8.2 Z',
    snow:
      'M 25,8.8 C 35,3.5 63,3 85,5.8 C 96,7.2 98,9.6 86,10 C 70,10.6 52,10.8 34,10.2 C 24,9.8 21,9.8 25,8.8 Z M 279,8.2 C 300,7 340,7.5 375,5 C 412,2.5 453,1.9 492,4 C 530,6.1 568,5.3 582,8.1 C 584,9.2 574,10.6 558,10.6 C 534,10.6 514,10.4 486,11 C 446,11.8 408,12 372,11 C 338,10 302,10.6 284,9.6 C 274,9 273,8.6 279,8.2 Z',
  },
  // 2: Graceful split twin snowbanks — curved soft hills + soft rounded melt tongues
  {
    shadow:
      'M 12,8.8 C 28,4.2 68,2 108,3.6 C 148,5.2 184,7.4 222,7.8 C 242,8 242,11.4 220,12.2 C 194,13.2 174,11.6 154,13.2 C 144,14 142,24.8 135,24.8 C 128,24.8 126,14.2 116,15 C 108,15.6 106,20.6 100,20.6 C 94,20.6 92,13.8 70,13 C 42,12 6,11.8 12,8.8 Z M 346,9.2 C 370,6.4 406,4 446,5.2 C 482,6.2 508,1.8 544,2.6 C 572,3.2 588,5.8 590,8.6 C 592,11 578,12.8 564,13.4 C 556,13.8 552,21.8 546,21.8 C 540,21.8 538,13.4 522,13.8 C 486,14.6 452,12 414,13.6 C 378,15 336,12.4 346,9.2 Z',
    snow:
      'M 16,8.6 C 32,4.4 69,2.4 107,3.9 C 145,5.4 180,7.5 216,7.9 C 232,8.1 232,10 214,10.4 C 186,11 160,10.2 136,10.8 C 106,11.6 66,10.4 34,9.8 C 18,9.5 11,9.5 16,8.6 Z M 350,9 C 373,6.5 407,4.3 446,5.4 C 481,6.4 508,2.1 542,2.9 C 567,3.4 582,5.8 584,8.2 C 584,9.6 572,10.6 554,10.8 C 524,11.2 486,10.8 446,11 C 410,11.2 374,11.4 356,10.4 C 346,9.8 345,9.5 350,9 Z',
  },
  // 3: Elongated saddle drift (row 2 middle of collection!) — slim left tail swelling into right mound + triple drips
  {
    shadow:
      'M 106,8.8 C 122,4.8 158,3.6 196,6.4 C 234,9.2 268,9.6 306,6.4 C 344,3.2 384,1.6 426,4.2 C 464,6.6 492,7.4 510,9.2 C 518,10.2 510,12.2 488,12.4 C 454,12.8 424,13 398,14.2 C 388,14.6 385,22.4 379,22.4 C 373,22.4 371,14.2 362,15 C 354,15.6 351,26.8 344,26.8 C 337,26.8 335,15.4 326,15.6 C 318,15.8 316,23.6 310,23.6 C 304,23.6 302,14 276,12.6 C 234,10.4 180,12.4 134,11.2 C 108,10.6 98,10.6 106,8.8 Z',
    snow:
      'M 110,8.6 C 126,5 159,4 196,6.6 C 234,9.3 268,9.7 306,6.6 C 344,3.4 383,1.9 424,4.4 C 460,6.6 486,7.5 502,9 C 506,9.8 498,10.4 480,10.6 C 440,11 398,10.8 358,11.4 C 322,12 288,11.2 246,10.4 C 204,9.6 154,10.2 122,9.8 C 110,9.6 104,9.3 110,8.6 Z',
  },
  // 4: Minimal delicate pair — one small domed tuft with tiny drip + gentle smooth right hill
  {
    shadow:
      'M 54,8.8 C 66,3.2 98,2.2 124,4.8 C 142,6.6 146,10.4 130,11.8 C 118,12.8 115,20.2 109,20.2 C 103,20.2 101,12.6 84,12.4 C 66,12.2 46,11.8 54,8.8 Z M 436,8.6 C 458,4.6 498,3.6 534,5.4 C 556,6.4 568,9.4 554,11.4 C 540,13.4 504,13.2 472,12.2 C 446,11.4 426,10.8 436,8.6 Z',
    snow:
      'M 58,8.5 C 70,3.5 98,2.6 121,5 C 134,6.4 136,8.8 124,9.6 C 108,10.6 82,10.2 64,9.8 C 56,9.6 53,9.2 58,8.5 Z M 441,8.5 C 461,4.8 498,3.9 531,5.6 C 549,6.5 556,8.4 544,9.6 C 526,11 490,10.6 462,9.8 C 442,9.3 436,9 441,8.5 Z',
  },
  // 5: Sweeping wind-packed wave swelling into a large right crest with sleek dual icicles (row 3 left style)
  {
    shadow:
      'M 8,9.2 C 26,5.2 78,4.4 128,6.6 C 178,8.8 226,4.4 276,4 C 326,3.6 368,2 418,1.8 C 468,1.6 514,4.8 552,6.8 C 578,8.2 590,10.4 574,12.4 C 558,14.4 522,12.8 498,14 C 488,14.6 486,28.8 478,28.8 C 470,28.8 468,15.2 458,15.6 C 450,15.9 447,23.2 441,23.2 C 435,23.2 433,14.8 416,13.8 C 378,11.6 332,14.8 282,13.6 C 232,12.4 184,15.2 134,13.6 C 84,12 42,13.4 18,11.8 C 4,11 2,10.2 8,9.2 Z',
    snow:
      'M 12,9 C 30,5.4 79,4.7 128,6.8 C 178,8.9 226,4.7 276,4.3 C 326,3.9 368,2.3 418,2.1 C 467,1.9 512,5 548,6.9 C 570,8 578,9.6 564,10.6 C 542,12 508,10.6 476,11.2 C 444,11.8 408,10.8 368,11 C 324,11.2 280,10.8 236,10.8 C 188,10.8 142,11.6 96,10.6 C 56,9.8 24,10.6 14,9.8 C 9,9.4 9,9.2 12,9 Z',
  },
  // 6: Scattered 3-tuft soft snow pieces across card rim (left bank, tiny middle saddle, curved right shoulder cap)
  {
    shadow:
      'M 18,8.6 C 32,3.4 68,2.8 100,4.8 C 132,6.8 156,7.4 168,9.6 C 174,11 160,12.8 140,12.6 C 122,12.4 118,19.4 112,19.4 C 106,19.4 104,12.8 84,12.6 C 54,12.2 12,11.4 18,8.6 Z M 266,8.8 C 284,4.2 316,3.4 344,5.4 C 364,6.8 372,9.8 358,11.6 C 344,13.4 328,12 318,14 C 312,15.2 308,21 302,21 C 296,21 294,13.4 278,12 C 264,10.8 260,10.2 266,8.8 Z M 486,7.8 C 514,4.2 554,3.8 576,7.2 C 590,9.4 592,15.8 586,21.4 C 580,21.4 578,14.8 564,13.2 C 544,11 516,11.8 494,10.6 C 480,9.8 478,8.8 486,7.8 Z',
    snow:
      'M 22,8.4 C 35,3.7 69,3.1 99,5 C 128,6.8 148,7.4 158,9.2 C 162,10.2 148,10.8 128,10.6 C 98,10.2 58,10.2 32,9.6 C 20,9.4 18,9 22,8.4 Z M 270,8.6 C 287,4.5 316,3.7 342,5.6 C 358,6.7 362,8.8 350,9.8 C 334,11 304,10.4 282,9.8 C 268,9.4 266,9 270,8.6 Z M 491,7.8 C 517,4.5 552,4.2 572,7.3 C 583,9 584,13.8 580,17.2 C 575,14.8 570,11.8 552,10.8 C 532,9.6 508,9.8 494,9.2 C 486,8.8 486,8.2 491,7.8 Z',
  },
  // 7: Smooth twin-cushion mound on right shoulder (bottom-right of Snow Cap Collection!)
  {
    shadow:
      'M 340,9.2 C 364,2.8 408,1.2 454,3.4 C 492,5.2 518,4.8 544,6.4 C 566,7.8 576,10.6 566,12.8 C 558,14.6 554,23.2 548,23.2 C 542,23.2 540,14 532,14.2 C 524,14.4 522,20.2 516,20.2 C 510,20.2 508,13.4 486,12.8 C 446,11.6 396,15.6 356,12.8 C 336,11.4 334,10.8 340,9.2 Z',
    snow:
      'M 345,9 C 367,3.1 408,1.6 453,3.7 C 490,5.4 516,5 541,6.5 C 559,7.6 566,9.6 556,10.8 C 540,12 512,10.8 476,10.6 C 438,10.4 394,11.8 360,10.4 C 344,9.8 341,9.5 345,9 Z',
  },
];

// Compact smooth vector snow caps for tabs, month pills & chips (viewBox: 240 x 24)
const TAB_SNOW_CAPS = [
  // 0: Plump left-weighted snow hill with single soft drip
  {
    shadow:
      'M 12,7.2 C 24,2.2 62,1.6 96,4.2 C 120,6 134,7.6 124,9.8 C 114,11.6 94,10.8 82,12 C 76,12.6 74,17.8 69,17.8 C 64,17.8 62,11.6 44,10.8 C 22,9.8 6,9.6 12,7.2 Z',
    snow:
      'M 15,7 C 27,2.4 62,1.9 94,4.4 C 114,5.9 124,7.2 114,8.4 C 98,9.4 64,8.8 34,8.6 C 18,8.5 11,8 15,7 Z',
  },
  // 1: Right-weighted puffy hill with slim drip
  {
    shadow:
      'M 108,7.4 C 128,4.6 164,1.6 196,2.8 C 218,3.6 230,6.6 226,9.2 C 222,11.4 208,11.2 198,12.4 C 192,13 190,18.2 185,18.2 C 180,18.2 178,12 158,11.4 C 132,10.6 98,9.8 108,7.4 Z',
    snow:
      'M 112,7.2 C 131,4.8 165,2 195,3.1 C 214,3.8 222,6.2 218,8.2 C 208,9.4 182,9.2 156,9 C 130,8.8 106,8.4 112,7.2 Z',
  },
  // 2: Twin light puffs separated cleanly
  {
    shadow:
      'M 14,7.2 C 28,2.6 58,2.4 76,4.8 C 88,6.4 86,9.8 70,10.4 C 52,11 26,10.2 14,7.2 Z M 150,7.2 C 166,2.8 198,2.2 216,4.8 C 228,6.4 226,10 210,10.8 C 202,11.2 199,16.4 194,16.4 C 189,16.4 187,11 174,10.6 C 158,10.2 144,9.2 150,7.2 Z',
    snow:
      'M 18,7 C 31,3 58,2.8 73,5 C 82,6.2 80,8.2 66,8.6 C 48,9 26,8.6 18,7 Z M 154,7 C 169,3.1 198,2.6 213,5 C 221,6.2 220,8.2 206,8.8 C 188,9.4 162,8.8 154,7 Z',
  },
  // 3: Smooth center snow crest with twin mini drips
  {
    shadow:
      'M 42,7.4 C 66,2.4 106,1.6 144,3.8 C 174,5.6 196,6.6 198,9 C 199,11.2 178,12 162,12.2 C 154,12.4 152,17.6 147,17.6 C 142,17.6 140,12 132,12.4 C 125,12.8 123,16.2 119,16.2 C 115,16.2 113,11.8 92,11.4 C 66,11 36,10 42,7.4 Z',
    snow:
      'M 46,7.2 C 69,2.7 107,2 143,4 C 171,5.6 188,6.6 190,8.4 C 189,9.6 172,10 148,9.8 C 118,9.6 78,9.6 52,8.8 C 44,8.6 42,8 46,7.2 Z',
  },
  // 4: Light bare whisper puff on one side
  {
    shadow:
      'M 136,7.2 C 154,2.8 184,2.4 208,4.6 C 222,6 222,9.2 206,10.2 C 186,11.4 156,10.6 140,9.4 C 132,8.8 132,8 136,7.2 Z',
    snow:
      'M 140,7 C 157,3.1 184,2.7 205,4.8 C 216,5.8 214,7.8 202,8.4 C 184,9.2 158,8.8 144,8 C 137,7.6 137,7.4 140,7 Z',
  },
];

export function WinterSnowCap({
  className = '',
  size = 'card',
  variant,
  seed,
  placement = 'inset',
}) {
  const reactId = useId();
  const safeId = reactId.replace(/[^a-zA-Z0-9_-]/g, '');
  const hash = hashString(seed ? `${seed}-${reactId}` : reactId);

  const isTab = size === 'tab';
  const isBar = size === 'bar';
  const isRim = placement === 'rim';

  const pool = isTab ? TAB_SNOW_CAPS : CARD_SNOW_CAPS;
  const viewWidth = isTab ? 240 : 600;
  const viewHeight = isTab ? 24 : 32;
  const idx =
    typeof variant === 'number'
      ? Math.abs(variant) % pool.length
      : hash % pool.length;
  const mirrored = ((hash >> 4) & 1) === 1;
  const softOpacity = 0.86 + ((hash >> 8) % 14) / 100;

  const cap = pool[idx];

  // Anchor smoothly along top rim without flat ceiling clipping
  const wrapClass = isRim
    ? isTab
      ? '-top-[3.5px] inset-x-1.5 h-[15px]'
      : isBar
        ? '-top-[4.5px] inset-x-3 h-[19px]'
        : '-top-[5px] inset-x-3 h-[23px]'
    : isTab
      ? 'top-0 inset-x-0 h-[12px] overflow-hidden rounded-t-[inherit]'
      : isBar
        ? 'top-0 inset-x-0 h-[16px] overflow-hidden rounded-t-[inherit]'
        : 'top-0 inset-x-0 h-[19px] overflow-hidden rounded-t-[inherit]';

  const svgHeightClass = isRim
    ? isTab
      ? 'h-[15px]'
      : isBar
        ? 'h-[19px]'
        : 'h-[23px]'
    : isTab
      ? 'h-[12px]'
      : isBar
        ? 'h-[16px]'
        : 'h-[19px]';

  return (
    <div
      aria-hidden="true"
      className={`winter-snow-only pointer-events-none select-none absolute z-20 ${wrapClass} ${className}`}
      style={{ opacity: softOpacity }}
    >
      <svg
        viewBox={`0 0 ${viewWidth} ${viewHeight}`}
        preserveAspectRatio="none"
        className={`winter-snow-drift block w-full overflow-visible ${svgHeightClass}`}
        style={mirrored ? { transform: 'scaleX(-1)' } : undefined}
      >
        <defs>
          <linearGradient id={`${safeId}-sh`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#DDEEFF" stopOpacity="0.96" />
            <stop offset="55%" stopColor="#C4DFF8" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#A9CEEF" stopOpacity="0.92" />
          </linearGradient>
          <linearGradient id={`${safeId}-sn`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="75%" stopColor="#F5FAFF" stopOpacity="0.98" />
            <stop offset="100%" stopColor="#E6F2FE" stopOpacity="0.94" />
          </linearGradient>
        </defs>

        <path d={cap.shadow} fill={`url(#${safeId}-sh)`} />
        <path d={cap.snow} fill={`url(#${safeId}-sn)`} />
      </svg>
    </div>
  );
}

// Smooth creamy vector snow puffs for headings & letter glyphs (with cool shaded underside + small soft drips)
const TITLE_PIECE_PATHS = [
  // Plump dual-bump drift with gentle tiny right drip
  {
    vb: '0 0 36 14',
    back: 'M 1,10 C 1.5,5.5 6,2.2 12,3 C 16,3.5 19,1 24.5,1.8 C 30,2.5 34.5,6 34.5,9.5 C 34.5,11 31.5,11.2 29,11.4 C 27.5,11.6 27,14 25.5,14 C 24,14 23.8,11.2 21,11 C 16,10.6 10,11.5 5,11 C 2,10.6 0.8,10.8 1,10 Z',
    front: 'M 2.5,9.4 C 3.2,5.8 7,3 12.2,3.6 C 16,4 19,1.8 24,2.4 C 29,3 32.5,6 32.8,8.8 C 32.5,9.8 29,10 25,9.8 C 19,9.5 11,10.2 5.5,9.8 C 3,9.6 2.2,9.8 2.5,9.4 Z',
  },
  // Soft rounded left-leaning tuft with small melt tongue
  {
    vb: '0 0 24 12',
    back: 'M 1.5,8.5 C 2.2,3.5 6.5,1 11.5,1.6 C 16.5,2.2 21.5,4.8 22.5,8.2 C 22.8,9.8 20,10 18.5,10.4 C 17.5,10.6 17,12 16,12 C 15,12 14.5,10.2 12,10 C 8,9.6 3.5,10.2 1.5,8.5 Z',
    front: 'M 3,8.2 C 3.8,4 7.2,1.8 11.5,2.2 C 16,2.6 19.8,4.8 20.6,7.6 C 20.6,8.6 18,9 14.5,8.8 C 10.5,8.6 5.5,9 3,8.2 Z',
  },
  // Small soft snow pill
  {
    vb: '0 0 18 9',
    back: 'M 1.2,7 C 2.2,2.8 6,1 10.2,1.6 C 14,2 16.6,4.4 16.8,7 C 16.8,8.4 13,8.8 9,8.4 C 5,8 1,8.2 1.2,7 Z',
    front: 'M 2.4,6.6 C 3.2,3.2 6.4,1.6 10,2 C 13.2,2.4 15.2,4.4 15.2,6.4 C 15.2,7.2 12,7.4 8.8,7.2 C 5.5,7 2.2,7.2 2.4,6.6 Z',
  },
  // Swooping asymmetrical snow crest with slim right drip
  {
    vb: '0 0 34 13',
    back: 'M 1.5,9.5 C 3.5,5.8 8.5,4.6 13.5,5.2 C 18.5,5.8 21.5,1.2 27,2 C 31,2.6 32.8,6.2 32.5,9 C 32.2,10.6 29.8,10.6 28.5,11 C 27.6,11.2 27.2,13 26,13 C 24.8,13 24.4,10.6 21,10.4 C 15.5,10 8.5,10.8 4,10 C 1.8,9.6 1,10 1.5,9.5 Z',
    front: 'M 2.8,9 C 4.8,6.2 9,5.2 13.6,5.6 C 18.4,6.1 21.4,2 26.6,2.6 C 29.8,3 31,6 30.8,8.2 C 30.4,9.2 27,9.4 23,9.2 C 17,8.8 9.5,9.6 4.8,9.2 C 3,9 2.5,9.3 2.8,9 Z',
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
                <stop offset="0%" stopColor="#DDEEFF" stopOpacity="0.96" />
                <stop offset="100%" stopColor="#B4D2F2" stopOpacity="0.92" />
              </linearGradient>
              <linearGradient id={gradF} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
                <stop offset="100%" stopColor="#EEF6FF" stopOpacity="0.95" />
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
            <stop offset="0%" stopColor="#DDEEFF" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#B4D2F2" stopOpacity="0.92" />
          </linearGradient>
          <linearGradient id={`${safeId}-lf`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="100%" stopColor="#EEF6FF" stopOpacity="0.95" />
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

/**
 * Miniature husky sled dog pulling a wooden & frost-trimmed winter sleigh vehicle,
 * sculpted cleanly without circular dots or strokes for Winter theme popovers.
 */
export function WinterSledgeScene({ className = '' }) {
  const reactId = useId();
  const safeId = reactId.replace(/[^a-zA-Z0-9_-]/g, '');

  return (
    <div
      aria-hidden="true"
      className={`winter-snow-only pointer-events-none select-none ${className}`}
    >
      <svg
        viewBox="0 0 118 34"
        aria-hidden="true"
        className="w-[106px] h-[31px] overflow-visible drop-shadow-[0_2px_4px_rgba(15,23,42,0.28)]"
      >
        <defs>
          <linearGradient id={`${safeId}-wood`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#92400E" />
          </linearGradient>
          <linearGradient id={`${safeId}-sleigh`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#0369A1" />
          </linearGradient>
          <linearGradient id={`${safeId}-coat`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#475569" />
            <stop offset="100%" stopColor="#1E293B" />
          </linearGradient>
        </defs>

        {/* Soft snow track cushions under husky & sleigh runners */}
        <path
          d="M 4,31.5 C 12,28.2 26,28.8 38,30.2 C 50,31.5 64,28.5 82,28.8 C 98,29 109,28.4 114,31.2 C 111,33.4 98,33.8 80,33.5 C 58,33.2 38,33.6 18,33.4 C 8,33.2 2,32.8 4,31.5 Z"
          fill="#DDEEFF"
        />
        <path
          d="M 7,31.2 C 15,28.8 27,29.2 38,30.2 C 50,31.2 64,29 82,29.3 C 96,29.5 106,29 111,30.8 C 106,32.2 92,32.4 76,32.2 C 52,32 30,32.4 15,32 C 8,31.8 5,31.6 7,31.2 Z"
          fill="#FFFFFF"
        />

        {/* Harness tow strap connecting husky chest harness to sleigh runner crossbar (filled quad, zero stroke) */}
        <path d="M 35.5,20.8 L 62.5,23.8 L 62.5,24.9 L 35.5,22 Z" fill="#0F172A" />
        <path d="M 34.5,19.4 L 62.8,22.4 L 62.8,23.2 L 34.5,20.3 Z" fill="#94A3B8" />

        {/* === WINTER SLEIGH VEHICLE (x = 58..111) === */}
        {/* Steel ice runner ski curving cleanly up at front prow */}
        <path
          d="M 60.5,28.5 C 55.5,28.5 52.5,24.8 54,21.2 C 54.6,19.8 56.2,19.6 56.8,20.8 C 56.2,22.6 57.5,26.3 61.5,26.3 L 108.5,26.3 C 110.2,26.3 111.5,25.2 112.2,24 C 112.9,24.4 113,25.6 112.1,26.9 C 111.1,28.2 109.6,28.5 108,28.5 Z"
          fill="#E2E8F0"
        />
        {/* Sleigh vertical runner struts */}
        <path d="M 66.5,21.5 L 69,21.5 L 68.5,26.6 L 66,26.6 Z" fill="#64748B" />
        <path d="M 98.5,21.5 L 101,21.5 L 100.5,26.6 L 98,26.6 Z" fill="#64748B" />

        {/* Sleigh cargo: cozy glacier-blue blanket & winter parcel peeking inside */}
        <path
          d="M 73.5,14.5 C 74.5,12.2 80,11.8 84.5,13.6 C 88,12 93.5,12.5 95,15.5 L 95.5,19.5 L 72.5,19.5 Z"
          fill={`url(#${safeId}-sleigh)`}
        />
        <path
          d="M 76.5,13.4 C 79.5,12.6 82.5,13 84.5,14.2 L 85.2,16.8 L 76,16.8 Z"
          fill="#E0F2FE"
        />

        {/* Sculpted curved wooden sleigh body & sweeping backrest */}
        <path
          d="M 61.5,16.2 C 62,15.2 63.4,15.4 64.5,16.6 C 67.5,19.6 74,20.2 83.5,20.2 C 91.5,20.2 95.5,16.2 98.5,11.6 C 100.2,9 103.5,8.4 106.2,9.8 C 108.4,11 108.8,14.2 107.2,18.2 C 105.5,22.2 102.5,23.2 97.5,23.2 L 66.5,23.2 C 63,23.2 61,20.8 61.5,16.2 Z"
          fill={`url(#${safeId}-wood)`}
        />
        {/* Crisp frosty sky-blue trim band along the wooden sleigh rail */}
        <path
          d="M 62.6,17.2 C 66.8,20.4 74.2,21.1 84,21.1 C 92.2,21.1 96.8,17.4 100,12.4 C 101.2,10.6 103.4,10.2 105.2,11.1 C 105.8,11.5 106.2,12 106.4,12.6 C 104.2,11.8 102,12.2 100.8,14 C 97.6,19 92.8,22.2 84,22.2 C 74,22.2 66.5,21.4 62.4,18.4 Z"
          fill="#38BDF8"
        />
        {/* Whisper of snow perched on sleigh backrest lip */}
        <path
          d="M 99.2,10.2 C 101.2,8.4 104.5,8.3 106.5,9.9 C 107.4,10.7 107.2,11.8 105.8,11.8 C 103.8,11.8 101.6,10.8 99.2,10.2 Z"
          fill="#FFFFFF"
        />

        {/* === ALASKAN HUSKY SLED DOG (x = 7..44, dynamic left-facing trot) === */}
        {/* Curled bushy plume tail */}
        <path
          d="M 35.5,17.6 C 39.2,17.2 42.5,14.2 42.2,10.6 C 42,8.4 39.5,8.2 38.6,10.2 C 37.8,12 37.8,14.2 34.8,15.8 Z"
          fill={`url(#${safeId}-coat)`}
        />
        <path
          d="M 39.6,9.4 C 41,8.8 42.2,9.8 42,11.6 C 41.8,13.6 40,15.2 38.2,15.6 C 39.2,13.8 39.2,11.2 39.6,9.4 Z"
          fill="#F1F5F9"
        />

        {/* Trailing hind leg & stride foreleg (back side slightly cooler tone) */}
        <path
          d="M 33.4,22.8 L 36.2,29.6 C 36.5,30.5 34.6,31 33.8,30.2 L 30.8,23.4 Z"
          fill="#CBD5E1"
        />
        <path
          d="M 22.8,22.6 L 26.8,29.4 C 27.2,30.2 25.4,30.8 24.6,30 L 20.6,23.2 Z"
          fill="#CBD5E1"
        />

        {/* Husky torso (dark charcoal dorsal coat + snowy white belly & chest) */}
        <path
          d="M 16.5,15.4 C 21,15.2 29,15.6 34.5,16.4 C 37.4,16.8 38.6,20.2 36.4,22.8 C 33.4,24.4 25.8,24.4 19.6,23.6 C 15.8,23.2 14.2,19.4 16.5,15.4 Z"
          fill={`url(#${safeId}-coat)`}
        />
        <path
          d="M 16.2,19.2 C 20.2,20.8 28.4,20.6 35.8,19.6 C 36.8,21 36.2,22.6 34.2,23.4 C 28.8,24.6 22.2,24.5 18.2,23.4 C 15.8,22.6 15,20.6 16.2,19.2 Z"
          fill="#FFFFFF"
        />

        {/* Forward reaching front paw & planted hind push leg */}
        <path
          d="M 18.4,21.2 L 13,28.8 C 12.4,29.8 14.1,30.6 15.1,29.8 L 20.8,22.4 Z"
          fill="#FFFFFF"
        />
        <path
          d="M 30.2,21.6 L 31.8,29.8 C 32,30.8 34,30.8 34,29.6 L 33.2,21.4 Z"
          fill="#FFFFFF"
        />

        {/* Husky chest harness & collar */}
        <path
          d="M 18.2,14.8 L 20.8,14.6 L 24.8,23.6 L 22.4,23.8 Z"
          fill="#38BDF8"
        />
        <path
          d="M 18.8,19.2 L 36.2,20.6 L 35.8,22.2 L 18.6,20.8 Z"
          fill="#0284C7"
        />

        {/* Husky neck, proud pointed ears, dark cap mask & white snout */}
        <path
          d="M 12.2,12.8 L 12.6,8 C 12.7,7.2 13.8,7.2 14.4,8.1 L 16.2,11.1 L 18.2,7.8 C 18.8,7 19.8,7.3 19.7,8.4 L 19.2,13.6 C 20.8,15 21.4,17.8 20.4,20.4 L 14.8,20.4 C 13.4,17.8 11.4,16.8 8.2,15.8 C 7.2,15.5 7,14.4 7.8,13.8 L 11.6,12.8 Z"
          fill={`url(#${safeId}-coat)`}
        />
        {/* White husky chest ruff & lower muzzle cheek */}
        <path
          d="M 7.6,14.6 C 8.4,14.2 10.6,14 12.4,14.2 C 13.8,14.4 15.6,16 17.6,16.6 C 19.2,17 20.4,18.8 19.8,21.2 L 15.6,21.2 C 14.4,18.6 12,17 8.4,16 C 7.4,15.7 7.1,15 7.6,14.6 Z"
          fill="#FFFFFF"
        />
        {/* Snout tip & bright almond eye */}
        <path
          d="M 7.1,14.2 C 7.5,13.6 8.6,13.7 8.9,14.4 C 8.6,15 7.5,15 7.1,14.2 Z"
          fill="#0F172A"
        />
        <path
          d="M 12.1,13 C 12.6,12.3 13.7,12.4 14.1,13.1 C 13.5,13.4 12.6,13.4 12.1,13 Z"
          fill="#38BDF8"
        />
      </svg>
    </div>
  );
}
