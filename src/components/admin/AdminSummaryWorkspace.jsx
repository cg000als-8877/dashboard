"use client";

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { format, parseISO } from 'date-fns';
import { cn } from '@/components/layout/Sidebar';
import { AdminShell } from '@/components/admin/AdminShell';
import { formatNum } from '@/lib/adminClientUtils';
import { WinterSnowCap } from '@/components/ui/WinterSnowCap';

function formatSignedNum(value) {
  const rounded = Math.round(Number(value) || 0);
  if (rounded < 0) return `-${Math.abs(rounded).toLocaleString()}`;
  return rounded.toLocaleString();
}

function formatLedgerDate(dateStr) {
  try {
    return format(parseISO(dateStr), 'd-MMM-yy');
  } catch {
    return dateStr;
  }
}

function getAllDatesForMonth(monthStr, existingDates) {
  const dateSet = new Set(existingDates);
  if (monthStr && /^\d{4}-\d{2}$/.test(monthStr)) {
    const [yearStr, monStr] = monthStr.split('-');
    const year = parseInt(yearStr, 10);
    const mon = parseInt(monStr, 10);
    const daysInMonth = new Date(year, mon, 0).getDate();
    for (let day = 1; day <= daysInMonth; day++) {
      dateSet.add(`${yearStr}-${monStr}-${String(day).padStart(2, '0')}`);
    }
  }
  return Array.from(dateSet).sort((a, b) => a.localeCompare(b));
}

