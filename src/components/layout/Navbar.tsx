import React from 'react';
import {
  Activity,
  LayoutDashboard,
  LogOut,
  MapPin,
  Moon,
  Server,
  Settings,
  Smartphone,
  Sun,
} from 'lucide-react';
import type { PortalTab, SubscriberProfile } from '../../types/portal';
import type { ThemeMode } from '../../hooks/useTheme';
import { BrandLogoPlaceholder } from '../common/BrandLogoPlaceholder';

interface NavbarProps {
  activeTab: PortalTab;
  onSelectTab: (tab: PortalTab) => void;
  subscriber: SubscriberProfile;
  connectedCount: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onLogout: () => void;
  onNotify: (type: 'success' | 'error', title: string, description?: string) => void;
}

const NAV_ITEMS: { id: PortalTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Wi-Fi Hub', icon: LayoutDashboard },
  { id: 'devices', label: 'Devices', icon: Smartphone },
  { id: 'settings', label: 'Wi-Fi Settings', icon: Settings },
  { id: 'diagnostics', label: 'Speed Test', icon: Activity },
  { id: 'admin', label: 'ISP Admin', icon: Server },
];

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onSelectTab,
  subscriber,
  connectedCount,
  theme,
  onToggleTheme,
  onLogout,
  onNotify,
}) => {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-gradient-to-r from-[#081020] via-[#0e1a33] to-[#19121a] text-white shadow-lg">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
        {/* Left: Prominent Speedmaxx Logo Placeholder + Shirdi Badge */}
        <div className="flex items-center gap-2.5 shrink-0">
          <BrandLogoPlaceholder variant="navbar" onNotify={onNotify} />
          <div className="hidden 2xl:flex flex-col border-l border-white/15 pl-2.5 whitespace-nowrap">
            <span className="flex items-center gap-1 text-xs font-semibold text-orange-300">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              Kankuri Road, Shirdi
            </span>
            <span className="text-[11px] text-slate-300/80">www.speedmaxx.shirdi.com</span>
          </div>
        </div>

        {/* Center: Desktop Navigation Tabs */}
        <nav
          aria-label="Primary Navigation"
          className="hidden lg:flex items-center gap-1 rounded-xl bg-white/5 p-1 border border-white/10 shrink-0"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={[
                  'relative flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 xl:px-3 py-1.5 text-xs xl:text-[13px] font-semibold transition-all',
                  isActive
                    ? 'bg-gradient-to-r from-[#ff5500] to-[#ff7b00] text-white shadow-md shadow-orange-600/30'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white',
                ].join(' ')}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
                {item.id === 'devices' && (
                  <span
                    className={[
                      'ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold font-mono-num',
                      isActive ? 'bg-white text-orange-700' : 'bg-white/15 text-orange-200',
                    ].join(' ')}
                  >
                    {connectedCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Theme Switcher + Subscriber Pill + Logout */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-slate-200 transition-colors hover:bg-white/20 hover:text-white"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4 text-orange-300" />}
          </button>

          <div className="hidden sm:flex items-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#ff5500] to-amber-400 text-xs font-bold text-white">
              {subscriber.fullName
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')}
            </div>
            <div className="leading-tight">
              <div className="text-xs font-semibold text-white">{subscriber.fullName}</div>
              <div className="text-[10px] font-mono-num text-orange-200">{subscriber.subscriberId}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-white/10 px-2.5 py-2 text-xs font-semibold text-slate-100 transition-colors hover:bg-rose-500/25 hover:border-rose-400/50"
            title="Sign out"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  );
};
