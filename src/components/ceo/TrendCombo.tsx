"use client";
// Incubation trend as a combo chart: bars for startups incubated each year and a smooth curve
// (with a soft area) for how many of them are now at MVP or Scale. Toggles switch between the
// full history and the last five years, and between yearly figures and a running total.
// Hovering or focusing a year shows both figures and the matured share.
import { useEffect, useMemo, useRef, useState } from "react";
import CountUp from "@/components/CountUp";

const fmt = (n: number) => n.toLocaleString("en-IN");

function niceTop(max: number) {
  const raw = Math.max(1, max) / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((x) => x >= raw && Number.isInteger(x)) ?? Math.ceil(raw);
  return { top: step * 4, ticks: [0, 1, 2, 3, 4].map((i) => i * step) };
}

/** Smooth path through points (Catmull-Rom turned into cubic Béziers), never dipping below the base. */
function smooth(pts: [number, number][], base: number) {
  if (pts.length < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : "";
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, Math.min(base, p1[1] + (p2[1] - p0[1]) / 6)];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, Math.min(base, p2[1] - (p3[1] - p1[1]) / 6)];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

function Toggle<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <span className="inline-flex rounded-xl bg-bg p-0.5 text-xs" role="group" aria-label={label}>
      {options.map(([v, l]) => (
        <button key={v} type="button" onClick={() => onChange(v)} aria-pressed={value === v}
          className={`px-2.5 py-1 rounded-lg font-semibold transition-all ${value === v ? "bg-white text-brand shadow-card" : "text-muted hover:text-navy"}`}>{l}</button>
      ))}
    </span>
  );
}

