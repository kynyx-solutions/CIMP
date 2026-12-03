// Office to-dos at the bottom of the dashboard: one row per task with its count, linking to the
// page where the work is done.
import Link from "next/link";
import type { Card } from "@/components/DashboardTasks";

export default function TaskMenu({ items }: { items: Card[] }) {
  const pending = items.filter((i) => Number(i.value) > 0);
  const total = pending.reduce((n, i) => n + Number(i.value), 0);

  return (
    <section id="todo" aria-labelledby="todo-title" className="mt-8 reveal scroll-mt-24">
      <h2 id="todo-title" className="flex items-center gap-2 font-display text-xl font-bold text-navy mb-3">
        To do {total > 0 && <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-mono tabular-nums">{total}</span>}
      </h2>
      {pending.length === 0 ? (
        <p className="bg-white border border-border rounded-2xl px-5 py-4 shadow-card text-sm font-body text-muted">Nothing waiting on you. 🎉</p>
      ) : (
        <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {pending.map((i, n) => (
            <li key={i.title} className="dash-rise" style={{ "--d": `${n * 50}ms` } as React.CSSProperties}>
              <Link href={i.href} className={`dash-lift h-full flex items-center gap-3 bg-white border rounded-2xl px-4 py-3 shadow-card ${i.urgent ? "border-amber-200" : "border-border"}`}>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-body font-semibold text-navy leading-snug">{i.title}</span>
                  {i.note && <span className={`block text-xs font-body mt-0.5 ${i.urgent ? "text-amber-800" : "text-muted"}`}>{i.note}</span>}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-xs font-mono tabular-nums ${i.urgent ? "bg-amber-100 text-amber-800" : "bg-bg text-secondary border border-border"}`}>{i.value}</span>
                <span aria-hidden="true" className="text-muted">›</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
