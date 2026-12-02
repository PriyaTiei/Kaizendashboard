export const KAIZEN_COLUMNS = [
  { key: 'controlNo', label: 'Control No', group: 'request', type: 'text', required: true, minWidth: 'min-w-[100px]' },
  { key: 'requestedDate', label: 'Requested Date', group: 'request', type: 'date', required: true, minWidth: 'min-w-[108px]' },
  { key: 'shift', label: 'Shift', group: 'request', type: 'select', required: true, minWidth: 'min-w-[74px]' },
  { key: 'plant', label: 'Plant', group: 'request', type: 'text', required: true, minWidth: 'min-w-[82px]', listId: 'list-plants' },
  { key: 'requestingDeptLine', label: 'Requesting dept/line', group: 'request', type: 'text', required: true, minWidth: 'min-w-[138px]', listId: 'list-depts' },
  { key: 'kaizenName', label: 'Kaizen name', group: 'request', type: 'text', required: true, minWidth: 'min-w-[175px]' },
  { key: 'qty', label: 'Qty', group: 'request', type: 'number', required: true, minWidth: 'min-w-[54px]' },
  { key: 'requestedBy', label: 'Requested by', group: 'request', type: 'text', required: true, minWidth: 'min-w-[112px]' },
  { key: 'contactNumber', label: 'Contact number', group: 'request', type: 'text', required: false, minWidth: 'min-w-[110px]' },
  { key: 'kaizenPriorityPurpose', label: 'Kaizen priority (Mention purpose)', group: 'priority', type: 'text', required: false, minWidth: 'min-w-[170px]', listId: 'list-purposes' },
  { key: 'priorityRequiredDate', label: 'Kaizen priority required date', group: 'priority', type: 'date', required: false, minWidth: 'min-w-[135px]' },
  { key: 'startDate', label: 'Kaizen start date', group: 'execution', type: 'date', required: false, minWidth: 'min-w-[108px]' },
  { key: 'completionDate', label: 'Kaizen completion date', group: 'execution', type: 'date', required: false, minWidth: 'min-w-[118px]' },
  { key: 'carryoutBy', label: 'Kaizen carryout by', group: 'execution', type: 'text', required: false, minWidth: 'min-w-[118px]', listId: 'list-carryout' },
  { key: 'reasonForPending', label: 'Reason for pending', group: 'execution', type: 'text', required: false, minWidth: 'min-w-[150px]' },
  { key: 'countermeasure', label: 'Countermeasure', group: 'execution', type: 'text', required: false, minWidth: 'min-w-[155px]' },
  { key: 'kaizenStatus', label: 'Kaizen status', group: 'execution', type: 'select', required: true, minWidth: 'min-w-[114px]' },
  { key: 'takenByRequestorName', label: "Kaizen taken by (Requestor's Name)", group: 'handover', type: 'text', required: false, minWidth: 'min-w-[155px]' },
];

export const SHIFT_OPTIONS = ['Yellow', 'White'];

export const STATUS_OPTIONS = [
  'Pending',
  'In Progress',
  'Completed',
  'On Hold',
  'Cancelled',
];

export const STATUS_BADGE_STYLES = {
  Pending: 'bg-amber-50 text-amber-800 border-amber-200/80',
  'In Progress': 'bg-sky-50 text-sky-800 border-sky-200/80',
  Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
  'On Hold': 'bg-orange-50 text-orange-800 border-orange-200/80',
  Cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const SHIFT_BADGE_STYLES = {
  Yellow: 'bg-amber-50 text-amber-900 border-amber-200/90',
  White: 'bg-white text-slate-700 border-slate-200 shadow-[0_1px_1px_rgba(15,23,42,0.03)]',
};

export const GROUP_HEADER_STYLES = {
  request: 'bg-slate-50 text-slate-700 border-slate-200',
  priority: 'bg-amber-50 text-amber-950 border-amber-200',
  execution: 'bg-white text-slate-700 border-slate-200',
  handover: 'bg-slate-50 text-slate-700 border-slate-200',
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
