export const KAIZEN_COLUMNS = [
  { key: 'controlNo', label: 'Control No', group: 'request', owner: 'auto', type: 'text', required: true, minWidth: 'min-w-[100px]' },
  { key: 'requestedDate', label: 'Requested Date', group: 'request', owner: 'gl', type: 'date', required: true, minWidth: 'min-w-[108px]' },
  { key: 'shift', label: 'Shift', group: 'request', owner: 'gl', type: 'select', required: true, minWidth: 'min-w-[74px]' },
  { key: 'plant', label: 'Plant', group: 'request', owner: 'gl', type: 'text', required: true, minWidth: 'min-w-[82px]', listId: 'list-plants' },
  { key: 'requestingDeptLine', label: 'Requesting dept/line', group: 'request', owner: 'gl', type: 'text', required: true, minWidth: 'min-w-[138px]', listId: 'list-depts' },
  { key: 'kaizenName', label: 'Kaizen name', group: 'request', owner: 'gl', type: 'text', required: true, minWidth: 'min-w-[175px]' },
  { key: 'qty', label: 'Qty', group: 'request', owner: 'gl', type: 'number', required: true, minWidth: 'min-w-[54px]' },
  { key: 'requestedBy', label: 'Requested by', group: 'request', owner: 'gl', type: 'text', required: true, minWidth: 'min-w-[112px]' },
  { key: 'contactNumber', label: 'Contact number', group: 'request', owner: 'gl', type: 'text', required: false, minWidth: 'min-w-[110px]' },
  { key: 'kaizenPriorityPurpose', label: 'Kaizen priority (Mention purpose)', group: 'priority', owner: 'admin', type: 'text', required: false, minWidth: 'min-w-[170px]', listId: 'list-purposes' },
  { key: 'priorityRequiredDate', label: 'Kaizen priority required date', group: 'priority', owner: 'admin', type: 'date', required: false, minWidth: 'min-w-[135px]' },
  { key: 'startDate', label: 'Kaizen start date', group: 'execution', owner: 'admin', type: 'date', required: false, minWidth: 'min-w-[108px]' },
  { key: 'completionDate', label: 'Kaizen completion date', group: 'execution', owner: 'admin', type: 'date', required: false, minWidth: 'min-w-[118px]' },
  { key: 'carryoutBy', label: 'Kaizen carryout by', group: 'execution', owner: 'admin', type: 'text', required: false, minWidth: 'min-w-[118px]', listId: 'list-carryout' },
  { key: 'reasonForPending', label: 'Reason for pending', group: 'execution', owner: 'admin', type: 'text', required: false, minWidth: 'min-w-[150px]' },
  { key: 'countermeasure', label: 'Countermeasure', group: 'execution', owner: 'admin', type: 'text', required: false, minWidth: 'min-w-[155px]' },
  { key: 'kaizenStatus', label: 'Kaizen status', group: 'execution', owner: 'admin', type: 'select', required: true, minWidth: 'min-w-[114px]' },
  { key: 'takenByRequestorName', label: "Kaizen taken by (Requestor's Name)", group: 'handover', owner: 'gl', type: 'text', required: false, minWidth: 'min-w-[155px]' },
];

export const GL_EDITABLE_FIELDS = KAIZEN_COLUMNS
  .filter((col) => col.owner === 'gl')
  .map((col) => col.key);

export const ADMIN_EDITABLE_FIELDS = KAIZEN_COLUMNS
  .filter((col) => col.owner === 'admin')
  .map((col) => col.key);

/**
 * Returns true when the current role is permitted to edit a monitoring column.
 * On 'create', Admin can also fill Request Details so brand-new entries remain valid.
 */
export function canRoleEditField(key, isAdmin, mode = 'edit') {
  if (key === 'controlNo') return false;
  if (isAdmin) {
    if (mode === 'create' && key !== 'takenByRequestorName') {
      return true;
    }
    return ADMIN_EDITABLE_FIELDS.includes(key);
  }
  return GL_EDITABLE_FIELDS.includes(key);
}

/**
 * Builds a minimal payload containing only fields editable by the current role,
 * preventing concurrent edits from overwriting the other department's fields.
 */
export function pickRoleEditablePayload(draft, isAdmin, mode = 'edit') {
  const payload = {};
  for (const col of KAIZEN_COLUMNS) {
    if (!canRoleEditField(col.key, isAdmin, mode)) continue;
    payload[col.key] = col.key === 'qty' ? Number(draft.qty) || 1 : draft[col.key];
  }
  return payload;
}

export const SHIFT_OPTIONS = ['Yellow', 'White'];

export const STATUS_OPTIONS = [
  'Pending',
  'In Progress',
  'Completed',
  'On Hold',
  'Cancelled',
];

export const STATUS_BADGE_STYLES = {
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  'In Progress': 'bg-sky-50 text-sky-800 border-sky-200',
  Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'On Hold': 'bg-orange-50 text-orange-800 border-orange-200',
  Cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const SHIFT_BADGE_STYLES = {
  Yellow: 'bg-amber-50 text-amber-900 border-amber-200',
  White: 'bg-white text-slate-700 border-slate-300',
};

export const GROUP_HEADER_STYLES = {
  request: 'bg-slate-200 text-slate-800 border-slate-300',
  priority: 'bg-orange-100 text-orange-950 border-orange-200',
  execution: 'bg-white text-slate-800 border-slate-200',
  handover: 'bg-slate-200 text-slate-800 border-slate-300',
};

export function createEmptyKaizenDraft(defaultShift = 'Yellow', controlNo = '') {
  const today = new Date().toISOString().slice(0, 10);
  return {
    controlNo,
    requestedDate: today,
    shift: defaultShift === 'White' ? 'White' : 'Yellow',
    plant: '',
    requestingDeptLine: '',
    kaizenName: '',
    qty: 1,
    requestedBy: '',
    contactNumber: '',
    kaizenPriorityPurpose: '',
    priorityRequiredDate: '',
    startDate: '',
    completionDate: '',
    carryoutBy: '',
    reasonForPending: '',
    countermeasure: '',
    kaizenStatus: 'Pending',
    takenByRequestorName: '',
  };
}
