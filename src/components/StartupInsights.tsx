// CEO dashboard: the startup ecosystem at a glance. Reported totals come from Website content →
// "Startup ecosystem figures" (Admin IT updates them); SdgCard is computed from the startups in the
// directory and sits in the dashboard's side column. Every tile and row links to the page behind it:
// the directory (filtered by stage, sector or goal), the network, or the source figures.
// Server components.
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getContent } from "@/lib/content";
import { SDG_GOALS, SECTORS } from "@/lib/portfolio";
import CountUp from "@/components/CountUp";

const fmt = (n: number | string) => (typeof n === "number" ? n.toLocaleString("en-IN") : n);
const pct = (n: number, total: number) => (total ? `${((n * 100) / total).toFixed(1)}%` : "0%");
const FIGURES = "/admin?tab=content"; // where the reported figures are kept
// Tile icons (24×24 outline paths)
const TILE_ICONS: Record<string, string> = {
  rocket: "M5 19c1-3 2-4 4-5m-4 5 5-1M14 4c3 0 6 3 6 6l-6 6-6-6zm1 4h.01M9 14l-3 1 1-3",
  mentors: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21c0-4 3-6 7-6s7 2 7 6m1-10a3 3 0 1 0 0-6m2 16c0-3-1-5-3-5.5",
  briefcase: "M4 8h16v11H4zM9 8V5h6v3M4 13h16",
  ripple: "M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm-4.2 3.2a6 6 0 0 1 0-8.4m8.4 0a6 6 0 0 1 0 8.4M5 19a10 10 0 0 1 0-14m14 0a10 10 0 0 1 0 14",
};

const delay = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties;

function Card({ title, href, linkLabel, note, children, className = "", d = 0 }: {
  title: string; href?: string; linkLabel?: string; note?: string; children: React.ReactNode; className?: string; d?: number;
}) {
  return (
    <section className={`dash-rise bg-white border border-border rounded-2xl p-5 sm:p-6 shadow-card ${className}`} style={delay(d)}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-lg font-bold text-navy">{title}</h3>
        {href && <Link href={href} className="text-xs font-body font-semibold text-brand hover:underline whitespace-nowrap">{linkLabel ?? "Open"} →</Link>}
      </div>
      {children}
      {note && <p className="mt-4 text-xs italic text-muted font-body">{note}</p>}
    </section>
  );
}

type Row = { label: string; count: number; hint?: string; href?: string };

/** One row per item: name and figure on one line, a bar scaled to the largest value below. Rows with an href are links. */
function BarList({ rows, total, twoColumns = false }: { rows: Row[]; total?: number; twoColumns?: boolean }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <ul className={`mt-3 grid gap-y-1 ${twoColumns ? "md:grid-cols-2 md:gap-x-6" : ""}`}>
      {rows.map((r, i) => {
        const tip = `${r.hint ?? r.label}: ${fmt(r.count)}${total ? ` (${pct(r.count, total)})` : ""}`;
        const body = (
          <>
            <span className="flex items-baseline justify-between gap-3">
              <span className="text-navy font-semibold">{r.label}</span>
              <span className="font-mono text-navy tabular-nums whitespace-nowrap">
                {fmt(r.count)}{total ? <span className="text-muted"> · {pct(r.count, total)}</span> : null}
                {r.href && <span aria-hidden="true" className="ml-1.5 text-muted">›</span>}
              </span>
            </span>
            <span className="block mt-1.5 h-2.5 rounded bg-bg border border-border overflow-hidden" aria-hidden="true">
              <span className="dash-bar block h-full rounded bg-brand" style={{ width: `${(r.count * 100) / max}%`, ...delay(200 + i * 70) }} />
            </span>
          </>
        );
        return (
          <li key={r.label} title={tip} className="text-sm font-body">
            {r.href
              ? <Link href={r.href} className="dash-row block -mx-2 px-2 py-1.5 rounded-lg hover:bg-leaf-50 focus-visible:bg-leaf-50">{body}</Link>
              : <div className="py-1.5">{body}</div>}
          </li>
        );
      })}
    </ul>
  );
}

const dir = (q: Record<string, string | number>) => `/startups?${new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)]))}`;

/** Startups per UN SDG goal, from the directory's incubated startups (a startup can map to several goals). */
export async function SdgCard({ className = "" }: { className?: string }) {
  const portfolio = await prisma.portfolioStartup.findMany({ select: { sdgs: true } });
  const perGoal = new Map<number, number>();
  for (const p of portfolio) for (const g of p.sdgs) perGoal.set(g, (perGoal.get(g) ?? 0) + 1);
  const rows = Array.from(perGoal.entries()).sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .map(([g, count]) => ({ label: `SDG ${g} · ${SDG_GOALS[g]}`, count, hint: `SDG ${g}: ${SDG_GOALS[g]}. Open these startups`, href: dir({ sdg: g }) }));
  const unmapped = Object.keys(SDG_GOALS).map(Number).filter((g) => !perGoal.has(g));
  return (
    <Card
      className={className}
      d={250}
      title="Startups by UN SDG goal"
      href="/startups"
      linkLabel="Directory"
      note={portfolio.length
        ? `${fmt(portfolio.length)} startups in the directory; each maps to one or more goals, so the bars add up to more than ${fmt(portfolio.length)}. Suggested thematic mapping, not an impact certification.${unmapped.length ? ` No startup mapped yet to SDG ${unmapped.join(", ")}.` : ""}`
        : undefined}
    >
      {rows.length ? <BarList rows={rows} /> : (
        <p className="mt-4 text-sm font-body text-muted">No SDG mapping yet. Import the incubation records to see this view.</p>
      )}
    </Card>
  );
}

