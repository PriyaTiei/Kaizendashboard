import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Calculator, Lock, Save } from 'lucide-react';
import { workDetailApi } from '@/api/kaizenApi';
import { SHIFT_OPTIONS, STATUS_OPTIONS } from '@/constants/columns';
import {
  DEFAULT_DENSITY_KG_CUM,
  DEFAULT_IH_RATE_PER_HR,
  DEFAULT_MATERIAL_RATE_PER_KG,
  DEFAULT_VENDOR_RATE_PER_HR,
  createEmptyWorkDetailDraft,
  formatINR,
  workDetailRecordToDraft,
} from '@/utils/workDetailCalc';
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

const EMPTY_FORMULA_OUT = {
  volumeCumm: 0,
  volumeCum: 0,
  weightKg: 0,
  materialCost: 0,
  labourCost: 0,
};

function CostFormulaPanel({
  title,
  badgeText,
  accentClass,
  calcValues,
  defaultRate,
  formulaOut,
  onCalcChange,
  costFields,
  draft,
  onCostChange,
  totalCost,
  extraHeaderAction = null,
}) {
  const [showRates, setShowRates] = useState(false);

  return (
    <div className={`rounded-md border p-3 space-y-2.5 ${accentClass}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calculator className="w-3.5 h-3.5 text-muted-foreground" />
          <h4 className="text-xs font-semibold text-foreground">{title}</h4>
          <Badge variant="outline">{badgeText}</Badge>
        </div>
        <div className="flex items-center gap-2">
          {extraHeaderAction}
          <button
            type="button"
            onClick={() => setShowRates((v) => !v)}
            className="text-xs font-medium text-primary hover:underline"
          >
            {showRates ? 'Hide rates' : 'Edit rates'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="space-y-1">
          <Label>Length (mm)</Label>
          <Input
            type="number"
            min="0"
            step="any"
            value={calcValues.lengthMm}
            onChange={(e) => onCalcChange('lengthMm', e.target.value)}
            placeholder="0"
          />
        </div>
        <div className="space-y-1">
          <Label>Breadth (mm)</Label>
          <Input
            type="number"
            min="0"
            step="any"
            value={calcValues.breadthMm}
            onChange={(e) => onCalcChange('breadthMm', e.target.value)}
            placeholder="0"
          />
        </div>
        <div className="space-y-1">
          <Label>Thickness (mm)</Label>
          <Input
            type="number"
            min="0"
            step="any"
            value={calcValues.thicknessMm}
            onChange={(e) => onCalcChange('thicknessMm', e.target.value)}
            placeholder="0"
          />
        </div>
        <div className="space-y-1">
          <Label>Working Hrs</Label>
          <Input
            type="number"
            min="0"
            step="any"
            value={calcValues.workingHours}
            onChange={(e) => onCalcChange('workingHours', e.target.value)}
            placeholder="0"
          />
        </div>
      </div>

      {showRates && (
        <div className="grid grid-cols-3 gap-2 rounded-md border border-border bg-card p-2">
          <div className="space-y-1">
            <Label>Density (kg/m³)</Label>
            <Input
              type="number"
              min="1"
              step="any"
              value={calcValues.densityKgPerCum ?? DEFAULT_DENSITY_KG_CUM}
              onChange={(e) => onCalcChange('densityKgPerCum', e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label>Material (₹/kg)</Label>
            <Input
              type="number"
              min="0"
              step="any"
              value={calcValues.materialRatePerKg ?? DEFAULT_MATERIAL_RATE_PER_KG}
              onChange={(e) => onCalcChange('materialRatePerKg', e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label>Operator (₹/hr)</Label>
            <Input
              type="number"
              min="0"
              step="any"
              value={calcValues.operatorRatePerHr ?? defaultRate}
              onChange={(e) => onCalcChange('operatorRatePerHr', e.target.value)}
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded border border-border bg-card px-2.5 py-1.5 text-xs text-muted-foreground tabular-nums">
        <span>
          Vol: <strong className="text-foreground">{(formulaOut?.volumeCumm ?? 0).toLocaleString()}</strong> mm³
        </span>
        <span>
          Weight: <strong className="text-foreground">{formulaOut?.weightKg ?? 0}</strong> kg
        </span>
        <span>
          Material: <strong className="text-foreground">{formatINR(formulaOut?.materialCost ?? 0)}</strong>
        </span>
        <span>
          Labour: <strong className="text-foreground">{formatINR(formulaOut?.labourCost ?? 0)}</strong>
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {costFields.map(([key, label]) => (
          <div key={key} className="space-y-1">
            <Label className="block truncate" title={label}>
              {label} (₹)
            </Label>
            <Input
              type="number"
              min="0"
              step="any"
              value={draft[key] ?? 0}
              onChange={(e) => onCostChange(key, e.target.value)}
              className="font-semibold tabular-nums"
            />
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between border-t border-border pt-2 text-xs">
        <span className="font-medium text-muted-foreground">Total</span>
        <span className="font-semibold text-foreground tabular-nums text-sm">
          {formatINR(totalCost)}
        </span>
      </div>
    </div>
  );
}

export default function WorkDetailModal({
  isOpen,
  mode, // 'create' | 'edit'
  initialRecord,
  defaultShift = 'Yellow',
  options = {},
  onSuggestSlNo,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(() => createEmptyWorkDetailDraft(defaultShift));
  const [calcResult, setCalcResult] = useState({
    schedule: { month: null, weekNo: null, year: null, timeTakenDays: null },
    vendorFormula: EMPTY_FORMULA_OUT,
    ihFormula: EMPTY_FORMULA_OUT,
    totals: { totalVendorCost: 0, totalIhCost: 0, cr: 0 },
    savingsPct: 0,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const calcTimerRef = useRef(null);
  const calcSeqRef = useRef(0);

  const runBackendCalculate = useCallback(async (draftToCalc, applyMode = 'none') => {
    const seq = ++calcSeqRef.current;
    try {
      const res = await workDetailApi.calculate({
        requestDate: draftToCalc.requestDate,
        startDate: draftToCalc.startDate,
        handoverDate: draftToCalc.handoverDate,
        vendorCalc: draftToCalc.vendorCalc,
        ihCalc: draftToCalc.ihCalc,
        vendorMaterialCost: draftToCalc.vendorMaterialCost,
        vendorLabourCost: draftToCalc.vendorLabourCost,
        vendorPowerCost: draftToCalc.vendorPowerCost,
        vendorTransportationCost: draftToCalc.vendorTransportationCost,
        ihMaterialCost: draftToCalc.ihMaterialCost,
        ihLabourCost: draftToCalc.ihLabourCost,
        ihConsumablesCost: draftToCalc.ihConsumablesCost,
        ihPowerCost: draftToCalc.ihPowerCost,
        applyMode,
      });
      if (seq !== calcSeqRef.current) return;

      setCalcResult({
        schedule: res.schedule || { month: null, weekNo: null, year: null, timeTakenDays: null },
        vendorFormula: res.vendorFormula || EMPTY_FORMULA_OUT,
        ihFormula: res.ihFormula || EMPTY_FORMULA_OUT,
        totals: res.totals || { totalVendorCost: 0, totalIhCost: 0, cr: 0 },
        savingsPct: res.savingsPct ?? 0,
      });

      if (applyMode !== 'none' && res.totals) {
        setForm((prev) => {
          const next = { ...prev };
          if (applyMode === 'vendor-material' || applyMode === 'vendor-all' || applyMode === 'all') {
            next.vendorMaterialCost = res.totals.vendorMaterialCost;
          }
          if (applyMode === 'vendor-labour' || applyMode === 'vendor-all' || applyMode === 'all') {
            next.vendorLabourCost = res.totals.vendorLabourCost;
          }
          if (applyMode === 'ih-material' || applyMode === 'ih-all' || applyMode === 'all') {
            next.ihMaterialCost = res.totals.ihMaterialCost;
          }
          if (applyMode === 'ih-labour' || applyMode === 'ih-all' || applyMode === 'all') {
            next.ihLabourCost = res.totals.ihLabourCost;
          }
          return next;
        });
      }
    } catch {
      // ignore transient calculation preview errors
    }
  }, []);

  const scheduleBackendCalculate = useCallback(
    (nextDraft, applyMode = 'none', immediate = false) => {
      if (calcTimerRef.current) clearTimeout(calcTimerRef.current);
      if (immediate) {
        runBackendCalculate(nextDraft, applyMode);
        return;
      }
      calcTimerRef.current = setTimeout(() => {
        runBackendCalculate(nextDraft, applyMode);
      }, 150);
    },
    [runBackendCalculate]
  );

  useEffect(() => {
    return () => {
      if (calcTimerRef.current) clearTimeout(calcTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    const initialDraft =
      mode === 'edit' && initialRecord
        ? workDetailRecordToDraft(initialRecord)
        : createEmptyWorkDetailDraft(defaultShift);
    setForm(initialDraft);
    runBackendCalculate(initialDraft, 'none');

    if (mode !== 'edit' && onSuggestSlNo) {
      onSuggestSlNo()
        .then((no) => {
          if (no) {
            setForm((prev) => (prev.slNo ? prev : { ...prev, slNo: no }));
          }
        })
        .catch(() => {});
    }
  }, [isOpen, mode, initialRecord, defaultShift, onSuggestSlNo, runBackendCalculate]);

  const setField = (key, value) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'status' && value === 'Completed' && !prev.handoverDate) {
        next.handoverDate = new Date().toISOString().slice(0, 10);
      }
      if (
        key === 'requestDate' ||
        key === 'startDate' ||
        key === 'handoverDate' ||
        key === 'status' ||
        key.endsWith('Cost')
      ) {
        scheduleBackendCalculate(next, 'none');
      }
      return next;
    });
  };

  const handleCalcChange = (side, field, value) => {
    const calcKey = side === 'vendor' ? 'vendorCalc' : 'ihCalc';
    const isLabourField = field === 'workingHours' || field === 'operatorRatePerHr';
    const applyMode =
      side === 'vendor'
        ? isLabourField
          ? 'vendor-labour'
          : 'vendor-material'
        : isLabourField
        ? 'ih-labour'
        : 'ih-material';

    setForm((prev) => {
      const next = {
        ...prev,
        [calcKey]: { ...prev[calcKey], [field]: value },
      };
      scheduleBackendCalculate(next, applyMode);
      return next;
    });
  };

  const copyVendorDimensionsToIh = () => {
    setForm((prev) => {
      const next = {
        ...prev,
        ihCalc: {
          ...prev.ihCalc,
          lengthMm: prev.vendorCalc.lengthMm,
          breadthMm: prev.vendorCalc.breadthMm,
          thicknessMm: prev.vendorCalc.thicknessMm,
          densityKgPerCum: prev.vendorCalc.densityKgPerCum,
          materialRatePerKg: prev.vendorCalc.materialRatePerKg,
          workingHours: prev.vendorCalc.workingHours,
        },
      };
      scheduleBackendCalculate(next, 'ih-all', true);
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.requestDate) return setError('Request date is required.');
    if (!form.plant.trim()) return setError('Plant is required.');
    if (!form.lineDept.trim()) return setError('Line/dept is required.');
    if (!form.jobName.trim()) return setError('Job Name is required.');
    if (!form.requestedBy.trim()) return setError('Kaizen requested by (Name) is required.');
    if (!Number.isInteger(Number(form.qtyRequested)) || Number(form.qtyRequested) < 1) {
      return setError('Quantity requested must be a whole number >= 1.');
    }

    setSaving(true);
    try {
      const { slNo: _ignored, ...rest } = form;
      await onSubmit({
        ...rest,
        qtyRequested: Number(form.qtyRequested),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save work detail');
    } finally {
      setSaving(false);
    }
  };

  const { schedule, vendorFormula, ihFormula, totals, savingsPct } = calcResult;
  const totalVendorCost = totals.totalVendorCost ?? 0;
  const totalIhCost = totals.totalIhCost ?? 0;
  const cr = totals.cr ?? 0;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-5xl max-h-[92vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader>
          <DialogTitle>
            {mode === 'edit'
              ? `Edit Work Detail — Sl No. ${initialRecord?.slNo}`
              : 'New Work Detail'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {/* Section 1: Work & Schedule Details */}
          <section className="rounded-md border border-border bg-muted/40 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-foreground">
                1. Work &amp; Schedule Details
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                <Badge variant="outline">Month: {schedule.month ?? '—'}</Badge>
                <Badge variant="outline">Week: {schedule.weekNo ?? '—'}</Badge>
                <Badge variant="outline">Year: {schedule.year ?? '—'}</Badge>
                <Badge variant="outline">Days: {schedule.timeTakenDays ?? '—'}</Badge>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="space-y-1">
                <Label>Sl No.</Label>
                <div className="relative">
                  <Input
                    type="text"
                    value={form.slNo || 'Auto'}
                    readOnly
                    disabled
                    className="pr-8 font-semibold"
                  />
                  <Lock className="w-3.5 h-3.5 text-muted-foreground absolute right-2.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div className="space-y-1">
                <Label>
                  Shift <span className="text-red-600">*</span>
                </Label>
                <Select
                  value={form.shift}
                  onChange={(e) => setField('shift', e.target.value)}
                >
                  {SHIFT_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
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
                  list="wd-plants"
                  value={form.plant}
                  onChange={(e) => setField('plant', e.target.value)}
                  placeholder="GD, TNGA"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label>
                  Line / Dept <span className="text-red-600">*</span>
                </Label>
                <Input
                  type="text"
                  list="wd-depts"
                  value={form.lineDept}
                  onChange={(e) => setField('lineDept', e.target.value)}
                  placeholder="Crank MNT, Assly-1"
                  required
                />
              </div>

              <div className="sm:col-span-2 space-y-1">
                <Label>
                  Job Name <span className="text-red-600">*</span>
                </Label>
                <Input
                  type="text"
                  value={form.jobName}
                  onChange={(e) => setField('jobName', e.target.value)}
                  placeholder="Kaizen job description"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label>
                  Requested By <span className="text-red-600">*</span>
                </Label>
                <Input
                  type="text"
                  value={form.requestedBy}
                  onChange={(e) => setField('requestedBy', e.target.value)}
                  placeholder="Requestor name"
                  required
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
                  value={form.qtyRequested}
                  onChange={(e) => setField('qtyRequested', e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1">
                <Label>
                  Request Date <span className="text-red-600">*</span>
                </Label>
                <Input
                  type="date"
                  value={form.requestDate}
                  onChange={(e) => setField('requestDate', e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1">
                <Label>Start Date</Label>
                <Input
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setField('startDate', e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <Label>Handover Date</Label>
                <Input
                  type="date"
                  value={form.handoverDate}
                  onChange={(e) => setField('handoverDate', e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <Label>Status</Label>
                <Select
                  value={form.status}
                  onChange={(e) => setField('status', e.target.value)}
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1">
                <Label>Done By</Label>
                <Input
                  type="text"
                  list="wd-doneby"
                  value={form.doneBy}
                  onChange={(e) => setField('doneBy', e.target.value)}
                  placeholder="Doer name"
                />
              </div>

              <div className="space-y-1">
                <Label>Reason for Pending</Label>
                <Input
                  type="text"
                  value={form.reasonForPending}
                  onChange={(e) => setField('reasonForPending', e.target.value)}
                  placeholder="If pending"
                />
              </div>

              <div className="sm:col-span-2 space-y-1">
                <Label>Countermeasure</Label>
                <Input
                  type="text"
                  value={form.countermeasure}
                  onChange={(e) => setField('countermeasure', e.target.value)}
                  placeholder="Action taken"
                />
              </div>
            </div>
          </section>

          {/* Section 2: Cost Calculation */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <CostFormulaPanel
              title="Vendor Estimate"
              badgeText="₹350/hr · ₹100/kg"
              accentClass="border-blue-200 bg-blue-50/40"
              calcValues={form.vendorCalc}
              defaultRate={DEFAULT_VENDOR_RATE_PER_HR}
              formulaOut={vendorFormula}
              onCalcChange={(f, v) => handleCalcChange('vendor', f, v)}
              costFields={[
                ['vendorMaterialCost', 'Material'],
                ['vendorLabourCost', 'Labour'],
                ['vendorPowerCost', 'Power'],
                ['vendorTransportationCost', 'Transport'],
              ]}
              draft={form}
              onCostChange={(k, v) => setField(k, v)}
              totalCost={totalVendorCost}
            />

            <CostFormulaPanel
              title="In-House Cost"
              badgeText="₹300/hr · ₹100/kg"
              accentClass="border-emerald-200 bg-emerald-50/40"
              calcValues={form.ihCalc}
              defaultRate={DEFAULT_IH_RATE_PER_HR}
              formulaOut={ihFormula}
              onCalcChange={(f, v) => handleCalcChange('ih', f, v)}
              costFields={[
                ['ihMaterialCost', 'Material'],
                ['ihLabourCost', 'Labour'],
                ['ihConsumablesCost', 'Consumables'],
                ['ihPowerCost', 'Power'],
              ]}
              draft={form}
              onCostChange={(k, v) => setField(k, v)}
              totalCost={totalIhCost}
              extraHeaderAction={
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={copyVendorDimensionsToIh}
                  className="h-6 px-2 text-[11px]"
                >
                  Copy from Vendor
                  <ArrowRight className="w-2.5 h-2.5" />
                </Button>
              }
            />
          </div>

          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-4 py-2.5 text-xs ${
              cr >= 0
                ? 'border-emerald-200 bg-emerald-50/60 text-emerald-950'
                : 'border-red-200 bg-red-50/60 text-red-950'
            }`}
          >
            <div className="flex flex-wrap items-center gap-3 tabular-nums">
              <span>
                Vendor: <strong>{formatINR(totalVendorCost)}</strong>
              </span>
              <span>−</span>
              <span>
                In-House: <strong>{formatINR(totalIhCost)}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2 text-sm font-semibold tabular-nums">
              <span>Cost Savings (CR): {formatINR(cr)}</span>
              <Badge variant={cr >= 0 ? 'success' : 'destructive'}>{savingsPct}%</Badge>
            </div>
          </div>

          <datalist id="wd-plants">
            {(options.plants || []).map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
          <datalist id="wd-depts">
            {(options.lineDepts || []).map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
          <datalist id="wd-doneby">
            {(options.doneBy || []).map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : mode === 'edit' ? 'Update' : 'Save'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
