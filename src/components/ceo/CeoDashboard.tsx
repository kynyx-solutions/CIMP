// CEO dashboard. Layout: a main column (figures, incubation trend, stages, sectors) and a side
// column (review pipeline, mentors, SDG focus); then, full width, startups by UN SDG goal, ID cards
// and the directory, recent applications and the to-do list. Reported totals come from Website
// content → "Startup ecosystem figures"; everything else is live portal data. Every block links to the page behind it. Server component.
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getContent } from "@/lib/content";
import { eligibleHolders } from "@/lib/idcard";
import { SDG_GOALS, SECTORS } from "@/lib/portfolio";
import { PIPELINE, STAGES, type Stage } from "@/lib/workflow";
import CountUp from "@/components/CountUp";
import StageBadge from "@/components/StageBadge";
import TaskMenu from "@/components/TaskMenu";
import type { Card as TaskCard } from "@/components/DashboardTasks";
import { Bars, Carousel, Donut, LineChart, Ring } from "@/components/ceo/Charts";
import SdgShowcase from "@/components/ceo/SdgShowcase";

const FIGURES = "/admin?tab=content";
const dir = (q: Record<string, string | number>) => `/startups?${new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)]))}`;
const delay = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties;
const fmt = (n: number) => n.toLocaleString("en-IN");

