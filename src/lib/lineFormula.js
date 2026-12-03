export const DEFAULT_LINES = [
  { id: 'A', name: 'LINE A', active: true },
  { id: 'B', name: 'LINE B', active: true },
  { id: 'C', name: 'LINE C', active: true },
  { id: 'D', name: 'LINE D', active: true },
];

export const LINE_IDS = ['A', 'B', 'C', 'D'];

export function computeLineRecord(date, lineId, input = {}) {
  const status = input?.status === 'HOLIDAY' ? 'HOLIDAY' : 'ACTIVE';
  if (status === 'HOLIDAY') {
    return {
      date,
      line_id: lineId,
      status: 'HOLIDAY',
      ...(input?.explicit_holiday ? { explicit_holiday: true } : {}),
    };
  }

  const styleStr = String(input.style || '').trim();
  const itemStr = String(input.item || '').trim();
  const factoryWorkers = Math.max(0, Number(input.factory_workers) || 0);
  const contactOp = Math.max(0, Number(input.contact_op) || 0);
  const totalWorkers = factoryWorkers + contactOp;
  const perHeadCost = Math.max(0, Number(input.per_head_cost) || 0);
  const totalCost = Math.round(totalWorkers * perHeadCost * 100) / 100;
  const productionQty = Math.max(0, Number(input.production_qty) || 0);
  const productionDzn = Math.round((productionQty / 12) * 100000000) / 100000000;
  const cmPerDzn = Math.max(0, Number(input.cm_per_dzn) || 0);
  const totalIncome = Math.round(productionDzn * cmPerDzn * 100) / 100;
  const netProfit = Math.round((totalIncome - totalCost) * 100) / 100;

  // Empty active draft (no manpower, no output, no style/item) stays inactive so it doesn't count as an active line/day
  if (
    !styleStr &&
    !itemStr &&
    totalWorkers === 0 &&
    productionQty === 0 &&
    totalCost === 0 &&
    totalIncome === 0
  ) {
    return {
      date,
      line_id: lineId,
      status: 'HOLIDAY',
    };
  }

  return {
    date,
    line_id: lineId,
    style: styleStr,
    item: itemStr,
    worker_count: totalWorkers,
    factory_workers: factoryWorkers,
    contact_op: contactOp,
    extra_columns:
      input.extra_columns && typeof input.extra_columns === 'object'
        ? input.extra_columns
        : {},
    per_head_cost: perHeadCost,
    total_cost: totalCost,
    production_qty: productionQty,
    production_dzn: productionDzn,
    cm_per_dzn: cmPerDzn,
    total_income: totalIncome,
    net_profit: netProfit,
    status: 'ACTIVE',
  };
}

export function buildEmptyMonthScaffold(month) {
  const [yearStr, monStr] = month.split('-');
  const year = parseInt(yearStr, 10);
  const mon = parseInt(monStr, 10);
  const daysInMonth = new Date(year, mon, 0).getDate();
  const dailyProduction = [];

  for (const lineId of LINE_IDS) {
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${yearStr}-${monStr}-${String(day).padStart(2, '0')}`;
      dailyProduction.push({
        date: dateStr,
        line_id: lineId,
        status: 'HOLIDAY',
      });
    }
  }

  return {
    lines: DEFAULT_LINES,
    dailyProduction,
  };
}
