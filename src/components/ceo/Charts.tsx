"use client";
// Small SVG charts for the CEO dashboard: line, donut, bars, ring and a card carousel.
// Each animates in once (lines draw, slices sweep, bars rise) and shows a dark tooltip on hover
// or keyboard focus; motion is skipped for people who ask for reduced motion.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";

const fmt = (n: number) => n.toLocaleString("en-IN");

/** Axis top and ticks in four equal, round steps (0, 25, 50, 75, 100 …). */
function niceTicks(max: number) {
  const raw = Math.max(1, max) / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((x) => x >= raw && Number.isInteger(x)) ?? Math.ceil(raw);
  return { top: step * 4, ticks: [0, 1, 2, 3, 4].map((i) => i * step) };
}

/** True once the element has scrolled into view (immediately when motion is reduced). */
function useShown<T extends Element>() {
  const ref = useRef<T>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect(); } }, { threshold: 0.25 });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return [ref, shown] as const;
}

function Tip({ x, y, children }: { x: string; y: string; children: React.ReactNode }) {
  return (
    <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full px-3 py-2 rounded-lg bg-navy text-white text-center shadow-card-lg animate-fade-in"
      style={{ left: x, top: y, marginTop: -10 }}>
      {children}
      <span className="absolute left-1/2 -bottom-1.5 -translate-x-1/2 w-3 h-3 bg-navy rotate-45" aria-hidden="true" />
    </div>
  );
}

// ─── Line chart ────────────────────────────────────────────────────────────────
export type Series = { name: string; color: string; dashed?: boolean; values: number[] };

export function LineChart({ labels, series, height = 260 }: { labels: string[]; series: Series[]; height?: number }) {
  const [ref, shown] = useShown<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  // Draw at the container's real width so text stays at its true size
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el); return () => ro.disconnect();
  }, [ref]);
  const H = height, L = 36, R = 22, T = 16, B = 34;
  // On narrow screens label every other point (about 44px per label)
  const labelEvery = Math.max(1, Math.ceil((labels.length * 44) / Math.max(1, W - L - R)));
  const { top, ticks } = niceTicks(Math.max(...series.flatMap((s) => s.values)));
  const x = (i: number) => L + (labels.length < 2 ? 0 : (i * (W - L - R)) / (labels.length - 1));
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  const path = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");

  return (
    <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full" role="img"
        aria-label={series.map((s) => `${s.name}: ${labels.map((l, i) => `${l} ${s.values[i]}`).join(", ")}`).join(". ")}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#E3EBD9" strokeWidth={1} />
            <text x={L - 8} y={y(t) + 4} textAnchor="end" className="fill-muted" fontSize={11}>{t}</text>
          </g>
        ))}
        {labels.map((l, i) => (
          <g key={l}>
            <line x1={x(i)} x2={x(i)} y1={T} y2={H - B} stroke={hover === i ? "#C8E2A6" : "#EEF3E7"} strokeWidth={1} />
            {(i % labelEvery === 0 || hover === i) && <text x={x(i)} y={H - 10} textAnchor="middle" fontSize={12} className={hover === i ? "fill-navy font-semibold" : "fill-muted"}>{l}</text>}
          </g>
        ))}
        {series.map((s, si) => (
          <g key={s.name}>
            <path d={path(s.values)} fill="none" stroke={s.color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round"
              strokeDasharray={s.dashed ? "6 5" : undefined} pathLength={s.dashed ? undefined : 1}
              className={s.dashed ? `transition-opacity duration-700 ${shown ? "opacity-100" : "opacity-0"}` : undefined}
              style={s.dashed ? { transitionDelay: "500ms" } : { strokeDasharray: 1, strokeDashoffset: shown ? 0 : 1, transition: "stroke-dashoffset 1.4s cubic-bezier(.22,1,.36,1)" }} />
            {s.values.map((v, i) => (
              <circle key={i} cx={x(i)} cy={y(v)} r={hover === i ? 6 : 4.5} fill="#fff" stroke={s.color} strokeWidth={2.5}
                style={{ opacity: shown ? 1 : 0, transition: `opacity .3s ${700 + i * 60 + si * 120}ms, r .15s` }} />
            ))}
          </g>
        ))}
        {/* Hover/focus targets, one column per label */}
        {labels.map((l, i) => (
          <rect key={l} x={x(i) - (W - L - R) / Math.max(1, labels.length - 1) / 2} y={T} width={(W - L - R) / Math.max(1, labels.length - 1)} height={H - T - B}
            fill="transparent" tabIndex={0} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
            aria-label={`${l}: ${series.map((s) => `${s.name} ${s.values[i]}`).join(", ")}`} className="outline-none" />
        ))}
      </svg>
      {hover !== null && (
        <Tip x={`${(x(hover) / W) * 100}%`} y={`${(y(Math.max(...series.map((s) => s.values[hover]))) / H) * 100}%`}>
          <p className="text-[11px] text-white/70">{labels[hover]}</p>
          {series.map((s) => <p key={s.name} className="text-sm font-bold whitespace-nowrap">{fmt(s.values[hover])} <span className="font-normal text-white/80 text-xs">{s.name}</span></p>)}
        </Tip>
      )}
    </div>
  );
}

