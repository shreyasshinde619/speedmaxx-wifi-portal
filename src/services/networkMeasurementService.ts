export interface DnsProbeResult {
  provider: string;
  endpoint: string;
  latencyMs: number | null;
  status: 'ok' | 'unreachable';
}

export interface LiveBandwidthResult {
  downloadMbps: number;
  uploadMbps: number;
  pingMs: number;
  jitterMs: number;
  dnsCloudflareMs: number | null;
  dnsGoogleMs: number | null;
  source: 'live-network' | 'simulated-fallback';
}

/**
 * Measures real DNS-over-HTTPS query round-trip latency from the user's Wi-Fi connection.
 */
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

/**
 * Measures real ping & jitter over HTTPS using small uncached edge requests.
 */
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
      await fetch(`https://speed.cloudflare.com/__down?bytes=0&t=${Date.now()}_${i}`, {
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

/**
 * Streams real bytes from Cloudflare's edge speed-test endpoint to measure actual Wi-Fi download Mbps.
 */
export async function measureLiveDownloadMbps(
  onProgress: (currentMbps: number, progressRatio: number) => void,
  signal?: AbortSignal
): Promise<{ mbps: number; isLive: boolean }> {
  const bytesToFetch = 8_000_000; // 8 MB real payload for accurate multi-second measurement
  try {
    const start = performance.now();
    const response = await fetch(
      `https://speed.cloudflare.com/__down?bytes=${bytesToFetch}&t=${Date.now()}`,
      { cache: 'no-store', signal }
    );
    if (!response.ok || !response.body) {
      throw new Error('Stream unavailable');
    }

    const reader = response.body.getReader();
    let receivedBytes = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        receivedBytes += value.byteLength;
        const elapsedSec = Math.max(0.05, (performance.now() - start) / 1000);
        const mbps = Number(((receivedBytes * 8) / (elapsedSec * 1_000_000)).toFixed(1));
        onProgress(mbps, Math.min(1, receivedBytes / bytesToFetch));
      }
    }

    const totalSec = Math.max(0.05, (performance.now() - start) / 1000);
    const finalMbps = Number(((receivedBytes * 8) / (totalSec * 1_000_000)).toFixed(1));
    return { mbps: Math.max(0.1, finalMbps), isLive: true };
  } catch {
    return { mbps: 0, isLive: false };
  }
}

/**
 * Sends a real payload to Cloudflare's speed-test upload endpoint to measure actual Wi-Fi upload Mbps.
 */
export async function measureLiveUploadMbps(
  onProgress: (currentMbps: number, progressRatio: number) => void,
  signal?: AbortSignal
): Promise<{ mbps: number; isLive: boolean }> {
  const chunkSizes = [500_000, 1_500_000, 2_000_000];
  let totalBytes = 0;
  const overallStart = performance.now();

  try {
    for (let i = 0; i < chunkSizes.length; i++) {
      const payload = new Uint8Array(chunkSizes[i]);
      await fetch(`https://speed.cloudflare.com/__up?t=${Date.now()}_${i}`, {
        method: 'POST',
        body: payload,
        cache: 'no-store',
        signal,
      });
      totalBytes += chunkSizes[i];
      const elapsedSec = Math.max(0.05, (performance.now() - overallStart) / 1000);
      const currentMbps = Number(((totalBytes * 8) / (elapsedSec * 1_000_000)).toFixed(1));
      onProgress(currentMbps, (i + 1) / chunkSizes.length);
    }
    const finalSec = Math.max(0.05, (performance.now() - overallStart) / 1000);
    const finalMbps = Number(((totalBytes * 8) / (finalSec * 1_000_000)).toFixed(1));
    return { mbps: Math.max(0.1, finalMbps), isLive: true };
  } catch {
    return { mbps: 0, isLive: false };
  }
}

/**
 * Reads browser Network Information API if supported (Chromium/Android/Edge).
 */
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
