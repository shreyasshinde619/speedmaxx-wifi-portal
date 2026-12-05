import React, { useState } from 'react';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  Loader2,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tv,
  Wallet,
  Wifi,
} from 'lucide-react';
import { SPEEDMAXX_SUPPORT_INFO } from '../../data/mockPortalData';
import type { PlanInfo, SubscriberProfile } from '../../types/portal';

type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'wallet';

interface PaymentCheckoutViewProps {
  subscriber: SubscriberProfile;
  plans: PlanInfo[];
  selectedPlanId: string;
  onSelectPlanId: (planId: string) => void;
  onCompletePayment: (planId: string, paymentLabel: string) => Promise<void>;
  onBackToDashboard: () => void;
}

const POPULAR_BANKS = [
  'State Bank of India (SBI)',
  'HDFC Bank',
  'ICICI Bank',
  'Axis Bank',
  'Bank of Maharashtra',
  'Kotak Mahindra Bank',
];

const UPI_APPS = ['Google Pay', 'PhonePe', 'Paytm', 'BHIM UPI'];

const WALLETS = ['Amazon Pay', 'PhonePe Wallet', 'MobiKwik', 'Freecharge'];

export const PaymentCheckoutView: React.FC<PaymentCheckoutViewProps> = ({
  subscriber,
  plans,
  selectedPlanId,
  onSelectPlanId,
  onCompletePayment,
  onBackToDashboard,
}) => {
  const [method, setMethod] = useState<PaymentMethod>('upi');

  // UPI state
  const [upiMode, setUpiMode] = useState<'id' | 'qr'>('id');
  const [selectedUpiApp, setSelectedUpiApp] = useState(UPI_APPS[0]);
  const [upiId, setUpiId] = useState(`${subscriber.mobile}@okaxis`);

  // Card state
  const [cardNumber, setCardNumber] = useState('');
  const [cardName, setCardName] = useState(subscriber.fullName);
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');

  // Netbanking / Bank Account state
  const [selectedBank, setSelectedBank] = useState(POPULAR_BANKS[0]);
  const [bankAccountLast4, setBankAccountLast4] = useState('');

  // Wallet state
  const [selectedWallet, setSelectedWallet] = useState(WALLETS[0]);

  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    txnId: string;
    methodLabel: string;
    amount: number;
    planName: string;
    paidAt: string;
  } | null>(null);

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) ?? subscriber.plan;
  const baseAmount = Number((selectedPlan.monthlyPrice / 1.18).toFixed(2));
  const gstAmount = Number((selectedPlan.monthlyPrice - baseAmount).toFixed(2));

  const formatCardInput = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(.{4})/g, '$1 ').trim();
  };

  const formatExpiryInput = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 4);
    if (digits.length <= 2) return digits;
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  };

  const handlePayNow = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    let methodLabel = '';
    if (method === 'upi') {
      if (upiMode === 'id' && !upiId.includes('@')) {
        setError('Please enter a valid UPI ID (e.g., mobile@okicici or name@ybl).');
        return;
      }
      methodLabel = upiMode === 'qr' ? `UPI QR (${selectedUpiApp})` : `UPI (${upiId})`;
    } else if (method === 'card') {
      const digits = cardNumber.replace(/\D/g, '');
      if (digits.length < 12) {
        setError('Please enter a valid 16-digit Debit or Credit Card number.');
        return;
      }
      if (cardExpiry.length < 5 || cardCvv.length < 3) {
        setError('Please enter valid Card Expiry (MM/YY) and 3-digit CVV.');
        return;
      }
      methodLabel = `Card •••• ${digits.slice(-4)}`;
    } else if (method === 'netbanking') {
      methodLabel = bankAccountLast4
        ? `${selectedBank} (A/C ••${bankAccountLast4})`
        : `Net Banking — ${selectedBank}`;
    } else {
      methodLabel = `Wallet — ${selectedWallet}`;
    }

    setProcessing(true);
    try {
      await onCompletePayment(selectedPlan.id, methodLabel);
      setReceipt({
        txnId: `SMX-PAY-${Math.floor(10000000 + Math.random() * 89999999)}`,
        methodLabel,
        amount: selectedPlan.monthlyPrice,
        planName: selectedPlan.name,
        paidAt: new Date().toLocaleString('en-IN'),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment could not be completed.');
    } finally {
      setProcessing(false);
    }
  };

  if (receipt) {
    return (
      <div className="mx-auto max-w-2xl rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xl">
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
            <CheckCircle2 className="h-10 w-10" />
          </div>
          <span className="mt-3 inline-block rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
            JioPay-Style Instant Activation Complete
          </span>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Payment Successful • ₹{receipt.amount}
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Your Speedmaxx plan <strong>{receipt.planName}</strong> is now active for{' '}
            <strong className="font-mono-num">{subscriber.subscriberId}</strong>.
          </p>
        </div>

        <div className="mt-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-4 space-y-2.5 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-500 dark:text-slate-400">Transaction ID</span>
            <span className="font-mono-num font-bold text-slate-900 dark:text-white">{receipt.txnId}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500 dark:text-slate-400">Payment Mode</span>
            <span className="font-semibold text-slate-900 dark:text-white">{receipt.methodLabel}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500 dark:text-slate-400">Subscriber</span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {subscriber.fullName} ({subscriber.mobile})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500 dark:text-slate-400">Date & Time</span>
            <span className="font-mono-num text-slate-800 dark:text-slate-200">{receipt.paidAt}</span>
          </div>
          <div className="flex justify-between border-t border-slate-200 dark:border-slate-700 pt-2">
            <span className="font-bold text-slate-800 dark:text-slate-200">Amount Paid (incl. 18% GST)</span>
            <span className="font-mono-num text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
              ₹{receipt.amount}.00
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            Print / Save GST Receipt
          </button>
          <button
            type="button"
            onClick={onBackToDashboard}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff5500] to-[#ff7b00] py-2.5 text-xs font-bold text-white shadow-lg shadow-orange-600/25 hover:opacity-95"
          >
            Back to Wi-Fi Hub
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Checkout Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToDashboard}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-orange-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Wi-Fi Hub
        </button>

        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
          <Lock className="h-3.5 w-3.5" />
          256-bit Encrypted Speedmaxx Checkout • {SPEEDMAXX_SUPPORT_INFO.website}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: JioFiber-style Payment Methods */}
        <form
          onSubmit={handlePayNow}
          className="lg:col-span-7 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5"
        >
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400">
              Speedmaxx Pay • Recharge & Plan Change
            </span>
            <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
              Choose Payment Method
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Instant plan activation synced with your Speedmaxx Shirdi account and router.
            </p>
          </div>

          {/* Method Selector Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { id: 'upi', label: 'UPI / QR', icon: Smartphone },
                { id: 'card', label: 'Card', icon: CreditCard },
                { id: 'netbanking', label: 'Bank / NetBank', icon: Building2 },
                { id: 'wallet', label: 'Wallets', icon: Wallet },
              ] as { id: PaymentMethod; label: string; icon: React.ComponentType<{ className?: string }> }[]
            ).map((opt) => {
              const Icon = opt.icon;
              const active = method === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setMethod(opt.id);
                    setError(null);
                  }}
                  className={[
                    'flex flex-col items-center justify-center gap-1.5 rounded-2xl border p-3 text-xs font-bold transition',
                    active
                      ? 'border-orange-600 bg-orange-500/10 text-orange-700 dark:border-orange-400 dark:text-orange-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-orange-300',
                  ].join(' ')}
                >
                  <Icon className="h-5 w-5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* Method Specific Form */}
          {method === 'upi' && (
            <div className="space-y-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 dark:text-white">Pay using any UPI App</span>
                <div className="inline-flex rounded-xl bg-white dark:bg-slate-900 p-0.5 border border-slate-200 dark:border-slate-700 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setUpiMode('id')}
                    className={`rounded-lg px-2.5 py-1 font-semibold ${upiMode === 'id' ? 'bg-orange-600 text-white' : 'text-slate-500'}`}
                  >
                    UPI ID
                  </button>
                  <button
                    type="button"
                    onClick={() => setUpiMode('qr')}
                    className={`rounded-lg px-2.5 py-1 font-semibold ${upiMode === 'qr' ? 'bg-orange-600 text-white' : 'text-slate-500'}`}
                  >
                    Scan QR
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {UPI_APPS.map((app) => (
                  <button
                    key={app}
                    type="button"
                    onClick={() => setSelectedUpiApp(app)}
                    className={[
                      'rounded-xl border px-2.5 py-2 text-xs font-semibold transition',
                      selectedUpiApp === app
                        ? 'border-orange-500 bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400 shadow-sm'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300',
                    ].join(' ')}
                  >
                    {app}
                  </button>
                ))}
              </div>

              {upiMode === 'id' ? (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Enter UPI ID / VPA ({selectedUpiApp})
                  </label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="9823365252@okicici"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm font-mono-num text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-orange-300 dark:border-orange-700 bg-white dark:bg-slate-900 p-5 text-center">
                  <QrCode className="h-24 w-24 text-slate-900 dark:text-white" />
                  <div className="mt-2 text-xs font-bold text-slate-900 dark:text-white">
                    Scan with {selectedUpiApp}
                  </div>
                  <div className="mt-0.5 text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                    Merchant VPA: speedmaxxshirdi@icici • ₹{selectedPlan.monthlyPrice}
                  </div>
                </div>
              )}
            </div>
          )}

          {method === 'card' && (
            <div className="space-y-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Card Number (Visa / Mastercard / RuPay)
                </label>
                <input
                  type="text"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(formatCardInput(e.target.value))}
                  placeholder="4532 1800 9241 4410"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm font-mono-num text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Name on Card
                </label>
                <input
                  type="text"
                  value={cardName}
                  onChange={(e) => setCardName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Valid Thru (MM/YY)
                  </label>
                  <input
                    type="text"
                    maxLength={5}
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(formatExpiryInput(e.target.value))}
                    placeholder="08/29"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm font-mono-num text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    CVV
                  </label>
                  <input
                    type="password"
                    maxLength={4}
                    value={cardCvv}
                    onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ''))}
                    placeholder="•••"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm font-mono-num text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {method === 'netbanking' && (
            <div className="space-y-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-4">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Select Your Bank Account / Net Banking
              </label>
              <div className="grid grid-cols-2 gap-2">
                {POPULAR_BANKS.map((bank) => (
                  <button
                    key={bank}
                    type="button"
                    onClick={() => setSelectedBank(bank)}
                    className={[
                      'rounded-xl border px-3 py-2 text-left text-xs font-semibold transition',
                      selectedBank === bank
                        ? 'border-orange-500 bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300',
                    ].join(' ')}
                  >
                    {bank}
                  </button>
                ))}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Account Last 4 Digits (Optional for e-Mandate / AutoPay)
                </label>
                <input
                  type="text"
                  maxLength={4}
                  value={bankAccountLast4}
                  onChange={(e) => setBankAccountLast4(e.target.value.replace(/\D/g, ''))}
                  placeholder="e.g. 4821"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          {method === 'wallet' && (
            <div className="space-y-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-4">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Choose Digital Wallet
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {WALLETS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setSelectedWallet(w)}
                    className={[
                      'rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition',
                      selectedWallet === w
                        ? 'border-orange-500 bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300',
                    ].join(' ')}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={processing}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff5500] to-[#ff7b00] py-3.5 text-sm font-bold text-white shadow-lg shadow-orange-600/25 transition hover:opacity-95 disabled:opacity-60"
          >
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Authorizing Payment...
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                Pay ₹{selectedPlan.monthlyPrice} Securely
              </>
            )}
          </button>
        </form>

        {/* Right: Order Summary & Plan Switcher */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                Order Summary
              </span>
              <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-mono-num font-bold text-slate-700 dark:text-slate-300">
                {subscriber.subscriberId}
              </span>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Selected Speedmaxx Fiber Plan
              </label>
              <select
                value={selectedPlan.id}
                onChange={(e) => onSelectPlanId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs font-bold text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.speedMbps >= 1000 ? '1 Gbps' : `${p.speedMbps} Mbps`} (₹{p.monthlyPrice})
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-2xl bg-[#081122] p-4 text-white space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-display text-base font-bold">{selectedPlan.name}</span>
                <span className="rounded-full bg-orange-500 px-2.5 py-0.5 text-[10px] font-bold">
                  {selectedPlan.speedMbps >= 1000 ? '1 Gbps' : `${selectedPlan.speedMbps} Mbps`}
                </span>
              </div>
              <div className="flex flex-wrap gap-3 text-[11px] text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <Wifi className="h-3.5 w-3.5 text-orange-400" />
                  {selectedPlan.dataLimitGb ? `${selectedPlan.dataLimitGb} GB FUP` : 'Unlimited Data'}
                </span>
                {selectedPlan.ottIncluded && (
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <Tv className="h-3.5 w-3.5" />
                    OTT + {selectedPlan.iptvChannels ?? 300}+ IPTV
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs">
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Subscriber</span>
                <span className="font-semibold text-slate-900 dark:text-white">{subscriber.fullName}</span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Validity</span>
                <span className="font-semibold text-slate-900 dark:text-white">{selectedPlan.validityDays} Days</span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Base Tariff</span>
                <span className="font-mono-num">₹{baseAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>GST (18% Included)</span>
                <span className="font-mono-num">₹{gstAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-100 dark:border-slate-800 pt-2.5 text-sm font-extrabold text-slate-900 dark:text-white">
                <span>Total Payable</span>
                <span className="font-mono-num text-orange-600 dark:text-orange-400">
                  ₹{selectedPlan.monthlyPrice}.00
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-orange-500/10 p-3 text-[11px] text-orange-800 dark:text-orange-300">
              <Sparkles className="h-4 w-4 shrink-0" />
              Payment gateway is simulated in demo mode — connect Razorpay / Cashfree / Paytm PG keys when deploying live.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
