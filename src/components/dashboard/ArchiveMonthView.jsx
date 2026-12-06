"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { format, parseISO } from 'date-fns';
import { ArrowLeft, Copy, Check, Printer, FileText } from 'lucide-react';
import { useKpiData } from '@/utils/useKpiData';
import { cn } from '@/components/layout/Sidebar';
import { DashboardSkeleton } from '@/components/ui/Skeletons';
import { LineDetailsContent } from '@/components/dashboard/LineDetailsContent';
import { DailyPerformanceChart, IncomeVsCostChart } from '@/components/dashboard/DashboardCharts';
import { PrintableArchiveReport } from '@/components/report/PrintableArchiveReport';
import { WinterSnowCap } from '@/components/ui/WinterSnowCap';

const PDF_LINKS = {
  '2026-07': {
    url: 'https://drive.google.com/file/d/1GWGOeDtG3mvxW7T8y0w64UHg75jBR-Bv/view?usp=sharing',
    label: 'PDF',
  },
  '2026-08': {
    url: 'https://drive.google.com/file/d/1-Jug6L8J5_CttfrAyrh2NCFuV70g0pvu/view?usp=sharing',
    label: 'PDF',
  },
  '2026-09': {
    url: 'https://drive.google.com/file/d/1w_yHdr0iV1AHTQcfw1TFh3igL9E9l_OQ/view?usp=sharing',
    label: 'PDF',
  },
};

const LINE_IDS = ['A', 'B', 'C', 'D'];

const ARCHIVE_VIEWS = [
  { id: 'overview', label: 'Lines summary' },
  { id: 'sheet', label: 'Line sheet' },
  { id: 'charts', label: 'Charts' },
];

function toTitleCase(str) {
  if (!str) return '';
  return String(str)
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function formatLineLabel(name, id) {
  const clean = String(name || '').trim();
  if (/^LINE\s*[A-D]$/i.test(clean)) {
    return `Line ${clean.replace(/^LINE\s*/i, '').toUpperCase()}`;
  }
  return clean || `Line ${id}`;
}

function formatBdtSigned(val) {
  const rounded = Math.round(Number(val) || 0);
  if (rounded > 0) return `+BDT ${rounded.toLocaleString()}`;
  if (rounded < 0) return `-BDT ${Math.abs(rounded).toLocaleString()}`;
  return 'BDT 0';
}

function formatCompactBdt(val) {
  const num = Number(val) || 0;
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 1000000) return `${sign}${(abs / 1000000).toFixed(2)}M`;
  if (abs >= 1000) return `${sign}${Math.round(abs / 1000)}k`;
  return `${sign}${Math.round(abs)}`;
}

