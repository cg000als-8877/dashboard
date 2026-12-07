"use client";

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  Sun, 
  Moon, 
  ChevronDown,
  Palette, 
  Sparkles,
  ShieldCheck
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { WinterSnowCap } from '@/components/ui/WinterSnowCap';
import { cn } from './Sidebar';
import { useKpiData } from '@/utils/useKpiData';
import { format, parseISO } from 'date-fns';
import { useTheme } from '@/components/ThemeProvider';

const navItems = [
  { name: 'HOME', href: '/' },
  { name: 'LINES', href: '/lines', isLines: true },
  { name: 'COMPARE', href: '/compare' },
  { name: 'ANALYTICS', href: '/analytics' },
  { name: 'SIMULATOR', href: '/simulator' },
  { name: 'ARCHIVE', href: '/archive' },
  { name: 'ENTRY', href: '/admin' },
  { name: 'PROFILE', fullText: 'BYZID PROFILE', href: 'https://baplprofile.vercel.app/', isExternal: true },
];

const DEFAULT_LINE_ITEMS = {
  'A': 'Sherpa Jacket, Boys Shirt',
  'B': 'Boxer, Boys Shirt',
  'C': 'Boxer',
  'D': "Fleece Hoodie"
};

const THEME_OPTIONS = [
  { id: 'royal', label: 'Royal', full: 'Royal' },
  { id: 'nordic-slate', label: 'Nordic', full: 'Nordic Slate' },
  { id: 'ember-tide', label: 'Ember', full: 'Ember Tide' },
  { id: 'winter', label: 'Winter', full: 'Winter' },
  { id: 'arcade-overdrive', label: 'Arcade', full: 'Arcade Overdrive' },
  { id: 'verdant', label: 'Verdant', full: 'Verdant' },
  { id: 'lime-ivory', label: 'Lime', full: 'Lime Ivory' },
  { id: 'jungle-nebula', label: 'Jungle', full: 'Jungle Nebula' },
  { id: 'bw', label: 'B&W', full: 'B&W (Monochrome)' },
  { id: 'terminal', label: 'Terminal', full: 'Terminal (Night Shift)' },
  { id: 'gen-z', label: 'Gen-Z', full: 'Gen-Z Pink' },
];

const BG_OPTIONS = [
  { id: 'grain', label: 'Grain', full: 'Film Grain' },
  { id: 'bokeh', label: 'Bokeh', full: 'Lens Bokeh' },
  { id: 'aurora', label: 'Aurora', full: 'Atmospheric Aurora' },
  { id: 'spotlight', label: 'Spotlight', full: 'Interactive Spotlight' },
  { id: 'grid', label: 'Grid', full: 'Data Grid' },
  { id: 'honeycomb', label: 'Honeycomb', full: 'Honeycomb Matrix' },
  { id: 'textile', label: 'Textile', full: 'Textile Weave' },
  { id: 'topography', label: 'Topo', full: 'Topography Contours' },
  { id: 'dots', label: 'Matrix', full: 'Matrix Pattern' },
  { id: 'silk', label: 'Silk', full: 'Silk Waves' },
  { id: 'rays', label: 'Rays', full: 'Light Rays' },
  { id: 'starlight', label: 'Starlight', full: 'Starlight Constellation' },
  { id: 'st-blur', label: 'ST Blur', full: 'ST Blur Mist' },
  { id: 'snowfall', label: 'Snowfall', full: 'Winter Snowfall' },
  { id: 'solid', label: 'Solid', full: 'Clean Solid' },
];

