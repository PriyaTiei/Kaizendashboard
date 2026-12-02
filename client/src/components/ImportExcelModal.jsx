import React, { useState } from 'react';
import { X, Upload, FileSpreadsheet, CheckCircle2 } from 'lucide-react';
import { kaizenApi } from '../api/kaizenApi';

export default function ImportExcelModal({ isOpen, onClose, onImported }) {
  const [file, setFile] = useState(null);
  const [mode, setMode] = useState('skip');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  if (!isOpen) return null;

  const handleClose = () => {
    setFile(null);
    setError('');
    setResult(null);
    onClose();
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      setError('Please select an .xlsx Excel file.');
      return;
    }
    setError('');
    setUploading(true);
    try {
      const res = await kaizenApi.importExcel(file, mode);
      setResult(res);
      if (onImported) onImported(res);
    } catch (err) {
      setError(err.message || 'Import failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
            <h2 className="text-base font-bold text-slate-900">Import Excel Monitoring Sheet</h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleUpload} className="p-6 space-y-4">
          <p className="text-sm text-slate-600">
            Upload a <code className="px-1.5 py-0.5 rounded bg-slate-100 text-xs">.xlsx</code> workbook
            with the 18-column Kaizen Request Monitoring format (Yellow shift / White shift tabs).
          </p>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
              {error}
            </div>
          )}

          {result && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 space-y-1">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                Import Completed
              </div>
              <div className="text-xs space-y-0.5 text-emerald-800">
                <div>Parsed rows: {result.totalParsed}</div>
                <div>Inserted: {result.inserted} | Updated: {result.updated} | Skipped: {result.skipped}</div>
                {result.parseErrors?.length > 0 && (
                  <div className="text-amber-800">Row warnings: {result.parseErrors.length}</div>
                )}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Select Excel File (.xlsx)
            </label>
            <input
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(e) => {
                setFile(e.target.files?.[0] || null);
                setResult(null);
                setError('');
              }}
              className="block w-full text-sm text-slate-700 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-800 hover:file:bg-slate-200 border border-slate-300 rounded-lg p-1.5"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              When Control No already exists in MongoDB
            </label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="skip">Skip existing Control No (keep database values)</option>
              <option value="upsert">Update existing records from Excel</option>
            </select>
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={uploading || !file}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Upload className="w-4 h-4" />
              {uploading ? 'Importing...' : 'Import to MongoDB'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
