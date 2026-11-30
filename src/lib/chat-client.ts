// Browser helpers shared by the chat dock and the Messages page. The office team channel has many
// readers, so each browser remembers when it last read it and the server counts what came after.
const TEAM_SEEN = "cimp.teamChatSeen";

export function teamSeen(): string {
  try { return localStorage.getItem(TEAM_SEEN) ?? new Date(0).toISOString(); } catch { return new Date(0).toISOString(); }
}

export function markTeamSeen() {
  try { localStorage.setItem(TEAM_SEEN, new Date().toISOString()); } catch {}
}

/** Thread list URL, with the team channel's last-read time so its unread count is right. */
export const threadsUrl = () => `/api/chat/threads?teamSince=${encodeURIComponent(teamSeen())}`;