// ─── Donut ─────────────────────────────────────────────────────────────────────
export type Slice = { label: string; value: number; color: string; href?: string };

export function Donut({ slices, center }: { slices: Slice[]; center: { value: string; label: string } }) {
  const [ref, shown] = useShown<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const total = slices.reduce((n, s) => n + s.value, 0) || 1;
  const r = 70, C = 2 * Math.PI * r, gap = 3;
  let acc = 0;
  const arcs = slices.map((s) => { const a = { ...s, start: acc / total, frac: s.value / total }; acc += s.value; return a; });
  const biggest = arcs.reduce((b, a, i) => (a.frac > arcs[b].frac ? i : b), 0);
  const active = hover ?? biggest;

  return (
    <div ref={ref}>
      <div className="relative mx-auto w-52 h-52">
        <svg viewBox="0 0 200 200" className="w-full h-full -rotate-90" role="img"
          aria-label={slices.map((s) => `${s.label} ${s.value} (${Math.round((s.value * 100) / total)}%)`).join(", ")}>
          {arcs.map((a, i) => {
            const len = Math.max(0, a.frac * C - gap);
            const pop = i === active;
            return (
              <circle key={a.label} cx={100} cy={100} r={r} fill="none" stroke={a.color} strokeWidth={pop ? 34 : 26}
                strokeDasharray={`${shown ? len : 0} ${C}`} strokeDashoffset={-a.start * C}
                style={{ transition: `stroke-dasharray 1s cubic-bezier(.22,1,.36,1) ${i * 150}ms, stroke-width .2s` }}
                onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="font-display text-3xl font-bold text-navy leading-none">{hover === null ? center.value : `${Math.round(arcs[active].frac * 100)}%`}</span>
          <span className="text-xs text-muted mt-1 max-w-[7rem]">{hover === null ? center.label : arcs[active].label}</span>
        </div>
      </div>
      <p className="mt-5 text-xs text-muted font-body">Legend</p>
      <ul className="mt-2 space-y-1">
        {arcs.map((a, i) => {
          const row = (
            <>
              <span className="w-3.5 h-3.5 rounded-sm flex-shrink-0" style={{ background: a.color }} aria-hidden="true" />
              <span className="flex-1 text-sm text-navy">{a.label} <span className="text-muted">({Math.round(a.frac * 100)}%)</span></span>
              <span className="font-bold text-navy tabular-nums">{fmt(a.value)}</span>
            </>
          );
          const cls = `flex items-center gap-3 -mx-2 px-2 py-1.5 rounded-lg ${hover === i ? "bg-leaf-50" : ""}`;
          return (
            <li key={a.label} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              {a.href ? <Link href={a.href} className={`${cls} hover:bg-leaf-50`}>{row}</Link> : <div className={cls}>{row}</div>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ─── Vertical bars ─────────────────────────────────────────────────────────────
export type Bar = { label: string; short: string; value: number; href?: string };

export function Bars({ bars, color = "#3F7A16", height = 230 }: { bars: Bar[]; color?: string; height?: number }) {
  const [ref, shown] = useShown<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const { top, ticks } = niceTicks(Math.max(...bars.map((b) => b.value)));

  return (
    <div ref={ref} className="relative pl-8 mt-4" style={{ height }}>
      {ticks.map((t) => (
        <div key={t} className="absolute left-0 right-0 flex items-center gap-2" style={{ bottom: `calc(${(t / top) * 100}% * (1 - 28 / ${height}) + 28px)` }}>
          <span className="w-6 text-right text-[11px] text-muted -translate-y-px">{t}</span>
          <span className="flex-1 border-t border-[#E3EBD9]" />
        </div>
      ))}
      <ul className="absolute left-8 right-0 top-0 bottom-0 flex items-end justify-around gap-1">
        {bars.map((b, i) => {
          const h = `calc(${(b.value / top) * 100}% * (1 - 28 / ${height}))`;
          const inner = (
            <>
              <span className="relative flex-1 w-full flex items-end justify-center">
                {hover === i && (
                  <span className="absolute z-10 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-lg bg-navy text-white text-center shadow-card-lg whitespace-nowrap animate-fade-in" style={{ bottom: `calc(${h} + 10px)` }}>
                    <span className="block text-[11px] text-white/70">{b.label}</span>
                    <span className="block text-sm font-bold">{fmt(b.value)}</span>
                  </span>
                )}
                <span className="w-3.5 sm:w-4 rounded-t-md transition-[height,filter] duration-1000 ease-out"
                  style={{ height: shown ? h : "0%", background: color, filter: hover === i ? "brightness(1.2)" : undefined, transitionDelay: `${i * 70}ms` }} />
              </span>
              <span className={`h-7 flex items-center text-[10px] sm:text-[11px] truncate max-w-full ${hover === i ? "text-navy font-semibold" : "text-muted"}`}>{b.short}</span>
            </>
          );
          const cls = "flex-1 h-full flex flex-col items-center outline-none";
          return (
            <li key={b.label} className="h-full flex-1 min-w-0" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              {b.href
                ? <Link href={b.href} aria-label={`${b.label}: ${fmt(b.value)}`} onFocus={() => setHover(i)} onBlur={() => setHover(null)} className={cls}>{inner}</Link>
                : <div className={cls} aria-label={`${b.label}: ${fmt(b.value)}`}>{inner}</div>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ─── Ring progress ─────────────────────────────────────────────────────────────
export function Ring({ value, total, color = "#E8731A" }: { value: number; total: number; color?: string }) {
  const [ref, shown] = useShown<HTMLDivElement>();
  const frac = total ? Math.min(1, value / total) : 0;
  const r = 52, C = 2 * Math.PI * r;
  return (
    <div ref={ref} className="relative w-32 h-32 flex-shrink-0">
      <svg viewBox="0 0 128 128" className="w-full h-full -rotate-90" role="img" aria-label={`${value} of ${total} (${Math.round(frac * 100)}%)`}>
        <circle cx={64} cy={64} r={r} fill="none" stroke="#FDE3CC" strokeWidth={12} />
        <circle cx={64} cy={64} r={r} fill="none" stroke={color} strokeWidth={12} strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={shown ? C * (1 - frac) : C} style={{ transition: "stroke-dashoffset 1.3s cubic-bezier(.22,1,.36,1)" }} />
      </svg>
      <div className="absolute inset-4 rounded-full bg-saffron-50 flex flex-col items-center justify-center">
        <span className="font-display text-2xl font-bold text-navy">{Math.round(frac * 100)}%</span>
        <span className="text-[10px] text-muted">{value} of {total}</span>
      </div>
    </div>
  );
}

// ─── Carousel with arrow buttons ───────────────────────────────────────────────
export function Carousel({ children, label }: { children: React.ReactNode; label: string }) {
  const track = useRef<HTMLUListElement>(null);
  const move = (dir: number) => track.current?.scrollBy({ left: dir * (track.current.clientWidth * 0.8), behavior: "smooth" });
  return (
    <div className="flex gap-4 items-center">
      <ul ref={track} aria-label={label} className="flex-1 min-w-0 flex gap-5 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {children}
      </ul>
      <div className="hidden sm:flex flex-col gap-3">
        <button type="button" onClick={() => move(-1)} aria-label="Previous" className="w-11 h-11 rounded-xl bg-white shadow-card flex items-center justify-center text-navy hover:bg-brand hover:text-white transition-colors">←</button>
        <button type="button" onClick={() => move(1)} aria-label="Next" className="w-11 h-11 rounded-xl bg-white shadow-card flex items-center justify-center text-navy hover:bg-brand hover:text-white transition-colors">→</button>
      </div>
    </div>
  );
}
