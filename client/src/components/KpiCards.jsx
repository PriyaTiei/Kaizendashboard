import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Wrench,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export default function KpiCards({ stats, activeStatus, overdueOnly, onSelectFilter }) {
  const cards = [
    {
      id: 'all',
      label: 'Total Kaizens',
      value: stats?.total ?? 0,
      icon: ClipboardList,
      active: activeStatus === 'All' && !overdueOnly,
      activeClass: 'border-primary ring-1 ring-primary bg-accent/60',
      iconColor: 'text-primary',
      onClick: () => onSelectFilter({ status: 'All', overdueOnly: false }),
    },
    {
      id: 'Pending',
      label: 'Pending',
      value: stats?.statuses?.Pending ?? 0,
      icon: Clock,
      active: activeStatus === 'Pending' && !overdueOnly,
      activeClass: 'border-amber-500 ring-1 ring-amber-500 bg-amber-50/60',
      iconColor: 'text-amber-600',
      onClick: () => onSelectFilter({ status: 'Pending', overdueOnly: false }),
    },
    {
      id: 'In Progress',
      label: 'In Progress',
      value: stats?.statuses?.['In Progress'] ?? 0,
      icon: Wrench,
      active: activeStatus === 'In Progress' && !overdueOnly,
      activeClass: 'border-sky-600 ring-1 ring-sky-600 bg-sky-50/60',
      iconColor: 'text-sky-600',
      onClick: () => onSelectFilter({ status: 'In Progress', overdueOnly: false }),
    },
    {
      id: 'Completed',
      label: 'Completed',
      value: stats?.statuses?.Completed ?? 0,
      icon: CheckCircle2,
      active: activeStatus === 'Completed' && !overdueOnly,
      activeClass: 'border-emerald-600 ring-1 ring-emerald-600 bg-emerald-50/60',
      iconColor: 'text-emerald-600',
      onClick: () => onSelectFilter({ status: 'Completed', overdueOnly: false }),
    },
    {
      id: 'overdue',
      label: 'Overdue Target',
      value: stats?.overdue ?? 0,
      icon: AlertTriangle,
      active: overdueOnly,
      activeClass: 'border-red-600 ring-1 ring-red-600 bg-red-50/60',
      iconColor: 'text-red-600',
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
            className={cn(
              'flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 text-left shadow-sm transition-colors hover:bg-secondary/40',
              card.active && card.activeClass
            )}
          >
            <div className="min-w-0">
              <div className="text-xs font-medium text-muted-foreground truncate">
                {card.label}
              </div>
              <div className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums leading-none">
                {card.value}
              </div>
            </div>
            <Icon className={cn('h-5 w-5 shrink-0', card.iconColor)} />
          </button>
        );
      })}
    </div>
  );
}
