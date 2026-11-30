"use client";
// Chat on every signed-in page: a button in the bottom-right corner opens the user's conversations
// (the same ones as the Messages page, with the same access rules) and lets them read and reply
// without leaving the page. Hidden on the Messages page itself.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ROLE_LABELS } from "@/lib/workflow";
import { announceUnread, markTeamSeen, threadsUrl } from "@/lib/chat-client";
import AiChat from "@/components/AiChat";

type Thread = { type: string; id: string; title: string; subtitle: string; group: string; unread: number; lastAt: string | null; lastText: string | null };
type Msg = { _id: string; senderName: string; senderRole: string; content: string; createdAt: string; mine: boolean };

const LIST_POLL_MS = 20_000, THREAD_POLL_MS = 5_000;

const ago = (iso: string | null) => {
  if (!iso) return "";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 1 ? "now" : m < 60 ? `${m}m` : m < 1440 ? `${Math.round(m / 60)}h` : new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
const initials = (s: string) => s.replace(/^Sample \w+:\s*/, "").split(/[\s↔]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

const Svg = ({ d, className = "w-5 h-5" }: { d: string; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const P = {
  chat: "M4 5h16v11H8l-4 4z M8 9h8M8 12h5",
  close: "M6 6l12 12M18 6 6 18",
  back: "M15 6l-6 6 6 6",
  send: "M4 12 20 4l-6 16-3-7z",
  expand: "M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 5 5",
};

// The AI assistant appears as a pinned conversation at the top of the list
const AI_THREAD: Thread = { type: "ai", id: "ai", title: "AI assistant", subtitle: "Ask about the portal and your work", group: "", unread: 0, lastAt: null, lastText: null };

export default function ChatDock({ role }: { role: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [threads, setThreads] = useState<Thread[] | null>(null);
  const [active, setActive] = useState<Thread | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [meta, setMeta] = useState<{ canPost: boolean; notice: string | null }>({ canPost: false, notice: null });
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const hidden = pathname === "/messages";

  const loadThreads = useCallback(async () => {
    try {
      const res = await fetch(threadsUrl());
      if (res.ok) { const t = (await res.json()).threads; setThreads(t); announceUnread(t); }
    } catch {}
  }, []);

  const loadMessages = useCallback(async (t: Thread, quiet = false) => {
    try {
      const res = await fetch(`/api/chat?type=${t.type}&id=${t.id}`);
      const d = await res.json();
      if (!res.ok) { if (!quiet) setError(d.error || "Could not open this conversation"); return; }
      setMsgs(d.messages); setMeta({ canPost: d.canPost, notice: d.notice }); setError("");
      if (t.type === "team") markTeamSeen();
    } catch {}
  }, []);

  // Unread badge: refresh the list now and then while the tab is visible
  useEffect(() => {
    if (hidden) return;
    loadThreads();
    const t = setInterval(() => { if (document.visibilityState === "visible") loadThreads(); }, LIST_POLL_MS);
    return () => clearInterval(t);
  }, [hidden, loadThreads]);

  // An open conversation refreshes every few seconds
  useEffect(() => {
    if (!open || !active || active.type === "ai") return;
    loadMessages(active).then(loadThreads);
    const t = setInterval(() => { if (document.visibilityState === "visible") loadMessages(active, true); }, THREAD_POLL_MS);
    return () => clearInterval(t);
  }, [open, active, loadMessages, loadThreads]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [msgs.length, active]);
  useEffect(() => { if (active && meta.canPost) inputRef.current?.focus(); }, [active, meta.canPost]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const content = input.trim();
    if (!content || !active || sending) return;
    setSending(true); setError("");
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: active.type, id: active.id, content }) });
      const d = await res.json();
      if (!res.ok) setError(d.error || "Could not send");
      else { setMsgs((m) => [...m, d.message]); setInput(""); loadThreads(); }
    } catch { setError("Could not send. Check your connection."); }
    finally { setSending(false); }
  }

  if (hidden) return null;
  const unread = (threads ?? []).reduce((n, t) => n + t.unread, 0);
  const q = query.trim().toLowerCase();
  const shown = (threads ?? []).filter((t) => !q || `${t.title} ${t.subtitle}`.toLowerCase().includes(q));
  const groups = Array.from(new Set(shown.map((t) => t.group)));

  return (
    <>
      {/* Launcher */}
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="chat-dock"
        aria-label={open ? "Close chat" : `Open chat${unread ? ` (${unread} unread)` : ""}`}
        className={`fixed bottom-5 right-5 z-[55] w-14 h-14 rounded-full bg-gradient-to-br from-leaf-600 to-navy text-white shadow-card-lg flex items-center justify-center transition-transform duration-200 hover:scale-105 active:scale-95 ${open ? "max-sm:hidden" : ""}`}>
        <span className={`transition-transform duration-300 ${open ? "rotate-90" : ""}`}><Svg d={open ? P.close : P.chat} className="w-6 h-6" /></span>
        {!open && unread > 0 && (
          <span className="absolute -top-1 -right-1 flex">
            <span className="absolute inline-flex h-full w-full rounded-full bg-saffron-500 opacity-60 hero-ping" />
            <span className="relative min-w-[22px] h-[22px] px-1.5 rounded-full bg-saffron-500 border-2 border-white text-[11px] font-bold flex items-center justify-center tabular-nums">{unread > 99 ? "99+" : unread}</span>
          </span>
        )}
      </button>

      {/* Panel */}
      {open && (
        <section id="chat-dock" role="dialog" aria-label="Chat"
          className="chat-in fixed z-[56] bottom-24 right-5 max-sm:inset-0 max-sm:bottom-0 max-sm:right-0 w-[380px] max-sm:w-full h-[560px] max-h-[calc(100vh-7rem)] max-sm:max-h-none max-sm:h-full bg-white sm:rounded-2xl shadow-card-lg border border-border flex flex-col overflow-hidden">
          <header className="flex items-center gap-2 px-4 h-14 flex-shrink-0 bg-gradient-to-r from-leaf-600 to-navy text-white">
            {active ? (
              <>
                <button onClick={() => { setActive(null); setMsgs([]); setError(""); }} aria-label="Back to conversations" className="p-1.5 -ml-1.5 rounded-lg hover:bg-white/15"><Svg d={P.back} /></button>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold truncate">{active.title}</span>
                  <span className="block text-[11px] text-white/75 truncate">{active.subtitle}</span>
                </span>
              </>
            ) : (
              <span className="flex-1 font-display font-bold">Chat {unread > 0 && <span className="ml-1 px-2 py-0.5 rounded-full bg-white/20 text-xs tabular-nums">{unread} new</span>}</span>
            )}
            {active?.type !== "ai" && <Link href={active ? `/messages?type=${active.type}&id=${active.id}` : "/messages"} onClick={() => setOpen(false)} title="Open in Messages" aria-label="Open in Messages" className="p-1.5 rounded-lg hover:bg-white/15"><Svg d={P.expand} className="w-4 h-4" /></Link>}
            <button onClick={() => setOpen(false)} aria-label="Close chat" className="p-1.5 -mr-1.5 rounded-lg hover:bg-white/15"><Svg d={P.close} /></button>
          </header>

          {!active ? (
            <>
              <div className="p-3 border-b border-border flex-shrink-0">
                <label className="relative block">
                  <span className="sr-only">Search conversations</span>
                  <Svg d={P.search} className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search conversations"
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-bg text-sm font-body text-navy placeholder:text-faint focus:outline-none focus:ring-2 focus:ring-brand-2" />
                </label>
              </div>
              <div className="flex-1 overflow-y-auto">
                <button onClick={() => setActive(AI_THREAD)} className="group w-[calc(100%-1.5rem)] mx-3 mt-3 flex items-center gap-3 px-3 py-3 rounded-xl text-left bg-gradient-to-r from-leaf-50 to-saffron-50 border border-leaf-100 hover:border-brand transition-colors">
                  <span className="ai-orb w-10 h-10 rounded-xl bg-gradient-to-br from-brand-2 to-leaf-700 text-white flex items-center justify-center text-lg flex-shrink-0" aria-hidden="true">✦</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-navy">AI assistant</span>
                    <span className="block text-xs text-muted truncate">Ask or talk: status, tasks, startups, how-to</span>
                  </span>
                  <span className="text-brand opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" aria-hidden="true">›</span>
                </button>
                {threads === null ? (
                  <p className="p-6 text-center text-sm text-muted">Loading…</p>
                ) : shown.length === 0 ? (
                  <p className="p-6 text-center text-sm text-muted">{q ? "No conversation matches." : "No conversations yet. They appear here once you apply, connect with a mentor or join the office team."}</p>
                ) : groups.map((g) => (
                  <div key={g}>
                    <p className="px-4 pt-3 pb-1 text-[11px] font-mono uppercase tracking-wider text-faint">{g}</p>
                    <ul>
                      {shown.filter((t) => t.group === g).map((t) => (
                        <li key={t.type + t.id}>
                          <button onClick={() => { setActive(t); setMsgs([]); }} className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-bg focus-visible:bg-bg transition-colors">
                            <span className={`w-10 h-10 rounded-xl flex items-center justify-center font-display font-bold text-sm flex-shrink-0 ${t.type === "team" ? "bg-saffron-50 text-saffron-600" : "bg-leaf-50 text-brand"}`} aria-hidden="true">{initials(t.title)}</span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-baseline justify-between gap-2">
                                <span className={`text-sm truncate ${t.unread ? "font-bold text-navy" : "font-semibold text-navy"}`}>{t.title}</span>
                                <span className="text-[10px] text-faint flex-shrink-0">{ago(t.lastAt)}</span>
                              </span>
                              <span className="flex items-center justify-between gap-2">
                                <span className={`text-xs truncate ${t.unread ? "text-navy" : "text-muted"}`}>{t.lastText ?? t.subtitle}</span>
                                {t.unread > 0 && <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-saffron-500 text-white text-[10px] font-bold flex items-center justify-center flex-shrink-0">{t.unread}</span>}
                              </span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </>
          ) : active.type === "ai" ? (
            <AiChat role={role} />
          ) : (
            <>
              <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2 bg-[#F7F8F5]">
                {meta.notice && <p className="text-[11px] text-center text-muted bg-white border border-border rounded-lg px-3 py-1.5">{meta.notice}</p>}
                {msgs.length === 0 && !error && <p className="text-center text-sm text-muted py-8">No messages yet. Say hello 👋</p>}
                {msgs.map((m, i) => {
                  const showName = !m.mine && (i === 0 || msgs[i - 1].senderName !== m.senderName);
                  return (
                    <div key={m._id} className={`flex ${m.mine ? "justify-end" : "justify-start"} chat-msg`}>
                      <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm shadow-card ${m.mine ? "bg-brand text-white rounded-br-md" : "bg-white text-navy rounded-bl-md"}`}>
                        {showName && <p className="text-[11px] font-semibold text-brand mb-0.5">{m.senderName.replace(/^Sample \w+:\s*/, "")} <span className="font-normal text-muted">· {ROLE_LABELS[m.senderRole] ?? m.senderRole}</span></p>}
                        <p className="whitespace-pre-wrap break-words">{m.content}</p>
                        <p className={`text-[10px] mt-0.5 text-right ${m.mine ? "text-white/70" : "text-faint"}`}>{time(m.createdAt)}</p>
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>
              {error && <p role="alert" className="px-4 py-2 text-xs text-red-700 bg-red-50 border-t border-red-100">{error}</p>}
              {meta.canPost ? (
                <form onSubmit={send} className="flex items-end gap-2 p-3 border-t border-border flex-shrink-0">
                  <label className="flex-1">
                    <span className="sr-only">Message</span>
                    <textarea ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} rows={1} maxLength={2000}
                      onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                      placeholder="Write a message…" className="w-full resize-none max-h-28 px-3.5 py-2.5 rounded-xl bg-bg text-sm font-body text-navy placeholder:text-faint focus:outline-none focus:ring-2 focus:ring-brand-2" />
                  </label>
                  <button type="submit" disabled={!input.trim() || sending} aria-label="Send"
                    className="w-10 h-10 rounded-xl bg-brand text-white flex items-center justify-center hover:opacity-90 disabled:opacity-40 transition-opacity flex-shrink-0"><Svg d={P.send} className="w-4 h-4" /></button>
                </form>
              ) : (
                <p className="p-3 border-t border-border text-xs text-center text-muted flex-shrink-0">{meta.notice ?? "You can read this conversation but not reply."}</p>
              )}
            </>
          )}
        </section>
      )}
    </>
  );
}
