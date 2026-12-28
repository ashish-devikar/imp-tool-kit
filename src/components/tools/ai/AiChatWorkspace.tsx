import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Copy,
  Download,
  Loader2,
  MessageSquarePlus,
  RefreshCw,
  Send,
  Settings2,
  Trash2,
  User,
} from 'lucide-react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { copyToClipboard, downloadText, makeId } from '@/lib/format';
import { evaluateExpression } from '@/lib/calculators/mathEngine';
import { useToast } from '@/components/ui/Toast';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode: 'local' | 'api';
  timestamp: number;
}

interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: number;
}

const STORAGE_KEY = 'imptoolkit:ai-conversations';

function runLocalHelper(prompt: string): string {
  const q = prompt.trim();
  const low = q.toLowerCase();

  // Safe math detection
  const mathCandidate = q.replace(/^(calculate|calc|what is|solve|compute)\s+/i, '').replace(/\?$/, '').trim();
  if (/^[\d\s+\-*/().^%π]+$/.test(mathCandidate) && /\d/.test(mathCandidate)) {
    try {
      const val = evaluateExpression(mathCandidate);
      return `**Local Helper — Calculation Result**\n\n\`${mathCandidate}\` = **${val}**\n\n_Need full conversational AI? Switch to Optional Server API mode in Settings (requires a server-side \`OPENAI_API_KEY\` or \`GEMINI_API_KEY\`)._`;
    } catch {
      // fall through
    }
  }

  if (low.includes('html') && (low.includes('template') || low.includes('boilerplate') || low.includes('starter'))) {
    return `Here is a clean semantic HTML5 starter template:\n\n\`\`\`html\n<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>My Page</title>\n</head>\n<body>\n  <main>\n    <h1>Hello World</h1>\n  </main>\n</body>\n</html>\n\`\`\`\n\n_Generated locally by rule-based helper (not an LLM)._`;
  }

  if (low.includes('wordpress') || low.includes('php')) {
    return `**WordPress / PHP Quick Tip (Local Helper)**\n\nUse nonces and sanitization for safe forms:\n\`\`\`php\n$title = sanitize_text_field( wp_unslash( $_POST['title'] ?? '' ) );\nif ( ! wp_verify_nonce( $_POST['_wpnonce'] ?? '', 'my_action' ) ) {\n  wp_die( 'Invalid request' );\n}\n\`\`\`\n\n_Running in offline Local Helper mode. Configure \`/api/chat\` on your server for full AI debugging._`;
  }

  if (low.includes('css') && (low.includes('center') || low.includes('flex') || low.includes('grid'))) {
    return `**Centering in Modern CSS**\n\n\`\`\`css\n.parent {\n  display: grid;\n  place-items: center;\n  min-height: 100vh;\n}\n\`\`\`\n\n_Generated locally by ImpToolKit Local Helper._`;
  }

  if (low.includes('seo')) {
    return `**Technical SEO Checklist (Local Helper)**\n\n1. Unique \`<title>\` (50–60 chars) & meta description (140–160 chars)\n2. Single \`<h1>\` per page with clear semantic hierarchy\n3. Canonical URL tag + \`sitemap.xml\` + \`robots.txt\`\n4. Compressed WebP/AVIF images with \`alt\` text\n5. Core Web Vitals: lazy-load heavy scripts & avoid layout shift\n\n_Tip: Use our JSON Formatter, HTML Minifier, and Text Summarizer tools for free offline optimization._`;
  }

  return `**Local Helper Mode (Limited Offline Assistant)**\n\nI cannot run a ChatGPT-level language model directly in static browser JavaScript without a server API key — and ImpToolKit never fakes AI answers.\n\n**What I can do offline right now:**\n- Solve math expressions (e.g. \`calculate (250 * 1.18) + sqrt(144)\`)\n- Provide quick **HTML**, **CSS**, **PHP / WordPress**, and **SEO** starter guides\n- Help you pick built-in ImpToolKit tools (GST Calculator, Summarizer, Translator, Formatter)\n\n**To enable genuine AI chat:** configure an authorized server-side API key (\`OPENAI_API_KEY\` or \`GEMINI_API_KEY\`) in your Vercel environment variables and switch Mode to **Server API (\`/api/chat\`)** above.`;
}

function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [];
}

