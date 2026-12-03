// Dashboard banner: a time-of-day greeting, today's date, a few live figures as chips and quick
// actions, on a deep green panel with slowly drifting colour shapes. Server component.
import Link from "next/link";

export type HeroChip = { label: string; value: string | number; href?: string; urgent?: boolean };
export type HeroAction = { label: string; href: string; primary?: boolean };

export function greeting() {
  const hour = Number(new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", hour12: false }));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

export function todayLabel() {
  return new Date().toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export default function DashboardHero({ name, role, note, chips = [], actions = [] }: {
  name: string; role?: string; note?: string; chips?: HeroChip[]; actions?: HeroAction[];
}) {
  const today = todayLabel();
  const first = name.replace(/^Sample \w+:\s*/, "").split(/\s+/)[0];

  return (
    <section aria-label="Overview" className="dash-rise relative overflow-hidden rounded-2xl bg-gradient-to-br from-leaf-700 via-leaf-800 to-navy text-white p-6 sm:p-8 shadow-card-lg">
      {/* Drifting colour shapes and a faint dot grid */}
      <span aria-hidden="true" className="hero-blob w-72 h-72 -top-24 right-10 bg-brand-2" />
      <span aria-hidden="true" className="hero-blob w-64 h-64 -bottom-28 right-1/3 bg-saffron-400" style={{ animationDelay: "-5s", opacity: 0.35 }} />
      <span aria-hidden="true" className="hero-blob w-56 h-56 top-6 -left-24 bg-leaf-400" style={{ animationDelay: "-9s", opacity: 0.3 }} />
      <span aria-hidden="true" className="hero-dots absolute inset-0" />

      <div className="relative flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-white/70">{today}</p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold leading-tight">
            {greeting()}, {first} <span className="hero-wave" aria-hidden="true">👋</span>
          </h1>
          <p className="mt-2 text-sm sm:text-base text-white/80 max-w-xl">
            {role ? <span className="font-semibold text-white">{role}</span> : null}{role && note ? " · " : null}{note}
          </p>
          {chips.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-2">
              {chips.map((c) => {
                const body = (
                  <>
                    <span className={`font-display text-lg font-bold tabular-nums ${c.urgent ? "text-saffron-100" : "text-white"}`}>{c.value}</span>
                    <span className="text-xs text-white/80">{c.label}</span>
                  </>
                );
                const cls = `inline-flex items-baseline gap-2 rounded-full px-4 py-1.5 backdrop-blur-md border transition-colors ${
                  c.urgent ? "bg-saffron-500/25 border-saffron-300/40" : "bg-white/10 border-white/15"}`;
                return (
                  <li key={c.label}>
                    {c.href ? <Link href={c.href} className={`${cls} hover:bg-white/20`}>{body}</Link> : <span className={cls}>{body}</span>}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        {actions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {actions.map((a) => (
              <Link key={a.href} href={a.href}
                className={a.primary
                  ? "hero-shine px-5 py-2.5 rounded-xl bg-white text-navy text-sm font-semibold shadow-card hover:bg-leaf-50 transition-colors"
                  : "px-5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white text-sm font-semibold backdrop-blur-md hover:bg-white/20 transition-colors"}>
                {a.label}
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
