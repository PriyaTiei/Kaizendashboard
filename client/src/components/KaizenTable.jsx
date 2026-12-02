import React, { useState } from 'react';
import {
  Check,
  X,
  Pencil,
  Trash2,
  Maximize2,
  FileText,
  AlertCircle,
} from 'lucide-react';
import {
  KAIZEN_COLUMNS,
  SHIFT_OPTIONS,
  STATUS_OPTIONS,
  STATUS_BADGE_STYLES,
  SHIFT_BADGE_STYLES,
  GROUP_HEADER_STYLES,
} from '../constants/columns';
import {
  formatDateDisplay,
  isRecordOverdue,
  recordToDraft,
} from '../utils/formatters';

export default function KaizenTable({
  records,
  loading,
  isAdmin = false,
  onInlineUpdate,
  onQuickStatusChange,
  onOpenEditModal,
  onOpenRequestSheet,
  onRequestDelete,
}) {
  const [editingId, setEditingId] = useState(null);
  const [editingOriginalStatus, setEditingOriginalStatus] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState('');

  const updateEditField = (key, value) => {
    setEditDraft((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'kaizenStatus' && value === 'Completed' && !prev.completionDate) {
        next.completionDate = new Date().toISOString().slice(0, 10);
      }
      return next;
    });
  };

  const startInlineEdit = (record) => {
    setEditError('');
    setEditingId(record._id);
    setEditingOriginalStatus(record.kaizenStatus);
    setEditDraft(recordToDraft(record));
  };

  const cancelInlineEdit = () => {
    setEditingId(null);
    setEditingOriginalStatus(null);
    setEditDraft(null);
    setEditError('');
  };

  const handleSaveInlineEdit = async () => {
    if (!editingId || !editDraft) return;
    setEditError('');
    setEditSaving(true);
    try {
      await onInlineUpdate(editingId, {
        ...editDraft,
        qty: Number(editDraft.qty) || 1,
      });
      setEditingId(null);
      setEditingOriginalStatus(null);
      setEditDraft(null);
    } catch (err) {
      setEditError(err.message || 'Failed to update row');
    } finally {
      setEditSaving(false);
    }
  };

  const renderEditableCells = (draft, onFieldChange, onKeyDown, rowBgClass) =>
    KAIZEN_COLUMNS.map((col, idx) => {
      const isStickyLeft = idx === 0;
      const cellClass = `border-b border-r border-slate-200 px-2 py-1.5 align-middle ${
        isStickyLeft ? `sticky left-0 z-10 ${rowBgClass} shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]` : ''
      }`;
      const inputBase =
        'w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600';

      if (col.key === 'controlNo') {
        return (
          <td key={col.key} className={cellClass}>
            <div
              title="Control No is auto-generated and cannot be edited"
              className="rounded border border-slate-200 bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600 cursor-not-allowed select-none whitespace-nowrap"
            >
              {draft.controlNo}
            </div>
          </td>
        );
      }

      if (col.key === 'shift') {
        return (
          <td key={col.key} className={cellClass}>
            <select
              value={draft.shift}
              onChange={(e) => onFieldChange('shift', e.target.value)}
              onKeyDown={onKeyDown}
              className={inputBase}
            >
              {SHIFT_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </td>
        );
      }

      if (col.key === 'kaizenStatus') {
        const statusLockedForGl = !isAdmin && editingOriginalStatus === 'Cancelled';
        return (
          <td key={col.key} className={cellClass}>
            <select
              value={draft.kaizenStatus}
              disabled={statusLockedForGl}
              title={statusLockedForGl ? 'Only Admin can change Cancelled status' : undefined}
              onChange={(e) => onFieldChange('kaizenStatus', e.target.value)}
              onKeyDown={onKeyDown}
              className={`${inputBase} disabled:bg-zinc-100 disabled:text-zinc-500 disabled:cursor-not-allowed`}
            >
              {STATUS_OPTIONS.map((s) => (
                <option
                  key={s}
                  value={s}
                  disabled={!isAdmin && s === 'Cancelled' && editingOriginalStatus !== 'Cancelled'}
                >
                  {!isAdmin && s === 'Cancelled' ? `${s} (Admin only)` : s}
                </option>
              ))}
            </select>
          </td>
        );
      }

      return (
        <td key={col.key} className={cellClass}>
          <input
            type={col.type}
            list={col.listId}
            min={col.type === 'number' ? '1' : undefined}
            step={col.type === 'number' ? '1' : undefined}
            value={draft[col.key] ?? ''}
            onChange={(e) => onFieldChange(col.key, e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={col.required ? `${col.label}*` : col.label}
            className={inputBase}
          />
        </td>
      );
    });

  const cellPad = 'px-3 py-2 text-xs';

  return (
    <div className="relative z-0 flex-1 min-h-0 flex flex-col rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
      {/* Inline validation banner when editing fails */}
      {editError && (
        <div className="shrink-0 flex items-center justify-between gap-2 bg-rose-50 border-b border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-800">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{editError}</span>
          </div>
          <button
            type="button"
            onClick={() => setEditError('')}
            className="text-rose-600 hover:text-rose-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex-1 min-h-[260px] max-h-[65vh] lg:max-h-none overflow-auto table-scroll">
        <table className="w-full border-separate border-spacing-0 text-left">
          <thead className="sticky top-0 z-20">
            {/* Tier 1: Excel color group header */}
            <tr className="text-[10px] font-bold uppercase tracking-wider">
              <th className="sticky left-0 z-30 border-b border-r border-slate-200 bg-slate-50 px-3 py-1.5 text-slate-600 text-center shadow-[2px_0_4px_-2px_rgba(15,23,42,0.08)]">
                ID
              </th>
              <th
                colSpan={8}
                className="border-b border-r border-slate-200 bg-slate-50 px-3 py-1.5 text-slate-600 text-center"
              >
                Request Details
              </th>
              <th
                colSpan={2}
                className="border-b border-r border-amber-200 bg-amber-50 px-3 py-1.5 text-amber-900 text-center"
              >
                Priority &amp; Target
              </th>
              <th
                colSpan={6}
                className="border-b border-r border-slate-200 bg-white px-3 py-1.5 text-slate-600 text-center"
              >
                Execution &amp; Status
              </th>
              <th
                colSpan={1}
                className="border-b border-r border-slate-200 bg-slate-50 px-3 py-1.5 text-slate-600 text-center"
              >
                Handover
              </th>
              <th className="sticky right-0 z-30 border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-slate-600 text-center shadow-[-2px_0_4px_-2px_rgba(15,23,42,0.08)]">
                Actions
              </th>
            </tr>

            {/* Tier 2: Exact 18 Monitoring Sheet Column Headers */}
            <tr>
              {KAIZEN_COLUMNS.map((col, idx) => {
                const isStickyLeft = idx === 0;
                return (
                  <th
                    key={col.key}
                    className={`${col.minWidth} border-b border-r px-3 py-2 text-left text-[11px] font-semibold leading-tight select-none ${
                      GROUP_HEADER_STYLES[col.group]
                    } ${
                      isStickyLeft
                        ? 'sticky left-0 z-30 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.08)]'
                        : ''
                    }`}
                  >
                    {col.label}
                  </th>
                );
              })}
              <th className="sticky right-0 z-30 min-w-[100px] border-b border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-700 text-center shadow-[-2px_0_4px_-2px_rgba(15,23,42,0.08)]">
                Row Actions
              </th>
            </tr>
          </thead>

          <tbody>
            {/* Loading State */}
            {loading && records.length === 0 && (
              <tr>
                <td colSpan={19} className="px-4 py-8 text-center text-xs text-slate-500">
                  Loading Kaizen requests...
                </td>
              </tr>
            )}

            {/* Empty State */}
            {!loading && records.length === 0 && (
              <tr>
                <td colSpan={19} className="px-4 py-8 text-center">
                  <div className="mx-auto max-w-md space-y-1">
                    <p className="text-xs font-semibold text-slate-700">
                      No Kaizen entries found
                    </p>
                    <p className="text-xs text-slate-500">
                      Click <strong>+ Add Entry</strong> above to add a new request to the monitoring sheet.
                    </p>
                  </div>
                </td>
              </tr>
            )}

            {/* Data Rows */}
            {records.map((row, rowIdx) => {
              const isEditing = editingId === row._id;
              const overdue = isRecordOverdue(row);
              const zebraBg = rowIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50';

              if (isEditing && editDraft) {
                return (
                  <tr key={row._id} className="bg-amber-50">
                    {renderEditableCells(
                      editDraft,
                      updateEditField,
                      (e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSaveInlineEdit();
                        } else if (e.key === 'Escape') {
                          cancelInlineEdit();
                        }
                      },
                      'bg-amber-50'
                    )}
                    <td className="sticky right-0 z-10 border-b border-slate-200 bg-amber-50 px-2 py-1.5 shadow-[-2px_0_4px_-2px_rgba(15,23,42,0.08)]">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={handleSaveInlineEdit}
                          disabled={editSaving}
                          title="Save changes"
                          className="rounded bg-emerald-600 p-1.5 text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={cancelInlineEdit}
                          title="Cancel edit"
                          className="rounded border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              }

              return (
                <tr
                  key={row._id}
                  onDoubleClick={() => startInlineEdit(row)}
                  className={`group ${zebraBg} hover:bg-[#eff6ff] transition-colors`}
                >
                  {/* 1. Control No (Sticky Left) */}
                  <td
                    className={`sticky left-0 z-10 border-b border-r border-slate-200/70 ${zebraBg} group-hover:bg-[#eff6ff] font-semibold text-[#0a1628] tabular-nums whitespace-nowrap shadow-[2px_0_4px_-2px_rgba(15,23,42,0.08)] transition-colors ${cellPad}`}
                  >
                    {row.controlNo}
                  </td>

                  {/* 2. Requested Date */}
                  <td className={`border-b border-r border-slate-200/70 whitespace-nowrap text-slate-600 tabular-nums ${cellPad}`}>
                    {formatDateDisplay(row.requestedDate)}
                  </td>

                  {/* 3. Shift */}
                  <td className={`border-b border-r border-slate-200/70 whitespace-nowrap ${cellPad}`}>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        SHIFT_BADGE_STYLES[row.shift] || 'bg-slate-100 text-slate-800 border-slate-300'
                      }`}
                    >
                      {row.shift}
                    </span>
                  </td>

                  {/* 4. Plant */}
                  <td className={`border-b border-r border-slate-200/70 font-semibold text-[#0a1628] whitespace-nowrap ${cellPad}`}>
                    {row.plant}
                  </td>

                  {/* 5. Requesting dept/line */}
                  <td className={`border-b border-r border-slate-200/70 text-slate-600 ${cellPad}`}>
                    {row.requestingDeptLine}
                  </td>

                  {/* 6. Kaizen name */}
                  <td className={`border-b border-r border-slate-200/70 font-semibold text-[#0a1628] leading-snug ${cellPad}`}>
                    {row.kaizenName}
                  </td>

                  {/* 7. Qty */}
                  <td className={`border-b border-r border-slate-200/70 text-center font-semibold text-[#0a1628] tabular-nums ${cellPad}`}>
                    {row.qty}
                  </td>

                  {/* 8. Requested by */}
                  <td className={`border-b border-r border-slate-200/70 text-slate-600 ${cellPad}`}>
                    {row.requestedBy}
                  </td>

                  {/* 9. Contact number */}
                  <td className={`border-b border-r border-slate-200/70 whitespace-nowrap text-slate-500 tabular-nums ${cellPad}`}>
                    {row.contactNumber || '—'}
                  </td>

                  {/* 10. Kaizen priority (Mention purpose) */}
                  <td className={`border-b border-r border-amber-100/80 bg-amber-50/25 text-slate-700 leading-snug ${cellPad}`}>
                    {row.kaizenPriorityPurpose || '—'}
                  </td>

                  {/* 11. Kaizen priority required date */}
                  <td
                    className={`border-b border-r border-amber-100/80 bg-amber-50/25 whitespace-nowrap tabular-nums ${
                      overdue ? 'text-rose-700 font-semibold' : 'text-slate-700'
                    } ${cellPad}`}
                  >
                    {formatDateDisplay(row.priorityRequiredDate)}
                  </td>

                  {/* 12. Kaizen start date */}
                  <td className={`border-b border-r border-slate-200/70 whitespace-nowrap tabular-nums text-slate-600 ${cellPad}`}>
                    {formatDateDisplay(row.startDate)}
                  </td>

                  {/* 13. Kaizen completion date */}
                  <td className={`border-b border-r border-slate-200/70 whitespace-nowrap tabular-nums text-slate-600 ${cellPad}`}>
                    {formatDateDisplay(row.completionDate)}
                  </td>

                  {/* 14. Kaizen carryout by */}
                  <td className={`border-b border-r border-slate-200/70 text-slate-700 ${cellPad}`}>
                    {row.carryoutBy || '—'}
                  </td>

                  {/* 15. Reason for pending */}
                  <td className={`border-b border-r border-slate-200/70 text-slate-600 leading-snug ${cellPad}`}>
                    {row.reasonForPending || '—'}
                  </td>

                  {/* 16. Countermeasure */}
                  <td className={`border-b border-r border-slate-200/70 text-slate-600 leading-snug ${cellPad}`}>
                    {row.countermeasure || '—'}
                  </td>

                  {/* 17. Kaizen status (Quick Status Switcher) */}
                  <td className={`border-b border-r border-slate-200/70 whitespace-nowrap ${cellPad}`}>
                    {(() => {
                      const statusLockedForGl = !isAdmin && row.kaizenStatus === 'Cancelled';
                      return (
                        <select
                          value={row.kaizenStatus}
                          disabled={statusLockedForGl}
                          title={
                            statusLockedForGl
                              ? 'Only Admin can change Cancelled status'
                              : `Change status for ${row.controlNo}`
                          }
                          onChange={(e) => onQuickStatusChange(row, e.target.value)}
                          aria-label={`Change status for ${row.controlNo}`}
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold focus:outline-none focus:ring-2 focus:ring-zinc-900/20 ${
                            statusLockedForGl ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'
                          } ${
                            STATUS_BADGE_STYLES[row.kaizenStatus] || 'bg-slate-100 text-slate-700 border-slate-300'
                          }`}
                        >
                          {STATUS_OPTIONS.map((status) => (
                            <option
                              key={status}
                              value={status}
                              disabled={!isAdmin && status === 'Cancelled' && row.kaizenStatus !== 'Cancelled'}
                              className="bg-white text-slate-900"
                            >
                              {!isAdmin && status === 'Cancelled' ? `${status} (Admin only)` : status}
                            </option>
                          ))}
                        </select>
                      );
                    })()}
                  </td>

                  {/* 18. Kaizen taken by (Requestor's Name) */}
                  <td className={`border-b border-r border-slate-200/70 text-slate-700 ${cellPad}`}>
                    {row.takenByRequestorName || '—'}
                  </td>

                  {/* Sticky Right Actions */}
                  <td
                    className={`sticky right-0 z-10 border-b border-slate-200/70 ${zebraBg} group-hover:bg-[#eff6ff] px-2.5 py-2 shadow-[-2px_0_4px_-2px_rgba(15,23,42,0.08)] transition-colors`}
                  >
                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => startInlineEdit(row)}
                        title="Inline edit in table"
                        className="rounded-md p-1.5 text-slate-400 hover:bg-blue-50 hover:text-[#0052cc] transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenEditModal(row)}
                        title="Open full edit form"
                        className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-colors"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                      </button>
                      {onOpenRequestSheet && (
                        <button
                          type="button"
                          onClick={() => onOpenRequestSheet(row)}
                          title={
                            row.drawingFile?.filename
                              ? 'Open Request Sheet (drawing attached)'
                              : 'Open Request Sheet / Upload Drawing / Print'
                          }
                          className={`rounded-md p-1.5 transition-colors ${
                            row.drawingFile?.filename
                              ? 'text-[#0052cc] bg-blue-50/70 hover:bg-blue-100/80'
                              : 'text-slate-400 hover:bg-blue-50 hover:text-[#0052cc]'
                          }`}
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => onRequestDelete(row)}
                          title="Delete entry"
                          className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
