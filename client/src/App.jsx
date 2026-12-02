import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  FileSpreadsheet,
  PanelLeft,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { authApi, kaizenApi } from './api/kaizenApi';
import KaizenTable from './components/KaizenTable';
import KaizenEntryModal from './components/KaizenEntryModal';
import DashboardPage from './components/DashboardPage';
import LoginPage from './components/LoginPage';
import ChangePasswordModal from './components/ChangePasswordModal';
import UserAccountMenu from './components/UserAccountMenu';
import RequestsFilterBar from './components/RequestsFilterBar';
import AppSidebar from './components/AppSidebar';
import KaizenRequestSheetPage from './components/KaizenRequestSheetPage';

function getPageFromPath() {
  const p = window.location.pathname.toLowerCase();
  if (p.startsWith('/dashboard')) return 'dashboard';
  if (p.startsWith('/request-sheet')) return 'request-sheet';
  return 'sheet';
}

export default function App() {
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 50, total: 0, totalPages: 1 });
  const [stats, setStats] = useState(null);
  const [options, setOptions] = useState({
    plants: [],
    depts: [],
    carryoutBy: [],
    priorityPurposes: [],
  });

  // Filters & view state
  const [shiftTab, setShiftTab] = useState('All'); // 'All' | 'Yellow' | 'White'
  const [statusFilter, setStatusFilter] = useState('All');
  const [plantFilter, setPlantFilter] = useState('All');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);

  // Auth & UI state
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [activePage, setActivePage] = useState(() => getPageFromPath());
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('kaizen_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [requestSheetRecord, setRequestSheetRecord] = useState(null);
  const [loading, setLoading] = useState(false);
  const [modalState, setModalState] = useState({ open: false, mode: 'create', record: null });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState(null);

  const isAdmin = currentUser?.role === 'admin';

  useEffect(() => {
    let mounted = true;
    authApi
      .me()
      .then((res) => {
        if (mounted) setCurrentUser(res.user || null);
      })
      .catch(() => {
        if (mounted) setCurrentUser(null);
      })
      .finally(() => {
        if (mounted) setAuthChecking(false);
      });

    const handleUnauthorized = () => {
      setCurrentUser(null);
      setPasswordModalOpen(false);
      setModalState({ open: false, mode: 'create', record: null });
      setDeleteTarget(null);
    };
    window.addEventListener('kaizen:unauthorized', handleUnauthorized);
    return () => {
      mounted = false;
      window.removeEventListener('kaizen:unauthorized', handleUnauthorized);
    };
  }, []);

  useEffect(() => {
    const onPopState = () => setActivePage(getPageFromPath());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = useCallback((target) => {
    const targetPath =
      target === 'dashboard'
        ? '/dashboard'
        : target === 'request-sheet'
        ? '/request-sheet'
        : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    setActivePage(target);
  }, []);

  const toggleSidebarCollapse = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('kaizen_sidebar_collapsed', String(next));
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  }, []);

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  }, []);

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadMetadata = useCallback(async () => {
    try {
      const optsRes = await kaizenApi.getOptions().catch(() => null);
      if (optsRes) {
        setOptions(optsRes);
      }
    } catch {
      // ignore metadata background errors
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        shift: shiftTab,
        status: statusFilter,
        plant: plantFilter,
        search: debouncedSearch,
        dateFrom,
        dateTo,
        overdueOnly: overdueOnly ? 'true' : '',
        sortBy: 'requestedDate',
        sortDir: 'desc',
        page,
        limit,
      };
      const [listRes, statsRes] = await Promise.all([
        kaizenApi.list(params),
        kaizenApi.getStats({ shift: shiftTab }),
      ]);
      setRecords(listRes.items || []);
      setPagination(listRes.pagination || { page: 1, limit: 50, total: 0, totalPages: 1 });
      setStats(statsRes);
    } catch (err) {
      showToast('error', err.message || 'Failed to load data from server');
    } finally {
      setLoading(false);
    }
  }, [
    shiftTab,
    statusFilter,
    plantFilter,
    debouncedSearch,
    dateFrom,
    dateTo,
    overdueOnly,
    page,
    limit,
    showToast,
  ]);

  useEffect(() => {
    if (!currentUser) return;
    loadMetadata();
  }, [currentUser, loadMetadata]);

  useEffect(() => {
    if (!currentUser) return;
    loadData();
  }, [currentUser, loadData]);

  const handleLogout = async () => {
    await authApi.logout().catch(() => {});
    setCurrentUser(null);
    setRecords([]);
    setStats(null);
    setRequestSheetRecord(null);
    setPasswordModalOpen(false);
  };

  const suggestControlNo = useCallback(async () => {
    const res = await kaizenApi.getNextControlNo();
    return res?.controlNo || '';
  }, []);

  const handleCreate = async (payload) => {
    const created = await kaizenApi.create(payload);
    showToast('success', `Added Kaizen entry ${created.controlNo}`);
    await Promise.all([loadData(), loadMetadata()]);
  };

  const handleUpdate = async (id, payload) => {
    const updated = await kaizenApi.update(id, payload);
    showToast('success', `Updated ${updated.controlNo}`);
    await Promise.all([loadData(), loadMetadata()]);
  };

  const handleQuickStatusChange = async (record, newStatus) => {
    const patchPayload = { kaizenStatus: newStatus };
    if (newStatus === 'Completed' && !record.completionDate) {
      patchPayload.completionDate = new Date().toISOString().slice(0, 10);
    }
    try {
      await kaizenApi.patch(record._id, patchPayload);
      showToast('success', `${record.controlNo} marked as ${newStatus}`);
      await loadData();
    } catch (err) {
      showToast('error', err.message || 'Failed to update status');
    }
  };

  useEffect(() => {
    if (!deleteTarget) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !deleting) {
        setDeleteTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteTarget, deleting]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await kaizenApi.remove(deleteTarget._id);
      if (requestSheetRecord?._id === deleteTarget._id) {
        setRequestSheetRecord(null);
      }
      showToast('success', `Deleted ${deleteTarget.controlNo}`);
      setDeleteTarget(null);
      await Promise.all([loadData(), loadMetadata()]);
    } catch (err) {
      showToast('error', err.message || 'Failed to delete entry');
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async () => {
    try {
      await kaizenApi.downloadExcel({
        shift: shiftTab,
        status: statusFilter,
        plant: plantFilter,
        search: debouncedSearch,
        dateFrom,
        dateTo,
        overdueOnly: overdueOnly ? 'true' : '',
      });
      showToast('success', 'Excel monitoring sheet downloaded');
    } catch (err) {
      showToast('error', err.message || 'Export failed');
    }
  };

  const clearFilters = () => {
    setShiftTab('All');
    setStatusFilter('All');
    setPlantFilter('All');
    setSearchInput('');
    setDebouncedSearch('');
    setDateFrom('');
    setDateTo('');
    setOverdueOnly(false);
    setPage(1);
  };

  const shiftTabs = [
    { key: 'All', label: 'All Shifts', dot: null, count: stats?.shifts?.All ?? 0 },
    { key: 'Yellow', label: 'Yellow', dot: 'bg-yellow-400 border-yellow-600/40', count: stats?.shifts?.Yellow ?? 0 },
    { key: 'White', label: 'White', dot: 'bg-white border-slate-400', count: stats?.shifts?.White ?? 0 },
  ];

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f9fc] text-xs font-medium text-slate-500">
        Checking session...
      </div>
    );
  }

  if (!currentUser) {
    return <LoginPage onLoginSuccess={(user) => setCurrentUser(user)} />;
  }

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col bg-[#f7f9fc] text-slate-950 print:h-auto print:overflow-visible print:bg-white">
      {/* Global HTML datalists for rapid shop-floor autocomplete */}
      <datalist id="list-plants">
        {(options.plants || []).map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
      <datalist id="list-depts">
        {(options.depts || []).map((d) => (
          <option key={d} value={d} />
        ))}
      </datalist>
      <datalist id="list-purposes">
        {(options.priorityPurposes || []).map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
      <datalist id="list-carryout">
        {(options.carryoutBy || []).map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      {/* Top Application Header */}
      <header className="shrink-0 sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur shadow-[0_1px_3px_rgba(15,23,42,0.04)] print:hidden">
        <div className="w-full px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Sidebar Toggle + Brand */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setMobileSidebarOpen(true);
                } else {
                  toggleSidebarCollapse();
                }
              }}
              title="Toggle navigation sidebar"
              aria-label="Toggle navigation sidebar"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            >
              <PanelLeft className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => navigateTo('sheet')}
              className="flex items-center gap-2.5 text-left group"
            >
              <img
                src="/tiei-logo.jpg"
                alt="TIEI India"
                className="h-7 w-auto object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <span className="h-5 w-px bg-slate-200 hidden sm:inline-block" aria-hidden="true" />
              <span className="text-[15px] sm:text-base font-bold tracking-tight text-[#0a1628] group-hover:text-[#0052cc] transition-colors">
                Kaizen Request Monitoring
              </span>
            </button>
          </div>

          {/* Global Actions & Account Menu */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-emerald-800 transition-colors shadow-sm"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              Export .xlsx
            </button>

            <button
              type="button"
              onClick={() => setModalState({ open: true, mode: 'create', record: null })}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0057d9] hover:bg-[#0047b8] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Entry
            </button>

            <div className="h-5 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />

            <UserAccountMenu
              user={currentUser}
              onChangePassword={() => setPasswordModalOpen(true)}
              onLogout={handleLogout}
            />
          </div>
        </div>
      </header>

      {/* Workspace Body: Collapsible Sidebar + Active Page */}
      <div className="flex-1 min-h-0 flex print:block">
        <AppSidebar
          activePage={activePage}
          onNavigate={(target) => {
            if (target === 'request-sheet') {
              setRequestSheetRecord(null);
            }
            navigateTo(target);
          }}
          collapsed={sidebarCollapsed}
          onToggleCollapse={toggleSidebarCollapse}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        {activePage === 'dashboard' ? (
          <DashboardPage
            stats={stats}
            totalCount={pagination.total}
            shiftTabs={shiftTabs}
            shiftTab={shiftTab}
            setShiftTab={(shift) => {
              setShiftTab(shift);
              setPage(1);
            }}
            statusFilter={statusFilter}
            overdueOnly={overdueOnly}
            onSelectKpiAndOpen={({ status, overdueOnly: nextOverdue }) => {
              setStatusFilter(status);
              setPlantFilter('All');
              setOverdueOnly(nextOverdue);
              setPage(1);
              navigateTo('sheet');
            }}
            onSelectPlantAndOpen={(plant) => {
              setPlantFilter(plant);
              setStatusFilter('All');
              setOverdueOnly(false);
              setPage(1);
              navigateTo('sheet');
            }}
            onSelectStatusAndOpen={(status) => {
              setStatusFilter(status);
              setPlantFilter('All');
              setOverdueOnly(false);
              setPage(1);
              navigateTo('sheet');
            }}
            onOpenSheet={() => navigateTo('sheet')}
          />
        ) : activePage === 'request-sheet' ? (
          <KaizenRequestSheetPage
            activeRecord={requestSheetRecord}
            options={options}
            isAdmin={isAdmin}
            onSuggestControlNo={suggestControlNo}
            onSavedRecord={(saved, isNew) => {
              setRequestSheetRecord(saved);
              loadData();
              loadMetadata();
              showToast(
                'success',
                isNew
                  ? `Created ${saved.controlNo} — write this Control No on paper or print A4 sheet`
                  : `Updated ${saved.controlNo} and synced to Monitoring Sheet`
              );
            }}
          />
        ) : (
          <main className="flex-1 min-w-0 min-h-0 flex flex-col w-full mx-auto px-3 sm:px-5 pt-4 pb-3 gap-2.5">
            {/* Search & Filters Bar */}
            <RequestsFilterBar
              searchInput={searchInput}
              setSearchInput={setSearchInput}
              shiftTabs={shiftTabs}
              shiftTab={shiftTab}
              setShiftTab={setShiftTab}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
              plantFilter={plantFilter}
              setPlantFilter={setPlantFilter}
              plants={options.plants || []}
              dateFrom={dateFrom}
              setDateFrom={setDateFrom}
              dateTo={dateTo}
              setDateTo={setDateTo}
              overdueOnly={overdueOnly}
              setOverdueOnly={setOverdueOnly}
              onClearAll={clearFilters}
              onResetPage={() => setPage(1)}
            />

            {/* 18-Column Monitoring Table */}
            <KaizenTable
              records={records}
              loading={loading}
              isAdmin={isAdmin}
              onInlineUpdate={handleUpdate}
              onQuickStatusChange={handleQuickStatusChange}
              onOpenEditModal={(record) =>
                setModalState({ open: true, mode: 'edit', record })
              }
              onOpenRequestSheet={(record) => {
                setRequestSheetRecord(record);
                navigateTo('request-sheet');
              }}
              onRequestDelete={(record) => setDeleteTarget(record)}
            />

            {/* Pagination Bar */}
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-white px-4 py-2 text-xs text-slate-500 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
              <div>
                Showing <span className="font-semibold text-[#0a1628] tabular-nums">{records.length}</span> of{' '}
                <span className="font-semibold text-[#0a1628] tabular-nums">{pagination.total}</span> record(s)
              </div>

              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-1.5">
                  <span>Rows/page:</span>
                  <select
                    value={limit}
                    onChange={(e) => {
                      setLimit(Number(e.target.value));
                      setPage(1);
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-[#0052cc] focus:outline-none"
                  >
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                    <option value={0}>All</option>
                  </select>
                </label>

                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-slate-200/90 p-1 text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-2 font-semibold text-slate-700 tabular-nums">
                    Page {pagination.page} / {pagination.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                    className="rounded-lg border border-slate-200/90 p-1 text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </main>
        )}
      </div>

      {/* Create / Edit Full Modal */}
      <KaizenEntryModal
        isOpen={modalState.open}
        mode={modalState.mode}
        initialRecord={modalState.record}
        defaultShift={shiftTab === 'White' ? 'White' : 'Yellow'}
        options={options}
        isAdmin={isAdmin}
        onSuggestControlNo={suggestControlNo}
        onClose={() => setModalState({ open: false, mode: 'create', record: null })}
        onSubmit={async (payload) => {
          if (modalState.mode === 'edit' && modalState.record) {
            await handleUpdate(modalState.record._id, payload);
          } else {
            await handleCreate(payload);
          }
        }}
      />

      {/* Change Own Password Modal */}
      <ChangePasswordModal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        onSuccess={() => showToast('success', 'Password updated successfully')}
      />

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !deleting) setDeleteTarget(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-3"
        >
          <div className="w-full max-w-md rounded-xl bg-white p-4 shadow-2xl border border-slate-200 space-y-3">
            <div className="flex items-start gap-3">
              <div className="rounded-full bg-rose-100 p-2 text-rose-600 shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Delete Kaizen Entry?</h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Are you sure you want to delete{' '}
                  <span className="font-semibold text-slate-900">{deleteTarget.controlNo}</span> (
                  {deleteTarget.kaizenName})? This action cannot be undone.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 hover:border-red-300 transition-colors disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg print:hidden ${
            toast.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
