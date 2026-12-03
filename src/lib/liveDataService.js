import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const XLSX = require('xlsx');
import fs from 'fs/promises';
import path from 'path';


function parseExcelDate(serial) {
  const ssf = XLSX.SSF || XLSX.default?.SSF;
  if (ssf && typeof ssf.parse_date_code === 'function') {
    return ssf.parse_date_code(serial);
  }
  const utcDays = Math.floor(serial - 25569);
  const dateInfo = new Date(utcDays * 86400 * 1000);
  return {
    y: dateInfo.getUTCFullYear(),
    m: dateInfo.getUTCMonth() + 1,
    d: dateInfo.getUTCDate()
  };
}

let cachedLivePayload = null;
let lastLiveFetchTime = 0;
let cachedRunningMonth = null;
const CACHE_TTL_MS = 10000; // 10s fresh cache

/**
 * Invalidate in-memory cache (called right after admin saves new data to Firestore).
 */
export function invalidateLiveCache(newRunningMonth = null) {
  cachedLivePayload = null;
  lastLiveFetchTime = 0;
  if (newRunningMonth) {
    cachedRunningMonth = newRunningMonth;
  }
}

/**
 * Check if a newly published active date is newer than lastNotifiedDate and send FCM push.
 */
export async function notifyIfNewProductionDate(dailyProduction) {
  try {
    if (!Array.isArray(dailyProduction) || dailyProduction.length === 0) return null;

    const activeDates = dailyProduction
      .filter(d => d.date && d.status === 'ACTIVE' && (Number(d.production_qty) > 0 || Number(d.total_income) > 0))
      .map(d => d.date)
      .sort();

    if (activeDates.length === 0) return null;

    const latestActiveDate = activeDates[activeDates.length - 1];
    const trackerFilePath = path.join(process.cwd(), 'src', 'data', 'last-notified-day.json');
    let lastNotifiedDate = null;

    try {
      const trackerFile = await fs.readFile(trackerFilePath, 'utf-8');
      lastNotifiedDate = JSON.parse(trackerFile)?.date;
    } catch (e) {}

    const { db, sendPushNotification } = await import('@/lib/firebase');

    if (db && !lastNotifiedDate) {
      try {
        const metaDoc = await db.collection('system_meta').doc('day_tracker').get();
        if (metaDoc.exists) {
          lastNotifiedDate = metaDoc.data()?.lastNotifiedDate;
        }
      } catch (e) {}
    }

    if (!lastNotifiedDate) {
      await fs.writeFile(trackerFilePath, JSON.stringify({ date: latestActiveDate, initializedAt: new Date().toISOString() }, null, 2)).catch(() => {});
      if (db) {
        await db.collection('system_meta').doc('day_tracker').set({
          lastNotifiedDate: latestActiveDate,
          initializedAt: new Date().toISOString(),
        }, { merge: true }).catch(() => {});
      }
      return { sent: false, reason: 'initialized', date: latestActiveDate };
    }

    if (latestActiveDate > lastNotifiedDate) {
      const [y, m, d] = latestActiveDate.split('-');
      const monthsNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const formattedDate = `${parseInt(d, 10)} ${monthsNames[parseInt(m, 10) - 1]} ${y}`;

      const pushRes = await sendPushNotification({
        title: `New Production Update (${formattedDate})`,
        body: `Production data for ${formattedDate} has been updated. Tap to check the latest stats.`,
        data: {
          date: latestActiveDate,
          url: '/',
        },
      });

      await fs.writeFile(trackerFilePath, JSON.stringify({ date: latestActiveDate, notifiedAt: new Date().toISOString() }, null, 2)).catch(() => {});
      if (db) {
        await db.collection('system_meta').doc('day_tracker').set({
          lastNotifiedDate: latestActiveDate,
          lastNotifiedAt: new Date().toISOString(),
        }, { merge: true }).catch(() => {});
      }
      return { sent: true, date: latestActiveDate, pushRes };
    }

    return { sent: false, reason: 'already-notified', date: latestActiveDate };
  } catch (pushErr) {
    console.error('Error during auto push notification check:', pushErr);
    return { sent: false, error: pushErr.message };
  }
}

/**
 * Determine the current running month based on Firestore live_state,
 * active production records in live-backup.json, or system date.
 */
