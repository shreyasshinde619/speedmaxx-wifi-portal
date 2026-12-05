import React, { useState } from 'react';
import { Headphones, Loader2, X } from 'lucide-react';
import { SPEEDMAXX_SUPPORT_INFO } from '../../data/mockPortalData';

interface SupportTicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitTicket: (payload: { category: string; subject: string; preferredSlot: string }) => Promise<void>;
}

export const SupportTicketModal: React.FC<SupportTicketModalProps> = ({
  isOpen,
  onClose,
  onSubmitTicket,
}) => {
  const [category, setCategory] = useState('Slow Speed / Wi-Fi Range');
  const [subject, setSubject] = useState('');
  const [preferredSlot, setPreferredSlot] = useState('Today, 4:00 PM – 7:00 PM');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) return;
    setLoading(true);
    try {
      await onSubmitTicket({ category, subject, preferredSlot });
      setSubject('');
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close support modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-600 dark:bg-cyan-400/15 dark:text-cyan-400">
            <Headphones className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Raise Shirdi Support Ticket
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Dispatched directly to Kankuri Road Field Engineers
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Issue Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            >
              <option>Slow Speed / Wi-Fi Range</option>
              <option>Red LOS / No Fiber Signal</option>
              <option>Router Replacement / Upgrade</option>
              <option>Billing / Plan & OTT Activation</option>
              <option>New Connection Shifting in Shirdi</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Describe Your Issue
            </label>
            <textarea
              rows={3}
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Seeing intermittent drops on 5 GHz near bedroom..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Preferred Engineer Visit / Callback Slot
            </label>
            <select
              value={preferredSlot}
              onChange={(e) => setPreferredSlot(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            >
              <option>Immediate Callback (Within 30 mins)</option>
              <option>Today, 4:00 PM – 7:00 PM</option>
              <option>Tomorrow Morning, 10:00 AM – 1:00 PM</option>
            </select>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-[11px] text-slate-500 dark:text-slate-400">
            Urgent outage? Call Kankuri Road Desk directly:{' '}
            <strong className="text-slate-800 dark:text-slate-200 font-mono-num">
              {SPEEDMAXX_SUPPORT_INFO.supportPhones.join(' / ')}
            </strong>
          </div>

          <button
            type="submit"
            disabled={loading || !subject.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-700 disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Submit Ticket
          </button>
        </form>
      </div>
    </div>
  );
};