export function AiChatWorkspace() {
  const { notify } = useToast();
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const existing = loadConversations();
    if (existing.length > 0) return existing;
    return [{ id: makeId('chat'), title: 'New Chat', messages: [], updatedAt: Date.now() }];
  });
  const [activeId, setActiveId] = useState<string>(() => conversations[0]?.id ?? '');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'local' | 'api'>('local');
  const [endpoint, setEndpoint] = useState('/api/chat');
  const [showSettings, setShowSettings] = useState(false);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  const active = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? conversations[0],
    [conversations, activeId]
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    } catch {
      // ignore quota
    }
  }, [conversations]);

  useEffect(() => {
    const el = messagesContainerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [active?.messages.length, loading]);

  function startNewChat() {
    const conv: Conversation = { id: makeId('chat'), title: 'New Chat', messages: [], updatedAt: Date.now() };
    setConversations((prev) => [conv, ...prev]);
    setActiveId(conv.id);
  }

  function deleteChat(id: string) {
    setConversations((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (next.length === 0) {
        const fresh: Conversation = { id: makeId('chat'), title: 'New Chat', messages: [], updatedAt: Date.now() };
        setActiveId(fresh.id);
        return [fresh];
      }
      if (activeId === id) setActiveId(next[0].id);
      return next;
    });
  }

  async function sendPrompt(promptText: string, replaceLastAssistant = false) {
    const text = promptText.trim();
    if (!text || !active || loading) return;

    const userMsg: ChatMessage = { id: makeId('m'), role: 'user', content: text, mode, timestamp: Date.now() };
    let historyForApi: ChatMessage[];

    if (replaceLastAssistant) {
      historyForApi = active.messages.slice(0, -1);
      setConversations((prev) =>
        prev.map((c) => (c.id === active.id ? { ...c, messages: historyForApi, updatedAt: Date.now() } : c))
      );
    } else {
      historyForApi = [...active.messages, userMsg];
      setConversations((prev) =>
        prev.map((c) =>
          c.id === active.id
            ? {
                ...c,
                title: c.messages.length === 0 ? text.slice(0, 36) : c.title,
                messages: historyForApi,
                updatedAt: Date.now(),
              }
            : c
        )
      );
      setInput('');
    }

    setLoading(true);
    let reply = '';
    let usedMode: 'local' | 'api' = mode;

    try {
      if (mode === 'api') {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: historyForApi.map((m) => ({ role: m.role, content: m.content })),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || `Server endpoint returned HTTP ${res.status}`);
        }
        reply = data.reply || 'Empty response from server endpoint.';
      } else {
        await new Promise((r) => setTimeout(r, 180));
        reply = runLocalHelper(text);
      }
    } catch (err) {
      usedMode = 'local';
      reply = `**Server API Error:** ${err instanceof Error ? err.message : String(err)}\n\nConfigure \`OPENAI_API_KEY\` or \`GEMINI_API_KEY\` in your Vercel project environment variables for \`/api/chat\`, or switch back to **Local Helper Mode**.`;
    } finally {
      setLoading(false);
    }

    const assistantMsg: ChatMessage = {
      id: makeId('m'),
      role: 'assistant',
      content: reply,
      mode: usedMode,
      timestamp: Date.now(),
    };
    setConversations((prev) =>
      prev.map((c) => (c.id === active.id ? { ...c, messages: [...historyForApi, assistantMsg], updatedAt: Date.now() } : c))
    );
  }

  function exportMarkdown() {
    if (!active) return;
    const md = active.messages
      .map((m) => `### ${m.role === 'user' ? 'User' : `Assistant (${m.mode})`}\n\n${m.content}`)
      .join('\n\n---\n\n');
    downloadText(md || '# Empty Conversation', `${active.title.replace(/[^a-z0-9-_]+/gi, '_')}.md`, 'text/markdown');
    notify('Exported conversation as Markdown', 'success');
  }

  function renderMd(content: string) {
    const html = marked.parse(content, { async: false }) as string;
    return DOMPurify.sanitize(html);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Sidebar history */}
      <aside className="lg:col-span-3 panel-card p-3 flex flex-col gap-2 max-h-[600px]">
        <button onClick={startNewChat} className="btn-primary w-full text-xs">
          <MessageSquarePlus className="h-3.5 w-3.5" /> New Chat
        </button>

        <div className="flex-1 overflow-y-auto space-y-1 pr-1">
          {conversations.map((c) => (
            <div
              key={c.id}
              onClick={() => setActiveId(c.id)}
              className={`group flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs cursor-pointer transition-colors ${
                c.id === active?.id ? 'bg-indigo-500/15 text-indigo-400 font-semibold' : 'hover:bg-indigo-500/10'
              }`}
            >
              <span className="truncate">{c.title}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  deleteChat(c.id);
                }}
                className="opacity-50 hover:opacity-100 hover:text-red-500"
                title="Delete chat"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        <button onClick={() => setShowSettings((s) => !s)} className="btn-secondary w-full text-xs">
          <Settings2 className="h-3.5 w-3.5" /> Provider Settings
        </button>
      </aside>

      {/* Main chat pane */}
      <section className="lg:col-span-9 panel-card flex flex-col h-[600px] overflow-hidden">
        {/* Top bar */}
        <div className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-2">
            <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${mode === 'local' ? 'bg-amber-500/15 text-amber-500' : 'bg-emerald-500/15 text-emerald-500'}`}>
              {mode === 'local' ? 'Local Helper Mode (Limited Offline)' : 'Server API Mode'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button onClick={exportMarkdown} className="btn-secondary !py-1 !px-2.5 text-xs">
              <Download className="h-3 w-3" /> Export .md
            </button>
            <button
              onClick={() =>
                active &&
                setConversations((prev) =>
                  prev.map((c) => (c.id === active.id ? { ...c, messages: [], title: 'New Chat' } : c))
                )
              }
              className="btn-secondary !py-1 !px-2.5 text-xs"
            >
              Clear
            </button>
          </div>
        </div>

        {showSettings && (
          <div className="p-3.5 border-b text-xs space-y-2" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
            <div className="flex flex-wrap gap-3 items-center">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="radio" checked={mode === 'local'} onChange={() => setMode('local')} />
                Local Helper (Offline, rule-based — no LLM)
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="radio" checked={mode === 'api'} onChange={() => setMode('api')} />
                Optional Server Endpoint (<code>/api/chat</code>)
              </label>
            </div>
            {mode === 'api' && (
              <input value={endpoint} onChange={(e) => setEndpoint(e.target.value)} className="input-field font-mono text-xs !max-w-sm" placeholder="/api/chat" />
            )}
            <p className="text-[11px]" style={{ color: 'var(--text-soft)' }}>
              Zero API keys are ever stored in frontend code. Deploy <code>api/chat.ts</code> with server-side <code>OPENAI_API_KEY</code> or <code>GEMINI_API_KEY</code> env vars on Vercel to unlock full LLM chat.
            </p>
          </div>
        )}

        {/* Messages */}
        <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 space-y-4">
          {active?.messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center gap-3 px-4">
              <Bot className="h-10 w-10 text-indigo-400" />
              <p className="font-bold text-base">ImpToolKit Assistant</p>
              <p className="text-xs max-w-md" style={{ color: 'var(--text-muted)' }}>
                Currently in <strong>Local Helper Mode</strong> (honest rule-based helper for math, HTML/CSS/WordPress snippets, and SEO checklists). Connect an optional server endpoint for real LLM replies.
              </p>
              <div className="flex flex-wrap justify-center gap-2 mt-2">
                {['calculate (10000 * 1.18) + 250', 'HTML starter template', 'CSS center flex grid', 'SEO checklist'].map((s) => (
                  <button key={s} onClick={() => sendPrompt(s)} className="btn-secondary !py-1.5 !px-3 text-xs">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {active?.messages.map((m, idx) => (
            <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {m.role === 'assistant' && (
                <div className="h-7 w-7 rounded-lg bg-indigo-500/15 text-indigo-400 flex items-center justify-center shrink-0">
                  <Bot className="h-4 w-4" />
                </div>
              )}
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm space-y-2 ${
                  m.role === 'user' ? 'bg-indigo-600 text-white' : 'border'
                }`}
                style={m.role === 'assistant' ? { backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' } : undefined}
              >
                {m.role === 'user' ? (
                  <p className="whitespace-pre-wrap">{m.content}</p>
                ) : (
                  <div
                    className="prose prose-sm dark:prose-invert max-w-none [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:p-2.5 [&_pre]:bg-black/30 [&_code]:font-mono [&_code]:text-xs"
                    dangerouslySetInnerHTML={{ __html: renderMd(m.content) }}
                  />
                )}
                <div className="flex items-center gap-2 pt-1 opacity-75 text-[11px]">
                  <button
                    onClick={async () => {
                      await copyToClipboard(m.content);
                      notify('Message copied', 'success');
                    }}
                    className="inline-flex items-center gap-1 hover:opacity-100 cursor-pointer"
                  >
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                  {m.role === 'assistant' && idx === active.messages.length - 1 && idx > 0 && (
                    <button
                      onClick={() => sendPrompt(active.messages[idx - 1].content, true)}
                      className="inline-flex items-center gap-1 hover:opacity-100 cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" /> Regenerate
                    </button>
                  )}
                </div>
              </div>
              {m.role === 'user' && (
                <div className="h-7 w-7 rounded-lg bg-slate-500/20 flex items-center justify-center shrink-0">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
              <Loader2 className="h-4 w-4 animate-spin text-indigo-400" /> Thinking…
            </div>
          )}
        </div>

        {/* Input */}
        <div className="p-3 border-t flex gap-2" style={{ borderColor: 'var(--border)' }}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && sendPrompt(input)}
            placeholder="Ask a question, request a code snippet, or type a math expression..."
            className="input-field"
          />
          <button onClick={() => sendPrompt(input)} disabled={loading || !input.trim()} className="btn-primary shrink-0">
            <Send className="h-4 w-4" /> Send
          </button>
        </div>
      </section>
    </div>
  );
}
