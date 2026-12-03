// CEO dashboard. Layout: a main column (figures, incubation trend, stages) and a side column
// (review pipeline, mentors); then, full width, startups by sector and by UN SDG goal, recent
// applications and the to-do list. Reported totals come from Website content → "Startup ecosystem
// figures"; everything else is live portal data. Every block links to the page behind it.
// Server component.
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getContent } from "@/lib/content";
import { SECTORS } from "@/lib/portfolio";
import { PIPELINE, STAGES, type Stage } from "@/lib/workflow";
import CountUp from "@/components/CountUp";
import { greeting, todayLabel } from "@/components/DashboardHero";
import BodhiTree from "@/components/public/BodhiTree";
import { BentoTile, ColorStat, Confetti } from "@/components/bento/Bento";
import { OpenAiButton } from "@/components/AiDock";
import AiAskBox from "@/components/AiAskBox";
import DashboardFx from "@/components/DashboardFx";
import StageBadge from "@/components/StageBadge";
import type { Card as TaskCard } from "@/components/DashboardTasks";
import { Bars, Carousel, Donut, LineChart } from "@/components/ceo/Charts";
import SdgShowcase from "@/components/ceo/SdgShowcase";

const FIGURES = "/admin?tab=content";
const dir = (q: Record<string, string | number>) => `/startups?${new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)]))}`;
const delay = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties;
const fmt = (n: number) => n.toLocaleString("en-IN");

