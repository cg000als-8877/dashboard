import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { getAdminSessionFromCookies } from '@/lib/adminAuth';
import { db, firebaseInitError, ensureFirebaseAdmin } from '@/lib/firebase';
import {
  getLiveProductionData,
  getRunningMonth,
  invalidateLiveCache,
  notifyIfNewProductionDate,
} from '@/lib/liveDataService';
import {
  reconcileGoogleSheetWithFirestore,
  syncRecordsToGoogleSheet,
} from '@/lib/googleSheetsSync';
import {
  DEFAULT_LINES,
  LINE_IDS,
  buildEmptyMonthScaffold,
  computeLineRecord,
} from '@/lib/lineFormula';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function firestoreUnavailableResponse(errorOverride) {
  const detail = (errorOverride || firebaseInitError) ? `: ${errorOverride || firebaseInitError}` : '';
  return NextResponse.json(
    { error: `Firestore is not initialized on server${detail}` },
    { status: 500 }
  );
}

async function loadMonthPayload(month) {
  // 1. Try Firestore monthly_archives first
  if (db) {
    try {
      const doc = await db.collection('monthly_archives').doc(month).get();
      if (doc.exists) {
        const data = doc.data();
        if (data?.lines && Array.isArray(data?.dailyProduction)) {
          return {
            lines: data.lines,
            dailyProduction: data.dailyProduction,
            source: data.source || 'sheet',
            updatedAt: data.updatedAt || null,
            updatedBy: data.updatedBy || null,
          };
        }
      }
    } catch (e) {
      console.warn('Firestore month load failed:', e.message);
    }
  }

  // 2. Fallback to live pipeline if it's the running month
  try {
    const runningMonth = await getRunningMonth();
    if (month === runningMonth) {
      const { payload } = await getLiveProductionData();
      if (payload?.dailyProduction) {
        return {
          lines: payload.lines || DEFAULT_LINES,
          dailyProduction: payload.dailyProduction,
          source: 'live-fallback',
          updatedAt: null,
          updatedBy: null,
        };
      }
    }
  } catch {
    // Live fallback unavailable
  }

  // 3. Fallback to local disk archive
  try {
    const archivePath = path.join(process.cwd(), 'src', 'data', `archive-${month}.json`);
    const content = await fs.readFile(archivePath, 'utf-8');
    const parsed = JSON.parse(content);
    if (parsed?.dailyProduction) {
      return {
        lines: parsed.lines || DEFAULT_LINES,
        dailyProduction: parsed.dailyProduction,
        source: 'disk-archive',
        updatedAt: null,
        updatedBy: null,
      };
    }
  } catch {
    // Disk archive not present
  }

  // 4. Scaffold fresh month
  const scaffold = buildEmptyMonthScaffold(month);
  return {
    ...scaffold,
    source: 'new-month',
    updatedAt: null,
    updatedBy: null,
  };
}

function applySkippedGapHolidays({ rows, lineId, submittedDate }) {
  const sameMonthActiveBefore = rows
    .filter((r) => r.line_id === lineId && r.status === 'ACTIVE' && r.date && r.date < submittedDate)
    .sort((a, b) => b.date.localeCompare(a.date));

  const gapStartExclusive = sameMonthActiveBefore[0]?.date || null;
  if (!gapStartExclusive) {
    return { rows, gapRecords: [] };
  }

  const gapRecords = [];
  const nextRows = rows.map((row) => {
    if (
      row.line_id === lineId &&
      row.date &&
      row.date > gapStartExclusive &&
      row.date < submittedDate &&
      row.status !== 'ACTIVE'
    ) {
      const holRec = {
        date: row.date,
        line_id: lineId,
        status: 'HOLIDAY',
        explicit_holiday: true,
      };
      gapRecords.push(holRec);
      return holRec;
    }
    return row;
  });

  return { rows: nextRows, gapRecords };
}

