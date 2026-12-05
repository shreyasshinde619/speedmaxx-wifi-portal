import React, { useState } from 'react';
import { CheckCircle2, KeyRound, Loader2, ShieldCheck, Smartphone, X } from 'lucide-react';
import { portalService } from '../../services/portalService';
import type { OtpDispatchInfo } from '../../types/portal';

interface ResetCredentialsModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultIdentifier?: string;
  onWifiPasswordUpdated?: (newPassword: string) => void;
  onSuccessToast: (title: string, description?: string) => void;
}

export const ResetCredentialsModal: React.FC<ResetCredentialsModalProps> = ({
  isOpen,
  onClose,
  defaultIdentifier = '9823365252',
  onWifiPasswordUpdated,
  onSuccessToast,
}) => {
  const [step, setStep] = useState<'request' | 'verify' | 'done'>('request');
  const [identifier, setIdentifier] = useState(defaultIdentifier);
  const [target, setTarget] = useState<'wifi' | 'portal'>('wifi');
  const [dispatchInfo, setDispatchInfo] = useState<OtpDispatchInfo | null>(null);
  const [otp, setOtp] = useState('');
  const [newSecret, setNewSecret] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultMessage, setResultMessage] = useState('');

  if (!isOpen) return null;

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const info = await portalService.sendOtp(identifier);
      setDispatchInfo(info);
      setStep('verify');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchInfo) return;
    setError(null);
    setLoading(true);
    try {
      const res = await portalService.resetWifiOrPortalCredentials({
        targetPhone: dispatchInfo.targetPhone,
        otp,
        target,
        newSecret,
      });
      if (target === 'wifi') {
        onWifiPasswordUpdated?.(newSecret);
      }
      setResultMessage(res.message);
      setStep('done');
      onSuccessToast('Credentials Reset', res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetAndClose = () => {
    setStep('request');
    setOtp('');
    setNewSecret('');
    setDispatchInfo(null);
    setError(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
        <button
          type="button"
          onClick={handleResetAndClose}
          className="absolute top-4 right-4 rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-500/15 text-orange-600 dark:text-orange-400">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Forgot / Reset Credentials
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Recover your Speedmaxx Shirdi Portal or Router Wi-Fi Password
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {step === 'request' && (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                What would you like to reset?
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTarget('wifi')}
                  className={[
                    'rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all',
                    target === 'wifi'
                      ? 'border-orange-600 bg-orange-500/10 text-orange-700 dark:border-orange-400 dark:text-orange-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400',
                  ].join(' ')}
                >
                  Router Wi-Fi Password
                </button>
                <button
                  type="button"
                  onClick={() => setTarget('portal')}
                  className={[
                    'rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all',
                    target === 'portal'
                      ? 'border-orange-600 bg-orange-500/10 text-orange-700 dark:border-orange-400 dark:text-orange-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400',
                  ].join(' ')}
                >
                  Portal Login Password
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Mobile Number or Subscriber ID
              </label>
              <div className="relative">
                <Smartphone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="e.g. 9823365252 or SMX-SHD-1042"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 py-2.5 pr-4 pl-10 text-sm text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff5500] to-[#ff7b00] py-2.5 text-sm font-semibold text-white shadow-lg shadow-orange-600/25 transition hover:opacity-95 disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Send Verification OTP
            </button>
          </form>
        )}

        {step === 'verify' && dispatchInfo && (
          <form onSubmit={handleConfirmReset} className="space-y-4">
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/30 px-3.5 py-2.5 text-xs space-y-1">
              <div className="font-semibold text-emerald-800 dark:text-emerald-300">
                SMS sent to +91 {dispatchInfo.targetPhone}
              </div>
              <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-200">
                <span>
                  Demo SMS OTP: <strong className="font-mono-num">{dispatchInfo.otpCode}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setOtp(dispatchInfo.otpCode)}
                  className="font-semibold text-orange-600 dark:text-orange-400 underline"
                >
                  Auto-fill
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                6-Digit Verification OTP
              </label>
              <input
                type="text"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit OTP"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-sm font-mono-num tracking-widest text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                New {target === 'wifi' ? 'Wi-Fi Password' : 'Portal Password'} (min 8 chars)
              </label>
              <input
                type="text"
                value={newSecret}
                onChange={(e) => setNewSecret(e.target.value)}
                placeholder="Enter strong password"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep('request')}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff5500] to-[#ff7b00] py-2.5 text-sm font-semibold text-white shadow-lg shadow-orange-600/25 hover:opacity-95 disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Verify & Reset
              </button>
            </div>
          </form>
        )}

        {step === 'done' && (
          <div className="space-y-4 text-center py-2">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <h4 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Credentials Updated
              </h4>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{resultMessage}</p>
            </div>
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              Synced with Shirdi GPON ACS Provisioning
            </div>
            <button
              type="button"
              onClick={handleResetAndClose}
              className="w-full rounded-xl bg-gradient-to-r from-[#ff5500] to-[#ff7b00] py-2.5 text-sm font-semibold text-white hover:opacity-95"
            >
              Return to Sign In
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
