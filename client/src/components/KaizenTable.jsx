import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Lock,
  Maximize2,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import {
  GROUP_HEADER_STYLES,
  KAIZEN_COLUMNS,
  SHIFT_BADGE_STYLES,
  SHIFT_OPTIONS,
  STATUS_BADGE_STYLES,
  STATUS_OPTIONS,
  canRoleEditField,
  pickRoleEditablePayload,
} from '@/constants/columns';
import {
  formatDateDisplay,
  isRecordOverdue,
  recordToDraft,
} from '@/utils/formatters';

export default function KaizenTable({
  records,
  loading,
  isAdmin = false,
  onInlineUpdate,
  onQuickStatusChange,
  onOpenEditModal,
  onRequestDelete,
  onEditingChange,
}) {
  const [editingId, setEditingId] = useState(null);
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
    setEditDraft(recordToDraft(record));
    onEditingChange?.(true);
  };

  const cancelInlineEdit = () => {
    setEditingId(null);
    setEditDraft(null);
    setEditError('');
    onEditingChange?.(false);
  };

  const handleSaveInlineEdit = async () => {
    if (!editingId || !editDraft) return;
    setEditError('');
    setEditSaving(true);
    try {
      const payload = pickRoleEditablePayload(editDraft, isAdmin, 'edit');
      await onInlineUpdate(editingId, payload);
      setEditingId(null);
      setEditDraft(null);
      onEditingChange?.(false);
    } catch (err) {
      setEditError(err.message || 'Failed to update row');
    } finally {
      setEditSaving(false);
    }
  };

  const renderEditableCells = (draft, onFieldChange, onKeyDown, rowBgClass) =>
    KAIZEN_COLUMNS.map((col, idx) => {
      const isStickyLeft = idx === 0;
      const cellClass = `border-b border-r border-border px-2 py-1.5 align-middle ${
        isStickyLeft ? `sticky left-0 z-10 ${rowBgClass} shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]` : ''
      }`;
      const inputBase =
        'w-full rounded border border-input bg-card px-2 py-1 text-xs text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-ring';

      if (col.key === 'controlNo') {
        return (
          <td key={col.key} className={cellClass}>
            <div
              title="Control No is auto-generated"
              className="rounded border border-border bg-muted px-2 py-1 text-xs font-semibold text-muted-foreground cursor-not-allowed select-none whitespace-nowrap"
            >
              {draft.controlNo}
            </div>
          </td>
        );
      }

      const editable = canRoleEditField(col.key, isAdmin, 'edit');
      if (!editable) {
        const displayValue =
          col.type === 'date'
            ? formatDateDisplay(draft[col.key])
            : draft[col.key] !== '' && draft[col.key] !== null && draft[col.key] !== undefined
            ? String(draft[col.key])
            : '—';
        const lockReason = isAdmin ? 'GL field' : 'TNGA / Admin field';

        return (
          <td key={col.key} className={cellClass}>
            <div
              title={lockReason}
              className="flex items-center justify-between gap-1 rounded border border-border bg-muted/80 px-2 py-1 text-xs text-muted-foreground cursor-not-allowed select-none"
            >
              <span className="truncate">{displayValue}</span>
              <Lock className="w-3 h-3 shrink-0 opacity-70" />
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
        return (
          <td key={col.key} className={cellClass}>
            <select
              value={draft.kaizenStatus}
              onChange={(e) => onFieldChange('kaizenStatus', e.target.value)}
              onKeyDown={onKeyDown}
              className={inputBase}
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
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
    <div className="relative z-0 flex-1 min-h-0 flex flex-col rounded-lg border border-border bg-card shadow-sm overflow-hidden">
      {editError && (
        <div className="shrink-0 flex items-center justify-between gap-2 bg-red-50 border-b border-red-200 px-3 py-1.5 text-xs font-medium text-red-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{editError}</span>
          </div>
          <button
            type="button"
            onClick={() => setEditError('')}
            className="text-red-600 hover:text-red-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex-1 min-h-[260px] max-h-[65vh] lg:max-h-none overflow-auto table-scroll">
        <table className="w-full border-separate border-spacing-0 text-left">
          <thead className="sticky top-0 z-20">
            <tr className="text-[11px] font-semibold">
              <th className="sticky left-0 z-30 border-b border-r border-slate-300 bg-slate-200 px-3 py-1.5 text-slate-700 text-center shadow-[2px_0_4px_-2px_rgba(15,23,42,0.08)]">
                ID
              </th>
              <th
                colSpan={8}
                className="border-b border-r border-slate-300 bg-slate-200 px-3 py-1.5 text-slate-800 text-center"
              >
                Requestor (GL)
              </th>
              <th
                colSpan={2}
                className="border-b border-r border-orange-200 bg-orange-100 px-3 py-1.5 text-orange-950 text-center"
              >
                Priority (TNGA)
              </th>
              <th
                colSpan={6}
                className="border-b border-r border-border bg-card px-3 py-1.5 text-foreground text-center"
              >
                TNGA Execution
              </th>
              <th
                colSpan={1}
                className="border-b border-r border-slate-300 bg-slate-200 px-3 py-1.5 text-slate-800 text-center"
              >
                Handover (GL)
              </th>
              <th className="sticky right-0 z-30 border-b border-border bg-muted px-3 py-1.5 text-muted-foreground text-center shadow-[-2px_0_4px_-2px_rgba(15,23,42,0.08)]">
                Actions
              </th>
            </tr>

            <tr>
              {KAIZEN_COLUMNS.map((col, idx) => {
                const isStickyLeft = idx === 0;
                return (
                  <th
                    key={col.key}
                    className={`${col.minWidth} border-b border-r px-3 py-2 text-left text-xs font-semibold leading-tight select-none ${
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
              <th className="sticky right-0 z-30 min-w-[100px] border-b border-border bg-muted px-3 py-2 text-xs font-semibold text-foreground text-center shadow-[-2px_0_4px_-2px_rgba(15,23,42,0.08)]">
                Actions
              </th>
            </tr>
          </thead>

          <tbody>
            {loading && records.length === 0 && (
              <tr>
                <td colSpan={19} className="px-4 py-8 text-center text-xs text-muted-foreground">
                  Loading Kaizens...
                </td>
              </tr>
            )}

            {!loading && records.length === 0 && (
              <tr>
                <td colSpan={19} className="px-4 py-8 text-center">
                  <div className="mx-auto max-w-md space-y-1">
                    <p className="text-xs font-semibold text-foreground">
                      No Kaizens found
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Click <strong>+ New Kaizen</strong> above to add a request.
                    </p>
                  </div>
                </td>
              </tr>
            )}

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
                    <td className="sticky right-0 z-10 border-b border-border bg-amber-50 px-2 py-1.5 shadow-[-2px_0_4px_-2px_rgba(15,23,42,0.08)]">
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
                          className="rounded border border-border bg-card p-1.5 text-muted-foreground hover:bg-secondary"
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
                  <td
                    className={`sticky left-0 z-10 border-b border-r border-border/80 ${zebraBg} group-hover:bg-[#eff6ff] font-semibold text-foreground tabular-nums whitespace-nowrap shadow-[2px_0_4px_-2px_rgba(15,23,42,0.08)] ${cellPad}`}
                  >
                    {row.controlNo}
                  </td>

                  <td className={`border-b border-r border-border/80 whitespace-nowrap text-muted-foreground tabular-nums ${cellPad}`}>
                    {formatDateDisplay(row.requestedDate)}
                  </td>

                  <td className={`border-b border-r border-border/80 whitespace-nowrap ${cellPad}`}>
                    <span
                      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${
                        SHIFT_BADGE_STYLES[row.shift] || 'bg-secondary text-foreground border-border'
                      }`}
                    >
                      {row.shift}
                    </span>
                  </td>

                  <td className={`border-b border-r border-border/80 font-semibold text-foreground whitespace-nowrap ${cellPad}`}>
                    {row.plant}
                  </td>

                  <td className={`border-b border-r border-border/80 text-muted-foreground ${cellPad}`}>
                    {row.requestingDeptLine}
                  </td>

                  <td className={`border-b border-r border-border/80 font-medium text-foreground leading-snug ${cellPad}`}>
                    {row.kaizenName}
                  </td>

                  <td className={`border-b border-r border-border/80 text-center font-semibold text-foreground tabular-nums ${cellPad}`}>
                    {row.qty}
                  </td>

                  <td className={`border-b border-r border-border/80 text-muted-foreground ${cellPad}`}>
                    {row.requestedBy}
                  </td>

                  <td className={`border-b border-r border-border/80 whitespace-nowrap text-muted-foreground tabular-nums ${cellPad}`}>
                    {row.contactNumber || '—'}
                  </td>

                  <td className={`border-b border-r border-orange-100 bg-orange-50/30 text-foreground leading-snug ${cellPad}`}>
                    {row.kaizenPriorityPurpose || '—'}
                  </td>

                  <td
                    className={`border-b border-r border-orange-100 bg-orange-50/30 whitespace-nowrap tabular-nums ${
                      overdue ? 'text-red-700 font-semibold' : 'text-foreground'
                    } ${cellPad}`}
                  >
                    {formatDateDisplay(row.priorityRequiredDate)}
                  </td>

                  <td className={`border-b border-r border-border/80 whitespace-nowrap tabular-nums text-muted-foreground ${cellPad}`}>
                    {formatDateDisplay(row.startDate)}
                  </td>

                  <td className={`border-b border-r border-border/80 whitespace-nowrap tabular-nums text-muted-foreground ${cellPad}`}>
                    {formatDateDisplay(row.completionDate)}
                  </td>

                  <td className={`border-b border-r border-border/80 text-foreground ${cellPad}`}>
                    {row.carryoutBy || '—'}
                  </td>

                  <td className={`border-b border-r border-border/80 text-muted-foreground leading-snug ${cellPad}`}>
                    {row.reasonForPending || '—'}
                  </td>

                  <td className={`border-b border-r border-border/80 text-muted-foreground leading-snug ${cellPad}`}>
                    {row.countermeasure || '—'}
                  </td>

                  <td className={`border-b border-r border-border/80 whitespace-nowrap ${cellPad}`}>
                    {isAdmin ? (
                      <select
                        value={row.kaizenStatus}
                        title={`Change status for ${row.controlNo}`}
                        onChange={(e) => onQuickStatusChange(row, e.target.value)}
                        aria-label={`Change status for ${row.controlNo}`}
                        className={`cursor-pointer rounded border px-2 py-0.5 text-[11px] font-medium focus:outline-none focus:ring-2 focus:ring-ring ${
                          STATUS_BADGE_STYLES[row.kaizenStatus] || 'bg-secondary text-foreground border-border'
                        }`}
                      >
                        {STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status} className="bg-card text-foreground">
                            {status}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span
                        title="Updated by TNGA / Admin"
                        className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${
                          STATUS_BADGE_STYLES[row.kaizenStatus] || 'bg-secondary text-foreground border-border'
                        }`}
                      >
                        {row.kaizenStatus}
                      </span>
                    )}
                  </td>

                  <td className={`border-b border-r border-border/80 text-foreground ${cellPad}`}>
                    {row.takenByRequestorName || '—'}
                  </td>

                  <td
                    className={`sticky right-0 z-10 border-b border-border/80 ${zebraBg} group-hover:bg-[#eff6ff] px-2.5 py-2 shadow-[-2px_0_4px_-2px_rgba(15,23,42,0.08)]`}
                  >
                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => startInlineEdit(row)}
                        title="Inline edit"
                        className="rounded p-1.5 text-muted-foreground hover:bg-secondary hover:text-primary"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenEditModal(row)}
                        title="Edit form"
                        className="rounded p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => onRequestDelete(row)}
                          title="Delete"
                          className="rounded p-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-600"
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