export async function getRunningMonth() {
  if (cachedRunningMonth) {
    return cachedRunningMonth;
  }

  // 1. Check Firestore system_meta/live_state first
  try {
    const { db } = await import('@/lib/firebase');
    if (db) {
      const liveMeta = await db.collection('system_meta').doc('live_state').get();
      if (liveMeta.exists && liveMeta.data()?.runningMonth) {
        cachedRunningMonth = liveMeta.data().runningMonth;
        return cachedRunningMonth;
      }
    }
  } catch (e) {}

  // 2. Check live-backup.json on disk
  try {
    const backupPath = path.join(process.cwd(), 'src', 'data', 'live-backup.json');
    const content = await fs.readFile(backupPath, 'utf-8');
    const parsed = JSON.parse(content);
    if (parsed.dailyProduction && parsed.dailyProduction.length > 0) {
      const activeEntry = parsed.dailyProduction.find(d => d.date && d.status === 'ACTIVE' && d.date.length >= 7)
        || parsed.dailyProduction.find(d => d.date && d.date.length >= 7);
      if (activeEntry && activeEntry.date) {
        cachedRunningMonth = activeEntry.date.substring(0, 7);
        return cachedRunningMonth;
      }
    }
  } catch (e) {
    // Disk read failed or file missing
  }

  // 3. Fallback to current calendar month YYYY-MM
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  cachedRunningMonth = `${year}-${month}`;
  return cachedRunningMonth;
}

/**
 * Fetch and parse live production telemetry:
 * Serves from Firestore when system_meta/live_state is active (source === 'firestore'),
 * otherwise falls back to Google Sheets + disk backup.
 */
