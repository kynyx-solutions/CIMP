"use client";
// CEO dashboard: startups grouped by UN Sustainable Development Goal. Twelve goal tiles in the
// official SDG colours with the number of startups mapped to each; choosing a goal lists its
// startups, each linking to its directory profile.
import { useState } from "react";
import Link from "next/link";

export type SdgStartup = { id: string; name: string; sector: string; stage: string; brief: string; sdgs: number[] };

// Official UN SDG colours and short names. `dark` marks colours that need dark text for contrast.
const GOALS: { n: number; name: string; color: string; dark?: boolean }[] = [
  { n: 1, name: "No Poverty", color: "#E5243B" },
  { n: 2, name: "Zero Hunger", color: "#DDA63A", dark: true },
  { n: 3, name: "Good Health", color: "#4C9F38" },
  { n: 4, name: "Quality Education", color: "#C5192D" },
  { n: 5, name: "Gender Equality", color: "#FF3A21" },
  { n: 6, name: "Clean Water", color: "#26BDE2", dark: true },
  { n: 7, name: "Clean Energy", color: "#FCC30B", dark: true },
  { n: 8, name: "Decent Work", color: "#A21942" },
  { n: 9, name: "Industry & Innovation", color: "#FD6925" },
  { n: 10, name: "Reduced Inequalities", color: "#DD1367" },
  { n: 11, name: "Sustainable Cities", color: "#FD9D24", dark: true },
  { n: 12, name: "Responsible Consumption", color: "#BF8B2E" },
];
const FULL: Record<number, string> = {
  1: "No Poverty", 2: "Zero Hunger", 3: "Good Health and Well-being", 4: "Quality Education", 5: "Gender Equality",
  6: "Clean Water and Sanitation", 7: "Affordable and Clean Energy", 8: "Decent Work and Economic Growth",
  9: "Industry, Innovation and Infrastructure", 10: "Reduced Inequalities", 11: "Sustainable Cities and Communities",
  12: "Responsible Consumption and Production",
};

export default function SdgShowcase({ startups }: { startups: SdgStartup[] }) {
  const byGoal = new Map<number, SdgStartup[]>(GOALS.map((g) => [g.n, startups.filter((s) => s.sdgs.includes(g.n))]));
  const busiest = GOALS.reduce((best, g) => (byGoal.get(g.n)!.length > byGoal.get(best)!.length ? g.n : best), GOALS[0].n);
  const [goal, setGoal] = useState(busiest);
  const [showAll, setShowAll] = useState(false);
  const g = GOALS.find((x) => x.n === goal)!;
  const list = byGoal.get(goal)!;
  const shown = showAll ? list : list.slice(0, 9);
  const mapped = GOALS.filter((x) => byGoal.get(x.n)!.length > 0).length;

  return (
    <section className="dash-rise bg-white rounded-lg shadow-card p-5 sm:p-6" style={{ "--d": "300ms" } as React.CSSProperties} aria-labelledby="sdg-showcase-title">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <h2 id="sdg-showcase-title" className="font-display text-xl font-bold text-navy">Startups by UN SDG goal</h2>
          <p className="text-xs text-muted mt-1">{startups.length} startups in the directory · {mapped} of 12 goals have startups · choose a goal to see its startups</p>
        </div>
        <Link href={`/startups?sdg=${goal}`} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-bg text-xs font-semibold text-navy hover:bg-leaf-50 hover:text-brand transition-colors">Open {g.name} in the directory →</Link>
      </div>

      {/* Goal tiles */}
      <div role="tablist" aria-label="UN SDG goals" className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        {GOALS.map((x, i) => {
          const n = byGoal.get(x.n)!.length;
          const active = x.n === goal;
          return (
            <button key={x.n} type="button" role="tab" aria-selected={active} aria-controls="sdg-showcase-list"
              onClick={() => { setGoal(x.n); setShowAll(false); }}
              title={`${FULL[x.n]} — ${n} startup${n === 1 ? "" : "s"}`}
              className={`group relative text-left rounded-lg p-2.5 sm:p-3 min-h-[96px] sm:min-h-[104px] flex flex-col transition-all duration-200 ${active ? "ring-4 ring-offset-2 scale-[1.03] shadow-card-lg" : "hover:-translate-y-1 hover:shadow-card-md"} ${n === 0 ? "opacity-55" : ""}`}
              style={{ background: x.color, color: x.dark ? "#1C3510" : "#fff", "--tw-ring-color": `${x.color}55`, "--d": `${350 + i * 40}ms` } as React.CSSProperties}>
              <span className="text-[11px] sm:text-xs font-bold normal-case sm:uppercase leading-tight sm:tracking-wide">{x.name}</span>
              <span className="mt-auto pt-2 flex items-baseline gap-1">
                <span className="font-display text-2xl font-bold leading-none tabular-nums">{n}</span>
                <span className="text-[10px] sm:text-[11px] font-semibold opacity-90">startup{n === 1 ? "" : "s"}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Startups for the chosen goal */}
      <div id="sdg-showcase-list" role="tabpanel" aria-label={`${FULL[goal]} startups`} className="mt-6">
        <div className="flex items-center gap-3 mb-3">
          <span className="w-2 self-stretch rounded-full" style={{ background: g.color }} aria-hidden="true" />
          <div>
            <p className="text-sm font-bold text-navy">{FULL[g.n]}</p>
            <p className="text-xs text-muted">{list.length ? `${list.length} startup${list.length === 1 ? "" : "s"} contribute to this goal` : "No startup mapped to this goal yet"}</p>
          </div>
        </div>
        {list.length > 0 ? (
          <>
            <ul key={goal} className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {shown.map((s, i) => (
                <li key={s.id} className="dash-rise" style={{ "--d": `${i * 40}ms` } as React.CSSProperties}>
                  <Link href={`/startups/${s.id}`} className="dash-lift h-full flex flex-col rounded-lg border border-border bg-white p-4 border-l-4" style={{ borderLeftColor: g.color }}>
                    <span className="font-semibold text-navy text-sm leading-snug line-clamp-2">{s.name}</span>
                    <span className="mt-1.5 flex flex-wrap gap-1.5">
                      <span className="text-[10px] font-mono text-brand bg-leaf-50 border border-leaf-100 px-1.5 py-0.5 rounded-full">{s.sector}</span>
                      <span className="text-[10px] font-mono text-secondary bg-bg border border-border px-1.5 py-0.5 rounded-full">{s.stage}</span>
                      {s.sdgs.filter((x) => x !== goal).map((x) => (
                        <span key={x} className="text-[10px] font-mono text-navy bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded-full" title={FULL[x] ?? "UN SDG"}>{GOALS.find((y) => y.n === x)?.name ?? FULL[x] ?? "Other goal"}</span>
                      ))}
                    </span>
                    <span className="mt-2 text-xs text-secondary leading-relaxed line-clamp-2">{s.brief}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {list.length > shown.length && (
              <button type="button" onClick={() => setShowAll(true)} className="mt-4 w-full py-2.5 rounded-lg bg-bg text-sm font-semibold text-navy hover:bg-leaf-50 hover:text-brand transition-colors">
                Show all {list.length} startups
              </button>
            )}
          </>
        ) : (
          <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted">
            When an incubated startup is mapped to {FULL[g.n]}, it will appear here.
          </p>
        )}
      </div>
    </section>
  );
}
