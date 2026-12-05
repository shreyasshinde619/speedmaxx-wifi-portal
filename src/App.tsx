import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  INITIAL_DEVICES,
  INITIAL_GUEST_WIFI_CONFIG,
  INITIAL_SUBSCRIBER,
  INITIAL_WIFI_CONFIG,
  SPEEDMAXX_SUPPORT_INFO,
} from './data/mockPortalData';
import { useTheme } from './hooks/useTheme';
import {
  ACTIVE_SUBSCRIBER_ID_KEY,
  ADMIN_SYNC_EVENT,
  buildSubscriberProfile,
  loadSyncedPlans,
  loadSyncedSubscribers,
  portalService,
  saveSyncedPlans,
  saveSyncedSubscribers,
} from './services/portalService';
import {
  DEFAULT_ROUTER_BRIDGE_URL,
  fetchLiveRouterDevices,
  type RouterBridgeStatus,
} from './services/routerBridgeService';
import type {
  AdminDirectorySubscriber,
  ConnectedDevice,
  GuestWifiConfig,
  PlanInfo,
  PortalTab,
  SubscriberProfile,
  SupportTicket,
  ToastMessage,
  WifiConfig,
} from './types/portal';
import { AdminSyncView } from './components/admin/AdminSyncView';
import { LoginScreen } from './components/auth/LoginScreen';
import { AiStudioAssistantWidget } from './components/common/AiStudioAssistantWidget';
import { ToastContainer } from './components/common/ToastContainer';
import { DashboardView } from './components/dashboard/DashboardView';
import { DevicesView } from './components/devices/DevicesView';
import { DiagnosticsView } from './components/diagnostics/DiagnosticsView';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { Navbar } from './components/layout/Navbar';
import { PaymentCheckoutView } from './components/payment/PaymentCheckoutView';
import { WifiSettingsView } from './components/settings/WifiSettingsView';

const WIFI_CONFIG_STORAGE_KEY = 'speedmaxx_wifi_config';
const ROUTER_IP_STORAGE_KEY = 'speedmaxx_router_gateway_ip';

function loadStoredWifiConfig(): WifiConfig {
  if (typeof window === 'undefined') return INITIAL_WIFI_CONFIG;
  try {
    const raw = localStorage.getItem(WIFI_CONFIG_STORAGE_KEY);
    if (!raw) return INITIAL_WIFI_CONFIG;
    return { ...INITIAL_WIFI_CONFIG, ...(JSON.parse(raw) as Partial<WifiConfig>) };
  } catch {
    return INITIAL_WIFI_CONFIG;
  }
}

