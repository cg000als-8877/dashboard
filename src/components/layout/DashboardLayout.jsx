"use client";

import { useState, useEffect, useRef, useCallback } from 'react';
import Sidebar from './Sidebar';
import TopNavbar from './TopNavbar';
import { Menu, X } from 'lucide-react';
import { cn } from './Sidebar';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { format, parseISO } from 'date-fns';
import { Home, LayoutDashboard, Factory, BarChart3, Ship, History, Palette, Sun, Moon, GitCompare, Globe, ExternalLink, Check, Sparkles, Minus, Plus, ChevronDown, LogOut } from 'lucide-react';
import { useMonth } from '@/components/providers/MonthProvider';
import { useTheme } from '@/components/ThemeProvider';
import { useZoom } from '@/components/providers/ZoomProvider';
import { useKpiData, clearKpiClientCache } from '@/utils/useKpiData';
import { MobileHourlyTicker } from '@/components/dashboard/MobileHourlyTicker';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { WinterSnowCap } from '@/components/ui/WinterSnowCap';
import { useIdle } from '@/components/providers/IdleProvider';

const navItems = [
  { name: 'Home', key: 'navDashboard', href: '/', icon: Home },
  { name: 'Lines', key: 'navLines', href: '/lines', icon: Factory },
  { name: 'Compare', key: 'navCompare', href: '/compare', icon: GitCompare },
  { name: 'Analytics', key: 'navAnalytics', href: '/analytics', icon: BarChart3 },
  { name: 'Simulator', key: 'navSimulator', href: '/simulator', icon: Ship },
  { name: 'Archive', key: 'navArchive', href: '/archive', icon: History },
];

