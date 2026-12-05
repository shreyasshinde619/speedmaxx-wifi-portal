import React, { useState } from 'react';
import { ArrowRight, Check, Sparkles, Tv, Wifi, X } from 'lucide-react';
import type { PlanInfo } from '../../types/portal';

interface RechargeModalProps {
  isOpen: boolean;
  onClose: () => void;
  plans: PlanInfo[];
  currentPlan: PlanInfo;
  onProceedToPayment: (planId: string) => void;
}

export const RechargeModal: React.FC<RechargeModalProps> = ({
  isOpen,
  onClose,
  plans,
  currentPlan,
  onProceedToPayment,
}) => {
  const [selectedId, setSelectedId] = useState(currentPlan.id);

  if (!isOpen) return null;

  const selectedPlan = plans.find((p) => p.id === selectedId) ?? currentPlan;

  const handleProceed = () => {
    onClose();
    onProceedToPayment(selectedId);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close plan modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/15 px-3 py-1 text-xs font-semibold text-orange-700 dark:text-orange-300">
            <Sparkles className="h-3.5 w-3.5" />
            Speedmaxx Shirdi • Synced Admin Plan Catalog
          </span>
          <h3 className="mt-2 font-display text-xl font-bold text-slate-900 dark:text-white">
            Choose Your Speedmaxx Fiber Plan
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Renew your current {currentPlan.speedMbps} Mbps plan or upgrade instantly (live-synced with ISP Admin).
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {plans.map((plan) => {
            const isSelected = plan.id === selectedId;
            const isCurrent = plan.id === currentPlan.id;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => setSelectedId(plan.id)}
                className={[
                  'relative flex flex-col items-start rounded-2xl border p-4 text-left transition-all',
                  isSelected
                    ? 'border-orange-600 dark:border-orange-400 bg-orange-50/70 dark:bg-orange-950/25 ring-2 ring-orange-500/20'
                    : 'border-slate-200 dark:border-slate-800 hover:border-orange-300 dark:hover:border-slate-700',
                ].join(' ')}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="font-display text-lg font-extrabold text-slate-900 dark:text-white font-mono-num">
                    {plan.speedMbps >= 1000 ? '1 Gbps' : `${plan.speedMbps} Mbps`}
                  </span>
                  {(isCurrent || plan.badge) && (
                    <span className="rounded-full bg-[#0b162c] px-2.5 py-0.5 text-[10px] font-semibold text-orange-300">
                      {isCurrent ? 'Active Plan' : plan.badge}
                    </span>
                  )}
                </div>

                <div className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">{plan.name}</div>

                <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Wifi className="h-3 w-3 text-orange-500" />
                    {plan.dataLimitGb ? `${plan.dataLimitGb} GB FUP` : 'Unlimited Data'}
                  </span>
                  {plan.ottIncluded && (
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                      <Tv className="h-3 w-3" />
                      Free OTT + {plan.iptvChannels ?? 300}+ HD IPTV
                    </span>
                  )}
                </div>

                <div className="mt-3 flex w-full items-baseline justify-between border-t border-slate-200/70 dark:border-slate-800 pt-2.5">
                  <div>
                    <span className="font-display text-lg font-bold text-slate-900 dark:text-white font-mono-num">
                      ₹{plan.monthlyPrice}
                    </span>
                    <span className="text-[11px] text-slate-500"> / {plan.validityDays} days</span>
                  </div>
                  {isSelected && (
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-orange-600 text-white">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Selected Total (incl. GST)</div>
            <div className="font-display text-lg font-bold text-slate-900 dark:text-white font-mono-num">
              ₹{selectedPlan.monthlyPrice} • {selectedPlan.speedMbps >= 1000 ? '1 Gbps' : `${selectedPlan.speedMbps} Mbps`}
            </div>
          </div>
          <button
            type="button"
            onClick={handleProceed}
            className="flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff5500] to-[#ff7b00] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-orange-600/25 hover:opacity-95"
          >
            <span>
              {selectedPlan.id === currentPlan.id ? 'Proceed to Pay (Renew)' : 'Proceed to Payment Page'}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