function AdminSummaryContent({ selectedMonth, onSelectMonth, onUnauthorized }) {
  const [monthData, setMonthData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadCurrentMonth = useCallback(async () => {
    setError('');
    setLoading(true);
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
    } finally {
      setLoading(false);
    }
  }, [onSelectMonth, onUnauthorized]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadCurrentMonth();
    }, 0);
    return () => clearTimeout(t);
  }, [loadCurrentMonth]);

  const ledger = useMemo(() => {
    if (!monthData?.dailyProduction) return null;

    const byDate = {};
    monthData.dailyProduction.forEach((row) => {
      if (!row?.date) return;
      if (!byDate[row.date]) byDate[row.date] = [];
      byDate[row.date].push(row);
    });

    const targetMonth =
      selectedMonth && /^\d{4}-\d{2}$/.test(selectedMonth)
        ? selectedMonth
        : Object.keys(byDate)[0]?.slice(0, 7) || '';

    const allDates = getAllDatesForMonth(targetMonth, Object.keys(byDate));

    let totalCost = 0;
    let totalIncome = 0;
    let activeDays = 0;

    const rows = allDates.map((dateStr) => {
      const dayRows = byDate[dateStr] || [];
      const activeRows = dayRows.filter((r) => r.status === 'ACTIVE');

      const cost = activeRows.reduce((sum, r) => sum + (Number(r.total_cost) || 0), 0);
      const income = activeRows.reduce((sum, r) => sum + (Number(r.total_income) || 0), 0);
      const profit = income - cost;

      const roundedCost = Math.round(cost);
      const roundedIncome = Math.round(income);
      const roundedProfit = Math.round(profit);

      totalCost += roundedCost;
      totalIncome += roundedIncome;
      if (activeRows.length > 0) activeDays += 1;

      let isFriday = false;
      try {
        isFriday = parseISO(dateStr).getDay() === 5;
      } catch {}

      const isExplicitHoliday =
        activeRows.length === 0 && dayRows.some((r) => r.explicit_holiday === true);

      const noteSet = new Set();
      dayRows.forEach((r) => {
        const txt = String(r.remarks || r.note || '').trim();
        if (txt) noteSet.add(txt);
      });

      const remarks =
        noteSet.size > 0
          ? Array.from(noteSet).join(', ')
          : isExplicitHoliday && !isFriday
            ? 'Holiday'
            : '';

      return {
        date: dateStr,
        label: formatLedgerDate(dateStr),
        cost: roundedCost,
        income: roundedIncome,
        profit: roundedProfit,
        hasActivity: activeRows.length > 0,
        isHolidayRow: isFriday || isExplicitHoliday,
        remarks,
      };
    });

    const totalNet = totalIncome - totalCost;

    return {
      rows,
      totalCost,
      totalIncome,
      totalNet,
      activeDays,
    };
  }, [monthData, selectedMonth]);

  let monthTitle = selectedMonth || 'Loading';
  if (selectedMonth && /^\d{4}-\d{2}$/.test(selectedMonth)) {
    try {
      monthTitle = format(parseISO(`${selectedMonth}-01`), 'MMMM yyyy');
    } catch {}
  }

  return (
    <div className="space-y-2 sm:space-y-3">
      <div className="text-center py-0.5">
        <p className="text-[11px] sm:text-xs font-medium text-[var(--color-text-muted)]">
          Daily line costing report
        </p>
        <h1 className="text-base sm:text-xl font-semibold tracking-tight text-[var(--color-text-main)]">
          {monthTitle}
        </h1>
      </div>

      {error && (
        <div className="rounded-xl bg-[var(--color-danger)]/12 px-4 py-3 text-xs font-medium text-[var(--color-danger-text)]">
          {error}
        </div>
      )}

      {loading && !ledger && !error && (
        <div className="relative overflow-hidden rounded-xl sm:rounded-2xl bg-[var(--color-bg-card)] px-4 py-10 text-center text-xs font-medium text-[var(--color-text-muted)]">
          <WinterSnowCap seed="admin-summary-loading" />
          Loading monthly ledger
        </div>
      )}

      {ledger && (
        <div className="relative rounded-xl sm:rounded-2xl bg-[var(--color-bg-card)] overflow-hidden shadow-sm">
          <WinterSnowCap seed="admin-summary-table" />
          <table className="w-full table-fixed border-collapse text-[clamp(10px,2.7vw,13px)] leading-tight tabular-nums">
            <thead>
              <tr className="bg-[var(--color-bg-card-hover)] text-[var(--color-text-secondary)] text-[clamp(9.5px,2.5vw,12px)]">
                <th className="w-[24%] sm:w-[20%] md:w-[17%] py-2 px-2 sm:py-2.5 sm:px-4 text-left font-semibold whitespace-nowrap">
                  Date
                </th>
                <th className="w-[24%] sm:w-[25%] md:w-[20%] py-2 px-1.5 sm:py-2.5 sm:px-4 text-right font-semibold whitespace-nowrap">
                  <span className="sm:hidden">Cost</span>
                  <span className="hidden sm:inline">Total Cost (BDT)</span>
                </th>
                <th className="w-[24%] sm:w-[25%] md:w-[20%] py-2 px-1.5 sm:py-2.5 sm:px-4 text-right font-semibold whitespace-nowrap">
                  <span className="sm:hidden">Income</span>
                  <span className="hidden sm:inline">Total Income (BDT)</span>
                </th>
                <th className="w-[28%] sm:w-[30%] md:w-[23%] py-2 px-2 sm:py-2.5 sm:px-4 text-right font-semibold whitespace-nowrap">
                  <span className="sm:hidden">Profit / Loss</span>
                  <span className="hidden sm:inline">Profit / Loss (BDT)</span>
                </th>
                <th className="hidden md:table-cell md:w-[20%] py-2.5 px-4 text-left font-semibold whitespace-nowrap">
                  Remarks
                </th>
              </tr>
            </thead>
            <tbody>
              {ledger.rows.map((row, idx) => {
                const rowBg = row.isHolidayRow
                  ? 'bg-emerald-500/[0.11]'
                  : idx % 2 === 1
                    ? 'bg-[var(--color-bg-main)]/35'
                    : '';

                const profitColor =
                  !row.hasActivity && row.profit === 0
                    ? 'text-[var(--color-text-muted)]'
                    : row.profit >= 0
                      ? 'text-[var(--color-success-text)]'
                      : 'text-[var(--color-danger-text)]';

                return (
                  <tr key={row.date} className={rowBg}>
                    <td className="py-[4px] sm:py-1.5 px-2 sm:px-4 text-left font-medium text-[var(--color-text-main)] whitespace-nowrap">
                      {row.label}
                    </td>
                    <td
                      className={cn(
                        'py-[4px] sm:py-1.5 px-1.5 sm:px-4 text-right whitespace-nowrap',
                        row.hasActivity
                          ? 'font-medium text-[var(--color-text-main)]'
                          : 'text-[var(--color-text-muted)]'
                      )}
                    >
                      {formatNum(row.cost)}
                    </td>
                    <td
                      className={cn(
                        'py-[4px] sm:py-1.5 px-1.5 sm:px-4 text-right whitespace-nowrap',
                        row.hasActivity
                          ? 'font-medium text-[var(--color-text-main)]'
                          : 'text-[var(--color-text-muted)]'
                      )}
                    >
                      {formatNum(row.income)}
                    </td>
                    <td
                      className={cn(
                        'py-[4px] sm:py-1.5 px-2 sm:px-4 text-right whitespace-nowrap',
                        row.hasActivity ? 'font-semibold' : 'font-normal',
                        profitColor
                      )}
                    >
                      {formatSignedNum(row.profit)}
                    </td>
                    <td className="hidden md:table-cell py-1.5 px-4 text-left text-[var(--color-text-muted)] truncate">
                      {row.remarks}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td className="py-2 sm:py-2.5 px-2 sm:px-4 text-left font-semibold bg-[var(--color-bg-card-hover)] text-[var(--color-text-main)] whitespace-nowrap">
                  Total
                </td>
                <td className="py-2 sm:py-2.5 px-1.5 sm:px-4 text-right font-semibold bg-[var(--color-warning)]/18 text-[var(--color-warning-text,var(--color-warning))] whitespace-nowrap">
                  {formatNum(ledger.totalCost)}
                </td>
                <td className="py-2 sm:py-2.5 px-1.5 sm:px-4 text-right font-semibold bg-[var(--color-primary)]/18 text-[var(--color-primary)] whitespace-nowrap">
                  {formatNum(ledger.totalIncome)}
                </td>
                <td
                  className={cn(
                    'py-2 sm:py-2.5 px-2 sm:px-4 text-right font-semibold whitespace-nowrap',
                    ledger.totalNet >= 0
                      ? 'bg-[var(--color-success)]/20 text-[var(--color-success-text)]'
                      : 'bg-[var(--color-danger)]/20 text-[var(--color-danger-text)]'
                  )}
                >
                  {formatSignedNum(ledger.totalNet)}
                </td>
                <td className="hidden md:table-cell py-2.5 px-4 text-left text-xs font-medium bg-[var(--color-bg-card-hover)] text-[var(--color-text-muted)] whitespace-nowrap">
                  {ledger.activeDays} {ledger.activeDays === 1 ? 'active day' : 'active days'}
                </td>
              </tr>
            </tfoot>
          </table>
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
