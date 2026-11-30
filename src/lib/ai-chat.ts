// AI assistant chat (server-only). Every signed-in user can ask about the portal and their own
// work; the model looks things up only through the tools below, which apply the same access
// rules as the rest of the portal. Contact details are removed from everything sent to the model.
import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "@/lib/prisma";
import { AI_MODEL, anthropic, record, redact } from "@/lib/ai";
import { getContent } from "@/lib/content";
import { APPROVAL_RANK, PIPELINE, ROLE_LABELS, STAGES, canViewApplicants, isOfficeRole, stageEnteredAt, daysSince, type Stage } from "@/lib/workflow";
import { SDG_GOALS, SECTORS, STAGES as STARTUP_STAGES, sectorOf, stageOf } from "@/lib/portfolio";
import { founderCards, officeCards } from "@/components/DashboardTasks";

export type ChatUser = { userId: string; name: string; role: string };
export type ChatTurn = { role: "user" | "assistant"; content: string };

const MAX_TOOL_ROUNDS = 5;
const json = (v: unknown) => redact(JSON.stringify(v));

// The portal, as each role sees it. Kept stable so the prompt prefix caches.
const PORTAL_GUIDE = `You are the CIMP-BIIF portal assistant, inside the incubation portal of CIMP Business Incubation and Innovation Foundation, Patna (Bihar).

How the portal works:
- Startups apply at /apply. Applications pass four review stages: Executive Review → Due Diligence (Incubation Manager) → Senior Manager approval with signature → CEO final approval with signature. Reviewers can send an application back for changes or reject it with a reason; the CEO can fast-track. Founders follow progress on /dashboard and get an email at every decision.
- Approved startups file quarterly progress reports at /qpr, request mentors at /connect, meet mentors through /mentorship sessions and document requests, and can pitch to investors (/invest).
- Mentors and investors use /mentor (profile, requests) and /invest. The office reviews mentor and investor profiles on /network.
- Office pages: /approvals (applications), /network, /qpr (progress reports), /invest (investment proposals), /finance (requests: Accounts verifies, Senior Manager approves, CEO approves above ₹1,00,000, Accounts pays), /hr (leave and attendance), /crm (partners), /social (social media calendar), /reports (Excel exports), /broadcast (group notifications), /posts (blog), /staff (team, CEO only), /admin (CEO and Admin IT).
- Everyone: /messages and the chat button for conversations, /profile (including the virtual ID card), /settings, and the public startup directory at /startups (filter by sector, stage and UN SDG).

How to answer:
- Answer in the language the user writes in (English, Hindi or Hinglish). Keep answers short: a few sentences or a short list. Use plain text, no tables or headings; replies may be read aloud.
- Use the tools for any number, name or status. Never guess figures. If a tool says the user cannot see something, say so plainly.
- Point to the page where the user can act, by its path, e.g. "open /approvals".
- You give information and guidance only. You cannot approve, send, change or delete anything; tell the user which page to use.
- Never reveal contact details, documents or anything a tool did not return.`;

const TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    name: "portal_summary",
    description: "Live figures for this user's role: for the office, the review pipeline and the reported ecosystem figures; for a founder, their application's stage and next step; for a mentor, their profile status and connections.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
    strict: true,
  },
  {
    name: "my_tasks",
    description: "The user's current to-do list (what is waiting on them), with the page to open for each.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
    strict: true,
  },
  {
    name: "search_startups",
    description: "Search the public startup directory. All filters are optional; returns up to 15 startups with sector, stage, UN SDG goals and a one-line brief, plus the total that matched.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Words to find in the name or brief; empty for all" },
        sector: { type: "string", enum: ["", ...SECTORS] },
        stage: { type: "string", enum: ["", ...STARTUP_STAGES] },
        sdg: { type: "integer", description: "UN SDG goal number 1-17, or 0 for any" },
      },
      required: ["query", "sector", "stage", "sdg"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    name: "find_application",
    description: "Office only: look up applications by startup or founder name and return their stage, sector, city, idea and days waiting. Returns nothing for users who cannot view applications.",
    input_schema: {
      type: "object",
      properties: { name: { type: "string", description: "Part of the startup or founder name" } },
      required: ["name"],
      additionalProperties: false,
    },
    strict: true,
  },
];

