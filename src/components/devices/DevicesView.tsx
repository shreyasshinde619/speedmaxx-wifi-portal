import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Ban,
  Check,
  Clock,
  Cpu,
  Info,
  Laptop,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Signal,
  Smartphone,
  Tablet,
  Tv,
  WifiOff,
  X,
} from 'lucide-react';
import {
  getCurrentBrowserDeviceSummary,
  getSavedRouterBridgeUrl,
  saveRouterBridgeUrl,
  type RouterBridgeStatus,
} from '../../services/routerBridgeService';
import type { ConnectedDevice, DeviceType } from '../../types/portal';

type DeviceFilter = 'connected' | 'blocked' | 'all';

interface DevicesViewProps {
  devices: ConnectedDevice[];
  bridgeStatus: RouterBridgeStatus;
  onSyncLiveBridge: (endpointUrl: string) => Promise<void>;
  onToggleBlock: (deviceId: string) => Promise<void>;
  onRenameDevice: (deviceId: string, newName: string) => Promise<void>;
  onToggleTrusted: (deviceId: string) => void;
}

const DEVICE_ICONS: Record<DeviceType, React.ComponentType<{ className?: string }>> = {
  phone: Smartphone,
  laptop: Laptop,
  tv: Tv,
  tablet: Tablet,
  iot: Cpu,
};

