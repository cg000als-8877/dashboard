"use client";

import React, { useRef, useEffect } from 'react';
import { cn } from '@/components/layout/Sidebar';
import { WinterSnowCap } from '@/components/ui/WinterSnowCap';

const DEFAULT_MONTHS_LIST = [
  { id: 'current', short: 'NOV', full: 'NOVEMBER', isLive: true, key: 'live' },
  { id: 'october', short: 'OCT', full: 'OCTOBER', isLive: false, key: '2026-10' },
  { id: 'september', short: 'SEP', full: 'SEPTEMBER', isLive: false, key: '2026-09' },
  { id: 'august', short: 'AUG', full: 'AUGUST', isLive: false, key: '2026-08' },
  { id: 'july', short: 'JUL', full: 'JULY', isLive: false, key: '2026-07' },
];

export function MonthSelectorBar({
  selectedMonth = 'current',
  onSelectMonth,
  months = DEFAULT_MONTHS_LIST,
  currentMonthShort = null,
  dateInfo,
  workingDays = null,
  isPastMonth = false,
  isArchive = false,
  className = ""
}) {
  const scrollTrackRef = useRef(null);
  const monthsList = months && months.length > 0 ? months : DEFAULT_MONTHS_LIST;
  const activeLiveShort = currentMonthShort || monthsList[0]?.short || 'NOV';

  // Auto-scroll selected capsule into view when changed
  useEffect(() => {
    if (scrollTrackRef.current) {
      const activeEl = scrollTrackRef.current.querySelector('[data-active="true"]');
      if (activeEl) {
        const container = scrollTrackRef.current;
        const targetScrollLeft = activeEl.offsetLeft - container.offsetLeft - (container.clientWidth / 2) + (activeEl.clientWidth / 2);
        container.scrollTo({ left: Math.max(0, targetScrollLeft) });
      }
    }
  }, [selectedMonth]);

  const currentMonthIdx = monthsList.findIndex(m => m.id === selectedMonth);
  const selectedObj = monthsList[currentMonthIdx] || monthsList[0];

  // Single unified date string for mobile: "01 - 21 NOV, 2026 (18 DAYS)"
  const formattedMobileDateRange = (() => {
    if (!dateInfo) return '';
    if (dateInfo.isRange) {
      if (dateInfo.startMonthShort === dateInfo.endMonthShort) {
        return `${dateInfo.startDay} - ${dateInfo.endDay} ${dateInfo.endMonthShort}, ${dateInfo.year}`;
      }
      return `${dateInfo.startDay} ${dateInfo.startMonthShort} - ${dateInfo.endDay} ${dateInfo.endMonthShort}, ${dateInfo.year}`;
    }
    return `${dateInfo.startDay} ${dateInfo.endMonthShort}, ${dateInfo.year}`;
  })();

  if (isArchive) return null;

  return (
    <div className={cn("w-full relative z-20 flex flex-col items-center mb-3 sm:mb-4", className)}>
      <div className="w-full bg-transparent border-0 p-0 shadow-none transition-all duration-300">
        
        {/* Row 1: Responsive Month Pills + Date Range (Mobile: Clean centered 2-line wrap | PC: Side-by-side) */}
        <div className="flex flex-col md:flex-row items-center justify-center gap-2 md:gap-5 lg:gap-6 xl:gap-7 w-full px-0.5">
          
          {/* Month Buttons Track (All 5 months directly accessible on mobile without hidden scroll arrows) */}
          <div className="flex items-center justify-center flex-wrap gap-1.5 md:gap-2 xl:gap-2.5 shrink-0 max-w-full">
            <div 
              ref={scrollTrackRef}
              className="flex items-center justify-center flex-wrap gap-1.5 md:gap-2 xl:gap-2.5 py-0.5 max-w-full"
            >
              {monthsList.map((m, idx) => {
                const isSelected = selectedMonth === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-active={isSelected ? "true" : "false"}
                    onClick={() => onSelectMonth(m.id)}
                    className={cn(
                      "relative overflow-hidden px-2.5 py-1.5 md:px-3.5 md:py-1.5 rounded-xl text-[10px] sm:text-[11px] md:text-xs xl:text-[13px] font-extrabold uppercase tracking-wide md:tracking-wider transition-all duration-200 cursor-pointer flex items-center gap-1.5 shrink-0 select-none border-0 outline-none active:scale-95",
                      isSelected
                        ? "bg-[var(--color-primary)] text-[var(--color-on-primary,white)] shadow-md"
                        : "bg-[var(--color-bg-card)]/90 hover:bg-[var(--color-bg-card-hover)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]"
                    )}
                  >
                    <WinterSnowCap size="tab" seed={`month-${m.id}-${idx}`} />
                    <span>{m.short}</span>
                    {m.isLive && (
                      <span className={cn(
                        "px-1.5 py-0.5 rounded-md text-[8px] md:text-[9px] font-black tracking-wider leading-none",
                        isSelected
                          ? "bg-rose-500 text-white"
                          : "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                      )}>
                        LIVE
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Date Range */}
          {dateInfo && (
            <>
              {/* Mobile View: Borderless Tonal Pill */}
              <div className="md:hidden flex items-center justify-center shrink-0 select-none">
                <div className="inline-flex items-center px-3 py-1 rounded-xl bg-[var(--color-surface)] backdrop-blur-md">
                  <span className="text-[10px] font-bold text-[var(--color-primary)] uppercase tracking-tight whitespace-nowrap tabular-nums">
                    {formattedMobileDateRange}
                  </span>
                  {workingDays !== null && workingDays !== undefined && (
                    <span className="text-[9.5px] font-bold text-[var(--color-text-muted)] ml-1.5 whitespace-nowrap tracking-tight tabular-nums">
                      ({workingDays} {workingDays === 1 ? 'DAY' : 'DAYS'})
                    </span>
                  )}
                </div>
              </div>

              {/* PC View: Unboxed side-by-side */}
              <div className="hidden md:flex items-center justify-start gap-2 shrink-0 select-none leading-tight whitespace-nowrap">
                <div className="text-[13.5px] xl:text-[14.5px] font-extrabold text-[var(--color-primary)] uppercase tracking-tight whitespace-nowrap tabular-nums">
                  {dateInfo.isRange ? (
                    <span>
                      {dateInfo.startDay} {dateInfo.startMonthShort} - {dateInfo.endDay} {dateInfo.endMonthShort}, {dateInfo.year}
                    </span>
                  ) : (
                    <span>
                      {dateInfo.startDay} {dateInfo.endMonthShort}, {dateInfo.year}
                    </span>
                  )}
                </div>
                {workingDays !== null && workingDays !== undefined && (
                  <div className="text-[12px] xl:text-[13px] font-black text-[var(--color-text-muted)] tracking-wider whitespace-nowrap tabular-nums">
                    ({workingDays} {workingDays === 1 ? 'DAY' : 'DAYS'})
                  </div>
                )}
              </div>
            </>
          )}

        </div>

        {/* Row 2: Comparing subline without border strokes */}
        {isPastMonth && (
          <div className="w-full text-center mt-1.5 sm:mt-2 pt-1 select-none">
            <p className="text-[9.5px] sm:text-[10.5px] md:text-xs xl:text-[13px] text-[var(--color-text-muted)] font-medium leading-tight">
              Comparing {selectedObj.short} (same days) with current month ({activeLiveShort})
            </p>
          </div>
        )}

      </div>
    </div>
  );
}
