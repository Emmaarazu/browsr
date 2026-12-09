import React from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { LayoutGrid, MessageSquare, Layers, Settings, User as UserIcon } from 'lucide-react';
import { BrowsrMark } from './BrowsrMark';
import { useAuth } from '../context/AuthContext';

const PRIMARY_NAV = [
  { to: '/tabs', label: 'Tabs', icon: LayoutGrid },
  { to: '/chat', label: 'Chat', icon: MessageSquare },
  { to: '/jobs', label: 'Jobs', icon: Layers },
] as const;

function getPageTitle(pathname: string): string {
  if (pathname.startsWith('/chat')) return 'Chat';
  if (pathname.startsWith('/jobs')) return 'Jobs';
  if (pathname.startsWith('/settings')) return 'Settings';
  if (pathname.startsWith('/auth')) return 'Account';
  return 'Tabs';
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  const pageTitle = getPageTitle(location.pathname);
  const isSettingsActive = location.pathname.startsWith('/settings');

  const userInitial = user?.email ? user.email.charAt(0).toUpperCase() : null;

  return (
    <div className="min-h-dvh bg-[#090A0D] text-[#F4F4F5] flex flex-col md:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:w-60 md:shrink-0 md:flex-col border-r border-white/[0.08] bg-[#0D0F14]">
        <div className="h-14 px-5 flex items-center border-b border-white/[0.08]">
          <Link
            to="/tabs"
            className="flex items-center gap-2.5 text-[#F4F4F5] font-semibold tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md"
          >
            <BrowsrMark className="w-6 h-6 text-[#F4F4F5]" />
            <span className="text-base">Browsr</span>
          </Link>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 p-3 space-y-1">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    isActive
                      ? 'bg-[#181C24] text-[#F4F4F5] border border-white/[0.08]'
                      : 'text-[#9CA3AF] hover:text-[#F4F4F5] hover:bg-white/[0.04] border border-transparent'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`w-[18px] h-[18px] shrink-0 ${
                        isActive ? 'text-blue-400' : 'text-[#9CA3AF]'
                      }`}
                    />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/[0.08]">
          <Link
            to={user ? '/settings' : '/auth'}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-white/[0.04] transition-colors min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <div className="w-8 h-8 rounded-full bg-[#181C24] border border-white/[0.1] flex items-center justify-center text-xs font-semibold text-[#F4F4F5] shrink-0">
              {userInitial ?? <UserIcon className="w-4 h-4 text-[#9CA3AF]" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-[#F4F4F5] truncate">
                {user ? user.email : 'Sign in'}
              </p>
              <p className="text-[11px] text-[#9CA3AF] truncate">
                {user ? 'Signed in' : 'Supabase account'}
              </p>
            </div>
          </Link>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Bar (Mobile & Desktop) */}
        <header className="sticky top-0 z-30 h-[52px] md:h-14 bg-[#090A0D]/90 backdrop-blur-md border-b border-white/[0.08] px-4 md:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              to="/tabs"
              className="flex md:hidden items-center gap-2 text-[#F4F4F5] font-semibold tracking-tight whitespace-nowrap shrink-0"
            >
              <BrowsrMark className="w-5 h-5 text-[#F4F4F5]" />
              <span className="text-[15px]">Browsr</span>
            </Link>
            <h1 className="hidden md:block text-sm font-semibold text-[#F4F4F5] tracking-wide truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              to={user ? '/settings' : '/auth'}
              aria-label={user ? 'Account profile' : 'Sign in'}
              className="min-h-[44px] min-w-[44px] px-2.5 flex items-center justify-center gap-2 rounded-lg text-xs font-medium text-[#9CA3AF] hover:text-[#F4F4F5] hover:bg-white/[0.05] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {userInitial ? (
                <span className="w-6 h-6 rounded-full bg-[#181C24] border border-white/[0.12] flex items-center justify-center text-[11px] font-semibold text-[#F4F4F5]">
                  {userInitial}
                </span>
              ) : (
                <>
                  <UserIcon className="w-4 h-4" />
                  <span className="hidden sm:inline">Sign in</span>
                </>
              )}
            </Link>

            <Link
              to="/settings"
              aria-label="Settings"
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                isSettingsActive
                  ? 'bg-[#181C24] text-blue-400 border border-white/[0.08]'
                  : 'text-[#9CA3AF] hover:text-[#F4F4F5] hover:bg-white/[0.05]'
              }`}
            >
              <Settings className="w-[18px] h-[18px]" />
            </Link>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 pb-[76px] md:pb-8">{children}</main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (3 Primary Destinations Only) */}
      <nav
        aria-label="Mobile primary navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0D0F14]/95 backdrop-blur-md border-t border-white/[0.08] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-3 h-[60px]">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${
                    isActive ? 'text-blue-400' : 'text-[#9CA3AF] hover:text-[#F4F4F5]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className="w-5 h-5" strokeWidth={isActive ? 2.2 : 1.75} />
                    <span className="text-[11px] font-medium tracking-tight leading-none">
                      {item.label}
                    </span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