export const DevicesView: React.FC<DevicesViewProps> = ({
  devices,
  bridgeStatus,
  onSyncLiveBridge,
  onToggleBlock,
  onRenameDevice,
  onToggleTrusted,
}) => {
  const [filter, setFilter] = useState<DeviceFilter>('connected');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bridgeUrl, setBridgeUrl] = useState(getSavedRouterBridgeUrl);
  const [syncingBridge, setSyncingBridge] = useState(false);
  const [showBridgeSetup, setShowBridgeSetup] = useState(false);

  const browserDevice = useMemo(() => getCurrentBrowserDeviceSummary(), []);

  const handleBridgeSync = async () => {
    setSyncingBridge(true);
    try {
      saveRouterBridgeUrl(bridgeUrl);
      await onSyncLiveBridge(bridgeUrl);
    } finally {
      setSyncingBridge(false);
    }
  };

  const counts = useMemo(() => {
    const connected = devices.filter((d) => !d.isBlocked).length;
    const blocked = devices.filter((d) => d.isBlocked).length;
    return { connected, blocked, all: devices.length };
  }, [devices]);

  const filteredDevices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return devices.filter((device) => {
      if (filter === 'connected' && device.isBlocked) return false;
      if (filter === 'blocked' && !device.isBlocked) return false;
      if (!q) return true;
      return (
        device.name.toLowerCase().includes(q) ||
        device.ipAddress.toLowerCase().includes(q) ||
        device.macAddress.toLowerCase().includes(q) ||
        device.manufacturer.toLowerCase().includes(q)
      );
    });
  }, [devices, filter, searchQuery]);

  const startRename = (device: ConnectedDevice) => {
    setEditingId(device.id);
    setEditingName(device.name);
  };

  const commitRename = async (deviceId: string) => {
    if (!editingName.trim()) return;
    setBusyId(deviceId);
    try {
      await onRenameDevice(deviceId, editingName);
      setEditingId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleBlockToggle = async (deviceId: string) => {
    setBusyId(deviceId);
    try {
      await onToggleBlock(deviceId);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400">
              Access Control & Bandwidth
            </span>
            <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
              Connected Devices
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Monitor live bandwidth per device, rename family gadgets, mark trusted hardware, or block unknown MACs.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            {/* Search Box */}
            <div className="relative min-w-[230px]">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, IP, or MAC..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2.5 pr-9 pl-10 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-orange-500 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Filter Pills */}
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              {(
                [
                  { id: 'connected', label: 'Connected', count: counts.connected },
                  { id: 'blocked', label: 'Blocked', count: counts.blocked },
                  { id: 'all', label: 'All Devices', count: counts.all },
                ] as { id: DeviceFilter; label: string; count: number }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={[
                    'flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-all',
                    filter === tab.id
                      ? 'bg-gradient-to-r from-[#ff5500] to-[#ff7b00] text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white',
                  ].join(' ')}
                >
                  <span>{tab.label}</span>
                  <span
                    className={[
                      'rounded-full px-1.5 py-0.5 text-[10px] font-mono-num',
                      filter === tab.id
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200',
                    ].join(' ')}
                  >
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Truthful Router Telemetry Source Bar */}
        <div className="mt-4 flex flex-col gap-2 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
              <Info className="h-4 w-4 shrink-0 text-orange-500" />
              <span>
                <strong>Data Source:</strong>{' '}
                {bridgeStatus.source === 'live-bridge' ? (
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    Live Router / LAN Bridge ({bridgeStatus.lastSyncedAt})
                  </span>
                ) : (
                  <span className="font-semibold text-amber-600 dark:text-amber-400">
                    Sample Router Data • Active Device: {browserDevice.label}
                  </span>
                )}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowBridgeSetup((v) => !v)}
                className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 underline"
              >
                {showBridgeSetup ? 'Hide Router API' : 'Connect Real Router API'}
              </button>
              <button
                type="button"
                disabled={syncingBridge}
                onClick={() => void handleBridgeSync()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b162c] dark:bg-orange-500 px-3 py-1.5 text-[11px] font-bold text-white hover:opacity-90 disabled:opacity-60"
              >
                {syncingBridge ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                Sync Live LAN
              </button>
            </div>
          </div>

          {showBridgeSetup && (
            <div className="space-y-2 border-t border-slate-200/70 dark:border-slate-700 pt-2 text-[11px] text-slate-600 dark:text-slate-300">
              <p>
                Browsers cannot directly scan router ARP/DHCP tables without a router API or local bridge. Run{' '}
                <code className="rounded bg-slate-200 dark:bg-slate-700 px-1.5 py-0.5 font-mono-num">
                  node scripts/router-sync-bridge.mjs
                </code>{' '}
                on the host PC (or point to your TR-069 / router JSON endpoint) to load real LAN-connected IPs & MACs:
              </p>
              <input
                type="text"
                value={bridgeUrl}
                onChange={(e) => setBridgeUrl(e.target.value)}
                placeholder="http://localhost:8787/api/devices"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono-num text-xs text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
              />
            </div>
          )}
        </div>
      </div>

      {/* Devices List */}
      {filteredDevices.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-12 text-center">
          <WifiOff className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
            No matching devices found
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Try switching to "All Devices" or clearing your search filter.
          </p>
        </div>
      ) : (
        <div className="grid gap-3.5">
          {filteredDevices.map((device) => {
            const Icon = DEVICE_ICONS[device.type];
            const isEditing = editingId === device.id;
            const isBusy = busyId === device.id;

            return (
              <div
                key={device.id}
                className={[
                  'flex flex-col gap-4 rounded-2xl border p-4 sm:p-5 transition-all lg:flex-row lg:items-center lg:justify-between',
                  device.isBlocked
                    ? 'border-rose-200/80 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/10'
                    : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm',
                ].join(' ')}
              >
                {/* Left: Icon + Name + IP/MAC */}
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div
                    className={[
                      'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl',
                      device.isBlocked
                        ? 'bg-rose-500/15 text-rose-500'
                        : 'bg-orange-500/10 text-orange-600 dark:text-orange-400',
                    ].join(' ')}
                  >
                    <Icon className="h-6 w-6" />
                  </div>

                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void commitRename(device.id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          autoFocus
                          className="rounded-lg border border-blue-500 bg-white dark:bg-slate-800 px-2.5 py-1 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void commitRename(device.id)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500 text-white hover:bg-emerald-600"
                          aria-label="Save device name"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-200"
                          aria-label="Cancel rename"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                          {device.name}
                        </h3>
                        <button
                          type="button"
                          onClick={() => startRename(device)}
                          title="Rename device"
                          className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-blue-600 dark:hover:text-cyan-400"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>

                        {device.isTrusted && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                            <ShieldCheck className="h-3 w-3" />
                            Trusted
                          </span>
                        )}

                        {device.isBlocked ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                            Blocked
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:text-cyan-300 font-mono-num">
                            {device.band}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono-num">IP: {device.ipAddress}</span>
                      <span className="font-mono-num">MAC: {device.macAddress}</span>
                      <span>{device.manufacturer}</span>
                    </div>
                  </div>
                </div>

                {/* Middle: Live Bandwidth + Duration + Signal */}
                <div className="grid grid-cols-3 gap-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5 lg:w-[320px] shrink-0">
                  <div>
                    <div className="text-[10px] font-semibold uppercase text-slate-400">Bandwidth</div>
                    {device.isBlocked ? (
                      <div className="mt-0.5 text-xs font-semibold text-rose-500">Suspended</div>
                    ) : (
                      <div className="mt-0.5 flex items-center gap-2 text-xs font-bold font-mono-num text-slate-800 dark:text-slate-100">
                        <span className="inline-flex items-center text-blue-600 dark:text-cyan-400">
                          <ArrowDown className="h-3 w-3" />
                          {device.downloadMbps}
                        </span>
                        <span className="inline-flex items-center text-emerald-600 dark:text-emerald-400">
                          <ArrowUp className="h-3 w-3" />
                          {device.uploadMbps}
                        </span>
                      </div>
                    )}
                    <div className="text-[10px] text-slate-400 font-mono-num">{device.sessionDataGb} GB today</div>
                  </div>

                  <div>
                    <div className="text-[10px] font-semibold uppercase text-slate-400">Duration</div>
                    <div className="mt-0.5 flex items-center gap-1 text-xs font-bold font-mono-num text-slate-800 dark:text-slate-100">
                      <Clock className="h-3 w-3 text-slate-400" />
                      {device.activeDuration}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">{device.lastSeen}</div>
                  </div>

                  <div>
                    <div className="text-[10px] font-semibold uppercase text-slate-400">Signal</div>
                    <div className="mt-0.5 flex items-center gap-1 text-xs font-bold font-mono-num text-slate-800 dark:text-slate-100">
                      <Signal
                        className={[
                          'h-3.5 w-3.5',
                          device.signalPercent >= 85
                            ? 'text-emerald-500'
                            : device.signalPercent >= 60
                              ? 'text-amber-500'
                              : 'text-slate-400',
                        ].join(' ')}
                      />
                      {device.isBlocked ? '—' : `${device.signalPercent}%`}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {device.isBlocked ? 'No link' : device.signalPercent >= 85 ? 'Strong' : 'Good'}
                    </div>
                  </div>
                </div>

                {/* Right: Trust Toggle & Block/Unblock Controls */}
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleTrusted(device.id)}
                    className={[
                      'inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition',
                      device.isTrusted
                        ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-blue-400',
                    ].join(' ')}
                  >
                    <Shield className="h-3.5 w-3.5" />
                    {device.isTrusted ? 'Trusted' : 'Trust'}
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleBlockToggle(device.id)}
                    className={[
                      'inline-flex min-w-[104px] items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition disabled:opacity-50',
                      device.isBlocked
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm'
                        : 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/70 hover:bg-rose-600 hover:text-white',
                    ].join(' ')}
                  >
                    <Ban className="h-3.5 w-3.5" />
                    {device.isBlocked ? 'Unblock' : 'Block'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