export function ArchiveMonthView({ month }) {
  const { stats, dailyTrends, lines, loading, error } = useKpiData(month);

  const [archiveMonths, setArchiveMonths] = useState([]);
  const [activeView, setActiveView] = useState('overview');
  const [activeLineTab, setActiveLineTab] = useState('A');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/archive')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.months) {
          setArchiveMonths(json.months);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const monthMeta = useMemo(() => {
    const [yStr, mStr] = String(month || '2026-11').split('-');
    const year = parseInt(yStr, 10) || 2026;
    const monthNum = parseInt(mStr, 10) || 11;
    const base = new Date(year, monthNum - 1, 1);
    return {
      year,
      name: format(base, 'MMMM'),
    };
  }, [month]);

  const currentMonthInfo = useMemo(
    () => archiveMonths.find((m) => m.id === month),
    [archiveMonths, month]
  );
  const isRunningMonth = Boolean(currentMonthInfo?.isRunning);

  const analytics = useMemo(() => {
    const sortedTrends = [...(Array.isArray(dailyTrends) ? dailyTrends : [])].sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    let bestDay = null;
    let worstDay = null;
    sortedTrends.forEach((d) => {
      if (!bestDay || d.profit > bestDay.profit) bestDay = d;
      if (!worstDay || d.profit < worstDay.profit) worstDay = d;
    });

    const sortedLines = [...(lines || [])].sort((a, b) => a.id.localeCompare(b.id));
    const activeLinesList = sortedLines.filter(
      (l) => (l.totalProduction || 0) > 0 || (l.totalCost || 0) > 0
    );

    const totalCost = stats?.totalCost || 0;
    const totalIncome = stats?.totalIncome || 0;
    const netProfit = stats?.netProfit || 0;
    const recoveryPct = totalCost > 0 ? (totalIncome / totalCost) * 100 : netProfit >= 0 ? 100 : 0;

    const startDate = sortedTrends[0]?.date || null;
    const endDate = sortedTrends[sortedTrends.length - 1]?.date || null;
    let dateSpanLabel = `${monthMeta.name} ${monthMeta.year}`;
    if (startDate && endDate) {
      try {
        dateSpanLabel = `${format(parseISO(startDate), 'dd MMM')} - ${format(parseISO(endDate), 'dd MMM, yyyy')}`;
      } catch {
        dateSpanLabel = `${startDate} - ${endDate}`;
      }
    }

    return {
      sortedTrends,
      sortedLines,
      activeLinesList,
      bestDay,
      worstDay,
      recoveryPct,
      dateSpanLabel,
    };
  }, [dailyTrends, lines, stats, monthMeta]);

  const handleCopyMonthSummary = async () => {
    const linesSummary = analytics.activeLinesList
      .map(
        (l) =>
          `${formatLineLabel(l.name, l.id)}: ${(l.totalProduction || 0).toLocaleString()} pcs | Recovery ${l.monthCostRecovery || '0.0'}% | ${formatBdtSigned(l.netProfit || 0)}`
      )
      .join('\n');

    const summaryText = [
      `Byzid Apparels (Pvt) Ltd - ${monthMeta.name} ${monthMeta.year}`,
      `Period: ${analytics.dateSpanLabel} (${stats?.workingDays || 0} working days)`,
      `Net Result: ${formatBdtSigned(stats?.netProfit || 0)}`,
      `Total Income: BDT ${Math.round(stats?.totalIncome || 0).toLocaleString()}`,
      `Total Cost: BDT ${Math.round(stats?.totalCost || 0).toLocaleString()}`,
      `Cost Recovery: ${analytics.recoveryPct.toFixed(1)}% | Output: ${Math.round(stats?.totalProduction || 0).toLocaleString()} pcs`,
      '',
      linesSummary,
    ].join('\n');

    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {}
  };

  if (loading) return <DashboardSkeleton />;

  if (error) {
    return (
      <div className="p-5 rounded-2xl bg-[var(--color-danger)]/12 text-[var(--color-danger-text)] text-center mt-10 text-sm font-medium">
        Could not load {monthMeta.name} {monthMeta.year} record: {error}
      </div>
    );
  }

  if (!stats) return <DashboardSkeleton />;

  const isProfit = (stats.netProfit || 0) >= 0;
  const pdfLink = PDF_LINKS[month];
  const workingDays = Math.max(1, stats.workingDays || 1);

  return (
    <>
      <div className="space-y-4 sm:space-y-5 no-print">
        {/* Header: Month, Period & Actions */}
        <header className="space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center justify-center md:justify-start gap-2.5">
              <Link
                href="/archive"
                className="hidden md:inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-card-hover)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] shadow-sm transition-colors shrink-0"
                title="All months"
                aria-label="Back to archive months"
              >
                <ArrowLeft size={16} />
              </Link>

              <div className="text-center md:text-left">
                <div className="flex items-center justify-center md:justify-start gap-2">
                  <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--color-text-main)]">
                    {monthMeta.name} {monthMeta.year}
                  </h1>
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded-md text-[11px] font-medium leading-none',
                      isRunningMonth
                        ? 'bg-[var(--color-danger)]/14 text-[var(--color-danger-text)]'
                        : 'bg-[var(--color-primary)]/14 text-[var(--color-primary)]'
                    )}
                  >
                    {isRunningMonth ? 'Live' : 'Archive'}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[var(--color-text-muted)] mt-0.5 tabular-nums">
                  {analytics.dateSpanLabel} ({stats.workingDays || 0}{' '}
                  {stats.workingDays === 1 ? 'day' : 'days'})
                </p>
              </div>
            </div>

            {/* Utility Actions */}
            <div className="grid grid-cols-2 sm:flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyMonthSummary}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-card-hover)] text-xs font-semibold text-[var(--color-text-main)] shadow-sm transition-colors cursor-pointer"
              >
                {copied ? (
                  <Check size={14} className="text-[var(--color-success-text)] shrink-0" />
                ) : (
                  <Copy size={14} className="text-[var(--color-primary)] shrink-0" />
                )}
                <span>{copied ? 'Copied' : 'Copy summary'}</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--color-primary)] text-[var(--color-on-primary,white)] hover:opacity-90 text-xs font-semibold shadow-sm transition-opacity cursor-pointer"
              >
                <Printer size={14} className="shrink-0" />
                <span>Print</span>
              </button>

              {pdfLink && (
                <a
                  href={pdfLink.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--color-danger)]/14 hover:bg-[var(--color-danger)]/22 text-[var(--color-danger-text)] text-xs font-semibold transition-colors"
                >
                  <FileText size={14} className="shrink-0" />
                  <span>{pdfLink.label}</span>
                </a>
              )}
            </div>
          </div>

          {/* Month Jump Switcher */}
          {archiveMonths.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {archiveMonths.map((m) => {
                const isCurrent = m.id === month;
                const shortLabel = m.name.slice(0, 3);
                return (
                  <Link
                    key={m.id}
                    href={`/archive/${m.id}`}
                    className={cn(
                      'px-3 py-1 rounded-lg text-xs font-semibold transition-colors select-none',
                      isCurrent
                        ? 'bg-[var(--color-primary)] text-[var(--color-on-primary,white)] shadow-xs'
                        : 'bg-[var(--color-bg-card)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-card-hover)] hover:text-[var(--color-text-main)]'
                    )}
                  >
                    {shortLabel}
                  </Link>
                );
              })}
            </div>
          )}
        </header>

        {/* Single Unified Monthly Totals Card */}
        <section className="relative overflow-hidden rounded-2xl bg-[var(--color-bg-card)] p-4 sm:p-5 shadow-sm space-y-3.5">
          <WinterSnowCap />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            <div>
              <p className="text-[11px] font-medium text-[var(--color-text-muted)]">
                {isProfit ? 'Net profit' : 'Net loss'}
              </p>
              <p
                className={cn(
                  'text-base sm:text-xl font-semibold tabular-nums mt-0.5',
                  isProfit
                    ? 'text-[var(--color-success-text)]'
                    : 'text-[var(--color-danger-text)]'
                )}
              >
                {formatBdtSigned(stats.netProfit)}
              </p>
              <p className="text-[11px] text-[var(--color-text-muted)] tabular-nums mt-0.5">
                Avg {formatBdtSigned(stats.averageDailyProfit)} / day
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium text-[var(--color-text-muted)]">
                Total income
              </p>
              <p className="text-base sm:text-xl font-semibold tabular-nums text-[var(--color-primary)] mt-0.5">
                BDT {Math.round(stats.totalIncome || 0).toLocaleString()}
              </p>
              <p className="text-[11px] text-[var(--color-text-muted)] tabular-nums mt-0.5">
                {analytics.recoveryPct.toFixed(1)}% cost recovery
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium text-[var(--color-text-muted)]">
                Total cost
              </p>
              <p className="text-base sm:text-xl font-semibold tabular-nums text-[var(--color-text-main)] mt-0.5">
                BDT {Math.round(stats.totalCost || 0).toLocaleString()}
              </p>
              <p className="text-[11px] text-[var(--color-text-muted)] tabular-nums mt-0.5">
                Avg BDT {Math.round((stats.totalCost || 0) / workingDays).toLocaleString()} / day
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium text-[var(--color-text-muted)]">
                Total output
              </p>
              <p className="text-base sm:text-xl font-semibold tabular-nums text-[var(--color-text-main)] mt-0.5">
                {Math.round(stats.totalProduction || 0).toLocaleString()}{' '}
                <span className="text-xs font-normal text-[var(--color-text-muted)]">pcs</span>
              </p>
              <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
                {analytics.activeLinesList.length} of {analytics.sortedLines.length || 4} lines active
              </p>
            </div>
          </div>

          {(analytics.bestDay || analytics.worstDay) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl bg-[var(--color-surface)] px-3.5 py-2.5 text-xs">
              {analytics.bestDay && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--color-text-muted)]">
                    Best day ({format(parseISO(analytics.bestDay.date), 'dd MMM')})
                  </span>
                  <span className="font-semibold tabular-nums text-[var(--color-success-text)]">
                    {formatBdtSigned(analytics.bestDay.profit)}
                  </span>
                </div>
              )}
              {analytics.worstDay && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--color-text-muted)]">
                    Lowest day ({format(parseISO(analytics.worstDay.date), 'dd MMM')})
                  </span>
                  <span className="font-semibold tabular-nums text-[var(--color-danger-text)]">
                    {formatBdtSigned(analytics.worstDay.profit)}
                  </span>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Focused 3-Tab Record Switcher */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--color-bg-card)] shadow-sm select-none">
          {ARCHIVE_VIEWS.map((tab, idx) => {
            const isSelected = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveView(tab.id)}
                className={cn(
                  'relative overflow-hidden py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer text-center whitespace-nowrap',
                  isSelected
                    ? 'bg-[var(--color-primary)] text-[var(--color-on-primary,white)] shadow-xs'
                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-surface)]'
                )}
              >
                <WinterSnowCap size="tab" seed={`archive-view-${tab.id}`} variant={idx % 5} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* View 1: Clean Line Comparison Table (Tap any line to inspect its daily ledger) */}
        {activeView === 'overview' && (
          <section className="relative rounded-2xl bg-[var(--color-bg-card)] overflow-hidden shadow-sm">
            <WinterSnowCap />
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse tabular-nums text-[13px]">
                <thead>
                  <tr className="bg-[var(--color-bg-card-hover)] text-xs text-[var(--color-text-secondary)]">
                    <th className="py-2.5 px-4 font-semibold">Line</th>
                    <th className="py-2.5 px-4 font-semibold">Items</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Output</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Avg MP</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Income</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Cost</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Recovery</th>
                    <th className="py-2.5 px-4 text-right font-semibold">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.sortedLines.map((line, idx) => {
                    const inactive = (line.totalProduction || 0) === 0 && (line.totalCost || 0) === 0;
                    const rec = parseFloat(line.monthCostRecovery || 0);
                    const net = line.netProfit || 0;
                    const avgMp =
                      line.daysActive > 0 ? Math.round((line.totalWorkers || 0) / line.daysActive) : 0;

                    return (
                      <tr
                        key={line.id}
                        onClick={() => {
                          setActiveLineTab(line.id);
                          setActiveView('sheet');
                        }}
                        className={cn(
                          'cursor-pointer transition-colors hover:bg-[var(--color-bg-card-hover)]/60',
                          idx % 2 === 1 ? 'bg-[var(--color-bg-main)]/35' : ''
                        )}
                      >
                        <td className="py-3 px-4 font-semibold text-[var(--color-text-main)] whitespace-nowrap">
                          {formatLineLabel(line.name, line.id)}
                        </td>
                        <td className="py-3 px-4 text-xs text-[var(--color-text-secondary)] max-w-[240px] truncate">
                          {inactive ? 'Inactive' : toTitleCase(line.item || 'Mixed')}
                        </td>
                        <td className="py-3 px-4 text-right font-medium text-[var(--color-text-main)] whitespace-nowrap">
                          {Math.round(line.totalProduction || 0).toLocaleString()} pcs
                        </td>
                        <td className="py-3 px-4 text-right text-[var(--color-text-secondary)]">
                          {avgMp}
                        </td>
                        <td className="py-3 px-4 text-right font-medium text-[var(--color-primary)] whitespace-nowrap">
                          BDT {Math.round(line.totalIncome || 0).toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-right font-medium text-[var(--color-text-main)] whitespace-nowrap">
                          BDT {Math.round(line.totalCost || 0).toLocaleString()}
                        </td>
                        <td
                          className={cn(
                            'py-3 px-4 text-right font-medium whitespace-nowrap',
                            inactive
                              ? 'text-[var(--color-text-muted)]'
                              : rec >= 100
                                ? 'text-[var(--color-success-text)]'
                                : 'text-[var(--color-danger-text)]'
                          )}
                        >
                          {rec.toFixed(1)}%
                        </td>
                        <td
                          className={cn(
                            'py-3 px-4 text-right font-semibold whitespace-nowrap',
                            inactive
                              ? 'text-[var(--color-text-muted)]'
                              : net >= 0
                                ? 'text-[var(--color-success-text)]'
                                : 'text-[var(--color-danger-text)]'
                          )}
                        >
                          {formatBdtSigned(net)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Clean List */}
            <div className="md:hidden divide-y-0">
              {analytics.sortedLines.map((line, idx) => {
                const inactive = (line.totalProduction || 0) === 0 && (line.totalCost || 0) === 0;
                const rec = parseFloat(line.monthCostRecovery || 0);
                const net = line.netProfit || 0;

                return (
                  <button
                    key={line.id}
                    type="button"
                    onClick={() => {
                      setActiveLineTab(line.id);
                      setActiveView('sheet');
                    }}
                    className={cn(
                      'w-full text-left px-3.5 py-3 transition-colors cursor-pointer flex flex-col gap-1.5',
                      idx % 2 === 1 ? 'bg-[var(--color-bg-main)]/35' : ''
                    )}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-2 min-w-0">
                        <span className="text-sm font-semibold text-[var(--color-text-main)] shrink-0">
                          {formatLineLabel(line.name, line.id)}
                        </span>
                        <span className="text-xs text-[var(--color-text-muted)] truncate">
                          {inactive ? 'Inactive' : toTitleCase(line.item || 'Mixed')}
                        </span>
                      </div>
                      <span
                        className={cn(
                          'text-xs font-semibold tabular-nums shrink-0',
                          inactive
                            ? 'text-[var(--color-text-muted)]'
                            : net >= 0
                              ? 'text-[var(--color-success-text)]'
                              : 'text-[var(--color-danger-text)]'
                        )}
                      >
                        {formatBdtSigned(net)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] tabular-nums text-[var(--color-text-secondary)]">
                      <span>{Math.round(line.totalProduction || 0).toLocaleString()} pcs</span>
                      <span className="text-[var(--color-primary)]">
                        In {formatCompactBdt(line.totalIncome || 0)}
                      </span>
                      <span>Cost {formatCompactBdt(line.totalCost || 0)}</span>
                      <span>{rec.toFixed(1)}% rec</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* View 2: Selected Line Daily Sheet */}
        {activeView === 'sheet' && (
          <section className="space-y-3">
            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--color-bg-card)] shadow-sm">
              {LINE_IDS.map((lid) => {
                const isSelected = activeLineTab === lid;
                return (
                  <button
                    key={lid}
                    type="button"
                    onClick={() => setActiveLineTab(lid)}
                    className={cn(
                      'py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer select-none text-center',
                      isSelected
                        ? 'bg-[var(--color-primary)] text-[var(--color-on-primary,white)] shadow-xs'
                        : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-surface)]'
                    )}
                  >
                    Line {lid}
                  </button>
                );
              })}
            </div>

            <LineDetailsContent
              id={activeLineTab.toLowerCase()}
              month={month}
              isEmbed={true}
              hideEmbedDivider={true}
            />
          </section>
        )}

        {/* View 3: Charts */}
        {activeView === 'charts' && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <DailyPerformanceChart data={analytics.sortedTrends} />
            <IncomeVsCostChart data={analytics.sortedTrends} />
          </section>
        )}
      </div>

      {/* Hidden Printable PDF Archive Report */}
      <PrintableArchiveReport month={month} />
    </>
  );
}