export function App() {
  const { theme, toggleTheme } = useTheme();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState<PortalTab>('dashboard');

  const [plans, setPlans] = useState<PlanInfo[]>(loadSyncedPlans);
  const [adminSubscribers, setAdminSubscribers] = useState<AdminDirectorySubscriber[]>(
    loadSyncedSubscribers
  );
  const [activeSubscriberId, setActiveSubscriberId] = useState<string>(() => {
    if (typeof window === 'undefined') return INITIAL_SUBSCRIBER.subscriberId;
    return localStorage.getItem(ACTIVE_SUBSCRIBER_ID_KEY) || INITIAL_SUBSCRIBER.subscriberId;
  });

  const [gatewayIpOverride, setGatewayIpOverride] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(ROUTER_IP_STORAGE_KEY);
  });
  const [connectionStatus, setConnectionStatus] =
    useState<SubscriberProfile['connectionStatus']>('Online');
  const [uptimeOverride, setUptimeOverride] = useState<string | null>(null);

  const [devices, setDevices] = useState<ConnectedDevice[]>(INITIAL_DEVICES);
  const [bridgeStatus, setBridgeStatus] = useState<RouterBridgeStatus>({
    source: 'sample-router',
    endpoint: DEFAULT_ROUTER_BRIDGE_URL,
    lastSyncedAt: 'Not synced',
    message: 'Showing sample router devices.',
  });
  const [pendingCheckoutPlanId, setPendingCheckoutPlanId] = useState<string>(
    INITIAL_SUBSCRIBER.plan.id
  );
  const [wifiConfig, setWifiConfig] = useState<WifiConfig>(loadStoredWifiConfig);
  const [guestConfig, setGuestConfig] = useState<GuestWifiConfig>(INITIAL_GUEST_WIFI_CONFIG);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Scroll smoothly to top when switching portal tabs
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeTab]);

  // Hydrate live state from Express backend database on load
  useEffect(() => {
    let mounted = true;
    void portalService.fetchBootstrap().then((data) => {
      if (!mounted || !data) return;
      setPlans(data.plans);
      setAdminSubscribers(data.subscribers);
      setDevices(data.devices);
      setWifiConfig(data.wifiConfig);
      setGuestConfig(data.guestWifiConfig);
      setTickets(data.tickets);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Listen for cross-tab or Admin sync updates
  useEffect(() => {
    const syncAll = () => {
      setPlans(loadSyncedPlans());
      setAdminSubscribers(loadSyncedSubscribers());
    };
    window.addEventListener(ADMIN_SYNC_EVENT, syncAll);
    window.addEventListener('storage', syncAll);
    return () => {
      window.removeEventListener(ADMIN_SYNC_EVENT, syncAll);
      window.removeEventListener('storage', syncAll);
    };
  }, []);

  const subscriber: SubscriberProfile = useMemo(() => {
    const record =
      adminSubscribers.find((s) => s.subscriberId === activeSubscriberId) ?? adminSubscribers[0];
    const base = buildSubscriberProfile(record, plans);
    return {
      ...base,
      gatewayIp: gatewayIpOverride ?? base.gatewayIp,
      connectionStatus,
      uptime: uptimeOverride ?? base.uptime,
    };
  }, [adminSubscribers, activeSubscriberId, plans, gatewayIpOverride, connectionStatus, uptimeOverride]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const handleAuthenticated = (payload: {
    phone?: string;
    routerIp?: string;
    wifiPassword?: string;
    wifiSsid?: string;
    subscriber?: AdminDirectorySubscriber;
  }) => {
    setIsAuthenticated(true);
    setActiveTab('dashboard');

    if (payload.routerIp) {
      localStorage.setItem(ROUTER_IP_STORAGE_KEY, payload.routerIp);
      setGatewayIpOverride(payload.routerIp);
    }

    if (payload.wifiPassword || payload.wifiSsid) {
      setWifiConfig((prev) => {
        const updated: WifiConfig = {
          ...prev,
          ...(payload.wifiSsid ? { ssid: payload.wifiSsid } : {}),
          ...(payload.wifiPassword ? { password: payload.wifiPassword } : {}),
        };
        localStorage.setItem(WIFI_CONFIG_STORAGE_KEY, JSON.stringify(updated));
        return updated;
      });
    }

    if (payload.subscriber) {
      setActiveSubscriberId(payload.subscriber.subscriberId);
      localStorage.setItem(ACTIVE_SUBSCRIBER_ID_KEY, payload.subscriber.subscriberId);
    } else if (payload.phone) {
      // If user signed in with a phone number not yet in directory, bind phone to active view
      const existing = adminSubscribers.find((s) => s.mobile === payload.phone);
      if (existing) {
        setActiveSubscriberId(existing.subscriberId);
        localStorage.setItem(ACTIVE_SUBSCRIBER_ID_KEY, existing.subscriberId);
      } else {
        const nextSubs = adminSubscribers.map((s) =>
          s.subscriberId === activeSubscriberId ? { ...s, mobile: payload.phone! } : s
        );
        setAdminSubscribers(saveSyncedSubscribers(nextSubs));
      }
    }
  };

  const handleWifiPasswordReset = (newPassword: string) => {
    setWifiConfig((prev) => {
      const updated = { ...prev, password: newPassword };
      localStorage.setItem(WIFI_CONFIG_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setActiveTab('dashboard');
    notify('info', 'Signed out', 'You have securely logged out of Speedmaxx Self-Service.');
  };

  const handleToggleDeviceBlock = async (deviceId: string) => {
    const target = devices.find((d) => d.id === deviceId);
    if (!target) return;
    const nextBlocked = !target.isBlocked;
    await portalService.setDeviceBlocked(deviceId, nextBlocked);

    setDevices((prev) =>
      prev.map((d) =>
        d.id === deviceId
          ? {
              ...d,
              isBlocked: nextBlocked,
              downloadMbps: nextBlocked ? 0 : 4.2,
              uploadMbps: nextBlocked ? 0 : 0.8,
              signalPercent: nextBlocked ? 0 : 82,
              lastSeen: nextBlocked ? 'Blocked just now' : 'Active now',
            }
          : d
      )
    );

    notify(
      nextBlocked ? 'warning' : 'success',
      nextBlocked ? `${target.name} blocked` : `${target.name} unblocked`,
      nextBlocked ? 'Wi-Fi access suspended via router MAC ACL.' : 'Device restored to home network.'
    );
  };

  const handleRenameDevice = async (deviceId: string, newName: string) => {
    try {
      const res = await portalService.renameDevice(deviceId, newName);
      setDevices((prev) => prev.map((d) => (d.id === deviceId ? { ...d, name: res.name } : d)));
      notify('success', 'Device renamed', `Updated label to "${res.name}".`);
    } catch (err) {
      notify('error', 'Rename failed', err instanceof Error ? err.message : 'Invalid name.');
    }
  };

  const handleToggleTrusted = (deviceId: string) => {
    const target = devices.find((d) => d.id === deviceId);
    if (!target) return;
    const nextTrusted = !target.isTrusted;
    setDevices((prev) => prev.map((d) => (d.id === deviceId ? { ...d, isTrusted: nextTrusted } : d)));
    void portalService.patchDevice(deviceId, { isTrusted: nextTrusted });
    notify(
      'info',
      nextTrusted ? 'Marked as Trusted' : 'Removed from Trusted',
      `${target.name} ${nextTrusted ? 'added to' : 'removed from'} trusted family devices.`
    );
  };

  const handleSaveWifiConfig = async (nextConfig: WifiConfig) => {
    try {
      const saved = await portalService.saveWifiConfig(nextConfig);
      setWifiConfig(saved);
      localStorage.setItem(WIFI_CONFIG_STORAGE_KEY, JSON.stringify(saved));
      notify('success', 'Wi-Fi settings saved', `Network "${saved.ssid}" updated (${saved.securityMode}).`);
    } catch (err) {
      notify('error', 'Could not save Wi-Fi settings', err instanceof Error ? err.message : 'Validation failed.');
      throw err;
    }
  };

  const handleSaveGuestConfig = async (nextGuest: GuestWifiConfig) => {
    try {
      const saved = await portalService.saveGuestWifiConfig(nextGuest);
      setGuestConfig(saved);
      notify(
        'success',
        saved.enabled ? 'Guest Wi-Fi updated' : 'Guest Wi-Fi disabled',
        saved.enabled ? `${saved.ssid} • Cap ${saved.speedLimitMbps} Mbps (${saved.timeLimit})` : undefined
      );
    } catch (err) {
      notify('error', 'Could not update Guest Wi-Fi', err instanceof Error ? err.message : 'Validation failed.');
      throw err;
    }
  };

  const handleQuickToggleGuest = () => {
    const nextGuest = { ...guestConfig, enabled: !guestConfig.enabled };
    setGuestConfig(nextGuest);
    void portalService.saveGuestWifiConfig(nextGuest).catch(() => {});
    notify(
      nextGuest.enabled ? 'success' : 'info',
      nextGuest.enabled ? 'Guest Wi-Fi Enabled' : 'Guest Wi-Fi Disabled',
      nextGuest.enabled
        ? `"${nextGuest.ssid}" active with ${nextGuest.speedLimitMbps} Mbps cap.`
        : 'Visitor access turned off.'
    );
  };

  const handleRebootRouter = () => {
    if (connectionStatus === 'Rebooting') return;
    setConnectionStatus('Rebooting');
    notify('warning', 'Rebooting Speedmaxx ONT', 'Router will reconnect in a few seconds...');
    window.setTimeout(() => {
      setConnectionStatus('Online');
      setUptimeOverride('0d 00h 01m');
      notify('success', 'Router Back Online', 'Fiber PON & Wi-Fi radios stabilized.');
    }, 3200);
  };

  const handleProceedToPayment = (planId: string) => {
    setPendingCheckoutPlanId(planId);
    setActiveTab('payment');
  };

  const handleCompletePayment = async (planId: string, paymentLabel: string) => {
    const res = await portalService.rechargeOrSwitchPlan(
      planId,
      subscriber.subscriberId,
      paymentLabel
    );
    setAdminSubscribers(loadSyncedSubscribers());
    notify(
      'success',
      `Payment Complete • ${res.plan.name}`,
      `Paid via ${paymentLabel}. Plan valid till ${res.validTill}.`
    );
  };

  const handleSyncLiveBridge = async (endpointUrl: string) => {
    const result = await fetchLiveRouterDevices(endpointUrl);
    if (!result) {
      notify(
        'warning',
        'No LAN Devices Found / Bridge Offline',
        'Ensure the Node backend is running on your Wi-Fi network or enter a Router JSON API URL.'
      );
      return;
    }
    setDevices(result.devices);
    setBridgeStatus(result.status);
    notify('success', 'Live LAN Devices Synced', result.status.message);
  };

  const handleAdminSavePlans = (nextPlans: PlanInfo[]) => {
    setPlans(saveSyncedPlans(nextPlans));
  };

  const handleAdminSaveSubscribers = (
    nextSubs: AdminDirectorySubscriber[],
    selectSubscriberId?: string
  ) => {
    setAdminSubscribers(saveSyncedSubscribers(nextSubs));
    if (selectSubscriberId) {
      setActiveSubscriberId(selectSubscriberId);
      localStorage.setItem(ACTIVE_SUBSCRIBER_ID_KEY, selectSubscriberId);
    }
  };

  const handleCreateTicket = async (payload: {
    category: string;
    subject: string;
    preferredSlot: string;
  }) => {
    const ticket = await portalService.submitSupportTicket(payload);
    setTickets((prev) => [ticket, ...prev]);
    notify(
      'success',
      `Ticket ${ticket.id} Created`,
      'Assigned to Kankuri Road, Shirdi field engineering desk.'
    );
  };

  const connectedCount = devices.filter((d) => !d.isBlocked).length;

  return (
    <div className="min-h-screen bg-[#f6f8fc] dark:bg-[#070d19] text-slate-900 dark:text-slate-100">
      {!isAuthenticated ? (
        <LoginScreen
          activeWifiSsid={wifiConfig.ssid}
          activeWifiPassword={wifiConfig.password}
          defaultRouterIp={subscriber.gatewayIp}
          onAuthenticated={handleAuthenticated}
          onWifiPasswordUpdated={handleWifiPasswordReset}
          theme={theme}
          onToggleTheme={toggleTheme}
          onNotify={notify}
        />
      ) : (
        <div className="flex min-h-screen flex-col pb-20 lg:pb-8">
          <Navbar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            subscriber={subscriber}
            connectedCount={connectedCount}
            theme={theme}
            onToggleTheme={toggleTheme}
            onLogout={handleLogout}
            onNotify={(type, title, desc) => notify(type, title, desc)}
          />

          <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 sm:px-6">
            {activeTab === 'dashboard' && (
              <DashboardView
                subscriber={subscriber}
                plans={plans}
                wifiConfig={wifiConfig}
                guestConfig={guestConfig}
                devices={devices}
                tickets={tickets}
                onNavigate={setActiveTab}
                onToggleGuestWifi={handleQuickToggleGuest}
                onRebootRouter={handleRebootRouter}
                onProceedToPayment={handleProceedToPayment}
                onCreateTicket={handleCreateTicket}
                onNotify={notify}
              />
            )}

            {activeTab === 'devices' && (
              <DevicesView
                devices={devices}
                bridgeStatus={bridgeStatus}
                onSyncLiveBridge={handleSyncLiveBridge}
                onToggleBlock={handleToggleDeviceBlock}
                onRenameDevice={handleRenameDevice}
                onToggleTrusted={handleToggleTrusted}
              />
            )}

            {activeTab === 'settings' && (
              <WifiSettingsView
                wifiConfig={wifiConfig}
                guestConfig={guestConfig}
                onSaveWifiConfig={handleSaveWifiConfig}
                onSaveGuestConfig={handleSaveGuestConfig}
                onNotify={notify}
              />
            )}

            {activeTab === 'diagnostics' && (
              <DiagnosticsView subscriber={subscriber} onNotify={notify} />
            )}

            {activeTab === 'admin' && (
              <AdminSyncView
                plans={plans}
                subscribers={adminSubscribers}
                activeSubscriberId={subscriber.subscriberId}
                onSavePlans={handleAdminSavePlans}
                onSaveSubscribers={handleAdminSaveSubscribers}
                onNotify={notify}
              />
            )}

            {activeTab === 'payment' && (
              <PaymentCheckoutView
                subscriber={subscriber}
                plans={plans}
                selectedPlanId={pendingCheckoutPlanId}
                onSelectPlanId={setPendingCheckoutPlanId}
                onCompletePayment={handleCompletePayment}
                onBackToDashboard={() => setActiveTab('dashboard')}
              />
            )}
          </main>

          <footer className="mx-auto mt-10 w-full max-w-7xl px-4 sm:px-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 border-t border-slate-200/80 dark:border-slate-800/80 pt-5 text-xs text-slate-500 dark:text-slate-400">
              <div>
                <strong className="text-slate-700 dark:text-slate-300">{SPEEDMAXX_SUPPORT_INFO.companyName}</strong>{' '}
                • Kankuri Road, Shirdi
              </div>
              <div className="text-center sm:text-right">
                Serving {SPEEDMAXX_SUPPORT_INFO.serviceAreas.join(' • ')} •{' '}
                <a
                  href={SPEEDMAXX_SUPPORT_INFO.websiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono-num font-semibold text-orange-600 dark:text-orange-400 hover:underline"
                >
                  {SPEEDMAXX_SUPPORT_INFO.website}
                </a>
              </div>
            </div>
          </footer>

          <MobileBottomNav
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            connectedCount={connectedCount}
          />

          <AiStudioAssistantWidget
            context={{
              subscriber,
              wifiConfig,
              plans,
              connectedDevicesCount: connectedCount,
              blockedDevicesCount: devices.filter((d) => d.isBlocked).length,
            }}
            onNotify={notify}
          />
        </div>
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
