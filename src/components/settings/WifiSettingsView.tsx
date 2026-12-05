import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  QrCode,
  Radio,
  Shield,
  Users,
  Wifi,
} from 'lucide-react';
import type { GuestTimeLimit, GuestWifiConfig, SecurityMode, WifiConfig } from '../../types/portal';

interface WifiSettingsViewProps {
  wifiConfig: WifiConfig;
  guestConfig: GuestWifiConfig;
  onSaveWifiConfig: (config: WifiConfig) => Promise<void>;
  onSaveGuestConfig: (config: GuestWifiConfig) => Promise<void>;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', title: string, description?: string) => void;
}

function evaluatePasswordStrength(pwd: string): {
  score: number;
  label: string;
  colorClass: string;
  barWidth: string;
} {
  let score = 0;
  if (pwd.length >= 8) score += 1;
  if (pwd.length >= 12) score += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
  if (/\d/.test(pwd)) score += 1;
  if (/[^A-Za-z0-9]/.test(pwd)) score += 1;

  if (pwd.length === 0) {
    return { score: 0, label: 'Enter password', colorClass: 'bg-slate-300', barWidth: 'w-0' };
  }
  if (score <= 2) {
    return { score, label: 'Weak', colorClass: 'bg-rose-500', barWidth: 'w-1/4' };
  }
  if (score === 3) {
    return { score, label: 'Fair', colorClass: 'bg-amber-500', barWidth: 'w-2/4' };
  }
  if (score === 4) {
    return { score, label: 'Strong', colorClass: 'bg-blue-500', barWidth: 'w-3/4' };
  }
  return { score, label: 'Very Strong', colorClass: 'bg-emerald-500', barWidth: 'w-full' };
}

