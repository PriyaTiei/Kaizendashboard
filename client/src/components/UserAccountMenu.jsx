import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, KeyRound, LogOut, ShieldCheck, UserCheck } from 'lucide-react';

function getInitials(name, username) {
  const clean = String(name || username || '?').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export default function UserAccountMenu({ user, onChangePassword, onLogout }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const isAdmin = user?.role === 'admin';
  const initials = getInitials(user?.name, user?.username);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (!user) return null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account menu"
        title={`${user.name} (${isAdmin ? 'Admin' : 'GL'})`}
        className={`inline-flex items-center gap-1 rounded-full p-0.5 pr-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0052cc]/40 ${
          open ? 'bg-slate-100' : 'hover:bg-slate-100/80'
        }`}
      >
        <span
          className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold tracking-tight shadow-sm ${
            isAdmin
              ? 'bg-gradient-to-b from-[#0057d9] to-[#0040a8] text-white ring-2 ring-blue-100'
              : 'bg-slate-800 text-white ring-2 ring-slate-200'
          }`}
        >
          {initials}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-slate-500 transition-transform duration-150 ${
            open ? 'rotate-180 text-slate-800' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-200/90 bg-white p-1.5 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.16)] z-50"
        >
          <div className="px-2.5 py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-semibold text-slate-900">
                {user.name}
              </span>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                  isAdmin
                    ? 'bg-blue-50 text-[#0052cc] ring-1 ring-inset ring-blue-200/80'
                    : 'bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200'
                }`}
              >
                {isAdmin ? (
                  <ShieldCheck className="h-3 w-3" />
                ) : (
                  <UserCheck className="h-3 w-3" />
                )}
                {isAdmin ? 'Admin' : 'GL'}
              </span>
            </div>
            <p className="mt-1 truncate text-[11px] text-slate-500">
              @{user.username} · {isAdmin ? 'Full access' : 'Edit access'}
            </p>
          </div>

          <div className="my-1 h-px bg-slate-100" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onChangePassword();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100/80 hover:text-slate-950 transition-colors"
          >
            <KeyRound className="h-3.5 w-3.5 text-slate-500" />
            Change Password
          </button>

          <div className="my-1 h-px bg-slate-100" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>
      )}
    </div>
  );
}
