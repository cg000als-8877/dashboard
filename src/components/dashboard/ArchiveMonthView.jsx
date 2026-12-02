"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { format, parseISO } from 'date-fns';
import { ArrowLeft, Copy, Check, Printer, FileText } from 'lucide-react';
import { useKpiData } from '@/utils/useKpiData';
import { cn } from '@/components/layout/Sidebar';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { DashboardSkeleton } from '@/components/ui/Skeletons';
import { LineDetailsContent } from '@/components/dashboard/LineDetailsContent';
import { DailyPerformanceChart, IncomeVsCostChart } from '@/components/dashboard/DashboardCharts';
import { PrintableArchiveReport } from '@/components/report/PrintableArchiveReport';

const PDF_LINKS = {
  '2026-07': {
    url: 'https://drive.google.com/file/d/1GWGOeDtG3mvxW7T8y0w64UHg75jBR-Bv/view?usp=sharing',
    label: 'Sheet PDF'
  },
  '2026-08': {
    url: 'https://drive.google.com/file/d/1-Jug6L8J5_CttfrAyrh2NCFuV70g0pvu/view?usp=sharing',
    label: 'Sheet PDF'
  },
  '2026-09': {
    url: 'https://drive.google.com/file/d/1w_yHdr0iV1AHTQcfw1TFh3igL9E9l_OQ/view?usp=sharing',
    label: 'Sheet PDF'
  }
};

const LINE_IDS = ['A', 'B', 'C', 'D'];

function formatBdtSigned(val) {
  const rounded = Math.round(Number(val) || 0);
  if (rounded > 0) return `+BDT ${rounded.toLocaleString()}`;
  if (rounded < 0) return `BDT -${Math.abs(rounded).toLocaleString()}`;
  return 'BDT 0';
}

function formatCompactBdt(val) {
  const num = Number(val) || 0;
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : num > 0 ? '+' : '';
  if (abs >= 1000000) return `${sign}BDT ${(abs / 1000000).toFixed(2)}M`;
  if (abs >= 1000) return `${sign}BDT ${Math.round(abs / 1000)}k`;
  return `${sign}BDT ${Math.round(abs)}`;
}

