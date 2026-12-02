import React, { useEffect, useRef, useState } from 'react';
import { Filter, FilterX, Search, X } from 'lucide-react';
import { STATUS_OPTIONS } from '../constants/columns';

export default function RequestsFilterBar({
  searchInput,
  setSearchInput,
  shiftTabs,
  shiftTab,
  setShiftTab,
  statusFilter,
  setStatusFilter,
  plantFilter,
  setPlantFilter,
  plants = [],
  dateFrom,
  setDateFrom,
  dateTo,
  setDateTo,
  overdueOnly,
  setOverdueOnly,
  onClearAll,
  onResetPage,
}) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const popoverRef = useRef(null);

  const filterCount =
    (shiftTab !== 'All' ? 1 : 0) +
    (statusFilter !== 'All' ? 1 : 0) +
    (plantFilter !== 'All' ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0) +
    (overdueOnly ? 1 : 0);

  const hasAnyActive = filterCount > 0 || Boolean(searchInput.trim());

  useEffect(() => {
    if (!filtersOpen) return;
    const handleOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setFiltersOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setFiltersOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [filtersOpen]);

  return (
    <div className="relative z-20 shrink-0 flex flex-col gap-1.5">
      {/* Compact Search input + Filters trigger */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search requests..."
            aria-label="Search requests"
            className="h-8 w-full rounded-lg border border-slate-200/90 bg-white pl-8 pr-7 text-xs text-slate-900 shadow-sm transition-all placeholder:text-slate-400 focus:border-[#0052cc] focus:outline-none focus:ring-2 focus:ring-[#0052cc]/15"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <div ref={popoverRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
            aria-haspopup="dialog"
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold shadow-sm transition-all ${
              filtersOpen || filterCount > 0
                ? 'border-[#0052cc]/40 bg-blue-50/70 text-[#0052cc] hover:bg-blue-50'
                : 'border-slate-200/90 bg-white text-slate-800 hover:bg-slate-50'
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            <span>Filters</span>
            {filterCount > 0 && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0057d9] px-1 text-[10px] font-bold text-white tabular-nums">
                {filterCount}
              </span>
            )}
          </button>

          {filtersOpen && (
            <div
              role="dialog"
              aria-label="Filter Kaizen Requests"
              className="absolute right-0 mt-1.5 w-[270px] sm:w-[290px] rounded-xl border border-slate-200/90 bg-white p-3 shadow-[0_14px_36px_-10px_rgba(15,23,42,0.18)] z-40 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Filter Requests
                </h3>
                {hasAnyActive && (
                  <button
                    type="button"
                    onClick={() => {
                      onClearAll();
                      setFiltersOpen(false);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0052cc] hover:text-[#003d99]"
                  >
                    <FilterX className="h-3 w-3" />
                    Reset all
                  </button>
                )}
              </div>

              {/* Shift segmented control */}
              <div className="space-y-1">
                <span className="block text-[11px] font-semibold text-slate-700">Shift</span>
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                  {shiftTabs.map((tab) => {
                    const active = shiftTab === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => {
                          setShiftTab(tab.key);
                          onResetPage();
                        }}
                        className={`inline-flex items-center justify-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-semibold transition-all ${
                          active
                            ? 'bg-white text-[#0052cc] shadow-sm ring-1 ring-slate-200/80'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tab.dot && (
                          <span className={`h-1.5 w-1.5 rounded-full border shrink-0 ${tab.dot}`} />
                        )}
                        <span className="truncate">{tab.key === 'All' ? 'All' : tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Status & Plant selects */}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label
                    htmlFor="filter-status"
                    className="block text-[11px] font-semibold text-slate-700"
                  >
                    Kaizen Status
                  </label>
                  <select
                    id="filter-status"
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      onResetPage();
                    }}
                    className="h-7 w-full rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-800 focus:border-[#0052cc] focus:outline-none focus:ring-2 focus:ring-[#0052cc]/15"
                  >
                    <option value="All">All Statuses</option>
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="filter-plant"
                    className="block text-[11px] font-semibold text-slate-700"
                  >
                    Plant
                  </label>
                  <select
                    id="filter-plant"
                    value={plantFilter}
                    onChange={(e) => {
                      setPlantFilter(e.target.value);
                      onResetPage();
                    }}
                    className="h-7 w-full rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-800 focus:border-[#0052cc] focus:outline-none focus:ring-2 focus:ring-[#0052cc]/15"
                  >
                    <option value="All">All Plants</option>
                    {plants.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Requested Date Range */}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label
                    htmlFor="filter-date-from"
                    className="block text-[11px] font-semibold text-slate-700"
                  >
                    Requested From
                  </label>
                  <input
                    id="filter-date-from"
                    type="date"
                    value={dateFrom}
                    onChange={(e) => {
                      setDateFrom(e.target.value);
                      onResetPage();
                    }}
                    className="h-7 w-full rounded-md border border-slate-200 bg-white px-2 text-[11px] text-slate-800 focus:border-[#0052cc] focus:outline-none focus:ring-2 focus:ring-[#0052cc]/15"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="filter-date-to"
                    className="block text-[11px] font-semibold text-slate-700"
                  >
                    Requested To
                  </label>
                  <input
                    id="filter-date-to"
                    type="date"
                    value={dateTo}
                    onChange={(e) => {
                      setDateTo(e.target.value);
                      onResetPage();
                    }}
                    className="h-7 w-full rounded-md border border-slate-200 bg-white px-2 text-[11px] text-slate-800 focus:border-[#0052cc] focus:outline-none focus:ring-2 focus:ring-[#0052cc]/15"
                  />
                </div>
              </div>

              {/* Overdue Toggle */}
              <label className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 cursor-pointer hover:bg-slate-50">
                <span className="text-[11px] font-semibold text-slate-700">
                  Overdue Target Only
                </span>
                <input
                  type="checkbox"
                  checked={overdueOnly}
                  onChange={(e) => {
                    setOverdueOnly(e.target.checked);
                    onResetPage();
                  }}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-[#0057d9] focus:ring-[#0052cc]"
                />
              </label>

              <div className="flex justify-end pt-0.5">
                <button
                  type="button"
                  onClick={() => setFiltersOpen(false)}
                  className="rounded-md bg-[#0057d9] hover:bg-[#0047b8] px-3 py-1 text-[11px] font-semibold text-white shadow-sm transition-colors"
                >
                  Apply
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Compact Active Filter Chips */}
      {hasAnyActive && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {shiftTab !== 'All' && (
            <button
              type="button"
              onClick={() => {
                setShiftTab('All');
                onResetPage();
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-2 py-0.5 font-medium text-[#0052cc] hover:bg-blue-100/70"
            >
              Shift: {shiftTab}
              <X className="h-3 w-3" />
            </button>
          )}
          {statusFilter !== 'All' && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter('All');
                onResetPage();
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-2 py-0.5 font-medium text-[#0052cc] hover:bg-blue-100/70"
            >
              Status: {statusFilter}
              <X className="h-3 w-3" />
            </button>
          )}
          {plantFilter !== 'All' && (
            <button
              type="button"
              onClick={() => {
                setPlantFilter('All');
                onResetPage();
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-2 py-0.5 font-medium text-[#0052cc] hover:bg-blue-100/70"
            >
              Plant: {plantFilter}
              <X className="h-3 w-3" />
            </button>
          )}
          {overdueOnly && (
            <button
              type="button"
              onClick={() => {
                setOverdueOnly(false);
                onResetPage();
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-0.5 font-medium text-rose-700 hover:bg-rose-100/70"
            >
              Overdue Target
              <X className="h-3 w-3" />
            </button>
          )}
          {(dateFrom || dateTo) && (
            <button
              type="button"
              onClick={() => {
                setDateFrom('');
                setDateTo('');
                onResetPage();
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-2 py-0.5 font-medium text-[#0052cc] hover:bg-blue-100/70"
            >
              Dates: {dateFrom || '...'} to {dateTo || '...'}
              <X className="h-3 w-3" />
            </button>
          )}
          {searchInput.trim() && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-100"
            >
              Search: &ldquo;{searchInput.trim()}&rdquo;
              <X className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold text-slate-500 hover:text-slate-900"
          >
            <FilterX className="h-3 w-3" />
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}
