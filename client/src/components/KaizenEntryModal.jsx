import React, { useEffect, useState } from 'react';
import { Lock, Save } from 'lucide-react';
import {
  SHIFT_OPTIONS,
  STATUS_OPTIONS,
  canRoleEditField,
  createEmptyKaizenDraft,
  pickRoleEditablePayload,
} from '@/constants/columns';
import { recordToDraft } from '@/utils/formatters';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

export default function KaizenEntryModal({
  isOpen,
  mode, // 'create' | 'edit'
  initialRecord,
  defaultShift,
  isAdmin = false,
  onSuggestControlNo,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(() => createEmptyKaizenDraft(defaultShift));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (mode === 'edit' && initialRecord) {
      setForm(recordToDraft(initialRecord));
    } else {
      const draft = createEmptyKaizenDraft(defaultShift);
      setForm(draft);
      if (onSuggestControlNo) {
        onSuggestControlNo()
          .then((no) => {
            if (no) {
              setForm((prev) => (prev.controlNo ? prev : { ...prev, controlNo: no }));
            }
          })
          .catch(() => {});
      }
    }
  }, [isOpen, mode, initialRecord, defaultShift, onSuggestControlNo]);

  const setField = (key, value) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'kaizenStatus' && value === 'Completed' && !prev.completionDate) {
        next.completionDate = new Date().toISOString().slice(0, 10);
      }
      return next;
    });
  };

  const canEditRequest = canRoleEditField('plant', isAdmin, mode);
  const canEditPriority = canRoleEditField('kaizenPriorityPurpose', isAdmin, mode);
  const canEditExecution = canRoleEditField('kaizenStatus', isAdmin, mode);
  const canEditHandover = canRoleEditField('takenByRequestorName', isAdmin, mode);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (canEditRequest) {
      if (!form.requestedDate) return setError('Requested Date is required.');
      if (!form.plant.trim()) return setError('Plant is required.');
      if (!form.requestingDeptLine.trim()) return setError('Requesting dept/line is required.');
      if (!form.kaizenName.trim()) return setError('Kaizen name is required.');
      if (!form.requestedBy.trim()) return setError('Requested by is required.');
      if (!Number.isInteger(Number(form.qty)) || Number(form.qty) < 1) {
        return setError('Qty must be a whole number >= 1.');
      }
    }

    setSaving(true);
    try {
      const payload = pickRoleEditablePayload(form, isAdmin, mode);
      await onSubmit(payload);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save Kaizen');
    } finally {
      setSaving(false);
    }
  };

  const renderRoleTag = (editable, ownerLabel) =>
    editable ? (
      <Badge variant="outline">{ownerLabel}</Badge>
    ) : (
      <Badge variant="secondary" className="gap-1 text-muted-foreground">
        <Lock className="w-2.5 h-2.5" />
        {ownerLabel} Only
      </Badge>
    );

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader>
          <DialogTitle>
            {mode === 'edit' ? `Edit Kaizen — ${initialRecord?.controlNo}` : 'New Kaizen Request'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {/* Section 1: Request Details (Gray — GL) */}
          <section className="rounded-md border border-slate-300 bg-slate-100/80 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <h3 className="text-xs font-semibold text-foreground">
                1. Request Details
              </h3>
              {renderRoleTag(canEditRequest, 'GL')}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              <div className="space-y-1">
                <Label>
                  Control No <span className="text-red-600">*</span>
                </Label>
                <div className="relative">
                  <Input
                    type="text"
                    value={form.controlNo || 'Auto-generated'}
                    readOnly
                    disabled
                    className="pr-8 font-semibold"
                  />
                  <Lock className="w-3.5 h-3.5 text-muted-foreground absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="space-y-1">
                <Label>
                  Requested Date <span className="text-red-600">*</span>
                </Label>
                <Input
                  type="date"
                  value={form.requestedDate}
                  disabled={!canEditRequest}
                  onChange={(e) => setField('requestedDate', e.target.value)}
                  required={canEditRequest}
                />
              </div>

              <div className="space-y-1">
                <Label>
                  Shift <span className="text-red-600">*</span>
                </Label>
                <Select
                  value={form.shift}
                  disabled={!canEditRequest}
                  onChange={(e) => setField('shift', e.target.value)}
                >
                  {SHIFT_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s} shift
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1">
                <Label>
                  Plant <span className="text-red-600">*</span>
                </Label>
                <Input
                  type="text"
                  list="list-plants"
                  value={form.plant}
                  disabled={!canEditRequest}
                  onChange={(e) => setField('plant', e.target.value)}
                  placeholder="GD, TNGA, PE"
                  required={canEditRequest}
                />
              </div>

              <div className="space-y-1">
                <Label>
                  Requesting dept/line <span className="text-red-600">*</span>
                </Label>
                <Input
                  type="text"
                  list="list-depts"
                  value={form.requestingDeptLine}
                  disabled={!canEditRequest}
                  onChange={(e) => setField('requestingDeptLine', e.target.value)}
                  placeholder="Head machining, Assly-1"
                  required={canEditRequest}
                />
              </div>

              <div className="space-y-1">
                <Label>
                  Qty <span className="text-red-600">*</span>
                </Label>
                <Input
                  type="number"
                  min="1"
                  step="1"
                  value={form.qty}
                  disabled={!canEditRequest}
                  onChange={(e) => setField('qty', e.target.value)}
                  required={canEditRequest}
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3 space-y-1">
                <Label>
                  Kaizen name <span className="text-red-600">*</span>
                </Label>
                <Input
                  type="text"
                  value={form.kaizenName}
                  disabled={!canEditRequest}
                  onChange={(e) => setField('kaizenName', e.target.value)}
                  placeholder="Describe the Kaizen work name"
                  required={canEditRequest}
                />
              </div>

              <div className="space-y-1">
                <Label>
                  Requested by <span className="text-red-600">*</span>
                </Label>
                <Input
                  type="text"
                  value={form.requestedBy}
                  disabled={!canEditRequest}
                  onChange={(e) => setField('requestedBy', e.target.value)}
                  placeholder="Requestor name"
                  required={canEditRequest}
                />
              </div>

              <div className="space-y-1">
                <Label>Contact number</Label>
                <Input
                  type="text"
                  value={form.contactNumber}
                  disabled={!canEditRequest}
                  onChange={(e) => setField('contactNumber', e.target.value)}
                  placeholder="Phone / ext"
                />
              </div>
            </div>
          </section>

          {/* Section 2: Priority & Target (Orange — TNGA) */}
          <section className="rounded-md border border-orange-200 bg-orange-50/70 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <h3 className="text-xs font-semibold text-orange-950">
                2. Priority &amp; Target Date
              </h3>
              {renderRoleTag(canEditPriority, 'TNGA / Admin')}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-2 space-y-1">
                <Label>Kaizen priority (Mention purpose)</Label>
                <Input
                  type="text"
                  list="list-purposes"
                  value={form.kaizenPriorityPurpose}
                  disabled={!canEditPriority}
                  onChange={(e) => setField('kaizenPriorityPurpose', e.target.value)}
                  placeholder="Safety, Quality, 4S Improvement, Production..."
                />
              </div>
              <div className="space-y-1">
                <Label>Priority required date</Label>
                <Input
                  type="date"
                  value={form.priorityRequiredDate}
                  disabled={!canEditPriority}
                  onChange={(e) => setField('priorityRequiredDate', e.target.value)}
                />
              </div>
            </div>
          </section>

          {/* Section 3: Execution & Status (White — TNGA) */}
          <section className="rounded-md border border-border bg-card p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <h3 className="text-xs font-semibold text-foreground">
                3. Execution &amp; Status
              </h3>
              {renderRoleTag(canEditExecution, 'TNGA / Admin')}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              <div className="space-y-1">
                <Label>Start date</Label>
                <Input
                  type="date"
                  value={form.startDate}
                  disabled={!canEditExecution}
                  onChange={(e) => setField('startDate', e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <Label>Completion date</Label>
                <Input
                  type="date"
                  value={form.completionDate}
                  disabled={!canEditExecution}
                  onChange={(e) => setField('completionDate', e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <Label>Carryout by</Label>
                <Input
                  type="text"
                  list="list-carryout"
                  value={form.carryoutBy}
                  disabled={!canEditExecution}
                  onChange={(e) => setField('carryoutBy', e.target.value)}
                  placeholder="Doer name"
                />
              </div>

              <div className="space-y-1">
                <Label>Kaizen status</Label>
                <Select
                  value={form.kaizenStatus}
                  disabled={!canEditExecution}
                  onChange={(e) => setField('kaizenStatus', e.target.value)}
                >
                  {STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="sm:col-span-2 lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label>Reason for pending</Label>
                  <Textarea
                    rows={2}
                    value={form.reasonForPending}
                    disabled={!canEditExecution}
                    onChange={(e) => setField('reasonForPending', e.target.value)}
                    placeholder="Material wait, machine downtime..."
                  />
                </div>
                <div className="space-y-1">
                  <Label>Countermeasure</Label>
                  <Textarea
                    rows={2}
                    value={form.countermeasure}
                    disabled={!canEditExecution}
                    onChange={(e) => setField('countermeasure', e.target.value)}
                    placeholder="Action plan"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Section 4: Handover (Gray — GL) */}
          <section className="rounded-md border border-slate-300 bg-slate-100/80 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <h3 className="text-xs font-semibold text-foreground">4. Handover</h3>
              {renderRoleTag(canEditHandover, 'GL')}
            </div>
            <div className="space-y-1">
              <Label>Kaizen taken by (Requestor&apos;s Name)</Label>
              <Input
                type="text"
                value={form.takenByRequestorName}
                disabled={!canEditHandover}
                onChange={(e) => setField('takenByRequestorName', e.target.value)}
                placeholder="Receiver name"
              />
            </div>
          </section>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : mode === 'edit' ? 'Update Kaizen' : 'Save Kaizen'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
