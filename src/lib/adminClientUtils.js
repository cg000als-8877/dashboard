export function getTodayDateString() {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}

export function createBlankLineDraft(lineId) {
  return {
    line_id: lineId,
    status: 'ACTIVE',
    style: '',
    item: '',
    factory_workers: '',
    contact_op: '',
    per_head_cost: '',
    production_qty: '',
    cm_per_dzn: '',
  };
}

export function createEmptyDayDrafts() {
  return {
    A: createBlankLineDraft('A'),
    B: createBlankLineDraft('B'),
    C: createBlankLineDraft('C'),
    D: createBlankLineDraft('D'),
  };
}

export function recordToDraft(lineId, record) {
  if (!record || record.status === 'HOLIDAY') {
    return {
      line_id: lineId,
      status: 'HOLIDAY',
      style: '',
      item: '',
      factory_workers: '',
      contact_op: '',
      per_head_cost: '',
      production_qty: '',
      cm_per_dzn: '',
    };
  }
  const fw =
    record.factory_workers !== undefined && record.factory_workers !== null
      ? record.factory_workers
      : record.worker_count || 0;
  return {
    line_id: lineId,
    status: 'ACTIVE',
    style: record.style || '',
    item: record.item || '',
    factory_workers: fw === 0 ? '' : String(fw),
    contact_op: !record.contact_op ? '' : String(record.contact_op),
    per_head_cost: !record.per_head_cost ? '' : String(record.per_head_cost),
    production_qty: !record.production_qty ? '' : String(record.production_qty),
    cm_per_dzn: !record.cm_per_dzn ? '' : String(record.cm_per_dzn),
  };
}

export function recordToCarryoverDraft(lineId, record) {
  if (!record || record.status !== 'ACTIVE') {
    return createBlankLineDraft(lineId);
  }
  const fw =
    record.factory_workers !== undefined && record.factory_workers !== null
      ? Number(record.factory_workers) || 0
      : Number(record.worker_count) || 0;
  return {
    line_id: lineId,
    status: 'ACTIVE',
    style: record.style || '',
    item: record.item || '',
    factory_workers: String(fw),
    contact_op: String(Number(record.contact_op) || 0),
    per_head_cost: String(Number(record.per_head_cost) || 0),
    production_qty: String(Number(record.production_qty) || 0),
    cm_per_dzn: String(Number(record.cm_per_dzn) || 0),
  };
}

export function formatMoney(value) {
  const num = Math.round(Number(value) || 0);
  const absStr = Math.abs(num).toLocaleString();
  if (num < 0) return `BDT -${absStr}`;
  return `BDT ${absStr}`;
}

export function formatNum(value) {
  return Math.round(Number(value) || 0).toLocaleString();
}
