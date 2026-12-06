"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { format, parseISO } from 'date-fns';
import { ArrowLeft, ChevronRight, ChevronDown, ChevronUp, Clock } from 'lucide-react';
import { useKpiData } from '@/utils/useKpiData';
import { DensitySwitcher } from '@/components/ui/DensitySwitcher';
import { LineDetailsSkeleton } from '@/components/ui/Skeletons';
import { WinterSnowCap } from '@/components/ui/WinterSnowCap';

function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}

function toTitleCase(str) {
  if (!str) return '';
  return String(str)
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function formatDayShort(dateStr) {
  try {
    return format(parseISO(dateStr), 'dd MMM, EEE');
  } catch {
    return dateStr;
  }
}

export function LineDetailsContent({
  id,
  month,
  backUrl,
  isEmbed = false,
  hideEmbedDivider = false,
  density: propDensity,
  onDensityChange: propOnDensityChange,
}) {
  const { rawEngine, loading, error } = useKpiData(month);
  const [expandedRows, setExpandedRows] = useState({});
  const [internalDensity, setInternalDensity] = useState('normal');

  const density = propDensity !== undefined ? propDensity : internalDensity;

  React.useEffect(() => {
    try {
      localStorage.removeItem('telemetry_density');
    } catch {}
  }, []);

  const toggleRow = (idx) => {
    setExpandedRows((prev) => ({
      ...prev,
      [idx]: !prev[idx],
    }));
  };

  const setDensity = (newDensity) => {
    if (propOnDensityChange) {
      propOnDensityChange(newDensity);
    } else {
      setInternalDensity(newDensity);
    }
  };

  const lineIdStr = String(id || 'A').toLowerCase();
  const safeId = String(id || 'A').toUpperCase();

  if (loading) {
    return <LineDetailsSkeleton isEmbed={isEmbed} />;
  }

  if (error) {
    return (
      <div className="text-center mt-12 p-6 rounded-2xl bg-[var(--color-danger)]/12">
        <p className="text-[var(--color-danger-text)] font-medium mb-3 text-sm">
          Could not load line data: {error}
        </p>
        <Link
          href={backUrl || '/lines'}
          className="inline-flex px-4 py-2 rounded-xl bg-[var(--color-bg-card)] text-xs font-semibold text-[var(--color-text-main)] hover:bg-[var(--color-bg-card-hover)] transition-colors"
        >
          Go back
        </Link>
      </div>
    );
  }

  const dailyProd = rawEngine?.kpiData?.dailyProduction || [];
  const lineData = dailyProd.filter((d) => String(d?.line_id || '').toLowerCase() === lineIdStr);

  if (!lineData || lineData.length === 0) {
    if (isEmbed) {
      return (
        <div className="p-8 text-center flex flex-col items-center justify-center bg-[var(--color-bg-card)] rounded-2xl my-3 shadow-sm">
          <div className="w-11 h-11 rounded-xl bg-[var(--color-surface)] flex items-center justify-center text-[var(--color-text-muted)] mb-3">
            <Clock size={20} />
          </div>
          <h3 className="text-base font-semibold text-[var(--color-text-main)]">
            Line {safeId} is inactive
          </h3>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)] mt-1 max-w-md">
            No active production records found for Line {safeId} in this period.
          </p>
        </div>
      );
    }
    return (
      <div className="p-8 text-center flex flex-col items-center justify-center min-h-[50vh]">
        <h1 className="text-xl font-semibold text-[var(--color-text-main)]">
          Line {safeId} not found
        </h1>
        <p className="text-sm text-[var(--color-text-muted)] mt-1.5">
          No production records found for this line.
        </p>
        <Link
          href={backUrl || '/lines'}
          className="mt-4 px-4 py-2 rounded-xl bg-[var(--color-primary)] text-[var(--color-on-primary)] text-xs font-semibold hover:opacity-90 transition-opacity"
        >
          Return to lines
        </Link>
      </div>
    );
  }

  const activeRows = lineData.filter((d) => d.status === 'ACTIVE');

  let firstActiveIndex = -1;
  let lastActiveIndex = -1;
  lineData.forEach((row, idx) => {
    if (row.status !== 'HOLIDAY') {
      if (firstActiveIndex === -1) firstActiveIndex = idx;
      lastActiveIndex = idx;
    }
  });

  const filteredLineData =
    firstActiveIndex !== -1 ? lineData.slice(firstActiveIndex, lastActiveIndex + 1) : [];

  const totalProduction = activeRows.reduce((sum, d) => sum + (d.production_qty || 0), 0);
  const totalCost = activeRows.reduce((sum, d) => sum + (d.total_cost || 0), 0);
  const totalIncome = activeRows.reduce((sum, d) => sum + (d.total_income || 0), 0);
  const totalNetProfitLoss = activeRows.reduce((sum, d) => sum + (d.net_profit || 0), 0);

  const firstDateStr = (firstActiveIndex !== -1 ? lineData[firstActiveIndex]?.date : lineData[0]?.date) || '';
  const lastDateStr = (lastActiveIndex !== -1 ? lineData[lastActiveIndex]?.date : lineData[lineData.length - 1]?.date) || '';

  let dateRange = 'N/A';
  if (firstDateStr && lastDateStr) {
    try {
      const startD = parseISO(firstDateStr);
      const endD = parseISO(lastDateStr);
      dateRange =
        firstDateStr === lastDateStr
          ? format(startD, 'dd MMM, yyyy')
          : startDateStrSameMonth(firstDateStr, lastDateStr)
            ? `${format(startD, 'dd')} - ${format(endD, 'dd MMM, yyyy')}`
            : `${format(startD, 'dd MMM')} - ${format(endD, 'dd MMM, yyyy')}`;
    } catch {
      dateRange = `${firstDateStr} to ${lastDateStr}`;
    }
  }

  const uniqueItems = Array.from(
    new Set(
      activeRows
        .filter((r) => r.item && typeof r.item === 'string' && r.item.trim() !== '')
        .flatMap((r) => r.item.split(/[,/&]+/).map((s) => s.trim()).filter(Boolean))
    )
  );
  const rawItemName =
    uniqueItems.length > 0
      ? uniqueItems.join(', ')
      : activeRows.find((r) => r.item)?.item || 'N/A';
  const itemName = rawItemName === 'N/A' ? 'N/A' : toTitleCase(rawItemName);

  const hasContactOp =
    filteredLineData.some(
      (d) => d.contact_op !== undefined && d.contact_op !== null && Number(d.contact_op) > 0
    ) ||
    lineIdStr === 'a' ||
    lineIdStr === 'b';
  const totalContactOp = activeRows.reduce((sum, d) => sum + (Number(d.contact_op) || 0), 0);
  const avgFactoryWorkers =
    activeRows.length > 0
      ? Math.round(
          activeRows.reduce(
            (sum, d) =>
              sum + (d.factory_workers !== undefined ? d.factory_workers : d.worker_count || 0),
            0
          ) / activeRows.length
        )
      : 0;

  const extraColNames = Array.from(
    new Set(filteredLineData.flatMap((r) => Object.keys(r.extra_columns || {})))
  ).filter(Boolean);

  const isLineProfit = totalNetProfitLoss >= 0;

  const tableThPadding =
    density === 'compact'
      ? 'px-3 py-2 text-[11px]'
      : density === 'detailed'
        ? 'px-4 py-3 text-xs'
        : 'px-3.5 py-2.5 text-xs';
  const tableTdPadding =
    density === 'compact'
      ? 'px-3 py-2 text-xs'
      : density === 'detailed'
        ? 'px-4 py-3 text-sm'
        : 'px-3.5 py-2.5 text-[13px]';

  return (
    <div
      className={cn('space-y-4', isEmbed ? '' : '-mx-1.5 sm:mx-0')}
      id={`line-${safeId}`}
    >
      {/* Standalone Header */}
      {!isEmbed && (
        <header className="space-y-2 px-1 sm:px-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Link
                href={backUrl || '/lines'}
                className="p-1.5 rounded-lg bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-card-hover)] text-[var(--color-text-main)] transition-colors shrink-0"
                aria-label="Back to lines"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </Link>
              <nav className="flex items-center gap-1 text-xs font-medium text-[var(--color-text-muted)] whitespace-nowrap overflow-x-auto no-scrollbar">
                <Link href="/" className="hover:text-[var(--color-primary)] transition-colors">
                  Home
                </Link>
                <ChevronRight size={12} className="opacity-50 shrink-0" />
                <Link
                  href={backUrl || '/lines'}
                  className="hover:text-[var(--color-primary)] transition-colors"
                >
                  Lines
                </Link>
                <ChevronRight size={12} className="opacity-50 shrink-0" />
                <span className="text-[var(--color-text-main)] font-semibold">Line {safeId}</span>
              </nav>
            </div>
            <div className="hidden md:flex items-center shrink-0">
              <DensitySwitcher value={density} onChange={setDensity} />
            </div>
          </div>

          <div className="text-center md:text-left">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--color-text-main)]">
              Line {safeId} overview
            </h1>
            <p className="text-xs sm:text-sm text-[var(--color-text-muted)] mt-0.5">
              {dateRange}
            </p>
          </div>
        </header>
      )}

      {/* Optional Embedded Desktop View Toggle (ArchiveMonthView uses internal density) */}
      {isEmbed && (!hideEmbedDivider || propDensity === undefined) && (
        <div className="hidden md:flex items-center justify-between gap-3 pt-1">
          <h2 className="text-sm font-semibold text-[var(--color-text-main)]">
            Line {safeId} breakdown
          </h2>
          <DensitySwitcher value={density} onChange={setDensity} />
        </div>
      )}

      {/* Single Unified Line Summary Card (Distinct theme tint, zero nested cards or glows) */}
      <section
        className="relative overflow-hidden rounded-2xl p-4 sm:p-5 shadow-sm"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--color-primary) 11%, var(--color-bg-card))',
        }}
      >
        <WinterSnowCap />
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <div className="flex items-baseline gap-2 min-w-0">
            <h2 className="text-sm sm:text-base font-semibold text-[var(--color-text-main)]">
              Line {safeId}
            </h2>
            <span className="text-xs sm:text-sm font-medium text-[var(--color-primary)] truncate">
              {itemName}
            </span>
          </div>
          <span className="text-xs font-medium text-[var(--color-text-secondary)]">
            {activeRows.length} {activeRows.length === 1 ? 'active day' : 'active days'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          <div>
            <p className="text-[11px] font-medium text-[var(--color-text-secondary)]">
              Production
            </p>
            <p className="text-base sm:text-lg font-semibold tabular-nums text-[var(--color-text-main)] mt-0.5">
              {Math.round(totalProduction).toLocaleString()}{' '}
              <span className="text-xs font-normal text-[var(--color-text-secondary)]">pcs</span>
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium text-[var(--color-text-secondary)]">
              Total cost
            </p>
            <p className="text-base sm:text-lg font-semibold tabular-nums text-[var(--color-text-main)] mt-0.5">
              {Math.round(totalCost).toLocaleString()}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium text-[var(--color-text-secondary)]">
              Total income
            </p>
            <p className="text-base sm:text-lg font-semibold tabular-nums text-[var(--color-primary)] mt-0.5">
              {Math.round(totalIncome).toLocaleString()}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium text-[var(--color-text-secondary)]">
              {isLineProfit ? 'Net profit' : 'Net loss'}
            </p>
            <p
              className={cn(
                'text-base sm:text-lg font-semibold tabular-nums mt-0.5',
                isLineProfit
                  ? 'text-[var(--color-success-text)]'
                  : 'text-[var(--color-danger-text)]'
              )}
            >
              {isLineProfit ? '+' : ''}
              {Math.round(totalNetProfitLoss).toLocaleString()}
            </p>
          </div>
        </div>
      </section>

      {/* Mobile Daily Log */}
      <section className="block md:hidden space-y-2.5">
        <div className="flex items-baseline justify-between px-1">
          <h3 className="text-sm font-semibold text-[var(--color-text-main)]">
            Daily log ({filteredLineData.length})
          </h3>
          <span className="text-xs text-[var(--color-text-muted)]">Tap row for details</span>
        </div>

        {filteredLineData.map((row, rowIndex) => {
          if (row.status === 'HOLIDAY') {
            const dateObj = new Date(`${row.date}T00:00:00`);
            const isFriday = !isNaN(dateObj.getTime()) && dateObj.getDay() === 5;
            return (
              <div
                key={row.date || rowIndex}
                className="relative overflow-hidden px-3.5 py-2.5 rounded-xl bg-emerald-500/[0.08] flex items-center justify-between text-xs"
              >
                <WinterSnowCap seed={`mob-hol-${safeId}-${row.date || rowIndex}`} />
                <span className="font-medium text-[var(--color-text-main)]">
                  {formatDayShort(row.date)}
                </span>
                <span className="text-[var(--color-text-muted)]">
                  {isFriday ? 'Friday holiday' : 'No production'}
                </span>
              </div>
            );
          }

          const isExpanded = !!expandedRows[rowIndex];
          const netProfit = row.net_profit || 0;
          const isProfit = netProfit >= 0;
          const labelText = toTitleCase(row.item || row.style || `Line ${safeId}`);

          return (
            <div
              key={row.date || rowIndex}
              className="relative overflow-hidden bg-[var(--color-bg-card)] rounded-xl p-3 shadow-sm"
            >
              <WinterSnowCap seed={`mob-day-${safeId}-${row.date || rowIndex}`} />
              <div
                role="button"
                tabIndex={0}
                onClick={() => toggleRow(rowIndex)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggleRow(rowIndex);
                  }
                }}
                className="flex items-center justify-between gap-2 cursor-pointer select-none"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2 py-0.5 rounded-md bg-[var(--color-surface)] text-xs font-medium text-[var(--color-primary)] whitespace-nowrap">
                    {formatDayShort(row.date)}
                  </span>
                  <span className="text-xs font-semibold text-[var(--color-text-main)] truncate">
                    {labelText}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded-md text-xs font-semibold tabular-nums',
                      isProfit
                        ? 'bg-[var(--color-success)]/14 text-[var(--color-success-text)]'
                        : 'bg-[var(--color-danger)]/14 text-[var(--color-danger-text)]'
                    )}
                  >
                    {isProfit ? '+' : ''}
                    {Math.round(netProfit).toLocaleString()}
                  </span>
                  <span className="text-[var(--color-text-muted)]">
                    {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </span>
                </div>
              </div>

              <div
                onClick={() => toggleRow(rowIndex)}
                className="grid grid-cols-3 gap-2 mt-2.5 cursor-pointer select-none"
              >
                <div className="bg-[var(--color-surface)] rounded-lg px-2.5 py-1.5">
                  <p className="text-[10px] font-medium text-[var(--color-text-muted)]">
                    Production
                  </p>
                  <p className="text-xs font-semibold tabular-nums text-[var(--color-text-main)] mt-0.5">
                    {Math.round(row.production_qty || 0).toLocaleString()}{' '}
                    <span className="text-[10px] font-normal text-[var(--color-text-muted)]">
                      pcs
                    </span>
                  </p>
                </div>

                <div className="bg-[var(--color-surface)] rounded-lg px-2.5 py-1.5">
                  <p className="text-[10px] font-medium text-[var(--color-text-muted)]">Cost</p>
                  <p className="text-xs font-semibold tabular-nums text-[var(--color-text-main)] mt-0.5">
                    {Math.round(row.total_cost || 0).toLocaleString()}
                  </p>
                </div>

                <div className="bg-[var(--color-surface)] rounded-lg px-2.5 py-1.5">
                  <p className="text-[10px] font-medium text-[var(--color-text-muted)]">Income</p>
                  <p className="text-xs font-semibold tabular-nums text-[var(--color-primary)] mt-0.5">
                    {Math.round(row.total_income || 0).toLocaleString()}
                  </p>
                </div>
              </div>

              {isExpanded && (
                <div className="mt-2.5 rounded-lg bg-[var(--color-surface)]/75 p-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--color-text-muted)]">Workers</span>
                    <span className="font-semibold tabular-nums text-[var(--color-text-main)]">
                      {row.factory_workers !== undefined
                        ? row.factory_workers
                        : row.worker_count || '-'}
                    </span>
                  </div>

                  {hasContactOp && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--color-text-muted)]">Contact OP</span>
                      <span className="font-semibold tabular-nums text-[var(--color-primary)]">
                        {row.contact_op !== undefined && Number(row.contact_op) > 0
                          ? row.contact_op
                          : '-'}
                      </span>
                    </div>
                  )}

                  {hasContactOp && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--color-text-muted)]">Total men</span>
                      <span className="font-semibold tabular-nums text-[var(--color-text-main)]">
                        {row.worker_count || '-'}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--color-text-muted)]">Per head</span>
                    <span className="font-semibold tabular-nums text-[var(--color-text-main)]">
                      {row.per_head_cost ? Math.round(row.per_head_cost).toLocaleString() : '-'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--color-text-muted)]">Prod (dzn)</span>
                    <span className="font-semibold tabular-nums text-[var(--color-text-main)]">
                      {row.production_dzn ? Number(row.production_dzn).toFixed(1) : '-'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--color-text-muted)]">CM / dzn</span>
                    <span className="font-semibold tabular-nums text-[var(--color-primary)]">
                      {row.cm_per_dzn ? Math.round(row.cm_per_dzn).toLocaleString() : '-'}
                    </span>
                  </div>

                  {row.style && row.style !== '-' && (
                    <div className="flex items-center justify-between gap-2 col-span-2">
                      <span className="text-[var(--color-text-muted)]">Style</span>
                      <span className="font-medium text-[var(--color-text-main)] truncate">
                        {row.style}
                      </span>
                    </div>
                  )}

                  {extraColNames.map((colName) => (
                    <div key={colName} className="flex items-center justify-between gap-2">
                      <span className="text-[var(--color-text-muted)] truncate">{colName}</span>
                      <span className="font-semibold text-[var(--color-text-main)] truncate">
                        {row.extra_columns?.[colName] ?? '-'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Desktop View: Cards or List Table */}
      {density === 'normal' ? (
        <section className="hidden md:block space-y-3">
          <div className="flex items-baseline justify-between px-1">
            <h3 className="text-sm font-semibold text-[var(--color-text-main)]">
              Daily log ({filteredLineData.length} {filteredLineData.length === 1 ? 'day' : 'days'})
            </h3>
            <span className="text-xs text-[var(--color-text-muted)]">Line {safeId}</span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {filteredLineData.map((row, rowIndex) => {
              if (row.status === 'HOLIDAY') {
                const dateObj = new Date(`${row.date}T00:00:00`);
                const isFriday = !isNaN(dateObj.getTime()) && dateObj.getDay() === 5;
                return (
                  <div
                    key={row.date || rowIndex}
                    className="relative overflow-hidden rounded-2xl bg-emerald-500/[0.08] p-4 flex flex-col justify-between min-h-[196px]"
                  >
                    <WinterSnowCap seed={`desk-hol-${safeId}-${row.date || rowIndex}`} />
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--color-text-main)]">
                        {formatDayShort(row.date)}
                      </span>
                      <span className="text-[var(--color-text-muted)]">Off day</span>
                    </div>
                    <div className="my-auto text-center py-4">
                      <Clock className="w-6 h-6 text-[var(--color-text-muted)]/50 mx-auto mb-2" />
                      <p className="text-xs font-medium text-[var(--color-text-secondary)]">
                        {isFriday ? 'Friday holiday' : 'No production'}
                      </p>
                    </div>
                    <div />
                  </div>
                );
              }

              const netProfit = row.net_profit || 0;
              const isProfit = netProfit >= 0;
              const hasContactInRow = row.contact_op !== undefined && Number(row.contact_op) > 0;

              return (
                <div
                  key={row.date || rowIndex}
                  className="relative overflow-hidden bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-card-hover)] rounded-2xl p-4 shadow-sm transition-colors flex flex-col justify-between gap-3"
                >
                  <WinterSnowCap seed={`desk-day-${safeId}-${row.date || rowIndex}`} />
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[var(--color-surface)] text-xs font-medium text-[var(--color-primary)]">
                      {formatDayShort(row.date)}
                    </span>
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded-md text-xs font-semibold tabular-nums',
                        isProfit
                          ? 'bg-[var(--color-success)]/14 text-[var(--color-success-text)]'
                          : 'bg-[var(--color-danger)]/14 text-[var(--color-danger-text)]'
                      )}
                    >
                      {isProfit ? '+' : ''}
                      {Math.round(netProfit).toLocaleString()}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--color-text-main)] truncate">
                      {toTitleCase(row.item || `Line ${safeId}`)}
                      {row.style && row.style !== '-' ? (
                        <span className="text-[var(--color-text-muted)] font-normal ml-1">
                          ({row.style})
                        </span>
                      ) : null}
                    </p>
                    {hasContactInRow && (
                      <span className="text-[11px] font-medium text-[var(--color-primary)] shrink-0">
                        +{row.contact_op} OP
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2 rounded-xl bg-[var(--color-surface)]">
                      <span className="text-[10px] font-medium text-[var(--color-text-muted)] block">
                        Production
                      </span>
                      <span className="font-semibold tabular-nums text-[var(--color-text-main)]">
                        {Math.round(row.production_qty || 0).toLocaleString()}{' '}
                        <span className="text-[10px] font-normal text-[var(--color-text-muted)]">
                          pcs
                        </span>
                      </span>
                    </div>

                    <div className="p-2 rounded-xl bg-[var(--color-surface)]">
                      <span className="text-[10px] font-medium text-[var(--color-text-muted)] block">
                        CM / dzn
                      </span>
                      <span className="font-semibold tabular-nums text-[var(--color-primary)]">
                        {row.cm_per_dzn ? Math.round(row.cm_per_dzn).toLocaleString() : '-'}
                      </span>
                    </div>

                    <div className="p-2 rounded-xl bg-[var(--color-surface)]">
                      <span className="text-[10px] font-medium text-[var(--color-text-muted)] block">
                        Cost
                      </span>
                      <span className="font-semibold tabular-nums text-[var(--color-text-main)]">
                        {Math.round(row.total_cost || 0).toLocaleString()}
                      </span>
                    </div>

                    <div className="p-2 rounded-xl bg-[var(--color-surface)]">
                      <span className="text-[10px] font-medium text-[var(--color-text-muted)] block">
                        Income
                      </span>
                      <span className="font-semibold tabular-nums text-[var(--color-primary)]">
                        {Math.round(row.total_income || 0).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-[var(--color-text-muted)]">
                    <span>
                      Workers:{' '}
                      <strong className="font-semibold text-[var(--color-text-secondary)]">
                        {row.factory_workers !== undefined
                          ? row.factory_workers
                          : row.worker_count || '-'}
                      </strong>
                    </span>
                    <span>
                      Per head:{' '}
                      <strong className="font-semibold text-[var(--color-text-secondary)]">
                        {row.per_head_cost ? Math.round(row.per_head_cost).toLocaleString() : '-'}
                      </strong>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="hidden md:block w-full max-h-[75vh] overflow-auto bg-[var(--color-bg-card)] rounded-2xl shadow-sm hide-scrollbar relative">
          <WinterSnowCap seed={`desk-tbl-${safeId}`} />
          <table className="w-full text-left border-collapse table-auto tabular-nums">
            <thead className="sticky top-0 z-20">
              <tr className="bg-[var(--color-bg-card-hover)] text-[var(--color-text-secondary)]">
                {[
                  'Date',
                  'Line',
                  'Style',
                  'Item',
                  'Workers',
                  ...(hasContactOp ? ['Contact OP'] : []),
                  ...extraColNames,
                  'Per head',
                  'Cost',
                  'Prod qty',
                  'Prod dzn',
                  'CM/dzn',
                  'Income',
                  'Net',
                ].map((headerText, colIndex) => {
                  const isNumericCol = colIndex > 3;
                  return (
                    <th
                      key={colIndex}
                      className={cn(
                        tableThPadding,
                        'font-semibold whitespace-nowrap',
                        isNumericCol ? 'text-right' : 'text-left'
                      )}
                    >
                      {headerText}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {filteredLineData.map((row, rowIndex) => {
                const totalColSpan = 12 + (hasContactOp ? 1 : 0) + extraColNames.length;
                if (row.status === 'HOLIDAY') {
                  const dateObj = new Date(`${row.date}T00:00:00`);
                  const isFriday = !isNaN(dateObj.getTime()) && dateObj.getDay() === 5;
                  return (
                    <tr key={row.date || rowIndex} className="bg-emerald-500/[0.08]">
                      <td
                        colSpan={totalColSpan}
                        className="px-4 py-2 text-center text-xs text-[var(--color-text-muted)] font-medium"
                      >
                        {formatDayShort(row.date)} — {isFriday ? 'Friday holiday' : 'No production'}
                      </td>
                    </tr>
                  );
                }

                const cells = [
                  formatDayShort(row.date),
                  row.line_id,
                  row.style,
                  toTitleCase(row.item),
                  row.factory_workers !== undefined ? row.factory_workers : row.worker_count,
                  ...(hasContactOp
                    ? [
                        row.contact_op !== undefined && Number(row.contact_op) > 0
                          ? row.contact_op
                          : '-',
                      ]
                    : []),
                  ...extraColNames.map((col) => row.extra_columns?.[col] ?? '-'),
                  row.per_head_cost,
                  row.total_cost,
                  row.production_qty,
                  row.production_dzn,
                  row.cm_per_dzn,
                  row.total_income,
                  row.net_profit,
                ];

                return (
                  <tr
                    key={row.date || rowIndex}
                    className={rowIndex % 2 === 1 ? 'bg-[var(--color-bg-main)]/35' : ''}
                  >
                    {cells.map((cell, cellIndex) => {
                      const isNegative = String(cell).startsWith('-');
                      const isNumber = typeof cell === 'number';
                      const isDate = cellIndex === 0;
                      const isNumericCol = cellIndex > 3;

                      return (
                        <td
                          key={cellIndex}
                          className={cn(
                            tableTdPadding,
                            'whitespace-nowrap',
                            isNumericCol ? 'text-right' : 'text-left',
                            isDate
                              ? 'font-medium text-[var(--color-primary)]'
                              : isNegative
                                ? 'font-semibold text-[var(--color-danger-text)]'
                                : 'text-[var(--color-text-main)]'
                          )}
                        >
                          {isNumber && cellIndex > 3 ? Math.round(cell).toLocaleString() : cell || '-'}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-[var(--color-bg-card-hover)] font-semibold">
                <td colSpan={4} className={cn(tableTdPadding, 'text-left text-[var(--color-text-main)]')}>
                  Total
                </td>
                <td className={cn(tableTdPadding, 'text-right text-[var(--color-text-main)]')}>
                  {avgFactoryWorkers || '-'}
                </td>
                {hasContactOp && (
                  <td className={cn(tableTdPadding, 'text-right text-[var(--color-text-main)]')}>
                    {totalContactOp > 0 ? totalContactOp : '-'}
                  </td>
                )}
                {extraColNames.map((_, i) => (
                  <td key={i} className={cn(tableTdPadding, 'text-right text-[var(--color-text-muted)]')}>
                    -
                  </td>
                ))}
                <td className={cn(tableTdPadding, 'text-right text-[var(--color-text-muted)]')}>
                  -
                </td>
                <td className={cn(tableTdPadding, 'text-right text-[var(--color-text-main)]')}>
                  {Math.round(totalCost).toLocaleString()}
                </td>
                <td className={cn(tableTdPadding, 'text-right text-[var(--color-text-main)]')}>
                  {Math.round(totalProduction).toLocaleString()}
                </td>
                <td colSpan={2} />
                <td className={cn(tableTdPadding, 'text-right text-[var(--color-primary)]')}>
                  {Math.round(totalIncome).toLocaleString()}
                </td>
                <td
                  className={cn(
                    tableTdPadding,
                    'text-right',
                    isLineProfit
                      ? 'bg-[var(--color-success)]/16 text-[var(--color-success-text)]'
                      : 'bg-[var(--color-danger)]/16 text-[var(--color-danger-text)]'
                  )}
                >
                  {isLineProfit ? '+' : ''}
                  {Math.round(totalNetProfitLoss).toLocaleString()}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}

function startDateStrSameMonth(a, b) {
  return String(a).slice(0, 7) === String(b).slice(0, 7);
}

export default LineDetailsContent;
