import {
  AVAILABLE_PLANS,
  INITIAL_ADMIN_SUBSCRIBERS,
  INITIAL_SUBSCRIBER,
} from '../data/mockPortalData';
import type {
  AdminDirectorySubscriber,
  ConnectedDevice,
  GuestWifiConfig,
  PlanInfo,
  SubscriberProfile,
  SupportTicket,
  WifiConfig,
} from '../types/portal';

/**
 * Speedmaxx Full-Stack Portal Service Layer
 * -----------------------------------------
 * Communicates with the Express Backend API (`/api/*`) backed by `server/data/portal-db.json`,
 * with automatic offline/static fallback if the backend server is not reachable.
 */

const IPV4_REGEX =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

export const ADMIN_PLANS_STORAGE_KEY = 'speedmaxx_admin_plans_v1';
export const ADMIN_SUBSCRIBERS_STORAGE_KEY = 'speedmaxx_admin_subscribers_v1';
export const ACTIVE_SUBSCRIBER_ID_KEY = 'speedmaxx_active_subscriber_id_v1';
export const ADMIN_SYNC_EVENT = 'speedmaxx-admin-synced';

// Local fallback OTP map when running static-only without backend
const fallbackPendingOtps = new Map<
  string,
  { targetPhone: string; maskedPhone: string; subscriberName?: string; subscriberId?: string; otpCode: string; expiresAt: number }
>();

export function normalizeIndianPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) return digits;
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    return digits.slice(2);
  }
  return null;
}

export function formatMaskedPhone(tenDigits: string): string {
  return `+91 ${tenDigits.slice(0, 2)}XXX XX${tenDigits.slice(7)}`;
}

export function cleanRouterHost(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '');
}

export function loadSyncedPlans(): PlanInfo[] {
  if (typeof window === 'undefined') return AVAILABLE_PLANS;
  try {
    const raw = localStorage.getItem(ADMIN_PLANS_STORAGE_KEY);
    if (!raw) return AVAILABLE_PLANS;
    const parsed = JSON.parse(raw) as PlanInfo[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : AVAILABLE_PLANS;
  } catch {
    return AVAILABLE_PLANS;
  }
}

export function saveSyncedPlans(plans: PlanInfo[]): PlanInfo[] {
  localStorage.setItem(ADMIN_PLANS_STORAGE_KEY, JSON.stringify(plans));
  window.dispatchEvent(new Event(ADMIN_SYNC_EVENT));
  void apiRequest('/api/plans', { method: 'PUT', body: JSON.stringify({ plans }) }).catch(() => {});
  return plans;
}

export function loadSyncedSubscribers(): AdminDirectorySubscriber[] {
  if (typeof window === 'undefined') return INITIAL_ADMIN_SUBSCRIBERS;
  try {
    const raw = localStorage.getItem(ADMIN_SUBSCRIBERS_STORAGE_KEY);
    if (!raw) return INITIAL_ADMIN_SUBSCRIBERS;
    const parsed = JSON.parse(raw) as AdminDirectorySubscriber[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_ADMIN_SUBSCRIBERS;
  } catch {
    return INITIAL_ADMIN_SUBSCRIBERS;
  }
}

export function saveSyncedSubscribers(subs: AdminDirectorySubscriber[]): AdminDirectorySubscriber[] {
  localStorage.setItem(ADMIN_SUBSCRIBERS_STORAGE_KEY, JSON.stringify(subs));
  window.dispatchEvent(new Event(ADMIN_SYNC_EVENT));
  void apiRequest('/api/subscribers', {
    method: 'PUT',
    body: JSON.stringify({ subscribers: subs }),
  }).catch(() => {});
  return subs;
}

export function buildSubscriberProfile(
  record: AdminDirectorySubscriber,
  plans: PlanInfo[]
): SubscriberProfile {
  const matchedPlan = plans.find((p) => p.id === record.planId) ?? plans[0] ?? INITIAL_SUBSCRIBER.plan;
  return {
    subscriberId: record.subscriberId,
    fullName: record.fullName,
    mobile: record.mobile,
    email: record.email,
    installationAddress: record.installationAddress,
    area: record.area,
    accountStatus: record.accountStatus,
    plan: matchedPlan,
    dataUsedGb: record.dataUsedGb,
    daysRemaining: record.daysRemaining,
    validTill: record.validTill,
    autoPayEnabled: record.autoPayEnabled,
    lastInvoiceAmount: matchedPlan.monthlyPrice,
    lastInvoiceDate: INITIAL_SUBSCRIBER.lastInvoiceDate,
    routerModel: record.routerModel,
    routerSerial: record.routerSerial,
    wanIp: record.wanIp,
    gatewayIp: record.gatewayIp,
    uptime: INITIAL_SUBSCRIBER.uptime,
    opticalPowerDbm: record.opticalPowerDbm,
    signalStrengthPercent: record.signalStrengthPercent,
    connectionStatus: 'Online',
  };
}

class ApiHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
  });
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('Backend API unavailable');
  }
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new ApiHttpError(res.status, data.error || `Request failed (${res.status})`);
  }
  return data;
}

