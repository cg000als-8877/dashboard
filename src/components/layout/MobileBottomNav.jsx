"use client";

import React, { useEffect, useId, useLayoutEffect, useRef, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  Factory,
  History,
  BarChart3,
  MoreHorizontal,
  X,
} from 'lucide-react';
import { cn } from './Sidebar';
import { WinterBarSnowman } from '@/components/ui/WinterSnowCap';

const ANIM_DURATION_MS = 480;
const BAR_HEIGHT = 48;
const SNOW_SVG_HEIGHT = 17;
const NOTCH_MAX_DEPTH = 26;
const NOTCH_HALF_WIDTH = 35;
const ORB_ARC_HEIGHT = 28;
const INITIAL_ORB_STYLE = { opacity: 0 };

const ACTIVE_ICON_ANIM = {
  home: 'animate-nav-breathe',
  lines: 'animate-nav-flip',
  analytics: 'animate-nav-pulse',
  archive: 'animate-nav-rewind',
  others: 'animate-nav-breathe',
};

// 6 distinct curved snow-cap silhouettes for the top arc of the 38px active orb
const ORB_SNOW_VARIANTS = [
  // 0: Classic full upper snow crown
  {
    back: 'M 2,8.5 C 7,2 13,0 19,0 C 25,0 31,2 36,8.5 C 32.5,5.8 29,4.2 25.5,5.6 C 21.5,7.2 18,3.8 14,5.8 C 10,7.8 6,5.5 2,8.5 Z',
    front: 'M 4.5,6.2 C 8.5,1.6 13.5,0 19,0 C 24.5,0 29.5,1.6 33.5,6.2 C 30.5,4 27.5,2.8 24,3.9 C 20.5,5 17.5,2.4 13.5,4.1 C 10,5.5 7,4.2 4.5,6.2 Z',
  },
  // 1: Left-heavy wind drift piling on top-left arc
  {
    back: 'M 0.5,12 C 3,4.5 9.5,0.4 18.5,0 C 23,0 26.5,1 29.5,3 C 25,3.2 21.5,5 18,6.5 C 13,8.8 7.5,7 3.5,11 C 2,11.8 1,12 0.5,12 Z',
    front: 'M 2,9.8 C 4.8,3.6 10.5,0.5 18,0 C 21.5,0 24.5,0.8 27,2.2 C 23.2,2.4 20.2,3.8 17,5 C 12.5,6.8 7.8,5.6 4.2,9 C 3,9.6 2.5,9.8 2,9.8 Z',
  },
  // 2: Right-heavy snowbank tucked on top-right arc
  {
    back: 'M 9,2.8 C 12,0.8 15.5,0 20,0 C 28.5,0.4 35,4.8 37.5,11.8 C 35,9.2 31,6.8 26.5,8.2 C 21.5,9.6 17,5.2 12.5,4 C 10.5,3.4 9.5,3 9,2.8 Z',
    front: 'M 11.5,2 C 14.2,0.6 17,0 20.2,0 C 27.5,0.5 33.2,3.8 35.8,9.4 C 33.4,7.2 29.8,5.2 25.8,6.2 C 21.4,7.4 17.5,3.8 13.5,2.8 C 12.2,2.4 11.8,2.1 11.5,2 Z',
  },
  // 3: Split double-puff (larger left crest + small separate right flake)
  {
    back: 'M 2.5,8.2 C 6,3 11,0.5 17,0.2 C 19,0.2 20.5,1 21.5,2.6 C 18.5,3.8 15,6 11.5,5.5 C 8,5 5,6.6 2.5,8.2 Z M 24.5,1 C 28.8,1.5 33,3.8 35.5,7.8 C 32.5,5.8 29.5,5 26.5,3.8 C 25,3.2 24.8,2 24.5,1 Z',
    front: 'M 4,6.4 C 7,2.4 11.5,0.6 16.5,0.3 C 18,0.3 19.2,1 20,2 C 17.5,2.8 14.5,4.4 11.5,4.1 C 8.5,3.8 6,5 4,6.4 Z M 25.8,1.2 C 29.2,1.8 32.4,3.5 34.4,6.4 C 32,4.8 29.5,4.2 27.2,3.2 C 26,2.8 25.9,1.8 25.8,1.2 Z',
  },
  // 4: Minimal light crescent frost glaze (thin whisper)
  {
    back: 'M 7,4.2 C 10.5,1.2 14.8,0 19,0 C 23.2,0 27.5,1.2 31,4.2 C 27.8,2.5 23.5,2.8 19,2.2 C 14.5,2.8 10.2,2.5 7,4.2 Z',
    front: 'M 9,3 C 12,0.8 15.5,0 19,0 C 22.5,0 26,0.8 29,3 C 26.2,1.8 22.8,2 19,1.5 C 15.2,2 11.8,1.8 9,3 Z',
  },
  // 5: Fluffy twin mounds dipped in middle
  {
    back: 'M 1.5,9.5 C 5.5,2.6 10.5,0.2 16,0.2 C 17.8,0.2 19,1.5 19.5,2.4 C 20.5,1 22,0.2 24,0.2 C 29,0.5 33.5,3.2 36.5,9.2 C 33,6.6 29.5,6.8 26.2,5.6 C 22.8,4.4 20.8,5.8 19,5.5 C 16.8,5.2 14,7.4 10.2,6.2 C 6.5,5 3.5,7.2 1.5,9.5 Z',
    front: 'M 3.5,7.2 C 6.8,2 11,0.3 15.8,0.3 C 17.2,0.3 18.2,1.2 19,2 C 20,0.9 21.5,0.3 23.5,0.3 C 28,0.6 31.8,2.8 34.5,7 C 31.5,5 28.5,5.1 25.6,4.2 C 22.6,3.3 20.8,4.2 19,4 C 17,3.8 14.4,5.4 11,4.6 C 7.6,3.8 5.2,5.5 3.5,7.2 Z',
  },
];

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function buildBarSvgPath(width, height, cx, depth) {
  const w = Math.max(width, 1);
  if (depth <= 0.1 || cx < 0) {
    return `M 0,0 L ${w},0 L ${w},${height} L 0,${height} Z`;
  }

  const d = Math.min(depth, height - 8);
  const left = cx - NOTCH_HALF_WIDTH;
  const right = cx + NOTCH_HALF_WIDTH;

  return [
    `M 0,0`,
    `L ${left.toFixed(2)},0`,
    `C ${(cx - 23).toFixed(2)},0 ${(cx - 21).toFixed(2)},${d.toFixed(2)} ${cx.toFixed(2)},${d.toFixed(2)}`,
    `C ${(cx + 21).toFixed(2)},${d.toFixed(2)} ${(cx + 23).toFixed(2)},0 ${right.toFixed(2)},0`,
    `L ${w},0`,
    `L ${w},${height}`,
    `L 0,${height}`,
    `Z`,
  ].join(' ');
}

