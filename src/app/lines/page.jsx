"use client";

import React, { useState, useMemo, useRef } from 'react';
import { useKpiData } from '@/utils/useKpiData';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { LinesSkeleton } from '@/components/ui/Skeletons';
import { DensitySwitcher } from '@/components/ui/DensitySwitcher';
import { LineDetailsContent } from '@/components/dashboard/LineDetailsContent';
import { WinterSnowCap } from '@/components/ui/WinterSnowCap';
import { cn } from '@/components/layout/Sidebar';
import { format, parseISO } from 'date-fns';

function buildLivePeriodMeta(startDateStr, endDateStr, workingDays) {
  let monthHeading = 'Current month';
  let rangeText = '';

  try {
    if (startDateStr && endDateStr) {
      const startD = parseISO(startDateStr);
      const endD = parseISO(endDateStr);
      monthHeading = format(endD, 'MMMM yyyy');
      rangeText =
        startDateStr === endDateStr
          ? format(startD, 'dd MMM, yyyy')
          : `${format(startD, 'dd MMM')} - ${format(endD, 'dd MMM, yyyy')}`;
    }
  } catch {}

  const daysText =
    workingDays !== null && workingDays !== undefined
      ? `${workingDays} ${workingDays === 1 ? 'day' : 'days'}`
      : '';

  return { monthHeading, rangeText, daysText };
}

