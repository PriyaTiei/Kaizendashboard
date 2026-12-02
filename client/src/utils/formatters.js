const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function toDateInputValue(value) {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function formatDateDisplay(value) {
  if (!value) return '—';
  const iso = toDateInputValue(value);
  if (!iso) return '—';
  const [y, m, day] = iso.split('-');
  const monthIdx = Number(m) - 1;
  return `${day}-${MONTHS[monthIdx] || m}-${y}`;
}

export function isRecordOverdue(record) {
  if (!record || !record.priorityRequiredDate) return false;
  if (record.kaizenStatus === 'Completed' || record.kaizenStatus === 'Cancelled') {
    return false;
  }
  const reqIso = toDateInputValue(record.priorityRequiredDate);
  const todayIso = new Date().toISOString().slice(0, 10);
  return Boolean(reqIso && reqIso < todayIso);
}

export function recordToDraft(record) {
  return {
    controlNo: record.controlNo || '',
    requestedDate: toDateInputValue(record.requestedDate),
    shift: record.shift || 'Yellow',
    plant: record.plant || '',
    requestingDeptLine: record.requestingDeptLine || '',
    kaizenName: record.kaizenName || '',
    qty: record.qty ?? 1,
    requestedBy: record.requestedBy || '',
    contactNumber: record.contactNumber || '',
    kaizenPriorityPurpose: record.kaizenPriorityPurpose || '',
    priorityRequiredDate: toDateInputValue(record.priorityRequiredDate),
    startDate: toDateInputValue(record.startDate),
    completionDate: toDateInputValue(record.completionDate),
    carryoutBy: record.carryoutBy || '',
    reasonForPending: record.reasonForPending || '',
    countermeasure: record.countermeasure || '',
    kaizenStatus: record.kaizenStatus || 'Pending',
    takenByRequestorName: record.takenByRequestorName || '',
  };
}