// Continuous asymmetric snowbank across bar top rim (y=6 is the exact top edge of the 48px bar)
function buildBarSnowDriftPaths(width) {
  const w = Math.max(width, 1);
  const p = (frac) => (frac * w).toFixed(1);

  const back = [
    // Left wing (Home -> left shoulder)
    `M 0,6.2 C ${p(0.025)},1.8 ${p(0.06)},1.2 ${p(0.095)},2.2 C ${p(0.135)},3.3 ${p(0.165)},1.6 ${p(0.2)},3.2 C ${p(0.22)},4.1 ${p(0.232)},5.4 ${p(0.245)},6.2 C ${p(0.215)},9.2 ${p(0.175)},11.2 ${p(0.135)},10.4 C ${p(0.095)},9.6 ${p(0.055)},13.2 ${p(0.02)},11.8 C ${p(0.006)},11.2 0,10.5 0,9.6 Z`,
    // Left-center pocket (Lines shoulder)
    `M ${p(0.268)},6.2 C ${p(0.288)},3.4 ${p(0.32)},1.8 ${p(0.355)},2.4 C ${p(0.388)},3 ${p(0.415)},2.2 ${p(0.438)},6.2 C ${p(0.41)},9.6 ${p(0.375)},10.8 ${p(0.34)},9.4 C ${p(0.308)},8.1 ${p(0.286)},10.2 ${p(0.268)},6.2 Z`,
    // Center deck (Analytics zone)
    `M ${p(0.46)},6.2 C ${p(0.482)},3.2 ${p(0.515)},1.7 ${p(0.55)},2.2 C ${p(0.585)},2.7 ${p(0.618)},1.9 ${p(0.648)},3.8 C ${p(0.662)},4.7 ${p(0.67)},5.6 ${p(0.678)},6.2 C ${p(0.645)},9.8 ${p(0.605)},11 ${p(0.568)},9.8 C ${p(0.53)},8.5 ${p(0.492)},10.6 ${p(0.46)},6.2 Z`,
    // Right wing (Archive -> Snowman pedestal at 80% -> Others edge)
    `M ${p(0.695)},6.2 C ${p(0.718)},3.5 ${p(0.752)},1.4 ${p(0.798)},1.2 C ${p(0.842)},1 ${p(0.865)},3.6 ${p(0.892)},3.2 C ${p(0.922)},2.7 ${p(0.952)},1.6 ${p(0.98)},2.6 C ${p(0.992)},3 ${w},4.6 ${w},6.2 L ${w},11.4 C ${p(0.972)},13 ${p(0.935)},10.2 ${p(0.898)},11.6 C ${p(0.858)},13.2 ${p(0.822)},14.2 ${p(0.782)},12.4 C ${p(0.745)},10.8 ${p(0.715)},10.2 ${p(0.695)},6.2 Z`,
  ].join(' ');

  const front = [
    `M 0,6.1 C ${p(0.025)},2.6 ${p(0.06)},2.1 ${p(0.095)},2.9 C ${p(0.135)},3.8 ${p(0.165)},2.5 ${p(0.2)},3.8 C ${p(0.215)},4.4 ${p(0.226)},5.4 ${p(0.236)},6.1 C ${p(0.208)},8 ${p(0.172)},9.5 ${p(0.134)},8.9 C ${p(0.094)},8.3 ${p(0.056)},11.2 ${p(0.018)},10 C ${p(0.006)},9.6 0,9 0,8.2 Z`,
    `M ${p(0.276)},6.1 C ${p(0.294)},4 ${p(0.322)},2.7 ${p(0.354)},3.1 C ${p(0.384)},3.5 ${p(0.408)},3 ${p(0.428)},6.1 C ${p(0.404)},8.4 ${p(0.372)},9.2 ${p(0.34)},8.1 C ${p(0.312)},7.2 ${p(0.292)},8.8 ${p(0.276)},6.1 Z`,
    `M ${p(0.47)},6.1 C ${p(0.488)},3.8 ${p(0.518)},2.6 ${p(0.55)},3 C ${p(0.582)},3.4 ${p(0.614)},2.8 ${p(0.642)},4.4 C ${p(0.654)},5 ${p(0.662)},5.6 ${p(0.668)},6.1 C ${p(0.638)},8.4 ${p(0.602)},9.4 ${p(0.568)},8.4 C ${p(0.532)},7.4 ${p(0.498)},9.1 ${p(0.47)},6.1 Z`,
    `M ${p(0.704)},6.1 C ${p(0.726)},4.1 ${p(0.756)},2.3 ${p(0.798)},2.1 C ${p(0.838)},1.9 ${p(0.864)},4.2 ${p(0.892)},3.9 C ${p(0.922)},3.5 ${p(0.952)},2.5 ${p(0.98)},3.4 C ${p(0.992)},3.8 ${w},5.1 ${w},6.1 L ${w},9.4 C ${p(0.972)},10.8 ${p(0.935)},8.6 ${p(0.898)},9.8 C ${p(0.858)},11 ${p(0.822)},11.8 ${p(0.782)},10.3 C ${p(0.748)},9 ${p(0.72)},8.6 ${p(0.704)},6.1 Z`,
  ].join(' ');

  return { back, front };
}

