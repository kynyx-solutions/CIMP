"use client";
// AI assistant conversation (opened from the AI launcher). Two modes share one conversation:
// Chat — type, or tap the mic once; replies can be read aloud.
// Talk — hands-free: it listens, answers out loud, then listens again until you stop it.
// Speech uses the browser's own recognition and synthesis (English or Hindi). The conversation is
// kept in this browser tab only.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";

type Turn = { role: "user" | "assistant"; content: string };

const STORE = "cimp.aiChat", SPEAK = "cimp.aiSpeak";
const SUGGESTIONS: Record<string, string[]> = {
  incubatee: ["What is the status of my application?", "What should I do next?", "Which startups work on SDG 3?"],
  mentor: ["How do I become an investor too?", "Which startups are at Scale stage?", "What is waiting for me?"],
  office: ["What is waiting on me today?", "How many applications are at each stage?", "Show agri startups at MVP stage"],
};

// Speech recognition is prefixed in Chrome and Safari
type Recognition = {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: ((e: any) => void) | null; onend: (() => void) | null; onerror: ((e: any) => void) | null;
  start(): void; stop(): void;
};
export const recognitionCtor = (): (new () => Recognition) | null =>
  typeof window === "undefined" ? null : ((window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition ?? null);

const Svg = ({ d, className = "w-4 h-4" }: { d: string; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const MIC = "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Zm-7 9a7 7 0 0 0 14 0M12 19v3";
const SEND = "M4 12 20 4l-6 16-3-7z";
const SPEAKER_ON = "M4 9v6h4l5 4V5L8 9zm12 0a4 4 0 0 1 0 6m2.5-9a8 8 0 0 1 0 12";
const SPEAKER_OFF = "M4 9v6h4l5 4V5L8 9zm12 1 5 5m0-5-5 5";
const STOP = "M7 7h10v10H7z";

/** Paths such as /approvals become links; everything else stays text. */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(\/(?:approvals|network|qpr|invest|finance|hr|crm|social|reports|broadcast|posts|staff|admin|messages|profile|settings|startups|apply|connect|mentor|mentorship|dashboard)(?:[/?][\w\-/?=&]*)?)/g);
  return <>{parts.map((p, i) => (i % 2 ? <Link key={i} href={p} className="underline font-semibold">{p}</Link> : <span key={i}>{p}</span>))}</>;
}

export default function AiChat({ role, mode = "chat" }: { role: string; mode?: "chat" | "talk" }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<{ available: boolean; reason: string | null } | null>(null);
  const [listening, setListening] = useState(false);
  const [lang, setLang] = useState<"en-IN" | "hi-IN">("en-IN");
  const [speakReplies, setSpeakReplies] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [talkOn, setTalkOn] = useState(false);
  const [heard, setHeard] = useState("");
  const talkRef = useRef(false);
  const rec = useRef<Recognition | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const canTalk = !!recognitionCtor();
  const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    fetch("/api/ai/chat").then((r) => r.json()).then(setStatus).catch(() => setStatus({ available: false, reason: "Could not reach the assistant." }));
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORE) ?? "[]");
      if (Array.isArray(saved)) setTurns(saved.slice(-30));
      setSpeakReplies(localStorage.getItem(SPEAK) === "1");
    } catch {}
    return () => { talkRef.current = false; rec.current?.stop(); if ("speechSynthesis" in window) window.speechSynthesis.cancel(); };
  }, []);
  // Leaving Talk mode ends the hands-free loop
  useEffect(() => { if (mode !== "talk") stopTalk(); }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { try { sessionStorage.setItem(STORE, JSON.stringify(turns.slice(-30))); } catch {} endRef.current?.scrollIntoView({ block: "end" }); }, [turns, busy]);

  function speak(text: string, onDone?: () => void) {
    if (!canSpeak) { onDone?.(); return; }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/\/[\w\-/?=&]+/g, ""));
    u.lang = /[ऀ-ॿ]/.test(text) ? "hi-IN" : "en-IN"; // Devanagari → Hindi voice
    u.rate = 1.02;
    u.onend = () => { setSpeaking(false); onDone?.(); };
    u.onerror = () => { setSpeaking(false); onDone?.(); };
    setSpeaking(true);
    window.speechSynthesis.speak(u);
  }

  async function ask(question: string, opts: { talk?: boolean } = {}): Promise<string | null> {
    const q = question.trim();
    if (!q || busy) return null;
    const next = [...turns, { role: "user" as const, content: q }];
    setTurns(next); setInput(""); setBusy(true); setError("");
    try {
      const res = await fetch("/api/ai/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: next.slice(-20) }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setError(d.error || "The assistant could not answer."); return null; }
      setTurns((t) => [...t, { role: "assistant", content: d.reply }]);
      if (speakReplies && !opts.talk) speak(d.reply);
      return d.reply as string;
    } catch { setError("Could not reach the assistant. Check your connection."); return null; }
    finally { setBusy(false); }
  }

  // ─── Talk mode: listen → answer aloud → listen again ───
  function listenOnce() {
    const Ctor = recognitionCtor();
    if (!Ctor || !talkRef.current) return;
    const r = new Ctor();
    r.lang = lang; r.interimResults = true; r.continuous = false;
    let finalText = "";
    r.onresult = (e: any) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
        else interim += e.results[i][0].transcript;
      }
      setHeard((finalText + interim).trim());
    };
    r.onerror = (e: any) => {
      if (e?.error === "not-allowed" || e?.error === "service-not-allowed") { setError("Allow the microphone in your browser to talk to the assistant."); stopTalk(); }
    };
    r.onend = async () => {
      setListening(false);
      if (!talkRef.current) return;
      const q = finalText.trim();
      if (!q) { setTimeout(listenOnce, 250); return; } // silence: keep listening
      const reply = await ask(q, { talk: true });
      if (!talkRef.current) return;
      if (reply) speak(reply, () => { if (talkRef.current) { setHeard(""); listenOnce(); } });
      else setTimeout(listenOnce, 600);
    };
    rec.current = r; setListening(true);
    try { r.start(); } catch { setListening(false); }
  }
  function startTalk() {
    if (canSpeak) window.speechSynthesis.cancel();
    talkRef.current = true; setTalkOn(true); setError(""); setHeard("");
    listenOnce();
  }
  function stopTalk() {
    talkRef.current = false; setTalkOn(false); setListening(false);
    rec.current?.stop();
    if (canSpeak) window.speechSynthesis.cancel();
    setSpeaking(false);
  }

  function toggleMic() {
    if (listening) { rec.current?.stop(); return; }
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    if (canSpeak) window.speechSynthesis.cancel();
    const r = new Ctor();
    r.lang = lang; r.interimResults = true; r.continuous = false;
    let finalText = "";
    r.onresult = (e: any) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
        else interim += e.results[i][0].transcript;
      }
      setInput((finalText + interim).trim());
    };
    r.onerror = (e: any) => { setError(e?.error === "not-allowed" ? "Allow the microphone in your browser to talk to the assistant." : "Could not hear that. Try again."); };
    r.onend = () => { setListening(false); if (finalText.trim()) ask(finalText); };
    rec.current = r; setError(""); setListening(true);
    r.start();
  }

  function toggleSpeak() {
    const on = !speakReplies;
    setSpeakReplies(on);
    try { localStorage.setItem(SPEAK, on ? "1" : "0"); } catch {}
    if (!on && canSpeak) { window.speechSynthesis.cancel(); setSpeaking(false); }
  }

  const office = role !== "incubatee" && role !== "mentor";
  const suggestions = SUGGESTIONS[office ? "office" : role] ?? SUGGESTIONS.office;

  if (mode === "talk") {
    const lastReply = [...turns].reverse().find((t) => t.role === "assistant")?.content;
    const state = !talkOn ? "idle" : busy ? "thinking" : speaking ? "speaking" : listening ? "listening" : "idle";
    const caption = { idle: talkOn ? "One moment…" : "Tap to start talking", listening: "Listening… speak now", thinking: "Thinking…", speaking: "Speaking… (tap to stop)" }[state];
    return (
      <div className="flex-1 flex flex-col items-center px-6 py-6 overflow-y-auto bg-linear-to-b from-[#F7F8F5] to-leaf-50 text-center">
        {status && !status.available && <p role="alert" className="mb-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">{status.reason}</p>}
        {!canTalk ? (
          <p className="my-auto text-sm text-secondary">Talking needs a browser with speech recognition, such as Chrome, Edge or Safari. You can still type in Chat.</p>
        ) : (
          <>
            <span className="inline-flex rounded-lg bg-white p-0.5 shadow-card text-[11px]" role="group" aria-label="Speaking language">
              {(["en-IN", "hi-IN"] as const).map((l) => (
                <button key={l} type="button" onClick={() => setLang(l)} disabled={talkOn} aria-pressed={lang === l}
                  className={`px-3 py-1 rounded-md disabled:opacity-60 ${lang === l ? "bg-brand text-white font-semibold" : "text-muted"}`}>{l === "en-IN" ? "English" : "हिन्दी"}</button>
              ))}
            </span>
            <button type="button" onClick={talkOn ? stopTalk : startTalk} disabled={status?.available === false}
              aria-label={talkOn ? "Stop talking" : "Start talking to the assistant"} aria-pressed={talkOn}
              className={`talk-orb talk-${state} relative mt-8 w-36 h-36 rounded-full text-white flex items-center justify-center shadow-card-lg transition-transform hover:scale-105 active:scale-95 disabled:opacity-40 ${state === "listening" ? "bg-linear-to-br from-saffron-400 to-saffron-600" : "bg-linear-to-br from-brand-2 to-leaf-700"}`}>
              <span aria-hidden="true" className="talk-ring absolute inset-0 rounded-full" />
              <span aria-hidden="true" className="talk-ring talk-ring-2 absolute inset-0 rounded-full" />
              {state === "thinking"
                ? <span className="relative flex gap-1.5">{[0, 1, 2].map((i) => <span key={i} className="w-2.5 h-2.5 rounded-full bg-white ai-dot" style={{ animationDelay: `${i * 150}ms` }} />)}</span>
                : state === "speaking"
                  ? <span className="relative flex items-end gap-1 h-10">{[0, 1, 2, 3, 4].map((i) => <span key={i} className="talk-bar w-1.5 rounded-full bg-white" style={{ animationDelay: `${i * 110}ms` }} />)}</span>
                  : <Svg d={talkOn ? STOP : MIC} className="relative w-12 h-12" />}
            </button>
            <p className="mt-6 font-display font-bold text-navy" aria-live="polite">{caption}</p>
            <p className="mt-1 text-xs text-muted">{talkOn ? "Tap the circle any time to stop." : "Speak naturally. It answers out loud, then listens again."}</p>
            {(heard || lastReply) && (
              <div className="mt-6 w-full space-y-2 text-left">
                {heard && <p className="ml-auto max-w-[85%] w-fit rounded-2xl rounded-br-md bg-brand text-white px-3.5 py-2 text-sm">{heard}</p>}
                {lastReply && !heard && <p className="max-w-[90%] rounded-2xl rounded-bl-md bg-white text-navy px-3.5 py-2 text-sm shadow-card whitespace-pre-wrap"><Rich text={lastReply} /></p>}
              </div>
            )}
          </>
        )}
        {error && <p role="alert" className="mt-4 text-xs text-red-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</p>}
        <p className="mt-auto pt-6 text-[11px] text-muted">AI answers can be wrong; check before you act.</p>
      </div>
    );
  }

  return (
    <>
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2 bg-[#F7F8F5]">
        <p className="text-[11px] text-center text-muted bg-white border border-border rounded-lg px-3 py-1.5">
          AI answers can be wrong; check before you act. Contact details are never sent to the AI service.
        </p>
        {status && !status.available && <p role="alert" className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">{status.reason}</p>}
        {turns.length === 0 && (
          <div className="py-4 text-center">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-linear-to-br from-brand-2 to-leaf-700 text-white flex items-center justify-center text-2xl shadow-card ai-orb" aria-hidden="true">✦</div>
            <p className="mt-3 text-sm font-semibold text-navy">Ask me about the portal or your work</p>
            <p className="text-xs text-muted mt-1">Type, or tap the mic and speak in English or Hindi.</p>
            <div className="mt-4 flex flex-col gap-2">
              {suggestions.map((s) => (
                <button key={s} type="button" onClick={() => ask(s)} disabled={busy || status?.available === false}
                  className="text-left text-xs px-3 py-2 rounded-xl bg-white border border-border hover:border-brand hover:text-brand transition-colors disabled:opacity-50">{s}</button>
              ))}
            </div>
          </div>
        )}
        {turns.map((t, i) => (
          <div key={i} className={`flex ${t.role === "user" ? "justify-end" : "justify-start"} chat-msg`}>
            <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm shadow-card whitespace-pre-wrap wrap-break-word ${t.role === "user" ? "bg-brand text-white rounded-br-md" : "bg-white text-navy rounded-bl-md"}`}>
              {t.role === "assistant" && <p className="text-[11px] font-semibold text-brand mb-0.5">AI assistant</p>}
              {t.role === "assistant" ? <Rich text={t.content} /> : t.content}
              {t.role === "assistant" && canSpeak && (
                <button type="button" onClick={() => (speaking ? (window.speechSynthesis.cancel(), setSpeaking(false)) : speak(t.content))}
                  className="mt-1 flex items-center gap-1 text-[11px] text-muted hover:text-brand" aria-label={speaking ? "Stop reading" : "Read aloud"}>
                  <Svg d={speaking ? STOP : SPEAKER_ON} className="w-3.5 h-3.5" /> {speaking ? "Stop" : "Listen"}
                </button>
              )}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex justify-start" aria-live="polite">
            <div className="rounded-2xl rounded-bl-md bg-white shadow-card px-4 py-3 flex gap-1" aria-label="The assistant is thinking">
              {[0, 1, 2].map((i) => <span key={i} className="w-2 h-2 rounded-full bg-brand-2 ai-dot" style={{ animationDelay: `${i * 150}ms` }} />)}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>
      {error && <p role="alert" className="px-4 py-2 text-xs text-red-700 bg-red-50 border-t border-red-100">{error}</p>}
      <form onSubmit={(e) => { e.preventDefault(); ask(input); }} className="p-3 border-t border-border shrink-0">
        <div className="flex items-center gap-2 mb-2 text-[11px] text-muted">
          {canTalk && (
            <span className="inline-flex rounded-lg bg-bg p-0.5" role="group" aria-label="Speaking language">
              {(["en-IN", "hi-IN"] as const).map((l) => (
                <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l}
                  className={`px-2 py-0.5 rounded-md ${lang === l ? "bg-white text-brand font-semibold shadow-card" : ""}`}>{l === "en-IN" ? "English" : "हिन्दी"}</button>
              ))}
            </span>
          )}
          {canSpeak && (
            <button type="button" onClick={toggleSpeak} aria-pressed={speakReplies} className={`ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-lg ${speakReplies ? "bg-leaf-50 text-brand font-semibold" : "hover:bg-bg"}`}>
              <Svg d={speakReplies ? SPEAKER_ON : SPEAKER_OFF} className="w-3.5 h-3.5" /> {speakReplies ? "Reading replies aloud" : "Read replies aloud"}
            </button>
          )}
        </div>
        <div className="flex items-end gap-2">
          {canTalk && (
            <button type="button" onClick={toggleMic} disabled={busy || status?.available === false} aria-pressed={listening}
              aria-label={listening ? "Stop listening" : "Talk to the assistant"}
              className={`relative w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors disabled:opacity-40 ${listening ? "bg-saffron-500 text-white" : "bg-bg text-brand hover:bg-leaf-50"}`}>
              {listening && <span className="absolute inset-0 rounded-xl bg-saffron-500 opacity-60 hero-ping" aria-hidden="true" />}
              <Svg d={MIC} className="relative w-5 h-5" />
            </button>
          )}
          <label className="flex-1">
            <span className="sr-only">Ask the AI assistant</span>
            <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={1} maxLength={2000}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(input); } }}
              placeholder={listening ? "Listening…" : "Ask anything…"} disabled={status?.available === false}
              className="w-full resize-none max-h-28 px-3.5 py-2.5 rounded-xl bg-bg text-sm font-body text-navy placeholder:text-faint focus:outline-hidden focus:ring-2 focus:ring-brand-2 disabled:opacity-60" />
          </label>
          <button type="submit" disabled={!input.trim() || busy || status?.available === false} aria-label="Send"
            className="w-10 h-10 rounded-xl bg-brand text-white flex items-center justify-center hover:opacity-90 disabled:opacity-40 transition-opacity shrink-0"><Svg d={SEND} /></button>
        </div>
        {turns.length > 0 && <button type="button" onClick={() => { setTurns([]); setError(""); }} className="mt-2 text-[11px] text-muted hover:text-brand">Start a new conversation</button>}
      </form>
    </>
  );
}
