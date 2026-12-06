"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

export const VISUAL_THEMES = [
  { id: 'royal', name: 'Royal', color: '#2563EB' },
  { id: 'nordic-slate', name: 'Nordic Slate', color: '#60A5FA' },
  { id: 'ember-tide', name: 'Ember Tide', color: '#F97316' },
  { id: 'winter', name: 'Winter', color: '#0EA5E9' },
  { id: 'arcade-overdrive', name: 'Arcade Overdrive (Gaming)', color: '#00F0FF' },
  { id: 'verdant', name: 'Verdant', color: '#80B918' },
  { id: 'lime-ivory', name: 'Lime Ivory', color: '#9BE52C' },
  { id: 'jungle-nebula', name: 'Jungle Nebula', color: '#57C27A' },
  { id: 'bw', name: 'B&W', color: '#FFFFFF' },
  { id: 'terminal', name: 'Terminal (Night Shift)', color: '#22C55E' },
  { id: 'gen-z', name: 'Gen-Z Pink', color: '#FF007F' },
];

export const APPEARANCE_MODES = [
  { id: 'light', name: 'Light (Day)' },
  { id: 'dark', name: 'Dark (Night)' },
];

export const BG_EFFECTS = [
  { id: 'grain', name: 'Grain', tag: 'Grain', desc: 'Velvet frosted texture' },
  { id: 'bokeh', name: 'Bokeh', tag: 'Bokeh', desc: 'Floating orbital light spheres' },
  { id: 'aurora', name: 'Aurora', tag: 'Aurora', desc: 'Organic ambient glowing orbs' },
  { id: 'spotlight', name: 'Spotlight', tag: 'Light', desc: 'Cursor radiant halo glow' },
  { id: 'grid', name: 'Grid', tag: 'Grid', desc: 'Precision blueprint grid' },
  { id: 'honeycomb', name: 'Honeycomb', tag: 'Hex', desc: 'Hexagonal matrix mesh' },
  { id: 'textile', name: 'Textile', tag: 'Weave', desc: 'Woven fabric warp & weft' },
  { id: 'topography', name: 'Topography', tag: 'Contour', desc: 'Elevation contour lines' },
  { id: 'dots', name: 'Dot Matrix', tag: 'Dots', desc: 'Telemetry dots & radar pulse' },
  { id: 'silk', name: 'Silk Waves', tag: 'Silk', desc: 'Flowing satin fabric drape' },
  { id: 'rays', name: 'Light Rays', tag: 'Rays', desc: 'Volumetric sunbeam caustics' },
  { id: 'starlight', name: 'Starlight', tag: 'Stars', desc: 'Subtle micro constellation' },
  { id: 'st-blur', name: 'ST Blur', tag: 'Blur', desc: 'Soft blurred constellation mist' },
  { id: 'snowfall', name: 'Snowfall', tag: 'Snow', desc: 'Gentle drifting winter snowflakes' },
  { id: 'solid', name: 'Solid', tag: 'Solid', desc: 'Clean minimal background' },
];

export function getScheduledDefaultTheme() {
  return 'winter';
}

