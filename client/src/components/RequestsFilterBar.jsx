import React, { useState } from 'react';
import { Filter, FilterX, Search, X } from 'lucide-react';
import { STATUS_OPTIONS } from '@/constants/columns';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';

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

  const filterCount =
    (shiftTab !== 'All' ? 1 : 0) +
    (statusFilter !== 'All' ? 1 : 0) +
    (plantFilter !== 'All' ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0) +
    (overdueOnly ? 1 : 0);

  const hasAnyActive = filterCount > 0 || Boolean(searchInput.trim());

  return (
    <div className="relative z-20 shrink-0 flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search Control No., plant, line, or Kaizen..."
            aria-label="Search Kaizens"
            className="pl-8 pr-7"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <Popover open={filtersOpen} onOpenChange={setFiltersOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className={cn(
                'shrink-0',
                (filtersOpen || filterCount > 0) &&
                  'border-primary/40 bg-accent text-accent-foreground hover:bg-accent'
              )}
            >
              <Filter className="h-3.5 w-3.5" />
              <span>Filters</span>
              {filterCount > 0 && (
                <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums">
                  {filterCount}
                </span>
              )}
            </Button>
          </PopoverTrigger>

          <PopoverContent align="end" className="w-72 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-foreground">Filter Kaizens</h3>
              {hasAnyActive && (
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setFiltersOpen(false);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <FilterX className="h-3 w-3" />
                  Reset all
                </button>
              )}
            </div>

            <div className="space-y-1">
              <Label>Shift</Label>
              <div className="grid grid-cols-3 gap-1 rounded-md border border-border bg-muted p-0.5">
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
                      className={cn(
                        'inline-flex items-center justify-center gap-1 rounded px-1.5 py-1 text-xs font-medium transition-colors',
                        active
                          ? 'bg-card text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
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

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="filter-status">Status</Label>
                <Select
                  id="filter-status"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    onResetPage();
                  }}
                  className="h-7"
                >
                  <option value="All">All Statuses</option>
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="filter-plant">Plant</Label>
                <Select
                  id="filter-plant"
                  value={plantFilter}
                  onChange={(e) => {
                    setPlantFilter(e.target.value);
                    onResetPage();
                  }}
                  className="h-7"
                >
                  <option value="All">All Plants</option>
                  {plants.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="filter-date-from">From Date</Label>
                <Input
                  id="filter-date-from"
                  type="date"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    onResetPage();
                  }}
                  className="h-7 px-2"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="filter-date-to">To Date</Label>
                <Input
                  id="filter-date-to"
                  type="date"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    onResetPage();
                  }}
                  className="h-7 px-2"
                />
              </div>
            </div>

            <label className="flex items-center justify-between rounded-md border border-border bg-muted/40 px-2.5 py-1.5 cursor-pointer hover:bg-muted/70">
              <span className="text-xs font-medium text-foreground">Overdue Target Only</span>
              <input
                type="checkbox"
                checked={overdueOnly}
                onChange={(e) => {
                  setOverdueOnly(e.target.checked);
                  onResetPage();
                }}
                className="h-3.5 w-3.5 rounded border-input text-primary focus:ring-ring"
              />
            </label>

            <div className="flex justify-end">
              <Button type="button" size="sm" onClick={() => setFiltersOpen(false)}>
                Apply
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {hasAnyActive && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {shiftTab !== 'All' && (
            <button
              type="button"
              onClick={() => {
                setShiftTab('All');
                onResetPage();
              }}
              className="inline-flex items-center gap-1 rounded border border-primary/30 bg-accent px-2 py-0.5 font-medium text-accent-foreground hover:bg-accent/80"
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
              className="inline-flex items-center gap-1 rounded border border-primary/30 bg-accent px-2 py-0.5 font-medium text-accent-foreground hover:bg-accent/80"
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
              className="inline-flex items-center gap-1 rounded border border-primary/30 bg-accent px-2 py-0.5 font-medium text-accent-foreground hover:bg-accent/80"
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
              className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-0.5 font-medium text-red-700 hover:bg-red-100"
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
              className="inline-flex items-center gap-1 rounded border border-primary/30 bg-accent px-2 py-0.5 font-medium text-accent-foreground hover:bg-accent/80"
            >
              Dates: {dateFrom || '...'} to {dateTo || '...'}
              <X className="h-3 w-3" />
            </button>
          )}
          {searchInput.trim() && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="inline-flex items-center gap-1 rounded border border-border bg-card px-2 py-0.5 font-medium text-foreground hover:bg-secondary"
            >
              Search: &ldquo;{searchInput.trim()}&rdquo;
              <X className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <FilterX className="h-3 w-3" />
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}
