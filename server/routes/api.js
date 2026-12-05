import express from 'express';
import { exec } from 'node:child_process';
import { Resolver } from 'node:dns/promises';
import { promisify } from 'node:util';
import { readDb, writeDb } from '../store.js';

const execAsync = promisify(exec);
const router = express.Router();

const IPV4_REGEX =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

// In-memory OTP store keyed by 10-digit phone number
const pendingOtps = new Map();

function normalizeIndianPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) return digits;
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    return digits.slice(2);
  }
  return null;
}

function cleanRouterHost(raw) {
  return String(raw || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '');
}

function parseArpOutput(stdout) {
  const devices = [];
  const lines = stdout.split(/\r?\n/);
  let idx = 1;

  for (const line of lines) {
    const winMatch = line.match(
      /^\s*(\d+\.\d+\.\d+\.\d+)\s+([0-9a-fA-F]{2}(?:-[0-9a-fA-F]{2}){5})\s+(dynamic|static)/i
    );
    const unixMatch = line.match(
      /\((\d+\.\d+\.\d+\.\d+)\)\s+at\s+([0-9a-fA-F]{1,2}(?::[0-9a-fA-F]{1,2}){5})/i
    );

    const match = winMatch || unixMatch;
    if (!match) continue;

    const ip = match[1];
    const mac = match[2].replace(/-/g, ':').toUpperCase();
    if (
      ip.endsWith('.255') ||
      ip.startsWith('224.') ||
      ip.startsWith('239.') ||
      mac === 'FF:FF:FF:FF:FF:FF'
    ) {
      continue;
    }

    const isGateway = ip.endsWith('.1') || ip.endsWith('.254');
    devices.push({
      id: `lan-${mac.replace(/:/g, '')}`,
      name: isGateway ? `Router Gateway (${ip})` : `LAN Device #${idx}`,
      manufacturer: isGateway ? 'Speedmaxx Gateway' : 'Wi-Fi / LAN Client',
      type: isGateway ? 'iot' : 'phone',
      ipAddress: ip,
      macAddress: mac,
      band: isGateway ? 'LAN' : '5 GHz',
      downloadMbps: 0,
      uploadMbps: 0,
      sessionDataGb: 0,
      activeDuration: 'Live ARP',
      signalPercent: 100,
      isBlocked: false,
      isTrusted: isGateway,
      lastSeen: 'Detected via ARP',
    });
    idx += 1;
  }
  return devices;
}

router.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'speedmaxx-shirdi-portal-api',
    timestamp: new Date().toISOString(),
  });
});

router.get('/bootstrap', async (_req, res) => {
  const db = await readDb();
  res.json({
    plans: db.plans,
    subscribers: db.subscribers,
    devices: db.devices,
    wifiConfig: db.wifiConfig,
    guestWifiConfig: db.guestWifiConfig,
    tickets: db.tickets,
    transactions: db.transactions,
  });
});

router.post('/auth/router-login', async (req, res) => {
  const cleanedIp = cleanRouterHost(req.body?.routerIp);
  const wifiPassword = String(req.body?.wifiPassword || '');
  const wifiSsid = String(req.body?.wifiSsid || '').trim();

  if (!IPV4_REGEX.test(cleanedIp)) {
    return res.status(400).json({ error: 'Enter a valid Router IP address (e.g., 192.168.1.1).' });
  }
  if (wifiPassword.length < 6) {
    return res.status(400).json({ error: 'Please enter your Wi-Fi password (at least 6 characters).' });
  }

  await writeDb((db) => {
    db.wifiConfig = {
      ...db.wifiConfig,
      password: wifiPassword,
      ...(wifiSsid ? { ssid: wifiSsid } : {}),
    };
    if (db.subscribers.length > 0) {
      db.subscribers[0] = { ...db.subscribers[0], gatewayIp: cleanedIp };
    }
    return db;
  });

  return res.json({
    authenticated: true,
    routerIp: cleanedIp,
    wifiPassword,
    wifiSsid: wifiSsid || undefined,
  });
});

