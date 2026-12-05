import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  MapPin,
  MessageSquare,
  Moon,
  Phone,
  Router,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Wifi,
} from 'lucide-react';
import { SPEEDMAXX_SUPPORT_INFO } from '../../data/mockPortalData';
import type { ThemeMode } from '../../hooks/useTheme';
import { portalService } from '../../services/portalService';
import type { AdminDirectorySubscriber, OtpDispatchInfo } from '../../types/portal';
import { BrandLogoPlaceholder } from '../common/BrandLogoPlaceholder';
import { ResetCredentialsModal } from './ResetCredentialsModal';

interface LoginScreenProps {
  activeWifiSsid: string;
  activeWifiPassword: string;
  defaultRouterIp: string;
  onAuthenticated: (payload: {
    phone?: string;
    routerIp?: string;
    wifiPassword?: string;
    wifiSsid?: string;
    subscriber?: AdminDirectorySubscriber;
  }) => void;
  onWifiPasswordUpdated: (newPassword: string) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', title: string, description?: string) => void;
}

const COMMON_GATEWAY_IPS = ['192.168.1.1', '192.168.0.1', '192.168.29.1'];

export const LoginScreen: React.FC<LoginScreenProps> = ({
  activeWifiSsid,
  activeWifiPassword,
  defaultRouterIp,
  onAuthenticated,
  onWifiPasswordUpdated,
  theme,
  onToggleTheme,
  onNotify,
}) => {
  const [authMode, setAuthMode] = useState<'router' | 'otp'>('router');

  // Primary mode: Connected to Wi-Fi -> Router IP Address + Wi-Fi Password
  const [routerIp, setRouterIp] = useState(defaultRouterIp || '192.168.1.1');
  const [wifiSsid, setWifiSsid] = useState(activeWifiSsid);
  const [wifiPassword, setWifiPassword] = useState('');
  const [showWifiPassword, setShowWifiPassword] = useState(false);

  // Secondary mode: Phone No / Subscriber ID -> OTP dispatched to that exact phone no
  const [identifier, setIdentifier] = useState('');
  const [otpDispatch, setOtpDispatch] = useState<OtpDispatchInfo | null>(null);
  const [otp, setOtp] = useState('');
  const [resendTimer, setResendTimer] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = window.setTimeout(() => setResendTimer((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resendTimer]);

  const handleSendOtp = async () => {
    setError(null);
    setLoading(true);
    try {
      const dispatch = await portalService.sendOtp(identifier);
      setOtpDispatch(dispatch);
      setOtp('');
      setResendTimer(30);
      onNotify(
        'info',
        `OTP sent to +91 ${dispatch.targetPhone}`,
        `SMS OTP ${dispatch.otpCode} dispatched to +91 ${dispatch.targetPhone}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to dispatch OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (authMode === 'router') {
        const res = await portalService.loginWithRouterIp({
          routerIp,
          wifiPassword,
          wifiSsid,
        });
        onNotify(
          'success',
          `Connected to Router (${res.routerIp})`,
          `Authenticated on Wi-Fi "${res.wifiSsid || activeWifiSsid}" • Kankuri Road, Shirdi.`
        );
        onAuthenticated({
          routerIp: res.routerIp,
          wifiPassword: res.wifiPassword,
          wifiSsid: res.wifiSsid,
        });
      } else {
        if (!otpDispatch) {
          await handleSendOtp();
          return;
        }
        const verified = await portalService.verifyOtpLogin(otpDispatch.targetPhone, otp);
        onNotify(
          'success',
          'Phone Verified & Signed In',
          `Authenticated mobile +91 ${verified.phone} on ${SPEEDMAXX_SUPPORT_INFO.website}.`
        );
        onAuthenticated({ phone: verified.phone, subscriber: verified.subscriber });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemoLogin = () => {
    onNotify(
      'success',
      `Connected to ${routerIp || '192.168.1.1'}`,
      `Signed in with current Wi-Fi credentials (${activeWifiSsid}).`
    );
    onAuthenticated({ routerIp: routerIp || '192.168.1.1' });
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f6f8fc] dark:bg-[#070d19] flex flex-col">
      {/* Speedmaxx Logo-Inspired Background Glows (Flame Orange + Deep Navy/Cyan) */}
      <div className="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-orange-500/15 blur-3xl dark:bg-orange-500/15" />
      <div className="pointer-events-none absolute top-1/3 -right-32 h-96 w-96 rounded-full bg-cyan-400/15 blur-3xl dark:bg-blue-600/15" />

      {/* Top Utility Bar */}
      <div className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-4 pt-4 sm:px-6">
        <div className="inline-flex items-center gap-2 rounded-full border border-orange-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 shadow-sm">
          <span className="relative flex h-2 w-2">
            <span className="animate-pulse-ring absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          Connected to Wi-Fi: <strong className="text-slate-900 dark:text-white">{activeWifiSsid}</strong>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 shadow-sm hover:border-orange-400"
          aria-label="Toggle color theme"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-orange-600" />}
        </button>
      </div>

      {/* Main Content */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-8 sm:px-6">
        <div className="grid w-full items-center gap-8 lg:grid-cols-12">
          {/* Left Hero Column */}
          <div className="hidden lg:flex lg:col-span-6 flex-col gap-6 pr-6">
            <div className="inline-flex w-fit items-center gap-2 rounded-full bg-orange-500/10 px-3.5 py-1.5 text-xs font-semibold text-orange-700 dark:text-orange-300">
              <Wifi className="h-4 w-4" />
              Speedmaxx Digital Networks • {SPEEDMAXX_SUPPORT_INFO.website}
            </div>

            <h1 className="font-display text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white xl:text-5xl leading-[1.12]">
              High-speed fiber control for{' '}
              <span className="bg-gradient-to-r from-[#ff5500] via-[#ff7b00] to-amber-500 bg-clip-text text-transparent">
                Kankuri Road, Shirdi
              </span>
            </h1>

            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Connected to your Speedmaxx Wi-Fi? Sign in using your router&apos;s gateway IP and Wi-Fi password, or verify with an SMS OTP sent directly to your registered mobile number. Plans and router health stay synced live with the ISP Host Console.
            </p>

            {/* Quick Highlight Cards */}
            <div className="grid grid-cols-2 gap-3.5 pt-1">
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/75 p-4 shadow-sm backdrop-blur">
                <div className="text-xs font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                  Local Router Gateway
                </div>
                <div className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white font-mono-num">
                  {routerIp || '192.168.1.1'}
                </div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Sign in with your Wi-Fi password
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/75 p-4 shadow-sm backdrop-blur">
                <div className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Local Shirdi Support
                </div>
                <div className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white font-mono-num">
                  90750 88953
                </div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Kankuri Road Field Engineers
                </div>
              </div>
            </div>
          </div>

          {/* Right Login Card */}
          <div className="lg:col-span-6 flex justify-center">
            <div className="w-full max-w-md rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/95 p-6 sm:p-8 shadow-2xl shadow-slate-900/10 dark:shadow-black/40">
              {/* Prominent Login Header Logo Placeholder */}
              <div className="mb-6 flex flex-col items-center text-center">
                <BrandLogoPlaceholder
                  variant="login"
                  onNotify={(type, title, desc) => onNotify(type, title, desc)}
                />
                <h2 className="mt-4 font-display text-xl font-bold text-slate-900 dark:text-white">
                  Router & Subscriber Login
                </h2>
                <p className="mt-1 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                  <MapPin className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
                  Speedmaxx Wi-Fi • Kankuri Road, Shirdi
                </p>
              </div>

              {/* Auth Mode Tabs */}
              <div className="mb-5 grid grid-cols-2 rounded-2xl bg-slate-100 dark:bg-slate-800 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('router');
                    setError(null);
                  }}
                  className={[
                    'flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-all',
                    authMode === 'router'
                      ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400',
                  ].join(' ')}
                >
                  <Router className="h-3.5 w-3.5" />
                  Router IP Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('otp');
                    setError(null);
                  }}
                  className={[
                    'flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-all',
                    authMode === 'otp'
                      ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400',
                  ].join(' ')}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Phone OTP Login
                </button>
              </div>

              {error && (
                <div className="mb-4 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {authMode === 'router' ? (
                  <>
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Router Gateway IP Address
                        </label>
                        <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                          Wi-Fi Connected
                        </span>
                      </div>
                      <div className="relative">
                        <Globe className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={routerIp}
                          onChange={(e) => setRouterIp(e.target.value)}
                          placeholder="192.168.1.1"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 py-3 pr-4 pl-10 text-sm font-mono-num text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                        />
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] text-slate-400">Common gateways:</span>
                        {COMMON_GATEWAY_IPS.map((ip) => (
                          <button
                            key={ip}
                            type="button"
                            onClick={() => setRouterIp(ip)}
                            className={[
                              'rounded-md px-2 py-0.5 text-[10px] font-mono-num font-semibold transition',
                              routerIp.trim() === ip
                                ? 'bg-orange-500/15 text-orange-700 dark:text-orange-300'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200',
                            ].join(' ')}
                          >
                            {ip}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Wi-Fi Network Name (SSID)
                        </label>
                        <span className="text-[11px] font-medium text-slate-400">Optional</span>
                      </div>
                      <div className="relative">
                        <Wifi className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={wifiSsid}
                          onChange={(e) => setWifiSsid(e.target.value)}
                          placeholder="Your Wi-Fi Name (SSID)"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 py-2.5 pr-4 pl-10 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Wi-Fi Password
                        </label>
                        <button
                          type="button"
                          onClick={() => setWifiPassword(activeWifiPassword)}
                          className="text-[11px] font-semibold text-orange-600 dark:text-orange-400 hover:underline"
                        >
                          Use Demo Pass
                        </button>
                      </div>
                      <div className="relative">
                        <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type={showWifiPassword ? 'text' : 'password'}
                          value={wifiPassword}
                          onChange={(e) => setWifiPassword(e.target.value)}
                          placeholder="Enter your router Wi-Fi password"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 py-3 pr-11 pl-10 text-sm font-mono-num text-slate-900 dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                        />
                        <button
                          type="button"
                          onClick={() => setShowWifiPassword((prev) => !prev)}
                          className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          aria-label={showWifiPassword ? 'Hide Wi-Fi password' : 'Show Wi-Fi password'}
                        >
                          {showWifiPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        Enter your router&apos;s IP address and the Wi-Fi password you used to connect.
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Your Mobile Number (or Subscriber ID)
                        </label>
                        {otpDispatch && (
                          <button
                            type="button"
                            onClick={() => {
                              setOtpDispatch(null);
                              setOtp('');
                              setError(null);
                            }}
                            className="text-[11px] font-semibold text-orange-600 dark:text-orange-400 hover:underline"
                          >
                            Change number
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <Smartphone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={identifier}
                          disabled={Boolean(otpDispatch)}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder="Enter 10-digit phone no (e.g. 9823365252)"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 py-3 pr-4 pl-10 text-sm font-mono-num text-slate-900 dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20 disabled:opacity-70"
                        />
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] text-slate-400">Quick test numbers:</span>
                        {['9823365252', '8109092323', '9075088953'].map((num) => (
                          <button
                            key={num}
                            type="button"
                            disabled={Boolean(otpDispatch)}
                            onClick={() => setIdentifier(num)}
                            className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-mono-num font-semibold text-slate-600 dark:text-slate-300 hover:text-orange-600 disabled:opacity-50"
                          >
                            {num}
                          </button>
                        ))}
                      </div>
                    </div>

                    {otpDispatch && (
                      <div className="space-y-3">
                        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/80 dark:bg-emerald-950/30 p-3 text-xs">
                          <div className="flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                            OTP sent to +91 {otpDispatch.targetPhone}
                            {otpDispatch.subscriberName ? ` (${otpDispatch.subscriberName})` : ''}
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-[11px] text-emerald-700 dark:text-emerald-200">
                            <span className="inline-flex items-center gap-1">
                              <MessageSquare className="h-3.5 w-3.5" />
                              SMS Demo Code: <strong className="font-mono-num">{otpDispatch.otpCode}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => setOtp(otpDispatch.otpCode)}
                              className="font-bold text-orange-600 dark:text-orange-400 underline"
                            >
                              Auto-fill OTP
                            </button>
                          </div>
                        </div>

                        <div>
                          <div className="mb-1.5 flex items-center justify-between">
                            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                              Enter 6-Digit OTP for +91 {otpDispatch.targetPhone}
                            </label>
                            <button
                              type="button"
                              disabled={resendTimer > 0 || loading}
                              onClick={() => void handleSendOtp()}
                              className="text-[11px] font-semibold text-orange-600 dark:text-orange-400 hover:underline disabled:text-slate-400 disabled:no-underline"
                            >
                              {resendTimer > 0 ? `Resend in ${resendTimer}s` : 'Resend OTP'}
                            </button>
                          </div>
                          <input
                            type="text"
                            maxLength={6}
                            value={otp}
                            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                            placeholder="• • • • • •"
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-4 py-3 text-center text-base font-bold font-mono-num tracking-[0.4em] text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                          />
                        </div>
                      </div>
                    )}
                  </>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff5500] to-[#ff7b00] py-3 text-sm font-semibold text-white shadow-lg shadow-orange-600/25 transition hover:opacity-95 disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <span>
                        {authMode === 'router'
                          ? 'Connect & Sign In'
                          : otpDispatch
                            ? 'Verify OTP & Sign In'
                            : 'Send OTP to Phone'}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>

              {/* Quick Demo + Forgot Password Row */}
              <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-100 dark:border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={handleQuickDemoLogin}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-orange-500/35 bg-orange-500/10 py-2.5 text-xs font-semibold text-orange-700 dark:text-orange-300 transition hover:bg-orange-500/15"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Instant Demo Sign In ({routerIp || '192.168.1.1'})
                </button>

                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => setIsResetModalOpen(true)}
                    className="font-semibold text-orange-600 dark:text-orange-400 hover:underline"
                  >
                    Forgot / Reset Wi-Fi Credentials?
                  </button>
                  <span className="flex items-center gap-1 text-slate-400">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                    {SPEEDMAXX_SUPPORT_INFO.website}
                  </span>
                </div>
              </div>

              {/* Support Footer */}
              <div className="mt-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-3 text-center text-[11px] text-slate-500 dark:text-slate-400">
                <div className="font-semibold text-slate-700 dark:text-slate-300">
                  {SPEEDMAXX_SUPPORT_INFO.companyName}
                </div>
                <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3 w-3 text-orange-600 dark:text-orange-400" />
                    Support: {SPEEDMAXX_SUPPORT_INFO.supportPhones.join(' / ')}
                  </span>
                  <span>Sales: {SPEEDMAXX_SUPPORT_INFO.salesPhones[0]}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <ResetCredentialsModal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        defaultIdentifier={identifier || '9823365252'}
        onWifiPasswordUpdated={onWifiPasswordUpdated}
        onSuccessToast={(title, desc) => onNotify('success', title, desc)}
      />
    </div>
  );
};
