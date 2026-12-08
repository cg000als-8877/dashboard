import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { LINE_IDS } from '@/lib/lineFormula';
import { cleanEnvValue, getServiceAccountCredentials } from '@/lib/firebase';

export const DEFAULT_GOOGLE_SHEET_ID =
  cleanEnvValue(process.env.GOOGLE_SHEET_ID) || '1sk_chMraCOx2frbK4RqUoU9M1XkGMAkjP2VgClhPJKo';

const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const EXCEL_EPOCH_UTC_MS = Date.UTC(1899, 11, 30);

let cachedAccessToken = null;
let cachedAccessTokenExpiresAt = 0;

/**
 * Convert 0-based column index to A1 column letters (0 -> A, 26 -> AA).
 */
function colIndexToLetter(idx) {
  let n = idx + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

/**
 * Convert Excel serial day number to YYYY-MM-DD (UTC).
 */
function excelSerialToIsoDate(serial) {
  const days = Math.floor(Number(serial));
  if (!Number.isFinite(days) || days < 20000) return null;
  const d = new Date(EXCEL_EPOCH_UTC_MS + days * 86400000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Resolve Google OAuth2 access token using Firebase service account credentials.
 */
export async function getGoogleSheetsAccessToken() {
  const nowSec = Math.floor(Date.now() / 1000);
  if (cachedAccessToken && nowSec < cachedAccessTokenExpiresAt - 120) {
    return cachedAccessToken;
  }

  const { clientEmail, privateKey } = getServiceAccountCredentials();
  if (!clientEmail || !privateKey) {
    throw new Error('Google Sheets auth missing FIREBASE_CLIENT_EMAIL or FIREBASE_PRIVATE_KEY.');
  }

  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claim = Buffer.from(
    JSON.stringify({
      iss: clientEmail,
      scope: SHEETS_SCOPE,
      aud: 'https://oauth2.googleapis.com/token',
      exp: nowSec + 3600,
      iat: nowSec,
    })
  ).toString('base64url');

  const signature = crypto
    .createSign('RSA-SHA256')
    .update(`${header}.${claim}`)
    .sign(privateKey, 'base64url');

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${header}.${claim}.${signature}`,
    cache: 'no-store',
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google OAuth token failed (${res.status}): ${errText}`);
  }

  const json = await res.json();
  if (!json?.access_token) {
    throw new Error('Google OAuth response missing access_token');
  }

  cachedAccessToken = json.access_token;
  cachedAccessTokenExpiresAt = nowSec + (Number(json.expires_in) || 3600);
  return cachedAccessToken;
}

function resolveColumnsFromHeader(headerCells = []) {
  const headerRow = headerCells.map((h) => String(h || '').trim().toUpperCase());
  const findCol = (predicate, fallback) => {
    const idx = headerRow.findIndex(predicate);
    return idx !== -1 ? idx : fallback;
  };

  const colDate = findCol((h) => h.includes('DATE'), 0);
  const colLine = findCol((h) => h === 'LINE' || h.includes('LINE'), 1);
  const colStyle = findCol((h) => h.includes('STYLE'), 2);
  const colItem = findCol((h) => h.includes('ITEM'), 3);
  const colManpower = findCol((h) => h.includes('MAN POWER') || h.includes('MANPOWER'), 4);
  const colContactOp = findCol((h) => h.includes('CONTACT') && h.includes('OP'), -1);
  const colPerHeadCost = findCol(
    (h) => h.includes('PER HEAD') || h.includes('PER_HEAD'),
    colContactOp !== -1 ? 6 : 5
  );
  const colTotalCost = findCol(
    (h) => h === 'TOTAL COST' || (h.includes('TOTAL') && h.includes('COST')),
    colContactOp !== -1 ? 7 : 6
  );
  const colProd = findCol(
    (h) => h === 'PRODUCTION' || (h.startsWith('PRODUCTION') && !h.includes('DOZEN')),
    colContactOp !== -1 ? 8 : 7
  );
  const colProdDzn = findCol(
    (h) => h.includes('PRODUCTION') && h.includes('DOZEN'),
    colContactOp !== -1 ? 9 : 8
  );
  const colCmPerDzn = findCol(
    (h) => h.includes('CM') && h.includes('DOZEN'),
    colContactOp !== -1 ? 10 : 9
  );
  const colTotalIncome = findCol(
    (h) => h.includes('TOTAL INCOME') || (h.includes('TOTAL') && h.includes('INCOME')),
    colContactOp !== -1 ? 11 : 10
  );
  const colNetProfit = findCol(
    (h) => h.includes('LOSS/PROFIT') || h.includes('PROFIT') || h.includes('LOSS'),
    colContactOp !== -1 ? 12 : 11
  );

  const known = new Set([
    colDate,
    colLine,
    colStyle,
    colItem,
    colManpower,
    colContactOp,
    colPerHeadCost,
    colTotalCost,
    colProd,
    colProdDzn,
    colCmPerDzn,
    colTotalIncome,
    colNetProfit,
  ]);
  const customCols = [];
  headerRow.forEach((h, idx) => {
    if (h && !known.has(idx) && idx > 0) {
      customCols.push({ name: String(headerCells[idx] || h).trim(), index: idx });
    }
  });

  return {
    colDate,
    colLine,
    colStyle,
    colItem,
    colManpower,
    colContactOp,
    colPerHeadCost,
    colTotalCost,
    colProd,
    colProdDzn,
    colCmPerDzn,
    colTotalIncome,
    colNetProfit,
    customCols,
  };
}

/**
 * Canonical signature for comparing a row between Sheet and Firestore without false diffs.
 */
export function canonicalRowSignature(rec) {
  if (!rec || rec.status !== 'ACTIVE') {
    return rec?.explicit_holiday ? 'HOLIDAY:EXPLICIT' : 'HOLIDAY';
  }
  return JSON.stringify({
    s: String(rec.style || '').trim(),
    i: String(rec.item || '').trim(),
    fw: Number(rec.factory_workers ?? rec.worker_count ?? 0) || 0,
    op: Number(rec.contact_op) || 0,
    ph: Number(rec.per_head_cost) || 0,
    pq: Number(rec.production_qty) || 0,
    cm: Number(rec.cm_per_dzn) || 0,
  });
}

function parseSheetRowToRecord(row, lineId, dateStr, cols) {
  const styleRaw = row[cols.colStyle];
  const itemRaw = row[cols.colItem];
  const styleUpper = String(styleRaw || '').toUpperCase();
  const itemUpper = String(itemRaw || '').toUpperCase();

  const isExplicitHoliday =
    styleUpper.includes('FRIDAY') ||
    itemUpper.includes('FRIDAY') ||
    styleUpper.includes('HOLIDAY') ||
    itemUpper.includes('HOLIDAY');

  const rawManpower = Number(row[cols.colManpower]) || 0;
  const rawContactOp = cols.colContactOp !== -1 ? Number(row[cols.colContactOp]) || 0 : 0;
  const totalWorkers = rawManpower + rawContactOp;

  const hasProductionData =
    (row[cols.colManpower] !== undefined &&
      row[cols.colManpower] !== null &&
      String(row[cols.colManpower]).trim() !== '') ||
    (cols.colContactOp !== -1 &&
      row[cols.colContactOp] !== undefined &&
      Number(row[cols.colContactOp]) > 0) ||
    (row[cols.colTotalCost] !== undefined && Number(row[cols.colTotalCost]) > 0) ||
    (row[cols.colProd] !== undefined && Number(row[cols.colProd]) > 0) ||
    (row[cols.colTotalIncome] !== undefined && Number(row[cols.colTotalIncome]) > 0) ||
    (styleRaw && String(styleRaw).trim() !== '') ||
    (itemRaw && String(itemRaw).trim() !== '');

  if (isExplicitHoliday || !hasProductionData) {
    return {
      date: dateStr,
      line_id: lineId,
      status: 'HOLIDAY',
      ...(isExplicitHoliday ? { explicit_holiday: true } : {}),
    };
  }

  const extraFields = {};
  cols.customCols.forEach((cc) => {
    extraFields[cc.name] =
      row[cc.index] !== undefined && row[cc.index] !== null ? row[cc.index] : '';
  });

  return {
    date: dateStr,
    line_id: lineId,
    style: String(styleRaw || '').trim(),
    item: String(itemRaw || '').trim(),
    worker_count: totalWorkers > 0 ? totalWorkers : rawManpower,
    factory_workers: rawManpower,
    contact_op: rawContactOp,
    extra_columns: extraFields,
    per_head_cost: Number(row[cols.colPerHeadCost]) || 0,
    total_cost: Number(row[cols.colTotalCost]) || 0,
    production_qty: Number(row[cols.colProd]) || 0,
    production_dzn: Number(row[cols.colProdDzn]) || 0,
    cm_per_dzn: Number(row[cols.colCmPerDzn]) || 0,
    total_income: Number(row[cols.colTotalIncome]) || 0,
    net_profit: Number(row[cols.colNetProfit]) || 0,
    status: 'ACTIVE',
  };
}

/**
 * Fetch spreadsheet tab metadata and all LINE A-D row values via Google Sheets API v4.
 */
export async function fetchGoogleSheetState(spreadsheetId = DEFAULT_GOOGLE_SHEET_ID) {
  const token = await getGoogleSheetsAccessToken();
  if (!token) return null;

  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=properties.title,sheets.properties.title`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    }
  );
  if (!metaRes.ok) {
    const errText = await metaRes.text().catch(() => '');
    throw new Error(`Sheets metadata error (${metaRes.status}): ${errText}`);
  }
  const meta = await metaRes.json();

  const lineTabs = {};
  for (const s of meta?.sheets || []) {
    const title = s?.properties?.title;
    if (!title) continue;
    const match = title.match(/^\s*LINE[- ]?([A-D])\s*$/i);
    if (match) {
      lineTabs[match[1].toUpperCase()] = title;
    }
  }

  const orderedEntries = LINE_IDS.filter((id) => lineTabs[id]).map((id) => ({
    lineId: id,
    title: lineTabs[id],
    range: `'${lineTabs[id]}'!A1:P45`,
  }));

  if (orderedEntries.length === 0) return null;

  const rangeParams = orderedEntries
    .map((e) => `ranges=${encodeURIComponent(e.range)}`)
    .join('&');
  const batchRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchGet?${rangeParams}&valueRenderOption=UNFORMATTED_VALUE`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    }
  );
  if (!batchRes.ok) {
    const errText = await batchRes.text().catch(() => '');
    throw new Error(`Sheets batchGet error (${batchRes.status}): ${errText}`);
  }

  const batchJson = await batchRes.json();
  const valueRanges = batchJson?.valueRanges || [];

  const tabMetaByLine = {};
  const rowIndexByKey = {};
  const dailyProduction = [];
  const monthCounts = {};

  orderedEntries.forEach((entry, idx) => {
    const rows = valueRanges[idx]?.values || [];
    const cols = resolveColumnsFromHeader(rows[3] || []);
    const dateRowMap = {};

    for (let r = 4; r < rows.length; r++) {
      const row = rows[r] || [];
      const serial = row[cols.colDate];
      if (typeof serial !== 'number') continue;
      const dateStr = excelSerialToIsoDate(serial);
      if (!dateStr) continue;

      const mKey = dateStr.substring(0, 7);
      monthCounts[mKey] = (monthCounts[mKey] || 0) + 1;

      const record = parseSheetRowToRecord(row, entry.lineId, dateStr, cols);
      dailyProduction.push(record);
      const rowNum = r + 1;
      dateRowMap[dateStr] = rowNum;
      rowIndexByKey[`${dateStr}_${entry.lineId}`] = {
        lineId: entry.lineId,
        date: dateStr,
        rowNumber: rowNum,
        title: entry.title,
        cols,
        record,
      };
    }

    tabMetaByLine[entry.lineId] = {
      title: entry.title,
      cols,
      dateRowMap,
    };
  });

  const sheetMonth = Object.entries(monthCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;

  return {
    token,
    spreadsheetId,
    sheetTitle: meta?.properties?.title || '',
    sheetMonth,
    lines: LINE_IDS.filter((id) => tabMetaByLine[id]).map((id) => ({
      id,
      name: `LINE ${id}`,
      active: true,
    })),
    dailyProduction,
    tabMetaByLine,
    rowIndexByKey,
  };
}