export default function DashboardLayout({ children }) {
  const pathname = usePathname();
  const { dailyTrends } = useKpiData('live');
  const { selectedMonth, setSelectedMonth } = useMonth();
  const { 
    visualTheme, 
    setVisualTheme, 
    mode, 
    setMode, 
    toggleTheme, 
    bgEffect, 
    setBgEffect, 
    BG_EFFECTS, 
    VISUAL_THEMES, 
    APPEARANCE_MODES 
  } = useTheme();
  const { zoom, zoomIn, zoomOut, resetZoom } = useZoom();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isBurgerOpen, setIsBurgerOpen] = useState(false);
  const [mobileThemeTab, setMobileThemeTab] = useState('palette'); // 'palette' | 'background'
  const [adminBar, setAdminBar] = useState({ authenticated: false, email: '' });
  const { isBarsHidden, hideBars, showVisual, toggleVisual } = useIdle();
  const isHidden = isBarsHidden && !isMobileMenuOpen && !isBurgerOpen;
  const isAdminRoute = pathname.startsWith('/admin');

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleSync = (e) => {
      if (e?.detail) setAdminBar(e.detail);
    };
    window.addEventListener('ba-admin-bar-sync', handleSync);
    let syncTimer = null;
    if (window.__baAdminBarState) {
      syncTimer = setTimeout(() => {
        if (window.__baAdminBarState) setAdminBar(window.__baAdminBarState);
      }, 0);
    }
    return () => {
      if (syncTimer) clearTimeout(syncTimer);
      window.removeEventListener('ba-admin-bar-sync', handleSync);
    };
  }, []);

  let datePart = null;
  if (dailyTrends && dailyTrends.length > 0) {
    try {
      const endDate = dailyTrends[dailyTrends.length - 1]?.date;
      if (endDate) {
        datePart = format(parseISO(endDate), 'MMM d, yyyy');
      }
    } catch (e) {
      datePart = null;
    }
  }

  const isDashboard = pathname === '/';

  // Standalone auth pages (do not render dashboard shell, sidebar, or mobile nav)
  if (pathname === '/login') {
    return <>{children}</>;
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden w-full bg-transparent relative z-10 isolate">
      {/* Desktop Top Navbar (Hidden on Mobile, Sticky on PC) */}
      <div className="hidden md:flex flex-col flex-shrink-0 z-40 relative w-full">
        <TopNavbar />
      </div>

      <div className="flex flex-col flex-1 overflow-hidden relative w-full z-10">
        {isMobileMenuOpen && (
          <div
            className="md:hidden fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px]"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}

        {/* Mobile Top Header (Docked flush to top & sides, tap brand area to hide bars) */}
        <header 
          className={cn(
            "md:hidden fixed top-0 inset-x-0 z-50 flex flex-col items-center border-0 transition-[transform,opacity] duration-300 ease-out",
            isHidden ? "-translate-y-full opacity-0 pointer-events-none" : "translate-y-0 opacity-100 pointer-events-auto"
          )}
        >
          <div className="w-full bg-[var(--color-bg-card)]/92 backdrop-blur-xl shadow-[0_6px_18px_-4px_var(--shadow-color,rgba(0,0,0,0.2))] relative pt-[env(safe-area-inset-top,0px)]">
            <WinterSnowCap size="bar" variant={7} seed="mobile-top-docked" className="!rounded-t-none" />
            <div className="w-full flex items-center justify-between gap-2.5 px-3.5 py-2">
            <button
              type="button"
              data-hide-bars-trigger
              onClick={(e) => {
                e.stopPropagation();
                setIsMobileMenuOpen(false);
                setIsBurgerOpen(false);
                hideBars();
              }}
              aria-label="Hide navigation bars"
              title="Tap to hide top and bottom bars"
              className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer text-left border-0 bg-transparent p-0 outline-none select-none active:opacity-75 transition-opacity"
            >
              <BrandLogo className="w-9 h-9" />
              <div className="flex flex-col min-w-0">
                <span className="text-[13px] font-semibold tracking-tight text-[var(--color-text-main)] leading-tight truncate">
                  Byzid Apparels Pvt Ltd
                </span>
                <span className="text-[11px] text-[var(--color-text-muted)] font-medium mt-0.5 tabular-nums leading-tight truncate">
                  {datePart ? (
                    <>
                      Updated <span className="text-[var(--color-text-secondary)]">{datePart}</span>
                    </>
                  ) : (
                    'Loading data'
                  )}
                </span>
              </div>
            </button>
            
            {/* Top Right Controls */}
            <div className="flex items-center gap-1.5 shrink-0 relative z-50">
              {/* Visual Theme Palette Toggle */}
              <button 
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(!isMobileMenuOpen);
                  setIsBurgerOpen(false);
                }} 
                className={cn(
                  "w-8 h-8 rounded-xl border-0 shadow-none outline-none transition-[background-color,color,transform] duration-150 active:scale-95 flex items-center justify-center cursor-pointer",
                  isMobileMenuOpen
                    ? "bg-[var(--color-primary)]/18 text-[var(--color-primary)]"
                    : "bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-surface-hover)]"
                )}
                aria-label="Open Theme Palette"
                title="Change Visual Theme"
              >
                <Palette size={16} strokeWidth={1.75} />
              </button>

              {/* Light / Dark Mode Toggle Button */}
              <button 
                type="button"
                onClick={(e) => {
                  toggleTheme(e);
                  setIsBurgerOpen(false);
                  setIsMobileMenuOpen(false);
                }}
                className="w-8 h-8 rounded-xl bg-[var(--color-surface)] hover:bg-[var(--color-surface-hover)] border-0 shadow-none outline-none text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] transition-[background-color,color,transform] duration-150 active:scale-95 flex items-center justify-center cursor-pointer relative overflow-hidden"
                aria-label="Toggle Light/Dark Mode"
                title="Toggle Light/Dark Mode"
              >
                <span className="relative w-4 h-4 flex items-center justify-center">
                  <Sun
                    size={16}
                    strokeWidth={1.75}
                    className={cn(
                      "absolute text-amber-400 transition-[transform,opacity] duration-300 ease-out",
                      mode === 'dark' ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-0 opacity-0"
                    )}
                  />
                  <Moon
                    size={16}
                    strokeWidth={1.75}
                    className={cn(
                      "absolute text-indigo-500 transition-[transform,opacity] duration-300 ease-out",
                      mode === 'light' ? "rotate-0 scale-100 opacity-100" : "rotate-90 scale-0 opacity-0"
                    )}
                  />
                </span>
              </button>
            </div>
            </div>

            {/* Theme & Appearance Selector Popover Modal */}
            {isMobileMenuOpen && (
              <div className="absolute top-[calc(100%+8px)] right-2.5 w-[196px] bg-[var(--color-bg-card)] border-0 rounded-2xl shadow-2xl flex flex-col p-2.5 animate-[fade-down_0.15s_ease-out_both] z-[100] origin-top-right">
                  
                  {/* Header with Title and Close Button (Stroke-free) */}
                  <div className="flex items-center justify-between pb-1.5 border-0 mb-1 px-0.5">
                    <span className="text-[9px] font-black uppercase tracking-wider text-[var(--color-text-main)]">
                      Appearance &amp; Style
                    </span>
                    <button 
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="p-0.5 rounded-md text-[var(--color-text-muted)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-surface)] transition-colors cursor-pointer border-0 outline-none"
                      aria-label="Close menu"
                    >
                      <X size={13} />
                    </button>
                  </div>

                  {/* Controls: Palette (Theme) & Background Only (Stroke-free) */}
                  <div className="grid grid-cols-2 gap-1 p-0.5 bg-[var(--color-surface)]/70 rounded-xl border-0 mb-1.5">
                    {/* Palette Tab */}
                    <button
                      type="button"
                      onClick={() => setMobileThemeTab('palette')}
                      title="Color Palette"
                      aria-label="Color Palette"
                      className={cn(
                        "py-1.5 px-2 rounded-lg flex items-center justify-center transition-all cursor-pointer text-center border-0 outline-none",
                        mobileThemeTab === 'palette'
                          ? "bg-[var(--color-bg-card)] text-[var(--color-primary)] shadow-xs"
                          : "text-[var(--color-text-muted)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-bg-card)]/40"
                      )}
                    >
                      <Palette size={16} strokeWidth={2.2} className={mobileThemeTab === 'palette' ? "text-[var(--color-primary)]" : ""} />
                    </button>

                    {/* Background Tab */}
                    <button
                      type="button"
                      onClick={() => setMobileThemeTab('background')}
                      title="Background Effects"
                      aria-label="Background Effects"
                      className={cn(
                        "py-1.5 px-2 rounded-lg flex items-center justify-center transition-all cursor-pointer text-center border-0 outline-none",
                        mobileThemeTab === 'background'
                          ? "bg-[var(--color-bg-card)] text-[var(--color-primary)] shadow-xs"
                          : "text-[var(--color-text-muted)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-bg-card)]/40"
                      )}
                    >
                      <Sparkles size={16} strokeWidth={2.2} className={mobileThemeTab === 'background' ? "text-[var(--color-primary)]" : ""} />
                    </button>
                  </div>

                  {/* Tab 1: Palette (Theme) List - Single Column List */}
                  {mobileThemeTab === 'palette' && (
                    <div className="flex flex-col gap-1 max-h-[280px] overflow-y-auto no-scrollbar pr-0.5">
                      {VISUAL_THEMES.map((t) => {
                        const isSelected = visualTheme === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => { setVisualTheme(t.id); }}
                            className={cn(
                              "w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border-0 text-[10px] sm:text-[11px] font-semibold transition-all cursor-pointer text-left leading-tight outline-none select-none",
                              isSelected
                                ? "bg-[var(--color-primary)]/15 text-[var(--color-primary)] shadow-xs font-bold"
                                : "bg-[var(--color-surface)]/60 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text-main)]"
                            )}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span 
                                className="w-2.5 h-2.5 rounded-[4px] shrink-0" 
                                style={{ backgroundColor: t.color }} 
                              />
                              <span className="truncate">{t.name}</span>
                            </div>
                            {isSelected && (
                              <Check size={12} className="text-[var(--color-primary)] shrink-0 ml-1.5" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Tab 2: Background Effects List - Single Column List */}
                  {mobileThemeTab === 'background' && (
                    <div className="flex flex-col gap-1 max-h-[280px] overflow-y-auto no-scrollbar pr-0.5">
                      {BG_EFFECTS.map((b) => {
                        const isSelected = bgEffect === b.id;
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => { setBgEffect(b.id); }}
                            className={cn(
                              "w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border-0 text-[10px] sm:text-[11px] font-semibold transition-all cursor-pointer text-left leading-tight outline-none select-none",
                              isSelected
                                ? "bg-[var(--color-primary)]/15 text-[var(--color-primary)] shadow-xs font-bold"
                                : "bg-[var(--color-surface)]/60 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text-main)]"
                            )}
                          >
                            <span className="truncate">{b.name}</span>
                            {isSelected && (
                              <Check size={12} className="text-[var(--color-primary)] shrink-0 ml-1.5" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                </div>
            )}

            {/* Full-Width Attached Visual Condition Bar (Home mobile only, same surface as top bar) */}
            {isDashboard && (
              <button
                type="button"
                onClick={toggleVisual}
                aria-expanded={showVisual}
                className={cn(
                  "w-full flex items-center justify-center gap-1 px-3.5 py-0.5 bg-transparent hover:bg-[var(--color-surface)]/30 transition-colors duration-150 active:opacity-80 cursor-pointer select-none border-0 outline-none",
                  showVisual
                    ? "text-[var(--color-primary)]"
                    : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]"
                )}
              >
                <span className="text-[9px] italic font-medium leading-tight">
                  {showVisual ? 'Hide visual condition' : 'See visual condition'}
                </span>
                <ChevronDown
                  size={10}
                  strokeWidth={2}
                  className={cn(
                    "shrink-0 transition-transform duration-300",
                    showVisual
                      ? "rotate-180 text-[var(--color-primary)]"
                      : "animate-fast-arrow-blink"
                  )}
                />
              </button>
            )}

            {/* Attached Full-Width Admin Strip on /admin* Pages (Same Top Bar Surface, Zero Red Blobs) */}
            {isAdminRoute && adminBar.authenticated && (
              <div className="w-full px-3.5 pb-2 pt-0.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-1.5 py-[2px] rounded text-[7px] font-black uppercase tracking-widest leading-none shrink-0 bg-[var(--color-primary)] text-[var(--color-on-primary)]">
                    ADMIN
                  </span>
                  <span className="text-[11px] font-medium text-[var(--color-text-secondary)] truncate min-w-0">
                    {adminBar.email}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Link
                    href="/"
                    onClick={() => clearKpiClientCache()}
                    aria-label="Live Home"
                    title="Live Home"
                    className="w-7 h-7 rounded-lg bg-[var(--color-surface)] hover:bg-[var(--color-surface-hover)] text-[var(--color-text-main)] inline-flex items-center justify-center transition-colors"
                  >
                    <Home size={14} strokeWidth={1.9} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => window.dispatchEvent(new CustomEvent('ba-admin-signout'))}
                    aria-label="Sign out"
                    title="Sign out"
                    className="w-7 h-7 rounded-lg bg-[var(--color-surface)] hover:bg-[var(--color-surface-hover)] text-[var(--color-danger-text)] inline-flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <LogOut size={14} strokeWidth={1.9} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </header>


        {/* Quick Navigation Hamburger Popover Modal (Slides up from bottom right) */}
        {isBurgerOpen && (
          <>
            <div className="fixed inset-0 z-[90] bg-black/40 backdrop-blur-[2px]" onClick={() => setIsBurgerOpen(false)}></div>
            <div className="fixed bottom-[calc(74px+env(safe-area-inset-bottom,0px))] right-3 sm:right-4 w-56 bg-[var(--color-bg-card)] rounded-2xl shadow-2xl flex flex-col p-2.5 animate-[fade-up_0.2s_ease-out_both] z-[100] origin-bottom-right">
              <p className="text-[9px] font-extrabold uppercase tracking-widest text-[var(--color-text-muted)] mb-2 px-2.5 pt-1.5">
                Quick Navigation
              </p>
              <div className="space-y-0.5">
                {[
                  { name: 'Data Entry', href: '/admin', icon: LayoutDashboard },
                  { name: 'Compare Days', href: '/compare', icon: GitCompare },
                  { name: 'Simulator', href: '/simulator', icon: Ship },
                  { name: 'Byzid Profile', href: 'https://baplprofile.vercel.app/', icon: Globe, isExternal: true, color: '#38BDF8' },
                ].map((item) => {
                  const Icon = item.icon;
                  const isActive = !item.isExternal && pathname === item.href;
                  
                  const content = (
                    <>
                      <Icon size={14} style={item.color ? { color: item.color } : undefined} className={cn("shrink-0", !item.color && (isActive ? "text-[var(--color-primary)]" : "text-[var(--color-text-secondary)]"))} />
                      <span className="text-left leading-tight whitespace-nowrap">{item.name}</span>
                      {item.isExternal && (
                        <ExternalLink size={11} className="opacity-40 ml-auto shrink-0" />
                      )}
                    </>
                  );
                  
                  const commonClass = cn(
                    "w-full flex items-center justify-start gap-2.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left",
                    isActive
                      ? "bg-[var(--color-primary)]/15 text-[var(--color-primary)] font-bold shadow-sm"
                      : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-main)]"
                  );

                  if (item.isExternal) {
                    return (
                      <a
                        key={item.name}
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setIsBurgerOpen(false)}
                        className={commonClass}
                      >
                        {content}
                      </a>
                    );
                  }
                  
                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => setIsBurgerOpen(false)}
                      className={commonClass}
                    >
                      {content}
                    </Link>
                  );
                })}
              </div>

              {/* Screen Zoom Controller: Mobile Only */}
              <div className="pt-2 mt-1.5 px-0.5">
                <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[var(--color-surface)]/70 text-xs">
                  {/* Zoom Out Button (-) */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      zoomOut();
                    }}
                    disabled={zoom <= 70}
                    title="Zoom Out (-5%)"
                    className="w-6 h-6 rounded-md flex items-center justify-center bg-[var(--color-bg-card)] hover:bg-[var(--color-primary)] hover:text-[var(--color-on-primary)] text-[var(--color-text-main)] font-black text-xs transition-all active:scale-90 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer shadow-xs select-none"
                  >
                    <Minus size={12} strokeWidth={2.5} />
                  </button>

                  {/* Center Text: ZOOM (Click to reset to 100%) */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      resetZoom();
                    }}
                    title={`Screen Zoom: ${zoom}% (tap to reset to 100%)`}
                    className="text-[11px] font-black uppercase tracking-widest text-[var(--color-text-secondary)] hover:text-[var(--color-primary)] transition-colors cursor-pointer select-none px-2 py-0.5"
                  >
                    ZOOM
                  </button>

                  {/* Zoom In Button (+) */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      zoomIn();
                    }}
                    disabled={zoom >= 130}
                    title="Zoom In (+5%)"
                    className="w-6 h-6 rounded-md flex items-center justify-center bg-[var(--color-bg-card)] hover:bg-[var(--color-primary)] hover:text-[var(--color-on-primary)] text-[var(--color-text-main)] font-black text-xs transition-all active:scale-90 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer shadow-xs select-none"
                  >
                    <Plus size={12} strokeWidth={2.5} />
                  </button>
                </div>
              </div>

              
            </div>
          </>
        )}

        {/* Scooped Floating Mobile Bottom Navigation Bar (Tap Screen to Toggle) */}
        <MobileBottomNav 
          isOthersOpen={isBurgerOpen}
          onToggleOthers={() => {
            setIsBurgerOpen(!isBurgerOpen);
            setIsMobileMenuOpen(false);
          }}
          onOthersClose={() => setIsBurgerOpen(false)}
          isIdle={isHidden}
        />

        {/* Main Content */}
        <main 
          className={cn(
            "flex-1 overflow-y-auto w-full px-3.5 sm:px-5 md:px-8 pb-[calc(76px+env(safe-area-inset-bottom,0px))] md:pb-8 md:pt-8 relative z-10 hide-scrollbar md:[scrollbar-width:auto]",
            isDashboard
              ? "pt-[calc(78px+env(safe-area-inset-top,0px))] dashboard-stroke-free"
              : isAdminRoute && adminBar.authenticated
                ? "pt-[calc(98px+env(safe-area-inset-top,0px))] non-dashboard-stroke-free"
                : "pt-[calc(62px+env(safe-area-inset-top,0px))] non-dashboard-stroke-free"
          )}
        >
          <div className="w-full max-w-[1800px] mx-auto">
            {children}
          </div>
        </main>

      </div>
    </div>
  );
}
