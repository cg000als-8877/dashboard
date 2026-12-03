import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { getAdminSessionFromCookies } from '@/lib/adminAuth';
import { db } from '@/lib/firebase';
import {
  getLiveProductionData,
  getRunningMonth,
  invalidateLiveCache,
  notifyIfNewProductionDate,
} from '@/lib/liveDataService';
import {
  DEFAULT_LINES,
  LINE_IDS,
  buildEmptyMonthScaffold,
  computeLineRecord,
} from '@/lib/lineFormula';

export const dynamic = 'force-dynamic';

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

function shiftMonthString(monthStr, delta) {
  const [yStr, mStr] = monthStr.split('-');
  const d = new Date(Date.UTC(parseInt(yStr, 10), parseInt(mStr, 10) - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

async function findLastActiveByLineBeforeMonth(targetMonth, maxMonthsBack = 12) {
  const found = {};
  for (let i = 1; i <= maxMonthsBack; i++) {
    const prevMonth = shiftMonthString(targetMonth, -i);
    const payload = await loadMonthPayload(prevMonth);
    const rows = Array.isArray(payload?.dailyProduction) ? payload.dailyProduction : [];
    for (const lineId of LINE_IDS) {
      if (found[lineId]) continue;
      const lineActive = rows
        .filter((r) => r.line_id === lineId && r.status === 'ACTIVE' && r.date)
        .sort((a, b) => b.date.localeCompare(a.date));
      if (lineActive.length > 0) {
        found[lineId] = lineActive[0];
      }
    }
    if (LINE_IDS.every((id) => Boolean(found[id]))) break;
  }
  return found;
}

async function applySkippedGapHolidays({ rows, month, lineId, submittedDate }) {
  const sameMonthActiveBefore = rows
    .filter((r) => r.line_id === lineId && r.status === 'ACTIVE' && r.date && r.date < submittedDate)
    .sort((a, b) => b.date.localeCompare(a.date));

  let gapStartExclusive = sameMonthActiveBefore[0]?.date || null;

  if (!gapStartExclusive) {
    // Check up to 12 prior months to see if any active day existed before this month
    const priorByLine = await findLastActiveByLineBeforeMonth(month, 12);
    if (!priorByLine[lineId]) {
      return rows;
    }
    gapStartExclusive = `${month}-00`;
  }

  return rows.map((row) => {
    if (
      row.line_id === lineId &&
      row.date &&
      row.date > gapStartExclusive &&
      row.date < submittedDate &&
      row.status !== 'ACTIVE'
    ) {
      return {
        date: row.date,
        line_id: lineId,
        status: 'HOLIDAY',
        explicit_holiday: true,
      };
    }
    return row;
  });
}

export async function GET(request) {
  const session = await getAdminSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const runningMonth = await getRunningMonth();
    const monthParam = searchParams.get('month');
    const targetMonth =
      monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : runningMonth;

    const monthPayload = await loadMonthPayload(targetMonth);
    const lastActiveByLine = await findLastActiveByLineBeforeMonth(targetMonth, 12);

    return NextResponse.json(
      {
        month: targetMonth,
        runningMonth,
        monthData: {
          lines: monthPayload.lines,
          dailyProduction: monthPayload.dailyProduction,
        },
        lastActiveByLine,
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

async function persistMonthRows({ month, existingLines, updatedRows, email, notify = false }) {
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

  invalidateLiveCache(nextRunningMonth);
  const notification = notify ? await notifyIfNewProductionDate(updatedRows) : null;

  return {
    month,
    runningMonth: nextRunningMonth,
    monthData: cleanPayload,
    updatedAt: nowIso,
    notification,
  };
}

export async function POST(request) {
  const session = await getAdminSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!db) {
    return NextResponse.json({ error: 'Firestore is not initialized on server' }, { status: 500 });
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
    for (const rec of newDayRows) {
      if (rec.status === 'ACTIVE') {
        mergedRows = await applySkippedGapHolidays({
          rows: mergedRows,
          month,
          lineId: rec.line_id,
          submittedDate: date,
        });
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

  if (!db) {
    return NextResponse.json({ error: 'Firestore is not initialized on server' }, { status: 500 });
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
    if (updatedRecord.status === 'ACTIVE') {
      mergedRows = await applySkippedGapHolidays({
        rows: mergedRows,
        month,
        lineId: safeLineId,
        submittedDate: date,
      });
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

  if (!db) {
    return NextResponse.json({ error: 'Firestore is not initialized on server' }, { status: 500 });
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
