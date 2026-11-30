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

/** Tell the top bar how many messages are unread (the chat dock and the Messages page both load threads). */
export const UNREAD_EVENT = "cimp:unread-messages";
export function announceUnread(threads: { unread: number }[]) {
  window.dispatchEvent(new CustomEvent(UNREAD_EVENT, { detail: threads.reduce((n, t) => n + t.unread, 0) }));
}
