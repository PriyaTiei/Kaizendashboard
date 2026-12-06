import React from 'react';
import {
  BarChart3,
  Calculator,
  FileText,
  PanelLeftClose,
  PanelLeftOpen,
  Table2,
  TrendingUp,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  {
    key: 'sheet',
    label: 'Monitoring Sheet',
    icon: Table2,
  },
  {
    key: 'request-sheet',
    label: 'Kaizen Request Sheet',
    icon: FileText,
  },
  {
    key: 'dashboard',
    label: 'Monitoring Dashboard',
    icon: BarChart3,
  },
  {
    key: 'work-details',
    label: 'Work Details',
    icon: Calculator,
    adminOnly: true,
  },
  {
    key: 'work-details-dashboard',
    label: 'Work Details Dashboard',
    icon: TrendingUp,
    adminOnly: true,
  },
];

export default function AppSidebar({
  activePage,
  isAdmin = false,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) {
  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  const renderNavContent = (isMobile = false) => (
    <div className="flex h-full flex-col justify-between p-2">
      <div className="space-y-1">
        {isMobile && (
          <div className="flex items-center justify-between px-2 py-1.5 mb-2 border-b border-border">
            <span className="text-xs font-semibold text-muted-foreground">
              Navigation
            </span>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close sidebar"
              className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.key;
          const showLabels = isMobile || !collapsed;

          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                onNavigate(item.key);
                if (isMobile) onCloseMobile();
              }}
              title={!showLabels ? item.label : undefined}
              className={cn(
                'group flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs transition-colors',
                active
                  ? 'bg-accent text-accent-foreground font-semibold'
                  : 'text-muted-foreground font-medium hover:bg-secondary hover:text-foreground',
                !showLabels && 'justify-center px-0'
              )}
            >
              <Icon
                className={cn(
                  'h-4 w-4 shrink-0',
                  active ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'
                )}
              />
              {showLabels && <span className="truncate leading-tight">{item.label}</span>}
            </button>
          );
        })}
      </div>

      {!isMobile && (
        <div className="pt-2 border-t border-border">
          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors',
              collapsed && 'justify-center px-0'
            )}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4 shrink-0" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4 shrink-0" />
                <span>Collapse</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside
        aria-label="Primary Sidebar"
        className={cn(
          'hidden lg:flex shrink-0 flex-col border-r border-border bg-card transition-[width] duration-200 print:hidden',
          collapsed ? 'w-14' : 'w-52'
        )}
      >
        {renderNavContent(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden print:hidden">
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-900/40"
          />
          <aside className="relative z-10 w-60 max-w-[80vw] bg-card shadow-lg border-r border-border">
            {renderNavContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