// 24×24 outline icons
const I: Record<string, string> = {
  calendar: "M5 5h14v15H5zM5 9h14M9 3v4m6-4v4",
  chat: "M4 5h16v11H8l-4 4z",
  plus: "M12 5v14M5 12h14",
  up: "M12 19V5m-6 6 6-6 6 6",
};
const Ico = ({ n, className = "w-5 h-5" }: { n: string; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={I[n]} /></svg>
);

function Panel({ title, sub, action, children, className = "", d = 0, tilt = false }: { title: string; sub?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string; d?: number; tilt?: boolean }) {
  return (
    <BentoTile delay={d} tilt={tilt} className={`rounded-3xl bg-white p-5 shadow-card ${className}`}>
      <div className="relative z-20">
        <div className="flex items-start justify-between gap-3 mb-2">
          <div>
            <h2 className="font-display text-xl font-bold text-navy">{title}</h2>
            {sub && <p className="text-xs text-muted font-body mt-1">{sub}</p>}
          </div>
          {action}
        </div>
        {children}
      </div>
    </BentoTile>
  );
}

const pill = "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-bg text-xs font-semibold text-navy hover:bg-leaf-50 hover:text-brand transition-colors whitespace-nowrap";

export default async function CeoDashboard({ user, stageCounts, queue, todo }: {
  user: { name: string };
  stageCounts: Record<string, number>;
  queue: { startupName: string; stage: string; days: number }[];
  todo: TaskCard[];
}) {
  const [{ ecosystem: e }, portfolio, apps, mentors, mentorCount] = await Promise.all([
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
  ]);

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

  const openCount = PIPELINE.filter((st) => st !== "ceo_approved").reduce((n, st) => n + (stageCounts[st] ?? 0), 0) + (stageCounts.returned ?? 0);
  const todoCount = todo.reduce((n, t) => n + (Number(t.value) || 0), 0) + queue.length;
  const fig = (v: number | string) => (typeof v === "number" ? fmt(v) : v);
  const initials = (n: string) => n.replace(/^Sample \w+:\s*/, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

  const todoItems = [
    ...(queue.length ? [{ title: "Applications waiting on you", value: queue.length, href: "/approvals?filter=queue", urgent: true }] : []),
    ...todo.filter((t) => Number(t.value) > 0).map((t) => ({ title: t.title, value: t.value, href: t.href, urgent: !!t.urgent })),
  ];
  const first = user.name.replace(/^Sample \w+:\s*/, "").split(/\s+/)[0];

  return (
    <DashboardFx className="relative px-4 sm:px-8 py-8 max-w-[1600px]">
      <div className="grid grid-cols-1 md:grid-cols-6 xl:grid-cols-12 gap-5">
        {/* ─── Hero ─── */}
        <BentoTile tilt={false} className="md:col-span-6 xl:col-span-6 xl:row-span-2 rounded-3xl bg-gradient-to-br from-leaf-600 via-leaf-700 to-navy text-white p-6 shadow-card-lg">
          <span aria-hidden="true" className="hero-blob w-72 h-72 -top-24 -right-10 bg-brand-2" />
          <span aria-hidden="true" className="hero-blob w-60 h-60 -bottom-24 left-1/4 bg-saffron-400" style={{ animationDelay: "-6s", opacity: 0.35 }} />
          <span aria-hidden="true" className="hero-dots absolute inset-0" />
          <Confetti />
          <div className="relative z-20 grid sm:grid-cols-[minmax(0,1fr)_150px] gap-4 h-full">
            <div className="flex flex-col min-w-0">
              <p className="text-xs font-mono uppercase tracking-[0.2em] text-white/70">{todayLabel()}</p>
              <h1 className="mt-1.5 font-display text-2xl sm:text-[34px] font-extrabold leading-tight">
                {greeting()}, {first} <span className="hero-wave" aria-hidden="true">👋</span>
              </h1>
              <p className="mt-1.5 text-sm text-white/80">CIMP-BIIF at a glance · figures from May 2024 onwards</p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {[
                  { label: "in review", value: openCount, href: "/approvals?filter=pending", urgent: false },
                  { label: "waiting on you", value: queue.length, href: "/approvals?filter=queue", urgent: queue.length > 0 },
                  { label: "to-dos", value: todoCount, href: "#todo", urgent: todoCount > 0 },
                ].map((c) => (
                  <li key={c.label}>
                    <Link href={c.href} className={`bento-wiggle inline-flex items-baseline gap-2 rounded-full px-3.5 py-1 backdrop-blur-md border hover:bg-white/20 transition-colors ${c.urgent ? "bg-saffron-500/30 border-saffron-300/50" : "bg-white/10 border-white/20"}`}>
                      <span className="font-display text-lg font-bold tabular-nums">{c.value}</span>
                      <span className="text-xs text-white/85">{c.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-4 flex flex-wrap gap-2">
                <Link href="/approvals" className="hero-shine px-4 py-2 rounded-2xl bg-white text-navy text-sm font-bold shadow-card hover:-translate-y-0.5 transition-transform">Review applications →</Link>
                <Link href="/startups" className="px-4 py-2 rounded-2xl bg-white/10 border border-white/25 text-white text-sm font-semibold backdrop-blur-md hover:bg-white/20 transition-colors">Startup directory</Link>
                <OpenAiButton mode="talk" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-saffron-500/90 border border-saffron-300/50 text-white text-sm font-semibold hover:bg-saffron-500 transition-colors">
                  <span className="ai-orb" aria-hidden="true">✦</span> Ask AI · Talk
                </OpenAiButton>
              </div>
            </div>
            <div className="hidden sm:flex items-center justify-center">
              <BodhiTree className="block w-full h-auto drop-shadow-[0_10px_30px_rgba(0,0,0,0.25)]" treeOpacity={1} />
            </div>
          </div>
        </BentoTile>

        {/* ─── Colour stat blocks ─── */}
        <ColorStat className="md:col-span-3 xl:col-span-3 bg-brand text-white" icon="rocket" value={fig(e.incubated)} label="Startups incubated" caption="May 2024 onwards" href="/startups" delay={80} />
        <ColorStat className="md:col-span-3 xl:col-span-3 bg-saffron-500 text-white" icon="mentors" value={fig(e.mentors)} label="Mentors & industry experts" caption="Working with the incubator" href="/network" delay={160} />
        <ColorStat className="md:col-span-3 xl:col-span-3 bg-leaf-300 text-navy" dark icon="briefcase" value={fig(e.directJobs)} label="Direct jobs created" caption="Reported by incubatees" href={FIGURES} delay={240} />
        <ColorStat className="md:col-span-3 xl:col-span-3 bg-navy text-white" icon="ripple" value={fig(e.indirectJobs)} label="Indirect jobs created" caption="Reported by incubatees" href={FIGURES} delay={320} />

        {/* ─── Charts ─── */}
        <Panel className="md:col-span-6 xl:col-span-7" title="Incubation trend" d={120} action={<Link href="/startups" className={pill}>Directory</Link>}>
          <div className="flex flex-wrap items-end gap-x-8 gap-y-2 mb-1">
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
              <span className="mt-1.5 block h-2 bg-bg rounded-full overflow-hidden"><span className="dash-bar block h-full bg-saffron-500 rounded-full" style={{ width: `${trendAll ? (trendMature * 100) / trendAll : 0}%` }} /></span>
            </div>
          </div>
          {years.length ? (
            <LineChart height={190} labels={years.map(String)} series={[
              { name: "Incubated", color: "#3F7A16", values: years.map((y) => byYear.get(y)?.all ?? 0) },
              { name: "At MVP or Scale", color: "#E8731A", dashed: true, values: years.map((y) => byYear.get(y)?.mature ?? 0) },
            ]} />
          ) : <p className="text-sm text-muted py-10 text-center">Import the incubation records to see the trend.</p>}
        </Panel>

        <Panel className="md:col-span-6 xl:col-span-5" tilt title="Startup stages" d={200} action={<Link href={FIGURES} className={pill}>Figures</Link>}>
          <Donut compact center={{ value: fmt(stagesTotal), label: "startups" }}
            slices={e.stages.map((s, i) => ({ label: s.label, value: s.count, color: STAGE_SHADES[i % STAGE_SHADES.length], href: dir({ stage: s.label }) }))} />
        </Panel>

        {/* ─── Sectors ─── */}
        <Panel className="md:col-span-6 xl:col-span-12" title="Startups by sector" d={100} sub={e.period} action={<Link href="/startups" className={pill}>Directory</Link>}>
          <div className="grid md:grid-cols-[minmax(0,1fr)_220px] gap-6 items-end">
            <Bars bars={e.sectors.map((s) => ({ label: s.label, short: SHORT[s.label] ?? s.label.slice(0, 6), value: s.count, href: known.has(s.label) ? dir({ industry: s.label }) : "/startups" }))} />
            <div className="grid grid-cols-2 md:grid-cols-1 gap-3">
              <Link href={FIGURES} className="bento-wiggle block rounded-2xl bg-leaf-50 p-4">
                <span className="block text-xs text-muted">Total reported turnover</span>
                <span className="block font-display text-2xl font-extrabold text-brand"><CountUp value={e.totalTurnover} /></span>
                <span className="block text-xs text-brand font-semibold mt-0.5">{fmt(e.turnoverBands.reduce((n, b) => n + b.count, 0))} incubatees reporting</span>
              </Link>
              <Link href={FIGURES} className="bento-wiggle block rounded-2xl bg-saffron-50 p-4">
                <span className="block text-xs text-muted">Jobs created</span>
                <span className="block font-display text-2xl font-extrabold text-saffron-600"><CountUp value={e.directJobs} /> <span className="text-sm font-semibold">+ {e.indirectJobs}</span></span>
                <span className="block text-xs text-saffron-600 font-semibold mt-0.5">direct + indirect</span>
              </Link>
            </div>
          </div>
        </Panel>

        {/* ─── UN SDG goals ─── */}
        <BentoTile tilt={false} className="md:col-span-6 xl:col-span-12 rounded-3xl" delay={120}>
          <SdgShowcase startups={portfolio.map(({ imsId: _ims, ...p }) => ({ ...p, brief: p.brief.slice(0, 180) }))} />
        </BentoTile>

        {/* ─── Pipeline, mentors, to-do ─── */}
        <Panel className="md:col-span-3 xl:col-span-4" tilt title="Review pipeline" d={100} action={<Link href="/approvals" className={pill}>Open</Link>}>
          <ul className="space-y-1">
            {pipeline.map((p, i) => (
              <li key={p.key}>
                <Link href={`/approvals?filter=${p.key}`} className="dash-row grid grid-cols-[110px_1fr_auto] items-center gap-3 -mx-2 px-2 py-2 rounded-xl hover:bg-bg">
                  <span className="text-xs text-muted truncate">{p.label}</span>
                  <span className="h-2.5 rounded-full bg-bg overflow-hidden">
                    <span className="dash-bar block h-full rounded-full" style={{ width: `${Math.max(p.n ? 8 : 0, (p.n / pipeMax) * 100)}%`, background: PIPE_COLORS[i % PIPE_COLORS.length], ...delay(300 + i * 80) }} />
                  </span>
                  <span className="text-xs font-bold text-navy tabular-nums w-5 text-right">{p.n}</span>
                </Link>
              </li>
            ))}
          </ul>
          <dl className="mt-4 pt-4 border-t border-border grid grid-cols-3 gap-2 text-center">
            <div><dt className="text-[11px] text-muted">Applications</dt><dd className="font-display text-lg font-bold text-navy">{appTotal}</dd></div>
            <div><dt className="text-[11px] text-muted">Approved</dt><dd className="font-display text-lg font-bold text-brand">{stageCounts.ceo_approved ?? 0}</dd></div>
            <div><dt className="text-[11px] text-muted">On you</dt><dd className="font-display text-lg font-bold text-saffron-600">{queue.length}</dd></div>
          </dl>
        </Panel>

        <Panel className="md:col-span-3 xl:col-span-4" tilt title="Mentors" d={180} sub={<>You have <strong className="text-navy">{fmt(mentorCount)}</strong> approved mentors</>}
          action={<Link href="/network" aria-label="Open the mentor network" className="bento-wiggle w-10 h-10 rounded-2xl bg-brand text-white flex items-center justify-center shadow-blue"><Ico n="plus" /></Link>}>
          <ul className="space-y-1">
            {mentors.map((m, i) => (
              <li key={m.user.name} className="bento-pop" style={delay(400 + i * 90)}>
                <Link href="/network" className="flex items-center gap-3 -mx-2 px-2 py-2 rounded-xl hover:bg-bg group">
                  <span className={`bento-wiggle w-10 h-10 rounded-2xl font-display font-bold flex items-center justify-center shrink-0 ${["bg-leaf-100 text-brand", "bg-saffron-100 text-saffron-600", "bg-leaf-300/50 text-navy"][i % 3]}`} aria-hidden="true">{initials(m.user.name)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-navy truncate">{m.user.name.replace(/^Sample \w+:\s*/, "")}</span>
                    <span className="block text-xs text-muted truncate">{m.investorStatus === "approved" ? "Mentor & investor · " : ""}{m.headline}</span>
                  </span>
                  <span className="w-8 h-8 rounded-xl bg-saffron-50 text-saffron-600 flex items-center justify-center group-hover:bg-saffron-500 group-hover:text-white transition-colors" aria-hidden="true"><Ico n="chat" className="w-4 h-4" /></span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>

        <BentoTile className="md:col-span-6 xl:col-span-4 rounded-3xl bg-saffron-50 border border-saffron-100 p-5 sm:p-6 shadow-card" delay={260}>
          <div id="todo" className="relative z-20 scroll-mt-24">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-xl font-bold text-navy">To do</h2>
              {todoItems.length > 0 && <span className="bento-bob px-2.5 py-0.5 rounded-full bg-saffron-500 text-white text-xs font-bold tabular-nums">{todoItems.reduce((n, t) => n + (Number(t.value) || 0), 0)}</span>}
            </div>
            {todoItems.length === 0 ? (
              <p className="py-8 text-center text-sm text-secondary"><span className="block text-3xl mb-2 bento-bob" aria-hidden="true">🎉</span>All caught up. Nothing is waiting on you.</p>
            ) : (
              <ul className="space-y-2">
                {todoItems.map((t, i) => (
                  <li key={t.title} className="bento-pop" style={delay(350 + i * 80)}>
                    <Link href={t.href} className="group flex items-center gap-3 rounded-2xl bg-white px-3.5 py-2.5 shadow-card hover:-translate-y-0.5 hover:shadow-card-md transition-all">
                      <span className={`w-5 h-5 rounded-md border-2 shrink-0 transition-colors ${t.urgent ? "border-saffron-500 group-hover:bg-saffron-500" : "border-leaf-400 group-hover:bg-leaf-400"}`} aria-hidden="true" />
                      <span className="flex-1 min-w-0 text-sm font-semibold text-navy truncate">{t.title}</span>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold tabular-nums ${t.urgent ? "bg-saffron-100 text-saffron-600" : "bg-leaf-100 text-brand"}`}>{t.value}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </BentoTile>

        {/* ─── Recent applications ─── */}
        <Panel className="md:col-span-6 xl:col-span-12" title="Recent applications" d={120} action={<Link href="/approvals" className={pill}>All applications</Link>}>
          {apps.length ? (
            <Carousel label="Recent applications">
              {apps.map((a, i) => (
                <li key={a.id} className="bento-pop snap-start shrink-0 w-[85%] sm:w-[320px]" style={delay(i * 70)}>
                  <Link href={`/approvals?app=${a.id}`} className="h-full block rounded-2xl bg-bg p-5 hover:-translate-y-1 hover:shadow-card-md transition-all">
                    <span className="flex items-center gap-3">
                      <span className={`bento-wiggle w-11 h-11 rounded-2xl font-display font-bold flex items-center justify-center shrink-0 ${["bg-leaf-100 text-brand", "bg-saffron-100 text-saffron-600", "bg-navy text-white"][i % 3]}`} aria-hidden="true">{a.startupName.charAt(0)}</span>
                      <span className="min-w-0">
                        <span className="block font-semibold text-navy truncate">{a.startupName}</span>
                        <span className="block text-xs text-muted truncate">{a.applicantName} · {a.industry}</span>
                      </span>
                    </span>
                    <span className="block mt-3"><StageBadge stage={a.stage as Stage} fastTracked={a.isFastTracked} /></span>
                    <span className="block mt-3 text-sm text-secondary leading-relaxed line-clamp-2">{a.idea}</span>
                  </Link>
                </li>
              ))}
            </Carousel>
          ) : <p className="text-sm text-muted">No applications yet.</p>}
        </Panel>

        {/* ─── Ask AI ─── */}
        <BentoTile tilt={false} delay={120} className="md:col-span-6 xl:col-span-12 rounded-3xl bg-white p-5 shadow-card">
          <AiAskBox suggestions={["What is waiting on me today?", "How many applications are at each stage?", "Show agri startups at MVP stage", "Which startups work on SDG 3?"]} />
        </BentoTile>
      </div>
    </DashboardFx>
  );
}