export async function GET(request) {
  const session = await getAdminSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { db: activeDb } = await ensureFirebaseAdmin();

  try {
    const { searchParams } = new URL(request.url);
    const runningMonth = await getRunningMonth();
    const monthParam = searchParams.get('month');
    const targetMonth =
      monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : runningMonth;

    if (activeDb && (!monthParam || targetMonth === runningMonth)) {
      try {
        const reconciled = await reconcileGoogleSheetWithFirestore(activeDb, {
          notifyFn: notifyIfNewProductionDate,
        });
        if (reconciled?.changed) {
          invalidateLiveCache(reconciled.month);
        }
      } catch (syncErr) {
        console.warn('GET /api/admin/daily sheet reconcile warning:', syncErr.message);
      }
    }

    const monthPayload = await loadMonthPayload(targetMonth);

    return NextResponse.json(
      {
        month: targetMonth,
        runningMonth,
        monthData: {
          lines: monthPayload.lines,
          dailyProduction: monthPayload.dailyProduction,
        },
        source: monthPayload.source,
        updatedAt: monthPayload.updatedAt,
        updatedBy: monthPayload.updatedBy,
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (error) {
    console.error('GET /api/admin/daily error:', error);
    return NextResponse.json({ error: error.message || 'Failed to load month data' }, { status: 500 });
  }
}

async function persistMonthRows({
  month,
  existingLines,
  updatedRows,
  email,
  notify = false,
  recordsToSyncToSheet = [],
}) {
  const linesList =
    Array.isArray(existingLines) && existingLines.length >= 4
      ? existingLines
      : DEFAULT_LINES;

  const nowIso = new Date().toISOString();
  const docPayload = {
    lines: linesList,
    dailyProduction: updatedRows,
    source: 'firestore',
    updatedAt: nowIso,
    updatedBy: email,
  };

  await db.collection('monthly_archives').doc(month).set(docPayload);

  const currentRunningMonth = await getRunningMonth();
  const nextRunningMonth =
    !currentRunningMonth || month >= currentRunningMonth ? month : currentRunningMonth;

  await db
    .collection('system_meta')
    .doc('live_state')
    .set(
      {
        runningMonth: nextRunningMonth,
        source: 'firestore',
        updatedAt: nowIso,
        updatedBy: email,
      },
      { merge: true }
    );

  const cleanPayload = { lines: linesList, dailyProduction: updatedRows };
  try {
    const archivePath = path.join(process.cwd(), 'src', 'data', `archive-${month}.json`);
    await fs.writeFile(archivePath, JSON.stringify(cleanPayload, null, 2));
    if (month === nextRunningMonth) {
      const backupPath = path.join(process.cwd(), 'src', 'data', 'live-backup.json');
      await fs.writeFile(backupPath, JSON.stringify(cleanPayload, null, 2));
    }
  } catch {
    // Ignore disk write failure on read-only hosts
  }

  let sheetSync = null;
  if (Array.isArray(recordsToSyncToSheet) && recordsToSyncToSheet.length > 0) {
    try {
      sheetSync = await syncRecordsToGoogleSheet(recordsToSyncToSheet, db);
    } catch (sheetErr) {
      console.warn('Google Sheet write-back failed:', sheetErr.message);
      sheetSync = { synced: false, error: sheetErr.message };
    }
  }

  invalidateLiveCache(nextRunningMonth);
  const notification = notify ? await notifyIfNewProductionDate(updatedRows) : null;

  return {
    month,
    runningMonth: nextRunningMonth,
    monthData: cleanPayload,
    updatedAt: nowIso,
    sheetSync,
    notification,
  };
}

export async function POST(request) {
  const session = await getAdminSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { db: activeDb, error: fbError } = await ensureFirebaseAdmin();
  if (!activeDb) {
    return firestoreUnavailableResponse(fbError);
  }

  try {
    const body = await request.json();
    const { date, lines: lineInputs, notify = true } = body || {};

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: 'Valid date (YYYY-MM-DD) is required.' }, { status: 400 });
    }
    if (!lineInputs || typeof lineInputs !== 'object') {
      return NextResponse.json({ error: 'Line entries object is required.' }, { status: 400 });
    }

    const month = date.substring(0, 7);
    const existingPayload = await loadMonthPayload(month);
    const existingRows = Array.isArray(existingPayload.dailyProduction)
      ? existingPayload.dailyProduction
      : [];

    const filteredRows = existingRows.filter(
      (row) => !(row.date === date && LINE_IDS.includes(row.line_id))
    );

    const newDayRows = LINE_IDS.map((lineId) =>
      computeLineRecord(date, lineId, lineInputs[lineId])
    );

    let mergedRows = [...filteredRows, ...newDayRows];
    const allGapRecords = [];
    for (const rec of newDayRows) {
      if (rec.status === 'ACTIVE') {
        const applied = applySkippedGapHolidays({
          rows: mergedRows,
          lineId: rec.line_id,
          submittedDate: date,
        });
        mergedRows = applied.rows;
        allGapRecords.push(...applied.gapRecords);
      }
    }

    const updatedRows = mergedRows.sort((a, b) => {
      const lineDiff = (a.line_id || '').localeCompare(b.line_id || '');
      if (lineDiff !== 0) return lineDiff;
      return (a.date || '').localeCompare(b.date || '');
    });

    const result = await persistMonthRows({
      month,
      existingLines: existingPayload.lines,
      updatedRows,
      email: session.email,
      notify,
      recordsToSyncToSheet: [...newDayRows, ...allGapRecords],
    });

    return NextResponse.json({
      ok: true,
      savedDate: date,
      ...result,
    });
  } catch (error) {
    console.error('POST /api/admin/daily error:', error);
    return NextResponse.json({ error: error.message || 'Failed to save production entry' }, { status: 500 });
  }
}