export default function TrendCombo({ years, all, mature, height = 200 }: { years: number[]; all: number[]; mature: number[]; height?: number }) {
  const [range, setRange] = useState<"all" | "5">("all");
  const [view, setView] = useState<"year" | "total">("year");
  const [hover, setHover] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const [W, setW] = useState(640);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setShown(true);
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect(); } }, { threshold: 0.3 });
    io.observe(el);
    return () => { ro.disconnect(); io.disconnect(); };
  }, []);
  // Replay the rise when the data view changes
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setShown(false);
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
    return () => cancelAnimationFrame(id);
  }, [range, view]);

  const data = useMemo(() => {
    const from = range === "5" ? Math.max(0, years.length - 5) : 0;
    // Running totals count everything before the window too
    let ca = all.slice(0, from).reduce((a, b) => a + b, 0), cm = mature.slice(0, from).reduce((a, b) => a + b, 0);
    return years.slice(from).map((y, k) => {
      const i = from + k;
      ca += all[i]; cm += mature[i];
      return { year: y, a: view === "total" ? ca : all[i], m: view === "total" ? cm : mature[i], ya: all[i], ym: mature[i] };
    });
  }, [years, all, mature, range, view]);

  const sumA = data.reduce((n, d) => n + d.ya, 0), sumM = data.reduce((n, d) => n + d.ym, 0);
  const pct = sumA ? Math.round((sumM * 100) / sumA) : 0;
  const best = data.reduce((b, d, i) => (d.ya > data[b].ya ? i : b), 0);

  const H = height, L = 30, R = 8, T = 22, B = 26;
  const { top, ticks } = niceTop(Math.max(1, ...data.map((d) => d.a)));
  const slot = (W - L - R) / Math.max(1, data.length);
  const cx = (i: number) => L + slot * (i + 0.5);
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  const barW = Math.min(34, slot * 0.56);
  const base = H - B;
  const pts = data.map((d, i) => [cx(i), y(d.m)] as [number, number]);
  const line = smooth(pts, base);
  const area = pts.length ? `${line} L${pts[pts.length - 1][0].toFixed(1)},${base} L${pts[0][0].toFixed(1)},${base} Z` : "";
  const labelEvery = Math.max(1, Math.ceil(40 / slot));

  return (
    <div>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-2 mb-2">
        <div>
          <p className="flex items-center gap-1.5 text-xs text-muted"><span className="w-3 h-3 rounded-[4px] bg-linear-to-t from-leaf-600 to-brand-2" aria-hidden="true" /> Incubated</p>
          <p className="font-display text-xl font-extrabold text-navy leading-tight"><CountUp key={`a${range}`} value={sumA} /></p>
        </div>
        <div>
          <p className="flex items-center gap-1.5 text-xs text-muted"><span className="w-3.5 h-[3px] rounded-full bg-saffron-500" aria-hidden="true" /> Now at MVP or Scale</p>
          <p className="font-display text-xl font-extrabold text-navy leading-tight"><CountUp key={`m${range}`} value={sumM} /></p>
        </div>
        <div className="flex items-center gap-2">
          <span className="relative w-10 h-10" aria-hidden="true">
            <svg viewBox="0 0 36 36" className="w-10 h-10 -rotate-90">
              <circle cx="18" cy="18" r="15" fill="none" stroke="#F3F6EE" strokeWidth="4" />
              <circle cx="18" cy="18" r="15" fill="none" stroke="#E8731A" strokeWidth="4" strokeLinecap="round" pathLength={100}
                strokeDasharray={`${shown ? pct : 0} 100`} style={{ transition: "stroke-dasharray 1.2s cubic-bezier(.22,1,.36,1)" }} />
            </svg>
          </span>
          <span><span className="block font-display text-lg font-extrabold text-saffron-600 leading-none">{pct}%</span><span className="text-[11px] text-muted">matured</span></span>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <Toggle label="Years shown" value={range} onChange={setRange} options={[["all", "All years"], ["5", "Last 5"]]} />
          <Toggle label="Figures" value={view} onChange={setView} options={[["year", "Per year"], ["total", "Running total"]]} />
        </div>
      </div>

      {data.length === 0 ? <p className="text-sm text-muted py-10 text-center">Import the incubation records to see the trend.</p> : (
        <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full" role="img"
            aria-label={data.map((d) => `${d.year}: ${d.a} incubated, ${d.m} at MVP or Scale`).join("; ")}>
            <defs>
              <linearGradient id="tc-bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8CC63F" /><stop offset="1" stopColor="#3F7A16" /></linearGradient>
              <linearGradient id="tc-bar-hi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#A6D45A" /><stop offset="1" stopColor="#2F5E10" /></linearGradient>
              <linearGradient id="tc-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#E8731A" stopOpacity=".28" /><stop offset="1" stopColor="#E8731A" stopOpacity="0" /></linearGradient>
            </defs>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#EEF3E7" strokeDasharray={t ? "3 4" : undefined} />
                <text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize={10.5} className="fill-muted">{t}</text>
              </g>
            ))}
            {/* Bars */}
            {data.map((d, i) => {
              const h = base - y(d.a);
              return (
                <g key={d.year}>
                  {hover === i && <rect x={cx(i) - slot / 2 + 2} y={T - 8} width={slot - 4} height={base - T + 8} rx={10} fill="#F3F8EC" />}
                  <rect x={cx(i) - barW / 2} y={base - (shown ? h : 0)} width={barW} height={shown ? h : 0} rx={Math.min(8, barW / 2)}
                    fill={hover === i ? "url(#tc-bar-hi)" : "url(#tc-bar)"} opacity={hover === null || hover === i ? 1 : 0.55}
                    style={{ transition: `y .8s cubic-bezier(.34,1.56,.64,1) ${i * 45}ms, height .8s cubic-bezier(.34,1.56,.64,1) ${i * 45}ms, opacity .2s` }} />
                  {i === best && d.ya > 0 && view === "year" && (
                    <g style={{ opacity: shown ? 1 : 0, transition: "opacity .4s 900ms" }}>
                      <text x={cx(i)} y={y(d.a) - 8} textAnchor="middle" fontSize={10} fontWeight={700} className="fill-brand">★ best</text>
                    </g>
                  )}
                  {(i % labelEvery === 0 || hover === i) && (
                    <text x={cx(i)} y={H - 7} textAnchor="middle" fontSize={11} className={hover === i ? "fill-navy font-semibold" : "fill-muted"}>{d.year}</text>
                  )}
                </g>
              );
            })}
            {/* Matured curve */}
            <path d={area} fill="url(#tc-area)" style={{ opacity: shown ? 1 : 0, transition: "opacity .8s 500ms" }} />
            <path d={line} fill="none" stroke="#E8731A" strokeWidth={2.75} strokeLinecap="round" pathLength={1}
              style={{ strokeDasharray: 1, strokeDashoffset: shown ? 0 : 1, transition: "stroke-dashoffset 1.3s cubic-bezier(.22,1,.36,1) 300ms" }} />
            {pts.map(([px, py], i) => (
              <circle key={i} cx={px} cy={py} r={hover === i ? 6 : 3.5} fill={hover === i ? "#E8731A" : "#fff"} stroke="#E8731A" strokeWidth={2.25}
                style={{ opacity: shown ? 1 : 0, transition: `opacity .3s ${800 + i * 40}ms, r .15s` }} />
            ))}
            {/* Hover targets */}
            {data.map((d, i) => (
              <rect key={d.year} x={cx(i) - slot / 2} y={T - 8} width={slot} height={base - T + 8} fill="transparent" tabIndex={0}
                onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} className="outline-hidden cursor-pointer"
                aria-label={`${d.year}: ${d.a} incubated, ${d.m} at MVP or Scale`} />
            ))}
          </svg>
          {hover !== null && (
            <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full px-3 py-2 rounded-xl bg-navy text-white shadow-card-lg animate-fade-in min-w-36"
              style={{ left: `${(cx(hover) / W) * 100}%`, top: `${(Math.min(y(data[hover].a), y(data[hover].m)) / H) * 100}%`, marginTop: -12 }}>
              <p className="text-[11px] text-white/70">{data[hover].year}{view === "total" ? " · running total" : ""}</p>
              <p className="text-sm font-bold"><span className="inline-block w-2 h-2 rounded-sm bg-brand-2 mr-1.5" />{fmt(data[hover].a)} <span className="font-normal text-xs text-white/80">incubated</span></p>
              <p className="text-sm font-bold"><span className="inline-block w-2 h-2 rounded-full bg-saffron-400 mr-1.5" />{fmt(data[hover].m)} <span className="font-normal text-xs text-white/80">MVP or Scale</span></p>
              {data[hover].a > 0 && <p className="mt-1 text-[11px] text-saffron-200">{Math.round((data[hover].m * 100) / data[hover].a)}% matured</p>}
              <span className="absolute left-1/2 -bottom-1.5 -translate-x-1/2 w-3 h-3 bg-navy rotate-45" aria-hidden="true" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
