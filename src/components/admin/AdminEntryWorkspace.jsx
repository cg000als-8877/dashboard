"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { format, parseISO, addDays, subDays } from 'date-fns';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { cn } from '@/components/layout/Sidebar';
import { clearKpiClientCache } from '@/utils/useKpiData';
import { LINE_IDS, computeLineRecord } from '@/lib/lineFormula';
import { AdminShell } from '@/components/admin/AdminShell';
import { LineInputBox } from '@/components/admin/LineInputBox';
import { WinterSnowCap } from '@/components/ui/WinterSnowCap';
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

function computeNextUnfilledDate(monthPayload, monthKey, todayStr) {
  const rows = monthPayload?.dailyProduction || [];
  const savedDates = rows
    .filter(
      (r) =>
        r.date &&
        r.date.startsWith(monthKey) &&
        (r.status === 'ACTIVE' || r.explicit_holiday === true)
    )
    .map((r) => r.date)
    .sort();

  if (savedDates.length === 0) {
    const firstOfMonth = `${monthKey}-01`;
    return firstOfMonth <= todayStr ? firstOfMonth : todayStr;
  }

  const latestSaved = savedDates[savedDates.length - 1];
  try {
    const nextDay = format(addDays(parseISO(latestSaved), 1), 'yyyy-MM-dd');
    return nextDay <= todayStr ? nextDay : todayStr;
  } catch {
    return todayStr;
  }
}

function findLastActiveRowForLine(dateStr, lineId, monthsMap) {
  const monthKey = dateStr.substring(0, 7);
  const currentMonthRows = monthsMap[monthKey]?.dailyProduction || [];
  const candidateRows = currentMonthRows.filter(
    (r) => r.line_id === lineId && r.date && r.date < dateStr && r.status === 'ACTIVE'
  );

  if (candidateRows.length === 0) return null;
  candidateRows.sort((a, b) => b.date.localeCompare(a.date));
  return candidateRows[0];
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

const NEXT_DATE_CACHE_KEY = 'ba_admin_next_unfilled_v1';

function readCachedNextDate(monthKey, todayStr) {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(NEXT_DATE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      parsed.month === monthKey &&
      typeof parsed.date === 'string' &&
      parsed.date.startsWith(monthKey) &&
      parsed.date <= todayStr
    ) {
      return parsed.date;
    }
  } catch {}
  return null;
}

function writeCachedNextDate(monthKey, dateStr) {
  if (typeof window === 'undefined' || !monthKey || !dateStr) return;
  try {
    localStorage.setItem(
      NEXT_DATE_CACHE_KEY,
      JSON.stringify({ month: monthKey, date: dateStr })
    );
  } catch {}
}

