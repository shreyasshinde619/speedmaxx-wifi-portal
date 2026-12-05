import type { PlanInfo, SubscriberProfile, WifiConfig } from '../types/portal';

const AI_STUDIO_KEY_STORAGE = 'speedmaxx_google_ai_studio_key';
const AI_STUDIO_MODEL_STORAGE = 'speedmaxx_google_ai_studio_model';

export type GeminiModelId = 'gemini-2.5-flash' | 'gemini-2.5-pro';

export const DEFAULT_GEMINI_MODEL: GeminiModelId = 'gemini-2.5-flash';

export function getEnvGeminiApiKey(): string {
  return (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim() || '';
}

export function getSavedAiStudioApiKey(): string {
  if (typeof window === 'undefined') return getEnvGeminiApiKey();
  return localStorage.getItem(AI_STUDIO_KEY_STORAGE)?.trim() || getEnvGeminiApiKey();
}

export function saveAiStudioApiKey(apiKey: string): void {
  const cleaned = apiKey.trim();
  if (!cleaned) {
    localStorage.removeItem(AI_STUDIO_KEY_STORAGE);
  } else {
    localStorage.setItem(AI_STUDIO_KEY_STORAGE, cleaned);
  }
}

export function getSavedGeminiModel(): GeminiModelId {
  if (typeof window === 'undefined') return DEFAULT_GEMINI_MODEL;
  const saved = localStorage.getItem(AI_STUDIO_MODEL_STORAGE);
  return saved === 'gemini-2.5-pro' ? 'gemini-2.5-pro' : DEFAULT_GEMINI_MODEL;
}

export function saveGeminiModel(model: GeminiModelId): void {
  localStorage.setItem(AI_STUDIO_MODEL_STORAGE, model);
}

export interface PortalAiContext {
  subscriber: SubscriberProfile;
  wifiConfig: WifiConfig;
  plans: PlanInfo[];
  connectedDevicesCount: number;
  blockedDevicesCount: number;
}

function buildSystemInstruction(ctx: PortalAiContext): string {
  const planLines = ctx.plans
    .map(
      (p) =>
        `- ${p.name}: ${p.speedMbps >= 1000 ? '1 Gbps' : `${p.speedMbps} Mbps`}, ₹${p.monthlyPrice}/mo, ${p.dataLimitGb ? `${p.dataLimitGb} GB FUP` : 'Unlimited Data'}${p.ottIncluded ? ', Free OTT + HD IPTV' : ''}`
    )
    .join('\n');

  return `You are Speedmaxx AI Support Assistant for Speedmaxx Digital Networks Pvt. Ltd. (Kankuri Road, Shirdi; website: www.speedmaxx.shirdi.com; Support: 9075088953 / 9075088954; Sales: 8109092323 / 9823365252).
Answer concisely, clearly, and helpfully using the live subscriber telemetry below:

Subscriber: ${ctx.subscriber.fullName} (${ctx.subscriber.subscriberId})
Area: ${ctx.subscriber.area}
Account Status: ${ctx.subscriber.accountStatus}
Active Plan: ${ctx.subscriber.plan.name} (${ctx.subscriber.plan.speedMbps} Mbps, ₹${ctx.subscriber.plan.monthlyPrice}/mo)
Data Used: ${ctx.subscriber.dataUsedGb} GB (${ctx.subscriber.daysRemaining} days left, valid till ${ctx.subscriber.validTill})
Router Model: ${ctx.subscriber.routerModel}
Gateway IP: ${ctx.subscriber.gatewayIp} | WAN IP: ${ctx.subscriber.wanIp}
Optical RX Power: ${ctx.subscriber.opticalPowerDbm} dBm | Signal: ${ctx.subscriber.signalStrengthPercent}%
Active Wi-Fi SSID: ${ctx.wifiConfig.ssid} (${ctx.wifiConfig.securityMode})
Connected Devices: ${ctx.connectedDevicesCount} online, ${ctx.blockedDevicesCount} blocked

Available Admin-Synced Plans:
${planLines}

Guidelines:
- Keep responses brief (2-5 short bullet points or sentences).
- Reference actual numbers from their telemetry when diagnosing Wi-Fi/optical issues.
- Never reveal raw passwords or fabricate transactions.`;
}

interface GeminiResponsePayload {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: { message?: string };
}

export async function testAiStudioConnection(
  apiKey: string,
  model: GeminiModelId = DEFAULT_GEMINI_MODEL
): Promise<{ ok: boolean; reply: string }> {
  const cleanKey = apiKey.trim();

  // Prefer server-side proxy so Render GEMINI_API_KEY also works cleanly
  try {
    const backendRes = await fetch('/api/ai/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey: cleanKey, model }),
    });
    const contentType = backendRes.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = (await backendRes.json()) as { ok?: boolean; reply?: string; error?: string };
      if (!backendRes.ok) throw new Error(data.error || `Server AI error (${backendRes.status})`);
      return { ok: true, reply: data.reply || 'Connected' };
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('Failed to fetch')) {
      throw err;
    }
  }

  if (!cleanKey) {
    throw new Error('Please enter your Google AI Studio API key.');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(cleanKey)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: 'Reply with: Speedmaxx AI connected.' }] }],
    }),
  });

  const data = (await res.json()) as GeminiResponsePayload;
  if (!res.ok) {
    throw new Error(data.error?.message || `Google AI Studio returned HTTP ${res.status}`);
  }
  return {
    ok: true,
    reply: data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || 'Connected',
  };
}

export async function askSpeedmaxxAi(
  prompt: string,
  ctx: PortalAiContext,
  options?: { apiKey?: string; model?: GeminiModelId }
): Promise<string> {
  const apiKey = (options?.apiKey ?? getSavedAiStudioApiKey()).trim();
  const model = options?.model ?? getSavedGeminiModel();
  const systemInstruction = buildSystemInstruction(ctx);

  // Try backend proxy first (keeps Render GEMINI_API_KEY private on server)
  try {
    const backendRes = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: prompt.trim(),
        systemInstruction,
        apiKey: apiKey || undefined,
        model,
      }),
    });
    const contentType = backendRes.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = (await backendRes.json()) as { reply?: string; error?: string };
      if (!backendRes.ok) {
        throw new Error(data.error || `Backend AI error (${backendRes.status})`);
      }
      if (data.reply) return data.reply;
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('Failed to fetch')) {
      throw err;
    }
  }

  if (!apiKey) {
    throw new Error('Google AI Studio API key is not configured yet.');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts: [{ text: prompt.trim() }] }],
      generationConfig: { temperature: 0.4, maxOutputTokens: 450 },
    }),
  });

  const data = (await res.json()) as GeminiResponsePayload;
  if (!res.ok) {
    throw new Error(data.error?.message || `Google AI Studio error (${res.status})`);
  }

  const reply = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!reply) throw new Error('Empty response received from Gemini.');
  return reply;
}
