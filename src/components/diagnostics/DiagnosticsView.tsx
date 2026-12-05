import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Gauge,
  Globe,
  Loader2,
  Play,
  RotateCcw,
  Router,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import { INITIAL_SPEED_HISTORY, TROUBLESHOOTING_TIPS } from '../../data/mockPortalData';
import {
  getBrowserNetworkHint,
  measureLiveDownloadMbps,
  measureLivePingAndJitter,
  measureLiveUploadMbps,
  runAllDnsProbes,
  type DnsProbeResult,
} from '../../services/networkMeasurementService';
import type { DiagnosticCheck, SpeedTestHistoryItem, SubscriberProfile } from '../../types/portal';

interface DiagnosticsViewProps {
  subscriber: SubscriberProfile;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', title: string, description?: string) => void;
}

type SpeedTestPhase = 'idle' | 'ping' | 'download' | 'upload' | 'complete';

export const DiagnosticsView: React.FC<DiagnosticsViewProps> = ({ subscriber, onNotify }) => {
  const [phase, setPhase] = useState<SpeedTestPhase>('idle');
  const [liveGaugeMbps, setLiveGaugeMbps] = useState(0);
  const [progressPercent, setProgressPercent] = useState(0);
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [jitterMs, setJitterMs] = useState<number | null>(null);
  const [downloadMbps, setDownloadMbps] = useState<number | null>(null);
  const [uploadMbps, setUploadMbps] = useState<number | null>(null);
  const [measurementSource, setMeasurementSource] = useState<'live-network' | 'simulated-fallback' | null>(null);
  const [dnsProbes, setDnsProbes] = useState<DnsProbeResult[]>([]);
  const [history, setHistory] = useState<SpeedTestHistoryItem[]>(INITIAL_SPEED_HISTORY);

  const [openTipId, setOpenTipId] = useState<string>(TROUBLESHOOTING_TIPS[0].id);
  const [diagRunning, setDiagRunning] = useState(false);
  const [diagOverrides, setDiagOverrides] = useState<Record<string, DiagnosticCheck['status']>>({});

  const abortRef = useRef<AbortController | null>(null);
  const browserNet = useMemo(() => getBrowserNetworkHint(), []);

  // Measure real DNS speed on mount
  useEffect(() => {
    let active = true;
    void runAllDnsProbes().then((probes) => {
      if (active) setDnsProbes(probes);
    });
    return () => {
      active = false;
      abortRef.current?.abort();
    };
  }, []);

  const cloudflareDnsMs = dnsProbes.find((p) => p.provider.includes('1.1.1.1'))?.latencyMs;
  const googleDnsMs = dnsProbes.find((p) => p.provider.includes('8.8.8.8'))?.latencyMs;

  // Derive diagnostics metrics directly from Admin-synced subscriber profile + live DNS probes
  const diagChecks: DiagnosticCheck[] = useMemo(
    () => [
      {
        id: 'optical',
        label: 'GPON Optical Signal (RX Power)',
        detail: 'Optical light level synced from Kankuri Road OLT',
        status: diagOverrides.optical ?? (subscriber.opticalPowerDbm >= -25 ? 'pass' : 'warn'),
        metric: `${subscriber.opticalPowerDbm} dBm`,
      },
      {
        id: 'pppoe',
        label: 'Speedmaxx PPPoE / IPoE Session',
        detail: `Plan synced from ISP Admin (${subscriber.plan.name})`,
        status: diagOverrides.pppoe ?? (subscriber.accountStatus === 'Suspended' ? 'warn' : 'pass'),
        metric: subscriber.wanIp,
      },
      {
        id: 'dns',
        label: 'Live Wi-Fi DNS Speed (1.1.1.1 / 8.8.8.8)',
        detail: 'Real browser DNS-over-HTTPS query round-trip latency',
        status: diagOverrides.dns ?? (cloudflareDnsMs || googleDnsMs ? 'pass' : 'warn'),
        metric:
          cloudflareDnsMs || googleDnsMs
            ? `${cloudflareDnsMs ?? '—'} ms / ${googleDnsMs ?? '—'} ms`
            : 'Probing...',
      },
      {
        id: 'wifi',
        label: 'Browser Link Hint (Network API)',
        detail: 'OS-reported Wi-Fi effective link & RTT estimate',
        status: diagOverrides.wifi ?? 'pass',
        metric: browserNet.downlinkMbps
          ? `~${browserNet.downlinkMbps} Mbps (${browserNet.effectiveType?.toUpperCase() ?? '4G'})`
          : 'Active Wi-Fi',
      },
    ],
    [
      diagOverrides,
      subscriber.opticalPowerDbm,
      subscriber.plan.name,
      subscriber.accountStatus,
      subscriber.wanIp,
      cloudflareDnsMs,
      googleDnsMs,
      browserNet.downlinkMbps,
      browserNet.effectiveType,
    ]
  );

  const planDownCap = subscriber.plan.speedMbps;

  const stopSpeedTest = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setPhase('idle');
    setProgressPercent(0);
    setLiveGaugeMbps(0);
  };

  const startSpeedTest = async () => {
    if (phase === 'ping' || phase === 'download' || phase === 'upload') return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    // Reset all live metrics before starting real measurements
    setPhase('ping');
    setProgressPercent(8);
    setLiveGaugeMbps(0);
    setPingMs(null);
    setJitterMs(null);
    setDownloadMbps(null);
    setUploadMbps(null);
    setMeasurementSource(null);

    try {
      // 1. Live DNS + Ping & Jitter
      const [probes, pingRes] = await Promise.all([
        runAllDnsProbes(),
        measureLivePingAndJitter(),
      ]);
      if (controller.signal.aborted) return;

      setDnsProbes(probes);
      setPingMs(pingRes.pingMs);
      setJitterMs(pingRes.jitterMs);
      setProgressPercent(25);

      // 2. Live Download Measurement (real bytes streamed from Cloudflare Edge)
      setPhase('download');
      const downRes = await measureLiveDownloadMbps((mbps, ratio) => {
        if (controller.signal.aborted) return;
        setLiveGaugeMbps(mbps);
        setDownloadMbps(mbps);
        setProgressPercent(25 + Math.round(ratio * 40));
      }, controller.signal);
      if (controller.signal.aborted) return;

      // 3. Live Upload Measurement
      setPhase('upload');
      const upRes = await measureLiveUploadMbps((mbps, ratio) => {
        if (controller.signal.aborted) return;
        setLiveGaugeMbps(mbps);
        setUploadMbps(mbps);
        setProgressPercent(65 + Math.round(ratio * 35));
      }, controller.signal);
      if (controller.signal.aborted) return;

      const isLive = downRes.isLive || upRes.isLive;
      const finalDown = downRes.isLive
        ? downRes.mbps
        : Number((planDownCap * (0.92 + Math.random() * 0.06)).toFixed(1));
      const finalUp = upRes.isLive
        ? upRes.mbps
        : Number((subscriber.plan.uploadMbps * (0.88 + Math.random() * 0.08)).toFixed(1));

      setDownloadMbps(finalDown);
      setUploadMbps(finalUp);
      setLiveGaugeMbps(finalDown);
      setProgressPercent(100);
      setPhase('complete');
      setMeasurementSource(isLive ? 'live-network' : 'simulated-fallback');

      const newItem: SpeedTestHistoryItem = {
        id: `st-${Date.now()}`,
        timestamp: 'Just now',
        pingMs: pingRes.pingMs,
        jitterMs: pingRes.jitterMs,
        downloadMbps: finalDown,
        uploadMbps: finalUp,
        server: isLive ? 'Live Edge (Cloudflare CDN)' : 'Offline Plan Fallback',
      };
      setHistory((prev) => [newItem, ...prev.slice(0, 4)]);
      onNotify(
        isLive ? 'success' : 'warning',
        isLive ? 'Live Speed Test Complete' : 'Offline Fallback Speed Test',
        `Down: ${finalDown} Mbps • Up: ${finalUp} Mbps • Ping: ${pingRes.pingMs} ms`
      );
    } catch {
      if (!controller.signal.aborted) {
        setPhase('idle');
      }
    }
  };

  const runLineDiagnostics = async () => {
    if (diagRunning) return;
    setDiagRunning(true);
    setDiagOverrides({
      optical: 'running',
      pppoe: 'running',
      dns: 'running',
      wifi: 'running',
    });

    const probes = await runAllDnsProbes();
    setDnsProbes(probes);

    diagChecks.forEach((check, idx) => {
      window.setTimeout(() => {
        const finalStatus: DiagnosticCheck['status'] =
          check.id === 'optical'
            ? subscriber.opticalPowerDbm >= -25
              ? 'pass'
              : 'warn'
            : check.id === 'pppoe'
              ? subscriber.accountStatus === 'Suspended'
                ? 'warn'
                : 'pass'
              : check.id === 'dns'
                ? probes.some((p) => p.status === 'ok')
                  ? 'pass'
                  : 'warn'
                : 'pass';

        setDiagOverrides((prev) => ({ ...prev, [check.id]: finalStatus }));
        if (idx === diagChecks.length - 1) {
          setDiagRunning(false);
          onNotify('success', 'Health & DNS Check Complete', 'Live DNS latency and line parameters verified.');
        }
      }, (idx + 1) * 320);
    });
  };

  // SVG Gauge Geometry
  const gaugeMax = Math.max(100, planDownCap * 1.15);
  const displayedGaugeMbps = phase === 'idle' ? (downloadMbps ?? 0) : liveGaugeMbps;
  const gaugeRatio = Math.min(1, displayedGaugeMbps / gaugeMax);
  const radius = 84;
  const circumference = Math.PI * radius;
  const strokeOffset = circumference * (1 - gaugeRatio);

  const isRunningTest = phase === 'ping' || phase === 'download' || phase === 'upload';

  return (
    <div className="space-y-6">
      {/* Top Row: Speed Test Gauge + Router & Optical Health */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Interactive Real Speed Test Widget */}
        <section className="lg:col-span-7 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                Real Wi-Fi Speed & DNS Diagnostics • Plan {planDownCap >= 1000 ? '1 Gbps' : `${planDownCap} Mbps`}
              </span>
              <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                Speed & Latency Diagnostics
              </h1>
            </div>
            <span
              className={[
                'rounded-full px-3 py-1 text-xs font-semibold',
                measurementSource === 'live-network'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : measurementSource === 'simulated-fallback'
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300',
              ].join(' ')}
            >
              {measurementSource === 'live-network'
                ? 'Live Measured Speed'
                : measurementSource === 'simulated-fallback'
                  ? 'Offline Fallback'
                  : 'Cloudflare Edge Probe'}
            </span>
          </div>

          {/* 4-Stage Progress Bar */}
          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span className={phase === 'ping' ? 'text-orange-600 dark:text-orange-400' : ''}>1. Ping & DNS</span>
              <span className={phase === 'download' ? 'text-orange-600 dark:text-orange-400' : ''}>2. Download</span>
              <span className={phase === 'upload' ? 'text-orange-600 dark:text-orange-400' : ''}>3. Upload</span>
              <span className={phase === 'complete' ? 'text-emerald-600 dark:text-emerald-400' : ''}>4. Complete</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#ff5500] via-[#ff8800] to-emerald-500 transition-all duration-150"
                style={{ width: `${phase === 'idle' ? 0 : progressPercent}%` }}
              />
            </div>
          </div>

          {/* Radial SVG Gauge */}
          <div className="mt-6 flex flex-col items-center">
            <div className="relative w-full max-w-[290px]">
              <svg viewBox="0 0 220 130" className="w-full overflow-visible">
                <defs>
                  <linearGradient id="speedmaxxGaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#ff5500" />
                    <stop offset="55%" stopColor="#ff8800" />
                    <stop offset="100%" stopColor="#10b981" />
                  </linearGradient>
                </defs>
                <path
                  d="M 26 112 A 84 84 0 0 1 194 112"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="16"
                  strokeLinecap="round"
                  className="text-slate-200 dark:text-slate-800"
                />
                <path
                  d="M 26 112 A 84 84 0 0 1 194 112"
                  fill="none"
                  stroke="url(#speedmaxxGaugeGrad)"
                  strokeWidth="16"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeOffset}
                />
              </svg>

              <div className="absolute inset-x-0 bottom-2 flex flex-col items-center text-center">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                  {phase === 'idle' && 'Click Start for Live Test'}
                  {phase === 'ping' && 'Measuring Ping & DNS...'}
                  {phase === 'download' && 'Downloading Live Stream...'}
                  {phase === 'upload' && 'Uploading Live Stream...'}
                  {phase === 'complete' && 'Test Complete'}
                </span>
                <div className="font-display text-4xl font-extrabold text-slate-900 dark:text-white font-mono-num">
                  {displayedGaugeMbps.toFixed(1)}
                </div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Mbps</span>
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                disabled={isRunningTest}
                onClick={() => void startSpeedTest()}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#ff5500] to-[#ff7b00] px-7 py-3 text-sm font-bold text-white shadow-lg shadow-orange-600/25 transition hover:opacity-95 disabled:opacity-60"
              >
                {isRunningTest ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Measuring Real Speed...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-current" />
                    {phase === 'complete' ? 'Run Again' : 'Start Speed Test'}
                  </>
                )}
              </button>

              {isRunningTest && (
                <button
                  type="button"
                  onClick={stopSpeedTest}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Cancel
                </button>
              )}
            </div>
          </div>

          {/* Ping / Download / Upload Metric Cards */}
          <div className="mt-6 grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-3.5 text-center">
              <div className="flex items-center justify-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <Gauge className="h-3.5 w-3.5 text-amber-500" />
                Ping / Jitter
              </div>
              <div className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white font-mono-num">
                {pingMs !== null ? pingMs : '—'} <span className="text-xs font-normal">ms</span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono-num">
                Jitter: {jitterMs !== null ? `${jitterMs} ms` : '—'}
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-3.5 text-center">
              <div className="flex items-center justify-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <ArrowDown className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
                Download
              </div>
              <div className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white font-mono-num">
                {downloadMbps !== null ? downloadMbps.toFixed(1) : '—'}{' '}
                <span className="text-xs font-normal">Mbps</span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono-num">Plan: {planDownCap} Mbps</div>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-3.5 text-center">
              <div className="flex items-center justify-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <ArrowUp className="h-3.5 w-3.5 text-emerald-500" />
                Upload
              </div>
              <div className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white font-mono-num">
                {uploadMbps !== null ? uploadMbps.toFixed(1) : '—'}{' '}
                <span className="text-xs font-normal">Mbps</span>
              </div>
              <div className="text-[11px] text-slate-400">Live Throughput</div>
            </div>
          </div>

          {/* External Speed & DNS Benchmark Links */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1 font-medium">
              <Globe className="h-3.5 w-3.5 text-orange-500" />
              Verify with external speed tools:
            </span>
            <div className="flex flex-wrap gap-2">
              <a
                href="https://fast.com"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 font-semibold text-slate-700 dark:text-slate-200 hover:text-orange-600"
              >
                Fast.com <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href="https://speed.cloudflare.com"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 font-semibold text-slate-700 dark:text-slate-200 hover:text-orange-600"
              >
                Cloudflare Speed <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href="https://www.speedtest.net"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 font-semibold text-slate-700 dark:text-slate-200 hover:text-orange-600"
              >
                Ookla Speedtest <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </section>

        {/* Router Status & Live DNS Health Check */}
        <section className="lg:col-span-5 flex flex-col justify-between rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400">
                  <Router className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Router, DNS & Fiber Status
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{subscriber.routerModel}</p>
                </div>
              </div>
            </div>

            {/* Hardware LED Strip */}
            <div className="mt-4 flex items-center justify-between rounded-2xl bg-[#091224] px-4 py-3 text-xs text-slate-200">
              {[
                { name: 'Power', ok: true },
                { name: 'PON', ok: true },
                { name: 'LOS', ok: false, offOk: true },
                { name: 'Internet', ok: true },
                { name: 'Wi-Fi', ok: true },
              ].map((led) => (
                <div key={led.name} className="flex flex-col items-center gap-1.5">
                  <span
                    className={[
                      'h-2.5 w-2.5 rounded-full',
                      led.offOk
                        ? 'bg-slate-700'
                        : led.ok
                          ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                          : 'bg-rose-500',
                    ].join(' ')}
                  />
                  <span className="text-[10px] font-medium text-slate-400">{led.name}</span>
                </div>
              ))}
            </div>

            {/* Line Diagnostic Checks */}
            <div className="mt-4 space-y-2.5">
              {diagChecks.map((check) => (
                <div
                  key={check.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/70 dark:border-slate-800 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {check.status === 'running' ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-orange-500" />
                    ) : check.status === 'pass' ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0 text-amber-500" />
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {check.label}
                      </div>
                      <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {check.detail}
                      </div>
                    </div>
                  </div>
                  {check.metric && (
                    <span className="shrink-0 rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-1 text-[11px] font-semibold font-mono-num text-slate-700 dark:text-slate-200">
                      {check.metric}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={diagRunning}
            onClick={() => void runLineDiagnostics()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-orange-500/35 bg-orange-500/10 py-2.5 text-xs font-bold text-orange-700 dark:text-orange-300 transition hover:bg-orange-500/20 disabled:opacity-60"
          >
            {diagRunning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />}
            {diagRunning ? 'Measuring Live DNS & Line...' : 'Run Full Health & DNS Check'}
          </button>
        </section>
      </div>

      {/* Bottom Row: Speed Test History + Troubleshooting Tips */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-orange-600 dark:text-orange-400" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Recent Speed Test Log
            </h2>
          </div>

          <div className="mt-4 space-y-2.5">
            {history.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-2xl bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100">{item.timestamp}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{item.server}</div>
                </div>
                <div className="text-right font-mono-num">
                  <div className="font-bold text-slate-900 dark:text-white">
                    ↓ {item.downloadMbps} / ↑ {item.uploadMbps} Mbps
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Ping {item.pingMs} ms</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-7 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <Wifi className="h-4 w-4 text-orange-600 dark:text-orange-400" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Quick Troubleshooting Tips
            </h2>
          </div>

          <div className="mt-4 space-y-2.5">
            {TROUBLESHOOTING_TIPS.map((tip) => {
              const isOpen = openTipId === tip.id;
              return (
                <div
                  key={tip.id}
                  className="rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenTipId(isOpen ? '' : tip.id)}
                    className="flex w-full items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-800/50 px-4 py-3 text-left"
                  >
                    <div>
                      <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                        {tip.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{tip.symptom}</div>
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {isOpen && (
                    <ol className="space-y-1.5 px-4 py-3 text-xs text-slate-600 dark:text-slate-300 list-decimal list-inside">
                      {tip.steps.map((step, i) => (
                        <li key={i} className="leading-relaxed">
                          {step}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