async function portalSummary(user: ChatUser) {
  if (canViewApplicants(user.role)) {
    const [byStage, { ecosystem: e }, directory] = await Promise.all([
      prisma.application.groupBy({ by: ["stage"], _count: { _all: true } }),
      getContent(),
      prisma.portfolioStartup.count({ where: { isPublic: true } }),
    ]);
    const counts = Object.fromEntries(byStage.map((s) => [STAGES[s.stage as Stage]?.label ?? s.stage, s._count._all]));
    return {
      role: ROLE_LABELS[user.role], applicationsByStage: counts, myApprovalRank: APPROVAL_RANK[user.role] ?? 0,
      reviewOrder: PIPELINE.map((s) => STAGES[s].label), startupsInDirectory: directory,
      reportedFigures: { period: e.period, incubated: e.incubated, mentors: e.mentors, directJobs: e.directJobs, indirectJobs: e.indirectJobs, totalTurnover: e.totalTurnover, stages: e.stages, sectors: e.sectors },
    };
  }
  if (user.role === "incubatee") {
    const apps = await prisma.application.findMany({
      where: { userId: user.userId }, orderBy: { createdAt: "desc" },
      select: { startupName: true, stage: true, status: true, changeRequest: true, rejectionReason: true, createdAt: true, isPublic: true, steps: { select: { at: true }, orderBy: { at: "asc" } } },
    });
    if (!apps.length) return { role: "Founder", application: null, next: "No application yet: start one at /apply." };
    return {
      role: "Founder",
      applications: apps.map((a) => ({
        startup: a.startupName, stage: STAGES[a.stage as Stage]?.label ?? a.stage, status: a.status,
        waitingOn: STAGES[a.stage as Stage]?.waitingOn ?? null, daysInStage: daysSince(stageEnteredAt(a)),
        changesRequested: a.stage === "returned" ? a.changeRequest : null, rejectionReason: a.rejectionReason,
        inPublicDirectory: a.isPublic,
      })),
    };
  }
  if (user.role === "mentor") {
    const [profile, conns] = await Promise.all([
      prisma.mentorProfile.findUnique({ where: { userId: user.userId }, select: { status: true, investorStatus: true, headline: true } }),
      prisma.connection.groupBy({ by: ["status"], where: { mentorId: user.userId }, _count: { _all: true } }),
    ]);
    return { role: "Mentor", profile, connectionsByStatus: Object.fromEntries(conns.map((c) => [c.status, c._count._all])) };
  }
  return { role: ROLE_LABELS[user.role] ?? user.role, note: "This role works in its own areas; applicant data is not available to it." };
}

async function myTasks(user: ChatUser) {
  if (isOfficeRole(user.role)) {
    const items = await officeCards(user);
    return items.filter((c) => Number(c.value) > 0).map(({ title, value, href, note }) => ({ task: title, count: value, page: href, note }));
  }
  if (user.role === "incubatee") {
    const { cards, sessions } = await founderCards(user);
    return { tasks: cards.map(({ title, value, href, note }) => ({ task: title, status: value, page: href, note })), upcomingMentorSessions: sessions.map((s) => ({ with: s.mentor, at: s.at.toISOString(), page: `/mentorship/${s.connectionId}` })) };
  }
  return { tasks: [], note: "Open /mentor for requests and sessions." };
}

async function searchStartups(input: { query?: string; sector?: string; stage?: string; sdg?: number }) {
  const q = (input.query ?? "").trim().toLowerCase().slice(0, 80);
  const [portfolio, apps] = await Promise.all([
    prisma.portfolioStartup.findMany({ where: { isPublic: true }, select: { name: true, brief: true, sector: true, stage: true, sdgs: true } }),
    prisma.application.findMany({ where: { isPublic: true, status: "approved" }, select: { startupName: true, idea: true, industry: true, ventureStage: true } }),
  ]);
  const all = [
    ...portfolio.map((p) => ({ name: p.name, brief: p.brief, sector: p.sector, stage: p.stage, sdgs: p.sdgs })),
    ...apps.map((a) => ({ name: a.startupName, brief: a.idea, sector: sectorOf(a.industry), stage: stageOf(a.ventureStage) ?? "", sdgs: [] as number[] })),
  ];
  const hits = all.filter((s) =>
    (!q || `${s.name} ${s.brief}`.toLowerCase().includes(q)) &&
    (!input.sector || s.sector === input.sector) &&
    (!input.stage || s.stage === input.stage) &&
    (!input.sdg || s.sdgs.includes(input.sdg)));
  return {
    total: hits.length,
    startups: hits.slice(0, 15).map((s) => ({ ...s, brief: s.brief.slice(0, 160), sdgs: s.sdgs.map((g) => `SDG ${g} ${SDG_GOALS[g]}`) })),
    page: "/startups",
  };
}

