import React, { useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Database,
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Server,
  Sparkles,
  Tv,
  UserCheck,
  Users,
  Zap,
} from 'lucide-react';
import {
  AVAILABLE_PLANS,
  INITIAL_ADMIN_SUBSCRIBERS,
  SPEEDMAXX_SUPPORT_INFO,
} from '../../data/mockPortalData';
import {
  getSavedAiStudioApiKey,
  getSavedGeminiModel,
  saveAiStudioApiKey,
  saveGeminiModel,
  testAiStudioConnection,
  type GeminiModelId,
} from '../../services/googleAiStudioService';
import type { AdminDirectorySubscriber, PlanInfo } from '../../types/portal';

interface AdminSyncViewProps {
  plans: PlanInfo[];
  subscribers: AdminDirectorySubscriber[];
  activeSubscriberId: string;
  onSavePlans: (plans: PlanInfo[]) => void;
  onSaveSubscribers: (subscribers: AdminDirectorySubscriber[], selectSubscriberId?: string) => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', title: string, description?: string) => void;
}

export const AdminSyncView: React.FC<AdminSyncViewProps> = ({
  plans,
  subscribers,
  activeSubscriberId,
  onSavePlans,
  onSaveSubscribers,
  onNotify,
}) => {
  const [selectedSubId, setSelectedSubId] = useState(activeSubscriberId);
  const selectedSub =
    subscribers.find((s) => s.subscriberId === selectedSubId) ?? subscribers[0];

  const [subDraft, setSubDraft] = useState<AdminDirectorySubscriber>(selectedSub);

  // Add new plan state
  const [showAddPlan, setShowAddPlan] = useState(false);
  const [newPlanName, setNewPlanName] = useState('');
  const [newPlanSpeed, setNewPlanSpeed] = useState(150);
  const [newPlanPrice, setNewPlanPrice] = useState(699);
  const [newPlanLimit, setNewPlanLimit] = useState<string>('');
  const [newPlanOtt, setNewPlanOtt] = useState(false);

  // Google AI Studio configuration state
  const [aiKey, setAiKey] = useState(getSavedAiStudioApiKey);
  const [aiModel, setAiModel] = useState<GeminiModelId>(getSavedGeminiModel);
  const [testingAi, setTestingAi] = useState(false);

  const handleSaveAndTestAiStudio = async (e: React.FormEvent) => {
    e.preventDefault();
    saveAiStudioApiKey(aiKey);
    saveGeminiModel(aiModel);
    if (!aiKey.trim()) {
      onNotify('info', 'Google AI Studio Key Cleared', 'Set an API key anytime to enable Speedmaxx AI.');
      return;
    }
    setTestingAi(true);
    try {
      const res = await testAiStudioConnection(aiKey, aiModel);
      onNotify('success', 'Connected to Google AI Studio', `${aiModel}: "${res.reply}"`);
    } catch (err) {
      onNotify('error', 'AI Studio Connection Failed', err instanceof Error ? err.message : 'Check API key.');
    } finally {
      setTestingAi(false);
    }
  };

  const handleSelectSubscriber = (subId: string) => {
    setSelectedSubId(subId);
    const found = subscribers.find((s) => s.subscriberId === subId);
    if (found) setSubDraft(found);
  };

  const handleSyncSubscriber = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = subscribers.map((s) =>
      s.subscriberId === subDraft.subscriberId ? subDraft : s
    );
    onSaveSubscribers(updated, subDraft.subscriberId);
    const syncedPlan = plans.find((p) => p.id === subDraft.planId);
    onNotify(
      'success',
      'Synced to Subscriber Portal',
      `${subDraft.fullName} (${subDraft.subscriberId}) is now active on ${syncedPlan?.name ?? 'updated plan'}.`
    );
  };

  const handlePlanFieldChange = (
    planId: string,
    field: keyof PlanInfo,
    value: string | number | boolean | null
  ) => {
    const nextPlans = plans.map((p) => {
      if (p.id !== planId) return p;
      const updated = { ...p, [field]: value };
      if (field === 'speedMbps' && typeof value === 'number') {
        updated.uploadMbps = value;
      }
      return updated;
    });
    onSavePlans(nextPlans);
  };

  const handleAddPlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlanName.trim()) return;
    const newPlan: PlanInfo = {
      id: `plan-${Date.now()}`,
      name: newPlanName.trim(),
      speedMbps: Math.max(10, Number(newPlanSpeed)),
      uploadMbps: Math.max(10, Number(newPlanSpeed)),
      monthlyPrice: Math.max(199, Number(newPlanPrice)),
      dataLimitGb: newPlanLimit.trim() === '' ? null : Math.max(50, Number(newPlanLimit)),
      validityDays: 30,
      ottIncluded: newPlanOtt,
      iptvChannels: newPlanOtt ? 300 : undefined,
      badge: 'Admin Custom Plan',
    };
    onSavePlans([...plans, newPlan]);
    setNewPlanName('');
    setShowAddPlan(false);
    onNotify('success', 'New Plan Published', `"${newPlan.name}" synced to Customer Recharge & Admin.`);
  };

  const handleResetDefaults = () => {
    onSavePlans(AVAILABLE_PLANS);
    onSaveSubscribers(INITIAL_ADMIN_SUBSCRIBERS, INITIAL_ADMIN_SUBSCRIBERS[0].subscriberId);
    setSelectedSubId(INITIAL_ADMIN_SUBSCRIBERS[0].subscriberId);
    setSubDraft(INITIAL_ADMIN_SUBSCRIBERS[0]);
    onNotify('info', 'Admin Catalog Restored', 'Restored default Speedmaxx Shirdi plans and subscribers.');
  };

  return (
    <div className="space-y-6">
      {/* Host / ISP Control Plane Header */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#091224] via-[#111c33] to-[#1d1312] p-6 text-white shadow-xl">
        <div className="pointer-events-none absolute -top-24 right-8 h-60 w-60 rounded-full bg-orange-500/20 blur-3xl" />
        <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-orange-400/40 bg-orange-500/15 px-3 py-1 text-xs font-semibold text-orange-200">
              <Server className="h-3.5 w-3.5 text-orange-400" />
              ISP Host & Admin Provisioning Sync • {SPEEDMAXX_SUPPORT_INFO.website}
            </div>
            <h1 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold">
              Admin Plan & Subscriber Sync Console
            </h1>
            <p className="mt-1 max-w-2xl text-xs sm:text-sm text-slate-300">
              Changes made here simulate your ISP Billing / RADIUS / TR-069 backend and immediately sync to the Subscriber Dashboard, Recharge Catalog, and Speed Test target.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo Defaults
            </button>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Subscriber Provisioning & Active Session Sync */}
        <form
          onSubmit={handleSyncSubscriber}
          className="lg:col-span-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Subscriber Plan & Line Sync
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Switch active customer or push plan updates live
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
              <RefreshCw className="h-3 w-3" />
              Live Sync
            </span>
          </div>

          {/* Select Customer */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Select Shirdi Subscriber Account
            </label>
            <div className="grid gap-2 sm:grid-cols-3">
              {subscribers.map((sub) => {
                const isSelected = sub.subscriberId === subDraft.subscriberId;
                return (
                  <button
                    key={sub.subscriberId}
                    type="button"
                    onClick={() => handleSelectSubscriber(sub.subscriberId)}
                    className={[
                      'rounded-xl border p-2.5 text-left transition',
                      isSelected
                        ? 'border-orange-500 bg-orange-500/10 text-slate-900 dark:text-white ring-1 ring-orange-500/30'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-orange-300',
                    ].join(' ')}
                  >
                    <div className="truncate text-xs font-bold">{sub.fullName}</div>
                    <div className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400">
                      {sub.mobile}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Subscriber Name
              </label>
              <input
                type="text"
                value={subDraft.fullName}
                onChange={(e) => setSubDraft({ ...subDraft, fullName: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Registered Mobile (OTP Target)
              </label>
              <input
                type="text"
                value={subDraft.mobile}
                onChange={(e) => setSubDraft({ ...subDraft, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Assigned Plan from Admin Catalog */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Assigned Fiber Plan
              </label>
              <select
                value={subDraft.planId}
                onChange={(e) => setSubDraft({ ...subDraft, planId: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.speedMbps >= 1000 ? '1 Gbps' : `${p.speedMbps} Mbps`} • ₹{p.monthlyPrice})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Account Status
              </label>
              <select
                value={subDraft.accountStatus}
                onChange={(e) =>
                  setSubDraft({
                    ...subDraft,
                    accountStatus: e.target.value as AdminDirectorySubscriber['accountStatus'],
                  })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
              >
                <option value="Active">Active</option>
                <option value="Expiring Soon">Expiring Soon</option>
                <option value="Suspended">Suspended</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Data Used (GB)
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                value={subDraft.dataUsedGb}
                onChange={(e) => setSubDraft({ ...subDraft, dataUsedGb: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono-num text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Validity Left (Days)
              </label>
              <input
                type="number"
                min={0}
                max={365}
                value={subDraft.daysRemaining}
                onChange={(e) => setSubDraft({ ...subDraft, daysRemaining: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono-num text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Optical RX (dBm)
              </label>
              <input
                type="number"
                step="0.1"
                value={subDraft.opticalPowerDbm}
                onChange={(e) => setSubDraft({ ...subDraft, opticalPowerDbm: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono-num text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff5500] to-[#ff7b00] py-3 text-sm font-bold text-white shadow-lg shadow-orange-600/25 transition hover:opacity-95"
          >
            <CheckCircle2 className="h-4 w-4" />
            Sync Subscriber & Activate on Portal
          </button>
        </form>

        {/* Right: Master Plan Catalog Editor */}
        <div className="lg:col-span-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-orange-400 dark:bg-slate-800">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Master Plan Catalog ({plans.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Edits sync instantly to Recharge Modal & Speed Test
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowAddPlan((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500/15 px-3 py-2 text-xs font-bold text-orange-700 dark:text-orange-300 hover:bg-orange-500/25"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Plan
            </button>
          </div>

          {showAddPlan && (
            <form
              onSubmit={handleAddPlan}
              className="rounded-2xl border border-orange-200 dark:border-orange-900/50 bg-orange-50/50 dark:bg-orange-950/20 p-4 space-y-3"
            >
              <div className="text-xs font-bold text-orange-700 dark:text-orange-300">
                Create New Host Plan
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={newPlanName}
                  onChange={(e) => setNewPlanName(e.target.value)}
                  placeholder="Plan name (e.g. Shirdi Festive 150)"
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={10}
                    value={newPlanSpeed}
                    onChange={(e) => setNewPlanSpeed(Number(e.target.value))}
                    placeholder="Mbps"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono-num text-slate-900 dark:text-white"
                  />
                  <input
                    type="number"
                    min={199}
                    value={newPlanPrice}
                    onChange={(e) => setNewPlanPrice(Number(e.target.value))}
                    placeholder="₹ Price"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono-num text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="number"
                  value={newPlanLimit}
                  onChange={(e) => setNewPlanLimit(e.target.value)}
                  placeholder="FUP GB (blank = Unlimited)"
                  className="w-48 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                />
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={newPlanOtt}
                    onChange={(e) => setNewPlanOtt(e.target.checked)}
                    className="accent-orange-600"
                  />
                  Include OTT + IPTV
                </label>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-xl bg-orange-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-orange-700"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Plan
                </button>
              </div>
            </form>
          )}

          {/* Editable Plan List */}
          <div className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className="flex flex-col gap-2 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <Zap className="h-4 w-4 shrink-0 text-orange-500" />
                    <input
                      type="text"
                      value={plan.name}
                      onChange={(e) => handlePlanFieldChange(plan.id, 'name', e.target.value)}
                      className="w-full min-w-0 bg-transparent font-display text-sm font-bold text-slate-900 dark:text-white focus:outline-none border-b border-transparent focus:border-orange-500"
                    />
                  </div>
                  {plan.ottIncluded && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                      <Tv className="h-3 w-3" />
                      OTT + IPTV
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <label className="flex items-center justify-between rounded-xl bg-white dark:bg-slate-900 px-2.5 py-1.5 border border-slate-200/70 dark:border-slate-700">
                    <span className="text-[10px] text-slate-400">Mbps</span>
                    <input
                      type="number"
                      min={10}
                      value={plan.speedMbps}
                      onChange={(e) =>
                        handlePlanFieldChange(plan.id, 'speedMbps', Math.max(10, Number(e.target.value)))
                      }
                      className="w-16 text-right font-mono-num font-bold text-slate-900 dark:text-white bg-transparent focus:outline-none"
                    />
                  </label>

                  <label className="flex items-center justify-between rounded-xl bg-white dark:bg-slate-900 px-2.5 py-1.5 border border-slate-200/70 dark:border-slate-700">
                    <span className="text-[10px] text-slate-400">₹/mo</span>
                    <input
                      type="number"
                      min={100}
                      value={plan.monthlyPrice}
                      onChange={(e) =>
                        handlePlanFieldChange(plan.id, 'monthlyPrice', Math.max(100, Number(e.target.value)))
                      }
                      className="w-16 text-right font-mono-num font-bold text-slate-900 dark:text-white bg-transparent focus:outline-none"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => handlePlanFieldChange(plan.id, 'ottIncluded', !plan.ottIncluded)}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200/70 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-orange-400"
                  >
                    <Sparkles className="h-3 w-3 text-orange-500" />
                    {plan.ottIncluded ? 'OTT On' : 'No OTT'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 px-3 py-2 text-[11px] text-slate-500 dark:text-slate-400">
            <Users className="h-3.5 w-3.5 text-orange-500 shrink-0" />
            Ready for commercial ISP deployment at <strong className="text-slate-800 dark:text-slate-200">{SPEEDMAXX_SUPPORT_INFO.website}</strong>
          </div>
        </div>
      </div>

      {/* Google AI Studio Integration Card */}
      <form
        onSubmit={handleSaveAndTestAiStudio}
        className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Google AI Studio (Gemini API) Connection
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Powers the floating Speedmaxx AI Support Assistant with live router & plan telemetry
              </p>
            </div>
          </div>

          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 dark:text-orange-400 hover:underline"
          >
            Open Google AI Studio <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="grid gap-3 sm:grid-cols-12">
          <div className="sm:col-span-6">
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Google AI Studio API Key (or Render env <code className="font-mono-num">VITE_GEMINI_API_KEY</code>)
            </label>
            <input
              type="password"
              value={aiKey}
              onChange={(e) => setAiKey(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-xs font-mono-num text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Gemini Model
            </label>
            <select
              value={aiModel}
              onChange={(e) => setAiModel(e.target.value as GeminiModelId)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs font-semibold text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
            >
              <option value="gemini-2.5-flash">gemini-2.5-flash (Fast)</option>
              <option value="gemini-2.5-pro">gemini-2.5-pro (Advanced)</option>
            </select>
          </div>

          <div className="sm:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={testingAi}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff5500] to-[#ff7b00] py-2.5 text-xs font-bold text-white shadow-md hover:opacity-95 disabled:opacity-60"
            >
              {testingAi ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {testingAi ? 'Testing...' : 'Save & Test AI Studio'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
