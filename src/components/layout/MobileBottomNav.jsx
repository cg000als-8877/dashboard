"use client";

import React, { useEffect, useLayoutEffect, useRef, useState, useCallback, useMemo } from 'react';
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

const ANIM_DURATION_MS = 480;
const BAR_HEIGHT = 48;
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

  const navRef = useRef(null);
  const svgRef = useRef(null);
  const pathRef = useRef(null);
  const orbRef = useRef(null);
  const rafRef = useRef(null);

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
      {/* Subtle bottom progressive blur behind bar */}
      <div
        aria-hidden="true"
        className={cn(
          'md:hidden fixed bottom-0 inset-x-0 h-20 pointer-events-none select-none z-40 backdrop-blur-md transition-all duration-500 ease-in-out',
          isIdle ? 'opacity-0 translate-y-8' : 'opacity-100 translate-y-0'
        )}
        style={{
          WebkitMaskImage: 'linear-gradient(to top, rgba(0,0,0,1) 30%, rgba(0,0,0,0) 100%)',
          maskImage: 'linear-gradient(to top, rgba(0,0,0,1) 30%, rgba(0,0,0,0) 100%)',
          background:
            'linear-gradient(to top, color-mix(in srgb, var(--color-bg-main) 55%, transparent) 0%, transparent 100%)',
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
                'absolute inset-0 rounded-full bg-[var(--color-primary)] shadow-[0_4px_14px_var(--color-primary-glow),0_3px_10px_var(--shadow-color,rgba(0,0,0,0.18))] pointer-events-none',
                isOrbSettledActive && 'animate-nav-orb-blob'
              )}
            />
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