export default async function StartupInsights() {
  const { ecosystem: e } = await getContent();
  const sectorTotal = e.sectors.reduce((n, s) => n + s.count, 0);
  const bandTotal = e.turnoverBands.reduce((n, b) => n + b.count, 0);
  const known = new Set<string>(SECTORS);

  const kpis = [
    { label: "Startups incubated", value: e.incubated, icon: "rocket", tone: "bg-leaf-50 text-brand border-leaf-100", href: "/startups", hint: "Open the startup directory" },
    { label: "External mentors & industry experts", value: e.mentors, icon: "mentors", tone: "bg-leaf-50 text-brand border-leaf-100", href: "/network", hint: "Open the mentor network" },
    { label: "Direct jobs created by incubatees", value: e.directJobs, icon: "briefcase", tone: "bg-leaf-50 text-brand border-leaf-100", href: FIGURES, hint: "See the reported figures" },
    { label: "Indirect jobs created by incubatees", value: e.indirectJobs, icon: "ripple", tone: "bg-saffron-50 text-saffron-600 border-saffron-100", href: FIGURES, hint: "See the reported figures" },
  ];

  return (
    <section aria-labelledby="ecosystem-title" className="mb-8">
      <div className="flex flex-wrap items-end justify-between gap-2 mb-4">
        <h2 id="ecosystem-title" className="font-display text-2xl font-bold text-navy">
          <Link href="/startups" className="hover:text-brand">Startup ecosystem</Link>
        </h2>
        <p className="text-xs font-mono text-muted">{e.period}</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k, i) => (
          <Link key={k.label} href={k.href} title={k.hint} style={delay(i * 80)}
            className="dash-rise dash-lift group relative block bg-white border border-border rounded-2xl p-4 sm:p-5 shadow-card overflow-hidden">
            <span className="flex items-start justify-between gap-2">
              <span className={`w-11 h-11 rounded-xl border flex items-center justify-center flex-shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6 ${k.tone}`} aria-hidden="true">
                <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d={TILE_ICONS[k.icon]} /></svg>
              </span>
              <span aria-hidden="true" className="text-muted opacity-0 -translate-x-1 transition-all group-hover:opacity-100 group-hover:translate-x-0">→</span>
            </span>
            <span className="block mt-4 font-display text-3xl font-bold text-navy tabular-nums leading-none whitespace-nowrap"><CountUp value={k.value} /></span>
            <span className="block mt-2 text-xs sm:text-sm font-body text-muted leading-snug">{k.label}</span>
          </Link>
        ))}
      </div>

      <div className="mt-4 grid lg:grid-cols-2 gap-4">
        <Card title="Startup portfolio" href={FIGURES} linkLabel="Figures" note={e.bandsNote} d={320}>
          <p className="mt-4 text-sm font-body font-semibold text-muted">{e.turnoverNote}</p>
          <p className="mt-1 font-display text-4xl font-bold text-brand"><CountUp value={e.totalTurnover} /></p>
          <p className="mt-5 text-sm font-body font-bold text-navy">Annual turnover band of incubatees{bandTotal ? <span className="font-normal text-muted"> ({fmt(bandTotal)} reporting)</span> : null}</p>
          <ul className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {e.turnoverBands.map((b) => (
              <li key={b.label}>
                <Link href={FIGURES} title={`${b.label}: ${fmt(b.count)} incubatees`} className="dash-lift block bg-leaf-50 border border-leaf-100 rounded-xl px-4 py-3">
                  <span className="block font-display text-2xl font-bold text-brand tabular-nums"><CountUp value={b.count} /></span>
                  <span className="block text-xs font-body text-navy mt-0.5">{b.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Startup stages" href="/startups" linkLabel="Directory" d={400}>
          <BarList total={e.stages.reduce((n, s) => n + s.count, 0)}
            rows={e.stages.map((s) => ({ ...s, hint: `${s.label}: open these startups in the directory`, href: dir({ stage: s.label }) }))} />
        </Card>
      </div>

      <Card title="Startup sectors" href="/startups" linkLabel="Directory" className="mt-4" d={480}>
        <BarList total={sectorTotal} twoColumns
          rows={e.sectors.map((s) => ({ ...s, hint: `${s.label}: open these startups in the directory`, href: known.has(s.label) ? dir({ industry: s.label }) : "/startups" }))} />
      </Card>
      <p className="mt-3 text-xs font-body text-faint">
        Reported figures are kept up to date by Admin IT in <Link href={FIGURES} className="underline hover:text-brand">Admin → Website content → Startup ecosystem figures</Link>. Rows open the directory, which lists the startups recorded in the portal.
      </p>
    </section>
  );
}
