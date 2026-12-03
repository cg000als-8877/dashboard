"use client";

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'next/navigation';
import { format, parseISO } from 'date-fns';
import { X, Check, Pencil, Trash2 } from 'lucide-react';
import { cn } from '@/components/layout/Sidebar';
import { Card } from '@/components/ui/Card';
import { clearKpiClientCache } from '@/utils/useKpiData';
import { LINE_IDS, computeLineRecord } from '@/lib/lineFormula';
import { AdminShell } from '@/components/admin/AdminShell';
import { LineInputBox } from '@/components/admin/LineInputBox';
import {
  createBlankLineDraft,
  recordToDraft,
  formatMoney,
  formatNum,
} from '@/lib/adminClientUtils';

function AdminTelemetryContent({ onSelectMonth, onUnauthorized }) {
  const searchParams = useSearchParams();
  const initialLine = (searchParams.get('line') || 'A').toUpperCase();

  const [activeLineId, setActiveLineId] = useState(
    LINE_IDS.includes(initialLine) ? initialLine : 'A'
  );
  const [monthData, setMonthData] = useState(null);
  const [error, setError] = useState('');

  // Modal state for clicking any day row to edit inputs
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
      if (!res.ok) throw new Error(json?.error || 'Failed to load line telemetry');
      const activeMonth = json.month || json.runningMonth;
      if (activeMonth) onSelectMonth(activeMonth);
      setMonthData(json.monthData);
    } catch (err) {
      setError(err.message || 'Could not load line telemetry.');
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

    // Show only entered active days or explicit holidays
    const rows = allLineRows.filter(
      (r) => r.status === 'ACTIVE' || r.explicit_holiday === true
    );

    const activeRows = rows.filter((r) => r.status === 'ACTIVE');
    const totalProd = activeRows.reduce((s, r) => s + (r.production_qty || 0), 0);
    const totalCost = activeRows.reduce((s, r) => s + (r.total_cost || 0), 0);
    const totalIncome = activeRows.reduce((s, r) => s + (r.total_income || 0), 0);
    const totalNet = Math.round(totalIncome - totalCost);

    const items = Array.from(
      new Set(activeRows.map((r) => String(r.item || '').trim().toUpperCase()).filter(Boolean))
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
      setSaveBanner(`Updated LINE ${activeLineId} for ${editingDate}`);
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
      setSaveBanner(`Deleted LINE ${activeLineId} data for ${targetDate}`);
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
      {/* Card-Free 4 Side-by-Side Line Pills */}
      <div className="grid grid-cols-4 gap-1.5">
        {LINE_IDS.map((id) => {
          const isSelected = activeLineId === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveLineId(id)}
              className={cn(
                'h-9 px-1.5 rounded-xl flex items-center justify-center transition-all cursor-pointer min-w-0 active:scale-95',
                isSelected
                  ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-sm'
                  : 'bg-[var(--color-bg-card)]/90 hover:bg-[var(--color-bg-card-hover)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]'
              )}
            >
              <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wider whitespace-nowrap">
                LINE {id}
              </span>
            </button>
          );
        })}
      </div>

      {saveBanner && (
        <div className="px-3 py-2 rounded-xl bg-[var(--color-success)]/15 text-[var(--color-success)] text-xs font-semibold">
          {saveBanner}
        </div>
      )}
      {error && (
        <div className="px-3 py-2 rounded-xl bg-[var(--color-danger)]/15 text-[var(--color-danger-text)] text-xs font-semibold">
          {error}
        </div>
      )}

      {lineSummary && (
        <>
          {/* Line Header Summary Cards (Matching Frontend LineDetailsContent) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            <Card className="p-3">
              <p className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                Days Active
              </p>
              <p className="text-sm sm:text-base font-black text-[var(--color-text-main)] mt-0.5">
                {lineSummary.activeDays} Days
              </p>
            </Card>

            <Card className="p-3">
              <p className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                Net Profit/Loss
              </p>
              <p
                className={cn(
                  'text-sm sm:text-base font-black tabular-nums mt-0.5',
                  lineSummary.totalNet >= 0
                    ? 'text-[var(--color-success)]'
                    : 'text-[var(--color-danger)]'
                )}
              >
                {formatNum(lineSummary.totalNet)}
              </p>
            </Card>

            <Card className="p-3">
              <p className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                Production
              </p>
              <p className="text-sm sm:text-base font-black tabular-nums text-[var(--color-text-main)] mt-0.5">
                {formatNum(lineSummary.totalProd)}
              </p>
            </Card>

            <Card className="p-3">
              <p className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                Total Cost
              </p>
              <p className="text-sm sm:text-base font-black tabular-nums text-[var(--color-text-main)] mt-0.5">
                {formatNum(lineSummary.totalCost)}
              </p>
            </Card>

            <Card className="p-3">
              <p className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                Total Income
              </p>
              <p className="text-sm sm:text-base font-black tabular-nums text-[var(--color-primary)] mt-0.5">
                {formatNum(lineSummary.totalIncome)}
              </p>
            </Card>

            <Card className="p-3">
              <p className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                Item
              </p>
              <p className="text-xs sm:text-sm font-bold text-[var(--color-primary)] mt-0.5 truncate">
                {lineSummary.items.join(', ') || 'None'}
              </p>
            </Card>
          </div>

          {/* Mobile Cards View (Tap Any Day to Edit) */}
          <div className="md:hidden space-y-2">
            <p className="text-center text-[10px] font-bold uppercase tracking-widest text-[var(--color-text-muted)] px-1">
              {lineSummary.rows.length > 0
                ? `Tap any day to edit Line ${activeLineId}`
                : `No days entered yet for Line ${activeLineId}`}
            </p>
            {lineSummary.rows.length === 0 && (
              <Card className="p-6 text-center">
                <p className="text-xs font-medium text-[var(--color-text-muted)]">
                  No production entries recorded for Line {activeLineId} yet.
                </p>
              </Card>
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-surface)]/80 hover:bg-[var(--color-surface)] flex items-center justify-between text-left cursor-pointer transition-colors"
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                      {prettyDate}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-primary)]">
                        HOLIDAY
                      </span>
                      <span className="w-6 h-6 rounded-lg bg-[var(--color-bg-card)]/80 flex items-center justify-center text-[var(--color-text-muted)]">
                        <Pencil size={11} />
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
                        className="w-6 h-6 rounded-lg bg-[var(--color-danger)]/12 hover:bg-[var(--color-danger)]/22 text-[var(--color-danger-text)] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                );
              }

              const isProfit = (row.net_profit || 0) >= 0;
              const mp = row.factory_workers ?? row.worker_count ?? 0;
              const op = Number(row.contact_op) || 0;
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
                  className="group w-full text-left bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-card-hover)] rounded-2xl p-3 shadow-sm transition-all active:scale-[0.99] cursor-pointer"
                >
                  {/* Top Row: Only Date and Loss/Profit + Edit & Delete Icons */}
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="px-2 py-0.5 rounded-lg bg-[var(--color-surface)] text-[10px] font-black text-[var(--color-primary)] whitespace-nowrap">
                      {prettyDate}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={cn(
                          'text-xs font-black tabular-nums whitespace-nowrap',
                          isProfit ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'
                        )}
                      >
                        {formatMoney(row.net_profit)}
                      </span>
                      <span className="w-6 h-6 rounded-lg bg-[var(--color-surface)]/90 group-hover:text-[var(--color-primary)] text-[var(--color-text-muted)] flex items-center justify-center transition-colors">
                        <Pencil size={11} />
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
                        className="w-6 h-6 rounded-lg bg-[var(--color-danger)]/12 hover:bg-[var(--color-danger)]/22 text-[var(--color-danger-text)] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>

                  {/* Expanded Telemetry Stat Cards */}
                  <div className="grid grid-cols-3 gap-1.5">
                    <div className="col-span-2 px-2.5 py-1.5 rounded-lg bg-[var(--color-surface)]/80">
                      <p className="text-[8.5px] font-bold uppercase text-[var(--color-text-muted)]">
                        Item
                      </p>
                      <p className="text-xs font-bold text-[var(--color-text-main)] truncate mt-0.5">
                        {row.item || '-'}
                      </p>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-[var(--color-surface)]/80">
                      <p className="text-[8.5px] font-bold uppercase text-[var(--color-text-muted)]">
                        Style
                      </p>
                      <p className="text-xs font-semibold text-[var(--color-text-secondary)] truncate mt-0.5">
                        {row.style || '-'}
                      </p>
                    </div>

                    <div className="px-2.5 py-1.5 rounded-lg bg-[var(--color-surface)]/80">
                      <p className="text-[8.5px] font-bold uppercase text-[var(--color-text-muted)]">
                        Man Power
                      </p>
                      <p className="text-xs font-bold tabular-nums text-[var(--color-text-main)] mt-0.5">
                        {mp}{op > 0 ? ` +${op}` : ''}
                      </p>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-[var(--color-surface)]/80">
                      <p className="text-[8.5px] font-bold uppercase text-[var(--color-text-muted)]">
                        Per Head
                      </p>
                      <p className="text-xs font-bold tabular-nums text-[var(--color-text-main)] mt-0.5">
                        {formatNum(row.per_head_cost)}
                      </p>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-[var(--color-surface)]/80">
                      <p className="text-[8.5px] font-bold uppercase text-[var(--color-text-muted)]">
                        CM / Dzn
                      </p>
                      <p className="text-xs font-bold tabular-nums text-[var(--color-text-main)] mt-0.5">
                        {formatNum(row.cm_per_dzn)}
                      </p>
                    </div>

                    <div className="px-2.5 py-1.5 rounded-lg bg-[var(--color-surface)]/80">
                      <p className="text-[8.5px] font-bold uppercase text-[var(--color-text-muted)]">
                        Prod
                      </p>
                      <p className="text-xs font-black tabular-nums text-[var(--color-text-main)] mt-0.5">
                        {formatNum(row.production_qty)} pcs
                      </p>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-[var(--color-surface)]/80">
                      <p className="text-[8.5px] font-bold uppercase text-[var(--color-text-muted)]">
                        Cost
                      </p>
                      <p className="text-xs font-bold tabular-nums text-[var(--color-text-main)] mt-0.5">
                        {formatNum(row.total_cost)}
                      </p>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-[var(--color-surface)]/80">
                      <p className="text-[8.5px] font-bold uppercase text-[var(--color-text-muted)]">
                        Income
                      </p>
                      <p className="text-xs font-bold tabular-nums text-[var(--color-primary)] mt-0.5">
                        {formatNum(row.total_income)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table View (Click Any Row to Edit) */}
          <Card className="hidden md:block p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-text-muted)]">
                Sheet Telemetry — Click any day row to edit its inputs
              </p>
              <span className="text-[10px] font-bold uppercase text-[var(--color-text-secondary)]">
                {lineSummary.rows.length} Days
              </span>
            </div>

            <div className="overflow-x-auto">
              {lineSummary.rows.length === 0 ? (
                <p className="py-8 text-center text-xs font-medium text-[var(--color-text-muted)]">
                  No production entries recorded for Line {activeLineId} yet.
                </p>
              ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--color-text-muted)] bg-[var(--color-surface)]">
                    <th className="py-2.5 px-2.5 rounded-l-xl">Date</th>
                    <th className="py-2.5 px-2.5">Style</th>
                    <th className="py-2.5 px-2.5">Item</th>
                    <th className="py-2.5 px-2.5 text-right">MP</th>
                    <th className="py-2.5 px-2.5 text-right">OP</th>
                    <th className="py-2.5 px-2.5 text-right">Per Head</th>
                    <th className="py-2.5 px-2.5 text-right">Cost</th>
                    <th className="py-2.5 px-2.5 text-right">Prod</th>
                    <th className="py-2.5 px-2.5 text-right">Dzn</th>
                    <th className="py-2.5 px-2.5 text-right">CM</th>
                    <th className="py-2.5 px-2.5 text-right">Income</th>
                    <th className="py-2.5 px-2.5 text-right">Profit/Loss</th>
                    <th className="py-2.5 px-2.5 text-right rounded-r-xl">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {lineSummary.rows.map((row) => {
                    const isHol = row.status !== 'ACTIVE';
                    const isProfit = (row.net_profit || 0) >= 0;
                    if (isHol) {
                      return (
                        <tr
                          key={row.date}
                          onClick={() => openEditModal(row)}
                          className="cursor-pointer hover:bg-[var(--color-surface)]/70 transition-colors"
                        >
                          <td className="py-2 px-2.5 rounded-l-xl font-bold text-[var(--color-text-muted)] whitespace-nowrap">
                            {row.date}
                          </td>
                          <td
                            colSpan={11}
                            className="py-2 px-2.5 text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]"
                          >
                            HOLIDAY — Click to edit
                          </td>
                          <td className="py-2 px-2.5 rounded-r-xl text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteSingleDay(row.date);
                              }}
                              disabled={deletingDate === row.date}
                              aria-label={`Delete ${row.date}`}
                              title="Delete day data"
                              className="w-7 h-7 rounded-lg bg-[var(--color-danger)]/12 hover:bg-[var(--color-danger)]/22 text-[var(--color-danger-text)] inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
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
                        className="cursor-pointer hover:bg-[var(--color-surface)]/70 transition-colors"
                      >
                        <td className="py-2 px-2.5 rounded-l-xl font-bold text-[var(--color-primary)] whitespace-nowrap">
                          {row.date}
                        </td>
                        <td className="py-2 px-2.5 text-[var(--color-text-secondary)]">
                          {row.style || '-'}
                        </td>
                        <td className="py-2 px-2.5 font-semibold text-[var(--color-text-main)]">
                          {row.item || '-'}
                        </td>
                        <td className="py-2 px-2.5 text-right tabular-nums">
                          {row.factory_workers ?? row.worker_count ?? 0}
                        </td>
                        <td className="py-2 px-2.5 text-right tabular-nums">
                          {row.contact_op ?? 0}
                        </td>
                        <td className="py-2 px-2.5 text-right tabular-nums">
                          {formatNum(row.per_head_cost)}
                        </td>
                        <td className="py-2 px-2.5 text-right tabular-nums">
                          {formatNum(row.total_cost)}
                        </td>
                        <td className="py-2 px-2.5 text-right tabular-nums font-bold">
                          {formatNum(row.production_qty)}
                        </td>
                        <td className="py-2 px-2.5 text-right tabular-nums">
                          {(row.production_dzn || 0).toFixed(2)}
                        </td>
                        <td className="py-2 px-2.5 text-right tabular-nums">
                          {formatNum(row.cm_per_dzn)}
                        </td>
                        <td className="py-2 px-2.5 text-right tabular-nums text-[var(--color-success)] font-semibold">
                          {formatNum(row.total_income)}
                        </td>
                        <td
                          className={cn(
                            'py-2 px-2.5 text-right tabular-nums font-black',
                            isProfit ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'
                          )}
                        >
                          {formatNum(row.net_profit)}
                        </td>
                        <td className="py-2 px-2.5 rounded-r-xl text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteSingleDay(row.date);
                            }}
                            disabled={deletingDate === row.date}
                            aria-label={`Delete ${row.date}`}
                            title="Delete day data"
                            className="w-7 h-7 rounded-lg bg-[var(--color-danger)]/12 hover:bg-[var(--color-danger)]/22 text-[var(--color-danger-text)] inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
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
          </Card>
        </>
      )}

      {/* Click-to-Edit Day Modal (Portaled to document.body above nav bars) */}
      {editingDate && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-xl bg-[var(--color-bg-main)] rounded-2xl p-3 sm:p-4 shadow-2xl max-h-[calc(100dvh-24px)] overflow-y-auto space-y-3">
            <div className="flex items-center justify-between px-1">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-primary)]">
                  EDIT DAY RECORD
                </p>
                <p className="text-sm font-black text-[var(--color-text-main)]">
                  LINE {activeLineId} — {editingDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingDate(null)}
                aria-label="Close editor"
                className="w-9 h-9 rounded-xl bg-[var(--color-surface)] hover:bg-[var(--color-surface-hover)] flex items-center justify-center text-[var(--color-text-main)] cursor-pointer"
              >
                <X size={16} />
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

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleDeleteSingleDay(editingDate)}
                disabled={deletingDate === editingDate || savingDay}
                aria-label="Delete day data"
                title="Delete day data"
                className="h-11 px-3.5 rounded-xl bg-[var(--color-danger)]/15 hover:bg-[var(--color-danger)]/25 text-[var(--color-danger-text)] text-xs font-black uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap transition-colors"
              >
                <Trash2 size={14} />
                <span>{deletingDate === editingDate ? 'Deleting...' : 'Delete'}</span>
              </button>
              <button
                type="button"
                onClick={() => setEditingDate(null)}
                className="h-11 px-4 rounded-xl bg-[var(--color-surface)] text-[var(--color-text-secondary)] text-xs font-black uppercase tracking-wider cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveSingleDay}
                disabled={savingDay || deletingDate === editingDate}
                className="flex-1 h-11 px-5 rounded-xl bg-[var(--color-primary)] text-[var(--color-on-primary)] font-black text-xs uppercase tracking-widest inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <Check size={15} />
                <span>{savingDay ? 'Saving...' : 'Save'}</span>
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