export interface BootstrapPayload {
  plans: PlanInfo[];
  subscribers: AdminDirectorySubscriber[];
  devices: ConnectedDevice[];
  wifiConfig: WifiConfig;
  guestWifiConfig: GuestWifiConfig;
  tickets: SupportTicket[];
}

export const portalService = {
  async fetchBootstrap(): Promise<BootstrapPayload | null> {
    try {
      const data = await apiRequest<BootstrapPayload>('/api/bootstrap');
      localStorage.setItem(ADMIN_PLANS_STORAGE_KEY, JSON.stringify(data.plans));
      localStorage.setItem(ADMIN_SUBSCRIBERS_STORAGE_KEY, JSON.stringify(data.subscribers));
      return data;
    } catch {
      return null;
    }
  },

  async loginWithRouterIp(payload: {
    routerIp: string;
    wifiPassword: string;
    wifiSsid?: string;
  }): Promise<{ authenticated: boolean; routerIp: string; wifiPassword: string; wifiSsid?: string }> {
    try {
      return await apiRequest('/api/auth/router-login', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      const cleanedIp = cleanRouterHost(payload.routerIp);
      if (!IPV4_REGEX.test(cleanedIp)) {
        throw new Error('Enter a valid Router IP address (e.g., 192.168.1.1 or 192.168.0.1).');
      }
      if (!payload.wifiPassword || payload.wifiPassword.length < 6) {
        throw new Error('Please enter your Wi-Fi password (at least 6 characters).');
      }
      return {
        authenticated: true,
        routerIp: cleanedIp,
        wifiPassword: payload.wifiPassword,
        wifiSsid: payload.wifiSsid?.trim() || undefined,
      };
    }
  },

  async sendOtp(identifier: string) {
    try {
      return await apiRequest<{
        targetPhone: string;
        maskedPhone: string;
        subscriberName?: string;
        subscriberId?: string;
        otpCode: string;
        expiresAt: number;
      }>('/api/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ identifier }),
      });
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      const cleaned = identifier.trim();
      const directory = loadSyncedSubscribers();
      const normalizedPhone = normalizeIndianPhone(cleaned);
      let targetPhone = normalizedPhone;
      let matchedSubscriber: AdminDirectorySubscriber | undefined;
      if (normalizedPhone) {
        matchedSubscriber = directory.find((s) => s.mobile === normalizedPhone);
      } else {
        matchedSubscriber = directory.find(
          (s) => s.subscriberId.toLowerCase() === cleaned.toLowerCase()
        );
        if (matchedSubscriber) targetPhone = matchedSubscriber.mobile;
      }
      if (!targetPhone) {
        throw new Error('Enter a valid 10-digit Indian mobile number or Subscriber ID.');
      }
      const otpCode = String(Math.floor(100000 + Math.random() * 900000));
      const dispatchInfo = {
        targetPhone,
        maskedPhone: formatMaskedPhone(targetPhone),
        subscriberName: matchedSubscriber?.fullName,
        subscriberId: matchedSubscriber?.subscriberId,
        otpCode,
        expiresAt: Date.now() + 5 * 60 * 1000,
      };
      fallbackPendingOtps.set(targetPhone, dispatchInfo);
      return dispatchInfo;
    }
  },

  async verifyOtpLogin(targetPhone: string, otp: string) {
    try {
      return await apiRequest<{
        authenticated: boolean;
        phone: string;
        subscriber?: AdminDirectorySubscriber;
      }>('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ targetPhone, otp }),
      });
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      const normalized = normalizeIndianPhone(targetPhone);
      if (!normalized) throw new Error('Invalid phone number.');
      const active = fallbackPendingOtps.get(normalized);
      if (!active || active.otpCode !== otp.trim()) {
        throw new Error(`Incorrect OTP for +91 ${normalized}.`);
      }
      fallbackPendingOtps.delete(normalized);
      const matched = loadSyncedSubscribers().find((s) => s.mobile === normalized);
      return { authenticated: true, phone: normalized, subscriber: matched };
    }
  },

  async resetWifiOrPortalCredentials(payload: {
    targetPhone: string;
    otp: string;
    target: 'portal' | 'wifi';
    newSecret: string;
  }): Promise<{ message: string }> {
    try {
      return await apiRequest('/api/auth/reset-credentials', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      const normalized = normalizeIndianPhone(payload.targetPhone);
      if (!normalized) throw new Error('Valid 10-digit mobile number required.');
      const active = fallbackPendingOtps.get(normalized);
      if (!active || payload.otp.trim() !== active.otpCode) {
        throw new Error(`OTP verification failed for +91 ${normalized}.`);
      }
      if (payload.newSecret.trim().length < 8) {
        throw new Error('New password must be at least 8 characters long.');
      }
      fallbackPendingOtps.delete(normalized);
      return {
        message:
          payload.target === 'wifi'
            ? `Router Wi-Fi password updated via Speedmaxx ACS (verified +91 ${normalized}).`
            : `Portal password reset for +91 ${normalized}.`,
      };
    }
  },

  async saveWifiConfig(config: WifiConfig): Promise<WifiConfig> {
    try {
      return await apiRequest<WifiConfig>('/api/wifi', {
        method: 'PUT',
        body: JSON.stringify(config),
      });
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      if (!config.ssid.trim() || config.ssid.trim().length < 3) {
        throw new Error('Wi-Fi network name (SSID) must be at least 3 characters.');
      }
      if (config.password.length < 8) {
        throw new Error('Wi-Fi password must be at least 8 characters for WPA2/WPA3 security.');
      }
      return { ...config, ssid: config.ssid.trim() };
    }
  },

  async saveGuestWifiConfig(config: GuestWifiConfig): Promise<GuestWifiConfig> {
    try {
      return await apiRequest<GuestWifiConfig>('/api/guest-wifi', {
        method: 'PUT',
        body: JSON.stringify(config),
      });
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      if (config.enabled && config.password.length < 8) {
        throw new Error('Guest Wi-Fi password must be at least 8 characters.');
      }
      return { ...config };
    }
  },

  async patchDevice(
    deviceId: string,
    patch: { isBlocked?: boolean; isTrusted?: boolean; name?: string }
  ): Promise<void> {
    try {
      await apiRequest(`/api/devices/${encodeURIComponent(deviceId)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
    }
  },

  async setDeviceBlocked(deviceId: string, blocked: boolean): Promise<{ isBlocked: boolean }> {
    await this.patchDevice(deviceId, { isBlocked: blocked });
    return { isBlocked: blocked };
  },

  async renameDevice(deviceId: string, newName: string): Promise<{ name: string }> {
    const trimmed = newName.trim();
    if (!trimmed) throw new Error('Device name cannot be empty.');
    await this.patchDevice(deviceId, { name: trimmed });
    return { name: trimmed };
  },

  async rechargeOrSwitchPlan(
    planId: string,
    subscriberId: string,
    paymentLabel = 'UPI'
  ): Promise<{ plan: PlanInfo; validTill: string; daysRemaining: number; txnId?: string }> {
    try {
      const res = await apiRequest<{
        plan: PlanInfo;
        validTill: string;
        daysRemaining: number;
        transaction?: { txnId: string };
      }>('/api/payments/checkout', {
        method: 'POST',
        body: JSON.stringify({ planId, subscriberId, paymentLabel }),
      });
      const subs = loadSyncedSubscribers().map((s) =>
        s.subscriberId === subscriberId
          ? { ...s, planId: res.plan.id, validTill: res.validTill, daysRemaining: res.daysRemaining, accountStatus: 'Active' as const }
          : s
      );
      localStorage.setItem(ADMIN_SUBSCRIBERS_STORAGE_KEY, JSON.stringify(subs));
      return { ...res, txnId: res.transaction?.txnId };
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      const plans = loadSyncedPlans();
      const selected = plans.find((p) => p.id === planId) ?? plans[0] ?? AVAILABLE_PLANS[1];
      const subs = loadSyncedSubscribers().map((s) =>
        s.subscriberId === subscriberId
          ? {
              ...s,
              planId: selected.id,
              validTill: '21 Jan 2027',
              daysRemaining: selected.validityDays,
              accountStatus: 'Active' as const,
            }
          : s
      );
      localStorage.setItem(ADMIN_SUBSCRIBERS_STORAGE_KEY, JSON.stringify(subs));
      return {
        plan: selected,
        validTill: '21 Jan 2027',
        daysRemaining: selected.validityDays,
      };
    }
  },

  async submitSupportTicket(payload: {
    category: string;
    subject: string;
    preferredSlot: string;
  }): Promise<SupportTicket> {
    try {
      return await apiRequest<SupportTicket>('/api/tickets', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch (err) {
      if (err instanceof ApiHttpError) throw err;
      if (!payload.subject.trim()) {
        throw new Error('Please briefly describe the issue.');
      }
      return {
        id: `SMX-TKT-${Math.floor(1000 + Math.random() * 9000)}`,
        category: payload.category,
        subject: payload.subject.trim(),
        preferredSlot: payload.preferredSlot,
        createdAt: 'Just now',
        status: 'Assigned to Shirdi Field Team',
      };
    }
  },
};
