"use client";

import React, { useEffect, useState, useRef } from 'react';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { cn } from '@/components/layout/Sidebar';
import { useTheme } from '@/components/ThemeProvider';

export function CostRecoveryPie({ 
  percentage = 0, 
  isProfitable = false, 
  totalIncome = 0, 
  totalCost = 0, 
  netProfit = 0, 
  compact = false, 
  hideFooter = false,
  className = "" 
}) {
  const { visualTheme } = useTheme();
  const isFrozen = visualTheme === 'winter';
  const [animated, setAnimated] = useState(false);
  const liquidRefs = useRef({});
  const targetTiltRef = useRef(0);
  const currentTiltRef = useRef(0);
  const velocityRef = useRef(0);
  const hasOrientationSensor = useRef(false);
  const startPhysicsRef = useRef(null);

  // Trigger fluid rising animation when component mounts
  useEffect(() => {
    let timer = null;
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => {
        setAnimated(true);
      }, 100);
    });
    return () => {
      cancelAnimationFrame(frame);
      if (timer) clearTimeout(timer);
    };
  }, []);

  // Real-time Gyroscope / DeviceOrientation & Fluid Physics Loop (Frozen in Winter theme)
  useEffect(() => {
    if (isFrozen) {
      targetTiltRef.current = 0;
      currentTiltRef.current = 0;
      velocityRef.current = 0;
      Object.values(liquidRefs.current).forEach((el) => {
        if (el) {
          el.style.transform = 'rotate(0deg) translateX(0px)';
        }
      });
      return undefined;
    }

    let animId = null;
    let isRunning = false;

    const startPhysics = () => {
      if (isRunning) return;
      isRunning = true;
      updatePhysics();
    };
    startPhysicsRef.current = startPhysics;

    // 2. GPU spring-damping fluid inertia physics loop (sleeps when at rest)
    const updatePhysics = () => {
      const spring = 0.085;
      const damping = 0.82;
      const force = (targetTiltRef.current - currentTiltRef.current) * spring;
      velocityRef.current = (velocityRef.current + force) * damping;
      currentTiltRef.current += velocityRef.current;

      const tilt = currentTiltRef.current;

      // Apply tilt & lateral slosh directly to each jar's liquid surface for maximum performance
      Object.values(liquidRefs.current).forEach((el) => {
        if (el) {
          el.style.transform = `rotate(${tilt.toFixed(2)}deg) translateX(${(tilt * 0.18).toFixed(1)}px)`;
        }
      });

      // If at rest, put physics loop to sleep to preserve CPU/GPU cycles and battery
      if (Math.abs(velocityRef.current) < 0.005 && Math.abs(targetTiltRef.current - currentTiltRef.current) < 0.05) {
        currentTiltRef.current = targetTiltRef.current;
        velocityRef.current = 0;
        isRunning = false;
        animId = null;
        return;
      }

      animId = requestAnimationFrame(updatePhysics);
    };

    // 1. DeviceOrientation event handler (detects device tilt & screen rotation)
    const handleOrientation = (e) => {
      const gamma = e.gamma;
      const beta = e.beta;
      if (gamma === null && beta === null) return;
      hasOrientationSensor.current = true;

      // Handle screen orientation (portrait vs landscape modes)
      const orientationAngle = 
        (typeof screen !== 'undefined' && screen.orientation && screen.orientation.angle) || 
        (typeof window !== 'undefined' && window.orientation) || 
        0;

      let lateralTilt = 0;
      if (orientationAngle === 90) {
        lateralTilt = beta || 0; // Landscape rotated right
      } else if (orientationAngle === -90 || orientationAngle === 270) {
        lateralTilt = -(beta || 0); // Landscape rotated left
      } else {
        lateralTilt = gamma || 0; // Standard portrait mode
      }

      // Clamp lateral tilt to [-45, 45] degrees for realistic jar bounds
      const clamped = Math.max(-45, Math.min(45, lateralTilt));
      const nextTarget = -(clamped / 45) * 26;
      if (Math.abs(nextTarget - targetTiltRef.current) > 0.5) {
        targetTiltRef.current = nextTarget;
        startPhysics();
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('deviceorientation', handleOrientation, { passive: true });
    }

    startPhysics();

    return () => {
      if (animId) cancelAnimationFrame(animId);
      if (typeof window !== 'undefined') {
        window.removeEventListener('deviceorientation', handleOrientation);
      }
    };
  }, [isFrozen]);

  // Request iOS permission if needed on tap
  const handleContainerClick = () => {
    if (isFrozen) return;
    if (
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function'
    ) {
      DeviceOrientationEvent.requestPermission()
        .then((state) => {
          if (state === 'granted') {
            hasOrientationSensor.current = true;
          }
        })
        .catch(() => {});
    }
  };

  // Interactive touch & pointer gesture fallback (allows sloshing by dragging finger or cursor)
  const handlePointerMove = (e) => {
    if (isFrozen) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const normalizedX = (x / rect.width) * 2 - 1; // [-1, 1]
    targetTiltRef.current = -normalizedX * 22;
    startPhysicsRef.current?.();
  };

  const handlePointerLeave = () => {
    if (isFrozen) return;
    if (!hasOrientationSensor.current) {
      targetTiltRef.current = 0;
      startPhysicsRef.current?.();
    }
  };

  const rawPct = Number(percentage) || 0;
  const isCovered = isProfitable || rawPct >= 100;

  // 1. Recovered percentage (capped at 100% for the recovery track)
  const recoveredPct = Math.min(Math.max(rawPct, 0), 100);

  // 2. Shortfall percentage (remaining to reach 100% break-even)
  const shortfallPct = isCovered ? 0 : Math.max(100 - rawPct, 0);
  const shortfallBdt = Math.max((totalCost || 0) - (totalIncome || 0), 0);

  // 3. Profit percentage (beyond 100% break-even)
  const profitPct = isCovered ? Math.max(rawPct - 100, 0) : 0;
  const profitBdt = (netProfit || 0) > 0 ? netProfit : 0;

  // Helper formatter for compact BDT display (e.g. BDT 1.47M, BDT 650k)
  const formatCompactBdt = (val) => {
    if (!val || val === 0) return 'BDT 0';
    const absVal = Math.abs(val);
    if (absVal >= 1000000) {
      return `BDT ${(absVal / 1000000).toFixed(2)}M`;
    }
    if (absVal >= 1000) {
      return `BDT ${(absVal / 1000).toFixed(0)}k`;
    }
    return `BDT ${Math.round(absVal).toLocaleString()}`;
  };

  const jars = [
    {
      id: 'shortfall',
      title: 'Current Loss',
      pct: Math.round(shortfallPct),
      liquidColor: 'var(--color-danger, #EF4444)',
      liquidGradient: 'linear-gradient(180deg, color-mix(in srgb, var(--color-danger, #EF4444) 90%, white 10%) 0%, var(--color-danger, #EF4444) 55%, color-mix(in srgb, var(--color-danger, #EF4444) 80%, black 20%) 100%)',
      glowColor: 'color-mix(in srgb, var(--color-danger, #EF4444) 45%, transparent)',
      waveColor: 'var(--color-danger, #EF4444)',
      waveColorDark: 'color-mix(in srgb, var(--color-danger, #EF4444) 80%, black 20%)',
      textColor: 'text-[var(--color-danger)]',
      valueStr: formatCompactBdt(shortfallBdt),
      sublabel: isCovered ? 'Target Met' : 'Shortfall',
    },
    {
      id: 'recovered',
      title: 'Recovered',
      pct: Math.round(recoveredPct),
      liquidColor: 'var(--color-recovered-liquid, var(--color-primary))',
      liquidGradient: 'linear-gradient(180deg, color-mix(in srgb, var(--color-recovered-liquid, var(--color-primary)) 88%, white 12%) 0%, var(--color-recovered-liquid, var(--color-primary)) 55%, color-mix(in srgb, var(--color-recovered-liquid, var(--color-primary)) 78%, black 22%) 100%)',
      glowColor: 'color-mix(in srgb, var(--color-recovered-liquid, var(--color-primary)) 45%, transparent)',
      waveColor: 'var(--color-recovered-liquid, var(--color-primary))',
      waveColorDark: 'color-mix(in srgb, var(--color-recovered-liquid, var(--color-primary)) 80%, black 20%)',
      textColor: 'text-[var(--color-recovered-liquid,var(--color-primary))]',
      valueStr: formatCompactBdt(totalIncome),
      sublabel: 'Income',
    },
    {
      id: 'profit',
      title: 'Profit',
      pct: Math.round(profitPct),
      liquidColor: 'var(--color-success, #10B981)',
      liquidGradient: 'linear-gradient(180deg, color-mix(in srgb, var(--color-success, #10B981) 88%, white 12%) 0%, var(--color-success, #10B981) 55%, color-mix(in srgb, var(--color-success, #10B981) 78%, black 22%) 100%)',
      glowColor: 'color-mix(in srgb, var(--color-success, #10B981) 45%, transparent)',
      waveColor: 'var(--color-success, #10B981)',
      waveColorDark: 'color-mix(in srgb, var(--color-success, #10B981) 80%, black 20%)',
      textColor: isCovered && profitPct > 0 ? 'text-[var(--color-success)]' : 'text-[var(--color-text-muted)]',
      valueColor: isCovered && profitPct > 0 ? 'text-[var(--color-success)]' : 'text-[var(--color-text-muted)]',
      valueStr: isCovered && profitBdt > 0 ? formatCompactBdt(profitBdt) : 'BDT 0',
      sublabel: isCovered && profitPct > 0 ? 'Net Margin' : 'Deficit',
    },
  ];

  return (
    <div 
      className={cn("flex flex-col justify-center w-full h-full relative select-none py-1 sm:py-1.5 touch-pan-y cursor-default", className)}
      onClick={handleContainerClick}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {/* Inline styles for butter-smooth 60fps GPU fluid wave and bubble animations */}
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes liquidWaveFront {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(-50%, 0, 0); }
        }
        @keyframes liquidWaveBack {
          0% { transform: translate3d(-50%, 0, 0); }
          100% { transform: translate3d(0, 0, 0); }
        }
        @keyframes jarBubbleA {
          0% { transform: translateY(0) scale(0.6); opacity: 0; }
          40% { opacity: 0.7; }
          80% { opacity: 0.4; }
          100% { transform: translateY(-40px) scale(1); opacity: 0; }
        }
        @keyframes jarBubbleB {
          0% { transform: translateY(0) scale(0.5); opacity: 0; }
          45% { opacity: 0.8; }
          85% { opacity: 0.3; }
          100% { transform: translateY(-55px) scale(1.1); opacity: 0; }
        }
      `}} />

      {/* 3 Animated Glass Liquid Jars Grid */}
      <div className="grid grid-cols-3 gap-2 min-[360px]:gap-3 sm:gap-4 md:gap-4 lg:gap-4 xl:gap-5 w-full items-end justify-center flex-1 my-auto">
        {jars.map((item) => (
          <div 
            key={item.id} 
            className="flex flex-col items-center justify-end text-center min-w-0 px-0.5 w-full group"
          >
            {/* The Glass Canister / Flask Container */}
            <div className="relative w-full max-w-[74px] min-[360px]:max-w-[82px] min-[390px]:max-w-[88px] sm:max-w-[98px] md:max-w-[144px] lg:max-w-[172px] xl:max-w-[196px] 2xl:max-w-[216px] flex flex-col items-center">
              
              {/* Bottle Neck / Mouth Lip (Round on mobile, beveled square on PC - borderless) */}
              <div className="w-6 min-[360px]:w-7 sm:w-8 md:w-12 lg:w-14 xl:w-16 h-2 sm:h-2.5 md:h-3 lg:h-3.5 xl:h-4 rounded-full md:rounded-lg bg-slate-300/60 dark:bg-white/12 mx-auto -mb-1 z-10 shadow-xs shrink-0" />

              {/* Glass Jar Canister (Round sphere on mobile, tall sculptural flask on PC - borderless refraction) */}
              <div className="relative w-full aspect-square md:aspect-[1/1.28] lg:aspect-[1/1.34] rounded-full md:rounded-2xl lg:rounded-[22px] bg-slate-200/55 dark:bg-black/35 backdrop-blur-xs overflow-hidden shadow-[inset_0_3px_10px_rgba(255,255,255,0.45),inset_0_-4px_10px_rgba(0,0,0,0.12),0_4px_12px_rgba(0,0,0,0.06)] dark:shadow-[inset_0_3px_10px_rgba(255,255,255,0.18),inset_0_-6px_14px_rgba(0,0,0,0.5),0_8px_24px_rgba(0,0,0,0.42)]">
                
                {/* Specular Glass Sheen (Arc on mobile, vertical refraction on PC) */}
                <div className="absolute top-2 left-2.5 w-[36%] h-[24%] md:w-[12%] md:h-[72%] rounded-full md:rounded-sm -rotate-45 md:rotate-0 bg-gradient-to-b from-white/70 via-white/20 to-transparent dark:from-white/35 dark:via-white/10 dark:to-transparent pointer-events-none z-20" />
                
                {/* Secondary Subtle Rim Glow */}
                <div className="absolute bottom-2 right-2.5 w-[25%] h-[18%] md:w-[10%] md:h-[58%] rounded-full md:rounded-sm -rotate-45 md:rotate-0 bg-gradient-to-t from-white/30 to-transparent dark:from-white/15 dark:to-transparent pointer-events-none z-20" />

                {/* Top Glass Bevel Reflection (PC View Only) */}
                <div className="hidden md:block absolute top-1.5 inset-x-3.5 h-[2px] rounded-full bg-gradient-to-r from-transparent via-white/40 dark:via-white/25 to-transparent pointer-events-none z-20" />

                {/* Living Physics Liquid (Tilt & slosh driven by gyroscope and inertia) */}
                <div 
                  ref={(el) => {
                    if (el) {
                      liquidRefs.current[item.id] = el;
                    }
                  }}
                  className="absolute pointer-events-none transition-[height] duration-1000 ease-out"
                  style={{
                    left: '-32px',
                    right: '-32px',
                    bottom: '-35px',
                    width: 'calc(100% + 64px)',
                    height: animated ? `calc(${Math.min(item.pct, 100)}% + 35px)` : '0%',
                    transformOrigin: '50% 0px',
                  }}
                >
                  {/* Surface Animated Waves & Liquid Body (or Solid Frozen Ice Block in Winter theme) */}
                  {item.pct > 0 && (
                    isFrozen ? (
                      <>
                        {/* Frozen Solid Top Ice Crust — Smooth soft frosted ice cap keeping jar color */}
                        <div className="absolute -top-[6px] inset-x-0 h-[11px] pointer-events-none z-10">
                          <svg
                            viewBox="0 0 120 14"
                            preserveAspectRatio="none"
                            aria-hidden="true"
                            className="w-full h-full block"
                          >
                            <defs>
                              <linearGradient id={`frozen-crust-${item.id}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
                                <stop offset="55%" stopColor={item.liquidColor} stopOpacity="0.88" />
                                <stop offset="100%" stopColor={item.liquidColor} stopOpacity="1" />
                              </linearGradient>
                            </defs>
                            <path
                              d="M 0,4.2 C 14,2.2 26,3.8 40,2.2 C 54,0.8 68,3.6 82,2 C 96,0.6 108,3 120,2.4 L 120,14 L 0,14 Z"
                              fill={`url(#frozen-crust-${item.id})`}
                            />
                            <path
                              d="M 0,4 C 14,2 26,3.6 40,2 C 54,0.6 68,3.4 82,1.8 C 96,0.4 108,2.8 120,2.2 C 108,4.6 96,3.2 82,4.4 C 68,5.8 54,3.2 40,4.6 C 26,6 14,4.4 0,5.6 Z"
                              fill="rgba(255,255,255,0.78)"
                            />
                          </svg>
                        </div>

                        {/* Frozen Colored Ice Body with subtle crystalline refraction & zero motion */}
                        <div
                          className="absolute top-[1px] inset-x-0 bottom-0 pointer-events-none overflow-hidden"
                          style={{
                            backgroundColor: item.liquidColor,
                            backgroundImage: `linear-gradient(132deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 32%, rgba(224,242,254,0.16) 48%, rgba(255,255,255,0) 64%, rgba(255,255,255,0.18) 100%), ${item.liquidGradient}`,
                            boxShadow: `0 0 22px ${item.glowColor}, inset 0 3px 8px rgba(255,255,255,0.38)`,
                          }}
                        >
                          {/* Subtle static frost glaze beneath top crust */}
                          <div
                            className="absolute inset-x-0 top-0 h-5 pointer-events-none"
                            style={{
                              background: 'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(224,242,254,0.08) 55%, transparent 100%)',
                            }}
                          />
                        </div>
                      </>
                    ) : (
                      <>
                        {/* Secondary Back Wave (Gentle, slow, subtle 3D depth) */}
                        <div 
                          className="absolute -top-[6px] left-0 w-[200%] h-[9px] pointer-events-none"
                          style={{
                            animation: 'liquidWaveBack 7.5s linear infinite',
                            willChange: 'transform'
                          }}
                        >
                          <svg viewBox="0 0 200 10" preserveAspectRatio="none" className="w-full h-full fill-current" style={{ color: item.waveColorDark || item.liquidColor, opacity: 0.35 }}>
                            <path d="M 0 5 C 12 8, 38 8, 50 5 C 62 2, 88 2, 100 5 C 112 8, 138 8, 150 5 C 162 2, 188 2, 200 5 V 10 H 0 Z" />
                          </svg>
                        </div>

                        {/* Primary Front Wave (Gentle standard surface swell with delicate highlight) */}
                        <div 
                          className="absolute -top-[6px] left-0 w-[200%] h-[9px] pointer-events-none z-10"
                          style={{
                            animation: 'liquidWaveFront 5.5s linear infinite',
                            willChange: 'transform'
                          }}
                        >
                          <svg viewBox="0 0 200 10" preserveAspectRatio="none" className="w-full h-full fill-current" style={{ color: item.liquidColor }}>
                            {/* Delicate specular highlight tracing the calm wave swell */}
                            <path 
                              d="M 0 5 C 12 2, 38 2, 50 5 C 62 8, 88 8, 100 5 C 112 2, 138 2, 150 5 C 162 8, 188 8, 200 5" 
                              fill="none" 
                              stroke="rgba(255, 255, 255, 0.45)" 
                              strokeWidth="1" 
                              strokeLinecap="round"
                            />
                            <path d="M 0 5 C 12 2, 38 2, 50 5 C 62 8, 88 8, 100 5 C 112 2, 138 2, 150 5 C 162 8, 188 8, 200 5 V 10 H 0 Z" />
                          </svg>
                        </div>

                        {/* Liquid Body (Starts right where wave trough meets, fills down into the jar bottom) */}
                        <div 
                          className="absolute top-[1px] inset-x-0 bottom-0 pointer-events-none"
                          style={{
                            backgroundColor: item.liquidColor,
                            backgroundImage: item.liquidGradient,
                            boxShadow: `0 0 22px ${item.glowColor}, inset 0 2px 4px rgba(255,255,255,0.3)`
                          }}
                        >
                          {/* Rising Micro Bubbles */}
                          <span 
                            className="absolute bottom-10 left-[28%] w-1.5 h-1.5 rounded-full bg-white/50 pointer-events-none" 
                            style={{ animation: 'jarBubbleA 3.2s ease-in infinite' }} 
                          />
                          <span 
                            className="absolute bottom-12 right-[32%] w-1 h-1 rounded-full bg-white/60 pointer-events-none" 
                            style={{ animation: 'jarBubbleB 2.6s ease-in infinite 0.9s' }} 
                          />
                        </div>
                      </>
                    )
                  )}
                </div>

                {/* Percentage Floating Prominently Over the Jar */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30">
                  <div className="flex items-center justify-center select-none bg-transparent p-0 border-0 shadow-none">
                    <span className={cn(
                      "text-[15px] min-[360px]:text-[16px] sm:text-[18px] md:text-[22px] lg:text-[26px] xl:text-[30px] font-black tracking-tight leading-none",
                      item.pct > 0 
                        ? "text-white [filter:drop-shadow(0_1px_2px_rgba(0,0,0,0.5))]" 
                        : "text-slate-600 dark:text-slate-300"
                    )}>
                      <AnimatedNumber value={item.pct} suffix="%" />
                    </span>
                  </div>
                </div>

                {/* Empty State Text Indicator (When 0% Liquid) */}
                {item.pct === 0 && (
                  <div className="absolute bottom-2.5 inset-x-0 flex items-center justify-center pointer-events-none z-20">
                    <span className="text-[7.5px] md:text-[9px] xl:text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400/80 select-none">
                      Dry
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Label, Value, and Sublabel Underneath (Clean card-free contrast on PC) */}
            <div className="flex flex-col items-center w-full mt-2.5 sm:mt-3 md:mt-3.5 lg:mt-4 [filter:var(--shadow-text)]">
              <span className="text-[9.5px] min-[360px]:text-[10px] sm:text-xs md:text-[12px] lg:text-[13px] xl:text-[14px] font-extrabold uppercase tracking-wider text-[var(--color-text-main)] whitespace-nowrap leading-tight text-center">
                {item.title}
              </span>
              <span className={cn(
                "text-[11.5px] min-[360px]:text-[12px] sm:text-[13px] md:text-[14px] lg:text-[16px] xl:text-[18px] font-black tabular-nums whitespace-nowrap leading-tight mt-1 md:mt-1.5 text-center", 
                item.valueColor || item.textColor
              )}>
                {item.valueStr}
              </span>
              <span className="text-[8.5px] min-[360px]:text-[9px] sm:text-[9.5px] md:text-[10px] lg:text-[11px] xl:text-[11.5px] uppercase tracking-wider font-bold text-[var(--color-text-muted)] whitespace-nowrap leading-tight mt-0.5 md:mt-1 text-center">
                {item.sublabel}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Card Footer: Hidden on mobile, or when hideFooter is set on PC */}
      {!hideFooter && (
        <div className="hidden md:flex flex-col items-center text-center w-full mt-3 pt-2 shrink-0">
          <h4 className="text-[11px] sm:text-xs font-bold uppercase tracking-widest text-[var(--color-text-secondary)] leading-none text-center">
            Cost Recovery & Margin
          </h4>
          <span className="text-[8px] min-[360px]:text-[8.5px] sm:text-[9.5px] font-semibold text-[var(--color-text-muted)] truncate w-full mt-1">
            {isCovered 
              ? "Factory fully recovered production costs and achieved net profit." 
              : `Recovered ${Math.round(recoveredPct)}% — ${Math.round(shortfallPct)}% more needed to reach break-even.`}
          </span>
        </div>
      )}
    </div>
  );
}
