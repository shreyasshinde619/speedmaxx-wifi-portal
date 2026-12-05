export type PortalTab = 'dashboard' | 'devices' | 'settings' | 'diagnostics' | 'admin' | 'payment';

export type DeviceType = 'phone' | 'laptop' | 'tv' | 'tablet' | 'iot';

export type ConnectionBand = '5 GHz' | '2.4 GHz' | 'LAN';

export type SecurityMode = 'WPA3-Personal' | 'WPA2/WPA3 Mixed' | 'WPA2-PSK';

export type GuestTimeLimit = '2 Hours' | '4 Hours' | '8 Hours' | '24 Hours' | 'Unlimited';

export interface PlanInfo {
  id: string;
  name: string;
  speedMbps: number;
  uploadMbps: number;
  monthlyPrice: number;
  dataLimitGb: number | null; // null represents Truly Unlimited
  validityDays: number;
  ottIncluded: boolean;
  iptvChannels?: number;
  badge?: string;
}

export interface SubscriberProfile {
  subscriberId: string;
  fullName: string;
  mobile: string;
  email: string;
  installationAddress: string;
  area: string;
  accountStatus: 'Active' | 'Expiring Soon' | 'Suspended';
  plan: PlanInfo;
  dataUsedGb: number;
  daysRemaining: number;
  validTill: string;
  autoPayEnabled: boolean;
  lastInvoiceAmount: number;
  lastInvoiceDate: string;
  routerModel: string;
  routerSerial: string;
  wanIp: string;
  gatewayIp: string;
  uptime: string;
  opticalPowerDbm: number;
  signalStrengthPercent: number;
  connectionStatus: 'Online' | 'Rebooting' | 'Degraded';
}

export interface ConnectedDevice {
  id: string;
  name: string;
  manufacturer: string;
  type: DeviceType;
  ipAddress: string;
  macAddress: string;
  band: ConnectionBand;
  downloadMbps: number;
  uploadMbps: number;
  sessionDataGb: number;
  activeDuration: string;
  signalPercent: number;
  isBlocked: boolean;
  isTrusted: boolean;
  lastSeen: string;
}

export interface WifiConfig {
  ssid: string;
  password: string;
  securityMode: SecurityMode;
  smartConnectDualBand: boolean;
  hideSsid: boolean;
  channel5G: string;
  channel24G: string;
}

export interface GuestWifiConfig {
  enabled: boolean;
  ssid: string;
  password: string;
  speedLimitMbps: number;
  timeLimit: GuestTimeLimit;
  connectedGuests: number;
}

export interface SpeedTestHistoryItem {
  id: string;
  timestamp: string;
  pingMs: number;
  jitterMs: number;
  downloadMbps: number;
  uploadMbps: number;
  server: string;
}

export interface DiagnosticCheck {
  id: string;
  label: string;
  detail: string;
  status: 'idle' | 'running' | 'pass' | 'warn';
  metric?: string;
}

export interface TroubleshootingTip {
  id: string;
  title: string;
  symptom: string;
  steps: string[];
}

export interface SupportTicket {
  id: string;
  category: string;
  subject: string;
  preferredSlot: string;
  createdAt: string;
  status: 'Open' | 'Assigned to Shirdi Field Team';
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  title: string;
  description?: string;
}

export interface OtpDispatchInfo {
  targetPhone: string;
  maskedPhone: string;
  subscriberName?: string;
  subscriberId?: string;
  otpCode: string;
  expiresAt: number;
}

export interface AdminDirectorySubscriber {
  subscriberId: string;
  fullName: string;
  mobile: string;
  email: string;
  installationAddress: string;
  area: string;
  accountStatus: 'Active' | 'Expiring Soon' | 'Suspended';
  planId: string;
  dataUsedGb: number;
  daysRemaining: number;
  validTill: string;
  autoPayEnabled: boolean;
  routerModel: string;
  routerSerial: string;
  wanIp: string;
  gatewayIp: string;
  opticalPowerDbm: number;
  signalStrengthPercent: number;
}