export const WifiSettingsView: React.FC<WifiSettingsViewProps> = ({
  wifiConfig,
  guestConfig,
  onSaveWifiConfig,
  onSaveGuestConfig,
  onNotify,
}) => {
  const [form, setForm] = useState<WifiConfig>(wifiConfig);
  const [showPass, setShowPass] = useState(false);
  const [savingMain, setSavingMain] = useState(false);
  const [mainConfirmed, setMainConfirmed] = useState(false);

  const [guestForm, setGuestForm] = useState<GuestWifiConfig>(guestConfig);
  const [showGuestPass, setShowGuestPass] = useState(false);
  const [savingGuest, setSavingGuest] = useState(false);
  const [copiedQr, setCopiedQr] = useState(false);

  const strength = useMemo(() => evaluatePasswordStrength(form.password), [form.password]);

  const handleSaveMain = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMain(true);
    setMainConfirmed(false);
    try {
      await onSaveWifiConfig(form);
      setMainConfirmed(true);
      setTimeout(() => setMainConfirmed(false), 5000);
    } catch {
      // handled by toast in parent
    } finally {
      setSavingMain(false);
    }
  };

  const handleSaveGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGuest(true);
    try {
      await onSaveGuestConfig(guestForm);
    } catch {
      // handled by parent
    } finally {
      setSavingGuest(false);
    }
  };

  const handleCopyShareString = async () => {
    const wifiPayload = `WIFI:T:WPA;S:${form.ssid};P:${form.password};;`;
    try {
      await navigator.clipboard.writeText(`Network: ${form.ssid}\nPassword: ${form.password}\nQR String: ${wifiPayload}`);
      setCopiedQr(true);
      onNotify('success', 'Wi-Fi share details copied', `Share "${form.ssid}" safely with family or visitors.`);
      setTimeout(() => setCopiedQr(false), 2000);
    } catch {
      onNotify('info', 'Wi-Fi Network Info', `${form.ssid} • ${form.password}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Primary Wi-Fi Settings Card */}
        <form
          onSubmit={handleSaveMain}
          className="lg:col-span-7 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                Primary Home Network
              </span>
              <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                Wi-Fi Settings & Password
              </h1>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/10 px-3 py-1 text-xs font-semibold text-orange-700 dark:text-orange-300">
              <Radio className="h-3.5 w-3.5" />
              AX1800 Dual-Band
            </span>
          </div>

          {mainConfirmed && (
            <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Settings pushed to your Speedmaxx Shirdi router. Connected devices may take 5–10 seconds to reconnect.
            </div>
          )}

          {/* SSID Input */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Wi-Fi Network Name (SSID)
            </label>
            <div className="relative">
              <Wifi className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={form.ssid}
                onChange={(e) => setForm({ ...form, ssid: e.target.value })}
                placeholder="Speedmaxx_Shirdi_5G"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2.5 pr-4 pl-10 text-sm font-medium text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          {/* Password Input + Strength Meter */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Wi-Fi Password
              </label>
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Strength: {strength.label}
              </span>
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type={showPass ? 'text' : 'password'}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Minimum 8 characters"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2.5 pr-11 pl-10 text-sm font-mono-num text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <button
                type="button"
                onClick={() => setShowPass((prev) => !prev)}
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                aria-label={showPass ? 'Hide Wi-Fi password' : 'Show Wi-Fi password'}
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {/* Strength Bar */}
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div className={`h-full transition-all duration-300 ${strength.colorClass} ${strength.barWidth}`} />
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              Use 10+ characters with uppercase, lowercase, numbers, and symbols (e.g. @, #, !).
            </p>
          </div>

          {/* Security Mode Selector */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Security Mode
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(['WPA3-Personal', 'WPA2/WPA3 Mixed', 'WPA2-PSK'] as SecurityMode[]).map((mode) => {
                const active = form.securityMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setForm({ ...form, securityMode: mode })}
                    className={[
                      'flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition',
                      active
                        ? 'border-orange-600 dark:border-orange-400 bg-orange-500/10 text-orange-700 dark:text-orange-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300',
                    ].join(' ')}
                  >
                    <Shield className="h-3.5 w-3.5" />
                    {mode}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Toggles */}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3.5">
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">Smart Connect (2.4G + 5G)</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Auto-steer to fastest band</div>
              </div>
              <input
                type="checkbox"
                checked={form.smartConnectDualBand}
                onChange={(e) => setForm({ ...form, smartConnectDualBand: e.target.checked })}
                className="h-4 w-4 accent-blue-600"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3.5">
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">Hide Network SSID</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Conceal from nearby scans</div>
              </div>
              <input
                type="checkbox"
                checked={form.hideSsid}
                onChange={(e) => setForm({ ...form, hideSsid: e.target.checked })}
                className="h-4 w-4 accent-blue-600"
              />
            </label>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={savingMain}
              className="flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff5500] to-[#ff7b00] px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-orange-600/25 transition hover:opacity-95 disabled:opacity-60"
            >
              {savingMain && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Wi-Fi Settings
            </button>
          </div>
        </form>

        {/* Right Column: Guest Wi-Fi + Quick QR Share */}
        <div className="lg:col-span-5 space-y-6">
          {/* Guest Wi-Fi Card */}
          <form
            onSubmit={handleSaveGuest}
            className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Guest Wi-Fi Network
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Isolated visitor access ({guestForm.connectedGuests} active)
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={guestForm.enabled}
                onClick={() => setGuestForm({ ...guestForm, enabled: !guestForm.enabled })}
                className={[
                  'relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors',
                  guestForm.enabled ? 'bg-orange-600 dark:bg-orange-500' : 'bg-slate-300 dark:bg-slate-700',
                ].join(' ')}
              >
                <span
                  className={[
                    'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
                    guestForm.enabled ? 'translate-x-6' : 'translate-x-1',
                  ].join(' ')}
                />
              </button>
            </div>

            <div className={!guestForm.enabled ? 'opacity-50 pointer-events-none space-y-4' : 'space-y-4'}>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Guest SSID
                </label>
                <input
                  type="text"
                  value={guestForm.ssid}
                  onChange={(e) => setGuestForm({ ...guestForm, ssid: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Guest Password
                </label>
                <div className="relative">
                  <input
                    type={showGuestPass ? 'text' : 'password'}
                    value={guestForm.password}
                    onChange={(e) => setGuestForm({ ...guestForm, password: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 pr-10 pl-3.5 text-sm font-mono-num text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowGuestPass((p) => !p)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label="Toggle guest password visibility"
                  >
                    {showGuestPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Speed Limit Slider */}
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Bandwidth Speed Limit</span>
                  <span className="font-bold text-blue-600 dark:text-cyan-400 font-mono-num">
                    {guestForm.speedLimitMbps} Mbps
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={50}
                  step={5}
                  value={guestForm.speedLimitMbps}
                  onChange={(e) => setGuestForm({ ...guestForm, speedLimitMbps: Number(e.target.value) })}
                  className="w-full accent-blue-600"
                />
                <div className="flex justify-between text-[10px] text-slate-400 font-mono-num">
                  <span>5 Mbps</span>
                  <span>25 Mbps</span>
                  <span>50 Mbps</span>
                </div>
              </div>

              {/* Time Limit */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Guest Access Duration Limit
                </label>
                <select
                  value={guestForm.timeLimit}
                  onChange={(e) => setGuestForm({ ...guestForm, timeLimit: e.target.value as GuestTimeLimit })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                >
                  <option value="2 Hours">2 Hours (Auto-Expire)</option>
                  <option value="4 Hours">4 Hours (Recommended)</option>
                  <option value="8 Hours">8 Hours (Day Pass)</option>
                  <option value="24 Hours">24 Hours</option>
                  <option value="Unlimited">Unlimited</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingGuest}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0b162c] dark:bg-orange-500 py-2.5 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-60"
            >
              {savingGuest && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Apply Guest Network Policy
            </button>
          </form>

          {/* Wi-Fi Quick Share Card */}
          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-gradient-to-br from-slate-900 to-[#0d244d] p-5 text-white shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-950">
                  <QrCode className="h-7 w-7" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-cyan-300">Instant Wi-Fi Share</div>
                  <div className="font-display text-sm font-bold">{form.ssid}</div>
                  <div className="text-[11px] text-slate-300 font-mono-num">{form.securityMode}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyShareString}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/25"
              >
                {copiedQr ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedQr ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
