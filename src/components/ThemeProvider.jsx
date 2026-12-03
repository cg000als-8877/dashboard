"use client";

import React, { createContext, useContext, useEffect, useState } from 'react';

export const VISUAL_THEMES = [
  { id: 'royal', name: 'Royal', color: '#2563EB' },
  { id: 'nordic-slate', name: 'Nordic Slate', color: '#60A5FA' },
  { id: 'ember-tide', name: 'Ember Tide', color: '#F97316' },
  { id: 'abstract', name: 'Abstract', color: '#ECEEF2' },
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
  { id: 'solid', name: 'Solid', tag: 'Solid', desc: 'Clean minimal background' },
];

export function getScheduledDefaultTheme() {
  return 'bw';
}

export function getDefaultBgEffect(modeId = 'dark') {
  return modeId === 'light' ? 'solid' : 'starlight';
}

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [visualTheme, setVisualThemeState] = useState('bw');
  const [mode, setModeState] = useState('dark');
  const [bgEffect, setBgEffectState] = useState('starlight');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);

    // Apply B&W + Dark Mode + Starlight Background as default for any device
    const isDefaultApplied = localStorage.getItem('app-bw-starlight-dark-v1');

    if (!isDefaultApplied) {
      localStorage.setItem('app-bw-starlight-dark-v1', 'true');
      localStorage.setItem('app-visual-theme', 'bw');
      localStorage.setItem('app-mode', 'dark');
      localStorage.setItem('theme', 'dark');
      localStorage.setItem('app-bg-effect', 'starlight');
      localStorage.setItem('app-bg-effect-dark', 'starlight');
      setVisualThemeState('bw');
      setModeState('dark');
      setBgEffectState('starlight');
      return;
    }

    let storedVisualTheme = localStorage.getItem('app-visual-theme');
    if (storedVisualTheme === 'ocean-dark') {
      storedVisualTheme = 'bw';
      localStorage.setItem('app-visual-theme', 'bw');
    }
    const storedMode = localStorage.getItem('app-mode');
    const resolvedMode = storedMode || 'dark';
    const storedBgEffect = localStorage.getItem('app-bg-effect');
    const storedModeBg = localStorage.getItem(
      resolvedMode === 'light' ? 'app-bg-effect-light' : 'app-bg-effect-dark'
    );

    if (
      storedVisualTheme &&
      (VISUAL_THEMES.some((t) => t.id === storedVisualTheme) || storedVisualTheme === 'bw')
    ) {
      setVisualThemeState(storedVisualTheme);
    } else {
      setVisualThemeState('bw');
    }

    setModeState(resolvedMode);

    // By default in Day (light) mode in any theme, keep background 'solid'
    if (resolvedMode === 'light') {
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
      document.documentElement.setAttribute('data-theme', visualTheme);
      document.documentElement.setAttribute('data-mode', mode);
      document.documentElement.setAttribute('data-bg-effect', bgEffect);

      if (mode === 'light') {
        document.documentElement.classList.add('light-mode');
        document.documentElement.classList.remove('dark');
      } else {
        document.documentElement.classList.remove('light-mode');
        document.documentElement.classList.add('dark');
      }
    }
  }, [visualTheme, mode, bgEffect, mounted]);

  const setVisualTheme = (id) => {
    if (VISUAL_THEMES.some((t) => t.id === id)) {
      setVisualThemeState(id);
      localStorage.setItem('app-visual-theme', id);
      sessionStorage.setItem('app-night-theme-overridden', 'true');
    }
  };

  const setMode = (modeId) => {
    setModeState(modeId);
    localStorage.setItem('app-mode', modeId);
    localStorage.setItem('theme', modeId); // legacy sync

    // Default Day (light) mode to 'solid' across any theme unless overridden in Day mode
    const modeStorageKey = modeId === 'light' ? 'app-bg-effect-light' : 'app-bg-effect-dark';
    const savedForMode = localStorage.getItem(modeStorageKey);
    const nextBg =
      savedForMode && BG_EFFECTS.some((b) => b.id === savedForMode)
        ? savedForMode
        : getDefaultBgEffect(modeId);
    setBgEffectState(nextBg);
    localStorage.setItem('app-bg-effect', nextBg);
  };

  const setBgEffect = (bgId) => {
    if (BG_EFFECTS.some((b) => b.id === bgId)) {
      setBgEffectState(bgId);
      localStorage.setItem('app-bg-effect', bgId);
      const modeStorageKey = mode === 'light' ? 'app-bg-effect-light' : 'app-bg-effect-dark';
      localStorage.setItem(modeStorageKey, bgId);
    }
  };

  const toggleTheme = () => {
    setMode(mode === 'dark' ? 'light' : 'dark');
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
