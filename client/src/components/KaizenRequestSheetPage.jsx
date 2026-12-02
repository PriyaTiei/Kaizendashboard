import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clipboard,
  ImagePlus,
  Loader2,
  Maximize2,
  Printer,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { kaizenApi } from '../api/kaizenApi';
import { SHIFT_OPTIONS, STATUS_OPTIONS } from '../constants/columns';
import { toDateInputValue } from '../utils/formatters';

const CATEGORY_OPTIONS = [
  'Safety',
  'Quality',
  'Moral improvement',
  '4s improvement',
  'Production',
  'Others',
];

const PILLAR_GRID = [
  ['4S', 'APM', 'TRM'],
  ['STW', 'LPM', 'DPM'],
  ['OM', 'QPM', 'CaPM'],
  ['CPM', 'SH', 'EI'],
];

function createEmptyDayLogs() {
  return [1, 2, 3, 4].map((day) => ({
    day,
    startDate: '',
    completeDate: '',
    startTime: '',
    completeTime: '',
    totalTime: '',
  }));
}

function normalizeDayLogs(existingLogs, fallbackStartDate = '', fallbackCompleteDate = '') {
  const base = createEmptyDayLogs();
  if (Array.isArray(existingLogs) && existingLogs.length > 0) {
    existingLogs.slice(0, 4).forEach((entry, idx) => {
      base[idx] = {
        day: Number(entry?.day) || idx + 1,
        startDate: entry?.startDate || '',
        completeDate: entry?.completeDate || '',
        startTime: entry?.startTime || '',
        completeTime: entry?.completeTime || '',
        totalTime: entry?.totalTime || '',
      };
    });
  }
  if (!base[0].startDate && fallbackStartDate) {
    base[0].startDate = fallbackStartDate;
  }
  if (!base[0].completeDate && fallbackCompleteDate) {
    base[0].completeDate = fallbackCompleteDate;
  }
  return base;
}

