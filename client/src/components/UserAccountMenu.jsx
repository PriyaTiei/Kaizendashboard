import React from 'react';
import { ChevronDown, KeyRound, LogOut, ShieldCheck, UserCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

function getInitials(name, username) {
  const clean = String(name || username || '?').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export default function UserAccountMenu({ user, onChangePassword, onLogout }) {
  if (!user) return null;
  const isAdmin = user?.role === 'admin';
  const initials = getInitials(user?.name, user?.username);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Account menu"
          title={`${user.name} (${isAdmin ? 'Admin' : 'GL'})`}
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-foreground shadow-sm hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span
            className={`flex h-6 w-6 items-center justify-center rounded text-[11px] font-semibold ${
              isAdmin
                ? 'bg-primary text-primary-foreground'
                : 'bg-slate-700 text-white'
            }`}
          >
            {initials}
          </span>
          <span className="hidden sm:inline max-w-[100px] truncate">{user.name}</span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-56">
        <div className="px-2.5 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-xs font-semibold text-foreground">
              {user.name}
            </span>
            <Badge
              variant={isAdmin ? 'default' : 'secondary'}
              className="gap-1 text-[10px]"
            >
              {isAdmin ? (
                <ShieldCheck className="h-3 w-3" />
              ) : (
                <UserCheck className="h-3 w-3" />
              )}
              {isAdmin ? 'Admin' : 'GL'}
            </Badge>
          </div>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            @{user.username} · {isAdmin ? 'TNGA Dept' : 'Requestor'}
          </p>
        </div>

        <DropdownMenuSeparator />

        <DropdownMenuItem onSelect={onChangePassword}>
          <KeyRound className="h-3.5 w-3.5 text-muted-foreground" />
          Change Password
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onSelect={onLogout}
          className="text-red-600 focus:bg-red-50 focus:text-red-700"
        >
          <LogOut className="h-3.5 w-3.5" />
          Logout
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
