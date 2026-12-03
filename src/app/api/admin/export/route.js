import { NextResponse } from 'next/server';
import { createRequire } from 'module';
import { getAdminSessionFromCookies } from '@/lib/adminAuth';
import { db } from '@/lib/firebase';
import { getRunningMonth } from '@/lib/liveDataService';
import { LINE_IDS } from '@/lib/lineFormula';

const require = createRequire(import.meta.url);
const XLSX = require('xlsx');

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const session = await getAdminSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const runningMonth = await getRunningMonth();
    const monthParam = searchParams.get('month');
    const month = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : runningMonth;

    let rows = [];
    if (db) {
      const doc = await db.collection('monthly_archives').doc(month).get();
      if (doc.exists && Array.isArray(doc.data()?.dailyProduction)) {
        rows = doc.data().dailyProduction;
      }
    }

    const wb = XLSX.utils.book_new();
    const headers = [
      'DATE',
      'LINE',
      'STYLE',
      'ITEM',
      'TOTAL MAN POWER',
      'CONTACT OP',
      'PER HEAD COST BDT',
      'TOTAL COST',
      'PRODUCTION',
      'PRODUCTION PER DOZEN',
      'CM PER DOZEN',
      'TOTAL INCOME BDT',
      'LOSS/PROFIT',
      'STATUS',
    ];

    for (const lineId of LINE_IDS) {
      const lineRows = rows
        .filter((r) => r.line_id === lineId)
        .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

      const sheetData = [
        [`BYZID APPARELS (PVT) LTD — LINE ${lineId} (${month})`],
        [],
        [],
        headers,
        ...lineRows.map((r) => {
          if (r.status !== 'ACTIVE') {
            return [r.date, lineId, '', 'HOLIDAY', '', '', '', '', '', '', '', '', '', 'HOLIDAY'];
          }
          return [
            r.date,
            lineId,
            r.style || '',
            r.item || '',
            r.factory_workers ?? r.worker_count ?? 0,
            r.contact_op ?? 0,
            r.per_head_cost ?? 0,
            r.total_cost ?? 0,
            r.production_qty ?? 0,
            r.production_dzn ?? 0,
            r.cm_per_dzn ?? 0,
            r.total_income ?? 0,
            r.net_profit ?? 0,
            'ACTIVE',
          ];
        }),
      ];

      const ws = XLSX.utils.aoa_to_sheet(sheetData);
      XLSX.utils.book_append_sheet(wb, ws, `LINE-${lineId}`);
    }

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="BAPL-${month}.xlsx"`,
      },
    });
  } catch (error) {
    console.error('Export error:', error);
    return NextResponse.json({ error: error.message || 'Export failed' }, { status: 500 });
  }
}
