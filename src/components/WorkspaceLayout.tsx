import React from 'react';
import {
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  UserCircle2,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AppRoute } from '../types';
import { Avatar } from './Avatar';
import { ThemeToggle } from './ThemeToggle';

interface WorkspaceLayoutProps {
  currentPage: 'dashboard' | 'create' | 'join' | 'profile';
  title: string;
  subtitle?: string;
  navigate: (route: AppRoute) => void;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: 'dashboard' | 'create' | 'join' | 'profile';
  label: string;
  route: AppRoute;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Overview', route: { page: 'dashboard' }, icon: LayoutDashboard },
  { id: 'create', label: 'New Meeting', route: { page: 'create' }, icon: Plus },
  { id: 'join', label: 'Join Room', route: { page: 'join' }, icon: Video },
  { id: 'profile', label: 'Profile', route: { page: 'profile' }, icon: UserCircle2 },
];

export function WorkspaceLayout({
  currentPage,
  title,
  subtitle,
  navigate,
  headerAction,
  children,
}: WorkspaceLayoutProps) {
  const { user, logout, updateProfile } = useAuth();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const handleLogout = async () => {
    await logout();
    navigate({ page: 'landing' });
  };

  const handleThemeChange = (next: 'light' | 'dark') => {
    if (user) {
      updateProfile({ themePreference: next }).catch(() => {});
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-[#0F1520] border-r border-slate-200 dark:border-slate-800">
      <div className="h-16 px-6 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
        <a
          href="/dashboard"
          onClick={(e) => {
            e.preventDefault();
            navigate({ page: 'dashboard' });
            setMobileOpen(false);
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          SYNCSPACE
        </a>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Workspace navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = currentPage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                navigate(item.route);
                setMobileOpen(false);
              }}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {user && (
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <button
            type="button"
            onClick={() => {
              navigate({ page: 'profile' });
              setMobileOpen(false);
            }}
            className="w-full flex items-center gap-3 text-left p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            <Avatar name={user.name} profileImage={user.profileImage} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                {user.name}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {user.email}
              </p>
            </div>
          </button>
          <div className="flex items-center justify-between gap-2 px-1">
            <ThemeToggle onChange={handleThemeChange} />
            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 inline-flex items-center justify-center gap-2 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100">
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-64 max-w-[82vw] h-full">
            {sidebarContent}
          </div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-4 sm:px-8 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520] flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="lg:hidden">
              <ThemeToggle onChange={handleThemeChange} />
            </div>
            {headerAction}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
