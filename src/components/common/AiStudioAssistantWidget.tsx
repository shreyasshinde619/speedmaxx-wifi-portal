import React, { useState } from 'react';
import {
  Bot,
  ExternalLink,
  KeyRound,
  Loader2,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import {
  askSpeedmaxxAi,
  getSavedAiStudioApiKey,
  getSavedGeminiModel,
  saveAiStudioApiKey,
  type PortalAiContext,
} from '../../services/googleAiStudioService';

interface AiStudioAssistantWidgetProps {
  context: PortalAiContext;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', title: string, description?: string) => void;
}

interface ChatItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

const QUICK_PROMPTS = [
  'Analyze my Wi-Fi signal & optical health',
  'Which Speedmaxx plan fits 6 devices + 4K TV?',
  'How do I improve 5 GHz Wi-Fi range?',
];

export const AiStudioAssistantWidget: React.FC<AiStudioAssistantWidgetProps> = ({
  context,
  onNotify,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(getSavedAiStudioApiKey);
  const [hasKey, setHasKey] = useState(() => Boolean(getSavedAiStudioApiKey()));
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Namaste ${context.subscriber.fullName}! I am connected to your ${context.subscriber.plan.name} telemetry via Google AI Studio. Ask me about Wi-Fi speed, router health, or plan upgrades.`,
    },
  ]);

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKeyInput.trim()) return;
    saveAiStudioApiKey(apiKeyInput);
    setHasKey(true);
    onNotify('success', 'Google AI Studio Key Saved', 'Gemini AI Support is now ready.');
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatItem = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const reply = await askSpeedmaxxAi(trimmed, context, {
        apiKey: getSavedAiStudioApiKey(),
        model: getSavedGeminiModel(),
      });
      setMessages((prev) => [...prev, { id: `a-${Date.now()}`, role: 'assistant', text: reply }]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Google AI Studio.';
      setMessages((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, role: 'assistant', text: `Error: ${msg}` },
      ]);
      onNotify('error', 'Google AI Studio Error', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating Launcher Pill */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="fixed right-4 bottom-20 lg:bottom-5 z-40 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0b162c] to-[#1a2947] border border-orange-400/50 px-4 py-2.5 text-xs font-bold text-white shadow-xl shadow-slate-900/25 transition hover:scale-[1.02]"
          aria-label="Open Speedmaxx Google AI Assistant"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-r from-[#ff5500] to-[#ff7b00]">
            <Sparkles className="h-3.5 w-3.5 text-white" />
          </span>
          <span>Speedmaxx AI</span>
        </button>
      )}

      {/* Assistant Drawer */}
      {isOpen && (
        <div className="fixed right-4 bottom-20 lg:bottom-5 z-50 flex h-[470px] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between bg-gradient-to-r from-[#081020] to-[#17233b] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-r from-[#ff5500] to-[#ff7b00]">
                <Bot className="h-4 w-4 text-white" />
              </div>
              <div>
                <div className="font-display text-xs font-bold">Speedmaxx AI Assistant</div>
                <div className="text-[10px] text-orange-300">Powered by Google AI Studio</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label="Close AI assistant"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {!hasKey ? (
            <form onSubmit={handleSaveKey} className="flex flex-1 flex-col justify-center gap-3 p-5">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-500/15 text-orange-600 dark:text-orange-400">
                <KeyRound className="h-5 w-5" />
              </div>
              <div className="text-center">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Connect Google AI Studio
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Paste your Gemini API key from Google AI Studio (or configure <code className="font-mono-num">VITE_GEMINI_API_KEY</code> on Render).
                </p>
              </div>
              <input
                type="password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-xs font-mono-num text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-gradient-to-r from-[#ff5500] to-[#ff7b00] py-2.5 text-xs font-bold text-white shadow-md"
              >
                Save Key & Start AI Chat
              </button>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1 text-[11px] font-semibold text-orange-600 dark:text-orange-400 hover:underline"
              >
                Get free API key at aistudio.google.com <ExternalLink className="h-3 w-3" />
              </a>
            </form>
          ) : (
            <>
              {/* Messages */}
              <div className="flex-1 space-y-2.5 overflow-y-auto p-4 text-xs">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={[
                      'max-w-[88%] rounded-2xl px-3.5 py-2.5 leading-relaxed whitespace-pre-wrap',
                      m.role === 'user'
                        ? 'ml-auto bg-gradient-to-r from-[#ff5500] to-[#ff7b00] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100',
                    ].join(' ')}
                  >
                    {m.text}
                  </div>
                ))}
                {loading && (
                  <div className="inline-flex items-center gap-2 rounded-2xl bg-slate-100 dark:bg-slate-800 px-3.5 py-2 text-xs text-slate-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-orange-500" />
                    Analyzing with Gemini...
                  </div>
                )}
              </div>

              {/* Quick Chips */}
              <div className="flex gap-1.5 overflow-x-auto border-t border-slate-100 dark:border-slate-800 px-3 py-2">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={loading}
                    onClick={() => void sendMessage(q)}
                    className="shrink-0 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:border-orange-400"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {/* Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessage(input);
                }}
                className="flex items-center gap-2 border-t border-slate-200 dark:border-slate-800 p-3"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask Speedmaxx AI..."
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-orange-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-600 text-white hover:bg-orange-700 disabled:opacity-50"
                  aria-label="Send message"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </>
  );
};
