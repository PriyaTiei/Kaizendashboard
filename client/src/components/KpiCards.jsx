import React from 'react';
import {
  ClipboardList,
  Clock,
  Wrench,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

export default function KpiCards({ stats, activeStatus, overdueOnly, onSelectFilter }) {
  const cards = [
    {
      id: 'all',
      label: 'Total Requests',
      value: stats?.total ?? 0,
      icon: ClipboardList,
      active: activeStatus === 'All' && !overdueOnly,
      accent: 'border-slate-200/90 bg-white hover:border-blue-300',
      activeClass: 'border-[#0066eb] ring-2 ring-[#0066eb]/15 bg-blue-50/20',
      iconColor: 'text-[#0057d9] bg-blue-50 ring-1 ring-inset ring-blue-100',
      onClick: () => onSelectFilter({ status: 'All', overdueOnly: false }),
    },
    {
      id: 'Pending',
      label: 'Pending',
      value: stats?.statuses?.Pending ?? 0,
      icon: Clock,
      active: activeStatus === 'Pending' && !overdueOnly,
      accent: 'border-slate-200/90 bg-white hover:border-amber-300',
      activeClass: 'border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/30',
      iconColor: 'text-amber-600 bg-amber-50 ring-1 ring-inset ring-amber-100',
      onClick: () => onSelectFilter({ status: 'Pending', overdueOnly: false }),
    },
    {
      id: 'In Progress',
      label: 'In Progress',
      value: stats?.statuses?.['In Progress'] ?? 0,
      icon: Wrench,
      active: activeStatus === 'In Progress' && !overdueOnly,
      accent: 'border-slate-200/90 bg-white hover:border-sky-300',
      activeClass: 'border-sky-500 ring-2 ring-sky-500/20 bg-sky-50/30',
      iconColor: 'text-sky-600 bg-sky-50 ring-1 ring-inset ring-sky-100',
      onClick: () => onSelectFilter({ status: 'In Progress', overdueOnly: false }),
    },
    {
      id: 'Completed',
      label: 'Completed',
      value: stats?.statuses?.Completed ?? 0,
      icon: CheckCircle2,
      active: activeStatus === 'Completed' && !overdueOnly,
      accent: 'border-slate-200/90 bg-white hover:border-emerald-300',
      activeClass: 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/30',
      iconColor: 'text-emerald-600 bg-emerald-50 ring-1 ring-inset ring-emerald-100',
      onClick: () => onSelectFilter({ status: 'Completed', overdueOnly: false }),
    },
    {
      id: 'overdue',
      label: 'Overdue Target',
      value: stats?.overdue ?? 0,
      icon: AlertTriangle,
      active: overdueOnly,
      accent: 'border-slate-200/90 bg-white hover:border-rose-300',
      activeClass: 'border-rose-500 ring-2 ring-rose-500/20 bg-rose-50/30',
      iconColor: 'text-rose-600 bg-rose-50 ring-1 ring-inset ring-rose-100',
      onClick: () => onSelectFilter({ status: 'All', overdueOnly: !overdueOnly }),
    },
  ];

  return (
    <div className="shrink-0 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <button
            key={card.id}
            type="button"
            onClick={card.onClick}
            className={`group flex items-center gap-3.5 text-left rounded-2xl border px-4 py-3 transition-all shadow-[0_1px_3px_rgba(15,23,42,0.04)] ${
              card.active ? card.activeClass : card.accent
            }`}
          >
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${card.iconColor}`}
            >
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-500 truncate">{card.label}</div>
              <div className="mt-0.5 text-2xl font-bold tracking-tight text-[#0a1628] tabular-nums leading-none">
                {card.value}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
