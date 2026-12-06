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
import WorkDetailsPage from './components/WorkDetailsPage';
import WorkDetailsDashboardPage from './components/WorkDetailsDashboardPage';
import { Button } from './components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './components/ui/dialog';
import { Select } from './components/ui/select';

function getPageFromPath() {
  const p = window.location.pathname.toLowerCase();
  if (p.startsWith('/dashboard')) return 'dashboard';
  if (p.startsWith('/request-sheet')) return 'request-sheet';
  if (p.startsWith('/work-details-dashboard')) return 'work-details-dashboard';
  if (p.startsWith('/work-details')) return 'work-details';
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
  const [isInlineEditing, setIsInlineEditing] = useState(false);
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
    const isAdminOnlyPage = target === 'work-details' || target === 'work-details-dashboard';
    const safeTarget = isAdminOnlyPage && !isAdmin ? 'sheet' : target;
    const targetPath =
      safeTarget === 'dashboard'
        ? '/dashboard'
        : safeTarget === 'request-sheet'
        ? '/request-sheet'
        : safeTarget === 'work-details-dashboard'
        ? '/work-details-dashboard'
        : safeTarget === 'work-details'
        ? '/work-details'
        : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    setIsInlineEditing(false);
    setActivePage(safeTarget);
  }, [isAdmin]);

  useEffect(() => {
    const isAdminOnlyActive =
      activePage === 'work-details' || activePage === 'work-details-dashboard';
    if (!authChecking && currentUser && !isAdmin && isAdminOnlyActive) {
      navigateTo('sheet');
    }
  }, [authChecking, currentUser, isAdmin, activePage, navigateTo]);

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

  const loadData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
    }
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
      if (!silent) {
        showToast('error', err.message || 'Failed to load data from server');
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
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

  // Keep GL and Admin views in sync automatically across tabs/workstations
  useEffect(() => {
    if (!currentUser || modalState.open || isInlineEditing) return undefined;

    const syncIfVisible = () => {
      if (document.visibilityState === 'visible') {
        loadData({ silent: true });
      }
    };

    const intervalId = setInterval(syncIfVisible, 15000);
    window.addEventListener('focus', syncIfVisible);
    document.addEventListener('visibilitychange', syncIfVisible);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', syncIfVisible);
      document.removeEventListener('visibilitychange', syncIfVisible);
    };
  }, [currentUser, modalState.open, isInlineEditing, loadData]);

  const handleLogout = async () => {
    await authApi.logout().catch(() => {});
    setCurrentUser(null);
    setRecords([]);
    setStats(null);
    setRequestSheetRecord(null);
    setPasswordModalOpen(false);
    setIsInlineEditing(false);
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
    const updated = await kaizenApi.patch(id, payload);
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
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col bg-background text-foreground print:h-auto print:overflow-visible print:bg-white">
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
      <header className="shrink-0 sticky top-0 z-40 border-b border-border bg-card print:hidden">
        <div className="w-full px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-3">
          {/* Sidebar Toggle + Brand */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setMobileSidebarOpen(true);
                } else {
                  toggleSidebarCollapse();
                }
              }}
              title="Toggle navigation sidebar"
              aria-label="Toggle navigation sidebar"
            >
              <PanelLeft className="h-4 w-4" />
            </Button>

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
              <span className="h-5 w-px bg-border hidden sm:inline-block" aria-hidden="true" />
              <span className="text-[15px] font-semibold tracking-tight text-foreground group-hover:text-primary transition-colors">
                TIEI Kaizen Monitoring
              </span>
            </button>
          </div>

          {/* Global Actions & Account Menu */}
          <div className="flex flex-wrap items-center gap-2">
            {activePage !== 'work-details' && activePage !== 'work-details-dashboard' && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleExport}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  Export .xlsx
                </Button>

                <Button
                  type="button"
                  onClick={() => setModalState({ open: true, mode: 'create', record: null })}
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Kaizen
                </Button>

                <div className="h-5 w-px bg-border hidden sm:block" aria-hidden="true" />
              </>
            )}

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
          isAdmin={isAdmin}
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
        ) : activePage === 'work-details' && isAdmin ? (
          <WorkDetailsPage showToast={showToast} />
        ) : activePage === 'work-details-dashboard' && isAdmin ? (
          <WorkDetailsDashboardPage
            onOpenWorkDetails={() => navigateTo('work-details')}
            showToast={showToast}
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
              onRequestDelete={(record) => setDeleteTarget(record)}
              onEditingChange={setIsInlineEditing}
            />

            {/* Pagination Bar */}
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-4 py-2 text-xs text-muted-foreground shadow-sm">
              <div>
                Showing <span className="font-semibold text-foreground tabular-nums">{records.length}</span> of{' '}
                <span className="font-semibold text-foreground tabular-nums">{pagination.total}</span>
              </div>

              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-1.5">
                  <span>Rows/page:</span>
                  <Select
                    value={limit}
                    onChange={(e) => {
                      setLimit(Number(e.target.value));
                      setPage(1);
                    }}
                    className="h-7 w-20"
                  >
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                    <option value={0}>All</option>
                  </Select>
                </label>

                <div className="inline-flex items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-7 w-7"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="px-2 font-medium text-foreground tabular-nums">
                    Page {pagination.page} / {pagination.totalPages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                    className="h-7 w-7"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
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
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
      >
        <DialogContent className="max-w-md p-0 overflow-hidden" hideClose>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600" />
              Delete Kaizen
            </DialogTitle>
            <DialogDescription>
              Delete <span className="font-semibold text-foreground">{deleteTarget?.controlNo}</span> ({deleteTarget?.kaizenName})? This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 px-4 py-3">
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={handleConfirmDelete}
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-md border px-4 py-2.5 text-xs font-medium shadow-md print:hidden ${
            toast.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