function buildValueRangesForRecord(record, title, cols, rowNum) {
  const lineId = record.line_id;
  const colL = (c) => colIndexToLetter(c);

  if (record.status !== 'ACTIVE') {
    const updates = [
      { range: `'${title}'!${colL(cols.colLine)}${rowNum}`, values: [[lineId]] },
      { range: `'${title}'!${colL(cols.colStyle)}${rowNum}`, values: [['']] },
      {
        range: `'${title}'!${colL(cols.colItem)}${rowNum}`,
        values: [[record.explicit_holiday ? 'HOLIDAY' : '']],
      },
      { range: `'${title}'!${colL(cols.colManpower)}${rowNum}`, values: [['']] },
      { range: `'${title}'!${colL(cols.colPerHeadCost)}${rowNum}`, values: [['']] },
      { range: `'${title}'!${colL(cols.colTotalCost)}${rowNum}`, values: [['']] },
      { range: `'${title}'!${colL(cols.colProd)}${rowNum}`, values: [['']] },
      { range: `'${title}'!${colL(cols.colProdDzn)}${rowNum}`, values: [['']] },
      { range: `'${title}'!${colL(cols.colCmPerDzn)}${rowNum}`, values: [['']] },
      { range: `'${title}'!${colL(cols.colTotalIncome)}${rowNum}`, values: [['']] },
      { range: `'${title}'!${colL(cols.colNetProfit)}${rowNum}`, values: [['']] },
    ];
    if (cols.colContactOp !== -1) {
      updates.push({ range: `'${title}'!${colL(cols.colContactOp)}${rowNum}`, values: [['']] });
    }
    return updates;
  }

  const factoryWorkers = Math.max(0, Number(record.factory_workers) || 0);
  const contactOp = Math.max(0, Number(record.contact_op) || 0);
  const effectiveSheetMp = cols.colContactOp !== -1 ? factoryWorkers : factoryWorkers + contactOp;
  const perHeadCost = Math.max(0, Number(record.per_head_cost) || 0);
  const prodQty = Math.max(0, Number(record.production_qty) || 0);
  const cmPerDzn = Math.max(0, Number(record.cm_per_dzn) || 0);

  const mpRef = `${colL(cols.colManpower)}${rowNum}`;
  const phRef = `${colL(cols.colPerHeadCost)}${rowNum}`;
  const costRef = `${colL(cols.colTotalCost)}${rowNum}`;
  const prodRef = `${colL(cols.colProd)}${rowNum}`;
  const dznRef = `${colL(cols.colProdDzn)}${rowNum}`;
  const cmRef = `${colL(cols.colCmPerDzn)}${rowNum}`;
  const incRef = `${colL(cols.colTotalIncome)}${rowNum}`;

  const totalCostFormula =
    cols.colContactOp !== -1
      ? `=(${mpRef}+${colL(cols.colContactOp)}${rowNum})*${phRef}`
      : `=${phRef}*${mpRef}`;

  const updates = [
    { range: `'${title}'!${colL(cols.colLine)}${rowNum}`, values: [[lineId]] },
    { range: `'${title}'!${colL(cols.colStyle)}${rowNum}`, values: [[record.style || '']] },
    { range: `'${title}'!${colL(cols.colItem)}${rowNum}`, values: [[record.item || '']] },
    { range: `'${title}'!${mpRef}`, values: [[effectiveSheetMp]] },
    { range: `'${title}'!${phRef}`, values: [[perHeadCost]] },
    { range: `'${title}'!${costRef}`, values: [[totalCostFormula]] },
    { range: `'${title}'!${prodRef}`, values: [[prodQty]] },
    { range: `'${title}'!${dznRef}`, values: [[`=${prodRef}/12`]] },
    { range: `'${title}'!${cmRef}`, values: [[cmPerDzn]] },
    { range: `'${title}'!${incRef}`, values: [[`=${dznRef}*${cmRef}`]] },
    { range: `'${title}'!${colL(cols.colNetProfit)}${rowNum}`, values: [[`=${incRef}-${costRef}`]] },
  ];

  if (cols.colContactOp !== -1) {
    updates.push({
      range: `'${title}'!${colL(cols.colContactOp)}${rowNum}`,
      values: [[contactOp > 0 ? contactOp : '']],
    });
  }

  return updates;
}