export function ArchiveMonthView({ month }) {
  const { stats, dailyTrends, lines, loading, error } = useKpiData(month);

  const [archiveMonths, setArchiveMonths] = useState([]);
  const [activeLineTab, setActiveLineTab] = useState('A');
  const [copied, setCopied] = useState(false);

  // Load available months dynamically for quick inline navigation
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
      monthNum,
      name: format(base, 'MMMM'),
      short: format(base, 'MMM').toUpperCase(),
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

    const topProducerLine =
      [...activeLinesList].sort((a, b) => (b.totalProduction || 0) - (a.totalProduction || 0))[0] ||
      null;

    const sortedByNet = [...activeLinesList].sort((a, b) => (b.netProfit || 0) - (a.netProfit || 0));
    const largestDeficitLine = sortedByNet[sortedByNet.length - 1] || null;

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
      topProducerLine,
      largestDeficitLine,
      recoveryPct,
      dateSpanLabel,
    };
  }, [dailyTrends, lines, stats, monthMeta]);

  const handleCopyMonthSummary = async () => {
    const linesSummary = analytics.activeLinesList
      .map(
        (l) =>
          `${l.name}: ${(l.totalProduction || 0).toLocaleString()} pcs | Recovery ${l.monthCostRecovery || '0.0'}% | ${formatBdtSigned(l.netProfit || 0)}`
      )
      .join('\n');

    const summaryText = [
      `Byzid Apparels (Pvt) Ltd - ${monthMeta.name} ${monthMeta.year} Archive`,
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
      <div className="p-6 rounded-2xl bg-rose-500/10 text-[var(--color-danger-text)] text-center mt-10 font-semibold">
        Error loading {monthMeta.name} {monthMeta.year} archive: {error}
      </div>
    );
  }

  if (!stats) return <DashboardSkeleton />;

  const isProfit = (stats.netProfit || 0) >= 0;
  const pdfLink = PDF_LINKS[month];
  const workingDays = Math.max(1, stats.workingDays || 1);

  return (
    <>
      <div className="space-y-4 sm:space-y-6 animate-[fade-up_0.35s_ease-out_both] no-print">

        {/* ── 1. PAGE HEADER (Matches site header typography & clean alignment) ── */}
        <header className="flex flex-col gap-3 sm:gap-4 relative z-10">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            {/* Title + Date Span */}
            <div className="flex items-start sm:items-center gap-3">
              <Link
                href="/archive"
                className="hidden md:inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-card-hover)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] shadow-sm transition-all shrink-0"
                title="Back to Archives"
                aria-label="Back to Archives"
              >
                <ArrowLeft size={17} />
              </Link>

              <div className="w-full text-center md:text-left">
                <div className="flex items-center justify-center md:justify-start gap-2.5 flex-wrap">
                  <h1 className="text-[24px] sm:text-[30px] md:text-[38px] font-black tracking-normal leading-tight uppercase bg-clip-text text-transparent bg-gradient-to-r from-[var(--color-text-main)] via-[var(--color-text-secondary)] to-[var(--color-text-muted)] font-display">
                    {monthMeta.name} {monthMeta.year}
                  </h1>
                  <span
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-[9.5px] sm:text-[10px] font-extrabold uppercase tracking-wider leading-none',
                      isRunningMonth
                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                        : 'bg-[var(--color-primary)]/15 text-[var(--color-primary)]'
                    )}
                  >
                    {isRunningMonth ? 'Live Month' : 'Closed Archive'}
                  </span>
                </div>
                <p className="text-xs sm:text-sm md:text-base text-[var(--color-text-muted)] font-medium tracking-normal mt-0.5 tabular-nums">
                  <span className="text-[var(--color-primary)] font-bold">{analytics.dateSpanLabel}</span>{' '}
                  <span>({stats.workingDays || 0} {stats.workingDays === 1 ? 'Day' : 'Days'})</span>
                </p>
              </div>
            </div>

            {/* PC Utility Actions */}
            <div className="hidden md:flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyMonthSummary}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-card-hover)] text-xs font-bold uppercase tracking-wider text-[var(--color-text-main)] shadow-sm transition-all cursor-pointer active:scale-95"
              >
                {copied ? <Check size={14} className="text-[var(--color-success)]" /> : <Copy size={14} className="text-[var(--color-primary)]" />}
                <span>{copied ? 'Copied' : 'Copy Summary'}</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--color-primary)] text-[var(--color-on-primary,white)] hover:opacity-90 text-xs font-bold uppercase tracking-wider shadow-sm transition-all cursor-pointer active:scale-95"
              >
                <Printer size={14} />
                <span>Print Archive</span>
              </button>

              {pdfLink && (
                <a
                  href={pdfLink.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 text-xs font-bold uppercase tracking-wider transition-all"
                >
                  <FileText size={14} />
                  <span>{pdfLink.label}</span>
                </a>
              )}
            </div>
          </div>

          {/* Inline Month Jump Switcher + Mobile Action Row */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2.5">
            {archiveMonths.length > 0 && (
              <div className="flex items-center justify-center md:justify-start flex-wrap gap-1.5">
                {archiveMonths.map((m) => {
                  const isCurrent = m.id === month;
                  const shortLabel = m.name.slice(0, 3).toUpperCase();
                  return (
                    <Link
                      key={m.id}
                      href={`/archive/${m.id}`}
                      className={cn(
                        'px-3 py-1.5 rounded-xl text-[10px] sm:text-[11px] md:text-xs font-extrabold uppercase tracking-wider transition-all select-none active:scale-95',
                        isCurrent
                          ? 'bg-[var(--color-primary)] text-[var(--color-on-primary,white)] shadow-sm'
                          : 'bg-[var(--color-bg-card)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-card-hover)] hover:text-[var(--color-text-main)]'
                      )}
                    >
                      {shortLabel}
                    </Link>
                  );
                })}
              </div>
            )}

            {/* Mobile Equal-Width Action Buttons */}
            <div className={cn('md:hidden grid gap-2', pdfLink ? 'grid-cols-3' : 'grid-cols-2')}>
              <button
                type="button"
                onClick={handleCopyMonthSummary}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[var(--color-bg-card)] active:scale-95 text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-main)] shadow-sm transition-all cursor-pointer"
              >
                {copied ? <Check size={13} className="text-[var(--color-success)] shrink-0" /> : <Copy size={13} className="text-[var(--color-primary)] shrink-0" />}
                <span className="truncate">{copied ? 'Copied' : 'Copy'}</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[var(--color-primary)] text-[var(--color-on-primary,white)] active:scale-95 text-[11px] font-bold uppercase tracking-wider shadow-sm transition-all cursor-pointer"
              >
                <Printer size={13} className="shrink-0" />
                <span className="truncate">Print</span>
              </button>

              {pdfLink && (
                <a
                  href={pdfLink.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 active:scale-95 text-[11px] font-bold uppercase tracking-wider transition-all"
                >
                  <FileText size={13} className="shrink-0" />
                  <span className="truncate">PDF</span>
                </a>
              )}
            </div>
          </div>
        </header>

        {/* ── 2. 4-KPI EXECUTIVE STATEMENT (Matches Home Mobile & PC typography tokens) ── */}
        <section className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3.5 md:gap-4 xl:gap-5 items-stretch">
          {/* Card 1: Final Net Profit / Loss */}
          <div
            className="col-span-2 md:col-span-1 rounded-2xl p-3.5 sm:p-4 md:p-5 xl:p-6 flex flex-col justify-between shadow-sm md:shadow-[0_3px_10px_rgba(0,0,0,0.2),0_1px_3px_rgba(0,0,0,0.12)]"
            style={{
              backgroundColor: 'var(--color-bg-card)',
              backgroundImage: isProfit
                ? 'linear-gradient(135deg, var(--color-bg-card) 55%, rgba(16, 185, 129, 0.12) 100%)'
                : 'linear-gradient(135deg, var(--color-bg-card) 55%, rgba(239, 68, 68, 0.12) 100%)',
            }}
          >
            <div>
              <h3
                className="text-[10px] font-bold uppercase tracking-wider md:tracking-widest text-[var(--color-text-secondary)] leading-none"
                style={{ fontSize: 'var(--font-pc-card-title)' }}
              >
                {isProfit ? 'Final Net Profit' : 'Final Net Loss'}
              </h3>
              <p
                className={cn(
                  'font-black tracking-tight tabular-nums text-[28px] md:text-2xl xl:text-3xl leading-tight mt-1.5 [filter:var(--shadow-text)] truncate',
                  isProfit ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'
                )}
              >
                <AnimatedNumber
                  value={Math.abs(Math.round(stats.netProfit))}
                  prefix={isProfit ? '+BDT ' : 'BDT -'}
                />
              </p>
            </div>
            <p
              className="text-[10px] md:text-xs font-medium text-[var(--color-text-muted)] mt-2 tabular-nums leading-none"
              style={{ fontSize: 'var(--font-pc-card-sub)' }}
            >
              Avg {formatBdtSigned(stats.averageDailyProfit)} / day
            </p>
          </div>

          {/* Card 2: Total Income */}
          <div className="rounded-2xl bg-[var(--color-bg-card)] p-3.5 sm:p-4 md:p-5 xl:p-6 flex flex-col justify-between shadow-sm md:shadow-[0_3px_10px_rgba(0,0,0,0.2),0_1px_3px_rgba(0,0,0,0.12)]">
            <div>
              <h3
                className="text-[10px] font-bold uppercase tracking-wider md:tracking-widest text-[var(--color-text-muted)] leading-none"
                style={{ fontSize: 'var(--font-pc-card-title)' }}
              >
                Total Income
              </h3>
              <p
                className="font-black tracking-tight tabular-nums text-[18px] sm:text-xl md:text-2xl xl:text-[26px] text-[var(--color-primary)] mt-1.5 leading-tight [filter:var(--shadow-text)] truncate"
              >
                <AnimatedNumber value={Math.round(stats.totalIncome)} prefix="BDT " />
              </p>
            </div>
            <p
              className="text-[10px] font-medium text-[var(--color-text-muted)] mt-2 tabular-nums leading-none truncate"
              style={{ fontSize: 'var(--font-pc-card-sub)' }}
            >
              Avg BDT {Math.round((stats.totalIncome || 0) / workingDays).toLocaleString()} / day
            </p>
          </div>

          {/* Card 3: Total Cost */}
          <div className="rounded-2xl bg-[var(--color-bg-card)] p-3.5 sm:p-4 md:p-5 xl:p-6 flex flex-col justify-between shadow-sm md:shadow-[0_3px_10px_rgba(0,0,0,0.2),0_1px_3px_rgba(0,0,0,0.12)]">
            <div>
              <h3
                className="text-[10px] font-bold uppercase tracking-wider md:tracking-widest text-[var(--color-text-muted)] leading-none"
                style={{ fontSize: 'var(--font-pc-card-title)' }}
              >
                Total Cost
              </h3>
              <p
                className="font-black tracking-tight tabular-nums text-[18px] sm:text-xl md:text-2xl xl:text-[26px] text-[var(--color-text-main)] mt-1.5 leading-tight [filter:var(--shadow-text)] truncate"
              >
                <AnimatedNumber value={Math.round(stats.totalCost)} prefix="BDT " />
              </p>
            </div>
            <p
              className="text-[10px] font-medium text-[var(--color-text-muted)] mt-2 tabular-nums leading-none truncate"
              style={{ fontSize: 'var(--font-pc-card-sub)' }}
            >
              Avg BDT {Math.round((stats.totalCost || 0) / workingDays).toLocaleString()} / day
            </p>
          </div>

          {/* Card 4: Cost Recovery & Output */}
          <div className="col-span-2 md:col-span-1 rounded-2xl bg-[var(--color-bg-card)] p-3.5 sm:p-4 md:p-5 xl:p-6 flex flex-col justify-between shadow-sm md:shadow-[0_3px_10px_rgba(0,0,0,0.2),0_1px_3px_rgba(0,0,0,0.12)]">
            <div className="flex items-baseline justify-between gap-2">
              <h3
                className="text-[10px] font-bold uppercase tracking-wider md:tracking-widest text-[var(--color-text-muted)] leading-none"
                style={{ fontSize: 'var(--font-pc-card-title)' }}
              >
                Cost Recovery
              </h3>
              <span
                className="text-[10px] font-bold text-[var(--color-text-secondary)] tabular-nums whitespace-nowrap"
                style={{ fontSize: 'var(--font-pc-card-sub)' }}
              >
                {Math.round(stats.totalProduction || 0).toLocaleString()} pcs
              </span>
            </div>

            <p
              className={cn(
                'font-black tracking-tight tabular-nums text-[22px] sm:text-2xl xl:text-[28px] mt-1.5 leading-tight',
                analytics.recoveryPct >= 100 ? 'text-[var(--color-success)]' : 'text-[var(--color-primary)]'
              )}
            >
              {analytics.recoveryPct.toFixed(1)}%
            </p>

            <div className="w-full h-2 rounded-full bg-[var(--color-surface)] mt-2.5 overflow-hidden">
              <div
                className={cn(
                  'h-full rounded-full transition-all duration-700',
                  analytics.recoveryPct >= 100 ? 'bg-[var(--color-success)]' : 'bg-[var(--color-primary)]'
                )}
                style={{ width: `${Math.min(100, Math.max(0, analytics.recoveryPct))}%` }}
              />
            </div>
          </div>
        </section>

        {/* ── 3. TURNING POINTS (Clean typography cards, zero icons, equal height & baseline alignment) ── */}
        <section className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3.5 md:gap-4 xl:gap-5 items-stretch">
          {analytics.bestDay && (
            <div className="rounded-2xl bg-[var(--color-bg-card)] p-3.5 sm:p-4 md:p-5 flex flex-col justify-between shadow-sm">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-success-text)] leading-none">
                Best Day
              </span>
              <p className="text-sm sm:text-base md:text-lg font-black text-[var(--color-text-main)] tabular-nums mt-1.5 leading-tight">
                {formatBdtSigned(analytics.bestDay.profit)}
              </p>
              <span className="text-[10px] md:text-[11px] font-medium text-[var(--color-text-muted)] mt-1.5 tabular-nums truncate">
                {format(parseISO(analytics.bestDay.date), 'dd MMM')} / {analytics.bestDay.production.toLocaleString()} pcs
              </span>
            </div>
          )}

          {analytics.worstDay && (
            <div className="rounded-2xl bg-[var(--color-bg-card)] p-3.5 sm:p-4 md:p-5 flex flex-col justify-between shadow-sm">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-danger-text)] leading-none">
                Worst Day
              </span>
              <p className="text-sm sm:text-base md:text-lg font-black text-[var(--color-danger)] tabular-nums mt-1.5 leading-tight">
                {formatBdtSigned(analytics.worstDay.profit)}
              </p>
              <span className="text-[10px] md:text-[11px] font-medium text-[var(--color-text-muted)] mt-1.5 tabular-nums truncate">
                {format(parseISO(analytics.worstDay.date), 'dd MMM')} / {analytics.worstDay.production.toLocaleString()} pcs
              </span>
            </div>
          )}

          {analytics.topProducerLine && (
            <div className="rounded-2xl bg-[var(--color-bg-card)] p-3.5 sm:p-4 md:p-5 flex flex-col justify-between shadow-sm">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-primary)] leading-none">
                Top Output Line
              </span>
              <p className="text-sm sm:text-base md:text-lg font-black text-[var(--color-text-main)] tabular-nums mt-1.5 leading-tight truncate">
                {analytics.topProducerLine.name} ({Math.round(analytics.topProducerLine.totalProduction || 0).toLocaleString()} pcs)
              </p>
              <span className="text-[10px] md:text-[11px] font-medium text-[var(--color-text-muted)] mt-1.5 truncate">
                {analytics.topProducerLine.item}
              </span>
            </div>
          )}

          {analytics.largestDeficitLine && (
            <div className="rounded-2xl bg-[var(--color-bg-card)] p-3.5 sm:p-4 md:p-5 flex flex-col justify-between shadow-sm">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-500 leading-none">
                {(analytics.largestDeficitLine.netProfit || 0) >= 0 ? 'Lowest Margin' : 'Highest Deficit'}
              </span>
              <p className="text-sm sm:text-base md:text-lg font-black text-[var(--color-text-main)] tabular-nums mt-1.5 leading-tight truncate">
                {analytics.largestDeficitLine.name} ({formatCompactBdt(analytics.largestDeficitLine.netProfit || 0)})
              </p>
              <span className="text-[10px] md:text-[11px] font-medium text-[var(--color-text-muted)] mt-1.5 tabular-nums truncate">
                Recovery {analytics.largestDeficitLine.monthCostRecovery || '0.0'}%
              </span>
            </div>
          )}
        </section>

        {/* ── 4. ALL LINES COMPARISON LEADERBOARD (Clean borderless table on PC, crisp cards on Mobile) ── */}
        <section className="rounded-2xl bg-[var(--color-bg-card)] p-3.5 sm:p-5 md:p-6 shadow-sm md:shadow-[0_3px_10px_rgba(0,0,0,0.2),0_1px_3px_rgba(0,0,0,0.12)] space-y-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base md:text-lg font-black uppercase tracking-tight text-[var(--color-text-main)]">
                All Lines Comparison
              </h2>
              <p className="text-[10.5px] sm:text-xs text-[var(--color-text-muted)] mt-0.5">
                Monthly performance breakdown — click any line to jump to its sheet below
              </p>
            </div>
            <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-[var(--color-primary)] tabular-nums shrink-0">
              {analytics.activeLinesList.length} of {analytics.sortedLines.length || 4} Active
            </span>
          </div>

          {/* PC View Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-[10px] xl:text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                  <th className="py-2.5 px-3">Line</th>
                  <th className="py-2.5 px-3">Items</th>
                  <th className="py-2.5 px-3 text-right">Output</th>
                  <th className="py-2.5 px-3 text-right">Avg MP</th>
                  <th className="py-2.5 px-3 text-right">Income</th>
                  <th className="py-2.5 px-3 text-right">Cost</th>
                  <th className="py-2.5 px-3 text-right">Recovery</th>
                  <th className="py-2.5 px-3 text-right">Net Result</th>
                </tr>
              </thead>
              <tbody>
                {analytics.sortedLines.map((line, idx) => {
                  const inactive = (line.totalProduction || 0) === 0 && (line.totalCost || 0) === 0;
                  const rec = parseFloat(line.monthCostRecovery || 0);
                  const net = line.netProfit || 0;
                  const avgMp = line.daysActive > 0 ? Math.round((line.totalWorkers || 0) / line.daysActive) : 0;
                  const isSelected = activeLineTab === line.id;

                  return (
                    <tr
                      key={line.id}
                      onClick={() => setActiveLineTab(line.id)}
                      className={cn(
                        'transition-colors cursor-pointer align-middle',
                        isSelected
                          ? 'bg-[var(--color-primary)]/10'
                          : idx % 2 === 0
                            ? 'bg-[var(--color-surface)]/55'
                            : 'bg-transparent',
                        'hover:bg-[var(--color-surface-hover)]'
                      )}
                    >
                      <td className="py-3 px-3 rounded-l-xl">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-xl bg-[var(--color-primary)]/15 text-[var(--color-primary)] font-black text-xs flex items-center justify-center shrink-0">
                            {line.id}
                          </span>
                          <span className="font-bold text-sm text-[var(--color-text-main)] whitespace-nowrap">
                            {line.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs text-[var(--color-text-secondary)] max-w-[240px] truncate">
                        {inactive ? 'Standby / Idle' : line.item || 'Mixed Garments'}
                      </td>
                      <td className="py-3 px-3 text-right text-sm font-bold text-[var(--color-text-main)] tabular-nums whitespace-nowrap">
                        {Math.round(line.totalProduction || 0).toLocaleString()}{' '}
                        <span className="text-[10px] font-semibold text-[var(--color-text-muted)]">PCS</span>
                      </td>
                      <td className="py-3 px-3 text-right text-xs font-semibold text-[var(--color-text-secondary)] tabular-nums">
                        {avgMp}
                      </td>
                      <td className="py-3 px-3 text-right text-sm font-bold text-[var(--color-primary)] tabular-nums whitespace-nowrap">
                        BDT {Math.round(line.totalIncome || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right text-sm font-semibold text-[var(--color-text-main)] tabular-nums whitespace-nowrap">
                        BDT {Math.round(line.totalCost || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex flex-col items-end gap-1 min-w-[72px]">
                          <span
                            className={cn(
                              'text-xs font-extrabold tabular-nums',
                              inactive
                                ? 'text-[var(--color-text-muted)]'
                                : rec >= 100
                                  ? 'text-[var(--color-success-text)]'
                                  : 'text-[var(--color-danger-text)]'
                            )}
                          >
                            {rec.toFixed(1)}%
                          </span>
                          <div className="w-16 h-1.5 rounded-full bg-[var(--color-bg-main)] overflow-hidden">
                            <div
                              className={cn(
                                'h-full rounded-full',
                                rec >= 100 ? 'bg-[var(--color-success)]' : 'bg-[var(--color-danger)]'
                              )}
                              style={{ width: `${Math.min(100, Math.max(0, rec))}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td
                        className={cn(
                          'py-3 px-3 text-right text-sm font-black tabular-nums rounded-r-xl whitespace-nowrap',
                          inactive
                            ? 'text-[var(--color-text-muted)]'
                            : net >= 0
                              ? 'text-[var(--color-success)]'
                              : 'text-[var(--color-danger)]'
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

          {/* Mobile View Cards */}
          <div className="md:hidden grid grid-cols-1 gap-2">
            {analytics.sortedLines.map((line) => {
              const inactive = (line.totalProduction || 0) === 0 && (line.totalCost || 0) === 0;
              const rec = parseFloat(line.monthCostRecovery || 0);
              const net = line.netProfit || 0;
              const isSelected = activeLineTab === line.id;

              return (
                <button
                  key={line.id}
                  type="button"
                  onClick={() => setActiveLineTab(line.id)}
                  className={cn(
                    'w-full text-left p-3 rounded-xl transition-colors space-y-2.5 cursor-pointer',
                    isSelected
                      ? 'bg-[var(--color-primary)]/12'
                      : 'bg-[var(--color-surface)]/75 hover:bg-[var(--color-surface-hover)]'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-[var(--color-primary)]/15 text-[var(--color-primary)] font-black text-xs flex items-center justify-center shrink-0">
                        {line.id}
                      </span>
                      <div className="min-w-0">
                        <span className="text-xs font-extrabold text-[var(--color-text-main)] block leading-tight">
                          {line.name}
                        </span>
                        <span className="text-[10px] text-[var(--color-text-muted)] block truncate mt-0.5">
                          {inactive ? 'Standby / Idle' : line.item || 'Mixed Garments'}
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={cn(
                          'text-xs font-black tabular-nums block leading-tight',
                          inactive
                            ? 'text-[var(--color-text-muted)]'
                            : net >= 0
                              ? 'text-[var(--color-success)]'
                              : 'text-[var(--color-danger)]'
                        )}
                      >
                        {formatBdtSigned(net)}
                      </span>
                      <span className="text-[9.5px] font-bold text-[var(--color-text-muted)] tabular-nums block mt-0.5">
                        {rec.toFixed(1)}% recovery
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                    <div className="rounded-lg bg-[var(--color-bg-card)]/80 px-2.5 py-1.5">
                      <span className="text-[9px] font-bold uppercase text-[var(--color-text-muted)] block">Output</span>
                      <span className="font-bold text-[var(--color-text-main)] tabular-nums">
                        {Math.round(line.totalProduction || 0).toLocaleString()} pcs
                      </span>
                    </div>
                    <div className="rounded-lg bg-[var(--color-bg-card)]/80 px-2.5 py-1.5">
                      <span className="text-[9px] font-bold uppercase text-[var(--color-text-muted)] block">Income</span>
                      <span className="font-bold text-[var(--color-primary)] tabular-nums">
                        {formatCompactBdt(line.totalIncome || 0).replace('+', '')}
                      </span>
                    </div>
                    <div className="rounded-lg bg-[var(--color-bg-card)]/80 px-2.5 py-1.5">
                      <span className="text-[9px] font-bold uppercase text-[var(--color-text-muted)] block">Cost</span>
                      <span className="font-bold text-[var(--color-text-main)] tabular-nums">
                        {formatCompactBdt(line.totalCost || 0).replace('+', '')}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* ── 5. PERFORMANCE CHARTS ── */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4 xl:gap-5">
          <DailyPerformanceChart data={analytics.sortedTrends} />
          <IncomeVsCostChart data={analytics.sortedTrends} />
        </section>

        {/* ── 6. TABBED LINE TELEMETRY LEDGER (Equal 4-tab bar on Mobile, compact inline tabs on PC) ── */}
        <section className="space-y-4 pt-1">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="text-center md:text-left">
              <h2 className="text-base sm:text-lg md:text-xl font-black uppercase tracking-tight text-[var(--color-text-main)]">
                Line Telemetry Sheet
              </h2>
              <p className="text-[11px] sm:text-xs text-[var(--color-text-muted)] mt-0.5">
                Daily production, manpower, and cost ledger for the selected line
              </p>
            </div>

            <div className="grid grid-cols-4 md:inline-flex items-center gap-1 p-1 rounded-2xl bg-[var(--color-bg-card)] shadow-sm w-full md:w-auto">
              {LINE_IDS.map((lid) => {
                const lineObj = analytics.sortedLines.find((l) => l.id === lid);
                const isSelected = activeLineTab === lid;
                const lineNet = lineObj?.netProfit || 0;
                return (
                  <button
                    key={lid}
                    type="button"
                    onClick={() => setActiveLineTab(lid)}
                    className={cn(
                      'px-2.5 sm:px-4 py-2 rounded-xl text-[10.5px] sm:text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer select-none flex items-center justify-center gap-1.5',
                      isSelected
                        ? 'bg-[var(--color-primary)] text-[var(--color-on-primary,white)] shadow-sm'
                        : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] hover:bg-[var(--color-surface)]'
                    )}
                  >
                    <span>Line {lid}</span>
                    {lineObj && (lineObj.totalProduction || 0) > 0 && (
                      <span
                        className={cn(
                          'hidden lg:inline text-[10px] font-bold tabular-nums opacity-85',
                          isSelected
                            ? 'text-[var(--color-on-primary,white)]'
                            : lineNet >= 0
                              ? 'text-[var(--color-success-text)]'
                              : 'text-[var(--color-danger-text)]'
                        )}
                      >
                        {lineObj.monthCostRecovery}%
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <LineDetailsContent
            id={activeLineTab.toLowerCase()}
            month={month}
            isEmbed={true}
            hideEmbedDivider={true}
          />
        </section>

      </div>

      {/* Hidden Printable PDF Archive Report */}
      <PrintableArchiveReport month={month} />
    </>
  );
}