// Mask cutout following the animated U-notch curve so snow bevels cleanly along the notch lip
function buildBarSnowMaskNotchPath(cx, depth) {
  if (depth <= 0.1 || cx < 0) {
    return '';
  }
  const ratio = Math.min(1, depth / NOTCH_MAX_DEPTH);
  const topHalf = 34 * ratio;
  const shoulderHalf = 25 * ratio;
  const botHalf = 21 * ratio;

  return [
    `M ${(cx - topHalf).toFixed(2)},0`,
    `L ${(cx + topHalf).toFixed(2)},0`,
    `C ${(cx + shoulderHalf).toFixed(2)},4 ${(cx + botHalf).toFixed(2)},${SNOW_SVG_HEIGHT} ${(cx + botHalf).toFixed(2)},${SNOW_SVG_HEIGHT}`,
    `L ${(cx - botHalf).toFixed(2)},${SNOW_SVG_HEIGHT}`,
    `C ${(cx - botHalf).toFixed(2)},${SNOW_SVG_HEIGHT} ${(cx - shoulderHalf).toFixed(2)},4 ${(cx - topHalf).toFixed(2)},0`,
    `Z`,
  ].join(' ');
}

export function MobileBottomNav({ isOthersOpen, onToggleOthers, onOthersClose, isIdle = false }) {
  const pathname = usePathname();

  const isHome = pathname === '/';
  const isLines = pathname === '/lines' || pathname.startsWith('/lines/');
  const isAnalytics = pathname === '/analytics' || pathname.startsWith('/analytics/');
  const isArchive = pathname === '/archive' || pathname.startsWith('/archive/');
  const isOthers = Boolean(isOthersOpen);

  const navItems = useMemo(
    () => [
      {
        id: 'home',
        label: 'Home',
        href: '/',
        icon: Home,
        isActive: !isOthers && isHome,
        onClick: () => onOthersClose?.(),
      },
      {
        id: 'lines',
        label: 'Lines',
        href: '/lines',
        icon: Factory,
        isActive: !isOthers && isLines,
        onClick: () => onOthersClose?.(),
      },
      {
        id: 'analytics',
        label: 'Analytics',
        href: '/analytics',
        icon: BarChart3,
        isActive: !isOthers && isAnalytics,
        onClick: () => onOthersClose?.(),
      },
      {
        id: 'archive',
        label: 'Archive',
        href: '/archive',
        icon: History,
        isActive: !isOthers && isArchive,
        onClick: () => onOthersClose?.(),
      },
      {
        id: 'others',
        label: 'Others',
        icon: isOthers ? X : MoreHorizontal,
        isButton: true,
        isActive: isOthers,
        onClick: onToggleOthers,
      },
    ],
    [isOthers, isHome, isLines, isAnalytics, isArchive, onOthersClose, onToggleOthers]
  );

  const activeIndex = navItems.findIndex((item) => item.isActive);

  const [orbSnowIdx, setOrbSnowIdx] = useState(0);
  const orbSnowIdxRef = useRef(0);

  useEffect(() => {
    orbSnowIdxRef.current = orbSnowIdx;
  }, [orbSnowIdx]);

  // Silently cycle orb snow variant randomly over time and across tab transitions
  useEffect(() => {
    const pickNextRandom = () => {
      const len = ORB_SNOW_VARIANTS.length;
      const current = orbSnowIdxRef.current;
      let next = Math.floor(Math.random() * (len - 1));
      if (next >= current) next += 1;
      setOrbSnowIdx(next);
    };

    const navTimer = setTimeout(pickNextRandom, 520);
    let intervalTimer = null;
    const scheduleLoop = () => {
      const delay = 6500 + Math.floor(Math.random() * 6500);
      intervalTimer = setTimeout(() => {
        pickNextRandom();
        scheduleLoop();
      }, delay);
    };
    scheduleLoop();

    return () => {
      clearTimeout(navTimer);
      if (intervalTimer) clearTimeout(intervalTimer);
    };
  }, [activeIndex, pathname]);

  const snowUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const navRef = useRef(null);
  const svgRef = useRef(null);
  const pathRef = useRef(null);
  const orbRef = useRef(null);
  const snowSvgRef = useRef(null);
  const snowMaskRectRef = useRef(null);
  const snowMaskNotchRef = useRef(null);
  const snowBackRef = useRef(null);
  const snowFrontRef = useRef(null);
  const lastSnowWidthRef = useRef(0);
  const rafRef = useRef(null);

  const initialSnowPaths = useMemo(() => buildBarSnowDriftPaths(390), []);

  const widthRef = useRef(390);
  const prevIndexRef = useRef(activeIndex);
  const [orbIconIndex, setOrbIconIndex] = useState(activeIndex);
  const [isSettled, setIsSettled] = useState(true);

  const getColCenterX = useCallback(
    (idx, width = widthRef.current) => ((idx + 0.5) * width) / navItems.length,
    [navItems.length]
  );

  const applyFrameToDom = useCallback((cx, depth, orbX, orbOffsetY, orbVisible) => {
    const w = Math.max(widthRef.current, 1);
    if (svgRef.current) {
      svgRef.current.setAttribute('viewBox', `0 0 ${w} ${BAR_HEIGHT}`);
    }
    if (pathRef.current) {
      pathRef.current.setAttribute('d', buildBarSvgPath(w, BAR_HEIGHT, cx, depth));
    }
    if (snowSvgRef.current && lastSnowWidthRef.current !== w) {
      lastSnowWidthRef.current = w;
      snowSvgRef.current.setAttribute('viewBox', `0 0 ${w} ${SNOW_SVG_HEIGHT}`);
      if (snowMaskRectRef.current) {
        snowMaskRectRef.current.setAttribute('width', String(w));
      }
      const nextSnow = buildBarSnowDriftPaths(w);
      if (snowBackRef.current) snowBackRef.current.setAttribute('d', nextSnow.back);
      if (snowFrontRef.current) snowFrontRef.current.setAttribute('d', nextSnow.front);
    }
    if (snowMaskNotchRef.current) {
      snowMaskNotchRef.current.setAttribute('d', buildBarSnowMaskNotchPath(cx, depth));
    }
    if (orbRef.current) {
      const orbPct = Math.max(0, Math.min(100, (orbX / w) * 100));
      orbRef.current.style.left = `${orbPct.toFixed(4)}%`;
      orbRef.current.style.transform = `translate3d(-50%, ${orbOffsetY.toFixed(2)}px, 0) scale(${orbVisible ? 1 : 0.4})`;
      orbRef.current.style.opacity = orbVisible ? '1' : '0';
    }
  }, []);

  // Measure nav CSS layout width (immune to CSS zoom on <html>) and snap cleanly while idle
  useLayoutEffect(() => {
    const el = navRef.current;
    if (!el) return;

    const updateWidth = () => {
      const layoutWidth = el.clientWidth || el.getBoundingClientRect().width;
      if (layoutWidth > 0) {
        widthRef.current = layoutWidth;
        if (!rafRef.current) {
          if (activeIndex !== -1) {
            const cx = getColCenterX(activeIndex, layoutWidth);
            applyFrameToDom(cx, NOTCH_MAX_DEPTH, cx, 0, true);
          } else {
            applyFrameToDom(-1, 0, layoutWidth / 2, 16, false);
          }
        }
      }
    };

    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    window.addEventListener('resize', updateWidth);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateWidth);
    };
  }, [activeIndex, getColCenterX, applyFrameToDom]);

  // 480ms requestAnimationFrame choreography when activeIndex changes
  useEffect(() => {
    const el = navRef.current;
    if (el) {
      const layoutWidth = el.clientWidth || el.getBoundingClientRect().width;
      if (layoutWidth > 0) {
        widthRef.current = layoutWidth;
      }
    }

    const fromIdx = prevIndexRef.current;
    const toIdx = activeIndex;

    if (fromIdx === toIdx) {
      if (toIdx !== -1) {
        const cx = getColCenterX(toIdx);
        applyFrameToDom(cx, NOTCH_MAX_DEPTH, cx, 0, true);
      } else {
        applyFrameToDom(-1, 0, widthRef.current / 2, 16, false);
      }
      return;
    }

    prevIndexRef.current = toIdx;

    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const startTime = performance.now();
    let swapped = false;

    const timerStart = setTimeout(() => {
      setIsSettled(false);
      if (fromIdx === -1 && toIdx !== -1) {
        setOrbIconIndex(toIdx);
        swapped = true;
      } else if (fromIdx !== -1) {
        setOrbIconIndex(fromIdx);
      }
    }, 0);

    const step = (now) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / ANIM_DURATION_MS, 1);

      const fromX =
        fromIdx !== -1 ? getColCenterX(fromIdx) : getColCenterX(toIdx !== -1 ? toIdx : 2);
      const toX =
        toIdx !== -1 ? getColCenterX(toIdx) : getColCenterX(fromIdx !== -1 ? fromIdx : 2);

      // Horizontal + parabolic vertical arc for the 38px floating orb
      const moveProgress = easeInOutCubic(t);
      const orbX = fromX + (toX - fromX) * moveProgress;
      const arcLift = Math.sin(t * Math.PI) * ORB_ARC_HEIGHT;
      const orbOffsetY = -arcLift;

      // Swap orb icon cleanly mid-air at 50%
      if (!swapped && t >= 0.5 && toIdx !== -1) {
        swapped = true;
        setOrbIconIndex(toIdx);
      }

      // Concave U-notch phase: 0..46% close old notch; 46%..100% open new notch
      let notchCx = -1;
      let notchDepth = 0;
      if (t < 0.46) {
        if (fromIdx !== -1) {
          const p = t / 0.46;
          notchCx = fromX;
          notchDepth = NOTCH_MAX_DEPTH * (1 - easeInOutCubic(p));
        }
      } else if (toIdx !== -1) {
        const p = (t - 0.46) / 0.54;
        notchCx = toX;
        notchDepth = NOTCH_MAX_DEPTH * easeOutCubic(p);
      }

      const orbVisible = toIdx !== -1 ? true : t < 0.65;
      applyFrameToDom(notchCx, notchDepth, orbX, orbOffsetY, orbVisible);

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        if (toIdx !== -1) {
          applyFrameToDom(toX, NOTCH_MAX_DEPTH, toX, 0, true);
        } else {
          applyFrameToDom(-1, 0, toX, 16, false);
        }
        setIsSettled(true);
      }
    };

    rafRef.current = requestAnimationFrame(step);

    return () => {
      clearTimeout(timerStart);
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [activeIndex, getColCenterX, applyFrameToDom]);

  const orbItem = orbIconIndex >= 0 ? navItems[orbIconIndex] : null;
  const OrbIcon = orbItem?.icon || null;
  const isOrbSettledActive = isSettled && activeIndex !== -1 && orbIconIndex === activeIndex;

  return (
    <>
      {/* Compact subtle blur tucked strictly behind the 48px bar (never blurs cards above it) */}
      <div
        aria-hidden="true"
        className={cn(
          'md:hidden fixed bottom-0 inset-x-0 h-12 pointer-events-none select-none z-40 transition-all duration-500 ease-in-out',
          isIdle ? 'opacity-0 translate-y-8' : 'opacity-100 translate-y-0'
        )}
        style={{
          background:
            'linear-gradient(to top, color-mix(in srgb, var(--color-bg-main) 35%, transparent) 0%, transparent 100%)',
        }}
      />

      {/* Slim 50px Bottom-Docked Mobile Navigation Bar with Animated U-Notch & 38px Orb */}
      <div
        className={cn(
          'md:hidden fixed bottom-0 inset-x-0 z-50 select-none font-sans transition-all duration-500 ease-in-out',
          isIdle
            ? 'translate-y-[calc(100%+44px)] opacity-0 pointer-events-none'
            : 'translate-y-0 opacity-100 pointer-events-auto'
        )}
        style={{
          filter: 'drop-shadow(0 -6px 18px var(--shadow-color, rgba(0, 0, 0, 0.18)))',
        }}
      >
        <div ref={navRef} className="relative w-full">
          {/* Floating 38px Circular Orb inside Tight U-Notch */}
          <div
            ref={orbRef}
            aria-hidden="true"
            className="pointer-events-none absolute -top-[14px] z-30 w-[38px] h-[38px] text-[var(--color-on-primary)] flex items-center justify-center will-change-transform"
            style={INITIAL_ORB_STYLE}
          >
            {/* Subtle liquid-blob morphing shell (separate from orbRef flight transform) */}
            <span
              className={cn(
                'absolute inset-0 rounded-full overflow-hidden bg-[var(--color-primary)] shadow-[0_4px_14px_var(--color-primary-glow),0_3px_10px_var(--shadow-color,rgba(0,0,0,0.18))] pointer-events-none',
                isOrbSettledActive && 'animate-nav-orb-blob'
              )}
            >
              {/* 6 cycling curved snow caps on the top arc — crossfades softly without notice */}
              <div className="winter-snow-only absolute inset-x-0 top-0 h-[13px] pointer-events-none">
                {ORB_SNOW_VARIANTS.map((variant, vIdx) => (
                  <svg
                    key={vIdx}
                    viewBox="0 0 38 13"
                    aria-hidden="true"
                    className={cn(
                      'winter-snow-drift absolute inset-x-0 top-0 w-full h-[13px] transition-opacity duration-1000 ease-in-out',
                      orbSnowIdx === vIdx ? 'opacity-100' : 'opacity-0'
                    )}
                  >
                    <defs>
                      <linearGradient id={`orb-s-${vIdx}-b`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.94" />
                        <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.6" />
                      </linearGradient>
                      <linearGradient id={`orb-s-${vIdx}-f`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.99" />
                        <stop offset="100%" stopColor="#F0F9FF" stopOpacity="0.88" />
                      </linearGradient>
                    </defs>
                    <path d={variant.back} fill={`url(#orb-s-${vIdx}-b)`} />
                    <path d={variant.front} fill={`url(#orb-s-${vIdx}-f)`} />
                  </svg>
                ))}
              </div>
            </span>
            {OrbIcon && (
              <span
                className={cn(
                  'relative z-10 inline-flex items-center justify-center',
                  isOrbSettledActive && orbItem?.id ? ACTIVE_ICON_ANIM[orbItem.id] : ''
                )}
              >
                <OrbIcon
                  size={18}
                  strokeWidth={2.2}
                  className={cn(
                    'shrink-0',
                    orbItem?.id === 'others' && isOthers && 'rotate-90 transition-transform duration-200'
                  )}
                />
              </span>
            )}
          </div>

          {/* Dynamic Concave U-Notch Bar SVG Surface (48px height) */}
          <svg
            ref={svgRef}
            viewBox={`0 0 390 ${BAR_HEIGHT}`}
            preserveAspectRatio="none"
            aria-hidden="true"
            className="block w-full h-[48px] pointer-events-none"
          >
            <path
              ref={pathRef}
              d={buildBarSvgPath(390, BAR_HEIGHT, -1, 0)}
              fill="var(--color-bg-card)"
            />
          </svg>

          {/* Winter Theme: Accumulated Rim Snow & Miniature Snowman Statue on Nav Bar */}
          <div
            aria-hidden="true"
            className="winter-snow-only pointer-events-none select-none absolute -top-[6px] inset-x-0 h-[17px] z-[22]"
          >
            <svg
              ref={snowSvgRef}
              viewBox={`0 0 390 ${SNOW_SVG_HEIGHT}`}
              preserveAspectRatio="none"
              aria-hidden="true"
              className="winter-snow-drift block w-full h-[17px] overflow-visible"
            >
              <defs>
                <linearGradient id={`${snowUid}-bar-b`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.94" />
                  <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.62" />
                </linearGradient>
                <linearGradient id={`${snowUid}-bar-f`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.99" />
                  <stop offset="100%" stopColor="#F0F9FF" stopOpacity="0.88" />
                </linearGradient>
                <mask id={`${snowUid}-bar-mask`}>
                  <rect
                    ref={snowMaskRectRef}
                    x="0"
                    y="0"
                    width="390"
                    height={SNOW_SVG_HEIGHT}
                    fill="white"
                  />
                  <path ref={snowMaskNotchRef} d="" fill="black" />
                </mask>
              </defs>
              <g mask={`url(#${snowUid}-bar-mask)`}>
                <path ref={snowBackRef} d={initialSnowPaths.back} fill={`url(#${snowUid}-bar-b)`} />
                <path ref={snowFrontRef} d={initialSnowPaths.front} fill={`url(#${snowUid}-bar-f)`} />
              </g>
            </svg>
          </div>
          <WinterBarSnowman className="absolute left-[80%] -translate-x-1/2 -top-[28px] z-[24]" />

          {/* Interactive Tab Slots */}
          <nav className="absolute top-0 inset-x-0 h-[48px] z-20 grid grid-cols-5 items-center">
            {navItems.map((item, idx) => {
              const Icon = item.icon;
              const isActive = item.isActive;
              const hideOutlineIcon = idx === activeIndex;

              const slotContent = (
                <div className="relative flex flex-col items-center justify-center w-full h-full">
                  {/* Bottom outline icon disappears INSTANTLY (transition: none) on active tab so landing orb never overlaps it */}
                  <span
                    style={{
                      opacity: hideOutlineIcon ? 0 : undefined,
                      transition: hideOutlineIcon ? 'none' : 'opacity 160ms ease',
                    }}
                    className={cn(
                      'flex items-center justify-center text-[var(--color-text-secondary)]',
                      !hideOutlineIcon && 'opacity-75 hover:opacity-100'
                    )}
                  >
                    <Icon size={19} strokeWidth={1.85} className="shrink-0" />
                  </span>

                  {/* Active label cleanly tucked under the U-notch once settled */}
                  <span
                    className={cn(
                      'absolute bottom-[8px] text-[9px] font-bold uppercase tracking-wider leading-none whitespace-nowrap text-[var(--color-primary)] pointer-events-none transition-opacity duration-200',
                      isActive && isSettled ? 'opacity-100' : 'opacity-0'
                    )}
                  >
                    {item.label}
                  </span>
                </div>
              );

              if (item.isButton) {
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    className="flex items-center justify-center h-full outline-none cursor-pointer border-0 bg-transparent"
                    aria-label={item.label}
                  >
                    {slotContent}
                  </button>
                );
              }

              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={item.onClick}
                  className="flex items-center justify-center h-full outline-none cursor-pointer"
                  aria-label={item.label}
                >
                  {slotContent}
                </Link>
              );
            })}
          </nav>

          {/* Safe-area bottom extension matching bar fill */}
          <div
            aria-hidden="true"
            className="w-full bg-[var(--color-bg-card)]"
            style={{ height: 'env(safe-area-inset-bottom, 0px)' }}
          />
        </div>
      </div>
    </>
  );
}

export default MobileBottomNav;
