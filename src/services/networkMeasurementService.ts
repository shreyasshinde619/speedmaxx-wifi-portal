export interface DnsProbeResult {
  provider: string;
  endpoint: string;
  latencyMs: number | null;
  status: 'ok' | 'unreachable';
}

export async function measureDnsLatency(
  provider: string,
  url: string
): Promise<DnsProbeResult> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 3500);
  try {
    const start = performance.now();
    await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/dns-json' },
      signal: controller.signal,
    });
    const elapsed = Math.max(1, Math.round(performance.now() - start));
    return { provider, endpoint: url, latencyMs: elapsed, status: 'ok' };
  } catch {
    return { provider, endpoint: url, latencyMs: null, status: 'unreachable' };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function runAllDnsProbes(): Promise<DnsProbeResult[]> {
  try {
    const res = await fetch('/api/diagnostics/dns', { cache: 'no-store' });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = (await res.json()) as { probes?: DnsProbeResult[] };
      if (Array.isArray(data.probes) && data.probes.length > 0) {
        return data.probes;
      }
    }
  } catch {
    // fallback to browser DoH probes
  }

  return Promise.all([
    measureDnsLatency(
      'Cloudflare DNS (1.1.1.1)',
      'https://cloudflare-dns.com/dns-query?name=speedmaxx.shirdi.com&type=A'
    ),
    measureDnsLatency(
      'Google DNS (8.8.8.8)',
      'https://dns.google/resolve?name=speedmaxx.shirdi.com&type=A'
    ),
  ]);
}

export async function measureLivePingAndJitter(): Promise<{
  pingMs: number;
  jitterMs: number;
  isLive: boolean;
}> {
  const samples: number[] = [];
  for (let i = 0; i < 4; i++) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 2500);
    try {
      const t0 = performance.now();
      await fetch(`/api/diagnostics/download?bytes=0&t=${Date.now()}_${i}`, {
        cache: 'no-store',
        signal: controller.signal,
      });
      samples.push(Math.max(1, Math.round(performance.now() - t0)));
    } catch {
      // ignore failed sample
    } finally {
      window.clearTimeout(timer);
    }
  }

  if (samples.length === 0) {
    return { pingMs: 12, jitterMs: 2.1, isLive: false };
  }

  const avg = Math.round(samples.reduce((a, b) => a + b, 0) / samples.length);
  const diffs = samples.slice(1).map((s, idx) => Math.abs(s - samples[idx]));
  const jitter =
    diffs.length > 0
      ? Number((diffs.reduce((a, b) => a + b, 0) / diffs.length).toFixed(1))
      : 1.2;

  return { pingMs: avg, jitterMs: jitter, isLive: true };
}

export async function measureLiveDownloadMbps(
  onProgress: (currentMbps: number, progressRatio: number) => void,
  signal?: AbortSignal
): Promise<{ mbps: number; isLive: boolean }> {
  const chunkSizes = [256_000, 512_000, 1_024_000];
  const baseTargets = ['/api/diagnostics/download', 'https://speed.cloudflare.com/__down'];

  for (const baseEndpoint of baseTargets) {
    let receivedBytes = 0;
    const start = performance.now();
    try {
      for (let i = 0; i < chunkSizes.length; i++) {
        const res = await fetch(`${baseEndpoint}?bytes=${chunkSizes[i]}&t=${Date.now()}_${i}`, {
          cache: 'no-store',
          signal,
        });
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || contentType.includes('text/html')) {
          throw new Error('Download stream unavailable');
        }
        const buf = await res.arrayBuffer();
        receivedBytes += buf.byteLength;
        const elapsedSec = Math.max(0.05, (performance.now() - start) / 1000);
        const currentMbps = Number(((receivedBytes * 8) / (elapsedSec * 1_000_000)).toFixed(1));
        onProgress(currentMbps, (i + 1) / chunkSizes.length);
      }
      const totalSec = Math.max(0.05, (performance.now() - start) / 1000);
      const finalMbps = Number(((receivedBytes * 8) / (totalSec * 1_000_000)).toFixed(1));
      return { mbps: Math.max(0.1, finalMbps), isLive: true };
    } catch {
      if (signal?.aborted) return { mbps: 0, isLive: false };
    }
  }
  return { mbps: 0, isLive: false };
}

export async function measureLiveUploadMbps(
  onProgress: (currentMbps: number, progressRatio: number) => void,
  signal?: AbortSignal
): Promise<{ mbps: number; isLive: boolean }> {
  const chunkSizes = [256_000, 512_000, 1_024_000];
  const endpoints = ['/api/diagnostics/upload', 'https://speed.cloudflare.com/__up'];

  for (const baseEndpoint of endpoints) {
    let totalBytes = 0;
    const overallStart = performance.now();
    try {
      for (let i = 0; i < chunkSizes.length; i++) {
        const payload = new Uint8Array(chunkSizes[i]);
        const res = await fetch(`${baseEndpoint}?t=${Date.now()}_${i}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/octet-stream' },
          body: payload,
          cache: 'no-store',
          signal,
        });
        if (!res.ok) throw new Error('Upload rejected');
        totalBytes += chunkSizes[i];
        const elapsedSec = Math.max(0.05, (performance.now() - overallStart) / 1000);
        const currentMbps = Number(((totalBytes * 8) / (elapsedSec * 1_000_000)).toFixed(1));
        onProgress(currentMbps, (i + 1) / chunkSizes.length);
      }
      const finalSec = Math.max(0.05, (performance.now() - overallStart) / 1000);
      const finalMbps = Number(((totalBytes * 8) / (finalSec * 1_000_000)).toFixed(1));
      return { mbps: Math.max(0.1, finalMbps), isLive: true };
    } catch {
      if (signal?.aborted) return { mbps: 0, isLive: false };
    }
  }
  return { mbps: 0, isLive: false };
}

export function getBrowserNetworkHint(): {
  effectiveType?: string;
  downlinkMbps?: number;
  rttMs?: number;
} {
  const nav = navigator as Navigator & {
    connection?: { effectiveType?: string; downlink?: number; rtt?: number };
  };
  if (!nav.connection) return {};
  return {
    effectiveType: nav.connection.effectiveType,
    downlinkMbps: nav.connection.downlink,
    rttMs: nav.connection.rtt,
  };
}
