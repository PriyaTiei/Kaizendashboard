import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  Maximize2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { workDetailApi } from '@/api/kaizenApi';
import {
  SHIFT_BADGE_STYLES,
  SHIFT_OPTIONS,
  STATUS_BADGE_STYLES,
  STATUS_OPTIONS,
} from '@/constants/columns';
import { formatDateDisplay } from '@/utils/formatters';
import { formatINR, workDetailRecordToDraft } from '@/utils/workDetailCalc';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import WorkDetailModal from './WorkDetailModal';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function WorkDetailsPage({ showToast }) {
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 50, total: 0, totalPages: 1 });
  const [stats, setStats] = useState(null);
  const [options, setOptions] = useState({ plants: [], lineDepts: [], doneBy: [], years: [] });

  const [shiftTab, setShiftTab] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [plantFilter, setPlantFilter] = useState('All');
  const [yearFilter, setYearFilter] = useState('All');
  const [monthFilter, setMonthFilter] = useState('All');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);

  const [loading, setLoading] = useState(false);
  const [modalState, setModalState] = useState({
    open: false,
    mode: 'create',
    record: null,
  });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadMetadata = useCallback(async () => {
    try {
      const opts = await workDetailApi.getOptions();
      if (opts) setOptions(opts);
    } catch {
      // ignore metadata errors
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        shift: shiftTab,
        status: statusFilter,
        plant: plantFilter,
        year: yearFilter,
        month: monthFilter,
        search: debouncedSearch,
        sortBy: 'slNo',
        sortDir: 'desc',
        page,
        limit,
      };
      const [listRes, statsRes] = await Promise.all([
        workDetailApi.list(params),
        workDetailApi.getStats(params),
      ]);
      setRecords(listRes.items || []);
      setPagination(listRes.pagination || { page: 1, limit: 50, total: 0, totalPages: 1 });
      setStats(statsRes);
    } catch (err) {
      showToast('error', err.message || 'Failed to load Work Details');
    } finally {
      setLoading(false);
    }
  }, [shiftTab, statusFilter, plantFilter, yearFilter, monthFilter, debouncedSearch, page, limit, showToast]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const suggestSlNo = useCallback(async () => {
    const res = await workDetailApi.getNextSlNo();
    return res?.slNo || '';
  }, []);

  const handleCreate = async (payload) => {
    const created = await workDetailApi.create(payload);
    showToast('success', `Added Sl No. ${created.slNo}`);
    await Promise.all([loadData(), loadMetadata()]);
  };

  const handleUpdate = async (id, payload) => {
    const updated = await workDetailApi.patch(id, payload);
    showToast('success', `Updated Sl No. ${updated.slNo}`);
    await Promise.all([loadData(), loadMetadata()]);
  };

  const handleQuickStatus = async (row, nextStatus) => {
    const patch = { status: nextStatus };
    if (nextStatus === 'Completed' && !row.handoverDate) {
      patch.handoverDate = new Date().toISOString().slice(0, 10);
    }
    try {
      await workDetailApi.patch(row._id, patch);
      showToast('success', `Sl No. ${row.slNo} set to ${nextStatus}`);
      await loadData();
    } catch (err) {
      showToast('error', err.message || 'Failed to update status');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await workDetailApi.remove(deleteTarget._id);
      showToast('success', `Deleted Sl No. ${deleteTarget.slNo}`);
      setDeleteTarget(null);
      await Promise.all([loadData(), loadMetadata()]);
    } catch (err) {
      showToast('error', err.message || 'Failed to delete');
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async () => {
    try {
      await workDetailApi.downloadExcel({
        shift: shiftTab,
        status: statusFilter,
        plant: plantFilter,
        year: yearFilter,
        month: monthFilter,
        search: debouncedSearch,
      });
      showToast('success', 'Excel workbook downloaded');
    } catch (err) {
      showToast('error', err.message || 'Export failed');
    }
  };

  const startInlineEdit = (row) => {
    setEditError('');
    setEditingId(row._id);
    setEditDraft(workDetailRecordToDraft(row));
  };

  const cancelInlineEdit = () => {
    setEditingId(null);
    setEditDraft(null);
    setEditError('');
  };

  const saveInlineEdit = async () => {
    if (!editingId || !editDraft) return;
    setEditError('');
    setEditSaving(true);
    try {
      await handleUpdate(editingId, {
        ...editDraft,
        qtyRequested: Number(editDraft.qtyRequested) || 1,
      });
      setEditingId(null);
      setEditDraft(null);
    } catch (err) {
      setEditError(err.message || 'Failed to update row');
    } finally {
      setEditSaving(false);
    }
  };

  const updateInlineField = (key, value) => {
    setEditDraft((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'status' && value === 'Completed' && !prev.handoverDate) {
        next.handoverDate = new Date().toISOString().slice(0, 10);
      }
      return next;
    });
  };

  const cellPad = 'px-2.5 py-2 text-xs';
  const inlineInput =
    'w-full rounded border border-input bg-card px-1.5 py-1 text-xs text-foreground focus:border-primary focus:outline-none';

  return (
    <main className="flex-1 min-w-0 min-h-0 flex flex-col w-full mx-auto px-3 sm:px-5 pt-3 pb-3 gap-2.5 bg-background">
      {/* Page Header */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-base font-semibold text-foreground">
          Kaizen Work Details
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={handleExport}>
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            Export .xlsx
          </Button>

          <Button
            type="button"
            onClick={() => setModalState({ open: true, mode: 'create', record: null })}
          >
            <Plus className="w-3.5 h-3.5" />
            New Work Detail
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="shrink-0 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <Card className="px-3.5 py-2.5">
          <div className="text-xs font-medium text-muted-foreground">Total Kaizens</div>
          <div className="mt-0.5 text-lg font-semibold text-foreground tabular-nums">
            {stats?.total ?? 0}
          </div>
        </Card>
        <Card className="border-l-4 border-l-primary px-3.5 py-2.5">
          <div className="text-xs font-medium text-muted-foreground">Total Vendor Cost</div>
          <div className="mt-0.5 text-lg font-semibold text-foreground tabular-nums">
            {formatINR(stats?.totalVendorCost ?? 0)}
          </div>
        </Card>
        <Card className="px-3.5 py-2.5">
          <div className="text-xs font-medium text-muted-foreground">Total In-House Cost</div>
          <div className="mt-0.5 text-lg font-semibold text-foreground tabular-nums">
            {formatINR(stats?.totalIhCost ?? 0)}
          </div>
        </Card>
        <Card className="border-l-4 border-l-emerald-600 px-3.5 py-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Cost Savings (CR)</span>
            <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-800 tabular-nums">
              {stats?.savingsPct ?? 0}%
            </span>
          </div>
          <div className="mt-0.5 text-lg font-semibold text-emerald-800 tabular-nums">
            {formatINR(stats?.totalCr ?? 0)}
          </div>
        </Card>
      </div>

      {/* Search & Filters */}
      <div className="shrink-0 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search job name, Sl No., plant, line, or done by..."
            className="pl-8 pr-7"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="inline-flex rounded-md border border-border bg-card p-0.5 text-xs shadow-sm">
          {[
            ['All', `All (${stats?.shifts?.All ?? 0})`],
            ['Yellow', `Yellow (${stats?.shifts?.Yellow ?? 0})`],
            ['White', `White (${stats?.shifts?.White ?? 0})`],
          ].map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setShiftTab(k);
                setPage(1);
              }}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                shiftTab === k
                  ? 'bg-accent text-accent-foreground font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <Select
          value={plantFilter}
          onChange={(e) => {
            setPlantFilter(e.target.value);
            setPage(1);
          }}
          className="w-32"
        >
          <option value="All">All Plants</option>
          {(options.plants || []).map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </Select>

        <Select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="w-32"
        >
          <option value="All">All Statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>

        <Select
          value={yearFilter}
          onChange={(e) => {
            setYearFilter(e.target.value);
            setPage(1);
          }}
          className="w-28"
        >
          <option value="All">All Years</option>
          {(options.years || []).map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </Select>

        <Select
          value={monthFilter}
          onChange={(e) => {
            setMonthFilter(e.target.value);
            setPage(1);
          }}
          className="w-32"
        >
          <option value="All">All Months</option>
          {MONTH_NAMES.map((m, idx) => (
            <option key={m} value={idx + 1}>
              {m} ({idx + 1})
            </option>
          ))}
        </Select>
      </div>

      {/* Work Details Table */}
      <div className="relative z-0 flex-1 min-h-0 flex flex-col rounded-lg border border-border bg-card shadow-sm overflow-hidden">
        {editError && (
          <div className="shrink-0 flex items-center justify-between gap-2 bg-red-50 border-b border-red-200 px-3 py-1.5 text-xs font-medium text-red-700">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{editError}</span>
            </div>
            <button type="button" onClick={() => setEditError('')} className="text-red-600">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex-1 min-h-[260px] max-h-[65vh] lg:max-h-none overflow-auto table-scroll">
          <table className="w-full border-separate border-spacing-0 text-left">
            <thead className="sticky top-0 z-20">
              <tr className="text-[11px] font-semibold">
                <th className="sticky left-0 z-30 border-b border-r border-slate-300 bg-slate-100 px-2.5 py-1.5 text-slate-700 text-center">
                  ID
                </th>
                <th colSpan={17} className="border-b border-r border-amber-200 bg-amber-100 px-3 py-1.5 text-amber-950 text-left">
                  <span className="sticky left-[80px] inline-block">
                    Kaizen Work Details
                  </span>
                </th>
                <th colSpan={5} className="border-b border-r border-blue-200 bg-blue-100 px-3 py-1.5 text-blue-950 text-left">
                  <span className="sticky left-[80px] inline-block">
                    Vendor Cost
                  </span>
                </th>
                <th colSpan={5} className="border-b border-r border-emerald-200 bg-emerald-100 px-3 py-1.5 text-emerald-950 text-left">
                  <span className="sticky left-[80px] inline-block">
                    In-House Cost
                  </span>
                </th>
                <th className="border-b border-r border-emerald-300 bg-emerald-200 px-2.5 py-1.5 text-emerald-950 text-center">
                  Savings
                </th>
                <th className="sticky right-0 z-30 border-b border-border bg-slate-100 px-2.5 py-1.5 text-slate-700 text-center shadow-[-2px_0_4px_-2px_rgba(15,23,42,0.08)]">
                  Actions
                </th>
              </tr>

              <tr className="text-xs font-semibold text-white bg-[#1e4079]">
                <th className="sticky left-0 z-30 min-w-[68px] border-b border-r border-blue-900/40 bg-[#1e4079] px-2.5 py-2 text-center">
                  Sl No.
                </th>
                {[
                  ['Shift', 'min-w-[74px]'],
                  ['Plant', 'min-w-[82px]'],
                  ['Line / Dept', 'min-w-[130px]'],
                  ['Requested By', 'min-w-[125px]'],
                  ['Job Name', 'min-w-[195px]'],
                  ['Qty', 'min-w-[54px]'],
                  ['Request Date', 'min-w-[106px]'],
                  ['Start Date', 'min-w-[106px]'],
                  ['Month', 'min-w-[68px]'],
                  ['Week', 'min-w-[68px]'],
                  ['Year', 'min-w-[68px]'],
                  ['Status', 'min-w-[114px]'],
                  ['Handover Date', 'min-w-[106px]'],
                  ['Done By', 'min-w-[110px]'],
                  ['Days', 'min-w-[64px]'],
                  ['Reason for Pending', 'min-w-[140px]'],
                  ['Countermeasure', 'min-w-[140px]'],
                  ['Vendor Material', 'min-w-[105px]'],
                  ['Vendor Labour', 'min-w-[105px]'],
                  ['Vendor Power', 'min-w-[96px]'],
                  ['Vendor Transport', 'min-w-[105px]'],
                  ['Total Vendor', 'min-w-[115px]'],
                  ['IH Material', 'min-w-[100px]'],
                  ['IH Labour', 'min-w-[100px]'],
                  ['IH Consumables', 'min-w-[105px]'],
                  ['IH Power', 'min-w-[96px]'],
                  ['Total IH', 'min-w-[110px]'],
                  ['CR', 'min-w-[105px]'],
                ].map(([label, minW]) => (
                  <th
                    key={label}
                    className={`${minW} border-b border-r border-blue-900/30 bg-[#1e4079] px-2.5 py-2 text-left leading-tight`}
                  >
                    {label}
                  </th>
                ))}
                <th className="sticky right-0 z-30 min-w-[96px] border-b border-blue-900/40 bg-[#1e4079] px-2.5 py-2 text-center">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody>
              {loading && records.length === 0 && (
                <tr>
                  <td colSpan={30} className="px-4 py-8 text-center text-xs text-muted-foreground">
                    Loading Work Details...
                  </td>
                </tr>
              )}

              {!loading && records.length === 0 && (
                <tr>
                  <td colSpan={30} className="px-4 py-8 text-center text-xs text-muted-foreground">
                    No Work Details found. Click <strong>New Work Detail</strong> to add one.
                  </td>
                </tr>
              )}

              {records.map((row, idx) => {
                const isEditing = editingId === row._id;
                const zebraBg = idx % 2 === 0 ? 'bg-white' : 'bg-slate-50';

                if (isEditing && editDraft) {
                  return (
                    <tr key={row._id} className="bg-amber-50">
                      <td className="sticky left-0 z-10 border-b border-r border-border bg-amber-50 px-2.5 py-1.5 text-center font-semibold text-foreground tabular-nums">
                        {row.slNo}
                      </td>
                      <td className="border-b border-r border-border px-1.5 py-1.5">
                        <select
                          value={editDraft.shift}
                          onChange={(e) => updateInlineField('shift', e.target.value)}
                          className={inlineInput}
                        >
                          {SHIFT_OPTIONS.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td className="border-b border-r border-border px-1.5 py-1.5">
                        <input
                          type="text"
                          value={editDraft.plant}
                          onChange={(e) => updateInlineField('plant', e.target.value)}
                          className={inlineInput}
                        />
                      </td>
                      <td className="border-b border-r border-border px-1.5 py-1.5">
                        <input
                          type="text"
                          value={editDraft.lineDept}
                          onChange={(e) => updateInlineField('lineDept', e.target.value)}
                          className={inlineInput}
                        />
                      </td>
                      <td className="border-b border-r border-border px-1.5 py-1.5">
                        <input
                          type="text"
                          value={editDraft.requestedBy}
                          onChange={(e) => updateInlineField('requestedBy', e.target.value)}
                          className={inlineInput}
                        />
                      </td>
                      <td className="border-b border-r border-border px-1.5 py-1.5">
                        <input
                          type="text"
                          value={editDraft.jobName}
                          onChange={(e) => updateInlineField('jobName', e.target.value)}
                          className={inlineInput}
                        />
                      </td>
                      <td className="border-b border-r border-border px-1.5 py-1.5">
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={editDraft.qtyRequested}
                          onChange={(e) => updateInlineField('qtyRequested', e.target.value)}
                          className={inlineInput}
                        />
                      </td>
                      <td className="border-b border-r border-border px-1.5 py-1.5">
                        <input
                          type="date"
                          value={editDraft.requestDate}
                          onChange={(e) => updateInlineField('requestDate', e.target.value)}
                          className={inlineInput}
                        />
                      </td>
                      <td className="border-b border-r border-border px-1.5 py-1.5">
                        <input
                          type="date"
                          value={editDraft.startDate}
                          onChange={(e) => updateInlineField('startDate', e.target.value)}
                          className={inlineInput}
                        />
                      </td>
                      <td className="border-b border-r border-border px-2 py-1.5 text-center text-xs text-muted-foreground">
                        {row.month ?? '—'}
                      </td>
                      <td className="border-b border-r border-border px-2 py-1.5 text-center text-xs text-muted-foreground">
                        {row.weekNo ?? '—'}
                      </td>
                      <td className="border-b border-r border-border px-2 py-1.5 text-center text-xs text-muted-foreground">
                        {row.year ?? '—'}
                      </td>
                      <td className="border-b border-r border-border px-1.5 py-1.5">
                        <select
                          value={editDraft.status}
                          onChange={(e) => updateInlineField('status', e.target.value)}
                          className={inlineInput}
                        >
                          {STATUS_OPTIONS.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td className="border-b border-r border-border px-1.5 py-1.5">
                        <input
                          type="date"
                          value={editDraft.handoverDate}
                          onChange={(e) => updateInlineField('handoverDate', e.target.value)}
                          className={inlineInput}
                        />
                      </td>
                      <td className="border-b border-r border-border px-1.5 py-1.5">
                        <input
                          type="text"
                          value={editDraft.doneBy}
                          onChange={(e) => updateInlineField('doneBy', e.target.value)}
                          className={inlineInput}
                        />
                      </td>
                      <td className="border-b border-r border-border px-2 py-1.5 text-center text-xs text-muted-foreground">
                        {row.timeTakenDays ?? '—'}
                      </td>
                      <td className="border-b border-r border-border px-1.5 py-1.5">
                        <input
                          type="text"
                          value={editDraft.reasonForPending}
                          onChange={(e) => updateInlineField('reasonForPending', e.target.value)}
                          className={inlineInput}
                        />
                      </td>
                      <td className="border-b border-r border-border px-1.5 py-1.5">
                        <input
                          type="text"
                          value={editDraft.countermeasure}
                          onChange={(e) => updateInlineField('countermeasure', e.target.value)}
                          className={inlineInput}
                        />
                      </td>
                      {[
                        'vendorMaterialCost',
                        'vendorLabourCost',
                        'vendorPowerCost',
                        'vendorTransportationCost',
                      ].map((k) => (
                        <td key={k} className="border-b border-r border-border px-1.5 py-1.5">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={editDraft[k]}
                            onChange={(e) => updateInlineField(k, e.target.value)}
                            className={inlineInput}
                          />
                        </td>
                      ))}
                      <td className="border-b border-r border-border px-2 py-1.5 text-right text-xs text-muted-foreground">
                        {formatINR(row.totalVendorCost)}
                      </td>
                      {[
                        'ihMaterialCost',
                        'ihLabourCost',
                        'ihConsumablesCost',
                        'ihPowerCost',
                      ].map((k) => (
                        <td key={k} className="border-b border-r border-border px-1.5 py-1.5">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={editDraft[k]}
                            onChange={(e) => updateInlineField(k, e.target.value)}
                            className={inlineInput}
                          />
                        </td>
                      ))}
                      <td className="border-b border-r border-border px-2 py-1.5 text-right text-xs text-muted-foreground">
                        {formatINR(row.totalIhCost)}
                      </td>
                      <td className="border-b border-r border-border px-2 py-1.5 text-right text-xs text-muted-foreground">
                        {formatINR(row.cr)}
                      </td>
                      <td className="sticky right-0 z-10 border-b border-border bg-amber-50 px-2 py-1.5">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={saveInlineEdit}
                            disabled={editSaving}
                            title="Save"
                            className="rounded bg-emerald-600 p-1.5 text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={cancelInlineEdit}
                            title="Cancel"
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
                      className={`sticky left-0 z-10 border-b border-r border-border/80 ${zebraBg} group-hover:bg-[#eff6ff] text-center font-semibold text-foreground tabular-nums ${cellPad}`}
                    >
                      {row.slNo}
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
                      {row.lineDept}
                    </td>
                    <td className={`border-b border-r border-border/80 text-muted-foreground ${cellPad}`}>
                      {row.requestedBy}
                    </td>
                    <td className={`border-b border-r border-border/80 font-medium text-foreground ${cellPad}`}>
                      {row.jobName}
                    </td>
                    <td className={`border-b border-r border-border/80 text-center font-semibold tabular-nums ${cellPad}`}>
                      {row.qtyRequested}
                    </td>
                    <td className={`border-b border-r border-border/80 whitespace-nowrap tabular-nums text-muted-foreground ${cellPad}`}>
                      {formatDateDisplay(row.requestDate)}
                    </td>
                    <td className={`border-b border-r border-border/80 whitespace-nowrap tabular-nums text-muted-foreground ${cellPad}`}>
                      {formatDateDisplay(row.startDate)}
                    </td>
                    <td className={`border-b border-r border-border/80 text-center tabular-nums text-muted-foreground ${cellPad}`}>
                      {row.month ?? '—'}
                    </td>
                    <td className={`border-b border-r border-border/80 text-center tabular-nums text-muted-foreground ${cellPad}`}>
                      {row.weekNo ?? '—'}
                    </td>
                    <td className={`border-b border-r border-border/80 text-center tabular-nums text-muted-foreground ${cellPad}`}>
                      {row.year ?? '—'}
                    </td>
                    <td className={`border-b border-r border-border/80 whitespace-nowrap ${cellPad}`}>
                      <select
                        value={row.status}
                        onChange={(e) => handleQuickStatus(row, e.target.value)}
                        className={`cursor-pointer rounded border px-2 py-0.5 text-[11px] font-medium focus:outline-none ${
                          STATUS_BADGE_STYLES[row.status] || 'bg-secondary text-foreground border-border'
                        }`}
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s} className="bg-card text-foreground">
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className={`border-b border-r border-border/80 whitespace-nowrap tabular-nums text-muted-foreground ${cellPad}`}>
                      {formatDateDisplay(row.handoverDate)}
                    </td>
                    <td className={`border-b border-r border-border/80 text-foreground ${cellPad}`}>
                      {row.doneBy || '—'}
                    </td>
                    <td className={`border-b border-r border-border/80 text-center tabular-nums text-foreground ${cellPad}`}>
                      {row.timeTakenDays ?? '—'}
                    </td>
                    <td className={`border-b border-r border-border/80 text-muted-foreground ${cellPad}`}>
                      {row.reasonForPending || '—'}
                    </td>
                    <td className={`border-b border-r border-border/80 text-muted-foreground ${cellPad}`}>
                      {row.countermeasure || '—'}
                    </td>
                    <td className={`border-b border-r border-border/80 text-right tabular-nums text-foreground ${cellPad}`}>
                      {formatINR(row.vendorMaterialCost)}
                    </td>
                    <td className={`border-b border-r border-border/80 text-right tabular-nums text-foreground ${cellPad}`}>
                      {formatINR(row.vendorLabourCost)}
                    </td>
                    <td className={`border-b border-r border-border/80 text-right tabular-nums text-foreground ${cellPad}`}>
                      {formatINR(row.vendorPowerCost)}
                    </td>
                    <td className={`border-b border-r border-border/80 text-right tabular-nums text-foreground ${cellPad}`}>
                      {formatINR(row.vendorTransportationCost)}
                    </td>
                    <td className={`border-b border-r border-blue-100 bg-blue-50/40 text-right font-semibold tabular-nums text-blue-950 ${cellPad}`}>
                      {formatINR(row.totalVendorCost)}
                    </td>
                    <td className={`border-b border-r border-border/80 text-right tabular-nums text-foreground ${cellPad}`}>
                      {formatINR(row.ihMaterialCost)}
                    </td>
                    <td className={`border-b border-r border-border/80 text-right tabular-nums text-foreground ${cellPad}`}>
                      {formatINR(row.ihLabourCost)}
                    </td>
                    <td className={`border-b border-r border-border/80 text-right tabular-nums text-foreground ${cellPad}`}>
                      {formatINR(row.ihConsumablesCost)}
                    </td>
                    <td className={`border-b border-r border-border/80 text-right tabular-nums text-foreground ${cellPad}`}>
                      {formatINR(row.ihPowerCost)}
                    </td>
                    <td className={`border-b border-r border-border bg-muted/40 text-right font-semibold tabular-nums text-foreground ${cellPad}`}>
                      {formatINR(row.totalIhCost)}
                    </td>
                    <td
                      className={`border-b border-r border-emerald-200 bg-emerald-50/50 text-right font-semibold tabular-nums ${
                        row.cr < 0 ? 'text-red-700' : 'text-emerald-800'
                      } ${cellPad}`}
                    >
                      {formatINR(row.cr)}
                    </td>
                    <td
                      className={`sticky right-0 z-10 border-b border-border/80 ${zebraBg} group-hover:bg-[#eff6ff] px-2 py-2 shadow-[-2px_0_4px_-2px_rgba(15,23,42,0.08)]`}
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
                          onClick={() =>
                            setModalState({
                              open: true,
                              mode: 'edit',
                              record: row,
                            })
                          }
                          title="Edit form"
                          className="rounded p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(row)}
                          title="Delete"
                          className="rounded p-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-4 py-2 text-xs text-muted-foreground shadow-sm">
        <div>
          Showing <span className="font-semibold text-foreground tabular-nums">{records.length}</span> of{' '}
          <span className="font-semibold text-foreground tabular-nums">{pagination.total}</span>
        </div>

        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-1.5">
            <span>Rows/page:</span>
            <Select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="h-7 w-20"
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
              <option value={0}>All</option>
            </Select>
          </label>

          <div className="inline-flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-7 w-7"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="px-2 font-medium text-foreground tabular-nums">
              Page {pagination.page} / {pagination.totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="h-7 w-7"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      <WorkDetailModal
        isOpen={modalState.open}
        mode={modalState.mode}
        initialRecord={modalState.record}
        defaultShift={shiftTab === 'White' ? 'White' : 'Yellow'}
        options={options}
        onSuggestSlNo={suggestSlNo}
        onClose={() => setModalState({ open: false, mode: 'create', record: null })}
        onSubmit={async (payload) => {
          if (modalState.mode === 'edit' && modalState.record) {
            await handleUpdate(modalState.record._id, payload);
          } else {
            await handleCreate(payload);
          }
        }}
      />

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
      >
        <DialogContent className="max-w-md p-0 overflow-hidden" hideClose>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600" />
              Delete Work Detail
            </DialogTitle>
            <DialogDescription>
              Delete Sl No. <span className="font-semibold text-foreground">{deleteTarget?.slNo}</span> ({deleteTarget?.jobName})?
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 px-4 py-3">
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={handleConfirmDelete}
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