async function findApplication(user: ChatUser, name: string) {
  if (!canViewApplicants(user.role)) return { error: "This role cannot view applications." };
  const q = name.trim().slice(0, 80);
  if (!q) return { error: "Give part of a startup or founder name." };
  const rows = await prisma.application.findMany({
    where: { OR: [{ startupName: { contains: q, mode: "insensitive" } }, { applicantName: { contains: q, mode: "insensitive" } }] },
    take: 5, orderBy: { createdAt: "desc" },
    select: { id: true, startupName: true, applicantName: true, industry: true, city: true, state: true, idea: true, stage: true, status: true, isFastTracked: true, createdAt: true, steps: { select: { at: true }, orderBy: { at: "asc" } } },
  });
  return rows.map((a) => ({
    startup: a.startupName, founder: a.applicantName, sector: a.industry, place: [a.city, a.state].filter(Boolean).join(", "),
    idea: a.idea.slice(0, 200), stage: STAGES[a.stage as Stage]?.label ?? a.stage, status: a.status, fastTracked: a.isFastTracked,
    waitingOn: STAGES[a.stage as Stage]?.waitingOn ?? null, daysInStage: daysSince(stageEnteredAt(a)),
    submitted: a.createdAt.toISOString().slice(0, 10), page: `/approvals?app=${a.id}`,
  }));
}

export async function runTool(user: ChatUser, name: string, input: unknown): Promise<string> {
  const args = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  switch (name) {
    case "portal_summary": return json(await portalSummary(user));
    case "my_tasks": return json(await myTasks(user));
    case "search_startups": return json(await searchStartups({
      query: typeof args.query === "string" ? args.query : "", sector: typeof args.sector === "string" ? args.sector : "",
      stage: typeof args.stage === "string" ? args.stage : "", sdg: Number.isInteger(args.sdg) ? (args.sdg as number) : 0,
    }));
    case "find_application": return json(await findApplication(user, typeof args.name === "string" ? args.name : ""));
    default: return json({ error: `Unknown tool ${name}` });
  }
}

/** One assistant reply to the conversation so far. History is the visible text of earlier turns. */
export async function chatReply(user: ChatUser, history: ChatTurn[]): Promise<{ ok: true; reply: string } | { ok: false; error: string }> {
  const who = `The user is ${redact(user.name)}, signed in as ${ROLE_LABELS[user.role] ?? user.role}. Today is ${new Date().toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric" })}.`;
  const messages: Anthropic.Beta.BetaMessageParam[] = history.map((t) => ({ role: t.role, content: redact(t.content) }));
  let inputTokens = 0, outputTokens = 0;
  try {
    for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
      const res = await anthropic().beta.messages.create({
        model: AI_MODEL,
        max_tokens: 8000,
        // Stable guide first (cached), then who is asking
        system: [{ type: "text", text: PORTAL_GUIDE, cache_control: { type: "ephemeral" } }, { type: "text", text: who }],
        tools: TOOLS,
        output_config: { effort: "low" },
        // If a safety classifier declines, the API re-runs the request on a suitable model
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        messages,
      });
      inputTokens += res.usage.input_tokens;
      outputTokens += res.usage.output_tokens;
      if (res.stop_reason === "refusal") throw new Error("The assistant cannot help with that request.");
      if (res.stop_reason === "max_tokens") throw new Error("The answer was too long. Ask a narrower question.");

      const calls = res.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
      if (res.stop_reason !== "tool_use" || !calls.length) {
        const reply = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();
        await record({ feature: "chat", user }, inputTokens, outputTokens, "ok");
        return { ok: true, reply: reply || "Sorry, I have no answer for that." };
      }
      if (round === MAX_TOOL_ROUNDS) break;
      // Keep the full assistant turn (thinking and tool calls) and answer every call in one message
      messages.push({ role: "assistant", content: res.content });
      const results = await Promise.all(calls.map(async (c): Promise<Anthropic.Beta.BetaToolResultBlockParam> => {
        try { return { type: "tool_result", tool_use_id: c.id, content: await runTool(user, c.name, c.input) }; }
        catch { return { type: "tool_result", tool_use_id: c.id, content: "The lookup failed.", is_error: true }; }
      }));
      messages.push({ role: "user", content: results });
    }
    throw new Error("The question needed too many lookups. Ask something narrower.");
  } catch (err) {
    const message = err instanceof Anthropic.RateLimitError ? "The AI service is busy; try again in a minute."
      : err instanceof Anthropic.AuthenticationError ? "The AI key was rejected; Admin IT should check ANTHROPIC_API_KEY."
      : err instanceof Anthropic.APIError ? `AI service error (${err.status}).`
      : String((err as Error)?.message ?? err).slice(0, 200);
    await record({ feature: "chat", user }, inputTokens, outputTokens, "failed", message);
    return { ok: false, error: message };
  }
}
