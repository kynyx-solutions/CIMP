"use client";
// An "ask anything" box placed on a page: type (or speak) a question and the AI assistant's answer
// appears right under the box, with room for follow-ups. It shares its conversation with the AI
// panel, so "Open full chat" continues the same thread.
import { useEffect, useRef, useState } from "react";
import { recognitionCtor, Rich } from "@/components/AiChat";

type Turn = { role: "user" | "assistant"; content: string };
const STORE = "cimp.aiChat";

const Svg = ({ d, className = "w-5 h-5" }: { d: string; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const MIC = "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Zm-7 9a7 7 0 0 0 14 0M12 19v3";
const SEND = "M4 12 20 4l-6 16-3-7z";
const SEARCH = "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 3-4.35-4.35";

export default function AiAskBox({ suggestions = [] }: { suggestions?: string[] }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [off, setOff] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [canTalk, setCanTalk] = useState(false);
  const rec = useRef<{ stop(): void } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCanTalk(!!recognitionCtor());
    fetch("/api/ai/chat").then((r) => r.json()).then((s) => setOff(s.available ? null : s.reason)).catch(() => {});
    try { const saved = JSON.parse(sessionStorage.getItem(STORE) ?? "[]"); if (Array.isArray(saved)) setTurns(saved.slice(-30)); } catch {}
    return () => rec.current?.stop();
  }, []);
  useEffect(() => {
    try { sessionStorage.setItem(STORE, JSON.stringify(turns.slice(-30))); } catch {}
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [turns, busy]);

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    const next = [...turns, { role: "user" as const, content: q }];
    setTurns(next); setInput(""); setBusy(true); setError("");
    try {
      const res = await fetch("/api/ai/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: next.slice(-20) }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setError(d.error || "The assistant could not answer."); return; }
      setTurns((t) => [...t, { role: "assistant", content: d.reply }]);
    } catch { setError("Could not reach the assistant. Check your connection."); }
    finally { setBusy(false); }
  }

  function mic() {
    if (listening) { rec.current?.stop(); return; }
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = "en-IN"; r.interimResults = true; r.continuous = false;
    let finalText = "";
    r.onresult = (e: any) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript; else interim += e.results[i][0].transcript;
      }
      setInput((finalText + interim).trim());
    };
    r.onerror = (e: any) => setError(e?.error === "not-allowed" ? "Allow the microphone in your browser to speak your question." : "Could not hear that. Try again.");
    r.onend = () => { setListening(false); if (finalText.trim()) ask(finalText); };
    rec.current = r; setError(""); setListening(true); r.start();
  }

  const openPanel = (mode: "chat" | "talk") => window.dispatchEvent(new CustomEvent("cimp:ai-open", { detail: mode }));
  const shown = turns.slice(-6);

  return (
    <div className="relative z-20">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-3">
        <span className="ai-orb w-9 h-9 rounded-xl bg-linear-to-br from-saffron-400 to-leaf-600 text-white flex items-center justify-center text-lg shrink-0" aria-hidden="true">✦</span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-bold text-navy leading-tight">Ask AI</h2>
          <p className="text-xs text-muted">Ask anything: applications, startups, mentors, what is waiting on you</p>
        </div>
        <button type="button" onClick={() => openPanel("talk")} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-saffron-50 text-saffron-600 text-xs font-bold hover:bg-saffron-100 transition-colors">
          <Svg d={MIC} className="w-4 h-4" /> Talk
        </button>
        {turns.length > 0 && <button type="button" onClick={() => openPanel("chat")} className="px-3 py-1.5 rounded-xl bg-bg text-navy text-xs font-semibold hover:bg-leaf-50">Open full chat</button>}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); ask(input); }}
        className="flex items-center gap-2 rounded-2xl border-2 border-border bg-white pl-4 pr-1.5 py-1.5 focus-within:border-brand-2 focus-within:shadow-[0_0_0_4px_rgba(140,198,63,0.18)] transition-all">
        <Svg d={SEARCH} className="w-5 h-5 text-muted shrink-0" />
        <label className="flex-1 min-w-0">
          <span className="sr-only">Ask the AI assistant anything</span>
          <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={2000} disabled={!!off}
            placeholder={listening ? "Listening… speak now" : "Type anything… e.g. Which agri startups are at MVP stage?"}
            className="w-full h-11 bg-transparent text-[15px] text-navy placeholder:text-faint focus:outline-hidden disabled:opacity-60" />
        </label>
        {canTalk && (
          <button type="button" onClick={mic} disabled={busy || !!off} aria-pressed={listening} aria-label={listening ? "Stop listening" : "Speak your question"}
            className={`relative w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors disabled:opacity-40 ${listening ? "bg-saffron-500 text-white" : "text-brand hover:bg-leaf-50"}`}>
            {listening && <span className="absolute inset-0 rounded-xl bg-saffron-500 opacity-60 hero-ping" aria-hidden="true" />}
            <Svg d={MIC} className="relative w-5 h-5" />
          </button>
        )}
        <button type="submit" disabled={!input.trim() || busy || !!off}
          className="h-10 px-4 rounded-xl bg-brand text-white text-sm font-bold flex items-center gap-1.5 hover:opacity-90 disabled:opacity-40 transition-opacity shrink-0">
          <Svg d={SEND} className="w-4 h-4" /> <span className="hidden sm:inline">Ask</span>
        </button>
      </form>

      {off && <p role="alert" className="mt-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">{off}</p>}
      {error && <p role="alert" className="mt-2 text-xs text-red-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</p>}

      {turns.length === 0 && !busy ? (
        suggestions.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button key={s} type="button" onClick={() => ask(s)} disabled={!!off}
                className="text-xs px-3 py-1.5 rounded-full bg-bg text-secondary hover:bg-leaf-50 hover:text-brand transition-colors disabled:opacity-50">{s}</button>
            ))}
          </div>
        )
      ) : (
        <div ref={listRef} className="mt-3 max-h-80 overflow-y-auto space-y-2 rounded-2xl bg-[#F7F8F5] p-3" aria-live="polite">
          {shown.map((t, i) => (
            <div key={turns.length - shown.length + i} className={`flex ${t.role === "user" ? "justify-end" : "justify-start"} chat-msg`}>
              <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm whitespace-pre-wrap wrap-break-word ${t.role === "user" ? "bg-brand text-white rounded-br-md" : "bg-white text-navy rounded-bl-md shadow-card"}`}>
                {t.role === "assistant" ? <Rich text={t.content} /> : t.content}
              </div>
            </div>
          ))}
          {busy && (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-bl-md bg-white shadow-card px-4 py-3 flex gap-1" aria-label="The assistant is thinking">
                {[0, 1, 2].map((i) => <span key={i} className="w-2 h-2 rounded-full bg-brand-2 ai-dot" style={{ animationDelay: `${i * 150}ms` }} />)}
              </div>
            </div>
          )}
          {!busy && <div className="flex items-center justify-between pt-1 text-[11px] text-muted">
            <span>AI answers can be wrong; check before you act.</span>
            <button type="button" onClick={() => { setTurns([]); setError(""); }} className="hover:text-brand">Clear</button>
          </div>}
        </div>
      )}
    </div>
  );
}
