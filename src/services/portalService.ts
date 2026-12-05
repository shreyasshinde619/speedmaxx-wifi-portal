import {
  AVAILABLE_PLANS,
  INITIAL_ADMIN_SUBSCRIBERS,
  INITIAL_SUBSCRIBER,
} from '../data/mockPortalData';
import type {
  AdminDirectorySubscriber,
  GuestWifiConfig,
  OtpDispatchInfo,
  PlanInfo,
  SubscriberProfile,
  SupportTicket,
  WifiConfig,
} from '../types/portal';

/**
 * Speedmaxx ISP Host & Portal Service Layer
 * -----------------------------------------
 * Designed for turnkey ISP hosting (www.speedmaxx.shirdi.com):
 * - Admin Plan Catalog & Subscriber Provisioning sync via localStorage + EventBus
 *   (swap read/write calls with your ISP RADIUS / Billing / TR-069 ACS REST APIs).
 * - Phone-bound OTP dispatch (swap sendOtp with MSG91 / Fast2SMS / DLT SMS Gateway).
 */

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const IPV4_REGEX =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

export const ADMIN_PLANS_STORAGE_KEY = 'speedmaxx_admin_plans_v1';
export const ADMIN_SUBSCRIBERS_STORAGE_KEY = 'speedmaxx_admin_subscribers_v1';
export const ACTIVE_SUBSCRIBER_ID_KEY = 'speedmaxx_active_subscriber_id_v1';
export const ADMIN_SYNC_EVENT = 'speedmaxx-admin-synced';

// Keeps active OTPs keyed by normalized 10-digit phone number
const pendingOtpsByPhone = new Map<string, OtpDispatchInfo>();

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

export function cleanRouterHost(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '');
}

