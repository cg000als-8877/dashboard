"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { usePathname } from 'next/navigation';

const IdleContext = createContext({
  isIdle: false,
  isBarsHidden: false,
  showVisual: false,
  setShowVisual: () => {},
  toggleVisual: () => {},
  toggleBars: () => {},
  showBars: () => {},
  hideBars: () => {},
  resetIdle: () => {}
});

export function IdleProvider({ children }) {
  const [isBarsHidden, setIsBarsHidden] = useState(false);
  const [showVisual, setShowVisual] = useState(false);
  const pathname = usePathname();

  // Reset bars and visual preview whenever user navigates to a new page
  useEffect(() => {
    const t = setTimeout(() => {
      setIsBarsHidden(false);
      setShowVisual(false);
    }, 0);
    return () => clearTimeout(t);
  }, [pathname]);

  const toggleVisual = useCallback(() => {
    setShowVisual((prev) => !prev);
  }, []);

  const toggleBars = useCallback(() => {
    setIsBarsHidden((prev) => {
      if (typeof window !== 'undefined' && window.innerWidth >= 768) return false;
      return !prev;
    });
  }, []);

  const showBars = useCallback(() => {
    setIsBarsHidden(false);
  }, []);

  const hideBars = useCallback(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 768) return;
    setIsBarsHidden(true);
  }, []);

  // Only while bars are hidden on mobile: clicking anywhere on the screen brings both back.
  useEffect(() => {
    if (!isBarsHidden) return;

    const handleRestoreClick = (e) => {
      if (e.target?.closest?.('[data-hide-bars-trigger]')) return;
      setIsBarsHidden(false);
    };

    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setIsBarsHidden(false);
      }
    };

    document.addEventListener('click', handleRestoreClick, { capture: true });
    window.addEventListener('resize', handleResize);

    return () => {
      document.removeEventListener('click', handleRestoreClick, { capture: true });
      window.removeEventListener('resize', handleResize);
    };
  }, [isBarsHidden]);

  return (
    <IdleContext.Provider value={{
      isIdle: isBarsHidden,
      isBarsHidden,
      showVisual,
      setShowVisual,
      toggleVisual,
      toggleBars,
      showBars,
      hideBars,
      resetIdle: showBars
    }}>
      {children}
    </IdleContext.Provider>
  );
}

export function useIdle() {
  return useContext(IdleContext);
}
