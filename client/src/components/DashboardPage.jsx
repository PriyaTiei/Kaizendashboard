import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { STATUS_OPTIONS } from '@/constants/columns';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import KpiCards from './KpiCards';

const STATUS_CHART_COLORS = {
  Pending: { hex: '#d97706', dot: 'bg-amber-600' },
  'In Progress': { hex: '#0284c7', dot: 'bg-sky-600' },
  Completed: { hex: '#059669', dot: 'bg-emerald-600' },
  'On Hold': { hex: '#ea580c', dot: 'bg-orange-600' },
  Cancelled: { hex: '#64748b', dot: 'bg-slate-500' },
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

  const svgW = 680;
  const svgH = 330;
  const padL = 58;
  const padR = 16;
  const padT = 28;
  const padB = 52;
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

  const totalKaizens = stats?.total || 0;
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
    .filter((item) => item.count > 0 && totalKaizens > 0)
    .map((item) => {
      const fraction = item.count / totalKaizens;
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
    <main className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden flex flex-col max-w-[1680px] w-full mx-auto px-3 sm:px-5 pt-4 pb-3 gap-3 bg-background">
      {/* Top Bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5">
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

        <Button type="button" onClick={onOpenSheet}>
          <span>Open Sheet ({totalCount})</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Button>
      </div>

      {/* KPI Strip */}
      <KpiCards
        stats={stats}
        activeStatus={statusFilter}
        overdueOnly={overdueOnly}
        onSelectFilter={onSelectKpiAndOpen}
      />

      {/* Charts */}
      <div className="flex-1 min-h-[340px] grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <Card className="lg:col-span-7 flex flex-col min-h-[340px]">
          <CardHeader className="shrink-0 flex-row flex-wrap items-center justify-between space-y-0 gap-2 pb-2">
            <div className="flex items-center gap-2.5">
              <CardTitle>
                {chartTab === 'plant' ? 'Plant-wise Kaizens' : 'Month-wise Kaizens'}
              </CardTitle>
              {hoveredPlant && chartTab === 'plant' && (
                <span className="rounded bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground tabular-nums">
                  {hoveredPlant.plant}: {hoveredPlant.count}
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              {chartTab === 'month' && (
                <div className="hidden sm:flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-primary" />
                    Requested
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" />
                    Completed
                  </span>
                </div>
              )}
              <Tabs value={chartTab} onValueChange={setChartTab}>
                <TabsList>
                  <TabsTrigger value="plant">Plant-wise</TabsTrigger>
                  <TabsTrigger value="month">Month-wise</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </CardHeader>

          <CardContent className="flex-1 min-h-0 flex items-center justify-center pt-2">
            {activeItems.length === 0 ? (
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
                        x={padL - 10}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-500 text-[11px] font-medium tabular-nums"
                      >
                        {tick}
                      </text>
                    </g>
                  );
                })}

                <text
                  x={15}
                  y={padT + plotH / 2}
                  textAnchor="middle"
                  transform={`rotate(-90 15 ${padT + plotH / 2})`}
                  className="fill-slate-600 text-[11px] font-semibold"
                >
                  No. of Kaizens
                </text>
                <text
                  x={padL + plotW / 2}
                  y={svgH - 6}
                  textAnchor="middle"
                  className="fill-slate-600 text-[11px] font-semibold"
                >
                  {chartTab === 'plant' ? 'Plant' : 'Request Month'}
                </text>

                {chartTab === 'plant'
                  ? plants.map((item, idx) => {
                      const slotW = plotW / plants.length;
                      const barW = Math.min(50, Math.max(20, slotW * 0.6));
                      const x = padL + idx * slotW + (slotW - barW) / 2;
                      const barH = (item.count / yMax) * plotH;
                      const y = padT + plotH - barH;
                      const isHovered = hoveredPlant?.plant === item.plant;

                      return (
                        <g
                          key={item.plant}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredPlant(item)}
                          onMouseLeave={() => setHoveredPlant(null)}
                          onClick={() => onSelectPlantAndOpen(item.plant)}
                        >
                          <path
                            d={roundedTopBarPath(x, y, barW, barH, 4)}
                            fill={isHovered ? '#003d99' : '#004eb8'}
                          />
                          <text
                            x={x + barW / 2}
                            y={y - 7}
                            textAnchor="middle"
                            className="fill-slate-900 text-[11px] font-semibold tabular-nums"
                          >
                            {item.count}
                          </text>
                          <text
                            x={x + barW / 2}
                            y={padT + plotH + 19}
                            textAnchor="middle"
                            className="fill-slate-600 text-[11px]"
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
                            d={roundedTopBarPath(startX, totalY, barW, totalH, 3)}
                            fill="#004eb8"
                          />
                          <text
                            x={startX + barW / 2}
                            y={totalY - 6}
                            textAnchor="middle"
                            className="fill-slate-900 text-[10px] font-semibold tabular-nums"
                          >
                            {item.total}
                          </text>

                          <path
                            d={roundedTopBarPath(startX + barW + 4, compY, barW, compH, 3)}
                            fill="#059669"
                          />
                          <text
                            x={startX + barW + 4 + barW / 2}
                            y={compY - 6}
                            textAnchor="middle"
                            className="fill-emerald-700 text-[10px] font-semibold tabular-nums"
                          >
                            {item.completed}
                          </text>

                          <text
                            x={startX + groupW / 2}
                            y={padT + plotH + 19}
                            textAnchor="middle"
                            className="fill-slate-600 text-[11px]"
                          >
                            {formatMonthLabel(item.month)}
                          </text>
                        </g>
                      );
                    })}
              </svg>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 flex flex-col min-h-[340px]">
          <CardHeader className="shrink-0 pb-2">
            <CardTitle>Kaizen Status</CardTitle>
          </CardHeader>

          <CardContent className="flex-1 min-h-0 flex flex-col items-center justify-center gap-4 pt-2">
            <div className="relative w-52 h-52 sm:w-56 sm:h-56 shrink-0">
              <svg viewBox="0 0 220 220" className="w-full h-full -rotate-90">
                <circle
                  cx="110"
                  cy="110"
                  r={radius}
                  fill="none"
                  stroke="#f1f5f9"
                  strokeWidth="26"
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
                      strokeWidth={isActive ? 30 : 26}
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
                <span className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                  {activeHoverStatus ? activeHoverStatus.count : totalKaizens}
                </span>
                <span className="mt-0.5 text-xs font-medium text-muted-foreground">
                  {activeHoverStatus
                    ? `${activeHoverStatus.status} (${
                        totalKaizens > 0
                          ? Math.round((activeHoverStatus.count / totalKaizens) * 100)
                          : 0
                      }%)`
                    : 'Total Kaizens'}
                </span>
              </div>
            </div>

            <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2">
              {statusItems.map((item) => {
                const pct = totalKaizens > 0 ? Math.round((item.count / totalKaizens) * 100) : 0;
                return (
                  <button
                    key={item.status}
                    type="button"
                    onMouseEnter={() => setHoveredStatus(item.status)}
                    onMouseLeave={() => setHoveredStatus(null)}
                    onClick={() => onSelectStatusAndOpen(item.status)}
                    className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs transition-colors ${
                      hoveredStatus === item.status
                        ? 'border-primary/40 bg-accent/50'
                        : 'border-border bg-card hover:bg-secondary/50'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 text-foreground font-medium truncate">
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.dot}`} />
                      <span className="truncate">{item.status}</span>
                    </span>
                    <span className="font-semibold text-foreground tabular-nums shrink-0">
                      {item.count}{' '}
                      <span className="text-muted-foreground font-normal">({pct}%)</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