export default function ProductionLinesPage() {
  const [selectedLine, setSelectedLine] = useState('A');
  const [density, setDensity] = useState('normal');
  const touchStartXRef = useRef(null);
  const touchStartYRef = useRef(null);

  const {
    stats: liveStats,
    dailyTrends: liveDailyTrends,
    lines: liveLines,
    loading: liveLoading,
    error: liveError,
  } = useKpiData('live');

  const currentLines = liveLines || [];

  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const touchEndY = e.changedTouches[0].clientY;

    const deltaX = touchEndX - touchStartXRef.current;
    const deltaY = touchEndY - touchStartYRef.current;

    if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 30) {
      const activeIds = currentLines
        .filter((l) => (l.totalProduction || 0) > 0 || (l.totalCost || 0) > 0)
        .map((l) => l.id);
      const linesOrder = activeIds.length > 0 ? activeIds : ['A', 'B', 'C'];
      const currentIndex = linesOrder.indexOf(selectedLine);

      if (deltaX < 0 && currentIndex < linesOrder.length - 1) {
        setSelectedLine(linesOrder[currentIndex + 1]);
      } else if (deltaX > 0 && currentIndex > 0) {
        setSelectedLine(linesOrder[currentIndex - 1]);
      }
    }

    touchStartXRef.current = null;
    touchStartYRef.current = null;
  };

  const startDate = liveDailyTrends?.length > 0 ? liveDailyTrends[0].date : null;
  const endDate =
    liveDailyTrends?.length > 0 ? liveDailyTrends[liveDailyTrends.length - 1].date : null;

  const periodMeta = useMemo(
    () => buildLivePeriodMeta(startDate, endDate, liveStats?.workingDays),
    [startDate, endDate, liveStats?.workingDays]
  );

  if (liveLoading && !liveStats) {
    return <LinesSkeleton />;
  }

  if (liveError) {
    return (
      <div className="mt-12 rounded-2xl bg-[var(--color-danger)]/12 p-5 text-center text-sm font-medium text-[var(--color-danger-text)]">
        Could not load production lines: {liveError}
      </div>
    );
  }

  const activeFloorLines = currentLines.filter(
    (l) => (l.totalProduction || 0) > 0 || (l.totalCost || 0) > 0
  );
  const profitableCount = activeFloorLines.filter((l) => (l.netProfit || 0) >= 0).length;
  const criticalCount = activeFloorLines.filter((l) => (l.netProfit || 0) < 0).length;
  const inactiveCount = currentLines.filter(
    (l) => (l.totalProduction || 0) === 0 && (l.totalCost || 0) === 0
  ).length;

  const statusParts = [];
  if (profitableCount > 0) {
    statusParts.push(`${profitableCount} profitable`);
  }
  if (criticalCount > 0) {
    statusParts.push(`${criticalCount} at loss`);
  }
  if (inactiveCount > 0) {
    statusParts.push(`${inactiveCount} inactive`);
  }

  const availableLineIds =
    activeFloorLines.length > 0 ? activeFloorLines.map((l) => l.id) : ['A', 'B', 'C'];

  const isFactoryProfit = (liveStats?.netProfit || 0) >= 0;

  return (
    <div className="space-y-4 sm:space-y-5 -mx-1.5 sm:mx-0">
      {/* Page Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-2 px-1 sm:px-0">
        <div className="text-center md:text-left">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--color-text-main)]">
            Production lines
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)] mt-0.5">
            {periodMeta.monthHeading}
            {periodMeta.rangeText ? `, ${periodMeta.rangeText}` : ''}
            {periodMeta.daysText ? ` (${periodMeta.daysText})` : ''}
          </p>
        </div>
        <div className="hidden md:flex items-center shrink-0">
          <DensitySwitcher value={density} onChange={setDensity} />
        </div>
      </header>

      {/* Factory Overview Strip */}
      {liveStats && (
        <section className="relative overflow-hidden rounded-2xl bg-[var(--color-bg-card)] p-4 sm:p-5 shadow-sm">
          <WinterSnowCap />
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
            <h2 className="text-sm font-semibold text-[var(--color-text-main)]">
              Floor totals
            </h2>
            {statusParts.length > 0 && (
              <p className="text-xs font-medium text-[var(--color-text-muted)]">
                {statusParts.join(', ')}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
            <div className="rounded-xl bg-[var(--color-surface)] px-3.5 py-2.5">
              <p className="text-[11px] font-medium text-[var(--color-text-muted)]">
                Output
              </p>
              <p className="text-sm sm:text-base font-semibold tabular-nums text-[var(--color-text-main)] mt-0.5">
                <AnimatedNumber value={Math.round(liveStats.totalProduction || 0)} />{' '}
                <span className="text-[11px] font-normal text-[var(--color-text-muted)]">pcs</span>
              </p>
            </div>

            <div className="rounded-xl bg-[var(--color-surface)] px-3.5 py-2.5">
              <p className="text-[11px] font-medium text-[var(--color-text-muted)]">
                Income
              </p>
              <p className="text-sm sm:text-base font-semibold tabular-nums text-[var(--color-primary)] mt-0.5">
                <AnimatedNumber value={Math.round(liveStats.totalIncome || 0)} prefix="BDT " />
              </p>
            </div>

            <div className="rounded-xl bg-[var(--color-surface)] px-3.5 py-2.5">
              <p className="text-[11px] font-medium text-[var(--color-text-muted)]">
                Cost
              </p>
              <p className="text-sm sm:text-base font-semibold tabular-nums text-[var(--color-text-main)] mt-0.5">
                <AnimatedNumber value={Math.round(liveStats.totalCost || 0)} prefix="BDT " />
              </p>
            </div>

            <div
              className={cn(
                'rounded-xl px-3.5 py-2.5',
                isFactoryProfit
                  ? 'bg-[var(--color-success)]/12'
                  : 'bg-[var(--color-danger)]/12'
              )}
            >
              <p className="text-[11px] font-medium text-[var(--color-text-secondary)]">
                {isFactoryProfit ? 'Net profit' : 'Net loss'}
              </p>
              <p
                className={cn(
                  'text-sm sm:text-base font-semibold tabular-nums mt-0.5',
                  isFactoryProfit
                    ? 'text-[var(--color-success-text)]'
                    : 'text-[var(--color-danger-text)]'
                )}
              >
                <AnimatedNumber
                  value={Math.abs(Math.round(liveStats.netProfit || 0))}
                  prefix={isFactoryProfit ? '+BDT ' : 'BDT -'}
                />
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Line Selector Tabs */}
      <div
        className="grid gap-1.5 p-1 bg-[var(--color-bg-card)] rounded-xl shadow-sm"
        style={{ gridTemplateColumns: `repeat(${availableLineIds.length}, minmax(0, 1fr))` }}
      >
        {availableLineIds.map((lineId) => {
          const isSelected = selectedLine === lineId;
          return (
            <button
              key={lineId}
              type="button"
              onClick={() => setSelectedLine(lineId)}
              className={cn(
                'py-2 px-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer select-none text-center',
                isSelected
                  ? 'bg-[var(--color-primary)] text-[var(--color-on-primary,white)] shadow-xs'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-surface)] bg-transparent'
              )}
            >
              Line {lineId}
            </button>
          );
        })}
      </div>

      {/* Selected Line Telemetry */}
      <div onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd} className="w-full">
        <LineDetailsContent
          key={`${selectedLine}-live`}
          id={selectedLine}
          month="live"
          isEmbed={true}
          hideEmbedDivider={true}
          backUrl="/lines"
          density={density}
          onDensityChange={setDensity}
        />
      </div>
    </div>
  );
}