// 24×24 outline icons
const I: Record<string, string> = {
  rocket: "M5 19c1-3 2-4 4-5m-4 5 5-1M14 4c3 0 6 3 6 6l-6 6-6-6zm1 4h.01M9 14l-3 1 1-3",
  mentors: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21c0-4 3-6 7-6s7 2 7 6m1-10a3 3 0 1 0 0-6m2 16c0-3-1-5-3-5.5",
  briefcase: "M4 8h16v11H4zM9 8V5h6v3M4 13h16",
  ripple: "M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm-4.2 3.2a6 6 0 0 1 0-8.4m8.4 0a6 6 0 0 1 0 8.4M5 19a10 10 0 0 1 0-14m14 0a10 10 0 0 1 0 14",
  calendar: "M5 5h14v15H5zM5 9h14M9 3v4m6-4v4",
  card: "M3 6h18v12H3zM7 10h4m-4 3h7m4-3h.01",
  grid: "M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z",
  chat: "M4 5h16v11H8l-4 4z",
  plus: "M12 5v14M5 12h14",
  up: "M12 19V5m-6 6 6-6 6 6",
};
const Ico = ({ n, className = "w-5 h-5" }: { n: string; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={I[n]} /></svg>
);

function Panel({ title, sub, action, children, className = "", d = 0 }: { title: string; sub?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string; d?: number }) {
  return (
    <section className={`dash-rise bg-white rounded-lg shadow-card p-5 sm:p-6 ${className}`} style={delay(d)}>
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="font-display text-xl font-bold text-navy">{title}</h2>
          {sub && <p className="text-xs text-muted font-body mt-1">{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

const pill = "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-bg text-xs font-semibold text-navy hover:bg-leaf-50 hover:text-brand transition-colors whitespace-nowrap";

export default async function CeoDashboard({ user, stageCounts, queue, todo }: {
  user: { name: string };
  stageCounts: Record<string, number>;
  queue: { startupName: string; stage: string; days: number }[];
  todo: TaskCard[];
}) {
  const [{ ecosystem: e }, portfolio, apps, mentors, mentorCount, holders, cards] = await Promise.all([
    getContent(),
    prisma.portfolioStartup.findMany({ where: { isPublic: true }, select: { id: true, imsId: true, name: true, brief: true, sector: true, stage: true, sdgs: true }, orderBy: { name: "asc" } }),
    prisma.application.findMany({
      orderBy: { createdAt: "desc" }, take: 10,
      select: { id: true, startupName: true, applicantName: true, industry: true, idea: true, stage: true, isFastTracked: true, createdAt: true, isPublic: true, status: true },
    }),
    prisma.mentorProfile.findMany({
      where: { status: "approved" }, orderBy: { updatedAt: "desc" }, take: 5,
      select: { headline: true, organisation: true, investorStatus: true, user: { select: { name: true } } },
    }),
    prisma.mentorProfile.count({ where: { status: "approved" } }),
    eligibleHolders(),
    prisma.idCard.count({ where: { status: "active", expiresAt: { gt: new Date() } } }),
  ]);
  const publishedApps = await prisma.application.count({ where: { isPublic: true, status: "approved" } });

  // Incubation trend from IMS startup IDs (CBYYYYMM…): per year, and how many have reached MVP or Scale
  const byYear = new Map<number, { all: number; mature: number }>();
  for (const p of portfolio) {
    const y = Number(/^CB(20\d{2})/.exec(p.imsId)?.[1]);
    if (!y) continue;
    const row = byYear.get(y) ?? { all: 0, mature: 0 };
    row.all++; if (p.stage === "MVP" || p.stage === "Scale") row.mature++;
    byYear.set(y, row);
  }
  const ys = Array.from(byYear.keys());
  const years = ys.length ? Array.from({ length: Math.max(...ys) - Math.min(...ys) + 1 }, (_, i) => Math.min(...ys) + i) : [];
  const trendAll = years.reduce((n, y) => n + (byYear.get(y)?.all ?? 0), 0);
  const trendMature = years.reduce((n, y) => n + (byYear.get(y)?.mature ?? 0), 0);

  // SDG focus from the directory
  const perGoal = new Map<number, number>();
  for (const p of portfolio) for (const g of p.sdgs) perGoal.set(g, (perGoal.get(g) ?? 0) + 1);
  const goals = Array.from(perGoal.entries()).sort((a, b) => b[1] - a[1]);

  const stagesTotal = e.stages.reduce((n, s) => n + s.count, 0);
  const STAGE_SHADES = ["#C8E2A6", "#8CC63F", "#4E8A1F", "#1C3510"]; // Idea → Scale, light to dark
  const SHORT: Record<string, string> = {
    "Agriculture & Food": "Agri", "IT, AI & SaaS": "IT/AI", "Education & Skills": "Edu", "Health & Pharma": "Health",
    "Services & Business Support": "Services", "Manufacturing & Consumer Products": "Mfg", "E-commerce & Consumer": "E-com", Others: "Others",
  };
  const known = new Set<string>(SECTORS);

  const openStages = PIPELINE.filter((s) => s !== "ceo_approved");
  const pipeline = [...openStages.map((s) => ({ key: s as string, label: STAGES[s].label, n: stageCounts[s] ?? 0 })), { key: "returned", label: "Changes requested", n: stageCounts.returned ?? 0 }];
  const pipeMax = Math.max(1, ...pipeline.map((p) => p.n));
  const appTotal = Object.values(stageCounts).reduce((a, b) => a + b, 0);
  const PIPE_COLORS = ["#3F7A16", "#6FAE2E", "#8CC63F", "#E8731A", "#F08A3C"];

  const kpis = [
    { label: "Startups incubated", value: e.incubated, icon: "rocket", href: "/startups", tone: "text-brand" },
    { label: "Mentors & experts", value: e.mentors, icon: "mentors", href: "/network", tone: "text-brand" },
    { label: "Direct jobs", value: e.directJobs, icon: "briefcase", href: FIGURES, tone: "text-brand" },
    { label: "Indirect jobs", value: e.indirectJobs, icon: "ripple", href: FIGURES, tone: "text-saffron-600" },
  ];
  const initials = (n: string) => n.replace(/^Sample \w+:\s*/, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

  return (
    <div className="px-4 sm:px-8 py-8 max-w-[1600px]">
      <div className="grid xl:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
        {/* ─── Main column ─── */}
        <div className="min-w-0 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-navy">Dashboard</h1>
              <p className="text-sm text-muted font-body mt-1">Welcome back, {user.name.split(" ")[0]}. Here is CIMP-BIIF at a glance.</p>
            </div>
            <Link href={FIGURES} className="dash-lift flex items-center gap-4 bg-white rounded-xl shadow-card px-5 py-3">
              <span className="text-brand"><Ico n="calendar" className="w-7 h-7" /></span>
              <span>
                <span className="block text-sm font-bold text-navy">Reporting period</span>
                <span className="block text-xs text-muted">{e.period}</span>
              </span>
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {kpis.map((k, i) => (
              <Link key={k.label} href={k.href} style={delay(i * 70)} className="dash-rise dash-lift group flex items-center gap-3 bg-white rounded-lg shadow-card p-4">
                <span className={`w-11 h-11 rounded-lg border border-border bg-white flex items-center justify-center flex-shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6 ${k.tone}`}>
                  <Ico n={k.icon} className="w-6 h-6" />
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-2xl font-bold text-navy leading-none tabular-nums whitespace-nowrap"><CountUp value={k.value} /></span>
                  <span className="block text-xs text-muted font-body mt-1.5 leading-snug">{k.label}</span>
                </span>
              </Link>
            ))}
          </div>

          <div className="grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-6">
            <Panel title="Incubation trend" d={150} action={<Link href="/startups" className={pill}>Directory</Link>}>
              <div className="flex flex-wrap items-end gap-x-8 gap-y-3 mb-3">
                <div>
                  <p className="flex items-center gap-1.5 text-xs text-muted"><span className="w-4 border-t-[3px] border-brand" aria-hidden="true" /> Incubated</p>
                  <p className="font-bold text-navy mt-0.5"><CountUp value={trendAll} /></p>
                </div>
                <div>
                  <p className="flex items-center gap-1.5 text-xs text-muted"><span className="w-4 border-t-[3px] border-dashed border-saffron-500" aria-hidden="true" /> Now at MVP or Scale</p>
                  <p className="font-bold text-navy mt-0.5"><CountUp value={trendMature} /></p>
                </div>
                <div className="ml-auto w-36">
                  <p className="flex justify-between text-xs text-muted">Matured <span className="font-bold text-navy text-sm">{trendAll ? Math.round((trendMature * 100) / trendAll) : 0}%</span></p>
                  <span className="mt-1.5 block h-1.5 bg-bg rounded-full overflow-hidden"><span className="dash-bar block h-full bg-saffron-500 rounded-full" style={{ width: `${trendAll ? (trendMature * 100) / trendAll : 0}%` }} /></span>
                </div>
              </div>
              {years.length ? (
                <LineChart labels={years.map(String)} series={[
                  { name: "Incubated", color: "#3F7A16", values: years.map((y) => byYear.get(y)?.all ?? 0) },
                  { name: "At MVP or Scale", color: "#E8731A", dashed: true, values: years.map((y) => byYear.get(y)?.mature ?? 0) },
                ]} />
              ) : <p className="text-sm text-muted py-10 text-center">Import the incubation records to see the trend.</p>}
              <p className="mt-2 text-xs text-muted">Startups in the directory by year of incubation ({fmt(portfolio.length)} with a record).</p>
            </Panel>

            <Panel title="Startup stages" d={220} action={<Link href={FIGURES} className={pill}>Figures</Link>}>
              <Donut center={{ value: fmt(stagesTotal), label: "startups" }}
                slices={e.stages.map((s, i) => ({ label: s.label, value: s.count, color: STAGE_SHADES[i % STAGE_SHADES.length], href: dir({ stage: s.label }) }))} />
            </Panel>
          </div>

          <Panel title="Startups by sector" d={280} sub={e.period} action={<Link href="/startups" className={pill}>Directory</Link>}>
            <div className="grid md:grid-cols-[minmax(0,1fr)_200px] gap-6 items-end">
              <Bars bars={e.sectors.map((s) => ({ label: s.label, short: SHORT[s.label] ?? s.label.slice(0, 6), value: s.count, href: known.has(s.label) ? dir({ industry: s.label }) : "/startups" }))} />
              <div className="space-y-5">
                <Link href={FIGURES} className="block group">
                  <span className="block text-xs text-muted">Total reported turnover</span>
                  <span className="block font-display text-2xl font-bold text-navy group-hover:text-brand"><CountUp value={e.totalTurnover} /></span>
                  <span className="inline-flex items-center gap-1 text-xs text-brand font-semibold mt-1"><span className="w-5 h-5 rounded-full bg-leaf-50 flex items-center justify-center"><Ico n="up" className="w-3 h-3" /></span> {fmt(e.turnoverBands.reduce((n, b) => n + b.count, 0))} reporting</span>
                </Link>
                <Link href={FIGURES} className="block group">
                  <span className="block text-xs text-muted">Jobs created (direct + indirect)</span>
                  <span className="block font-display text-2xl font-bold text-navy group-hover:text-brand"><CountUp value={e.directJobs} /> <span className="text-muted text-base font-body">+ {e.indirectJobs}</span></span>
                  <span className="inline-flex items-center gap-1 text-xs text-saffron-600 font-semibold mt-1"><span className="w-5 h-5 rounded-full bg-saffron-50 flex items-center justify-center"><Ico n="up" className="w-3 h-3" /></span> by incubatees</span>
                </Link>
              </div>
            </div>
          </Panel>
        </div>

        {/* ─── Side column ─── */}
        <div className="min-w-0 space-y-6">
          <Panel title="Review pipeline" d={120} action={<Link href="/approvals" className={pill}>Open</Link>}>
            <ul className="space-y-1">
              {pipeline.map((p, i) => (
                <li key={p.key}>
                  <Link href={`/approvals?filter=${p.key}`} className="dash-row grid grid-cols-[120px_1fr_auto] items-center gap-3 -mx-2 px-2 py-2 rounded-lg hover:bg-bg">
                    <span className="text-xs text-muted truncate">{p.label}</span>
                    <span className="h-2 rounded-full bg-bg overflow-hidden">
                      <span className="dash-bar block h-full rounded-full" style={{ width: `${Math.max(p.n ? 8 : 0, (p.n / pipeMax) * 100)}%`, background: PIPE_COLORS[i % PIPE_COLORS.length], ...delay(300 + i * 80) }} />
                    </span>
                    <span className="text-xs font-bold text-navy tabular-nums w-5 text-right">{p.n}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <dl className="mt-4 pt-4 border-t border-border grid grid-cols-3 gap-2 text-center">
              <div><dt className="text-[11px] text-muted">Applications</dt><dd className="text-sm font-bold text-navy">{appTotal}</dd></div>
              <div><dt className="text-[11px] text-muted">Approved</dt><dd className="text-sm font-bold text-navy">{stageCounts.ceo_approved ?? 0}</dd></div>
              <div><dt className="text-[11px] text-muted">On you</dt><dd className="text-sm font-bold text-navy">{queue.length}</dd></div>
            </dl>
          </Panel>

          <Panel title="Mentors" d={200} sub={<>You have <strong className="text-navy">{fmt(mentorCount)}</strong> approved mentors</>}
            action={<Link href="/network" aria-label="Open the mentor network" className="w-10 h-10 rounded-xl bg-brand text-white flex items-center justify-center shadow-blue hover:scale-105 transition-transform"><Ico n="plus" /></Link>}>
            <ul className="space-y-1">
              {mentors.map((m) => (
                <li key={m.user.name}>
                  <Link href="/network" className="flex items-center gap-3 -mx-2 px-2 py-2 rounded-lg hover:bg-bg group">
                    <span className="w-10 h-10 rounded-xl bg-leaf-50 text-brand font-display font-bold flex items-center justify-center flex-shrink-0" aria-hidden="true">{initials(m.user.name)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-navy truncate">{m.user.name.replace(/^Sample \w+:\s*/, "")}</span>
                      <span className="block text-xs text-muted truncate">{m.investorStatus === "approved" ? "Mentor & investor · " : ""}{m.headline}</span>
                    </span>
                    <span className="w-8 h-8 rounded-lg bg-saffron-50 text-saffron-600 flex items-center justify-center group-hover:bg-saffron-500 group-hover:text-white transition-colors" aria-hidden="true"><Ico n="chat" className="w-4 h-4" /></span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/network" className="mt-3 block text-center py-2.5 rounded-xl bg-leaf-50 text-brand text-sm font-semibold hover:bg-brand hover:text-white transition-colors">View more</Link>
          </Panel>

          <Panel title="SDG focus" d={260} sub="Startups mapped to each UN goal" action={<Link href="/startups" className={pill}>Directory</Link>}>
            <ul className="space-y-4">
              {goals.slice(0, 3).map(([g, n], i) => (
                <li key={g}>
                  <Link href={dir({ sdg: g })} className="dash-row block group">
                    <span className="block h-2 rounded-full bg-bg overflow-hidden">
                      <span className="dash-bar block h-full rounded-full" style={{ width: `${(n / Math.max(1, goals[0][1])) * 100}%`, background: ["#3F7A16", "#E8731A", "#8CC63F"][i], ...delay(350 + i * 90) }} />
                    </span>
                    <span className="flex justify-between mt-1.5 text-xs">
                      <span className="font-semibold text-navy group-hover:text-brand">SDG {g} · {SDG_GOALS[g]}</span>
                      <span className="text-muted whitespace-nowrap ml-2">{n} startups</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {goals.length > 3 && (
              <>
                <p className="mt-5 text-sm text-muted">More goals</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {goals.slice(3).map(([g, n]) => (
                    <Link key={g} href={dir({ sdg: g })} title={`${SDG_GOALS[g]}: ${n} startups`}
                      className="px-3 py-1.5 rounded-lg bg-saffron-50 text-saffron-600 text-xs font-semibold hover:bg-saffron-500 hover:text-white transition-colors">#SDG{g}</Link>
                  ))}
                </div>
              </>
            )}
          </Panel>
        </div>
      </div>

      {/* ─── Startups by UN SDG goal (full width) ─── */}
      <div className="mt-6">
        <SdgShowcase startups={portfolio.map(({ imsId: _ims, ...p }) => ({ ...p, brief: p.brief.slice(0, 180) }))} />
      </div>

      <div className="mt-6 grid md:grid-cols-2 gap-6">
            <section className="dash-rise bg-white rounded-lg shadow-card p-5 sm:p-6 flex items-center gap-5" style={delay(340)}>
              <Ring value={cards} total={Math.max(cards, holders.length)} />
              <div>
                <h2 className="font-display text-lg font-bold text-navy">Member ID cards</h2>
                <p className="text-xs text-muted font-body mt-1 leading-relaxed">{fmt(cards)} valid cards for {fmt(holders.length)} eligible incubatees and mentors. Cards renew automatically before they expire.</p>
                <Link href="/admin?tab=idcards" className="mt-3 inline-flex px-4 py-2 rounded-lg bg-saffron-500 text-white text-xs font-semibold hover:bg-saffron-600 transition-colors">Manage cards</Link>
              </div>
            </section>
            <section className="dash-rise relative overflow-hidden bg-white rounded-lg shadow-card p-5 sm:p-6" style={delay(400)}>
              <span aria-hidden="true" className="absolute -right-4 -bottom-6 text-leaf-50 opacity-70"><Ico n="grid" className="w-28 h-28" /></span>
              <div className="relative flex items-start justify-between gap-3">
                <p className="font-display text-3xl font-bold text-navy"><CountUp value={portfolio.length + publishedApps} /></p>
                <Link href="/startups" className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-brand text-white text-xs font-semibold hover:opacity-90"><Ico n="plus" className="w-4 h-4" /> Open directory</Link>
              </div>
              <h2 className="relative font-display text-lg font-bold text-navy mt-2">Startups in the public directory</h2>
              <p className="relative text-xs text-muted font-body mt-1 leading-relaxed pr-16">Incubated startups from the incubation records and approved portal applicants, searchable by sector, stage and UN SDG.</p>
            </section>
          </div>

      {/* ─── Recent applications ─── */}
      <section className="mt-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-xl font-bold text-navy">Recent applications</h2>
          <Link href="/approvals" className={pill}>All applications</Link>
        </div>
        {apps.length ? (
          <Carousel label="Recent applications">
            {apps.map((a, i) => (
              <li key={a.id} className="dash-rise snap-start flex-shrink-0 w-[85%] sm:w-[340px]" style={delay(i * 60)}>
                <Link href={`/approvals?app=${a.id}`} className="dash-lift h-full block bg-white rounded-lg shadow-card p-5">
                  <span className="flex items-center gap-3">
                    <span className="w-11 h-11 rounded-xl bg-leaf-50 text-brand font-display font-bold flex items-center justify-center flex-shrink-0" aria-hidden="true">{a.startupName.charAt(0)}</span>
                    <span className="min-w-0">
                      <span className="block font-semibold text-navy truncate">{a.startupName}</span>
                      <span className="block text-xs text-muted truncate">{a.applicantName} · {a.industry}</span>
                    </span>
                  </span>
                  <span className="block mt-3"><StageBadge stage={a.stage as Stage} fastTracked={a.isFastTracked} /></span>
                  <span className="block mt-3 text-sm text-secondary leading-relaxed line-clamp-3">{a.idea}</span>
                  <span className="block mt-3 text-[11px] text-faint">Applied {a.createdAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
                </Link>
              </li>
            ))}
          </Carousel>
        ) : <p className="text-sm text-muted">No applications yet.</p>}
      </section>

      <TaskMenu items={[
        ...(queue.length ? [{ title: "Applications waiting on you", value: queue.length, href: "/approvals?filter=queue", cta: "Review", note: `Oldest: ${queue[0].startupName}`, urgent: queue[0].days >= 7 }] : []),
        ...todo,
      ]} />
    </div>
  );
}
