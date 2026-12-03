"use client";
// Dashboard motion layer: the pointer spotlight on `.spot` cards, scroll-in reveals for `.reveal`
// sections, and a soft background glow. Styles in globals.css; nothing moves under reduced motion.
import { useEffect, useRef } from "react";

export default function DashboardFx({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    // Spotlight follows the pointer inside whichever card it is over
    const onMove = (e: PointerEvent) => {
      const card = (e.target as HTMLElement | null)?.closest<HTMLElement>(".spot");
      if (!card || !el.contains(card)) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    el.addEventListener("pointermove", onMove);

    // Reveal sections once a fifth of them is on screen
    const sections = Array.from(el.querySelectorAll<HTMLElement>(".reveal"));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      sections.forEach((s) => s.classList.add("is-in"));
      return () => el.removeEventListener("pointermove", onMove);
    }
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add("is-in"); io.unobserve(entry.target); }
    }, { threshold: 0.2 });
    sections.forEach((s) => io.observe(s));
    return () => { el.removeEventListener("pointermove", onMove); io.disconnect(); };
  }, []);

  return (
    <div ref={root} className={className}>
      <span aria-hidden="true" className="dash-glow w-[520px] h-[520px] -top-40 right-[-140px] bg-leaf-300" />
      <span aria-hidden="true" className="dash-glow w-[420px] h-[420px] top-[55%] -left-40 bg-saffron-100" style={{ animationDelay: "-8s" }} />
      {children}
    </div>
  );
}
