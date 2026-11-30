// AI assistant chat for every signed-in user.
//   GET                                  → { available, reason }
//   POST { messages: [{ role, content }] } → { reply }   (the last message is the user's question)
// The conversation lives in the browser; each request sends the recent visible turns.
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import { aiUnavailable } from "@/lib/ai";
import { chatReply, type ChatTurn } from "@/lib/ai-chat";
import { audit } from "@/lib/audit";

export const maxDuration = 120;
const MAX_TURNS = 20, MAX_LEN = 2000;

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const reason = await aiUnavailable(user.userId);
  return NextResponse.json({ available: !reason, reason });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const raw: unknown[] = Array.isArray(body.messages) ? body.messages.slice(-MAX_TURNS) : [];
  const history: ChatTurn[] = raw.flatMap((m: any) =>
    (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && m.content.trim()
      ? [{ role: m.role, content: m.content.trim().slice(0, MAX_LEN) }] : []);
  // The conversation must start and end with the user
  while (history.length && history[0].role !== "user") history.shift();
  if (!history.length || history[history.length - 1].role !== "user")
    return NextResponse.json({ error: "Ask a question" }, { status: 400 });

  const unavailable = await aiUnavailable(user.userId);
  if (unavailable) return NextResponse.json({ error: unavailable }, { status: 503 });

  const result = await chatReply(user, history);
  // The audit trail records that the assistant was used, not what was asked
  await audit(req, user, "ai.chat", "ai", null, result.ok ? "Asked the AI assistant" : `AI assistant failed: ${result.error}`);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 502 });
  return NextResponse.json({ reply: result.reply });
}