function calcTimeDuration(startTime, completeTime) {
  if (!startTime || !completeTime) return '';
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = completeTime.split(':').map(Number);
  if ([sh, sm, eh, em].some(Number.isNaN)) return '';
  const diffMin = eh * 60 + em - (sh * 60 + sm);
  if (diffMin <= 0) return '';
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

function buildEmptySheetDraft() {
  const today = new Date().toISOString().slice(0, 10);
  return {
    requestDeptSlNo: '',
    requestedDate: today,
    shift: 'Yellow',
    kaizenName: '',
    priorityCategory: '',
    purposeDetail: '',
    kaizenPriorityPurpose: '',
    requestedBy: '',
    contactNumber: '',
    plant: '',
    requestingDeptLine: '',
    machine: '',
    priorityRequiredDate: '',
    material: '',
    qty: 1,
    thickness: '',
    reworkReason: '',
    reworkTl: '',
    reworkGl: '',
    pillarTags: [],
    auditDate: '',
    gapPointSlNo: '',
    dayLogs: createEmptyDayLogs(),
    totalWorkTime: '',
    drawingCheckedTl: '',
    drawingCheckedGl: '',
    estimation: {
      materialCost: '',
      manHrsCost: '',
      process: '',
      machineCost: '',
      finalCost: '',
    },
    qualityConfirmation: {
      dimension: '',
      painting: 'NOT DONE',
      checkedByTl: '',
      verifiedByGl: '',
    },
    startDate: '',
    completionDate: '',
    carryoutBy: '',
    doneBySign: '',
    reasonForPending: '',
    countermeasure: '',
    kaizenStatus: 'Pending',
    takenByRequestorName: '',
    receiverDate: '',
    receiverSign: '',
  };
}

function recordToSheetDraft(rec) {
  if (!rec) return buildEmptySheetDraft();
  const startIso = toDateInputValue(rec.startDate);
  const compIso = toDateInputValue(rec.completionDate);
  return {
    requestDeptSlNo: rec.requestDeptSlNo || '',
    requestedDate: toDateInputValue(rec.requestedDate),
    shift: rec.shift || 'Yellow',
    kaizenName: rec.kaizenName || '',
    priorityCategory: rec.priorityCategory || '',
    purposeDetail: rec.purposeDetail || '',
    kaizenPriorityPurpose: rec.kaizenPriorityPurpose || '',
    requestedBy: rec.requestedBy || '',
    contactNumber: rec.contactNumber || '',
    plant: rec.plant || '',
    requestingDeptLine: rec.requestingDeptLine || '',
    machine: rec.machine || '',
    priorityRequiredDate: toDateInputValue(rec.priorityRequiredDate),
    material: rec.material || '',
    qty: rec.qty ?? 1,
    thickness: rec.thickness || '',
    reworkReason: rec.reworkReason || '',
    reworkTl: rec.reworkTl || '',
    reworkGl: rec.reworkGl || '',
    pillarTags: Array.isArray(rec.pillarTags) ? rec.pillarTags : [],
    auditDate: toDateInputValue(rec.auditDate),
    gapPointSlNo: rec.gapPointSlNo || '',
    dayLogs: normalizeDayLogs(rec.dayLogs, startIso, compIso),
    totalWorkTime: rec.totalWorkTime || '',
    drawingCheckedTl: rec.drawingCheckedTl || '',
    drawingCheckedGl: rec.drawingCheckedGl || '',
    estimation: {
      materialCost: rec.estimation?.materialCost || '',
      manHrsCost: rec.estimation?.manHrsCost || '',
      process: rec.estimation?.process || '',
      machineCost: rec.estimation?.machineCost || '',
      finalCost: rec.estimation?.finalCost || '',
    },
    qualityConfirmation: {
      dimension: rec.qualityConfirmation?.dimension || '',
      painting: rec.qualityConfirmation?.painting ?? 'NOT DONE',
      checkedByTl: rec.qualityConfirmation?.checkedByTl || '',
      verifiedByGl: rec.qualityConfirmation?.verifiedByGl || '',
    },
    startDate: startIso,
    completionDate: compIso,
    carryoutBy: rec.carryoutBy || '',
    doneBySign: rec.doneBySign || '',
    reasonForPending: rec.reasonForPending || '',
    countermeasure: rec.countermeasure || '',
    kaizenStatus: rec.kaizenStatus || 'Pending',
    takenByRequestorName: rec.takenByRequestorName || '',
    receiverDate: toDateInputValue(rec.receiverDate),
    receiverSign: rec.receiverSign || '',
  };
}

function composePriorityPurpose(category, detail, fallback) {
  const cat = String(category || '').trim();
  const det = String(detail || '').trim();
  if (cat && det) return `${cat} - ${det}`;
  if (cat) return cat;
  if (det) return det;
  return String(fallback || '').trim();
}

export default function KaizenRequestSheetPage({
  activeRecord,
  isAdmin,
  onSuggestControlNo,
  onSavedRecord,
}) {
  const [draft, setDraft] = useState(() => recordToSheetDraft(activeRecord));
  const [suggestedControlNo, setSuggestedControlNo] = useState('');
  const [drawingFile, setDrawingFile] = useState(null);
  const [drawingPreviewUrl, setDrawingPreviewUrl] = useState('');
  const [removeExistingDrawing, setRemoveExistingDrawing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState(false);
  const fileInputRef = useRef(null);

  const isExisting = Boolean(activeRecord?._id);
  const displayedControlNo = activeRecord?.controlNo || suggestedControlNo || 'Auto-assigned on save';

  useEffect(() => {
    setDraft(recordToSheetDraft(activeRecord));
    setDrawingFile(null);
    setRemoveExistingDrawing(false);
    setError('');
    if (!activeRecord?._id && onSuggestControlNo) {
      onSuggestControlNo().then((next) => {
        if (next) setSuggestedControlNo(next);
      });
    }
  }, [activeRecord, onSuggestControlNo]);

  useEffect(() => {
    if (drawingFile) {
      const objUrl = URL.createObjectURL(drawingFile);
      setDrawingPreviewUrl(objUrl);
      return () => URL.revokeObjectURL(objUrl);
    }
    if (!removeExistingDrawing && activeRecord?._id && activeRecord?.drawingFile?.filename) {
      setDrawingPreviewUrl(
        kaizenApi.getDrawingUrl(
          activeRecord._id,
          activeRecord.drawingFile.uploadedAt || activeRecord.updatedAt || '1'
        )
      );
    } else {
      setDrawingPreviewUrl('');
    }
    return undefined;
  }, [drawingFile, removeExistingDrawing, activeRecord]);

  const updateField = (key, value) => {
    setDraft((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'kaizenStatus' && value === 'Completed' && !prev.completionDate) {
        next.completionDate = new Date().toISOString().slice(0, 10);
      }
      if (key === 'priorityCategory' || key === 'purposeDetail') {
        next.kaizenPriorityPurpose = composePriorityPurpose(
          key === 'priorityCategory' ? value : prev.priorityCategory,
          key === 'purposeDetail' ? value : prev.purposeDetail,
          prev.kaizenPriorityPurpose
        );
      }
      return next;
    });
  };

  const togglePillar = (code) => {
    setDraft((prev) => {
      const exists = prev.pillarTags.includes(code);
      return {
        ...prev,
        pillarTags: exists
          ? prev.pillarTags.filter((t) => t !== code)
          : [...prev.pillarTags, code],
      };
    });
  };

  const updateDayLog = (dayIdx, field, value) => {
    setDraft((prev) => {
      const nextLogs = prev.dayLogs.map((entry, idx) => {
        if (idx !== dayIdx) return entry;
        const updated = { ...entry, [field]: value };
        if (field === 'startTime' || field === 'completeTime') {
          const calc = calcTimeDuration(
            field === 'startTime' ? value : entry.startTime,
            field === 'completeTime' ? value : entry.completeTime
          );
          if (calc) updated.totalTime = calc;
        }
        return updated;
      });
      // Auto-sync Start Date (first non-empty) and Completion Date (last non-empty) to Monitoring Sheet
      const firstStart = nextLogs.find((d) => d.startDate)?.startDate || prev.startDate;
      const lastComplete =
        [...nextLogs].reverse().find((d) => d.completeDate)?.completeDate || prev.completionDate;
      return {
        ...prev,
        dayLogs: nextLogs,
        startDate: firstStart,
        completionDate: lastComplete,
      };
    });
  };

  const updateNested = (section, key, value) => {
    setDraft((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [key]: value,
      },
    }));
  };

  const handleSelectImage = (file) => {
    if (!file) return;
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setError('Please upload a PNG, JPG, or WEBP drawing image.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('Drawing image size must be 8 MB or smaller.');
      return;
    }
    setError('');
    setDrawingFile(file);
    setRemoveExistingDrawing(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) handleSelectImage(file);
  };

  const handlePaste = (e) => {
    const items = e.clipboardData?.items || [];
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          handleSelectImage(file);
          break;
        }
      }
    }
  };

  const handleCopyControlNo = async () => {
    if (!activeRecord?.controlNo) return;
    try {
      await navigator.clipboard.writeText(activeRecord.controlNo);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setError('');

    if (
      !draft.requestedDate ||
      !draft.plant.trim() ||
      !draft.requestingDeptLine.trim() ||
      !draft.kaizenName.trim() ||
      !draft.requestedBy.trim()
    ) {
      setError(
        'Please complete required fields: Request Date, Work Name (Kaizen name), Department/Plant, Line/Section, and Requested by.'
      );
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...draft,
        qty: Number(draft.qty) || 1,
        kaizenPriorityPurpose: composePriorityPurpose(
          draft.priorityCategory,
          draft.purposeDetail,
          draft.kaizenPriorityPurpose
        ),
      };

      let saved;
      if (isExisting) {
        saved = await kaizenApi.update(activeRecord._id, payload);
      } else {
        saved = await kaizenApi.create(payload);
      }

      if (drawingFile) {
        saved = await kaizenApi.uploadDrawing(saved._id, drawingFile);
      } else if (removeExistingDrawing && activeRecord?.drawingFile?.filename) {
        saved = await kaizenApi.deleteDrawing(saved._id);
      }

      setDrawingFile(null);
      setRemoveExistingDrawing(false);
      onSavedRecord(saved, !isExisting);
    } catch (err) {
      setError(err.message || 'Failed to save Kaizen Request Sheet');
    } finally {
      setSaving(false);
    }
  };

  const statusLockedForGl = !isAdmin && activeRecord?.kaizenStatus === 'Cancelled';

  return (
    <main className="flex-1 min-h-0 overflow-y-auto bg-[#f7f9fc] print:bg-white print:overflow-visible">
      <div className="max-w-[1160px] mx-auto px-3 sm:px-6 py-4 space-y-3 print:p-0 print:max-w-none print:space-y-0">
        {/* Top Action Bar (hidden on print) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 print:hidden">
          <div className="flex flex-wrap items-center gap-2">
            {isExisting ? (
              <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-1.5 text-xs">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span className="font-medium text-emerald-900">
                  Saved in Monitoring Sheet · Write this ID on paper:
                </span>
                <button
                  type="button"
                  onClick={handleCopyControlNo}
                  title="Copy Control No"
                  className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 font-bold text-[#0052cc] border border-emerald-200 shadow-sm hover:bg-blue-50"
                >
                  <span>{activeRecord.controlNo}</span>
                  {copiedId ? (
                    <Check className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <Clipboard className="h-3 w-3 text-slate-400" />
                  )}
                </button>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-xl border border-blue-200/80 bg-blue-50/70 px-3 py-1.5 text-xs text-[#0052cc]">
                <span className="font-semibold">New Request Sheet</span>
                <span className="text-slate-400">·</span>
                <span>
                  Control No: <strong className="tabular-nums">{displayedControlNo}</strong>
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0057d9] hover:bg-[#0047b8] px-4 py-1.5 text-xs font-semibold text-white shadow-sm disabled:opacity-55 transition-colors"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {saving ? 'Saving...' : 'Save'}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-sm transition-colors"
            >
              <Printer className="h-3.5 w-3.5 text-slate-600" />
              Print
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-800 print:hidden">
            {error}
          </div>
        )}

        {/* Official Kaizen Processing Request Sheet Card */}
        <form
          onSubmit={handleSubmit}
          onPaste={handlePaste}
          className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] overflow-hidden print:rounded-none print:border print:border-slate-900 print:shadow-none"
        >
          {/* Sheet Header (Document Control Block) */}
          <div className="grid grid-cols-1 md:grid-cols-12 border-b border-slate-200 print:grid-cols-12 print:border-slate-800">
            <div className="md:col-span-3 p-3 border-b md:border-b-0 md:border-r border-slate-200 print:col-span-3 print:border-b-0 print:border-r print:border-slate-800 flex flex-col justify-between bg-slate-50/70">
              <label
                htmlFor="req-dept-slno"
                className="text-[10px] font-bold uppercase tracking-wider text-slate-500"
              >
                Request Dept Sl.No
              </label>
              <input
                id="req-dept-slno"
                type="text"
                value={draft.requestDeptSlNo}
                onChange={(e) => updateField('requestDeptSlNo', e.target.value)}
                placeholder="Optional paper ref #"
                className="mt-1.5 h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 focus:border-[#0052cc] focus:outline-none print:border-0 print:px-0 print:bg-transparent"
              />
            </div>

            <div className="md:col-span-5 p-3 border-b md:border-b-0 md:border-r border-slate-200 print:col-span-5 print:border-b-0 print:border-r print:border-slate-800 flex flex-col items-center justify-center text-center">
              <h1 className="text-lg font-extrabold tracking-tight text-[#0a1628]">
                KAIZEN PROCESSING REQUEST
              </h1>
            </div>

            <div className="md:col-span-4 p-3 bg-slate-50/70 print:col-span-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  Control No :-
                </span>
                <span
                  className={`rounded-lg px-2.5 py-1 text-xs font-extrabold tabular-nums ${
                    isExisting
                      ? 'bg-[#0057d9] text-white print:bg-white print:text-black print:border print:border-slate-800'
                      : 'bg-blue-50 text-[#0052cc] border border-blue-200'
                  }`}
                >
                  {displayedControlNo}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="req-date"
                    className="block text-[10px] font-semibold uppercase text-slate-500"
                  >
                    Request Date *
                  </label>
                  <input
                    id="req-date"
                    type="date"
                    required
                    value={draft.requestedDate}
                    onChange={(e) => updateField('requestedDate', e.target.value)}
                    className="mt-0.5 h-7 w-full rounded border border-slate-200 bg-white px-2 text-xs text-slate-900 focus:border-[#0052cc] focus:outline-none print:border-0 print:px-0"
                  />
                </div>

                <div>
                  <span className="block text-[10px] font-semibold uppercase text-slate-500">
                    Shift *
                  </span>
                  <div className="mt-0.5 grid grid-cols-2 gap-1 rounded border border-slate-200 bg-white p-0.5">
                    {SHIFT_OPTIONS.map((s) => {
                      const active = draft.shift === s;
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => updateField('shift', s)}
                          className={`h-6 rounded text-[11px] font-bold transition-colors ${
                            active
                              ? s === 'Yellow'
                                ? 'bg-amber-100 text-amber-950 ring-1 ring-amber-300'
                                : 'bg-slate-900 text-white'
                              : 'text-slate-500 hover:bg-slate-100'
                          }`}
                        >
                          {s === 'Yellow' ? 'Y' : 'W'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 1: Work Name & Priority Checkboxes & Requestor Details */}
          <div className="p-4 border-b border-slate-200 print:border-slate-800 space-y-3">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
              <div className="lg:col-span-9">
                <label
                  htmlFor="req-work-name"
                  className="block text-xs font-bold uppercase tracking-wide text-slate-700"
                >
                  Work Name (Kaizen Name) *
                </label>
                <input
                  id="req-work-name"
                  type="text"
                  required
                  value={draft.kaizenName}
                  onChange={(e) => updateField('kaizenName', e.target.value)}
                  placeholder="e.g. Workstation LED Task Light Bracket / Tool Bit Sorting Bin Stand"
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 focus:border-[#0052cc] focus:outline-none focus:ring-2 focus:ring-[#0052cc]/15"
                />
              </div>
              <div className="lg:col-span-3">
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-700">
                  Kaizen Status
                </label>
                <select
                  value={draft.kaizenStatus}
                  disabled={statusLockedForGl}
                  onChange={(e) => updateField('kaizenStatus', e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 focus:border-[#0052cc] focus:outline-none disabled:bg-slate-100"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option
                      key={st}
                      value={st}
                      disabled={
                        !isAdmin && st === 'Cancelled' && activeRecord?.kaizenStatus !== 'Cancelled'
                      }
                    >
                      {!isAdmin && st === 'Cancelled' ? `${st} (Admin only)` : st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {CATEGORY_OPTIONS.map((cat) => {
                const selected = draft.priorityCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => updateField('priorityCategory', selected ? '' : cat)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      selected
                        ? 'border-[#0052cc] bg-blue-50 text-[#0052cc]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`flex h-3.5 w-3.5 items-center justify-center rounded border text-[10px] ${
                        selected
                          ? 'border-[#0052cc] bg-[#0057d9] text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {selected && '✓'}
                    </span>
                    <span>{cat}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700">
                  Requested By *
                </label>
                <input
                  type="text"
                  required
                  value={draft.requestedBy}
                  onChange={(e) => updateField('requestedBy', e.target.value)}
                  placeholder="Requestor name"
                  className="mt-1 h-8 w-full rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 focus:border-[#0052cc] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700">
                  Contact No
                </label>
                <input
                  type="text"
                  value={draft.contactNumber}
                  onChange={(e) => updateField('contactNumber', e.target.value)}
                  placeholder="Mobile / Ext"
                  className="mt-1 h-8 w-full rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 focus:border-[#0052cc] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700">
                  Department / Plant *
                </label>
                <input
                  type="text"
                  list="list-plants"
                  required
                  value={draft.plant}
                  onChange={(e) => updateField('plant', e.target.value)}
                  placeholder="e.g. GD, TNGA, ME"
                  className="mt-1 h-8 w-full rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 focus:border-[#0052cc] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700">
                  Line / Section *
                </label>
                <input
                  type="text"
                  list="list-depts"
                  required
                  value={draft.requestingDeptLine}
                  onChange={(e) => updateField('requestingDeptLine', e.target.value)}
                  placeholder="e.g. Assly-1, DCP"
                  className="mt-1 h-8 w-full rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 focus:border-[#0052cc] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700">
                  Machine
                </label>
                <input
                  type="text"
                  value={draft.machine}
                  onChange={(e) => updateField('machine', e.target.value)}
                  placeholder="Machine / Station"
                  className="mt-1 h-8 w-full rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 focus:border-[#0052cc] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700">
                  Required Date
                </label>
                <input
                  type="date"
                  value={draft.priorityRequiredDate}
                  onChange={(e) => updateField('priorityRequiredDate', e.target.value)}
                  className="mt-1 h-8 w-full rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 focus:border-[#0052cc] focus:outline-none"
                />
              </div>
            </div>

            <div className="rounded-lg bg-amber-50/70 border border-amber-200/70 px-3 py-1.5 text-[11px] font-medium text-amber-950">
              NOTE: 1. Jobs above 500mm size to be authorised by Kaizen Incharge (AM/DM). &nbsp;·&nbsp; 2. All Dimensions of Drawings to be in mm.
            </div>
          </div>

          {/* Section 2: MATERIAL + DRAWING + QTY / THICKNESS */}
          <div className="grid grid-cols-1 lg:grid-cols-12 border-b border-slate-200 print:grid-cols-12 print:border-slate-800">
            <div className="lg:col-span-3 print:col-span-3 p-3.5 border-b lg:border-b-0 lg:border-r border-slate-200 print:border-b-0 print:border-r print:border-slate-800 space-y-3 bg-slate-50/40">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-700">
                  Material :-
                </label>
                <input
                  type="text"
                  value={draft.material}
                  onChange={(e) => updateField('material', e.target.value)}
                  placeholder="MS Pipe / Al / Acrylic"
                  className="mt-1 h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#0052cc] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-700">
                  Qty in nos *
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={draft.qty}
                  onChange={(e) => updateField('qty', e.target.value)}
                  className="mt-1 h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 focus:border-[#0052cc] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-700">
                  Thickness
                </label>
                <input
                  type="text"
                  value={draft.thickness}
                  onChange={(e) => updateField('thickness', e.target.value)}
                  placeholder="e.g. 3mm / 5mm"
                  className="mt-1 h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#0052cc] focus:outline-none"
                />
              </div>
            </div>

            <div className="lg:col-span-9 print:col-span-9 p-3.5 flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-800">
                  Drawing (Upload Sketch / Photo or Print Blank for Hand Sketch)
                </span>
                <div className="flex items-center gap-1.5 print:hidden">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleSelectImage(f);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 shadow-sm"
                  >
                    <Upload className="h-3 w-3 text-[#0052cc]" />
                    {drawingPreviewUrl ? 'Replace Image' : 'Upload Drawing'}
                  </button>
                  {drawingPreviewUrl && (
                    <>
                      <button
                        type="button"
                        onClick={() => setZoomOpen(true)}
                        title="View full drawing"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                      >
                        <Maximize2 className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDrawingFile(null);
                          setRemoveExistingDrawing(true);
                        }}
                        title="Remove drawing"
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                className={`flex-1 min-h-[210px] print:min-h-[240px] rounded-xl border-2 border-dashed flex flex-col items-center justify-center p-3 transition-colors ${
                  dragActive
                    ? 'border-[#0052cc] bg-blue-50/50'
                    : drawingPreviewUrl
                    ? 'border-slate-200 bg-slate-50/40 print:border-solid print:border-slate-800 print:bg-white'
                    : 'border-slate-200 bg-slate-50/50 hover:border-blue-300 print:border-solid print:border-slate-800 print:bg-white'
                }`}
              >
                {drawingPreviewUrl ? (
                  <div className="w-full flex flex-col items-center gap-2">
                    <img
                      src={drawingPreviewUrl}
                      alt="Kaizen engineering drawing"
                      onClick={() => setZoomOpen(true)}
                      className="max-h-[240px] w-auto object-contain rounded-lg cursor-zoom-in shadow-sm bg-white"
                    />
                    <span className="text-[11px] text-slate-500 print:hidden">
                      {drawingFile
                        ? `Staged for upload: ${drawingFile.name} (click Save to upload)`
                        : activeRecord?.drawingFile?.originalName || 'Uploaded drawing attached'}
                    </span>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex flex-col items-center gap-2 text-center print:hidden group"
                    >
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#0052cc] ring-1 ring-inset ring-blue-100 group-hover:scale-105 transition-transform">
                        <ImagePlus className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-slate-700">
                          Click to upload, drag &amp; drop, or paste (<kbd className="rounded bg-slate-100 px-1 text-[10px]">Ctrl+V</kbd>) drawing image
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          PNG, JPG, WEBP up to 8 MB · Leave blank if sketching by hand after printing
                        </p>
                      </div>
                    </button>
                    <span className="hidden print:block text-xs text-slate-400">
                      (Hand Sketch / Drawing Area — All dimensions in mm)
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Section 3: Exact Bottom Engineering Grid (Rework, 12 Pillars, Audit/Gap | Purpose, Day 1-4 Matrix, Done by | Dimns Check, Estimation, Quality Confirmation) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 border-b border-slate-200 print:grid-cols-12 print:border-slate-800">
            {/* LEFT COLUMN: Reason for Rework, 12 Pillar Grid, Audit Date, Gap Point */}
            <div className="lg:col-span-3 print:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-200 print:border-b-0 print:border-r print:border-slate-800 divide-y divide-slate-200">
              <div className="p-3 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wide text-slate-800">
                  Reason for Rework
                </div>
                <textarea
                  rows={2}
                  value={draft.reworkReason}
                  onChange={(e) => updateField('reworkReason', e.target.value)}
                  placeholder="If rework required, mention reason..."
                  className="w-full rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-900 focus:border-[#0052cc] focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">T.L</label>
                    <input
                      type="text"
                      value={draft.reworkTl}
                      onChange={(e) => updateField('reworkTl', e.target.value)}
                      placeholder="TL sign/name"
                      className="mt-0.5 h-7 w-full rounded border border-slate-200 px-2 text-[11px] text-slate-900 focus:border-[#0052cc] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">G.L</label>
                    <input
                      type="text"
                      value={draft.reworkGl}
                      onChange={(e) => updateField('reworkGl', e.target.value)}
                      placeholder="GL sign/name"
                      className="mt-0.5 h-7 w-full rounded border border-slate-200 px-2 text-[11px] text-slate-900 focus:border-[#0052cc] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* 4S / APM / TRM ... 12-Pillar 4x3 Matrix */}
              <div className="p-3 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Improvement / Pillar Point
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {PILLAR_GRID.flat().map((code) => {
                    const checked = draft.pillarTags.includes(code);
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => togglePillar(code)}
                        className={`rounded border px-1.5 py-1 text-[11px] font-bold tracking-tight transition-colors ${
                          checked
                            ? 'border-[#0052cc] bg-blue-50 text-[#0052cc]'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {checked ? `✓ ${code}` : code}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Audit Date & Gap Point Sl.No */}
              <div className="p-3 space-y-2.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-700">
                    Audit Date :
                  </label>
                  <input
                    type="date"
                    value={draft.auditDate}
                    onChange={(e) => updateField('auditDate', e.target.value)}
                    className="mt-1 h-7 w-full rounded border border-slate-200 px-2 text-xs text-slate-900 focus:border-[#0052cc] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-700">
                    Gap Point / Improvement Sl No
                  </label>
                  <input
                    type="text"
                    value={draft.gapPointSlNo}
                    onChange={(e) => updateField('gapPointSlNo', e.target.value)}
                    placeholder="Gap / Improvement Sl.No"
                    className="mt-1 h-7 w-full rounded border border-slate-200 px-2 text-xs text-slate-900 focus:border-[#0052cc] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* MIDDLE COLUMN: Purpose + DAY 1,2,3,4 Time Matrix + Done By */}
            <div className="lg:col-span-5 print:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-200 print:border-b-0 print:border-r print:border-slate-800 divide-y divide-slate-200 flex flex-col">
              <div className="p-3 space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-800">
                  Purpose :-
                </label>
                <textarea
                  rows={2}
                  value={draft.purposeDetail}
                  onChange={(e) => updateField('purposeDetail', e.target.value)}
                  placeholder="Describe mechanical purpose / safety or productivity goal..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0052cc] focus:outline-none"
                />
                {!draft.purposeDetail && draft.kaizenPriorityPurpose && (
                  <p className="text-[11px] text-slate-500">
                    Monitoring value: <span className="font-medium text-slate-700">{draft.kaizenPriorityPurpose}</span>
                  </p>
                )}
              </div>

              {/* DAY 1, 2, 3, 4 MATRIX */}
              <div className="p-3 flex-1">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-slate-50 text-slate-700">
                        <th className="border border-slate-200 px-2 py-1 text-left font-bold">DAY</th>
                        {[1, 2, 3, 4].map((d) => (
                          <th key={d} className="border border-slate-200 px-1.5 py-1 text-center font-bold">
                            {d}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border border-slate-200 bg-slate-50/60 px-2 py-1 font-bold text-slate-700 whitespace-nowrap">
                          START DATE
                        </td>
                        {draft.dayLogs.map((entry, idx) => (
                          <td key={entry.day} className="border border-slate-200 p-0.5">
                            <input
                              type="date"
                              value={entry.startDate}
                              onChange={(e) => updateDayLog(idx, 'startDate', e.target.value)}
                              className="h-6 w-full min-w-[92px] rounded px-1 text-[10px] text-slate-900 focus:bg-blue-50/40 focus:outline-none"
                            />
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="border border-slate-200 bg-slate-50/60 px-2 py-1 font-bold text-slate-700 whitespace-nowrap">
                          COMPLETE DATE
                        </td>
                        {draft.dayLogs.map((entry, idx) => (
                          <td key={entry.day} className="border border-slate-200 p-0.5">
                            <input
                              type="date"
                              value={entry.completeDate}
                              onChange={(e) => updateDayLog(idx, 'completeDate', e.target.value)}
                              className="h-6 w-full min-w-[92px] rounded px-1 text-[10px] text-slate-900 focus:bg-blue-50/40 focus:outline-none"
                            />
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="border border-slate-200 bg-slate-50/60 px-2 py-1 font-bold text-slate-700 whitespace-nowrap">
                          START TIME
                        </td>
                        {draft.dayLogs.map((entry, idx) => (
                          <td key={entry.day} className="border border-slate-200 p-0.5">
                            <input
                              type="time"
                              value={entry.startTime}
                              onChange={(e) => updateDayLog(idx, 'startTime', e.target.value)}
                              className="h-6 w-full rounded px-1 text-[10px] text-slate-900 focus:bg-blue-50/40 focus:outline-none"
                            />
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="border border-slate-200 bg-slate-50/60 px-2 py-1 font-bold text-slate-700 whitespace-nowrap">
                          COMPLETE TIME
                        </td>
                        {draft.dayLogs.map((entry, idx) => (
                          <td key={entry.day} className="border border-slate-200 p-0.5">
                            <input
                              type="time"
                              value={entry.completeTime}
                              onChange={(e) => updateDayLog(idx, 'completeTime', e.target.value)}
                              className="h-6 w-full rounded px-1 text-[10px] text-slate-900 focus:bg-blue-50/40 focus:outline-none"
                            />
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="border border-slate-200 bg-slate-50/60 px-2 py-1 font-bold text-slate-700 whitespace-nowrap">
                          TOTAL TIME
                        </td>
                        {draft.dayLogs.map((entry, idx) => (
                          <td key={entry.day} className="border border-slate-200 p-0.5">
                            <input
                              type="text"
                              value={entry.totalTime}
                              onChange={(e) => updateDayLog(idx, 'totalTime', e.target.value)}
                              placeholder="hrs"
                              className="h-6 w-full rounded px-1 text-center text-[10px] font-semibold text-slate-900 focus:bg-blue-50/40 focus:outline-none"
                            />
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td
                          colSpan={2}
                          className="border border-slate-200 bg-slate-50/80 px-2 py-1 font-bold text-slate-700"
                        >
                          DAY 1, 2, 3 &amp; 4 TOTAL TIME :-
                        </td>
                        <td colSpan={3} className="border border-slate-200 p-0.5">
                          <input
                            type="text"
                            value={draft.totalWorkTime}
                            onChange={(e) => updateField('totalWorkTime', e.target.value)}
                            placeholder="Total hours across days"
                            className="h-6 w-full rounded px-2 text-xs font-bold text-[#0052cc] focus:bg-blue-50/40 focus:outline-none"
                          />
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Done by: Name & Sign */}
                <div className="mt-2.5 grid grid-cols-12 border border-slate-200 rounded-lg overflow-hidden text-xs">
                  <div className="col-span-3 bg-slate-50 px-2.5 py-2 flex items-center justify-center font-bold text-slate-700 border-r border-slate-200">
                    Done by
                  </div>
                  <div className="col-span-9 divide-y divide-slate-200">
                    <div className="grid grid-cols-12 items-center">
                      <span className="col-span-3 px-2 py-1.5 text-[11px] font-semibold text-slate-600 bg-slate-50/50 border-r border-slate-200">
                        Name
                      </span>
                      <input
                        type="text"
                        list="list-carryout"
                        value={draft.carryoutBy}
                        onChange={(e) => updateField('carryoutBy', e.target.value)}
                        placeholder="Carryout by (Synced)"
                        className="col-span-9 h-7 px-2 text-xs text-slate-900 focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-12 items-center">
                      <span className="col-span-3 px-2 py-1.5 text-[11px] font-semibold text-slate-600 bg-slate-50/50 border-r border-slate-200">
                        Sign
                      </span>
                      <input
                        type="text"
                        value={draft.doneBySign}
                        onChange={(e) => updateField('doneBySign', e.target.value)}
                        placeholder="Initials / Sign"
                        className="col-span-9 h-7 px-2 text-xs text-slate-900 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Drawing All Dimns Checked + Estimation + Quality Confirmation */}
            <div className="lg:col-span-4 print:col-span-4 divide-y divide-slate-200 flex flex-col">
              {/* Top split: Drawing Dimns Checked & Estimation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                <div className="p-3 space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-slate-800 text-center">
                    Drawing All Dimns Checked
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 text-center">
                        T.L
                      </label>
                      <input
                        type="text"
                        value={draft.drawingCheckedTl}
                        onChange={(e) => updateField('drawingCheckedTl', e.target.value)}
                        placeholder="TL name"
                        className="mt-1 h-7 w-full rounded border border-slate-200 px-1.5 text-[11px] text-center text-slate-900 focus:border-[#0052cc] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 text-center">
                        G.L
                      </label>
                      <input
                        type="text"
                        value={draft.drawingCheckedGl}
                        onChange={(e) => updateField('drawingCheckedGl', e.target.value)}
                        placeholder="GL name"
                        className="mt-1 h-7 w-full rounded border border-slate-200 px-1.5 text-[11px] text-center text-slate-900 focus:border-[#0052cc] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Estimation */}
                <div className="p-3 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-slate-800 text-center">
                    Estimation
                  </div>
                  {[
                    ['materialCost', 'MATERIAL COST'],
                    ['manHrsCost', 'MAN HRS COST'],
                    ['process', 'PROCESS'],
                    ['machineCost', 'MACHINE COST'],
                    ['finalCost', 'FINAL EST. COST'],
                  ].map(([k, lbl]) => (
                    <div key={k} className="grid grid-cols-12 items-center gap-1">
                      <span className="col-span-6 text-[9px] font-bold text-slate-600 truncate">
                        {lbl}
                      </span>
                      <input
                        type="text"
                        value={draft.estimation[k]}
                        onChange={(e) => updateNested('estimation', k, e.target.value)}
                        placeholder="-"
                        className="col-span-6 h-6 rounded border border-slate-200 px-1.5 text-[11px] text-slate-900 focus:border-[#0052cc] focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Part / Activity Quality Confirmation by Kaizen Dept */}
              <div className="p-3 space-y-2 flex-1">
                <div className="text-[11px] font-bold text-slate-800 text-center">
                  Part/Activity Quality Confirmation by Kaizen Dept
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600">
                      Dimension
                    </label>
                    <input
                      type="text"
                      value={draft.qualityConfirmation.dimension}
                      onChange={(e) => updateNested('qualityConfirmation', 'dimension', e.target.value)}
                      placeholder="OK / Verified"
                      className="mt-0.5 h-7 w-full rounded border border-slate-200 px-2 text-[11px] text-slate-900 focus:border-[#0052cc] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600">
                      Painting
                    </label>
                    <select
                      value={draft.qualityConfirmation.painting}
                      onChange={(e) => updateNested('qualityConfirmation', 'painting', e.target.value)}
                      className="mt-0.5 h-7 w-full rounded border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-900 focus:border-[#0052cc] focus:outline-none"
                    >
                      <option value="NOT DONE">NOT DONE</option>
                      <option value="DONE">DONE</option>
                      <option value="NA">N/A</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600">
                      Checked By TL
                    </label>
                    <input
                      type="text"
                      value={draft.qualityConfirmation.checkedByTl}
                      onChange={(e) => updateNested('qualityConfirmation', 'checkedByTl', e.target.value)}
                      placeholder="TL name"
                      className="mt-0.5 h-7 w-full rounded border border-slate-200 px-2 text-[11px] text-slate-900 focus:border-[#0052cc] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600">
                      Verified by GL
                    </label>
                    <input
                      type="text"
                      value={draft.qualityConfirmation.verifiedByGl}
                      onChange={(e) => updateNested('qualityConfirmation', 'verifiedByGl', e.target.value)}
                      placeholder="GL name"
                      className="mt-0.5 h-7 w-full rounded border border-slate-200 px-2 text-[11px] text-slate-900 focus:border-[#0052cc] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 4: Pending Reason, Countermeasure & Kaizen Receiver Details */}
          <div className="p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700">
                  Reason for Pending (Synced to Monitoring Sheet)
                </label>
                <input
                  type="text"
                  value={draft.reasonForPending}
                  onChange={(e) => updateField('reasonForPending', e.target.value)}
                  placeholder="Reason if pending or on hold"
                  className="mt-1 h-8 w-full rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 focus:border-[#0052cc] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700">
                  Countermeasure (Synced to Monitoring Sheet)
                </label>
                <input
                  type="text"
                  value={draft.countermeasure}
                  onChange={(e) => updateField('countermeasure', e.target.value)}
                  placeholder="Countermeasure / action taken"
                  className="mt-1 h-8 w-full rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 focus:border-[#0052cc] focus:outline-none"
                />
              </div>
            </div>

            {/* KAIZEN RECEIVER DETAILS matching exact bottom strip */}
            <div className="grid grid-cols-1 md:grid-cols-12 border border-slate-200 rounded-xl overflow-hidden print:grid-cols-12 print:rounded-none print:border-slate-800">
              <div className="md:col-span-3 print:col-span-3 bg-slate-50 px-3 py-2.5 flex items-center justify-center text-center text-xs font-extrabold uppercase tracking-wide text-slate-800 border-b md:border-b-0 md:border-r border-slate-200 print:border-b-0 print:border-r print:border-slate-800">
                Kaizen Receiver Details
              </div>
              <div className="md:col-span-3 print:col-span-3 p-2.5 border-b md:border-b-0 md:border-r border-slate-200 print:border-b-0 print:border-r print:border-slate-800">
                <label className="block text-[10px] font-bold uppercase text-slate-500">
                  Name (Requestor)
                </label>
                <input
                  type="text"
                  value={draft.takenByRequestorName}
                  onChange={(e) => updateField('takenByRequestorName', e.target.value)}
                  placeholder="Taken by Requestor's Name"
                  className="mt-1 h-7 w-full rounded border border-slate-200 px-2 text-xs text-slate-900 focus:border-[#0052cc] focus:outline-none print:border-0 print:px-0"
                />
              </div>
              <div className="md:col-span-3 print:col-span-3 p-2.5 border-b md:border-b-0 md:border-r border-slate-200 print:border-b-0 print:border-r print:border-slate-800">
                <label className="block text-[10px] font-bold uppercase text-slate-500">
                  Received Date
                </label>
                <input
                  type="date"
                  value={draft.receiverDate}
                  onChange={(e) => updateField('receiverDate', e.target.value)}
                  className="mt-1 h-7 w-full rounded border border-slate-200 px-2 text-xs text-slate-900 focus:border-[#0052cc] focus:outline-none print:border-0 print:px-0"
                />
              </div>
              <div className="md:col-span-3 print:col-span-3 p-2.5">
                <label className="block text-[10px] font-bold uppercase text-slate-500">
                  Sign
                </label>
                <input
                  type="text"
                  value={draft.receiverSign}
                  onChange={(e) => updateField('receiverSign', e.target.value)}
                  placeholder="Receiver sign"
                  className="mt-1 h-7 w-full rounded border border-slate-200 px-2 text-xs text-slate-900 focus:border-[#0052cc] focus:outline-none print:border-0 print:px-0"
                />
              </div>
            </div>

            <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold tracking-wide text-slate-600 uppercase border-t border-slate-100">
              <span>SHEET MUST HAVE DRAWING, TL, GL &amp; AM SIGNATURE.</span>
              <span>Document No: TIEI_MNT_EDM-040-1</span>
            </div>
          </div>
        </form>
      </div>

      {/* Fullscreen Drawing Lightbox */}
      {zoomOpen && drawingPreviewUrl && (
        <div
          onClick={() => setZoomOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 print:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl max-h-[90vh] rounded-2xl bg-white p-3 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              aria-label="Close drawing preview"
              className="absolute right-3 top-3 rounded-full bg-slate-900/80 p-1.5 text-white hover:bg-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={drawingPreviewUrl}
              alt="Full Kaizen drawing"
              className="max-h-[82vh] w-auto object-contain rounded-lg"
            />
          </div>
        </div>
      )}
    </main>
  );
}
