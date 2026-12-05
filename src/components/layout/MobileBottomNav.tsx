import React from 'react';
import { Activity, LayoutDashboard, Server, Settings, Smartphone } from 'lucide-react';
import type { PortalTab } from '../../types/portal';

interface MobileBottomNavProps {
  activeTab: PortalTab;
  onSelectTab: (tab: PortalTab) => void;
  connectedCount: number;
}

const ITEMS: { id: PortalTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'devices', label: 'Devices', icon: Smartphone },
  { id: 'settings', label: 'Wi-Fi', icon: Settings },
  { id: 'diagnostics', label: 'Speed', icon: Activity },
  { id: 'admin', label: 'Admin', icon: Server },
];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onSelectTab,
  connectedCount,
}) => {
  return (
    <nav
      aria-label="Mobile Navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md lg:hidden"
    >
      <div className="grid grid-cols-5 px-1.5 py-1.5">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={[
                'relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold transition-colors',
                isActive
                  ? 'text-orange-600 dark:text-orange-400'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200',
              ].join(' ')}
            >
              <div className="relative">
                <Icon className="h-4.5 w-4.5" />
                {item.id === 'devices' && (
                  <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-orange-600 px-1 text-[9px] font-bold text-white font-mono-num">
                    {connectedCount}
                  </span>
                )}
              </div>
              <span>{item.label}</span>
              {isActive && (
                <span className="absolute top-0 h-0.5 w-7 rounded-full bg-orange-600 dark:bg-orange-400" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