export function getDefaultBgEffect(modeId = 'dark') {
  return modeId === 'light' ? 'solid' : 'starlight';
}

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [visualTheme, setVisualThemeState] = useState('winter');
  const [mode, setModeState] = useState('dark');
  const [bgEffect, setBgEffectState] = useState('snowfall');
  const [mounted, setMounted] = useState(false);
  const activeTransitionRef = useRef(null);

  const applyThemeToDom = (themeId, modeId, bgId) => {
    const root = document.documentElement;
    if (root.getAttribute('data-theme') !== themeId) {
      root.setAttribute('data-theme', themeId);
    }
    if (root.getAttribute('data-mode') !== modeId) {
      root.setAttribute('data-mode', modeId);
    }
    if (root.getAttribute('data-bg-effect') !== bgId) {
      root.setAttribute('data-bg-effect', bgId);
    }
    const nextSnowAttr = themeId === 'winter' ? 'on' : 'off';
    if (root.getAttribute('data-snow') !== nextSnowAttr) {
      root.setAttribute('data-snow', nextSnowAttr);
    }

    if (modeId === 'light') {
      if (!root.classList.contains('light-mode')) root.classList.add('light-mode');
      if (root.classList.contains('dark')) root.classList.remove('dark');
    } else {
      if (root.classList.contains('light-mode')) root.classList.remove('light-mode');
      if (!root.classList.contains('dark')) root.classList.add('dark');
    }
  };

  useEffect(() => {
    setMounted(true);

    // Apply Winter + Night Mode + Snowfall Background as default for any device
    const isDefaultApplied = localStorage.getItem('app-winter-dark-default-v1');
    localStorage.removeItem('app-bw-starlight-dark-v1');

    if (!isDefaultApplied) {
      localStorage.setItem('app-winter-dark-default-v1', 'true');
      localStorage.setItem('app-visual-theme', 'winter');
      localStorage.setItem('app-mode', 'dark');
      localStorage.setItem('theme', 'dark');
      localStorage.setItem('app-bg-effect', 'snowfall');
      localStorage.setItem('app-bg-effect-dark', 'starlight');
      setVisualThemeState('winter');
      setModeState('dark');
      setBgEffectState('snowfall');
      return;
    }

    let storedVisualTheme = localStorage.getItem('app-visual-theme');
    if (storedVisualTheme === 'ocean-dark') {
      storedVisualTheme = 'bw';
      localStorage.setItem('app-visual-theme', 'bw');
    } else if (storedVisualTheme === 'abstract') {
      storedVisualTheme = 'winter';
      localStorage.setItem('app-visual-theme', 'winter');
    }
    const storedMode = localStorage.getItem('app-mode');
    const resolvedMode = storedMode || 'dark';
    const storedBgEffect = localStorage.getItem('app-bg-effect');
    localStorage.removeItem('app-winter-snow');
    const storedModeBg = localStorage.getItem(
      resolvedMode === 'light' ? 'app-bg-effect-light' : 'app-bg-effect-dark'
    );

    const resolvedTheme =
      storedVisualTheme &&
      (VISUAL_THEMES.some((t) => t.id === storedVisualTheme) || storedVisualTheme === 'bw')
        ? storedVisualTheme
        : 'winter';

    setVisualThemeState(resolvedTheme);
    setModeState(resolvedMode);

    if (resolvedTheme === 'winter') {
      const winterBg =
        storedBgEffect && BG_EFFECTS.some((b) => b.id === storedBgEffect) && storedBgEffect !== 'solid' && storedBgEffect !== 'starlight'
          ? storedBgEffect
          : 'snowfall';
      setBgEffectState(winterBg);
      localStorage.setItem('app-bg-effect', winterBg);
    } else if (resolvedMode === 'light') {
      // By default in Day (light) mode in non-winter themes, keep background 'solid'
      const dayBg =
        storedModeBg && BG_EFFECTS.some((b) => b.id === storedModeBg) ? storedModeBg : 'solid';
      setBgEffectState(dayBg);
      localStorage.setItem('app-bg-effect', dayBg);
    } else if (storedModeBg && BG_EFFECTS.some((b) => b.id === storedModeBg)) {
      setBgEffectState(storedModeBg);
    } else if (storedBgEffect && BG_EFFECTS.some((b) => b.id === storedBgEffect)) {
      setBgEffectState(storedBgEffect);
    } else {
      setBgEffectState('starlight');
    }
  }, []);

  useEffect(() => {
    if (mounted) {
      applyThemeToDom(visualTheme, mode, bgEffect);
    }
  }, [visualTheme, mode, bgEffect, mounted]);

  const resolveModeBg = (modeId) => {
    const modeStorageKey = modeId === 'light' ? 'app-bg-effect-light' : 'app-bg-effect-dark';
    const savedForMode = localStorage.getItem(modeStorageKey);
    return savedForMode && BG_EFFECTS.some((b) => b.id === savedForMode)
      ? savedForMode
      : getDefaultBgEffect(modeId);
  };

  const setVisualTheme = (id) => {
    if (VISUAL_THEMES.some((t) => t.id === id)) {
      setVisualThemeState(id);
      localStorage.setItem('app-visual-theme', id);
      sessionStorage.setItem('app-night-theme-overridden', 'true');

      if (id === 'winter') {
        setBgEffectState('snowfall');
        localStorage.setItem('app-bg-effect', 'snowfall');
      } else if (visualTheme === 'winter' && bgEffect === 'snowfall') {
        const restoredBg = resolveModeBg(mode);
        setBgEffectState(restoredBg);
        localStorage.setItem('app-bg-effect', restoredBg);
      }
    }
  };

  const commitMode = (modeId, nextBg) => {
    setModeState(modeId);
    setBgEffectState(nextBg);
    localStorage.setItem('app-mode', modeId);
    localStorage.setItem('theme', modeId); // legacy sync
    localStorage.setItem('app-bg-effect', nextBg);
  };

  const resolveTransitionOrigin = (origin) => {
    if (typeof window === 'undefined') return { x: 0, y: 0 };
    if (origin?.currentTarget && typeof origin.currentTarget.getBoundingClientRect === 'function') {
      const rect = origin.currentTarget.getBoundingClientRect();
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    }
    if (typeof origin?.clientX === 'number' && typeof origin?.clientY === 'number' && (origin.clientX > 0 || origin.clientY > 0)) {
      return { x: origin.clientX, y: origin.clientY };
    }
    if (typeof origin?.x === 'number' && typeof origin?.y === 'number') {
      return { x: origin.x, y: origin.y };
    }
    return { x: window.innerWidth - 32, y: 28 };
  };

  const setMode = (modeId, origin) => {
    if (!modeId || modeId === mode) return;
    const nextBg =
      visualTheme === 'winter' ? 'snowfall' : resolveModeBg(modeId);

    const canAnimate =
      typeof document !== 'undefined' &&
      typeof document.startViewTransition === 'function' &&
      typeof window !== 'undefined' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!canAnimate) {
      commitMode(modeId, nextBg);
      applyThemeToDom(visualTheme, modeId, nextBg);
      return;
    }

    const { x, y } = resolveTransitionOrigin(origin);
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    if (activeTransitionRef.current) {
      try {
        activeTransitionRef.current.skipTransition?.();
      } catch {
        // Ignore already finished transition
      }
    }

    const root = document.documentElement;
    root.classList.add('theme-switching');

    const transition = document.startViewTransition(() => {
      flushSync(() => {
        commitMode(modeId, nextBg);
      });
      applyThemeToDom(visualTheme, modeId, nextBg);
    });

    activeTransitionRef.current = transition;

    const cleanupTimer = setTimeout(() => {
      if (activeTransitionRef.current === transition) {
        root.classList.remove('theme-switching');
      }
    }, 150);

    transition.ready
      .then(() => {
        clearTimeout(cleanupTimer);
        if (activeTransitionRef.current === transition) {
          root.classList.remove('theme-switching');
        }
        root.animate(
          {
            clipPath: [
              `circle(0px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`,
              `circle(${endRadius.toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`,
            ],
          },
          {
            duration: 380,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          }
        );
      })
      .catch(() => {
        clearTimeout(cleanupTimer);
        if (activeTransitionRef.current === transition) {
          root.classList.remove('theme-switching');
        }
      });

    transition.finished
      .catch(() => {})
      .finally(() => {
        clearTimeout(cleanupTimer);
        if (activeTransitionRef.current === transition) {
          root.classList.remove('theme-switching');
          activeTransitionRef.current = null;
        }
      });
  };

  const setBgEffect = (bgId) => {
    if (BG_EFFECTS.some((b) => b.id === bgId)) {
      setBgEffectState(bgId);
      localStorage.setItem('app-bg-effect', bgId);
      if (bgId !== 'snowfall') {
        const modeStorageKey = mode === 'light' ? 'app-bg-effect-light' : 'app-bg-effect-dark';
        localStorage.setItem(modeStorageKey, bgId);
      }
    }
  };

  const toggleTheme = (origin) => {
    setMode(mode === 'dark' ? 'light' : 'dark', origin);
  };

  return (
    <ThemeContext.Provider
      value={{
        visualTheme,
        setVisualTheme,
        mode,
        setMode,
        theme: mode,
        toggleTheme,
        bgEffect,
        setBgEffect,
        BG_EFFECTS,
        VISUAL_THEMES,
        APPEARANCE_MODES,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