export async function getLiveProductionData(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedLivePayload && (now - lastLiveFetchTime < CACHE_TTL_MS)) {
    return {
      payload: cachedLivePayload,
      runningMonth: cachedRunningMonth || (await getRunningMonth()),
    };
  }

  // Reconcile live Google Sheet <-> Firestore so edits on either side appear seamlessly
  try {
    const { db } = await import('@/lib/firebase');
    if (db) {
      try {
        const { reconcileGoogleSheetWithFirestore } = await import('@/lib/googleSheetsSync');
        const synced = await reconcileGoogleSheetWithFirestore(db, {
          notifyFn: notifyIfNewProductionDate,
        });
        if (synced?.payload && synced?.month) {
          cachedRunningMonth = synced.month;
          cachedLivePayload = synced.payload;
          lastLiveFetchTime = Date.now();
          return { payload: synced.payload, runningMonth: synced.month };
        }
      } catch (syncErr) {
        console.warn('Google Sheet two-way reconcile skipped:', syncErr.message);
      }

      const liveMeta = await db.collection('system_meta').doc('live_state').get();
      if (liveMeta.exists && liveMeta.data()?.source === 'firestore' && liveMeta.data()?.runningMonth) {
        const fsRunningMonth = liveMeta.data().runningMonth;
        const monthDoc = await db.collection('monthly_archives').doc(fsRunningMonth).get();
        if (monthDoc.exists) {
          const docData = monthDoc.data();
          if (docData?.lines && Array.isArray(docData?.dailyProduction)) {
            const payload = {
              lines: docData.lines,
              dailyProduction: docData.dailyProduction,
            };
            cachedRunningMonth = fsRunningMonth;
            cachedLivePayload = payload;
            lastLiveFetchTime = Date.now();

            // Keep disk backups synced (non-blocking best-effort)
            try {
              const backupPath = path.join(process.cwd(), 'src', 'data', 'live-backup.json');
              await fs.writeFile(backupPath, JSON.stringify(payload, null, 2));
              const archivePath = path.join(process.cwd(), 'src', 'data', `archive-${fsRunningMonth}.json`);
              await fs.writeFile(archivePath, JSON.stringify(payload, null, 2));
            } catch (e) {}

            return { payload, runningMonth: fsRunningMonth };
          }
        }
      }
    }
  } catch (fsErr) {
    console.warn('Firestore live check failed, falling back:', fsErr.message);
  }

  const url = 'https://docs.google.com/spreadsheets/d/1sk_chMraCOx2frbK4RqUoU9M1XkGMAkjP2VgClhPJKo/export?format=xlsx';
  let fileBuffer;

  try {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`Google Sheets HTTP ${response.status}: ${response.statusText}`);
    }
    const arrayBuffer = await response.arrayBuffer();
    fileBuffer = Buffer.from(arrayBuffer);
  } catch (fetchErr) {
    console.warn("Live Google Sheets fetch failed, falling back to cached or backup data:", fetchErr.message);
    if (cachedLivePayload) {
      return {
        payload: cachedLivePayload,
        runningMonth: cachedRunningMonth || (await getRunningMonth()),
      };
    }
    const backupPath = path.join(process.cwd(), 'src', 'data', 'live-backup.json');
    try {
      const backupData = await fs.readFile(backupPath, 'utf-8');
      cachedLivePayload = JSON.parse(backupData);
      lastLiveFetchTime = Date.now();
      const runningMonth = await getRunningMonth();
      return { payload: cachedLivePayload, runningMonth };
    } catch (backupErr) {
      throw fetchErr;
    }
  }

  const workbook = XLSX.read(fileBuffer, { type: 'buffer', cellComments: true });
  const lines = [];
  const dailyProduction = [];

  workbook.SheetNames.forEach(sheetName => {
    const match = sheetName.match(/LINE[- ]([A-Z])/i);
    if (!match) return;

    const lineId = match[1].toUpperCase();
    lines.push({
      id: lineId,
      name: `LINE ${lineId}`,
      active: true,
    });

    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

    // Dynamic header resolution from Row 4 (index 3) to gracefully handle added/shifted columns (e.g. CONTACT OP)
    const headerRow = (data[3] || []).map(h => String(h || '').trim().toUpperCase());
    const findCol = (predicate, fallback) => {
      const idx = headerRow.findIndex(predicate);
      return idx !== -1 ? idx : fallback;
    };

    const colDate = findCol(h => h.includes('DATE'), 0);
    const colLine = findCol(h => h === 'LINE' || h.includes('LINE'), 1);
    const colStyle = findCol(h => h.includes('STYLE'), 2);
    const colItem = findCol(h => h.includes('ITEM'), 3);
    const colManpower = findCol(h => h.includes('MAN POWER') || h.includes('MANPOWER'), 4);
    const colContactOp = findCol(h => h.includes('CONTACT') && h.includes('OP'), -1);
    const colPerHeadCost = findCol(h => h.includes('PER HEAD') || h.includes('PER_HEAD'), colContactOp !== -1 ? 6 : 5);
    const colTotalCost = findCol(h => h === 'TOTAL COST' || (h.includes('TOTAL') && h.includes('COST')), colContactOp !== -1 ? 7 : 6);
    const colProd = findCol(h => h === 'PRODUCTION' || (h.startsWith('PRODUCTION') && !h.includes('DOZEN')), colContactOp !== -1 ? 8 : 7);
    const colProdDzn = findCol(h => h.includes('PRODUCTION') && h.includes('DOZEN'), colContactOp !== -1 ? 9 : 8);
    const colCmPerDzn = findCol(h => h.includes('CM') && h.includes('DOZEN'), colContactOp !== -1 ? 10 : 9);
    const colTotalIncome = findCol(h => h.includes('TOTAL INCOME') || (h.includes('TOTAL') && h.includes('INCOME')), colContactOp !== -1 ? 11 : 10);
    const colNetProfit = findCol(h => h.includes('LOSS/PROFIT') || h.includes('PROFIT') || h.includes('LOSS'), colContactOp !== -1 ? 12 : 11);

    // Identify any extra custom columns added to the sheet now or in the future
    const knownColIndices = new Set([
      colDate, colLine, colStyle, colItem, colManpower, colContactOp,
      colPerHeadCost, colTotalCost, colProd, colProdDzn, colCmPerDzn,
      colTotalIncome, colNetProfit
    ]);
    const customCols = [];
    headerRow.forEach((h, idx) => {
      if (h && !knownColIndices.has(idx) && idx > 0) {
        customCols.push({ name: String(data[3][idx] || h).trim(), index: idx });
      }
    });

    for (let i = 4; i < data.length; i++) {
      const row = data[i];
      if (!row || row.length === 0) continue;

      const dateSerial = row[colDate];
      if (!dateSerial || isNaN(dateSerial)) continue;

      const parsedDate = parseExcelDate(dateSerial);
      const dateStr = `${parsedDate.y}-${String(parsedDate.m).padStart(2, '0')}-${String(parsedDate.d).padStart(2, '0')}`;

      const isExplicitHoliday = 
        String(row[colStyle] || '').toUpperCase().includes('FRIDAY') || 
        String(row[colItem] || '').toUpperCase().includes('FRIDAY') ||
        String(row[colStyle] || '').toUpperCase().includes('HOLIDAY') ||
        String(row[colItem] || '').toUpperCase().includes('HOLIDAY');

      const rawManpower = Number(row[colManpower]) || 0;
      const rawContactOp = colContactOp !== -1 ? (Number(row[colContactOp]) || 0) : 0;
      const totalWorkers = rawManpower + rawContactOp;

      const hasProductionData = 
        (row[colManpower] !== undefined && row[colManpower] !== null && String(row[colManpower]).trim() !== '') ||
        (colContactOp !== -1 && row[colContactOp] !== undefined && Number(row[colContactOp]) > 0) ||
        (row[colTotalCost] !== undefined && Number(row[colTotalCost]) > 0) ||
        (row[colProd] !== undefined && Number(row[colProd]) > 0) ||
        (row[colTotalIncome] !== undefined && Number(row[colTotalIncome]) > 0) ||
        (row[colStyle] && String(row[colStyle]).trim() !== '') ||
        (row[colItem] && String(row[colItem]).trim() !== '');

      if (isExplicitHoliday || !hasProductionData) {
        dailyProduction.push({
          date: dateStr,
          line_id: lineId,
          status: 'HOLIDAY',
        });
        continue;
      }

      const extraFields = {};
      customCols.forEach(cc => {
        extraFields[cc.name] = row[cc.index] !== undefined && row[cc.index] !== null ? row[cc.index] : '';
      });

      dailyProduction.push({
        date: dateStr,
        line_id: lineId,
        style: row[colStyle] || '',
        item: row[colItem] || '',
        worker_count: totalWorkers > 0 ? totalWorkers : rawManpower,
        factory_workers: rawManpower,
        contact_op: rawContactOp,
        extra_columns: extraFields,
        per_head_cost: Number(row[colPerHeadCost]) || 0,
        total_cost: Number(row[colTotalCost]) || 0,
        production_qty: Number(row[colProd]) || 0,
        production_dzn: Number(row[colProdDzn]) || 0,
        cm_per_dzn: Number(row[colCmPerDzn]) || 0,
        total_income: Number(row[colTotalIncome]) || 0,
        net_profit: Number(row[colNetProfit]) || 0,
        status: 'ACTIVE',
      });
    }
  });

  // Parse Hourly Report if present
  try {
    const hourlySheet = workbook.Sheets['HOURLY P. Report'];
    if (hourlySheet) {
      const hData = XLSX.utils.sheet_to_json(hourlySheet, { header: 1 });
      let reportDateStr = null;

      for (let r = 0; r < Math.min(10, hData.length); r++) {
        if (!hData[r]) continue;
        for (let c = 0; c < hData[r].length; c++) {
          const cellValue = String(hData[r][c] || '').trim().toLowerCase();
          if (cellValue === 'date :' || cellValue === 'date:') {
            for (let k = 1; k < 5; k++) {
              const maybeDate = hData[r][c + k];
              if (maybeDate && !isNaN(maybeDate) && typeof maybeDate === 'number') {
                const parsedHDate = parseExcelDate(maybeDate);
                reportDateStr = `${parsedHDate.y}-${String(parsedHDate.m).padStart(2, '0')}-${String(parsedHDate.d).padStart(2, '0')}`;
                break;
              }
            }
          }
        }
        if (reportDateStr) break;
      }

      if (reportDateStr) {
        let timeLabels = [];
        for (let r = 0; r < Math.min(10, hData.length); r++) {
          if (hData[r] && hData[r].includes('1ST')) {
            const startIndex = hData[r].indexOf('1ST');
            timeLabels = hData[r].slice(startIndex, startIndex + 11).map(String);
            break;
          }
        }
        if (timeLabels.length === 0) {
          timeLabels = ['1ST', '2ND', '3RD', '4TH', '5TH', '6TH', '7TH', '8TH', '9TH', '10TH', '11TH'];
        }

        const hourlyParsed = {
          date: reportDateStr,
          timeLabels: timeLabels,
          lines: [],
        };

        for (let i = 0; i < hData.length; i++) {
          const row = hData[i] || [];
          let lineId = null;
          let lineColIndex = 0;
          for (let c = 0; c < Math.min(3, row.length); c++) {
            const val = String(row[c] || '').trim().toUpperCase();
            if (['A', 'B', 'C', 'D'].includes(val)) {
              lineId = val;
              lineColIndex = c;
              break;
            }
          }

          if (lineId) {
            const targetRow = row;
            const actualRow = hData[i + 1] || [];

            let dataStartIndex = lineColIndex + 5;
            for (let c = 0; c < targetRow.length; c++) {
              if (String(targetRow[c]).includes('TARGET')) {
                dataStartIndex = c + 1;
                break;
              }
            }

            let actualStartIndex = lineColIndex + 5;
            for (let c = 0; c < actualRow.length; c++) {
              if (String(actualRow[c]).includes('ACTUAL')) {
                actualStartIndex = c + 1;
                break;
              }
            }

            const actualRowIdx = i + 1;
            const notes = [];
            for (let h = 0; h < 11; h++) {
              const colIdx = actualStartIndex + h;
              const cellRef = XLSX.utils.encode_cell({ r: actualRowIdx, c: colIdx });
              const cellObj = hourlySheet[cellRef];
              if (cellObj && cellObj.c && cellObj.c.length > 0) {
                const noteText = cellObj.c.map(c => c.t).filter(Boolean).join('; ').trim();
                notes.push(noteText || null);
              } else {
                notes.push(null);
              }
            }

            hourlyParsed.lines.push({
              line_id: lineId,
              buyer: targetRow[lineColIndex + 1] || 'N/A',
              style: targetRow[lineColIndex + 2] || 'N/A',
              item: targetRow[lineColIndex + 3] || 'N/A',
              mp: targetRow[lineColIndex + 4] || 0,
              target: targetRow.slice(dataStartIndex, dataStartIndex + 11).map(v => (v === undefined || v === null || String(v).trim() === '') ? null : Number(v)),
              actual: actualRow.slice(actualStartIndex, actualStartIndex + 11).map(v => (v === undefined || v === null || String(v).trim() === '') ? null : Number(v)),
              notes: notes,
            });
          }
        }

        const archiveDir = path.join(process.cwd(), 'src', 'data', 'hourly-archives');
        try { await fs.mkdir(archiveDir, { recursive: true }); } catch (e) {}

        const archivePath = path.join(archiveDir, `${reportDateStr}.json`);
        await fs.writeFile(archivePath, JSON.stringify(hourlyParsed, null, 2)).catch(() => {});

        try {
          const { db } = await import('@/lib/firebase');
          if (db) {
            await db.collection('hourly_archives').doc(reportDateStr).set(hourlyParsed);
          }
        } catch (firebaseError) {}
      }
    }
  } catch (archiveError) {
    console.error('Error auto-archiving hourly report:', archiveError);
  }

  const payload = {
    lines,
    dailyProduction,
  };

  // Determine current running month from latest active production data
  let detectedMonth = null;
  if (dailyProduction.length > 0) {
    const activeMonths = dailyProduction
      .filter(d => d.date && d.status === 'ACTIVE' && d.date.length >= 7)
      .map(d => d.date.substring(0, 7))
      .sort();
    if (activeMonths.length > 0) {
      detectedMonth = activeMonths[activeMonths.length - 1];
    } else {
      const anyMonths = dailyProduction
        .filter(d => d.date && d.date.length >= 7)
        .map(d => d.date.substring(0, 7))
        .sort();
      if (anyMonths.length > 0) {
        detectedMonth = anyMonths[anyMonths.length - 1];
      }
    }
  }
  if (!detectedMonth) {
    const nowObj = new Date();
    detectedMonth = `${nowObj.getFullYear()}-${String(nowObj.getMonth() + 1).padStart(2, '0')}`;
  }

  cachedRunningMonth = detectedMonth;
  cachedLivePayload = payload;
  lastLiveFetchTime = Date.now();

  // Save backup to disk
  try {
    const backupPath = path.join(process.cwd(), 'src', 'data', 'live-backup.json');
    await fs.writeFile(backupPath, JSON.stringify(payload, null, 2));
  } catch (e) {}

  // Save running month archive file to disk so static scans always include it
  try {
    if (detectedMonth) {
      const archivePath = path.join(process.cwd(), 'src', 'data', `archive-${detectedMonth}.json`);
      await fs.writeFile(archivePath, JSON.stringify(payload, null, 2));
    }
  } catch (e) {}

  // Auto-backup current month to Firebase (only if not managed by Firestore Admin Entry)
  try {
    if (detectedMonth) {
      const { db } = await import('@/lib/firebase');
      if (db) {
        const existing = await db.collection('monthly_archives').doc(detectedMonth).get();
        if (!existing.exists || existing.data()?.source !== 'firestore') {
          await db.collection('monthly_archives').doc(detectedMonth).set(payload);
        }
      }
    }
  } catch (firebaseError) {}

  // Push notifications for new production date
  await notifyIfNewProductionDate(dailyProduction);

  return { payload, runningMonth: detectedMonth };
}
