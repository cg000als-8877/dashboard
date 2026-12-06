"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useKpiData } from '@/utils/useKpiData';
import { WinterSnowCap } from '@/components/ui/WinterSnowCap';

function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}

function ArchiveMonthSkeletonCard() {
  return (
    <div className="rounded-2xl bg-[var(--color-bg-card)] p-4 sm:p-5 shadow-sm space-y-3">
      <div className="flex items-center justify-between">
        <div className="h-5 w-36 bg-[var(--color-text-muted)]/15 rounded-md" />
        <div className="h-8 w-28 bg-[var(--color-text-muted)]/15 rounded-xl hidden sm:block" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div className="h-7 bg-[var(--color-text-muted)]/10 rounded-md" />
        <div className="h-7 bg-[var(--color-text-muted)]/10 rounded-md" />
        <div className="h-7 bg-[var(--color-text-muted)]/10 rounded-md" />
      </div>
      <div className="h-9 w-full bg-[var(--color-text-muted)]/15 rounded-xl sm:hidden" />
    </div>
  );
}

function ArchiveMonthCard({ month }) {
  const { stats, loading, error } = useKpiData(month.id);

  const isProfit = stats ? (stats.netProfit || 0) >= 0 : true;
  const totalCost = stats?.totalCost || 0;
  const totalIncome = stats?.totalIncome || 0;
  const recoveryPct = totalCost > 0 ? (totalIncome / totalCost) * 100 : 0;

  return (
    <Link
      href={`/archive/${month.id}`}
      className={cn(
        'group relative overflow-hidden block rounded-2xl p-4 sm:p-5 shadow-sm transition-colors',
        month.isRunning
          ? 'hover:brightness-[1.03]'
          : 'bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-card-hover)]'
      )}
      style={
        month.isRunning
          ? {
              backgroundColor:
                'color-mix(in srgb, var(--color-danger, #ef4444) 10%, var(--color-bg-card))',
            }
          : undefined
      }
    >
      <WinterSnowCap />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-5">
        <div className="flex-1 min-w-0 space-y-3">
          {/* Row 1: Full Month Name + Solid Red LIVE Badge */}
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base sm:text-lg font-semibold text-[var(--color-text-main)]">
              {month.name}
            </h2>
            {month.isRunning && (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider leading-none bg-red-600 text-white">
                LIVE
              </span>
            )}
          </div>

          {/* Row 2: 3-Column Metrics (Never clips on narrow mobile screens) */}
          {loading ? (
            <p className="text-xs text-[var(--color-text-muted)]">Loading metrics</p>
          ) : error ? (
            <p className="text-xs text-[var(--color-danger-text)]">Could not load summary</p>
          ) : stats ? (
            <div className="grid grid-cols-3 gap-2 tabular-nums">
              <div>
                <p className="text-[11px] text-[var(--color-text-muted)]">Volume</p>
                <p className="text-[clamp(11.5px,3.1vw,14px)] font-semibold text-[var(--color-text-main)] mt-0.5 whitespace-nowrap">
                  {Math.round(stats.totalProduction || 0).toLocaleString()} pcs
                </p>
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  {stats.workingDays} {stats.workingDays === 1 ? 'day' : 'days'}
                </p>
              </div>

              <div className="text-center sm:text-left">
                <p className="text-[11px] text-[var(--color-text-muted)]">Recovery</p>
                <p className="text-[clamp(11.5px,3.1vw,14px)] font-semibold text-[var(--color-primary)] mt-0.5 whitespace-nowrap">
                  {recoveryPct.toFixed(1)}%
                </p>
              </div>

              <div className="text-right sm:text-left">
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  {isProfit ? 'Net profit' : 'Net loss'}
                </p>
                <p
                  className={cn(
                    'text-[clamp(11.5px,3.1vw,14px)] font-semibold mt-0.5 whitespace-nowrap',
                    isProfit
                      ? 'text-[var(--color-success-text)]'
                      : 'text-[var(--color-danger-text)]'
                  )}
                >
                  {isProfit ? '+BDT ' : '-BDT '}
                  {Math.abs(Math.round(stats.netProfit || 0)).toLocaleString()}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--color-text-muted)]">No records</p>
          )}
        </div>

        {/* SEE DETAILS CTA Button */}
        <div className="shrink-0 w-full sm:w-auto">
          <div
            className={cn(
              'flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-opacity group-hover:opacity-90',
              month.isRunning
                ? 'bg-red-600 text-white'
                : 'bg-[var(--color-primary)] text-[var(--color-on-primary,white)]'
            )}
          >
            <span>SEE DETAILS</span>
            <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
          </div>
        </div>
      </div>
    </Link>
  );
}

export default function ArchiveDirectoryPage() {
  const [months, setMonths] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;
    fetch('/api/archive')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load archives');
        return res.json();
      })
      .then((data) => {
        if (isMounted) {
          setMonths(data.months || []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setError(err.message);
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="space-y-4 sm:space-y-5">
      <header className="px-0.5 sm:px-0 text-center md:text-left">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--color-text-main)]">
          Archive
        </h1>
        <p className="text-xs sm:text-sm text-[var(--color-text-muted)] mt-0.5">
          Monthly production records
        </p>
      </header>

      <div className="flex flex-col gap-3">
        {loading ? (
          <>
            <ArchiveMonthSkeletonCard />
            <ArchiveMonthSkeletonCard />
            <ArchiveMonthSkeletonCard />
          </>
        ) : error ? (
          <div className="text-center p-6 rounded-2xl bg-[var(--color-bg-card)] text-xs sm:text-sm text-[var(--color-danger-text)]">
            Could not load archives: {error}
          </div>
        ) : months.length === 0 ? (
          <div className="text-center p-6 rounded-2xl bg-[var(--color-bg-card)] text-xs sm:text-sm text-[var(--color-text-muted)]">
            No archived months found.
          </div>
        ) : (
          months.map((month) => <ArchiveMonthCard key={month.id} month={month} />)
        )}
      </div>
    </div>
  );
}