export async function PATCH(request) {
  const session = await getAdminSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { db: activeDb, error: fbError } = await ensureFirebaseAdmin();
  if (!activeDb) {
    return firestoreUnavailableResponse(fbError);
  }

  try {
    const body = await request.json();
    const { date, lineId, entry, notify = false } = body || {};

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: 'Valid date (YYYY-MM-DD) is required.' }, { status: 400 });
    }
    if (!lineId || !LINE_IDS.includes(String(lineId).toUpperCase())) {
      return NextResponse.json({ error: 'Valid lineId (A, B, C, D) is required.' }, { status: 400 });
    }

    const safeLineId = String(lineId).toUpperCase();
    const month = date.substring(0, 7);
    const existingPayload = await loadMonthPayload(month);
    const existingRows = Array.isArray(existingPayload.dailyProduction)
      ? existingPayload.dailyProduction
      : [];

    const filteredRows = existingRows.filter(
      (row) => !(row.date === date && row.line_id === safeLineId)
    );

    const updatedRecord = computeLineRecord(date, safeLineId, entry || {});
    let mergedRows = [...filteredRows, updatedRecord];
    let gapRecords = [];
    if (updatedRecord.status === 'ACTIVE') {
      const applied = applySkippedGapHolidays({
        rows: mergedRows,
        lineId: safeLineId,
        submittedDate: date,
      });
      mergedRows = applied.rows;
      gapRecords = applied.gapRecords;
    }
    const updatedRows = mergedRows.sort((a, b) => {
      const lineDiff = (a.line_id || '').localeCompare(b.line_id || '');
      if (lineDiff !== 0) return lineDiff;
      return (a.date || '').localeCompare(b.date || '');
    });

    const result = await persistMonthRows({
      month,
      existingLines: existingPayload.lines,
      updatedRows,
      email: session.email,
      notify: Boolean(notify),
      recordsToSyncToSheet: [updatedRecord, ...gapRecords],
    });

    return NextResponse.json({
      ok: true,
      savedDate: date,
      lineId: safeLineId,
      record: updatedRecord,
      ...result,
    });
  } catch (error) {
    console.error('PATCH /api/admin/daily error:', error);
    return NextResponse.json({ error: error.message || 'Failed to update line entry' }, { status: 500 });
  }
}

export async function DELETE(request) {
  const session = await getAdminSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { db: activeDb, error: fbError } = await ensureFirebaseAdmin();
  if (!activeDb) {
    return firestoreUnavailableResponse(fbError);
  }

  try {
    const body = await request.json();
    const { date, lineId } = body || {};

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: 'Valid date (YYYY-MM-DD) is required.' }, { status: 400 });
    }
    if (!lineId || !LINE_IDS.includes(String(lineId).toUpperCase())) {
      return NextResponse.json({ error: 'Valid lineId (A, B, C, D) is required.' }, { status: 400 });
    }

    const safeLineId = String(lineId).toUpperCase();
    const month = date.substring(0, 7);
    const existingPayload = await loadMonthPayload(month);
    const existingRows = Array.isArray(existingPayload.dailyProduction)
      ? existingPayload.dailyProduction
      : [];

    const filteredRows = existingRows.filter(
      (row) => !(row.date === date && row.line_id === safeLineId)
    );

    const clearedRecord = {
      date,
      line_id: safeLineId,
      status: 'HOLIDAY',
    };

    const updatedRows = [...filteredRows, clearedRecord].sort((a, b) => {
      const lineDiff = (a.line_id || '').localeCompare(b.line_id || '');
      if (lineDiff !== 0) return lineDiff;
      return (a.date || '').localeCompare(b.date || '');
    });

    const result = await persistMonthRows({
      month,
      existingLines: existingPayload.lines,
      updatedRows,
      email: session.email,
      notify: false,
      recordsToSyncToSheet: [clearedRecord],
    });

    return NextResponse.json({
      ok: true,
      deletedDate: date,
      lineId: safeLineId,
      ...result,
    });
  } catch (error) {
    console.error('DELETE /api/admin/daily error:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete day entry' }, { status: 500 });
  }
}
