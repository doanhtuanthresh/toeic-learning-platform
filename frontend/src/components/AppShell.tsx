import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  ClipboardCheck,
  AlertTriangle,
  Layers,
  History,
  Settings,
  LogOut,
  Menu,
  X,
  GraduationCap,
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/practice', label: 'Learn & Practice', icon: BookOpen },
  { to: '/mock-tests', label: 'Mock Tests', icon: ClipboardCheck },
  { to: '/mistakes', label: 'Mistake Analysis', icon: AlertTriangle },
  { to: '/vocabulary', label: 'Vocabulary Flashcards', icon: Layers },
  { to: '/history', label: 'Learning History', icon: History },
  { to: '/profile', label: 'Profile & Settings', icon: Settings },
];

export const AppShell: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-blue-600 focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 backdrop-blur-sm px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2.5 font-bold text-slate-900">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
          </div>
          <span translate="no" className="tracking-tight">TOEICMaster</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {mobileOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
        </button>
      </header>

      {/* Sidebar */}
      <aside
        className={`${
          mobileOpen ? 'fixed inset-0 z-40 flex overscroll-contain' : 'hidden'
        } lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white`}
      >
        {mobileOpen && (
          <div
            className="fixed inset-0 bg-slate-900/40 lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}
        <div className="relative z-50 flex h-full w-64 flex-col justify-between bg-white border-r border-slate-200 p-4">
          <div>
            <div className="hidden lg:flex items-center gap-3 px-2 py-2.5 mb-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
                <GraduationCap className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <span translate="no" className="block text-base font-bold text-slate-900 tracking-tight leading-tight">
                  TOEICMaster
                </span>
                <span className="block text-xs text-slate-500">
                  L&amp;R Learning Platform
                </span>
              </div>
            </div>

            <nav aria-label="Main navigation" className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        isActive
                          ? 'bg-blue-50 text-blue-700 font-semibold'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2.5">
              <p className="text-sm font-semibold text-slate-900 truncate">
                {user?.name || 'Learner'}
              </p>
              <p className="text-xs text-slate-500 tabular-nums">
                Target score: <span className="font-semibold text-blue-700">{user?.targetScore ?? 750}</span> pts
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main id="main-content" className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
        <Outlet />
      </main>
    </div>
  );
};
