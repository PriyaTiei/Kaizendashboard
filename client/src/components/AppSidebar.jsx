import React from 'react';
import {
  BarChart3,
  FileText,
  PanelLeftClose,
  PanelLeftOpen,
  Table2,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  {
    key: 'sheet',
    label: 'Monitoring Sheet',
    description: '18-column live log',
    icon: Table2,
  },
  {
    key: 'request-sheet',
    label: 'Kaizen Request Sheet',
    description: 'Intake & drawing print',
    icon: FileText,
  },
  {
    key: 'dashboard',
    label: 'Dashboard',
    description: 'Plant & status analytics',
    icon: BarChart3,
  },
];

export default function AppSidebar({
  activePage,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) {
  const renderNavContent = (isMobile = false) => (
    <div className="flex h-full flex-col justify-between p-2">
      <div className="space-y-1">
        {isMobile && (
          <div className="flex items-center justify-between px-2 py-1.5 mb-2 border-b border-slate-100">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Navigation
            </span>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close sidebar"
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {NAV_ITEMS.map((item) => {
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
              className={`group flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-all ${
                active
                  ? 'bg-blue-50 text-[#0052cc] font-semibold ring-1 ring-inset ring-blue-100 shadow-[0_1px_2px_rgba(0,82,204,0.06)]'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-950'
              } ${!showLabels ? 'justify-center px-0' : ''}`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? 'text-[#0052cc]' : 'text-slate-500 group-hover:text-slate-800'
                }`}
              />
              {showLabels && (
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs leading-tight">{item.label}</div>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {!isMobile && (
        <div className="pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors ${
              collapsed ? 'justify-center px-0' : ''
            }`}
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
      {/* Desktop Collapsible Sidebar */}
      <aside
        aria-label="Primary Sidebar"
        className={`hidden lg:flex shrink-0 flex-col border-r border-slate-200/80 bg-white/95 transition-[width] duration-200 print:hidden ${
          collapsed ? 'w-14' : 'w-52'
        }`}
      >
        {renderNavContent(false)}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden print:hidden">
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
          />
          <aside className="relative z-10 w-60 max-w-[80vw] bg-white shadow-2xl border-r border-slate-200">
            {renderNavContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