function AdminInputContent({ onUnauthorized }) {
  const searchParams = useSearchParams();
  const queryDate = searchParams.get('date');
  const hasExplicitQueryDate = Boolean(queryDate && /^\d{4}-\d{2}-\d{2}$/.test(queryDate));

  const [selectedDate, setSelectedDate] = useState(() => {
    if (hasExplicitQueryDate) return queryDate;
    const todayStr = getTodayDateString();
    return readCachedNextDate(todayStr.substring(0, 7), todayStr) || todayStr;
  });
  const [initialResolved, setInitialResolved] = useState(hasExplicitQueryDate);
  const autoAlignedRef = useRef(hasExplicitQueryDate);
  const dateInputRef = useRef(null);
  const formattedDateLabel = useMemo(() => {
    try {
      return format(parseISO(selectedDate), 'dd MMM yyyy');
    } catch {
      return selectedDate;
    }
  }, [selectedDate]);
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
      const json = await res.json().catch(() => null);
      if (res.ok && json?.monthData) {
        return json.monthData;
      }
      if (!res.ok) {
        throw new Error(json?.error || `Server error (${res.status}) loading month data.`);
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

        let targetDate = selectedDate;
        if (!autoAlignedRef.current) {
          autoAlignedRef.current = true;
          const nextUnfilled = computeNextUnfilledDate(data, selectedMonth, getTodayDateString());
          if (nextUnfilled) {
            writeCachedNextDate(selectedMonth, nextUnfilled);
            if (nextUnfilled !== selectedDate) {
              targetDate = nextUnfilled;
              setSelectedDate(nextUnfilled);
            }
          }
        }

        const built = buildDraftsAndInherited(targetDate, merged);
        setLineDrafts(built.drafts);
        setInheritedFields(built.inherited);
      } catch (err) {
        if (!cancelled) {
          setSaveMessage({
            type: 'error',
            text: err?.message || 'Could not load month data from server.',
          });
        }
      } finally {
        if (!cancelled) {
          setInitialResolved(true);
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
          [savedMonthKey]: json.monthData,
        }));
        setInheritedFields((prev) => ({
          ...prev,
          [activeLineTab]: {},
        }));
        const nextHint = computeNextUnfilledDate(
          json.monthData,
          savedMonthKey,
          getTodayDateString()
        );
        if (nextHint) {
          writeCachedNextDate(savedMonthKey, nextHint);
        }
      }

      clearKpiClientCache();
      const dateLabel = format(parseISO(selectedDate), 'dd MMM yyyy');
      const sheetSync = json?.sheetSync;
      if (sheetSync && sheetSync.synced === false) {
        setSaveMessage({
          type: 'error',
          text: `Saved Line ${activeLineTab} for ${dateLabel}, but Google Sheet sync failed: ${sheetSync.error || sheetSync.reason || 'unknown error'}`,
        });
      } else {
        setSaveMessage({
          type: 'success',
          text: `Saved Line ${activeLineTab} for ${dateLabel}${sheetSync?.synced ? ' & synced to Sheet' : ''}`,
        });
      }
    } catch (err) {
      setSaveMessage({ type: 'error', text: err.message || 'Submit failed' });
    } finally {
      setSaving(false);
    }
  };

  const statusLabel = isDateSavedActive
    ? 'SAVED'
    : isDateHoliday
      ? 'HOLIDAY'
      : 'NEW';
  const statusToneClass = isDateSavedActive
    ? 'bg-emerald-500 text-white'
    : isDateHoliday
      ? 'bg-amber-500 text-white'
      : 'bg-rose-500 text-white';

  if (!initialResolved && !monthData) {
    return (
      <div className="relative bg-[var(--color-bg-card)] rounded-2xl p-6 shadow-sm text-center">
        <WinterSnowCap placement="rim" seed="entry-loading-card" variant={2} />
        <p className="relative z-10 text-xs font-medium text-[var(--color-text-muted)]">
          Loading ledger dates...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <LineInputBox
        lineId={activeLineTab}
        draft={lineDrafts[activeLineTab]}
        calc={liveLineRecords[activeLineTab]}
        onChangeField={(field, val) => updateLineField(activeLineTab, field, val)}
        inheritedFields={inheritedFields[activeLineTab]}
        wrapInputsCard={true}
        topHeaderSlot={
          <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <h1 className="text-lg sm:text-xl font-medium tracking-tight text-[var(--color-text-main)]">
                  Daily input
                </h1>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  Line output and costing ledger
                </p>
              </div>
            </div>

            {/* Date Selector Row (4px scale, h-10 touch targets + NEW/SAVED badge above date) */}
            <div className="space-y-2 pt-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => handleStepDate(-1)}
                  aria-label="Previous day"
                  className="w-10 h-10 shrink-0 rounded-xl bg-[var(--color-surface)] hover:bg-[var(--color-surface-hover)] flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] transition-colors duration-150 cursor-pointer"
                >
                  <ChevronLeft size={16} strokeWidth={1.5} />
                </button>

                <div
                  onClick={() => {
                    try {
                      dateInputRef.current?.showPicker?.();
                    } catch {}
                  }}
                  className="flex-1 min-w-0 h-10 px-4 rounded-xl bg-[var(--color-surface)] hover:bg-[var(--color-surface-hover)] flex items-center justify-center relative cursor-pointer transition-colors duration-150"
                >
                  <span
                    className={cn(
                      'pointer-events-none select-none absolute -top-2 left-3 z-10 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider leading-none shadow-sm',
                      statusToneClass
                    )}
                  >
                    {statusLabel}
                  </span>
                  <span className="text-sm font-medium text-center text-[var(--color-text-main)] tabular-nums pointer-events-none select-none">
                    {formattedDateLabel}
                  </span>
                  <input
                    ref={dateInputRef}
                    type="date"
                    aria-label="Production date"
                    value={selectedDate}
                    onChange={(e) => e.target.value && selectDateAndLoad(e.target.value)}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-[1]"
                  />
                  <Calendar
                    size={16}
                    strokeWidth={1.5}
                    aria-hidden="true"
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleStepDate(1)}
                  aria-label="Next day"
                  className="w-10 h-10 shrink-0 rounded-xl bg-[var(--color-surface)] hover:bg-[var(--color-surface-hover)] flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)] transition-colors duration-150 cursor-pointer"
                >
                  <ChevronRight size={16} strokeWidth={1.5} />
                </button>
              </div>

              {saveMessage && (
                <div
                  className={cn(
                    'px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between gap-2',
                    saveMessage.type === 'success' && 'bg-[var(--color-success)]/15 text-[var(--color-success-text)]',
                    saveMessage.type === 'error' && 'bg-[var(--color-danger)]/15 text-[var(--color-danger-text)]',
                    saveMessage.type === 'info' && 'bg-[var(--color-primary)]/15 text-[var(--color-primary)]'
                  )}
                >
                  <span>{saveMessage.text}</span>
                  {saveMessage.type === 'success' && (
                    <Link
                      href="/admin/summary"
                      className="underline font-medium text-xs shrink-0"
                    >
                      Summary
                    </Link>
                  )}
                </div>
              )}
            </div>

            {/* 4 Side-by-Side Line Tabs */}
            <div className="grid grid-cols-4 gap-2">
              {LINE_IDS.map((id, idx) => {
                const isSelected = activeLineTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveLineTab(id)}
                    className={cn(
                      'relative h-9 px-2 rounded-lg flex items-center justify-center transition-colors duration-150 cursor-pointer min-w-0',
                      isSelected
                        ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-xs'
                        : 'bg-[var(--color-surface)] hover:bg-[var(--color-surface-hover)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-main)]'
                    )}
                  >
                    <WinterSnowCap size="tab" placement="rim" seed={`entry-line-${id}`} variant={idx % 5} />
                    <span className="text-xs font-medium whitespace-nowrap">
                      Line {id}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        }
        actionSlot={
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={handleSubmitActiveLine}
              disabled={saving}
              className="w-full sm:w-auto h-10 px-6 rounded-xl bg-[var(--color-primary)] text-[var(--color-on-primary)] font-medium text-sm inline-flex items-center justify-center transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-90 active:scale-[0.98] disabled:opacity-60 cursor-pointer shadow-xs"
            >
              {saving ? 'Saving...' : 'Submit entry'}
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
