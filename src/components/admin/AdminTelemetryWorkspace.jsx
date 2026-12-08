"use client";

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'next/navigation';
import { format, parseISO } from 'date-fns';
import { X, Check, Pencil, Trash2 } from 'lucide-react';
import { cn } from '@/components/layout/Sidebar';
import { clearKpiClientCache } from '@/utils/useKpiData';
import { LINE_IDS, computeLineRecord } from '@/lib/lineFormula';
import { AdminShell } from '@/components/admin/AdminShell';
import { LineInputBox } from '@/components/admin/LineInputBox';
import { WinterSnowCap } from '@/components/ui/WinterSnowCap';
import {
  createBlankLineDraft,
  recordToDraft,
  formatMoney,
  formatNum,
} from '@/lib/adminClientUtils';

function toTitleCase(str) {
  if (!str) return '';
  return String(str)
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function AdminTelemetryContent({ onSelectMonth, onUnauthorized }) {
  const searchParams = useSearchParams();
  const initialLine = (searchParams.get('line') || 'A').toUpperCase();

  const [activeLineId, setActiveLineId] = useState(
    LINE_IDS.includes(initialLine) ? initialLine : 'A'
  );
  const [monthData, setMonthData] = useState(null);
  const [error, setError] = useState('');

  const [editingDate, setEditingDate] = useState(null);
  const [editingDraft, setEditingDraft] = useState(() => createBlankLineDraft('A'));
  const [savingDay, setSavingDay] = useState(false);
  const [deletingDate, setDeletingDate] = useState(null);
  const [saveBanner, setSaveBanner] = useState('');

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
      if (!res.ok) throw new Error(json?.error || 'Failed to load line data');
      const activeMonth = json.month || json.runningMonth;
      if (activeMonth) onSelectMonth(activeMonth);
      setMonthData(json.monthData);
    } catch (err) {
      setError(err.message || 'Could not load line data.');
    }
  }, [onSelectMonth, onUnauthorized]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadCurrentMonth();
    }, 0);
    return () => clearTimeout(t);
  }, [loadCurrentMonth]);

  const lineSummary = useMemo(() => {
    if (!monthData?.dailyProduction) return null;
    const allLineRows = monthData.dailyProduction
      .filter((r) => r.line_id === activeLineId)
      .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

    const rows = allLineRows.filter(
      (r) => r.status === 'ACTIVE' || r.explicit_holiday === true
    );

    const activeRows = rows.filter((r) => r.status === 'ACTIVE');
    const totalProd = activeRows.reduce((s, r) => s + (r.production_qty || 0), 0);
    const totalCost = activeRows.reduce((s, r) => s + (r.total_cost || 0), 0);
    const totalIncome = activeRows.reduce((s, r) => s + (r.total_income || 0), 0);
    const totalNet = Math.round(totalIncome - totalCost);

    const items = Array.from(
      new Set(
        activeRows
          .map((r) => toTitleCase(String(r.item || '').trim()))
          .filter(Boolean)
      )
    );

    return {
      rows,
      activeDays: activeRows.length,
      totalProd: Math.round(totalProd),
      totalCost: Math.round(totalCost),
      totalIncome: Math.round(totalIncome),
      totalNet,
      items,
    };
  }, [monthData, activeLineId]);

  const liveModalCalc = useMemo(() => {
    if (!editingDate) return null;
    return computeLineRecord(editingDate, activeLineId, editingDraft);
  }, [editingDate, activeLineId, editingDraft]);

  const openEditModal = (row) => {
    setSaveBanner('');
    setEditingDate(row.date);
    setEditingDraft(recordToDraft(activeLineId, row));
  };

  const handleSaveSingleDay = async () => {
    if (!editingDate) return;
    setSavingDay(true);
    setError('');
    try {
      const res = await fetch('/api/admin/daily', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: editingDate,
          lineId: activeLineId,
          entry: {
            status: editingDraft.status,
            explicit_holiday: editingDraft.status === 'HOLIDAY',
            style: editingDraft.style,
            item: editingDraft.item,
            factory_workers: Number(editingDraft.factory_workers) || 0,
            contact_op: Number(editingDraft.contact_op) || 0,
            per_head_cost: Number(editingDraft.per_head_cost) || 0,
            production_qty: Number(editingDraft.production_qty) || 0,
            cm_per_dzn: Number(editingDraft.cm_per_dzn) || 0,
          },
        }),
      });

      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }

      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Failed to update day');

      if (json?.monthData) {
        setMonthData(json.monthData);
      }
      clearKpiClientCache();
      if (json?.sheetSync?.synced === false) {
        setError(
          `Saved Line ${activeLineId} for ${editingDate}, but Google Sheet sync failed: ${json.sheetSync.error || json.sheetSync.reason || 'unknown error'}`
        );
      } else {
        setSaveBanner(
          `Updated Line ${activeLineId} for ${editingDate}${json?.sheetSync?.synced ? ' & synced to Sheet' : ''}`
        );
      }
      setEditingDate(null);
    } catch (err) {
      setError(err.message || 'Update failed.');
    } finally {
      setSavingDay(false);
    }
  };

  const handleDeleteSingleDay = async (targetDate) => {
    if (!targetDate || deletingDate) return;
    setDeletingDate(targetDate);
    setError('');
    setSaveBanner('');
    try {
      const res = await fetch('/api/admin/daily', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: targetDate,
          lineId: activeLineId,
        }),
      });

      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }

      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Failed to delete day data');

      if (json?.monthData) {
        setMonthData(json.monthData);
      }
      clearKpiClientCache();
      if (json?.sheetSync?.synced === false) {
        setError(
          `Deleted Line ${activeLineId} for ${targetDate}, but Google Sheet sync failed: ${json.sheetSync.error || json.sheetSync.reason || 'unknown error'}`
        );
      } else {
        setSaveBanner(
          `Deleted Line ${activeLineId} entry for ${targetDate}${json?.sheetSync?.synced ? ' & synced to Sheet' : ''}`
        );
      }
      if (editingDate === targetDate) {
        setEditingDate(null);
      }
    } catch (err) {
      setError(err.message || 'Delete failed.');
    } finally {
      setDeletingDate(null);
    }
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* 4 Side-by-Side Line Pills */}
      <div className="grid grid-cols-4 gap-1.5">
        {LINE_IDS.map((id, idx) => {
          const isSelected = activeLineId === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveLineId(id)}
              className={cn(
                'relative overflow-hidden h-9 px-1.5 rounded-xl flex items-center justify-center transition-colors cursor-pointer min-w-0',
                isSelected
                  ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-sm'
                  : 'bg-[var(--color-bg-card)]/90 hover:bg-[var(--color-bg-card-hover)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]'
              )}
            >
              <WinterSnowCap size="tab" seed={`telemetry-line-${id}`} variant={idx % 5} />
              <span className="text-xs font-semibold whitespace-nowrap">Line {id}</span>
            </button>
          );
        })}
      </div>

      {saveBanner && (
        <div className="px-3.5 py-2 rounded-xl bg-[var(--color-success)]/15 text-[var(--color-success-text)] text-xs font-medium">
          {saveBanner}
        </div>
      )}
      {error && (
        <div className="px-3.5 py-2 rounded-xl bg-[var(--color-danger)]/15 text-[var(--color-danger-text)] text-xs font-medium">
          {error}
        </div>
      )}

      {lineSummary && (
        <>
          {/* Unified Theme-Tinted Line Summary Card (Distinct from day cards below) */}
          <div
            className="relative overflow-hidden rounded-2xl p-4 shadow-sm space-y-3"
            style={{
              backgroundColor:
                'color-mix(in srgb, var(--color-primary) 13%, var(--color-bg-card))',
            }}
          >
            <WinterSnowCap seed={`telemetry-summary-${activeLineId}`} />
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2 min-w-0">
                <span className="text-sm font-semibold text-[var(--color-text-main)]">
                  Line {activeLineId}
                </span>
                <span className="text-xs font-medium text-[var(--color-primary)] truncate">
                  {lineSummary.items.join(', ') || 'No item'}
                </span>
              </div>
              <span className="text-xs text-[var(--color-text-secondary)]">
                {lineSummary.activeDays} {lineSummary.activeDays === 1 ? 'day' : 'days'} active
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <p className="text-[11px] font-medium text-[var(--color-text-secondary)]">
                  Production
                </p>
                <p className="text-base font-semibold tabular-nums text-[var(--color-text-main)] mt-0.5">
                  {formatNum(lineSummary.totalProd)}{' '}
                  <span className="text-xs font-normal text-[var(--color-text-secondary)]">
                    pcs
                  </span>
                </p>
              </div>

              <div>
                <p className="text-[11px] font-medium text-[var(--color-text-secondary)]">
                  Total cost
                </p>
                <p className="text-base font-semibold tabular-nums text-[var(--color-text-main)] mt-0.5">
                  {formatNum(lineSummary.totalCost)}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-medium text-[var(--color-text-secondary)]">
                  Total income
                </p>
                <p className="text-base font-semibold tabular-nums text-[var(--color-primary)] mt-0.5">
                  {formatNum(lineSummary.totalIncome)}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-medium text-[var(--color-text-secondary)]">
                  {lineSummary.totalNet >= 0 ? 'Net profit' : 'Net loss'}
                </p>
                <p
                  className={cn(
                    'text-base font-semibold tabular-nums mt-0.5',
                    lineSummary.totalNet >= 0
                      ? 'text-[var(--color-success-text)]'
                      : 'text-[var(--color-danger-text)]'
                  )}
                >
                  {formatNum(lineSummary.totalNet)}
                </p>
              </div>
            </div>
          </div>

          {/* Mobile Cards View (Tap Any Day to Edit) */}
          <div className="md:hidden space-y-2.5">
            <p className="text-center text-xs font-medium text-[var(--color-text-muted)] px-1">
              {lineSummary.rows.length > 0
                ? `Tap a day to edit Line ${activeLineId}`
                : `No days entered for Line ${activeLineId} yet`}
            </p>

            {lineSummary.rows.length === 0 && (
              <div className="rounded-2xl bg-[var(--color-bg-card)] p-6 text-center shadow-sm">
                <p className="text-xs font-medium text-[var(--color-text-muted)]">
                  No production entries recorded for Line {activeLineId} yet.
                </p>
              </div>
            )}

            {lineSummary.rows.map((row) => {
              const isHol = row.status !== 'ACTIVE';
              let prettyDate = row.date;
              try {
                prettyDate = format(parseISO(row.date), 'dd MMM, EEE');
              } catch {}

              if (isHol) {
                return (
                  <div
                    key={row.date}
                    role="button"
                    tabIndex={0}
                    onClick={() => openEditModal(row)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openEditModal(row);
                      }
                    }}
                    className="relative overflow-hidden w-full px-3.5 py-2.5 rounded-xl bg-emerald-500/[0.08] flex items-center justify-between text-left cursor-pointer transition-colors"
                  >
                    <WinterSnowCap seed={`telemetry-hol-${activeLineId}-${row.date}`} />
                    <span className="text-xs font-medium text-[var(--color-text-main)]">
                      {prettyDate}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs font-medium text-[var(--color-text-muted)] mr-1">
                        Holiday
                      </span>
                      <span className="w-7 h-7 rounded-lg bg-[var(--color-bg-card)]/80 flex items-center justify-center text-[var(--color-text-secondary)]">
                        <Pencil size={12} />
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteSingleDay(row.date);
                        }}
                        disabled={deletingDate === row.date}
                        aria-label={`Delete ${prettyDate}`}
                        title="Delete day data"
                        className="w-7 h-7 rounded-lg bg-[var(--color-danger)]/14 hover:bg-[var(--color-danger)]/22 text-[var(--color-danger-text)] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              }

              const isProfit = (row.net_profit || 0) >= 0;
              const mp = row.factory_workers ?? row.worker_count ?? 0;
              const op = Number(row.contact_op) || 0;
              const itemText = toTitleCase(row.item || '') || '-';
              const styleText = row.style && row.style !== '-' ? row.style : '';

              return (
                <div
                  key={row.date}
                  role="button"
                  tabIndex={0}
                  onClick={() => openEditModal(row)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openEditModal(row);
                    }
                  }}
                  className="group relative overflow-hidden w-full text-left bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-card-hover)] rounded-2xl p-3.5 shadow-sm transition-colors cursor-pointer space-y-2.5"
                >
                  <WinterSnowCap seed={`telemetry-row-${row.date}`} />
                  {/* Header: Date, Net Profit/Loss, Edit & Delete */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[var(--color-surface)] text-xs font-medium text-[var(--color-primary)] whitespace-nowrap">
                      {prettyDate}
                    </span>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={cn(
                          'text-xs font-semibold tabular-nums whitespace-nowrap',
                          isProfit
                            ? 'text-[var(--color-success-text)]'
                            : 'text-[var(--color-danger-text)]'
                        )}
                      >
                        {formatMoney(row.net_profit)}
                      </span>
                      <span className="w-7 h-7 rounded-lg bg-[var(--color-surface)] group-hover:text-[var(--color-primary)] text-[var(--color-text-muted)] flex items-center justify-center transition-colors">
                        <Pencil size={12} />
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteSingleDay(row.date);
                        }}
                        disabled={deletingDate === row.date}
                        aria-label={`Delete ${prettyDate}`}
                        title="Delete day data"
                        className="w-7 h-7 rounded-lg bg-[var(--color-danger)]/14 hover:bg-[var(--color-danger)]/22 text-[var(--color-danger-text)] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>

                  {/* Full-width Item & Optional Style Row */}
                  <div className="flex items-baseline justify-between gap-2 px-0.5">
                    <span className="text-xs font-semibold text-[var(--color-text-main)]">
                      {itemText}
                    </span>
                    {styleText && (
                      <span className="text-[11px] text-[var(--color-text-muted)] shrink-0">
                        {styleText}
                      </span>
                    )}
                  </div>

                  {/* Clean Open 3x2 Stat Grid (No nested mini cards) */}
                  <div className="grid grid-cols-3 gap-x-3 gap-y-2.5 px-0.5">
                    <div>
                      <p className="text-[11px] text-[var(--color-text-muted)]">Production</p>
                      <p className="text-xs font-semibold tabular-nums text-[var(--color-text-main)] mt-0.5">
                        {formatNum(row.production_qty)}{' '}
                        <span className="font-normal text-[var(--color-text-muted)]">pcs</span>
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] text-[var(--color-text-muted)]">Cost</p>
                      <p className="text-xs font-semibold tabular-nums text-[var(--color-text-main)] mt-0.5">
                        {formatNum(row.total_cost)}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] text-[var(--color-text-muted)]">Income</p>
                      <p className="text-xs font-semibold tabular-nums text-[var(--color-primary)] mt-0.5">
                        {formatNum(row.total_income)}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] text-[var(--color-text-muted)]">Man power</p>
                      <p className="text-xs font-semibold tabular-nums text-[var(--color-text-main)] mt-0.5">
                        {mp}
                        {op > 0 ? ` +${op}` : ''}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] text-[var(--color-text-muted)]">Per head</p>
                      <p className="text-xs font-semibold tabular-nums text-[var(--color-text-main)] mt-0.5">
                        {formatNum(row.per_head_cost)}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] text-[var(--color-text-muted)]">CM / dzn</p>
                      <p className="text-xs font-semibold tabular-nums text-[var(--color-text-main)] mt-0.5">
                        {formatNum(row.cm_per_dzn)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block relative rounded-2xl bg-[var(--color-bg-card)] overflow-hidden shadow-sm">
            <WinterSnowCap seed={`telemetry-table-${activeLineId}`} />
            <div className="flex items-center justify-between px-4 py-3">
              <p className="text-xs font-medium text-[var(--color-text-muted)]">
                Click any row to edit Line {activeLineId}
              </p>
              <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                {lineSummary.rows.length} {lineSummary.rows.length === 1 ? 'day' : 'days'}
              </span>
            </div>

            <div className="overflow-x-auto">
              {lineSummary.rows.length === 0 ? (
                <p className="py-8 text-center text-xs font-medium text-[var(--color-text-muted)]">
                  No production entries recorded for Line {activeLineId} yet.
                </p>
              ) : (
                <table className="w-full text-left border-collapse text-xs tabular-nums">
                  <thead>
                    <tr className="bg-[var(--color-bg-card-hover)] text-[var(--color-text-secondary)]">
                      <th className="py-2.5 px-3 font-semibold">Date</th>
                      <th className="py-2.5 px-3 font-semibold">Style</th>
                      <th className="py-2.5 px-3 font-semibold">Item</th>
                      <th className="py-2.5 px-3 text-right font-semibold">MP</th>
                      <th className="py-2.5 px-3 text-right font-semibold">OP</th>
                      <th className="py-2.5 px-3 text-right font-semibold">Per head</th>
                      <th className="py-2.5 px-3 text-right font-semibold">Cost</th>
                      <th className="py-2.5 px-3 text-right font-semibold">Prod</th>
                      <th className="py-2.5 px-3 text-right font-semibold">Dzn</th>
                      <th className="py-2.5 px-3 text-right font-semibold">CM</th>
                      <th className="py-2.5 px-3 text-right font-semibold">Income</th>
                      <th className="py-2.5 px-3 text-right font-semibold">Net</th>
                      <th className="py-2.5 px-3 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lineSummary.rows.map((row, idx) => {
                      const isHol = row.status !== 'ACTIVE';
                      const isProfit = (row.net_profit || 0) >= 0;
                      const stripeBg = idx % 2 === 1 ? 'bg-[var(--color-bg-main)]/35' : '';

                      if (isHol) {
                        return (
                          <tr
                            key={row.date}
                            onClick={() => openEditModal(row)}
                            className="cursor-pointer bg-emerald-500/[0.08] transition-colors"
                          >
                            <td className="py-2 px-3 font-medium text-[var(--color-text-main)] whitespace-nowrap">
                              {row.date}
                            </td>
                            <td colSpan={11} className="py-2 px-3 text-[var(--color-text-muted)]">
                              Holiday — click to edit
                            </td>
                            <td className="py-2 px-3 text-right">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteSingleDay(row.date);
                                }}
                                disabled={deletingDate === row.date}
                                aria-label={`Delete ${row.date}`}
                                title="Delete day data"
                                className="w-7 h-7 rounded-lg bg-[var(--color-danger)]/14 hover:bg-[var(--color-danger)]/22 text-[var(--color-danger-text)] inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 size={13} />
                              </button>
                            </td>
                          </tr>
                        );
                      }

                      return (
                        <tr
                          key={row.date}
                          onClick={() => openEditModal(row)}
                          className={cn(
                            'cursor-pointer hover:bg-[var(--color-bg-card-hover)]/60 transition-colors',
                            stripeBg
                          )}
                        >
                          <td className="py-2 px-3 font-medium text-[var(--color-primary)] whitespace-nowrap">
                            {row.date}
                          </td>
                          <td className="py-2 px-3 text-[var(--color-text-secondary)]">
                            {row.style || '-'}
                          </td>
                          <td className="py-2 px-3 font-medium text-[var(--color-text-main)]">
                            {toTitleCase(row.item || '') || '-'}
                          </td>
                          <td className="py-2 px-3 text-right">
                            {row.factory_workers ?? row.worker_count ?? 0}
                          </td>
                          <td className="py-2 px-3 text-right">{row.contact_op ?? 0}</td>
                          <td className="py-2 px-3 text-right">{formatNum(row.per_head_cost)}</td>
                          <td className="py-2 px-3 text-right">{formatNum(row.total_cost)}</td>
                          <td className="py-2 px-3 text-right font-semibold">
                            {formatNum(row.production_qty)}
                          </td>
                          <td className="py-2 px-3 text-right">
                            {(row.production_dzn || 0).toFixed(2)}
                          </td>
                          <td className="py-2 px-3 text-right">{formatNum(row.cm_per_dzn)}</td>
                          <td className="py-2 px-3 text-right font-semibold text-[var(--color-success-text)]">
                            {formatNum(row.total_income)}
                          </td>
                          <td
                            className={cn(
                              'py-2 px-3 text-right font-semibold',
                              isProfit
                                ? 'text-[var(--color-success-text)]'
                                : 'text-[var(--color-danger-text)]'
                            )}
                          >
                            {formatNum(row.net_profit)}
                          </td>
                          <td className="py-2 px-3 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteSingleDay(row.date);
                              }}
                              disabled={deletingDate === row.date}
                              aria-label={`Delete ${row.date}`}
                              title="Delete day data"
                              className="w-7 h-7 rounded-lg bg-[var(--color-danger)]/14 hover:bg-[var(--color-danger)]/22 text-[var(--color-danger-text)] inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}

      {/* Click-to-Edit Day Modal */}
      {editingDate &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
            onClick={() => setEditingDate(null)}
          >
            <div
              className="w-full max-w-lg bg-[var(--color-bg-card)] rounded-2xl p-4 sm:p-5 shadow-2xl max-h-[calc(100dvh-24px)] overflow-y-auto space-y-3.5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-semibold text-[var(--color-text-main)]">
                  Line {activeLineId},{' '}
                  {(() => {
                    try {
                      return format(parseISO(editingDate), 'dd MMM yyyy');
                    } catch {
                      return editingDate;
                    }
                  })()}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingDate(null)}
                  aria-label="Close editor"
                  className="w-8 h-8 rounded-xl bg-[var(--color-surface)] hover:bg-[var(--color-surface-hover)] flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] cursor-pointer transition-colors"
                >
                  <X size={15} />
                </button>
              </div>

              <LineInputBox
                lineId={activeLineId}
                draft={editingDraft}
                calc={liveModalCalc}
                onChangeField={(field, val) =>
                  setEditingDraft((prev) => ({ ...prev, status: 'ACTIVE', [field]: val }))
                }
              />

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleDeleteSingleDay(editingDate)}
                  disabled={deletingDate === editingDate || savingDay}
                  aria-label="Delete day data"
                  title="Delete day data"
                  className="h-10 px-4 rounded-xl bg-[var(--color-danger)]/14 hover:bg-[var(--color-danger)]/22 text-[var(--color-danger-text)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap transition-colors"
                >
                  <Trash2 size={14} />
                  <span>{deletingDate === editingDate ? 'Deleting...' : 'Delete'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveSingleDay}
                  disabled={savingDay || deletingDate === editingDate}
                  className="flex-1 h-10 px-5 rounded-xl bg-[var(--color-primary)] text-[var(--color-on-primary)] font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90 disabled:opacity-60 whitespace-nowrap transition-opacity"
                >
                  <Check size={15} />
                  <span>{savingDay ? 'Saving...' : 'Save changes'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

export function AdminTelemetryWorkspace() {
  const [selectedMonth, setSelectedMonth] = useState('');
  return (
    <AdminShell selectedMonth={selectedMonth}>
      {({ onUnauthorized }) => (
        <AdminTelemetryContent
          onSelectMonth={setSelectedMonth}
          onUnauthorized={onUnauthorized}
        />
      )}
    </AdminShell>
  );
}