export default function TopNavbar() {
  const pathname = usePathname();
  const { dailyTrends, lines } = useKpiData('live');
  const { 
    visualTheme, 
    setVisualTheme, 
    mode, 
    setMode, 
    bgEffect, 
    setBgEffect 
  } = useTheme();

  const [isLinesOpen, setIsLinesOpen] = useState(false);
  const [isThemeOpen, setIsThemeOpen] = useState(false);
  const [appearanceTab, setAppearanceTab] = useState('themes'); // 'themes' | 'backgrounds'

  const linesRef = useRef(null);
  const themeRef = useRef(null);
  const hoverTimerRef = useRef(null);

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (linesRef.current && !linesRef.current.contains(e.target)) {
        setIsLinesOpen(false);
      }
      if (themeRef.current && !themeRef.current.contains(e.target)) {
        setIsThemeOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close dropdowns when path changes
  useEffect(() => {
    setIsLinesOpen(false);
  }, [pathname]);

  // Clean up hover timer on unmount
  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) {
        clearTimeout(hoverTimerRef.current);
      }
    };
  }, []);

  const handleMouseEnterLines = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setIsLinesOpen(true);
  };

  const handleMouseLeaveLines = () => {
    hoverTimerRef.current = setTimeout(() => {
      setIsLinesOpen(false);
    }, 250);
  };

  const currentThemeLabel = THEME_OPTIONS.find(t => t.id === visualTheme)?.label || 'B&W';
  const currentBgLabel = BG_OPTIONS.find(b => b.id === bgEffect)?.label || 'Starlight';

  let updateDate = 'Loading data';
  if (dailyTrends && dailyTrends.length > 0) {
    try {
      const endDate = dailyTrends[dailyTrends.length - 1]?.date;
      if (endDate) {
        updateDate = format(parseISO(endDate), 'MMM do, yyyy');
      }
    } catch {
      updateDate = 'Loading data';
    }
  }

  return (
    <header className="w-full bg-[var(--color-bg-card)]/95 dark:bg-[var(--color-bg-card)]/90 backdrop-blur-xl shadow-[0_2px_12px_rgba(0,0,0,0.06)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.35)] relative z-40 select-none transition-colors">
      <div className="w-full max-w-[1800px] mx-auto px-2.5 sm:px-4 lg:px-6 h-13 lg:h-13.5 flex items-center justify-between gap-1.5 sm:gap-2.5 lg:gap-4">
        
        {/* LEFT: Brand Logo & Title */}
        <Link href="/" className="flex items-center gap-2 group cursor-pointer shrink-0">
          <BrandLogo className="w-8.5 h-8.5 sm:w-9 sm:h-9 transition-transform duration-300 group-hover:scale-105" />
          <div className="hidden min-[920px]:flex flex-col">
            <span className="font-black text-[11px] sm:text-[12px] lg:text-[12.5px] tracking-[0.12em] lg:tracking-[0.14em] uppercase text-[var(--color-text-main)] leading-tight whitespace-nowrap transition-colors group-hover:text-[var(--color-primary)] font-display">
              BYZID APPARELS
            </span>
            <span className="text-[7.5px] sm:text-[8px] text-[var(--color-text-muted)] font-bold tracking-[0.2em] lg:tracking-[0.25em] uppercase">
              PVT LTD
            </span>
          </div>
        </Link>

        {/* CENTER: Navigation Links (Website corner radius, generous vertical height, optimized day/night mode surface) */}
        <div className="hidden md:flex flex-1 justify-center items-center px-0.5 sm:px-1 lg:px-2 min-w-0">
          <nav className="relative inline-flex items-center px-2 py-1.5 sm:px-2.5 sm:py-1.5 md:px-3 md:py-2 lg:px-3.5 lg:py-2 bg-[var(--color-bg-card)]/95 dark:bg-[var(--color-bg-card)]/90 backdrop-blur-xl rounded-xl md:rounded-2xl shadow-[0_2px_12px_rgba(0,0,0,0.06)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.45)] gap-0.5 sm:gap-1 md:gap-1 lg:gap-1.5 xl:gap-1.5 2xl:gap-4 shrink min-w-0 transition-all duration-300">
            <WinterSnowCap size="bar" placement="rim" seed="top-nav-center-pill" />
            {navItems.map((item) => {
              const isLinesItem = item.isLines;
              const isActive = isLinesItem 
                ? pathname === '/lines' || pathname.startsWith('/lines/')
                : pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));

              if (isLinesItem) {
                return (
                  <div 
                    key={item.name} 
                    className="relative flex items-center group cursor-pointer" 
                    ref={linesRef}
                    onMouseEnter={handleMouseEnterLines}
                    onMouseLeave={handleMouseLeaveLines}
                  >
                    <Link
                      href="/lines"
                      onClick={() => setIsLinesOpen(false)}
                      className={cn(
                        "flex items-center gap-0.5 px-1.5 sm:px-2 md:px-2 lg:px-2.5 xl:px-2 2xl:px-3 py-1.5 sm:py-1.5 md:py-2 text-[10px] min-[920px]:text-[10.5px] lg:text-[11px] xl:text-[11.5px] 2xl:text-[12px] uppercase tracking-normal min-[920px]:tracking-[0.03em] lg:tracking-[0.06em] 2xl:tracking-[0.10em] transition-all duration-300 select-none outline-none relative cursor-pointer whitespace-nowrap",
                        isActive 
                          ? "text-[var(--color-primary)] font-black drop-shadow-[0_0_8px_var(--color-primary)] dark:drop-shadow-[0_0_12px_var(--color-primary)] [text-shadow:0_0_8px_var(--color-primary-glow)] dark:[text-shadow:0_0_14px_var(--color-primary)]" 
                          : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] group-hover:text-[var(--color-text-main)] font-bold hover:drop-shadow-[0_0_6px_var(--color-primary-glow)] group-hover:drop-shadow-[0_0_6px_var(--color-primary-glow)]"
                      )}
                    >
                      <span>{item.name}</span>
                      <ChevronDown size={10} className={cn("transition-transform duration-300 opacity-60 ml-0.5 group-hover:rotate-180", isLinesOpen && "rotate-180")} />
                    </Link>

                    {/* Lines Dropdown Menu with slow hover animation and invisible bridge */}
                    <div 
                      className={cn(
                        "absolute top-full left-1/2 -translate-x-1/2 pt-2 -mt-0.5 w-64 z-50 transition-all duration-350 ease-[cubic-bezier(0.16,1,0.3,1)]",
                        "opacity-0 -translate-y-2 pointer-events-none invisible scale-98",
                        "group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto group-hover:visible group-hover:scale-100",
                        isLinesOpen && "opacity-100 translate-y-0 pointer-events-auto visible scale-100"
                      )}
                    >
                      <div className="bg-[var(--color-bg-card)] rounded-xl md:rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.55)] dark:shadow-[0_16px_50px_rgba(0,0,0,0.85)] p-2 border-0">
                        <Link
                          href="/lines"
                          onClick={() => setIsLinesOpen(false)}
                          className={cn(
                            "flex items-center justify-between px-3 py-2 rounded-xl text-[11px] font-bold uppercase tracking-wider transition-all mb-1.5",
                            pathname === '/lines'
                              ? "text-[var(--color-primary)] bg-[var(--color-primary)]/10 font-black drop-shadow-[0_0_6px_var(--color-primary-glow)]"
                              : "text-[var(--color-text-main)] hover:bg-[var(--color-surface-hover)]"
                          )}
                        >
                          <span className="font-extrabold">ALL LINES OVERVIEW</span>
                          <span className="text-[9px] text-[var(--color-text-muted)] font-semibold">ALL</span>
                        </Link>

                        {['A', 'B', 'C', 'D'].map((lineId) => {
                          const href = `/lines/${lineId}`;
                          const isLineActive = pathname === href;
                          const lineData = lines?.find(l => l.id?.toUpperCase() === lineId);
                          const itemDesc = (lineData?.items && lineData.items.length > 0 ? lineData.items.join(', ') : null) || lineData?.item || lineData?.lastActiveDay?.item || lineData?.today?.item || DEFAULT_LINE_ITEMS[lineId] || 'N/A';

                          return (
                            <Link
                              key={lineId}
                              href={href}
                              onClick={() => setIsLinesOpen(false)}
                              className={cn(
                                "flex items-center justify-between px-3 py-2 rounded-xl text-[11px] transition-all my-0.5",
                                isLineActive
                                    ? "text-[var(--color-primary)] bg-[var(--color-primary)]/10 font-black drop-shadow-[0_0_6px_var(--color-primary-glow)]"
                                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-surface-hover)] font-semibold"
                              )}
                            >
                              <span className="font-extrabold tracking-wider">LINE {lineId}</span>
                              <span className="text-[9.5px] text-[var(--color-text-muted)] font-normal truncate max-w-[125px] text-right ml-2" title={itemDesc}>
                                {itemDesc}
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              }

              const linkProps = item.isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {};
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  {...linkProps}
                  className={cn(
                    "flex items-center px-1.5 sm:px-2 md:px-2 lg:px-2.5 xl:px-2 2xl:px-3 py-1.5 sm:py-1.5 md:py-2 text-[10px] min-[920px]:text-[10.5px] lg:text-[11px] xl:text-[11.5px] 2xl:text-[12px] uppercase tracking-normal min-[920px]:tracking-[0.03em] lg:tracking-[0.06em] 2xl:tracking-[0.10em] transition-all duration-300 select-none whitespace-nowrap outline-none cursor-pointer",
                    isActive 
                      ? "text-[var(--color-primary)] font-black drop-shadow-[0_0_8px_var(--color-primary)] dark:drop-shadow-[0_0_12px_var(--color-primary)] [text-shadow:0_0_8px_var(--color-primary-glow)] dark:[text-shadow:0_0_14px_var(--color-primary)]" 
                      : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] font-bold hover:drop-shadow-[0_0_6px_var(--color-primary-glow)]"
                  )}
                >
                  {item.fullText ? (
                    <>
                      <span className="hidden min-[1380px]:inline">BYZID&nbsp;</span>
                      <span>PROFILE</span>
                    </>
                  ) : (
                    <span>{item.name}</span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* RIGHT: Theme Picker, Dark Mode Toggle & System Badge */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          
          {/* Theme & Background Dropdown Popover */}
          <div className="relative" ref={themeRef}>
            <button
              type="button"
              onClick={() => setIsThemeOpen(!isThemeOpen)}
              className={cn(
                "flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-[var(--color-surface)] hover:bg-[var(--color-surface-hover)] transition-all cursor-pointer border-0 outline-none text-[var(--color-text-main)] select-none",
                isThemeOpen && "bg-[var(--color-primary)]/15 text-[var(--color-primary)]"
              )}
              title="Change Visual Theme & Background Atmosphere"
            >
              <Palette size={13} className="text-[var(--color-primary)]" />
              <span className="hidden xl:inline text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--color-primary)]">
                {currentThemeLabel}
              </span>
              <span className="hidden 2xl:inline text-[9px] text-[var(--color-text-muted)] font-semibold">
                / {currentBgLabel}
              </span>
              <ChevronDown size={12} className={cn("text-[var(--color-text-muted)] transition-transform duration-200", isThemeOpen && "rotate-180")} />
            </button>

            {/* Appearance Popover Modal */}
            {isThemeOpen && (
              <div className="absolute top-full right-0 mt-2 w-72 bg-[var(--color-bg-card)] rounded-2xl shadow-2xl p-3 z-50 animate-[fade-down_0.15s_ease-out_both]">
                <WinterSnowCap placement="rim" variant={1} seed="appearance-desktop-popover" />
                {/* Segmented Switcher: Themes vs Backgrounds */}
                <div className="relative z-10 flex items-center gap-1 bg-[var(--color-surface)]/70 p-1 rounded-xl w-full mb-2.5">
                  <button
                    type="button"
                    onClick={() => setAppearanceTab('themes')}
                    className={cn(
                      "relative flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer border-0 outline-none select-none",
                      appearanceTab === 'themes'
                        ? "bg-[var(--color-bg-card)] text-[var(--color-primary)] shadow-sm font-extrabold"
                        : "text-[var(--color-text-muted)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-surface-hover)]"
                    )}
                  >
                    <WinterSnowCap size="tab" placement="rim" variant={0} seed="appearance-desk-themes" />
                    <Palette size={12} />
                    <span>Themes</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAppearanceTab('backgrounds')}
                    className={cn(
                      "relative flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer border-0 outline-none select-none",
                      appearanceTab === 'backgrounds'
                        ? "bg-[var(--color-bg-card)] text-[var(--color-primary)] shadow-sm font-extrabold"
                        : "text-[var(--color-text-muted)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-surface-hover)]"
                    )}
                  >
                    <WinterSnowCap size="tab" placement="rim" variant={4} seed="appearance-desk-bgs" />
                    <Sparkles size={12} />
                    <span>Backgrounds</span>
                  </button>
                </div>

                {/* Sub-label showing current active choice */}
                <div className="flex items-center justify-between px-1 mb-2 text-[9px]">
                  <span className="font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
                    {appearanceTab === 'themes' ? 'Palette' : 'Atmosphere'}
                  </span>
                  <span className="font-extrabold text-[var(--color-primary)] truncate">
                    {appearanceTab === 'themes' ? currentThemeLabel : currentBgLabel}
                  </span>
                </div>

                {/* Choice Grid */}
                {appearanceTab === 'themes' ? (
                  <div className="grid grid-cols-3 gap-1 max-h-56 overflow-y-auto pr-0.5">
                    {THEME_OPTIONS.map((t) => {
                      const isSelected = visualTheme === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setVisualTheme(t.id)}
                          title={t.full}
                          className={cn(
                            "relative overflow-hidden py-1.5 px-1 rounded-lg text-[9px] font-bold text-center truncate transition-all cursor-pointer border-0 outline-none select-none",
                            isSelected
                              ? "bg-[var(--color-primary)] text-[var(--color-on-primary,white)] font-extrabold shadow-sm"
                              : "bg-[var(--color-surface)]/70 text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-surface-hover)]"
                          )}
                        >
                          {t.id === 'winter' && (
                            <WinterSnowCap size="tab" placement="inset" variant={1} seed="appearance-desk-winter" />
                          )}
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-1 max-h-56 overflow-y-auto pr-0.5">
                    {BG_OPTIONS.map((b) => {
                      const isSelected = bgEffect === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setBgEffect(b.id)}
                          title={b.full}
                          className={cn(
                            "relative overflow-hidden py-1.5 px-1 rounded-lg text-[9px] font-bold text-center truncate transition-all cursor-pointer border-0 outline-none select-none",
                            isSelected
                              ? "bg-[var(--color-primary)] text-[var(--color-on-primary,white)] font-extrabold shadow-sm"
                              : "bg-[var(--color-surface)]/70 text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-surface-hover)]"
                          )}
                        >
                          {b.id === 'snowfall' && (
                            <WinterSnowCap size="tab" placement="inset" variant={0} seed="appearance-desk-snowfall" />
                          )}
                          {b.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Light / Dark Mode Toggle */}
          <div className="flex items-center p-0.5 bg-[var(--color-surface)]/80 rounded-xl gap-0.5 border-0">
            <button
              type="button"
              onClick={(e) => setMode('light', e)}
              title="Light Mode"
              className={cn(
                "p-1.5 rounded-lg transition-[background-color,color,transform] duration-150 active:scale-90 cursor-pointer border-0 outline-none flex items-center justify-center",
                mode === 'light' 
                  ? "bg-[var(--color-bg-card)] text-amber-500 shadow-xs" 
                  : "text-[var(--color-text-muted)] hover:text-amber-500 hover:bg-[var(--color-surface-hover)]"
              )}
            >
              <Sun size={14} />
            </button>
            <button
              type="button"
              onClick={(e) => setMode('dark', e)}
              title="Dark Mode"
              className={cn(
                "p-1.5 rounded-lg transition-[background-color,color,transform] duration-150 active:scale-90 cursor-pointer border-0 outline-none flex items-center justify-center",
                mode === 'dark' 
                  ? "bg-[var(--color-bg-card)] text-indigo-400 shadow-xs" 
                  : "text-[var(--color-text-muted)] hover:text-indigo-400 hover:bg-[var(--color-surface-hover)]"
              )}
            >
              <Moon size={14} />
            </button>
          </div>

          {/* System Live Status Badge */}
          <div 
            className="hidden lg:flex items-center gap-1.5 px-2 py-1 rounded-xl bg-[var(--color-surface)] text-[10px] font-semibold text-[var(--color-text-muted)] cursor-default select-none shrink-0"
            title={`Last updated: ${updateDate}`}
          >
            <ShieldCheck size={13} className="text-emerald-500 shrink-0" />
            <span className="font-bold text-[var(--color-text-main)] uppercase text-[9px] tracking-wider">Live</span>
            <span className="text-[8.5px] opacity-70">v8.0.9</span>
          </div>

        </div>

      </div>
    </header>
  );
}