router.post('/auth/send-otp', async (req, res) => {
  const cleaned = String(req.body?.identifier || '').trim();
  if (!cleaned) {
    return res.status(400).json({ error: 'Please enter a 10-digit mobile number or Subscriber ID.' });
  }

  const db = await readDb();
  const normalizedPhone = normalizeIndianPhone(cleaned);
  let targetPhone = normalizedPhone;
  let matchedSubscriber;

  if (normalizedPhone) {
    matchedSubscriber = db.subscribers.find((s) => s.mobile === normalizedPhone);
  } else {
    matchedSubscriber = db.subscribers.find(
      (s) => s.subscriberId.toLowerCase() === cleaned.toLowerCase()
    );
    if (matchedSubscriber) targetPhone = matchedSubscriber.mobile;
  }

  if (!targetPhone) {
    return res.status(400).json({
      error:
        'Enter a valid 10-digit Indian mobile number (e.g., 9823365252) or registered Subscriber ID.',
    });
  }

  const otpCode = String(Math.floor(100000 + Math.random() * 900000));
  const dispatchInfo = {
    targetPhone,
    maskedPhone: `+91 ${targetPhone.slice(0, 2)}XXX XX${targetPhone.slice(7)}`,
    subscriberName: matchedSubscriber?.fullName,
    subscriberId: matchedSubscriber?.subscriberId,
    otpCode,
    expiresAt: Date.now() + 5 * 60 * 1000,
  };
  pendingOtps.set(targetPhone, dispatchInfo);

  // Optional live SMS webhook hook (e.g., MSG91 / Fast2SMS) if configured in environment
  if (process.env.SMS_WEBHOOK_URL) {
    try {
      await fetch(process.env.SMS_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: `91${targetPhone}`,
          otp: otpCode,
          message: `Your Speedmaxx Shirdi OTP is ${otpCode}. Valid for 5 minutes.`,
        }),
      });
    } catch {
      // Non-fatal in demo/fallback mode
    }
  }

  return res.json(dispatchInfo);
});

router.post('/auth/verify-otp', async (req, res) => {
  const normalized = normalizeIndianPhone(req.body?.targetPhone);
  const otp = String(req.body?.otp || '').trim();

  if (!normalized) {
    return res.status(400).json({ error: 'Valid 10-digit mobile number required.' });
  }
  if (otp.length !== 6) {
    return res.status(400).json({ error: `Please enter the 6-digit OTP sent to +91 ${normalized}.` });
  }

  const active = pendingOtps.get(normalized);
  if (!active || Date.now() > active.expiresAt) {
    pendingOtps.delete(normalized);
    return res.status(400).json({ error: `OTP expired or not requested for +91 ${normalized}.` });
  }
  if (active.otpCode !== otp) {
    return res.status(400).json({ error: `Incorrect OTP for +91 ${normalized}.` });
  }

  pendingOtps.delete(normalized);
  const db = await readDb();
  const matched = db.subscribers.find((s) => s.mobile === normalized);

  return res.json({
    authenticated: true,
    phone: normalized,
    subscriber: matched,
  });
});

router.post('/auth/reset-credentials', async (req, res) => {
  const normalized = normalizeIndianPhone(req.body?.targetPhone);
  const otp = String(req.body?.otp || '').trim();
  const target = req.body?.target === 'portal' ? 'portal' : 'wifi';
  const newSecret = String(req.body?.newSecret || '');

  if (!normalized) {
    return res.status(400).json({ error: 'Valid 10-digit mobile number required.' });
  }
  const active = pendingOtps.get(normalized);
  if (!active || active.otpCode !== otp) {
    return res.status(400).json({ error: `OTP verification failed for +91 ${normalized}.` });
  }
  if (newSecret.trim().length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
  }

  pendingOtps.delete(normalized);
  if (target === 'wifi') {
    await writeDb((db) => {
      db.wifiConfig.password = newSecret;
      return db;
    });
  }

  return res.json({
    message:
      target === 'wifi'
        ? `Router Wi-Fi password updated via Speedmaxx ACS (verified +91 ${normalized}).`
        : `Portal password reset for +91 ${normalized}.`,
  });
});

router.put('/plans', async (req, res) => {
  if (!Array.isArray(req.body?.plans) || req.body.plans.length === 0) {
    return res.status(400).json({ error: 'Plans array is required.' });
  }
  const updated = await writeDb((db) => {
    db.plans = req.body.plans;
    return db;
  });
  return res.json({ plans: updated.plans });
});

