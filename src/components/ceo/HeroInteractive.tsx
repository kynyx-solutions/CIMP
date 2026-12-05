"use client";
// The CEO dashboard greeting banner, made to respond: a live clock (IST), an insight strip that
// rotates on its own (pauses on hover, dots to jump), colour shapes and the tree that drift with
// the pointer, a leaf burst when the tree is tapped, and chips that lift on hover.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Confetti } from "@/components/bento/Bento";

export type Insight = { icon: string; text: string; href: string };
export type Chip = { label: string; value: number; href: string; urgent?: boolean };

const IST = "Asia/Kolkata";
function greetingAt(d: Date) {
  const h = Number(d.toLocaleString("en-IN", { timeZone: IST, hour: "numeric", hour12: false }));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function HeroInteractive({ first, greeting, dateLabel, insights, chips, tree, actions }: {
  first: string; greeting: string; dateLabel: string; insights: Insight[]; chips: Chip[]; tree: React.ReactNode; actions: React.ReactNode;
}) {
  const [now, setNow] = useState<Date | null>(null);
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [leaves, setLeaves] = useState<{ id: number; dx: number; dy: number; r: number; e: string; d: number }[]>([]);
  const [bounce, setBounce] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const leafId = useRef(0);

  // Live clock
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Rotating insights
  useEffect(() => {
    if (paused || insights.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setIdx((i) => (i + 1) % insights.length), 4500);
    return () => clearInterval(t);
  }, [paused, insights.length]);

  // Pointer parallax: shapes and tree drift toward the pointer
  function onMove(e: React.PointerEvent) {
    if (e.pointerType !== "mouse" || !root.current) return;
    const r = root.current.getBoundingClientRect();
    root.current.style.setProperty("--mx", (((e.clientX - r.left) / r.width) - 0.5).toFixed(3));
    root.current.style.setProperty("--my", (((e.clientY - r.top) / r.height) - 0.5).toFixed(3));
  }
  function onLeave() { root.current?.style.setProperty("--mx", "0"); root.current?.style.setProperty("--my", "0"); }

  function burst() {
    setBounce((b) => b + 1);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const emo = ["🍃", "🌿", "🍀", "✨", "🌱"];
    const batch = Array.from({ length: 14 }, (_, k) => {
      const a = (Math.PI * 2 * k) / 14 + Math.random() * 0.4;
      const dist = 60 + Math.random() * 70;
      return { id: ++leafId.current, dx: Math.cos(a) * dist, dy: Math.sin(a) * dist - 30, r: Math.random() * 360 - 180, e: emo[k % emo.length], d: Math.random() * 120 };
    });
    setLeaves((l) => [...l, ...batch]);
    setTimeout(() => setLeaves((l) => l.filter((x) => !batch.includes(x))), 1300);
  }

  const time = now?.toLocaleTimeString("en-IN", { timeZone: IST, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true });
  const hello = now ? greetingAt(now) : greeting;
  const cur = insights[idx];

  return (
    <div ref={root} onPointerMove={onMove} onPointerLeave={onLeave} className="hero-px relative h-full p-6 flex">
      <span aria-hidden="true" className="hero-blob hero-px-far w-72 h-72 -top-24 -right-10 bg-brand-2" />
      <span aria-hidden="true" className="hero-blob hero-px-near w-60 h-60 -bottom-24 left-1/4 bg-saffron-400" style={{ animationDelay: "-6s", opacity: 0.35 }} />
      <span aria-hidden="true" className="hero-dots absolute inset-0" />
      <Confetti />

      <div className="relative z-20 grid sm:grid-cols-[minmax(0,1fr)_150px] gap-4 w-full">
        <div className="flex flex-col min-w-0">
          <p className="flex flex-wrap items-center gap-x-2 text-xs font-mono uppercase tracking-[0.2em] text-white/70">
            {dateLabel}
            {time && <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/10 text-white/90 tracking-normal normal-case tabular-nums">
              <span className="w-1.5 h-1.5 rounded-full bg-leaf-300 hero-live" aria-hidden="true" />{time} IST
            </span>}
          </p>
          <h1 className="mt-1.5 font-display text-xl sm:text-[26px] xl:text-[clamp(22px,1.85vw,28px)] font-extrabold leading-tight whitespace-nowrap overflow-hidden text-ellipsis">
            {hello}, {first} <span className="hero-wave hero-wave-hover inline-block cursor-default" aria-hidden="true">👋</span>
          </h1>

          {/* Insight strip */}
          {cur && (
            <div className="mt-3 flex items-center gap-3" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
              onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
              <Link key={idx} href={cur.href} aria-live="polite"
                className="hero-insight group flex-1 min-w-0 flex items-center gap-2.5 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md px-3 py-2 hover:bg-white/20 transition-colors">
                <span className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center text-base shrink-0" aria-hidden="true">{cur.icon}</span>
                <span className="text-sm text-white/95 leading-snug line-clamp-2">{cur.text}</span>
                <span className="ml-auto text-white/60 group-hover:translate-x-0.5 transition-transform" aria-hidden="true">→</span>
              </Link>
            </div>
          )}
          {insights.length > 1 && (
            <div className="mt-2 flex items-center gap-1.5" role="group" aria-label="Insights">
              {insights.map((_, i) => (
                <button key={i} type="button" onClick={() => { setIdx(i); setPaused(true); }} aria-label={`Insight ${i + 1}`} aria-pressed={i === idx}
                  className={`h-1.5 rounded-full transition-all duration-300 ${i === idx ? "w-6 bg-white" : "w-1.5 bg-white/35 hover:bg-white/60"}`}>
                  {i === idx && !paused && <span key={idx} className="hero-progress block h-full rounded-full bg-saffron-300" />}
                </button>
              ))}
              {paused && <span className="ml-1 text-[10px] text-white/60">paused</span>}
            </div>
          )}

          <ul className="mt-3 flex flex-wrap gap-2">
            {chips.map((c) => (
              <li key={c.label}>
                <Link href={c.href} className={`inline-flex items-baseline gap-2 rounded-full px-3.5 py-1 backdrop-blur-md border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-lg hover:bg-white/20 ${c.urgent ? "bg-saffron-500/30 border-saffron-300/50" : "bg-white/10 border-white/20"}`}>
                  <span className="font-display text-lg font-bold tabular-nums">{c.value}</span>
                  <span className="text-xs text-white/85">{c.label}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-auto pt-4 flex flex-wrap gap-2">{actions}</div>
        </div>

        <div className="hidden sm:flex items-center justify-center relative">
          <button type="button" onClick={burst} aria-label="Tap the tree" title="Tap me 🌱"
            className="hero-px-tree relative w-full rounded-full outline-hidden focus-visible:ring-4 focus-visible:ring-white/40 cursor-pointer">
            <span key={bounce} className={`block ${bounce ? "hero-tree-pop" : ""}`}>{tree}</span>
          </button>
          {leaves.map((l) => (
            <span key={l.id} aria-hidden="true" className="hero-leaf pointer-events-none absolute left-1/2 top-1/2 text-lg"
              style={{ ["--dx" as string]: `${l.dx}px`, ["--dy" as string]: `${l.dy}px`, ["--r" as string]: `${l.r}deg`, animationDelay: `${l.d}ms` } as React.CSSProperties}>{l.e}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
