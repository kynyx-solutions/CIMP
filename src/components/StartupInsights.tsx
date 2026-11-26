// CEO dashboard: the startup ecosystem at a glance. Reported totals come from Website content →
// "Startup ecosystem figures" (Admin IT updates them); the SDG view is computed from the startups
// in the directory. Server component.
import { prisma } from "@/lib/prisma";
import { getContent } from "@/lib/content";
import { SDG_GOALS } from "@/lib/portfolio";

const fmt = (n: number | string) => (typeof n === "number" ? n.toLocaleString("en-IN") : n);
const pct = (n: number, total: number) => (total ? `${((n * 100) / total).toFixed(1)}%` : "0%");

function Card({ title, note, children, className = "" }: { title: string; note?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`bg-white border border-border rounded-2xl p-5 sm:p-6 shadow-card ${className}`}>
      <h3 className="font-display text-lg font-bold text-navy">{title}</h3>
      {children}
      {note && <p className="mt-4 text-xs italic text-muted font-body">{note}</p>}
    </section>
  );
}

/** One row per item: name and figure on one line, a bar scaled to the largest value below. */
function BarList({ rows, total }: { rows: { label: string; count: number; hint?: string }[]; total?: number }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <ul className="mt-4 space-y-3">
      {rows.map((r) => (
        <li key={r.label} title={`${r.hint ?? r.label}: ${fmt(r.count)}${total ? ` (${pct(r.count, total)})` : ""}`} className="text-sm font-body">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-navy font-semibold">{r.label}</span>
            <span className="font-mono text-navy tabular-nums whitespace-nowrap">
              {fmt(r.count)}{total ? <span className="text-muted"> · {pct(r.count, total)}</span> : null}
            </span>
          </div>
          <div className="mt-1.5 h-2.5 rounded bg-bg border border-border overflow-hidden" aria-hidden="true">
            <div className="h-full rounded bg-brand" style={{ width: `${(r.count * 100) / max}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function StartupInsights() {
  const [{ ecosystem: e }, portfolio] = await Promise.all([
    getContent(),
    prisma.portfolioStartup.findMany({ select: { sdgs: true } }),
  ]);

  const sectorTotal = e.sectors.reduce((n, s) => n + s.count, 0);
  const bandTotal = e.turnoverBands.reduce((n, b) => n + b.count, 0);

  // Startups per SDG goal (a startup can map to more than one goal)
  const perGoal = new Map<number, number>();
  for (const p of portfolio) for (const g of p.sdgs) perGoal.set(g, (perGoal.get(g) ?? 0) + 1);
  const sdgRows = Array.from(perGoal.entries()).sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .map(([g, count]) => ({ label: `SDG ${g} · ${SDG_GOALS[g]}`, count, hint: `SDG ${g}: ${SDG_GOALS[g]}` }));
  const unmapped = Object.keys(SDG_GOALS).map(Number).filter((g) => !perGoal.has(g));

  const kpis = [
    { label: "Startups incubated", value: e.incubated, accent: "bg-brand" },
    { label: "External mentors & industry experts", value: e.mentors, accent: "bg-brand" },
    { label: "Direct jobs created by incubatees", value: e.directJobs, accent: "bg-brand" },
    { label: "Indirect jobs created by incubatees", value: e.indirectJobs, accent: "bg-saffron-500" },
  ];

  return (
    <section aria-labelledby="ecosystem-title" className="mb-8">
      <div className="flex flex-wrap items-end justify-between gap-2 mb-4">
        <h2 id="ecosystem-title" className="font-display text-2xl font-bold text-navy">Startup ecosystem</h2>
        <p className="text-xs font-mono text-muted">{e.period}</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <div key={k.label} className="relative bg-white border border-border rounded-2xl p-5 pl-6 shadow-card overflow-hidden">
            <span className={`absolute left-0 top-4 bottom-4 w-1.5 rounded-r ${k.accent}`} aria-hidden="true" />
            <p className="text-xs sm:text-sm font-body font-semibold text-muted leading-snug">{k.label}</p>
            <p className="mt-3 font-display text-3xl sm:text-4xl font-bold text-brand tabular-nums">{fmt(k.value)}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid lg:grid-cols-2 gap-4">
        <Card title="Startup portfolio" note={e.bandsNote}>
          <p className="mt-4 text-sm font-body font-semibold text-muted">{e.turnoverNote}</p>
          <p className="mt-1 font-display text-4xl font-bold text-brand">{e.totalTurnover}</p>
          <p className="mt-5 text-sm font-body font-bold text-navy">Annual turnover band of incubatees{bandTotal ? <span className="font-normal text-muted"> ({fmt(bandTotal)} reporting)</span> : null}</p>
          <ul className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {e.turnoverBands.map((b) => (
              <li key={b.label} className="bg-leaf-50 border border-leaf-100 rounded-xl px-4 py-3">
                <span className="block font-display text-2xl font-bold text-brand tabular-nums">{fmt(b.count)}</span>
                <span className="block text-xs font-body text-navy mt-0.5">{b.label}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Startup stages">
          <BarList rows={e.stages} total={e.stages.reduce((n, s) => n + s.count, 0)} />
        </Card>
      </div>

      <div className="mt-4 grid lg:grid-cols-2 gap-4">
        <Card title="Startup sectors">
          <BarList rows={e.sectors} total={sectorTotal} />
        </Card>

        <Card
          title="Startups by UN SDG goal"
          note={portfolio.length
            ? `${fmt(portfolio.length)} startups in the directory; each maps to one or more goals, so the bars add up to more than ${fmt(portfolio.length)}. Suggested thematic mapping, not an impact certification.${unmapped.length ? ` No startup mapped yet to SDG ${unmapped.join(", ")}.` : ""}`
            : undefined}
        >
          {sdgRows.length ? (
            <BarList rows={sdgRows} />
          ) : (
            <p className="mt-4 text-sm font-body text-muted">No SDG mapping yet. Import the incubation records to see this view.</p>
          )}
        </Card>
      </div>
      <p className="mt-3 text-xs font-body text-faint">Reported figures are kept up to date by Admin IT in Admin → Website content → Startup ecosystem figures.</p>
    </section>
  );
}