router.put('/subscribers', async (req, res) => {
  if (!Array.isArray(req.body?.subscribers) || req.body.subscribers.length === 0) {
    return res.status(400).json({ error: 'Subscribers array is required.' });
  }
  const updated = await writeDb((db) => {
    db.subscribers = req.body.subscribers;
    return db;
  });
  return res.json({ subscribers: updated.subscribers });
});

router.get('/devices', async (_req, res) => {
  const db = await readDb();
  res.json({ devices: db.devices });
});

router.post('/devices/sync-lan', async (_req, res) => {
  try {
    const cmd = process.platform === 'win32' ? 'arp -a' : 'arp -an';
    const { stdout } = await execAsync(cmd);
    const discovered = parseArpOutput(stdout);
    if (discovered.length === 0) {
      return res.status(404).json({ error: 'No ARP LAN entries detected on server interface.' });
    }
    await writeDb((db) => {
      db.devices = discovered;
      return db;
    });
    return res.json({ devices: discovered, syncedAt: new Date().toISOString() });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

router.patch('/devices/:id', async (req, res) => {
  const { id } = req.params;
  let updatedDevice = null;

  await writeDb((db) => {
    db.devices = db.devices.map((d) => {
      if (d.id !== id) return d;
      const next = { ...d };
      if (typeof req.body?.isBlocked === 'boolean') {
        next.isBlocked = req.body.isBlocked;
        next.downloadMbps = req.body.isBlocked ? 0 : 4.2;
        next.uploadMbps = req.body.isBlocked ? 0 : 0.8;
        next.signalPercent = req.body.isBlocked ? 0 : 82;
        next.lastSeen = req.body.isBlocked ? 'Blocked just now' : 'Active now';
      }
      if (typeof req.body?.isTrusted === 'boolean') {
        next.isTrusted = req.body.isTrusted;
      }
      if (typeof req.body?.name === 'string' && req.body.name.trim()) {
        next.name = req.body.name.trim();
      }
      updatedDevice = next;
      return next;
    });
    return db;
  });

  if (!updatedDevice) {
    return res.status(404).json({ error: 'Device not found.' });
  }
  return res.json({ device: updatedDevice });
});

router.put('/wifi', async (req, res) => {
  const config = req.body;
  if (!config?.ssid || String(config.ssid).trim().length < 3) {
    return res.status(400).json({ error: 'Wi-Fi network name (SSID) must be at least 3 characters.' });
  }
  if (!config?.password || String(config.password).length < 8) {
    return res.status(400).json({ error: 'Wi-Fi password must be at least 8 characters.' });
  }

  const saved = { ...config, ssid: String(config.ssid).trim() };
  await writeDb((db) => {
    db.wifiConfig = saved;
    return db;
  });
  return res.json(saved);
});

router.put('/guest-wifi', async (req, res) => {
  const config = req.body;
  if (config?.enabled && (!config.password || String(config.password).length < 8)) {
    return res.status(400).json({ error: 'Guest Wi-Fi password must be at least 8 characters.' });
  }
  await writeDb((db) => {
    db.guestWifiConfig = config;
    return db;
  });
  return res.json(config);
});

router.post('/payments/checkout', async (req, res) => {
  const planId = String(req.body?.planId || '');
  const subscriberId = String(req.body?.subscriberId || '');
  const paymentLabel = String(req.body?.paymentLabel || 'UPI');

  const db = await readDb();
  const plan = db.plans.find((p) => p.id === planId) ?? db.plans[0];
  if (!plan) {
    return res.status(404).json({ error: 'Selected plan not found.' });
  }

  const txn = {
    txnId: `SMX-PAY-${Math.floor(10000000 + Math.random() * 89999999)}`,
    subscriberId,
    planId: plan.id,
    planName: plan.name,
    amount: plan.monthlyPrice,
    paymentLabel,
    createdAt: new Date().toISOString(),
  };

  await writeDb((current) => {
    current.subscribers = current.subscribers.map((s) =>
      s.subscriberId === subscriberId
        ? {
            ...s,
            planId: plan.id,
            validTill: '21 Jan 2027',
            daysRemaining: plan.validityDays,
            accountStatus: 'Active',
          }
        : s
    );
    current.transactions = [txn, ...(current.transactions || []).slice(0, 49)];
    return current;
  });

  return res.json({
    plan,
    validTill: '21 Jan 2027',
    daysRemaining: plan.validityDays,
    transaction: txn,
  });
});

router.post('/tickets', async (req, res) => {
  const subject = String(req.body?.subject || '').trim();
  const category = String(req.body?.category || 'General');
  const preferredSlot = String(req.body?.preferredSlot || 'Today');

  if (!subject) {
    return res.status(400).json({ error: 'Please briefly describe the issue.' });
  }

  const ticket = {
    id: `SMX-TKT-${Math.floor(1000 + Math.random() * 9000)}`,
    category,
    subject,
    preferredSlot,
    createdAt: new Date().toLocaleTimeString('en-IN'),
    status: 'Assigned to Shirdi Field Team',
  };

  await writeDb((db) => {
    db.tickets = [ticket, ...(db.tickets || []).slice(0, 49)];
    return db;
  });

  return res.json(ticket);
});

// Live DNS resolution probe from the backend server
router.get('/diagnostics/dns', async (_req, res) => {
  const probe = async (provider, servers) => {
    const resolver = new Resolver();
    resolver.setServers(servers);
    const t0 = performance.now();
    try {
      await resolver.resolve4('google.com');
      return {
        provider,
        endpoint: servers[0],
        latencyMs: Math.max(1, Math.round(performance.now() - t0)),
        status: 'ok',
      };
    } catch {
      return { provider, endpoint: servers[0], latencyMs: null, status: 'unreachable' };
    }
  };

  const results = await Promise.all([
    probe('Cloudflare DNS (1.1.1.1)', ['1.1.1.1']),
    probe('Google DNS (8.8.8.8)', ['8.8.8.8']),
  ]);
  res.json({ probes: results });
});

// Same-origin binary download & upload endpoints for reliable speed testing
router.get('/diagnostics/download', (req, res) => {
  const bytes = Math.min(8_000_000, Math.max(0, Number(req.query.bytes) || 2_000_000));
  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Length', String(bytes));
  if (bytes === 0) return res.end();
  return res.end(Buffer.alloc(bytes, 0x61));
});

router.post('/diagnostics/upload', (req, res) => {
  let bytesReceived = 0;
  req.on('data', (chunk) => {
    bytesReceived += chunk.length;
  });
  req.on('end', () => {
    res.json({ ok: true, bytesReceived });
  });
  req.on('error', () => {
    if (!res.headersSent) res.status(400).json({ error: 'Upload stream interrupted' });
  });
});

// Server-side Google AI Studio (Gemini API) proxy so API keys remain hidden on Render
router.post('/ai/test', async (req, res) => {
  const apiKey = String(req.body?.apiKey || process.env.GEMINI_API_KEY || '').trim();
  const model = req.body?.model === 'gemini-2.5-pro' ? 'gemini-2.5-pro' : 'gemini-2.5-flash';

  if (!apiKey) {
    return res.status(400).json({ error: 'Google AI Studio API key is not configured.' });
  }

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Reply with: Speedmaxx AI connected.' }] }],
      }),
    });
    const data = await upstream.json();
    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: data?.error?.message || 'AI Studio error' });
    }
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || 'Connected';
    return res.json({ ok: true, reply });
  } catch (err) {
    return res.status(502).json({ error: String(err) });
  }
});

router.post('/ai/chat', async (req, res) => {
  const apiKey = String(req.body?.apiKey || process.env.GEMINI_API_KEY || '').trim();
  const model = req.body?.model === 'gemini-2.5-pro' ? 'gemini-2.5-pro' : 'gemini-2.5-flash';
  const prompt = String(req.body?.prompt || '').trim();
  const systemInstruction = String(req.body?.systemInstruction || '').trim();

  if (!apiKey) {
    return res.status(400).json({
      error: 'Google AI Studio API key is not configured on the server (GEMINI_API_KEY) or in ISP Admin.',
    });
  }
  if (!prompt) {
    return res.status(400).json({ error: 'Prompt is required.' });
  }

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(systemInstruction
          ? { systemInstruction: { parts: [{ text: systemInstruction }] } }
          : {}),
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 450 },
      }),
    });
    const data = await upstream.json();
    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: data?.error?.message || 'AI Studio error' });
    }
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!reply) {
      return res.status(502).json({ error: 'Empty response received from Gemini.' });
    }
    return res.json({ reply });
  } catch (err) {
    return res.status(502).json({ error: String(err) });
  }
});

export default router;
