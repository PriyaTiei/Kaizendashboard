import React, { useState } from 'react';
import { ArrowRight, BarChart3, PieChart } from 'lucide-react';
import { STATUS_OPTIONS } from '../constants/columns';
import KpiCards from './KpiCards';

const STATUS_CHART_COLORS = {
  Pending: { hex: '#f59e0b', dot: 'bg-amber-500' },
  'In Progress': { hex: '#0ea5e9', dot: 'bg-sky-500' },
  Completed: { hex: '#10b981', dot: 'bg-emerald-500' },
  'On Hold': { hex: '#f97316', dot: 'bg-orange-500' },
  Cancelled: { hex: '#94a3b8', dot: 'bg-slate-400' },
};

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatMonthLabel(ym) {
  if (!ym || !ym.includes('-')) return ym || '';
  const [y, m] = ym.split('-');
  const idx = Number(m) - 1;
  return `${MONTH_NAMES[idx] || m} ${y.slice(2)}`;
}

function getNiceTicks(maxVal) {
  if (maxVal <= 4) return [0, 1, 2, 3, 4];
  const step = Math.ceil(maxVal / 4);
  return [0, step, step * 2, step * 3, step * 4];
}

function roundedTopBarPath(x, y, w, h, r = 6) {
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

export default function DashboardPage({
  stats,
  totalCount,
  shiftTabs,
  shiftTab,
  setShiftTab,
  statusFilter,
  overdueOnly,
  onSelectKpiAndOpen,
  onSelectPlantAndOpen,
  onSelectStatusAndOpen,
  onOpenSheet,
}) {
  const [chartTab, setChartTab] = useState('plant'); // 'plant' | 'month'
  const [hoveredPlant, setHoveredPlant] = useState(null);
  const [hoveredStatus, setHoveredStatus] = useState(null);

  const plants = stats?.byPlant || [];
  const months = stats?.byMonth || [];

  // Bar chart coordinate space
  const svgW = 680;
  const svgH = 320;
  const padL = 40;
  const padR = 16;
  const padT = 28;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const activeItems = chartTab === 'plant' ? plants : months;
  const maxPlantCount = Math.max(...plants.map((p) => p.count), 0);
  const rawMax =
    chartTab === 'plant'
      ? Math.max(maxPlantCount, 1)
      : Math.max(...months.map((m) => m.total), 1);
  const ticks = getNiceTicks(rawMax);
  const yMax = ticks[ticks.length - 1] || 4;

  // Donut geometry
  const totalRequests = stats?.total || 0;
  const statusItems = STATUS_OPTIONS.map((status) => ({
    status,
    count: stats?.statuses?.[status] ?? 0,
    color: STATUS_CHART_COLORS[status]?.hex || '#64748b',
    dot: STATUS_CHART_COLORS[status]?.dot || 'bg-slate-400',
  }));

  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  let cumulativeFraction = 0;
  const donutSegments = statusItems
    .filter((item) => item.count > 0 && totalRequests > 0)
    .map((item) => {
      const fraction = item.count / totalRequests;
      const dashLength = fraction * circumference;
      const dashOffset = -cumulativeFraction * circumference;
      cumulativeFraction += fraction;
      return {
        ...item,
        pct: Math.round(fraction * 100),
        dashArray: `${dashLength} ${circumference - dashLength}`,
        dashOffset,
      };
    });

  const activeHoverStatus = hoveredStatus
    ? statusItems.find((s) => s.status === hoveredStatus)
    : null;

  return (
    <main className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden flex flex-col max-w-[1680px] w-full mx-auto px-3 sm:px-5 pt-4 pb-3 gap-3 bg-[#f7f9fc]">
      {/* Top Bar: Shift Switcher + View in Monitoring Sheet */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex items-center rounded-xl border border-slate-200/90 bg-white p-1 shadow-sm">
          {shiftTabs.map((tab) => {
            const active = shiftTab === tab.key;
            const tabColor =
              tab.key === 'Yellow' && active
                ? 'bg-amber-50 text-amber-950 border-amber-200 shadow-sm'
                : tab.key === 'White' && active
                ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                : active
                ? 'bg-blue-50 text-[#0052cc] border-blue-100 shadow-sm'
                : 'text-slate-600 hover:text-slate-950 border-transparent';

            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setShiftTab(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold border transition-all ${tabColor}`}
              >
                {tab.dot && (
                  <span className={`w-2 h-2 rounded-full border shrink-0 ${tab.dot}`} />
                )}
                <span>{tab.label}</span>
                <span
                  className={`text-[11px] font-bold tabular-nums ${
                    active
                      ? tab.key === 'White'
                        ? 'text-slate-300'
                        : tab.key === 'All'
                        ? 'text-[#0052cc]/80'
                        : 'text-amber-700'
                      : 'text-slate-400'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenSheet}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0a2540] hover:bg-[#113559] px-4 py-2 text-xs font-semibold text-white transition-colors shadow-sm"
        >
          <span>View {totalCount} in Monitoring Sheet</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* KPI Summary Strip */}
      <KpiCards
        stats={stats}
        activeStatus={statusFilter}
        overdueOnly={overdueOnly}
        onSelectFilter={onSelectKpiAndOpen}
      />

      {/* Large Visual Graphs Area */}
      <div className="flex-1 min-h-[340px] grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        {/* Left Graph: Kaizen Requests by Plant / Month */}
        <section className="lg:col-span-7 flex flex-col min-h-[340px] rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)]">
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-[#0052cc]">
                <BarChart3 className="w-4 h-4" />
              </span>
              <h2 className="text-sm font-bold tracking-tight text-[#0a1628]">
                {chartTab === 'plant' ? 'Kaizen Requests by Plant' : 'Monthly Kaizen Trend'}
              </h2>
              {hoveredPlant && chartTab === 'plant' && (
                <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#0052cc]">
                  {hoveredPlant.plant}: {hoveredPlant.count} request(s)
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              {chartTab === 'month' && (
                <div className="hidden sm:flex items-center gap-3 text-[11px] text-slate-600 font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#0066eb]" />
                    Requested
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                    Completed
                  </span>
                </div>
              )}
              <div className="inline-flex rounded-xl border border-slate-200/90 bg-slate-50 p-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setChartTab('plant')}
                  className={`rounded-lg px-3 py-1 transition-colors ${
                    chartTab === 'plant'
                      ? 'bg-blue-50 text-[#0052cc] font-semibold shadow-sm ring-1 ring-inset ring-blue-100'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  By Plant
                </button>
                <button
                  type="button"
                  onClick={() => setChartTab('month')}
                  className={`rounded-lg px-3 py-1 transition-colors ${
                    chartTab === 'month'
                      ? 'bg-blue-50 text-[#0052cc] font-semibold shadow-sm ring-1 ring-inset ring-blue-100'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  By Month
                </button>
              </div>
            </div>
          </div>

          <div className="flex-1 min-h-0 flex items-center justify-center">
            {activeItems.length === 0 ? (
              <div className="text-xs text-slate-400">No data available for graph.</div>
            ) : (
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-full max-h-[430px]"
                preserveAspectRatio="xMidYMid meet"
              >
                {/* Y-axis horizontal grid lines */}
                {ticks.map((tick) => {
                  const y = padT + plotH - (tick / yMax) * plotH;
                  return (
                    <g key={tick}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={svgW - padR}
                        y2={y}
                        stroke={tick === 0 ? '#cbd5e1' : '#e2e8f0'}
                        strokeDasharray={tick === 0 ? undefined : '4 4'}
                        strokeWidth={1}
                      />
                      <text
                        x={padL - 10}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-400 text-[11px] font-medium"
                      >
                        {tick}
                      </text>
                    </g>
                  );
                })}

                {/* Bars */}
                {chartTab === 'plant'
                  ? plants.map((item, idx) => {
                      const slotW = plotW / plants.length;
                      const barW = Math.min(52, Math.max(20, slotW * 0.62));
                      const x = padL + idx * slotW + (slotW - barW) / 2;
                      const barH = (item.count / yMax) * plotH;
                      const y = padT + plotH - barH;
                      const isHovered = hoveredPlant?.plant === item.plant;
                      const isLeader = item.count > 0 && item.count === maxPlantCount;
                      const fillColor = isHovered
                        ? isLeader
                          ? '#0052cc'
                          : '#0a3a70'
                        : isLeader
                        ? '#0066eb'
                        : '#0e4d92';

                      return (
                        <g
                          key={item.plant}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredPlant(item)}
                          onMouseLeave={() => setHoveredPlant(null)}
                          onClick={() => onSelectPlantAndOpen(item.plant)}
                        >
                          <path
                            d={roundedTopBarPath(x, y, barW, barH, 6)}
                            fill={fillColor}
                            className="transition-colors duration-150"
                          />
                          <text
                            x={x + barW / 2}
                            y={y - 7}
                            textAnchor="middle"
                            className="fill-[#0a1628] text-[12px] font-bold tabular-nums"
                          >
                            {item.count}
                          </text>
                          <text
                            x={x + barW / 2}
                            y={padT + plotH + 20}
                            textAnchor="middle"
                            className="fill-slate-600 text-[11px] font-medium"
                          >
                            {item.plant.length > 10 ? `${item.plant.slice(0, 9)}…` : item.plant}
                          </text>
                        </g>
                      );
                    })
                  : months.map((item, idx) => {
                      const slotW = plotW / months.length;
                      const groupW = Math.min(54, Math.max(22, slotW * 0.64));
                      const barW = (groupW - 4) / 2;
                      const startX = padL + idx * slotW + (slotW - groupW) / 2;

                      const totalH = (item.total / yMax) * plotH;
                      const compH = (item.completed / yMax) * plotH;
                      const totalY = padT + plotH - totalH;
                      const compY = padT + plotH - compH;

                      return (
                        <g key={item.month}>
                          <path
                            d={roundedTopBarPath(startX, totalY, barW, totalH, 4)}
                            fill="#0066eb"
                          />
                          <text
                            x={startX + barW / 2}
                            y={totalY - 6}
                            textAnchor="middle"
                            className="fill-[#0a1628] text-[10px] font-bold tabular-nums"
                          >
                            {item.total}
                          </text>

                          <path
                            d={roundedTopBarPath(startX + barW + 4, compY, barW, compH, 4)}
                            fill="#10b981"
                          />
                          <text
                            x={startX + barW + 4 + barW / 2}
                            y={compY - 6}
                            textAnchor="middle"
                            className="fill-emerald-700 text-[10px] font-bold tabular-nums"
                          >
                            {item.completed}
                          </text>

                          <text
                            x={startX + groupW / 2}
                            y={padT + plotH + 20}
                            textAnchor="middle"
                            className="fill-slate-600 text-[11px] font-medium"
                          >
                            {formatMonthLabel(item.month)}
                          </text>
                        </g>
                      );
                    })}
              </svg>
            )}
          </div>
        </section>

        {/* Right Graph: Status Distribution Donut Chart */}
        <section className="lg:col-span-5 flex flex-col min-h-[340px] rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)]">
          <div className="shrink-0 flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-[#0052cc]">
                <PieChart className="w-4 h-4" />
              </span>
              <h2 className="text-sm font-bold tracking-tight text-[#0a1628]">
                Status Distribution
              </h2>
            </div>
            <span className="text-[11px] text-slate-400">Click any status to view rows</span>
          </div>

          <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-4">
            <div className="relative w-52 h-52 sm:w-56 sm:h-56 shrink-0">
              <svg viewBox="0 0 220 220" className="w-full h-full -rotate-90">
                <circle
                  cx="110"
                  cy="110"
                  r={radius}
                  fill="none"
                  stroke="#f1f5f9"
                  strokeWidth="28"
                />
                {donutSegments.map((seg) => {
                  const isActive = hoveredStatus === seg.status;
                  return (
                    <circle
                      key={seg.status}
                      cx="110"
                      cy="110"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={isActive ? 32 : 28}
                      strokeDasharray={seg.dashArray}
                      strokeDashoffset={seg.dashOffset}
                      className="cursor-pointer transition-all duration-150"
                      onMouseEnter={() => setHoveredStatus(seg.status)}
                      onMouseLeave={() => setHoveredStatus(null)}
                      onClick={() => onSelectStatusAndOpen(seg.status)}
                    />
                  );
                })}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                <span className="text-4xl font-bold tracking-tight text-[#0a1628] tabular-nums">
                  {activeHoverStatus ? activeHoverStatus.count : totalRequests}
                </span>
                <span className="mt-0.5 text-xs font-medium text-slate-500">
                  {activeHoverStatus
                    ? `${activeHoverStatus.status} (${
                        totalRequests > 0
                          ? Math.round((activeHoverStatus.count / totalRequests) * 100)
                          : 0
                      }%)`
                    : 'Total Requests'}
                </span>
              </div>
            </div>

            {/* Clean 2-Column Legend Grid */}
            <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2">
              {statusItems.map((item) => {
                const pct = totalRequests > 0 ? Math.round((item.count / totalRequests) * 100) : 0;
                return (
                  <button
                    key={item.status}
                    type="button"
                    onMouseEnter={() => setHoveredStatus(item.status)}
                    onMouseLeave={() => setHoveredStatus(null)}
                    onClick={() => onSelectStatusAndOpen(item.status)}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition-colors ${
                      hoveredStatus === item.status
                        ? 'border-blue-200 bg-blue-50/40'
                        : 'border-slate-200/80 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 text-slate-700 font-medium truncate">
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.dot}`} />
                      <span className="truncate">{item.status}</span>
                    </span>
                    <span className="font-bold text-[#0a1628] tabular-nums shrink-0">
                      {item.count}{' '}
                      <span className="text-slate-400 font-normal">({pct}%)</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
