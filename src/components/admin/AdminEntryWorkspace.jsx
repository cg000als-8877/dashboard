"use client";

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { format, parseISO, addDays, subDays } from 'date-fns';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { cn } from '@/components/layout/Sidebar';
import { clearKpiClientCache } from '@/utils/useKpiData';
import { LINE_IDS, computeLineRecord } from '@/lib/lineFormula';
import { AdminShell } from '@/components/admin/AdminShell';
import { LineInputBox } from '@/components/admin/LineInputBox';
import {
  getTodayDateString,
  createBlankLineDraft,
  createEmptyDayDrafts,
  recordToDraft,
  recordToCarryoverDraft,
} from '@/lib/adminClientUtils';

const EDITABLE_FIELDS = [
  'style',
  'item',
  'factory_workers',
  'contact_op',
  'per_head_cost',
  'production_qty',
  'cm_per_dzn',
];

function createEmptyInheritedMap() {
  return { A: {}, B: {}, C: {}, D: {} };
}

function findLastActiveRowForLine(dateStr, lineId, monthsMap) {
  const monthKey = dateStr.substring(0, 7);
  const allLoadedRows = Object.values(monthsMap).flatMap((m) => m?.dailyProduction || []);
  const candidateRows = allLoadedRows.filter(
    (r) => r.line_id === lineId && r.date && r.date < dateStr && r.status === 'ACTIVE'
  );

  if (candidateRows.length > 0) {
    candidateRows.sort((a, b) => b.date.localeCompare(a.date));
    return candidateRows[0];
  }

  return monthsMap[monthKey]?.lastActiveByLine?.[lineId] || null;
}

function buildDraftsAndInherited(dateStr, monthsMap) {
  const currentMonthData = monthsMap[dateStr.substring(0, 7)];
  const drafts = createEmptyDayDrafts();
  const inherited = createEmptyInheritedMap();

  LINE_IDS.forEach((lineId) => {
    const dayRow = currentMonthData?.dailyProduction?.find(
      (r) => r.date === dateStr && r.line_id === lineId
    );
    const isLineSaved =
      dayRow && (dayRow.status === 'ACTIVE' || dayRow.explicit_holiday === true);

    if (isLineSaved) {
      drafts[lineId] =
        dayRow.status === 'ACTIVE'
          ? recordToCarryoverDraft(lineId, dayRow)
          : recordToDraft(lineId, dayRow);
      inherited[lineId] = {};
    } else {
      const prevRow = findLastActiveRowForLine(dateStr, lineId, monthsMap);
      if (prevRow) {
        const prevDraft = recordToCarryoverDraft(lineId, prevRow);
        drafts[lineId] = prevDraft;
        const flags = {};
        EDITABLE_FIELDS.forEach((field) => {
          if (prevDraft[field] !== '') {
            flags[field] = true;
          }
        });
        inherited[lineId] = flags;
      } else {
        drafts[lineId] = createBlankLineDraft(lineId);
        inherited[lineId] = {};
      }
    }
  });

  return { drafts, inherited };
}

