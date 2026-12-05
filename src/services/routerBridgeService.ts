import type { ConnectedDevice } from '../types/portal';

export interface RouterBridgeStatus {
  source: 'live-bridge' | 'sample-router';
  endpoint: string;
  lastSyncedAt: string;
  message: string;
}

export const DEFAULT_ROUTER_BRIDGE_URL = 'http://localhost:8787/api/devices';
const BRIDGE_URL_STORAGE_KEY = 'speedmaxx_router_bridge_url';

export function getSavedRouterBridgeUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_ROUTER_BRIDGE_URL;
  return localStorage.getItem(BRIDGE_URL_STORAGE_KEY) || DEFAULT_ROUTER_BRIDGE_URL;
}

export function saveRouterBridgeUrl(url: string): void {
  localStorage.setItem(BRIDGE_URL_STORAGE_KEY, url.trim() || DEFAULT_ROUTER_BRIDGE_URL);
}

/**
 * Attempts to fetch real connected LAN/Wi-Fi devices and per-device traffic
 * from a local Router Bridge or ISP TR-069 ACS API.
 */
export async function fetchLiveRouterDevices(endpointUrl: string): Promise<{
  devices: ConnectedDevice[];
  status: RouterBridgeStatus;
} | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 2200);
  try {
    const res = await fetch(endpointUrl, { cache: 'no-store', signal: controller.signal });
    if (!res.ok) return null;
    const data = (await res.json()) as { devices?: ConnectedDevice[]; gatewayIp?: string };
    if (!Array.isArray(data.devices)) return null;
    return {
      devices: data.devices,
      status: {
        source: 'live-bridge',
        endpoint: endpointUrl,
        lastSyncedAt: new Date().toLocaleTimeString(),
        message: `Live LAN data synced from ${endpointUrl} (${data.devices.length} devices detected).`,
      },
    };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Returns truthful info about the current browser device running this portal.
 */
export function getCurrentBrowserDeviceSummary(): {
  label: string;
  platform: string;
  online: boolean;
} {
  const ua = navigator.userAgent;
  let label = 'Current Browser Device';
  if (/iPhone/i.test(ua)) label = 'This iPhone';
  else if (/Android/i.test(ua)) label = 'This Android Phone';
  else if (/Mac OS/i.test(ua)) label = 'This Mac';
  else if (/Windows/i.test(ua)) label = 'This Windows PC';
  else if (/Linux/i.test(ua)) label = 'This Linux Device';

  return {
    label,
    platform: navigator.platform || 'Web Browser',
    online: navigator.onLine,
  };
}