export const portalService = {
  async loginWithRouterIp(payload: {
    routerIp: string;
    wifiPassword: string;
    wifiSsid?: string;
  }): Promise<{ authenticated: boolean; routerIp: string; wifiPassword: string; wifiSsid?: string }> {
    await delay(350);
    const cleanedIp = cleanRouterHost(payload.routerIp);
    if (!IPV4_REGEX.test(cleanedIp)) {
      throw new Error('Enter a valid Router IP address (e.g., 192.168.1.1 or 192.168.0.1).');
    }
    if (!payload.wifiPassword || payload.wifiPassword.length < 6) {
      throw new Error('Please enter your Wi-Fi password (at least 6 characters).');
    }
    // Note: In live router deployment, verify credentials against the router API / TR-069 ACS.
    // In self-hosted / demo mode, binds the entered Router IP & Wi-Fi password to the active session.
    return {
      authenticated: true,
      routerIp: cleanedIp,
      wifiPassword: payload.wifiPassword,
      wifiSsid: payload.wifiSsid?.trim() || undefined,
    };
  },

  /**
   * Dispatches a unique 6-digit OTP bound to the entered phone number
   * (or the registered mobile number of the entered Subscriber ID).
   * Connect to your ISP DLT SMS Gateway (e.g., MSG91 / Fast2SMS) in production.
   */
  async sendOtp(identifier: string): Promise<OtpDispatchInfo> {
    await delay(450);
    const cleaned = identifier.trim();
    if (!cleaned) {
      throw new Error('Please enter a 10-digit mobile number or Subscriber ID.');
    }

    const directory = loadSyncedSubscribers();
    const normalizedPhone = normalizeIndianPhone(cleaned);

    let targetPhone: string | null = normalizedPhone;
    let matchedSubscriber: AdminDirectorySubscriber | undefined;

    if (normalizedPhone) {
      matchedSubscriber = directory.find((s) => s.mobile === normalizedPhone);
    } else {
      matchedSubscriber = directory.find(
        (s) => s.subscriberId.toLowerCase() === cleaned.toLowerCase()
      );
      if (matchedSubscriber) {
        targetPhone = matchedSubscriber.mobile;
      }
    }

    if (!targetPhone) {
      throw new Error(
        'Enter a valid 10-digit Indian mobile number (e.g., 9823365252) or registered Subscriber ID (e.g., SMX-SHD-1042).'
      );
    }

    const otpCode = String(Math.floor(100000 + Math.random() * 900000));
    const dispatchInfo: OtpDispatchInfo = {
      targetPhone,
      maskedPhone: formatMaskedPhone(targetPhone),
      subscriberName: matchedSubscriber?.fullName,
      subscriberId: matchedSubscriber?.subscriberId,
      otpCode,
      expiresAt: Date.now() + 5 * 60 * 1000,
    };

    pendingOtpsByPhone.set(targetPhone, dispatchInfo);
    return dispatchInfo;
  },

  async verifyOtpLogin(
    targetPhone: string,
    otp: string
  ): Promise<{ authenticated: boolean; phone: string; subscriber?: AdminDirectorySubscriber }> {
    await delay(450);
    const normalized = normalizeIndianPhone(targetPhone);
    if (!normalized) {
      throw new Error('Phone number verification failed. Please re-enter your mobile number.');
    }
    const cleanOtp = otp.trim();
    if (cleanOtp.length !== 6) {
      throw new Error('Please enter the 6-digit OTP sent to +91 ' + normalized + '.');
    }

    const activeOtp = pendingOtpsByPhone.get(normalized);
    if (!activeOtp) {
      throw new Error('OTP expired or not requested for +91 ' + normalized + '. Please request a new OTP.');
    }
    if (Date.now() > activeOtp.expiresAt) {
      pendingOtpsByPhone.delete(normalized);
      throw new Error('OTP expired. Please request a fresh OTP.');
    }
    if (cleanOtp !== activeOtp.otpCode) {
      throw new Error(`Incorrect OTP for +91 ${normalized}. Check the SMS sent to this number.`);
    }

    pendingOtpsByPhone.delete(normalized);
    const directory = loadSyncedSubscribers();
    const matched = directory.find((s) => s.mobile === normalized);

    return {
      authenticated: true,
      phone: normalized,
      subscriber: matched,
    };
  },

  async resetWifiOrPortalCredentials(payload: {
    targetPhone: string;
    otp: string;
    target: 'portal' | 'wifi';
    newSecret: string;
  }): Promise<{ message: string }> {
    await delay(550);
    const normalized = normalizeIndianPhone(payload.targetPhone);
    if (!normalized) {
      throw new Error('Valid 10-digit mobile number required.');
    }
    const activeOtp = pendingOtpsByPhone.get(normalized);
    if (!activeOtp || payload.otp.trim() !== activeOtp.otpCode) {
      throw new Error(`OTP verification failed for +91 ${normalized}.`);
    }
    if (payload.newSecret.trim().length < 8) {
      throw new Error('New password must be at least 8 characters long.');
    }
    pendingOtpsByPhone.delete(normalized);
    return {
      message:
        payload.target === 'wifi'
          ? `Router Wi-Fi password updated via Speedmaxx ACS (verified +91 ${normalized}).`
          : `Portal password reset for +91 ${normalized}.`,
    };
  },

  async saveWifiConfig(config: WifiConfig): Promise<WifiConfig> {
    await delay(500);
    if (!config.ssid.trim() || config.ssid.trim().length < 3) {
      throw new Error('Wi-Fi network name (SSID) must be at least 3 characters.');
    }
    if (config.password.length < 8) {
      throw new Error('Wi-Fi password must be at least 8 characters for WPA2/WPA3 security.');
    }
    return { ...config, ssid: config.ssid.trim() };
  },

  async saveGuestWifiConfig(config: GuestWifiConfig): Promise<GuestWifiConfig> {
    await delay(400);
    if (config.enabled && config.password.length < 8) {
      throw new Error('Guest Wi-Fi password must be at least 8 characters.');
    }
    return { ...config };
  },

  async setDeviceBlocked(_deviceId: string, blocked: boolean): Promise<{ isBlocked: boolean }> {
    await delay(250);
    return { isBlocked: blocked };
  },

  async renameDevice(_deviceId: string, newName: string): Promise<{ name: string }> {
    await delay(220);
    const trimmed = newName.trim();
    if (!trimmed) {
      throw new Error('Device name cannot be empty.');
    }
    return { name: trimmed };
  },

  async rechargeOrSwitchPlan(
    planId: string,
    subscriberId: string
  ): Promise<{ plan: PlanInfo; validTill: string; daysRemaining: number }> {
    await delay(650);
    const plans = loadSyncedPlans();
    const selected = plans.find((p) => p.id === planId) ?? plans[0] ?? AVAILABLE_PLANS[1];

    // Also sync back into Admin Directory so Admin & Customer stay unified!
    const subs = loadSyncedSubscribers();
    const updatedSubs = subs.map((s) =>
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
    saveSyncedSubscribers(updatedSubs);

    return {
      plan: selected,
      validTill: '21 Jan 2027',
      daysRemaining: selected.validityDays,
    };
  },

  async submitSupportTicket(payload: {
    category: string;
    subject: string;
    preferredSlot: string;
  }): Promise<SupportTicket> {
    await delay(500);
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
  },
};