/**
 * Push saved/updated/deleted records from Mobile Backend into the live Google Sheet
 * and update Firestore's sheet snapshot signatures so edits never bounce back.
 */
export async function syncRecordsToGoogleSheet(records, db = null, spreadsheetId = DEFAULT_GOOGLE_SHEET_ID) {
  if (!Array.isArray(records) || records.length === 0) {
    return { synced: false, reason: 'empty' };
  }

  const state = await fetchGoogleSheetState(spreadsheetId);
  if (!state || !state.sheetMonth) {
    return { synced: false, reason: 'sheet-unavailable' };
  }

  const targetRecords = records.filter(
    (r) => r?.date && r?.line_id && r.date.substring(0, 7) === state.sheetMonth
  );
  if (targetRecords.length === 0) {
    return { synced: false, reason: 'different-month', sheetMonth: state.sheetMonth };
  }

  const valueUpdateData = [];
  const signatureUpdates = {};

  for (const rec of targetRecords) {
    const tabMeta = state.tabMetaByLine[rec.line_id];
    if (!tabMeta) continue;
    const rowNum = tabMeta.dateRowMap[rec.date];
    if (!rowNum) continue;

    valueUpdateData.push(...buildValueRangesForRecord(rec, tabMeta.title, tabMeta.cols, rowNum));
    signatureUpdates[`${rec.date}_${rec.line_id}`] = canonicalRowSignature(rec);
  }

  if (valueUpdateData.length === 0) {
    return { synced: false, reason: 'no-matching-rows', sheetMonth: state.sheetMonth };
  }

  const writeRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${state.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: valueUpdateData,
      }),
      cache: 'no-store',
    }
  );

  if (!writeRes.ok) {
    const errText = await writeRes.text().catch(() => '');
    throw new Error(`Sheets batchUpdate failed (${writeRes.status}): ${errText}`);
  }

  if (db && Object.keys(signatureUpdates).length > 0) {
    try {
      const snapRef = db.collection('system_meta').doc(`sheet_snapshot_${state.sheetMonth}`);
      const snapDoc = await snapRef.get();
      const existingSigs = snapDoc.exists ? snapDoc.data()?.signatures || {} : {};
      await snapRef.set(
        {
          month: state.sheetMonth,
          signatures: { ...existingSigs, ...signatureUpdates },
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch (e) {
      console.warn('Could not update sheet snapshot signatures:', e.message);
    }
  }

  return {
    synced: true,
    sheetMonth: state.sheetMonth,
    updatedKeys: Object.keys(signatureUpdates),
  };
}

/**
 * Reconcile live Google Sheet edits into Firestore for the sheet's month using 3-way snapshot diffing.
 * - Any row edited directly in Google Sheets updates Firestore and the live dashboard.
 * - Any row previously saved on Mobile (where Sheet was still empty on first bootstrap) is preserved and synced to Sheet.
 */
export async function reconcileGoogleSheetWithFirestore(
  db,
  { spreadsheetId = DEFAULT_GOOGLE_SHEET_ID, notifyFn = null } = {}
) {
  if (!db) return null;

  const state = await fetchGoogleSheetState(spreadsheetId);
  if (!state || !state.sheetMonth) return null;

  const month = state.sheetMonth;
  const archiveRef = db.collection('monthly_archives').doc(month);
  const snapRef = db.collection('system_meta').doc(`sheet_snapshot_${month}`);
  const liveStateRef = db.collection('system_meta').doc('live_state');

  const [archiveDoc, snapDoc, liveStateDoc] = await Promise.all([
    archiveRef.get(),
    snapRef.get(),
    liveStateRef.get(),
  ]);

  const sheetMap = new Map();
  const sheetSigs = {};
  state.dailyProduction.forEach((r) => {
    const k = `${r.date}_${r.line_id}`;
    sheetMap.set(k, r);
    sheetSigs[k] = canonicalRowSignature(r);
  });

  if (!archiveDoc.exists) {
    const payload = {
      lines: state.lines,
      dailyProduction: state.dailyProduction,
      source: 'firestore',
      updatedAt: new Date().toISOString(),
    };
    await Promise.all([
      archiveRef.set(payload),
      snapRef.set({ month, signatures: sheetSigs, updatedAt: payload.updatedAt }),
      liveStateRef.set(
        { runningMonth: month, source: 'firestore', updatedAt: payload.updatedAt },
        { merge: true }
      ),
    ]);
    return { month, payload, changed: true };
  }

  const archiveData = archiveDoc.data();
  const fsRows = Array.isArray(archiveData?.dailyProduction) ? archiveData.dailyProduction : [];
  const fsMap = new Map();
  fsRows.forEach((r) => {
    if (r?.date && r?.line_id) {
      fsMap.set(`${r.date}_${r.line_id}`, r);
    }
  });

  const prevSigs = snapDoc.exists ? snapDoc.data()?.signatures || null : null;
  const mergedRows = [];
  const pushBackToSheet = [];
  let fsChanged = false;

  const allKeys = new Set([...fsMap.keys(), ...sheetMap.keys()]);

  for (const key of allKeys) {
    const fsRec = fsMap.get(key);
    const shRec = sheetMap.get(key);
    const shSig = sheetSigs[key];
    const prevSig = prevSigs ? prevSigs[key] : undefined;

    if (!prevSigs) {
      // First bootstrap of snapshot: keep active entries from either side without losing mobile entries
      if (fsRec?.status === 'ACTIVE' && (!shRec || shRec.status !== 'ACTIVE')) {
        mergedRows.push(fsRec);
        pushBackToSheet.push(fsRec);
      } else if (shRec && canonicalRowSignature(fsRec) !== shSig) {
        mergedRows.push(shRec);
        fsChanged = true;
      } else {
        mergedRows.push(fsRec || shRec);
      }
      continue;
    }

    if (shRec && shSig !== prevSig) {
      // Sheet changed since last snapshot -> pull Sheet edit into Firestore
      mergedRows.push(shRec);
      fsChanged = true;
    } else if (fsRec?.status === 'ACTIVE' && (!shRec || shRec.status !== 'ACTIVE') && shSig === prevSig) {
      // Mobile entry exists in Firestore while Sheet row is still empty -> push back to Sheet
      mergedRows.push(fsRec);
      pushBackToSheet.push(fsRec);
    } else if (fsRec) {
      mergedRows.push(fsRec);
    } else if (shRec) {
      mergedRows.push(shRec);
      fsChanged = true;
    }
  }

  mergedRows.sort((a, b) => {
    const lineDiff = (a.line_id || '').localeCompare(b.line_id || '');
    if (lineDiff !== 0) return lineDiff;
    return (a.date || '').localeCompare(b.date || '');
  });

  const linesList =
    Array.isArray(archiveData?.lines) && archiveData.lines.length >= 4
      ? archiveData.lines
      : state.lines;

  const cleanPayload = {
    lines: linesList,
    dailyProduction: mergedRows,
  };

  let pushedToSheet = false;
  if (pushBackToSheet.length > 0) {
    try {
      const pushRes = await syncRecordsToGoogleSheet(pushBackToSheet, null, spreadsheetId);
      if (pushRes?.synced) {
        pushedToSheet = true;
        pushBackToSheet.forEach((rec) => {
          sheetSigs[`${rec.date}_${rec.line_id}`] = canonicalRowSignature(rec);
        });
      }
    } catch (err) {
      console.warn('Push-back to Google Sheet failed:', err.message);
    }
  }

  if (fsChanged || pushedToSheet || !prevSigs || liveStateDoc.data()?.source !== 'firestore') {
    const nowIso = new Date().toISOString();
    await Promise.all([
      archiveRef.set({
        ...cleanPayload,
        source: 'firestore',
        updatedAt: nowIso,
      }),
      snapRef.set({
        month,
        signatures: sheetSigs,
        updatedAt: nowIso,
      }),
      liveStateRef.set(
        {
          runningMonth: month,
          source: 'firestore',
          updatedAt: nowIso,
        },
        { merge: true }
      ),
    ]);

    try {
      const archivePath = path.join(process.cwd(), 'src', 'data', `archive-${month}.json`);
      await fs.writeFile(archivePath, JSON.stringify(cleanPayload, null, 2));
      const backupPath = path.join(process.cwd(), 'src', 'data', 'live-backup.json');
      await fs.writeFile(backupPath, JSON.stringify(cleanPayload, null, 2));
    } catch {
      // Ignore read-only filesystem errors
    }

    if (fsChanged && notifyFn) {
      await notifyFn(mergedRows).catch(() => {});
    }
  }

  return { month, payload: cleanPayload, changed: fsChanged };
}
