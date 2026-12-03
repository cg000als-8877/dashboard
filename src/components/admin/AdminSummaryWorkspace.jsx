"use client";

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { format, parseISO } from 'date-fns';
import { cn } from '@/components/layout/Sidebar';
import { Card } from '@/components/ui/Card';
import { CostRecoveryPie } from '@/components/dashboard/CostRecoveryPie';
import { createKpiEngine } from '@/utils/kpiEngine';
import { AdminShell } from '@/components/admin/AdminShell';
import { DEFAULT_LINES } from '@/lib/lineFormula';
import { formatMoney, formatNum } from '@/lib/adminClientUtils';

function AdminSummaryContent({ selectedMonth, onSelectMonth, onUnauthorized }) {
  const [monthData, setMonthData] = useState(null);
  const [error, setError] = useState('');

  const loadCurrentMonth = useCallback(async () => {
    setError('');
    try {
      const res = await fetch(`/api/admin/daily?_t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Failed to load summary');
      const activeMonth = json.month || json.runningMonth;
      if (activeMonth) onSelectMonth(activeMonth);
      setMonthData(json.monthData);
    } catch (err) {
      setError(err.message || 'Could not load summary.');
    }
  }, [onSelectMonth, onUnauthorized]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadCurrentMonth();
    }, 0);
    return () => clearTimeout(t);
  }, [loadCurrentMonth]);

  const summary = useMemo(() => {
    if (!monthData?.dailyProduction) return null;
    const engine = createKpiEngine({
      lines: monthData.lines || DEFAULT_LINES,
      dailyProduction: monthData.dailyProduction,
    });
    const stats = engine.getOverallStats();
    const linesPerf = engine.getLinePerformance();

    const recoveryPct =
      stats.totalCost > 0 ? Math.min(Math.round((stats.totalIncome / stats.totalCost) * 100), 999) : 0;

    return {
      stats,
      linesPerf,
      recoveryPct,
      isProfitable: stats.netProfit >= 0,
    };
  }, [monthData]);

  let monthTitle = selectedMonth || 'Loading...';
  if (selectedMonth && /^\d{4}-\d{2}$/.test(selectedMonth)) {
    try {
      monthTitle = format(parseISO(`${selectedMonth}-01`), 'MMMM yyyy');
    } catch {}
  }

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Centered Card-Free Month Header */}
      <div className="text-center py-1">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-primary)]">
          OVERALL REPORT & HOME SUMMARY
        </p>
        <h1 className="text-lg sm:text-xl font-black tracking-tight text-[var(--color-text-main)] mt-0.5">
          {monthTitle}
        </h1>
      </div>

      {error && (
        <Card className="p-4 text-xs font-semibold text-[var(--color-danger-text)]">{error}</Card>
      )}

      {summary && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 items-stretch">
            {/* Left Metrics Column */}
            <div className="lg:col-span-5 flex flex-col gap-3">
              <Card
                className={cn(
                  'p-4 sm:p-5',
                  summary.isProfitable
                    ? 'bg-gradient-to-br from-emerald-500/12 via-[var(--color-bg-card)] to-[var(--color-bg-card)]'
                    : 'bg-gradient-to-br from-red-500/12 via-[var(--color-bg-card)] to-[var(--color-bg-card)]'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-text-secondary)]">
                    {summary.isProfitable ? 'NET PROFIT' : 'NET LOSS'}
                  </p>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    {summary.stats.workingDays} {summary.stats.workingDays === 1 ? 'DAY' : 'DAYS'}
                  </span>
                </div>
                <p
                  className={cn(
                    'text-2xl sm:text-3xl md:text-4xl font-black tracking-tight tabular-nums mt-1.5',
                    summary.isProfitable ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'
                  )}
                >
                  {formatMoney(summary.stats.netProfit)}
                </p>
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--color-text-secondary)] mt-3 pt-2 bg-black/5 dark:bg-white/4 px-3 py-2 rounded-xl">
                  <span>Average daily {summary.isProfitable ? 'profit' : 'loss'}</span>
                  <span
                    className={cn(
                      'font-black tabular-nums',
                      summary.isProfitable ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'
                    )}
                  >
                    {formatMoney(summary.stats.averageDailyProfit)} / day
                  </span>
                </div>
              </Card>

              <div className="grid grid-cols-2 gap-3">
                <Card className="p-3.5 sm:p-4">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-text-secondary)]">
                    Total Income
                  </p>
                  <p className="text-lg sm:text-2xl font-black tabular-nums text-[var(--color-success)] mt-1">
                    {formatMoney(summary.stats.totalIncome)}
                  </p>
                  <p className="text-[10px] font-medium text-[var(--color-text-muted)] mt-1">
                    {formatNum(summary.stats.totalProduction)} pcs
                  </p>
                </Card>

                <Card className="p-3.5 sm:p-4">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-text-secondary)]">
                    Total Cost
                  </p>
                  <p className="text-lg sm:text-2xl font-black tabular-nums text-[var(--color-text-main)] mt-1">
                    {formatMoney(summary.stats.totalCost)}
                  </p>
                  <p className="text-[10px] font-medium text-[var(--color-text-muted)] mt-1">
                    {summary.recoveryPct}% recovered
                  </p>
                </Card>
              </div>
            </div>

            {/* Center: Liquid Recovery Jars */}
            <div className="lg:col-span-4 flex items-center justify-center p-2">
              <CostRecoveryPie
                percentage={summary.recoveryPct}
                isProfitable={summary.isProfitable}
                totalIncome={summary.stats.totalIncome}
                totalCost={summary.stats.totalCost}
                netProfit={summary.stats.netProfit}
                hideFooter={true}
              />
            </div>

            {/* Right: 4 Lines Breakdown */}
            <Card className="lg:col-span-3 p-3.5 sm:p-4">
              <div className="flex items-baseline justify-between mb-2.5">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-text-secondary)]">
                  Production Lines
                </p>
                <p className="text-xs font-black text-[var(--color-text-main)]">
                  {summary.stats.activeLinesCount} of {summary.stats.totalLinesCount}{' '}
                  <span className="text-[var(--color-success)] text-[10px] uppercase">Active</span>
                </p>
              </div>

              <div className="space-y-2">
                {summary.linesPerf.map((line) => {
                  const isActive = line.daysActive > 0;
                  const isLineProfit = line.netProfit >= 0;
                  return (
                    <Link
                      key={line.id}
                      href={`/admin/telemetry?line=${line.id}&month=${selectedMonth}`}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[var(--color-surface)]/80 hover:bg-[var(--color-surface)] transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-7 h-7 rounded-lg bg-[var(--color-bg-card)] flex items-center justify-center text-xs font-black text-[var(--color-primary)] shrink-0">
                          {line.id}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[var(--color-text-main)] truncate">
                            {line.name}
                          </p>
                          <p className="text-[10px] text-[var(--color-text-muted)] truncate">
                            {isActive ? line.item || 'Active' : 'Off'}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-black tabular-nums text-[var(--color-text-main)]">
                          {formatNum(line.totalProduction)} PCS
                        </p>
                        <p
                          className={cn(
                            'text-[10px] font-bold tabular-nums',
                            !isActive
                              ? 'text-[var(--color-text-muted)]'
                              : isLineProfit
                                ? 'text-[var(--color-success)]'
                                : 'text-[var(--color-danger)]'
                          )}
                        >
                          {isActive ? formatMoney(line.netProfit) : 'Off'}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </Card>
          </div>
      )}
    </div>
  );
}

export function AdminSummaryWorkspace() {
  const [selectedMonth, setSelectedMonth] = useState('');
  return (
    <AdminShell selectedMonth={selectedMonth}>
      {({ onUnauthorized }) => (
        <AdminSummaryContent
          selectedMonth={selectedMonth}
          onSelectMonth={setSelectedMonth}
          onUnauthorized={onUnauthorized}
        />
      )}
    </AdminShell>
  );
}
