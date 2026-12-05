import React, { useState } from 'react';
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Globe,
  Headphones,
  KeyRound,
  MapPin,
  Phone,
  RefreshCw,
  Router,
  Server,
  ShieldCheck,
  Signal,
  Smartphone,
  Sparkles,
  Tv,
  Users,
  Wifi,
  Zap,
} from 'lucide-react';
import { SPEEDMAXX_SUPPORT_INFO } from '../../data/mockPortalData';
import type {
  ConnectedDevice,
  GuestWifiConfig,
  PlanInfo,
  PortalTab,
  SubscriberProfile,
  SupportTicket,
  WifiConfig,
} from '../../types/portal';
import { RechargeModal } from './RechargeModal';
import { SupportTicketModal } from './SupportTicketModal';

interface DashboardViewProps {
  subscriber: SubscriberProfile;
  plans: PlanInfo[];
  wifiConfig: WifiConfig;
  guestConfig: GuestWifiConfig;
  devices: ConnectedDevice[];
  tickets: SupportTicket[];
  onNavigate: (tab: PortalTab) => void;
  onToggleGuestWifi: () => void;
  onRebootRouter: () => void;
  onProceedToPayment: (planId: string) => void;
  onCreateTicket: (payload: { category: string; subject: string; preferredSlot: string }) => Promise<void>;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', title: string, description?: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  subscriber,
  plans,
  wifiConfig,
  guestConfig,
  devices,
  tickets,
  onNavigate,
  onToggleGuestWifi,
  onRebootRouter,
  onProceedToPayment,
  onCreateTicket,
  onNotify,
}) => {
  const [copiedSsid, setCopiedSsid] = useState(false);
  const [isRechargeOpen, setIsRechargeOpen] = useState(false);
  const [isTicketOpen, setIsTicketOpen] = useState(false);

  const connectedDevices = devices.filter((d) => !d.isBlocked);
  const blockedCount = devices.filter((d) => d.isBlocked).length;
  const totalLiveDown = connectedDevices.reduce((acc, d) => acc + d.downloadMbps, 0);
  const totalLiveUp = connectedDevices.reduce((acc, d) => acc + d.uploadMbps, 0);

  const dataLimit = subscriber.plan.dataLimitGb;
  const dataProgressPercent = dataLimit ? Math.min(100, Math.round((subscriber.dataUsedGb / dataLimit) * 100)) : 28;

  const handleCopyWifiDetails = async () => {
    const text = `Wi-Fi: ${wifiConfig.ssid}\nPassword: ${wifiConfig.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSsid(true);
      onNotify('success', 'Wi-Fi credentials copied', `SSID "${wifiConfig.ssid}" copied to clipboard.`);
      setTimeout(() => setCopiedSsid(false), 2000);
    } catch {
      onNotify('info', 'Wi-Fi Credentials', `${wifiConfig.ssid} • Password: ${wifiConfig.password}`);
    }
  };

  const isRebooting = subscriber.connectionStatus === 'Rebooting';

  return (
    <div className="space-y-6">
      {/* Top Hero Hub Card (Speedmaxx Logo-Inspired Deep Navy + Flame Orange) */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#081122] via-[#0e1b35] to-[#1e1416] p-6 sm:p-7 text-white shadow-xl shadow-slate-900/15">
        <div className="pointer-events-none absolute -top-20 right-12 h-64 w-64 rounded-full bg-orange-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-cyan-500/15 blur-3xl" />

        <div className="relative z-10 grid gap-6 lg:grid-cols-12 lg:items-center">
          {/* Left: Connection Status + SSID + Plan Tier */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={[
                  'inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold',
                  isRebooting
                    ? 'border-amber-400/40 bg-amber-400/15 text-amber-200'
                    : 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200',
                ].join(' ')}
              >
                <span className="relative flex h-2 w-2">
                  {!isRebooting && (
                    <span className="animate-pulse-ring absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-75" />
                  )}
                  <span
                    className={[
                      'relative inline-flex h-2 w-2 rounded-full',
                      isRebooting ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400',
                    ].join(' ')}
                  />
                </span>
                {isRebooting ? 'Rebooting Router...' : `${subscriber.accountStatus} • Fiber Online`}
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-slate-100">
                <Signal className="h-3.5 w-3.5 text-cyan-400" />
                Signal: {subscriber.signalStrengthPercent}% ({subscriber.opticalPowerDbm} dBm)
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/25 border border-orange-400/40 px-3 py-1 text-xs font-bold text-orange-100 font-mono-num">
                <Zap className="h-3.5 w-3.5 text-orange-300" />
                {subscriber.plan.speedMbps >= 1000 ? '1 Gbps' : `${subscriber.plan.speedMbps} Mbps`} Plan
              </span>
            </div>

            <div>
              <div className="text-xs font-medium uppercase tracking-wider text-orange-300/90">
                Active Wi-Fi Network (SSID)
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  {wifiConfig.ssid}
                </h1>
                <button
                  type="button"
                  onClick={handleCopyWifiDetails}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-orange-200 transition hover:bg-white/20"
                >
                  {copiedSsid ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedSsid ? 'Copied' : 'Copy Wi-Fi Pass'}
                </button>
              </div>
              <p className="mt-1.5 text-xs text-slate-300">
                {subscriber.routerModel} • Gateway{' '}
                <span className="font-mono-num text-orange-200">{subscriber.gatewayIp}</span> • Uptime{' '}
                <span className="font-mono-num text-cyan-200">{subscriber.uptime}</span>
              </p>
            </div>

            {/* Live Throughput Row */}
            <div className="grid grid-cols-3 gap-3 pt-1 max-w-lg">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-3 backdrop-blur-sm">
                <div className="flex items-center gap-1 text-[11px] text-slate-300">
                  <ArrowDownLeft className="h-3.5 w-3.5 text-orange-300" />
                  Live Down
                </div>
                <div className="mt-1 font-display text-lg font-bold text-white font-mono-num">
                  {isRebooting ? '0.0' : totalLiveDown.toFixed(1)}{' '}
                  <span className="text-[11px] font-normal text-slate-300">Mbps</span>
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-3 backdrop-blur-sm">
                <div className="flex items-center gap-1 text-[11px] text-slate-300">
                  <ArrowUpRight className="h-3.5 w-3.5 text-emerald-300" />
                  Live Up
                </div>
                <div className="mt-1 font-display text-lg font-bold text-white font-mono-num">
                  {isRebooting ? '0.0' : totalLiveUp.toFixed(1)}{' '}
                  <span className="text-[11px] font-normal text-slate-300">Mbps</span>
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-3 backdrop-blur-sm">
                <div className="flex items-center gap-1 text-[11px] text-slate-300">
                  <Smartphone className="h-3.5 w-3.5 text-cyan-300" />
                  Devices
                </div>
                <div className="mt-1 font-display text-lg font-bold text-white font-mono-num">
                  {isRebooting ? 0 : connectedDevices.length}{' '}
                  <span className="text-[11px] font-normal text-slate-300">Online</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Stylized Router Visual & Quick Action */}
          <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center justify-between gap-5 rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md">
            <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
              <div className="animate-wave-float relative flex flex-col items-center">
                <Wifi className={`h-10 w-10 ${isRebooting ? 'text-amber-300 animate-pulse' : 'text-orange-400'}`} />
                <div className="mt-2 flex h-14 w-24 flex-col items-center justify-center rounded-2xl border border-orange-400/35 bg-gradient-to-b from-slate-800 to-slate-950 shadow-inner">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" title="Power" />
                    <span className={`h-2 w-2 rounded-full ${isRebooting ? 'bg-amber-400 animate-ping' : 'bg-emerald-400'}`} title="PON" />
                    <span className="h-2 w-2 rounded-full bg-slate-600" title="LOS" />
                    <span className={`h-2 w-2 rounded-full ${isRebooting ? 'bg-slate-600' : 'bg-orange-400'}`} title="Wi-Fi" />
                  </div>
                  <span className="mt-1.5 text-[9px] font-bold tracking-widest text-slate-300 uppercase">
                    SPEEDMAXX GPON
                  </span>
                </div>
              </div>
            </div>

            <div className="flex-1 space-y-2.5 text-center sm:text-left lg:text-center xl:text-left">
              <div className="text-xs font-semibold text-orange-300">Subscriber Installation</div>
              <div className="text-sm font-bold text-white">{subscriber.fullName}</div>
              <div className="text-xs text-slate-300 leading-relaxed">{subscriber.installationAddress}</div>
              <div className="flex flex-wrap justify-center sm:justify-start lg:justify-center xl:justify-start gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('diagnostics')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ff5500] to-[#ff7b00] px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-orange-600/25 transition hover:opacity-95"
                >
                  <Activity className="h-3.5 w-3.5" />
                  Speed Test
                </button>
                <button
                  type="button"
                  disabled={isRebooting}
                  onClick={onRebootRouter}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isRebooting ? 'animate-spin' : ''}`} />
                  {isRebooting ? 'Rebooting...' : 'Reboot ONT'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Actions Strip */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Quick Wi-Fi Actions
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 dark:text-orange-400 hover:underline"
          >
            <Server className="h-3.5 w-3.5" />
            Synced via ISP Admin Console
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <button
            type="button"
            onClick={() => onNavigate('devices')}
            className="group flex flex-col items-start rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left shadow-sm transition-transform hover:-translate-y-0.5 hover:border-orange-400"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400">
              <Smartphone className="h-5 w-5" />
            </div>
            <div className="mt-3 text-sm font-bold text-slate-900 dark:text-white">Devices</div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
              {connectedDevices.length} active • {blockedCount} blocked
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="group flex flex-col items-start rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left shadow-sm transition-transform hover:-translate-y-0.5 hover:border-orange-400"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900/10 dark:bg-slate-700/40 text-slate-800 dark:text-slate-200">
              <KeyRound className="h-5 w-5" />
            </div>
            <div className="mt-3 text-sm font-bold text-slate-900 dark:text-white">Wi-Fi Password</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Change SSID & security</div>
          </button>

          <button
            type="button"
            onClick={onToggleGuestWifi}
            className="group flex flex-col items-start rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left shadow-sm transition-transform hover:-translate-y-0.5 hover:border-orange-400"
          >
            <div className="flex w-full items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                <Users className="h-5 w-5" />
              </div>
              <span
                className={[
                  'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase',
                  guestConfig.enabled
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500',
                ].join(' ')}
              >
                {guestConfig.enabled ? 'ON' : 'OFF'}
              </span>
            </div>
            <div className="mt-3 text-sm font-bold text-slate-900 dark:text-white">Guest Wi-Fi</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {guestConfig.enabled ? `${guestConfig.speedLimitMbps} Mbps cap` : 'Tap to enable'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('diagnostics')}
            className="group flex flex-col items-start rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left shadow-sm transition-transform hover:-translate-y-0.5 hover:border-orange-400"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Activity className="h-5 w-5" />
            </div>
            <div className="mt-3 text-sm font-bold text-slate-900 dark:text-white">Speed Test</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Live fiber line test</div>
          </button>

          <button
            type="button"
            onClick={() => setIsRechargeOpen(true)}
            className="group flex flex-col items-start rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left shadow-sm transition-transform hover:-translate-y-0.5 hover:border-orange-400"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <CreditCard className="h-5 w-5" />
            </div>
            <div className="mt-3 text-sm font-bold text-slate-900 dark:text-white">Recharge / Plan</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Synced Admin plans</div>
          </button>

          <button
            type="button"
            onClick={() => setIsTicketOpen(true)}
            className="group flex flex-col items-start rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left shadow-sm transition-transform hover:-translate-y-0.5 hover:border-orange-400"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <Headphones className="h-5 w-5" />
            </div>
            <div className="mt-3 text-sm font-bold text-slate-900 dark:text-white">Raise Ticket</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Shirdi local engineers</div>
          </button>
        </div>
      </section>

      {/* Bottom Grid: Data Usage & Billing + Kankuri Road Shirdi Support Card */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                Data Usage & Billing Summary (Synced from Admin)
              </span>
              <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                {subscriber.plan.name}
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {subscriber.daysRemaining} Days Left (Till {subscriber.validTill})
            </span>
          </div>

          <div className="mt-5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <span className="font-display text-2xl font-extrabold text-slate-900 dark:text-white font-mono-num">
                  {subscriber.dataUsedGb.toFixed(1)} GB
                </span>
                <span className="ml-1.5 text-xs text-slate-500 dark:text-slate-400">
                  consumed {dataLimit ? `of ${dataLimit} GB high-speed quota` : '(Truly Unlimited Fiber)'}
                </span>
              </div>
              <span className="text-xs font-bold text-orange-600 dark:text-orange-400 font-mono-num">
                {dataLimit ? `${dataProgressPercent}% used` : 'No FUP Cap'}
              </span>
            </div>

            <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#ff5500] via-[#ff8800] to-amber-400 transition-all duration-500"
                style={{ width: `${dataProgressPercent}%` }}
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                Speed Tier:{' '}
                <strong className="text-slate-800 dark:text-slate-200 font-mono-num">
                  {subscriber.plan.speedMbps >= 1000 ? '1 Gbps' : `${subscriber.plan.speedMbps} Mbps`} Symmetrical
                </strong>
              </span>
              <span>
                Tariff:{' '}
                <strong className="text-slate-800 dark:text-slate-200 font-mono-num">
                  ₹{subscriber.plan.monthlyPrice}/mo
                </strong>
              </span>
            </div>
          </div>

          <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100 dark:border-slate-800 pt-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                Auto-Renewal: {subscriber.autoPayEnabled ? 'Enabled (UPI AutoPay)' : 'Manual Renewal'}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Tv className="h-3.5 w-3.5 text-orange-500" />
                {subscriber.plan.ottIncluded
                  ? `Includes Free OTT Apps & ${subscriber.plan.iptvChannels ?? 300}+ HD IPTV Channels`
                  : 'Upgrade to 300 Mbps+ one7star for Free OTT & 300+ HD IPTV Channels'}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsRechargeOpen(true)}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff5500] to-[#ff7b00] px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-orange-600/20 transition hover:opacity-95"
            >
              <Sparkles className="h-4 w-4" />
              Quick Recharge / Upgrade
            </button>
          </div>
        </div>

        {/* Kankuri Road Shirdi Support Contact Card */}
        <div className="lg:col-span-5 flex flex-col justify-between rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                Local Office & Support
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-orange-700 dark:text-orange-300">
                <Router className="h-3 w-3" />
                Shirdi Hub
              </span>
            </div>

            <h2 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
              {SPEEDMAXX_SUPPORT_INFO.companyName}
            </h2>

            <div className="mt-3 flex items-start gap-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-3.5 text-xs text-slate-600 dark:text-slate-300">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400" />
              <div>
                <div className="font-semibold text-slate-900 dark:text-white">Kankuri Road, Shirdi</div>
                <div className="mt-0.5 leading-relaxed">{SPEEDMAXX_SUPPORT_INFO.address}</div>
                <a
                  href={SPEEDMAXX_SUPPORT_INFO.websiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 font-semibold text-orange-600 dark:text-orange-400 hover:underline"
                >
                  <Globe className="h-3 w-3" />
                  {SPEEDMAXX_SUPPORT_INFO.website}
                </a>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800 p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  24×7 Tech Support
                </div>
                <div className="mt-1.5 space-y-1 font-mono-num text-xs font-bold text-slate-900 dark:text-white">
                  {SPEEDMAXX_SUPPORT_INFO.supportPhones.map((phone) => (
                    <a
                      key={phone}
                      href={`tel:+91${phone}`}
                      className="flex items-center gap-1.5 hover:text-orange-600 dark:hover:text-orange-400"
                    >
                      <Phone className="h-3 w-3 text-emerald-500" />
                      {phone}
                    </a>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800 p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Sales & Upgrades
                </div>
                <div className="mt-1.5 space-y-1 font-mono-num text-xs font-bold text-slate-900 dark:text-white">
                  {SPEEDMAXX_SUPPORT_INFO.salesPhones.map((phone) => (
                    <a
                      key={phone}
                      href={`tel:+91${phone}`}
                      className="flex items-center gap-1.5 hover:text-orange-600 dark:hover:text-orange-400"
                    >
                      <Phone className="h-3 w-3 text-orange-500" />
                      {phone}
                    </a>
                  ))}
                </div>
              </div>
            </div>

            {tickets.length > 0 && (
              <div className="mt-3 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-300">
                Latest Ticket <strong>{tickets[0].id}</strong>: {tickets[0].category} ({tickets[0].status})
              </div>
            )}
          </div>

          <div className="mt-4 flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setIsTicketOpen(true)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 transition hover:border-orange-500"
            >
              <Headphones className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
              Raise Support Ticket
            </button>
            <a
              href={`tel:+91${SPEEDMAXX_SUPPORT_INFO.supportPhones[0]}`}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#0b162c] dark:bg-orange-500 px-4 py-2.5 text-xs font-bold text-white transition hover:opacity-90"
            >
              <Phone className="h-3.5 w-3.5" />
              Call Now
            </a>
          </div>
        </div>
      </section>

      <RechargeModal
        isOpen={isRechargeOpen}
        onClose={() => setIsRechargeOpen(false)}
        plans={plans}
        currentPlan={subscriber.plan}
        onProceedToPayment={onProceedToPayment}
      />

      <SupportTicketModal
        isOpen={isTicketOpen}
        onClose={() => setIsTicketOpen(false)}
        onSubmitTicket={onCreateTicket}
      />
    </div>
  );
};
