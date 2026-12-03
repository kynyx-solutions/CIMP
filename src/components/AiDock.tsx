"use client";
// The AI assistant's panel, separate from the people chat. It has no launcher of its own: the
// Ask AI box, the dashboard banner and the chat dock open it. The panel has two
// modes over one conversation: Chat (type or tap the mic) and Talk (hands-free voice).
// Other parts of the page can open it with: window.dispatchEvent(new CustomEvent("cimp:ai-open", { detail: "talk" }))
// Only one of the AI panel and the chat dock is open at a time.
import { useEffect, useState } from "react";
import AiChat from "@/components/AiChat";

type Mode = "chat" | "talk";

const Svg = ({ d, className = "w-5 h-5" }: { d: string; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const CLOSE = "M6 6l12 12M18 6 6 18";
const CHAT = "M4 5h16v11H8l-4 4z";
const MIC = "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Zm-7 9a7 7 0 0 0 14 0M12 19v3";

export default function AiDock({ role }: { role: string }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("chat");

  useEffect(() => {
    const onOpen = (e: Event) => {
      const m = (e as CustomEvent).detail;
      if (m === "chat" || m === "talk") setMode(m);
      setOpen(true);
    };
    const onChat = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("cimp:ai-open", onOpen);
    window.addEventListener("cimp:chat-opened", onChat);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("cimp:ai-open", onOpen);
      window.removeEventListener("cimp:chat-opened", onChat);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  useEffect(() => { if (open) window.dispatchEvent(new Event("cimp:ai-opened")); }, [open]);

  return (
    <>
      {open && (
        <section id="ai-dock" role="dialog" aria-label="AI assistant"
          className="chat-in fixed z-56 bottom-5 right-24 max-sm:inset-0 max-sm:right-0 max-sm:bottom-0 w-[390px] max-sm:w-full h-[600px] max-h-[calc(100vh-2.5rem)] max-sm:max-h-none max-sm:h-full bg-white sm:rounded-2xl shadow-card-lg border border-border flex flex-col overflow-hidden">
          <header className="shrink-0 bg-linear-to-r from-leaf-600 via-leaf-700 to-navy text-white px-4 pt-3 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="ai-orb w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center text-lg" aria-hidden="true">✦</span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-bold">AI assistant</span>
                <span className="block text-[11px] text-white/75 truncate">Chat or talk · English or हिन्दी</span>
              </span>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close the AI assistant" className="p-1.5 -mr-1.5 rounded-lg hover:bg-white/15"><Svg d={CLOSE} /></button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/10" role="tablist" aria-label="Mode">
              {([["chat", "Chat", CHAT], ["talk", "Talk", MIC]] as const).map(([m, label, icon]) => (
                <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
                  className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-sm font-semibold transition-colors ${mode === m ? "bg-white text-navy shadow-card" : "text-white/85 hover:bg-white/10"}`}>
                  <Svg d={icon} className="w-4 h-4" /> {label}
                </button>
              ))}
            </div>
          </header>
          <AiChat role={role} mode={mode} />
        </section>
      )}
    </>
  );
}

/** A button anywhere on a page that opens the AI panel in the given mode. */
export function OpenAiButton({ mode = "chat", className = "", children }: { mode?: Mode; className?: string; children: React.ReactNode }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new CustomEvent("cimp:ai-open", { detail: mode }))}>
      {children}
    </button>
  );
}
