import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { workDetailApi } from '@/api/kaizenApi';
import { STATUS_OPTIONS } from '@/constants/columns';
import { formatINR } from '@/utils/workDetailCalc';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatMonthLabel(ym) {
  if (!ym || !ym.includes('-')) return ym || '';
  const [y, m] = ym.split('-');
  const idx = Number(m) - 1;
  return `${MONTH_NAMES[idx] || m} ${y.slice(2)}`;
}

function formatCompactINR(val) {
  const n = Number(val) || 0;
  if (Math.abs(n) >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
  if (Math.abs(n) >= 1000) return `₹${(n / 1000).toFixed(0)}k`;
  return `₹${n}`;
}

function getNiceTicks(maxVal) {
  if (maxVal <= 4) return [0, 1, 2, 3, 4];
  const rawStep = maxVal / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const niceNorm = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  const step = niceNorm * mag;
  return [0, step, step * 2, step * 3, step * 4];
}

function roundedTopBarPath(x, y, w, h, r = 4) {
  const safeH = Math.max(h, 2);
  const rad = Math.min(r, w / 2, safeH / 2);
  const right = x + w;
  const bottom = y + safeH;
  return [
    `M ${x},${bottom}`,
    `L ${x},${y + rad}`,
    `Q ${x},${y} ${x + rad},${y}`,
    `L ${right - rad},${y}`,
    `Q ${right},${y} ${right},${y + rad}`,
    `L ${right},${bottom}`,
    'Z',
  ].join(' ');
}

export default function WorkDetailsDashboardPage({ onOpenWorkDetails, showToast }) {
  const [analytics, setAnalytics] = useState(null);
  const [options, setOptions] = useState({ plants: [], years: [] });
  const [shiftTab, setShiftTab] = useState('All');
  const [yearFilter, setYearFilter] = useState('All');
  const [plantFilter, setPlantFilter] = useState('All');
  const [chartTab, setChartTab] = useState('month'); // 'month' | 'plant' | 'doer'
  const [hoveredItem, setHoveredItem] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const [res, opts] = await Promise.all([
        workDetailApi.getAnalytics({
          shift: shiftTab,
          year: yearFilter,
          plant: plantFilter,
        }),
        workDetailApi.getOptions().catch(() => null),
      ]);
      setAnalytics(res);
      if (opts) setOptions(opts);
    } catch (err) {
      showToast?.('error', err.message || 'Failed to load Work Details dashboard');
    } finally {
      setLoading(false);
    }
  }, [shiftTab, yearFilter, plantFilter, showToast]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const summary = analytics?.summary || {
    total: 0,
    totalQty: 0,
    totalVendorCost: 0,
    totalIhCost: 0,
    totalCr: 0,
    savingsPct: 0,
    avgTimeTakenDays: 0,
    shifts: { All: 0, Yellow: 0, White: 0 },
    statuses: {},
  };

  const byMonth = analytics?.byMonth || [];
  const byPlant = analytics?.byPlant || [];
  const byDoer = analytics?.byDoer || [];
  const costBreakdown = analytics?.costBreakdown || {
    vendor: { material: 0, labour: 0, power: 0, transportation: 0, total: 0 },
    ih: { material: 0, labour: 0, consumables: 0, power: 0, total: 0 },
  };

  const shiftTabs = [
    { key: 'All', label: 'All Shifts', dot: null, count: summary.shifts?.All ?? 0 },
    { key: 'Yellow', label: 'Yellow', dot: 'bg-yellow-400 border-yellow-600/40', count: summary.shifts?.Yellow ?? 0 },
    { key: 'White', label: 'White', dot: 'bg-white border-slate-400', count: summary.shifts?.White ?? 0 },
  ];

  const svgW = 700;
  const svgH = 340;
  const padL = 72;
  const padR = 16;
  const padT = 26;
  const padB = 56;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const yAxisTitle =
    chartTab === 'month'
      ? 'Amount (₹)'
      : chartTab === 'plant'
      ? 'No. of Kaizens'
      : 'Kaizens Done';
  const xAxisTitle =
    chartTab === 'month'
      ? 'Request Month'
      : chartTab === 'plant'
      ? 'Plant'
      : 'Done By';

  const rawMax =
    chartTab === 'month'
      ? Math.max(...byMonth.map((m) => Math.max(m.totalVendorCost, m.totalIhCost, m.cr)), 100)
      : chartTab === 'plant'
      ? Math.max(...byPlant.map((p) => p.count), 1)
      : Math.max(...byDoer.map((d) => d.count), 1);

  const ticks = getNiceTicks(rawMax);
  const yMax = ticks[ticks.length - 1] || 4;

  const activeData =
    chartTab === 'month' ? byMonth : chartTab === 'plant' ? byPlant : byDoer;

  const componentRows = [
    {
      label: 'Material Cost',
      vendor: costBreakdown.vendor.material,
      ih: costBreakdown.ih.material,
    },
    {
      label: 'Labour / Operator',
      vendor: costBreakdown.vendor.labour,
      ih: costBreakdown.ih.labour,
    },
    {
      label: 'Power Cost',
      vendor: costBreakdown.vendor.power,
      ih: costBreakdown.ih.power,
    },
    {
      label: 'Transport / Consumables',
      vendor: costBreakdown.vendor.transportation,
      ih: costBreakdown.ih.consumables,
    },
  ];
  const maxCompVal = Math.max(
    ...componentRows.map((r) => Math.max(r.vendor, r.ih)),
    1
  );

  return (
    <main className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden flex flex-col max-w-[1680px] w-full mx-auto px-3 sm:px-5 pt-4 pb-3 gap-3 bg-background">
      {/* Top Filters Bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-md border border-border bg-card p-0.5 shadow-sm">
            {shiftTabs.map((tab) => {
              const active = shiftTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setShiftTab(tab.key)}
                  className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-accent text-accent-foreground font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {tab.dot && (
                    <span className={`w-2 h-2 rounded-full border shrink-0 ${tab.dot}`} />
                  )}
                  <span>{tab.label}</span>
                  <span className="text-xs font-semibold tabular-nums opacity-75">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <Select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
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
            value={plantFilter}
            onChange={(e) => setPlantFilter(e.target.value)}
            className="w-32"
          >
            <option value="All">All Plants</option>
            {(options.plants || []).map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
        </div>

        <Button type="button" onClick={onOpenWorkDetails}>
          <span>Open Work Details ({summary.total})</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="shrink-0 grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="px-4 py-3">
          <div className="text-xs font-medium text-muted-foreground">Total Kaizens</div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold text-foreground tabular-nums">
              {summary.total}
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              Qty: {summary.totalQty} · Avg {summary.avgTimeTakenDays}d
            </span>
          </div>
        </Card>

        <Card className="border-l-4 border-l-primary px-4 py-3">
          <div className="text-xs font-medium text-muted-foreground">Total Vendor Cost</div>
          <div className="mt-1 text-2xl font-semibold text-foreground tabular-nums">
            {formatINR(summary.totalVendorCost)}
          </div>
        </Card>

        <Card className="px-4 py-3">
          <div className="text-xs font-medium text-muted-foreground">Total In-House Cost</div>
          <div className="mt-1 text-2xl font-semibold text-foreground tabular-nums">
            {formatINR(summary.totalIhCost)}
          </div>
        </Card>

        <Card className="border-l-4 border-l-emerald-600 px-4 py-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Cost Savings (CR)</span>
            <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-800 tabular-nums">
              {summary.savingsPct}% saved
            </span>
          </div>
          <div className="mt-1 text-2xl font-semibold text-emerald-800 tabular-nums">
            {formatINR(summary.totalCr)}
          </div>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="flex-1 min-h-[340px] grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <Card className="lg:col-span-7 flex flex-col min-h-[340px]">
          <CardHeader className="shrink-0 flex-row flex-wrap items-center justify-between space-y-0 gap-2 pb-2">
            <CardTitle>
              {chartTab === 'month'
                ? 'Monthly Vendor vs. In-House Cost & CR'
                : chartTab === 'plant'
                ? 'Plant-wise Kaizens & CR'
                : 'Kaizens by Doer'}
            </CardTitle>

            <Tabs
              value={chartTab}
              onValueChange={(v) => {
                setChartTab(v);
                setHoveredItem(null);
              }}
            >
              <TabsList>
                <TabsTrigger value="month">Monthly Savings</TabsTrigger>
                <TabsTrigger value="plant">Plant-wise</TabsTrigger>
                <TabsTrigger value="doer">Doer-wise</TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>

          <CardContent className="flex-1 min-h-0 flex flex-col pt-1">
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 mb-2 text-xs min-h-[22px]">
              {chartTab === 'month' ? (
                <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-primary" />
                    Vendor Cost
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-slate-500" />
                    In-House Cost
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" />
                    CR Savings
                  </span>
                </div>
              ) : (
                <span className="text-muted-foreground" />
              )}

              {hoveredItem && (
                <span className="rounded bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground tabular-nums">
                  {chartTab === 'month'
                    ? `${formatMonthLabel(hoveredItem.month)} (${hoveredItem.count}): Vendor ${formatINR(hoveredItem.totalVendorCost)} · IH ${formatINR(hoveredItem.totalIhCost)} · CR ${formatINR(hoveredItem.cr)}`
                    : chartTab === 'plant'
                    ? `${hoveredItem.plant}: ${hoveredItem.count} · CR ${formatINR(hoveredItem.cr)}`
                    : `${hoveredItem.doneBy}: ${hoveredItem.count} · CR ${formatINR(hoveredItem.cr)} · Avg ${hoveredItem.avgDays}d`}
                </span>
              )}
            </div>

            <div className="flex-1 min-h-0 flex items-center justify-center">
              {loading && activeData.length === 0 ? (
                <div className="text-xs text-muted-foreground">Loading graph...</div>
              ) : activeData.length === 0 ? (
                <div className="text-xs text-muted-foreground">No data available.</div>
              ) : (
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="w-full h-full max-h-[430px]"
                  preserveAspectRatio="xMidYMid meet"
                >
                  <line
                    x1={padL}
                    y1={padT}
                    x2={padL}
                    y2={padT + plotH}
                    stroke="#94a3b8"
                    strokeWidth={1.2}
                  />
                  {ticks.map((tick) => {
                    const y = padT + plotH - (tick / yMax) * plotH;
                    return (
                      <g key={tick}>
                        <line
                          x1={padL}
                          y1={y}
                          x2={svgW - padR}
                          y2={y}
                          stroke={tick === 0 ? '#94a3b8' : '#e2e8f0'}
                          strokeDasharray={tick === 0 ? undefined : '4 4'}
                          strokeWidth={tick === 0 ? 1.2 : 1}
                        />
                        <text
                          x={padL - 8}
                          y={y + 4}
                          textAnchor="end"
                          className="fill-slate-500 text-[10px] font-medium tabular-nums"
                        >
                          {chartTab === 'month' ? formatCompactINR(tick) : tick}
                        </text>
                      </g>
                    );
                  })}

                  <text
                    x={16}
                    y={padT + plotH / 2}
                    textAnchor="middle"
                    transform={`rotate(-90 16 ${padT + plotH / 2})`}
                    className="fill-slate-600 text-[11px] font-semibold"
                  >
                    {yAxisTitle}
                  </text>

                  <text
                    x={padL + plotW / 2}
                    y={svgH - 6}
                    textAnchor="middle"
                    className="fill-slate-600 text-[11px] font-semibold"
                  >
                    {xAxisTitle}
                  </text>

                  {chartTab === 'month' &&
                    byMonth.map((item, idx) => {
                      const slotW = plotW / byMonth.length;
                      const groupW = Math.min(62, Math.max(24, slotW * 0.72));
                      const barW = (groupW - 6) / 3;
                      const startX = padL + idx * slotW + (slotW - groupW) / 2;

                      const vH = (Math.max(0, item.totalVendorCost) / yMax) * plotH;
                      const ihH = (Math.max(0, item.totalIhCost) / yMax) * plotH;
                      const crH = (Math.max(0, item.cr) / yMax) * plotH;

                      return (
                        <g
                          key={item.month}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredItem(item)}
                          onMouseLeave={() => setHoveredItem(null)}
                        >
                          <rect
                            x={padL + idx * slotW}
                            y={padT}
                            width={slotW}
                            height={plotH}
                            fill="transparent"
                          />
                          <path
                            d={roundedTopBarPath(startX, padT + plotH - vH, barW, vH, 3)}
                            fill="#004eb8"
                          />
                          <path
                            d={roundedTopBarPath(startX + barW + 3, padT + plotH - ihH, barW, ihH, 3)}
                            fill="#64748b"
                          />
                          <path
                            d={roundedTopBarPath(startX + (barW + 3) * 2, padT + plotH - crH, barW, crH, 3)}
                            fill="#059669"
                          />
                          <text
                            x={startX + groupW / 2}
                            y={padT + plotH + 18}
                            textAnchor="middle"
                            className="fill-slate-600 text-[10px]"
                          >
                            {formatMonthLabel(item.month)}
                          </text>
                          <text
                            x={startX + groupW / 2}
                            y={padT + plotH + 31}
                            textAnchor="middle"
                            className="fill-slate-400 text-[9px] tabular-nums"
                          >
                            {item.count}
                          </text>
                        </g>
                      );
                    })}

                  {chartTab !== 'month' &&
                    activeData.map((item, idx) => {
                      const label = chartTab === 'plant' ? item.plant : item.doneBy;
                      const slotW = plotW / activeData.length;
                      const barW = Math.min(48, Math.max(18, slotW * 0.6));
                      const x = padL + idx * slotW + (slotW - barW) / 2;
                      const barH = (item.count / yMax) * plotH;
                      const y = padT + plotH - barH;
                      const isHovered =
                        hoveredItem &&
                        (chartTab === 'plant'
                          ? hoveredItem.plant === item.plant
                          : hoveredItem.doneBy === item.doneBy);

                      return (
                        <g
                          key={label}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredItem(item)}
                          onMouseLeave={() => setHoveredItem(null)}
                        >
                          <path
                            d={roundedTopBarPath(x, y, barW, barH, 4)}
                            fill={
                              isHovered
                                ? '#003d99'
                                : chartTab === 'plant'
                                ? '#004eb8'
                                : '#0f766e'
                            }
                          />
                          <text
                            x={x + barW / 2}
                            y={y - 6}
                            textAnchor="middle"
                            className="fill-slate-900 text-[11px] font-semibold tabular-nums"
                          >
                            {item.count}
                          </text>
                          <text
                            x={x + barW / 2}
                            y={padT + plotH + 19}
                            textAnchor="middle"
                            className="fill-slate-600 text-[10px]"
                          >
                            {label.length > 10 ? `${label.slice(0, 9)}…` : label}
                          </text>
                        </g>
                      );
                    })}
                </svg>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 flex flex-col min-h-[340px]">
          <CardHeader className="shrink-0 flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle>Vendor vs. In-House Cost</CardTitle>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-primary" />
                Vendor
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-600" />
                In-House
              </span>
            </div>
          </CardHeader>

          <CardContent className="flex-1 flex flex-col justify-between pt-0">
            <div className="space-y-3">
              {componentRows.map((row) => {
                const vPct = Math.round((row.vendor / maxCompVal) * 100);
                const ihPct = Math.round((row.ih / maxCompVal) * 100);
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">{row.label}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {formatINR(row.vendor)} / {formatINR(row.ih)}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <div className="h-2 w-full rounded-sm bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-sm bg-primary transition-all duration-300"
                          style={{ width: `${Math.max(vPct, row.vendor > 0 ? 2 : 0)}%` }}
                        />
                      </div>
                      <div className="h-2 w-full rounded-sm bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-sm bg-emerald-600 transition-all duration-300"
                          style={{ width: `${Math.max(ihPct, row.ih > 0 ? 2 : 0)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 pt-3 border-t border-border">
              <div className="text-xs font-semibold text-foreground mb-2">
                Status Summary
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {STATUS_OPTIONS.map((st) => (
                  <div
                    key={st}
                    className="flex items-center justify-between rounded-md border border-border bg-muted/40 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-medium text-muted-foreground truncate">{st}</span>
                    <span className="font-semibold text-foreground tabular-nums">
                      {summary.statuses?.[st] ?? 0}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