function AdminInputContent({ onUnauthorized }) {
  const searchParams = useSearchParams();
  const queryDate = searchParams.get('date');

  const [selectedDate, setSelectedDate] = useState(() =>
    queryDate && /^\d{4}-\d{2}-\d{2}$/.test(queryDate) ? queryDate : getTodayDateString()
  );
  const [activeLineTab, setActiveLineTab] = useState('A');
  const [monthsByKey, setMonthsByKey] = useState({});
  const [lineDrafts, setLineDrafts] = useState(() => createEmptyDayDrafts());
  const [inheritedFields, setInheritedFields] = useState(() => createEmptyInheritedMap());
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState(null);

  const selectedMonth = useMemo(() => selectedDate.substring(0, 7), [selectedDate]);
  const monthData = monthsByKey[selectedMonth] || null;

  const fetchMonthPayload = useCallback(
    async (monthToFetch) => {
      if (!monthToFetch || !/^\d{4}-\d{2}$/.test(monthToFetch)) return null;
      const res = await fetch(`/api/admin/daily?month=${monthToFetch}&_t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (res.status === 401) {
        onUnauthorized?.();
        return null;
      }
      const json = await res.json();
      if (res.ok && json?.monthData) {
        return {
          ...json.monthData,
          lastActiveByLine: json.lastActiveByLine || {},
        };
      }
      return null;
    },
    [onUnauthorized]
  );

  useEffect(() => {
    if (monthsByKey[selectedMonth]) return;

    let cancelled = false;
    (async () => {
      try {
        const data = await fetchMonthPayload(selectedMonth);
        if (cancelled || !data) return;

        const merged = { ...monthsByKey, [selectedMonth]: data };
        setMonthsByKey(merged);

        const built = buildDraftsAndInherited(selectedDate, merged);
        setLineDrafts(built.drafts);
        setInheritedFields(built.inherited);
      } catch {
        if (!cancelled) {
          setSaveMessage({ type: 'error', text: 'Could not load month data from server.' });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedDate, selectedMonth, monthsByKey, fetchMonthPayload]);

  const selectDateAndLoad = (nextDate) => {
    if (!nextDate) return;
    setSelectedDate(nextDate);
    setSaveMessage(null);
    if (monthsByKey[nextDate.substring(0, 7)]) {
      const built = buildDraftsAndInherited(nextDate, monthsByKey);
      setLineDrafts(built.drafts);
      setInheritedFields(built.inherited);
    }
  };

  const isDateSavedActive = useMemo(() => {
    if (!monthData?.dailyProduction) return false;
    return monthData.dailyProduction.some(
      (r) => r.date === selectedDate && r.status === 'ACTIVE'
    );
  }, [monthData, selectedDate]);

  const isDateHoliday = useMemo(() => {
    if (!monthData?.dailyProduction || isDateSavedActive) return false;
    return monthData.dailyProduction.some(
      (r) => r.date === selectedDate && r.explicit_holiday === true
    );
  }, [monthData, selectedDate, isDateSavedActive]);

  const liveLineRecords = useMemo(() => {
    const map = {};
    LINE_IDS.forEach((id) => {
      map[id] = computeLineRecord(selectedDate, id, lineDrafts[id]);
    });
    return map;
  }, [selectedDate, lineDrafts]);

  const updateLineField = (lineId, field, value) => {
    setSaveMessage(null);
    setLineDrafts((prev) => ({
      ...prev,
      [lineId]: { ...prev[lineId], status: 'ACTIVE', [field]: value },
    }));
    setInheritedFields((prev) => {
      if (!prev[lineId]?.[field]) return prev;
      return {
        ...prev,
        [lineId]: { ...prev[lineId], [field]: false },
      };
    });
  };

  const handleStepDate = (delta) => {
    try {
      const next = delta > 0 ? addDays(parseISO(selectedDate), 1) : subDays(parseISO(selectedDate), 1);
      selectDateAndLoad(format(next, 'yyyy-MM-dd'));
    } catch {}
  };

  const handleSubmitActiveLine = async () => {
    setSaving(true);
    setSaveMessage(null);
    const activeDraft = lineDrafts[activeLineTab];
    try {
      const res = await fetch('/api/admin/daily', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: selectedDate,
          lineId: activeLineTab,
          entry: {
            status: activeDraft.status,
            explicit_holiday: activeDraft.status === 'HOLIDAY',
            style: activeDraft.style,
            item: activeDraft.item,
            factory_workers: Number(activeDraft.factory_workers) || 0,
            contact_op: Number(activeDraft.contact_op) || 0,
            per_head_cost: Number(activeDraft.per_head_cost) || 0,
            production_qty: Number(activeDraft.production_qty) || 0,
            cm_per_dzn: Number(activeDraft.cm_per_dzn) || 0,
          },
          notify: true,
        }),
      });

      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }

      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Failed to submit');

      if (json?.monthData) {
        const savedMonthKey = json.month || selectedMonth;
        setMonthsByKey((prev) => ({
          ...prev,
          [savedMonthKey]: {
            ...json.monthData,
            lastActiveByLine: prev[savedMonthKey]?.lastActiveByLine || {},
          },
        }));
        setInheritedFields((prev) => ({
          ...prev,
          [activeLineTab]: {},
        }));
      }

      clearKpiClientCache();
      setSaveMessage({
        type: 'success',
        text: `Submitted LINE ${activeLineTab} for ${format(parseISO(selectedDate), 'MMMM do, yyyy')}.`,
      });
    } catch (err) {
      setSaveMessage({ type: 'error', text: err.message || 'Submit failed.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Unified Input Card: Date Row + Line Tabs + Line Inputs + Slim Pill SUBMIT */}
      <LineInputBox
        lineId={activeLineTab}
        draft={lineDrafts[activeLineTab]}
        calc={liveLineRecords[activeLineTab]}
        onChangeField={(field, val) => updateLineField(activeLineTab, field, val)}
        inheritedFields={inheritedFields[activeLineTab]}
        wrapInputsCard={true}
        topHeaderSlot={
          <div className="space-y-3">
            {/* Date Row with Floating NEW / SAVED Badge */}
            <div className="space-y-2 pt-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => handleStepDate(-1)}
                  aria-label="Previous day"
                  className="w-8 h-9 shrink-0 rounded-xl hover:bg-[var(--color-surface)] flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] transition-colors cursor-pointer"
                >
                  <ChevronLeft size={16} />
                </button>

                <div className="relative flex-1 min-w-0">
                  <span
                    className={cn(
                      'absolute -top-2 left-2.5 px-1.5 py-0.5 rounded-md text-[8px] font-black uppercase tracking-widest pointer-events-none z-10 leading-none',
                      isDateSavedActive
                        ? 'bg-emerald-500 text-white'
                        : isDateHoliday
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-red-500 text-white'
                    )}
                  >
                    {isDateSavedActive ? 'SAVED' : isDateHoliday ? 'HOLIDAY' : 'NEW'}
                  </span>
                  <input
                    type="date"
                    aria-label="Production Date"
                    value={selectedDate}
                    onChange={(e) => e.target.value && selectDateAndLoad(e.target.value)}
                    className="date-input-centered w-full min-w-0 h-9 px-3 rounded-xl bg-[var(--color-surface)] focus:bg-[var(--color-surface-hover)] text-xs sm:text-sm font-bold text-center text-[var(--color-text-main)] outline-none border-0"
                  />
                  <Calendar
                    size={14}
                    aria-hidden="true"
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleStepDate(1)}
                  aria-label="Next day"
                  className="w-8 h-9 shrink-0 rounded-xl hover:bg-[var(--color-surface)] flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] transition-colors cursor-pointer"
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              {saveMessage && (
                <div
                  className={cn(
                    'px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2',
                    saveMessage.type === 'success' && 'bg-[var(--color-success)]/15 text-[var(--color-success)]',
                    saveMessage.type === 'error' && 'bg-[var(--color-danger)]/15 text-[var(--color-danger-text)]',
                    saveMessage.type === 'info' && 'bg-[var(--color-primary)]/15 text-[var(--color-primary)]'
                  )}
                >
                  <span>{saveMessage.text}</span>
                  {saveMessage.type === 'success' && (
                    <Link
                      href="/admin/summary"
                      className="underline font-black uppercase tracking-wider text-[10px] shrink-0"
                    >
                      Summary
                    </Link>
                  )}
                </div>
              )}
            </div>

            {/* 4 Side-by-Side Line Pills */}
            <div className="grid grid-cols-4 gap-1.5">
              {LINE_IDS.map((id) => {
                const isSelected = activeLineTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveLineTab(id)}
                    className={cn(
                      'h-9 px-1.5 rounded-xl flex items-center justify-center transition-all cursor-pointer min-w-0 active:scale-95',
                      isSelected
                        ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-sm'
                        : 'bg-[var(--color-surface)] hover:bg-[var(--color-surface-hover)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]'
                    )}
                  >
                    <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wider whitespace-nowrap">
                      LINE {id}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        }
        actionSlot={
          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={handleSubmitActiveLine}
              disabled={saving}
              className="h-8 px-6 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] font-extrabold text-[10px] uppercase tracking-widest inline-flex items-center justify-center transition-all active:scale-95 disabled:opacity-60 cursor-pointer shadow-sm"
            >
              {saving ? 'Submitting...' : 'SUBMIT'}
            </button>
          </div>
        }
      />
    </div>
  );
}

export function AdminEntryWorkspace() {
  return (
    <AdminShell>
      {({ onUnauthorized }) => <AdminInputContent onUnauthorized={onUnauthorized} />}
    </AdminShell>
  );
}
