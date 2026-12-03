"use client";
// Playful bento pieces for the dashboard: tiles that pop in with a spring and tilt in 3D under the
// pointer (with a moving glare), bold colour stat blocks, and a once-a-day confetti burst.
// Everything holds still for people who ask for reduced motion.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import CountUp from "@/components/CountUp";

const POP = { type: "spring", stiffness: 210, damping: 17, mass: 0.9 } as const;

/** A bento tile: springs in when it scrolls into view and tilts toward the pointer. */
export function BentoTile({ children, className = "", delay = 0, tilt = true, href, label }: {
  children: React.ReactNode; className?: string; delay?: number; tilt?: boolean; href?: string; label?: string;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const px = useMotionValue(0.5), py = useMotionValue(0.5);
  const rx = useSpring(useTransform(py, [0, 1], [7, -7]), { stiffness: 180, damping: 14 });
  const ry = useSpring(useTransform(px, [0, 1], [-8, 8]), { stiffness: 180, damping: 14 });
  const glare = useTransform([px, py] as const, ([x, y]: number[]) => `radial-gradient(360px circle at ${x * 100}% ${y * 100}%, rgba(255,255,255,0.35), transparent 55%)`);
  const [hover, setHover] = useState(false);
  const canTilt = tilt && !reduce;

  const move = (e: React.PointerEvent) => {
    if (!canTilt || e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
  };
  const leave = () => { px.set(0.5); py.set(0.5); setHover(false); };

  const inner = (
    <>
      {children}
      {canTilt && (
        <motion.span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit] z-10 transition-opacity duration-300"
          style={{ background: glare, opacity: hover ? 1 : 0 }} />
      )}
    </>
  );

  return (
    <motion.div
      ref={ref}
      initial={reduce ? false : { opacity: 0, y: 34, scale: 0.9 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ ...POP, delay: delay / 1000 }}
      whileHover={canTilt ? { scale: 1.015, transition: { type: "spring", stiffness: 300, damping: 18 } } : undefined}
      whileTap={canTilt ? { scale: 0.985 } : undefined}
      onPointerMove={move}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={leave}
      style={canTilt ? { rotateX: rx, rotateY: ry, transformPerspective: 1000 } : undefined}
      className={`relative min-w-0 overflow-hidden ${className}`}
    >
      {href ? <Link href={href} aria-label={label} className="absolute inset-0 z-20 rounded-[inherit] outline-none focus-visible:ring-4 focus-visible:ring-brand-2" /> : null}
      {inner}
    </motion.div>
  );
}

/** Small icon that floats up and down. */
export function Bob({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return <span className={`bento-bob inline-flex ${className}`} style={{ animationDelay: `${delay}ms` }}>{children}</span>;
}

const ICONS: Record<string, string> = {
  rocket: "M5 19c1-3 2-4 4-5m-4 5 5-1M14 4c3 0 6 3 6 6l-6 6-6-6zm1 4h.01M9 14l-3 1 1-3",
  mentors: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21c0-4 3-6 7-6s7 2 7 6m1-10a3 3 0 1 0 0-6m2 16c0-3-1-5-3-5.5",
  briefcase: "M4 8h16v11H4zM9 8V5h6v3M4 13h16",
  ripple: "M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm-4.2 3.2a6 6 0 0 1 0-8.4m8.4 0a6 6 0 0 1 0 8.4M5 19a10 10 0 0 1 0-14m14 0a10 10 0 0 1 0 14",
};

/** A bold colour block with a big count-up figure. */
export function ColorStat({ value, label, caption, icon, href, className, delay = 0, dark = false }: {
  value: string | number; label: string; caption?: string; icon: keyof typeof ICONS; href?: string; className: string; delay?: number; dark?: boolean;
}) {
  return (
    <BentoTile href={href} label={`${label}: ${value}`} delay={delay} className={`rounded-3xl p-4 sm:p-5 flex flex-col ${className}`}>
      <span aria-hidden="true" className="absolute -right-6 -bottom-8 w-32 h-32 rounded-full bg-white/15" />
      <span aria-hidden="true" className="absolute right-10 -top-6 w-14 h-14 rounded-full bg-white/10" />
      <div className="relative flex items-start justify-between">
        <Bob delay={delay}>
          <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${dark ? "bg-navy/10" : "bg-white/20"}`}>
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[icon]} /></svg>
          </span>
        </Bob>
        <span aria-hidden="true" className={`text-lg ${dark ? "text-navy/50" : "text-white/70"}`}>↗</span>
      </div>
      <p className="relative mt-auto pt-2 font-display text-3xl sm:text-[38px] font-extrabold leading-none tabular-nums tracking-tight"><CountUp value={value} ms={1400} /></p>
      <p className={`relative mt-1 text-sm font-semibold ${dark ? "text-navy" : "text-white"}`}>{label}</p>
      {caption && <p className={`relative text-xs ${dark ? "text-navy/70" : "text-white/75"}`}>{caption}</p>}
    </BentoTile>
  );
}

/** A short confetti burst, at most once a day per browser. */
export function Confetti({ storageKey = "cimp.confetti" }: { storageKey?: string }) {
  const [pieces, setPieces] = useState<{ left: number; delay: number; dur: number; rot: number; color: string; w: number; h: number; drift: number }[]>([]);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const today = new Date().toISOString().slice(0, 10);
    try { if (localStorage.getItem(storageKey) === today) return; localStorage.setItem(storageKey, today); } catch { return; }
    const colors = ["#8CC63F", "#E8731A", "#F2C14E", "#ffffff", "#A6D45A", "#F08A3C"];
    setPieces(Array.from({ length: 46 }, (_, i) => ({
      left: Math.random() * 100, delay: Math.random() * 500, dur: 1600 + Math.random() * 1200, rot: Math.random() * 720 - 360,
      color: colors[i % colors.length], w: 6 + Math.random() * 6, h: 8 + Math.random() * 8, drift: Math.random() * 80 - 40,
    })));
    const t = setTimeout(() => setPieces([]), 3600);
    return () => clearTimeout(t);
  }, [storageKey]);
  if (!pieces.length) return null;
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      {pieces.map((p, i) => (
        <span key={i} className="bento-confetti absolute -top-4 rounded-[2px]"
          style={{ left: `${p.left}%`, width: p.w, height: p.h, background: p.color, animationDelay: `${p.delay}ms`, animationDuration: `${p.dur}ms`,
            ["--rot" as string]: `${p.rot}deg`, ["--drift" as string]: `${p.drift}px` } as React.CSSProperties} />
      ))}
    </span>
  );
}
