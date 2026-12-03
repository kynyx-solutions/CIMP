"use client";
// Signed-in app shell: a left sidebar with the role's pages (a drawer on phones) and a top bar with
// search, notifications and the profile menu, plus the chat dock (src/components/ChatDock.tsx).
// Rendered at the top of every signed-in page. The page content sits right of the icon-only sidebar
// (`body:has(#app-sidebar)` in globals.css); the sidebar opens over the page.
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { APPLICANT_MESSENGERS, APPLICANT_VIEWERS, OFFICE_ROLES, ROLE_LABELS } from "@/lib/workflow";
import ChatDock from "@/components/ChatDock";
import { UNREAD_EVENT } from "@/lib/chat-client";

// 24×24 outline icons (stroke paths)
const ICONS: Record<string, string> = {
  home: "M3 10.5 12 3l9 7.5M5 9v11h5v-6h4v6h5V9",
  apps: "M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1ZM6 6h12v14H6zM9 11h6M9 15h4",
  network: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2 20c0-3 3-5 6-5s6 2 6 5m2-5c3 0 6 2 6 5",
  chart: "M4 20V10m6 10V4m6 16v-8m4 8H2",
  chat: "M4 5h16v11H8l-4 4z M8 9h8M8 12h5",
  coin: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm3 6.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .9-3 2s1.3 1.7 3 2 3 .9 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6v2m0 8v2",
  megaphone: "M3 10v4h3l7 4V6L6 10zm13-1a3 3 0 0 1 0 6M19 6a7 7 0 0 1 0 12",
  handshake: "M2 11l5-5 4 2 3-2 5 5-7 7zm5-5 5 5m-3 3 2 2",
  people: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21c0-4 3-6 7-6s7 2 7 6m1-10a3 3 0 1 0 0-6m2 16c0-3-1-5-3-5.5",
  rocket: "M5 19c1-3 2-4 4-5m-4 5 5-1M14 4c3 0 6 3 6 6l-6 6-6-6zm1 4h.01M9 14l-3 1 1-3",
  doc: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  pen: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  team: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM5 21c0-4 3-6 7-6s7 2 7 6",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.5 7.5 0 0 0-2-1.2L14.5 3h-5l-.4 2.6a7.5 7.5 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.5 7.5 0 0 0 2 1.2l.4 2.6h5l.4-2.6a7.5 7.5 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z",
  grid: "M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z",
  compass: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm3.5 5.5-2 5-5 2 2-5z",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 5 5",
  bell: "M15 17h5l-1.4-1.4a2 2 0 0 1-.6-1.4V11a6 6 0 0 0-4-5.7V5a2 2 0 1 0-4 0v.3A6 6 0 0 0 6 11v3.2a2 2 0 0 1-.6 1.4L4 17h5m6 0v1a3 3 0 1 1-6 0v-1m6 0H9",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6 6 18",
  logout: "M16 16l4-4-4-4m4 4H9m4 8H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h7",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM5 21c0-4 3-6 7-6s7 2 7 6",
  chevron: "m6 9 6 6 6-6",
  collapse: "m11 17-5-5 5-5m7 10-5-5 5-5",
  globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9Z",
};

function Icon({ name, className = "w-5 h-5" }: { name: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

interface NavbarProps {
  user: { name: string; email: string; role: string; image?: string };
}

type NavLink = { href: string; label: string; icon: string; roles: string[]; group: "main" | "work" };

const ALL = ["incubatee", "mentor", ...OFFICE_ROLES];
const REPORTERS = ["executive", "manager", "sr_manager", "ceo", "admin_it"];
const OTHER_OFFICE = OFFICE_ROLES.filter((r) => r !== "accounts") as string[];

// Role-specific navigation (PRD): "main" pages first, then the role's other work areas
const LINKS: NavLink[] = [
  { href: "/dashboard", label: "Dashboard", icon: "home", roles: ["incubatee", ...OFFICE_ROLES], group: "main" },
  { href: "/mentor", label: "Mentor hub", icon: "compass", roles: ["mentor"], group: "main" },
  { href: "/apply", label: "Apply", icon: "doc", roles: ["incubatee"], group: "main" },
  { href: "/connect", label: "Find a mentor", icon: "network", roles: ["incubatee"], group: "main" },
  { href: "/approvals", label: "Applications", icon: "apps", roles: APPLICANT_VIEWERS, group: "main" },
  { href: "/network", label: "Network", icon: "network", roles: APPLICANT_VIEWERS, group: "main" },
  { href: "/qpr", label: "Progress", icon: "chart", roles: ["incubatee", ...APPLICANT_VIEWERS], group: "main" },
  { href: "/messages", label: "Messages", icon: "chat", roles: ["incubatee", "mentor", ...APPLICANT_MESSENGERS, "admin_it", "accounts", "social_media"], group: "main" },
  { href: "/invest", label: "Invest", icon: "rocket", roles: ["mentor"], group: "main" },
  { href: "/finance", label: "Finance", icon: "coin", roles: ["accounts"], group: "main" },
  { href: "/social", label: "Social media", icon: "megaphone", roles: ["social_media"], group: "main" },
  { href: "/finance", label: "Finance", icon: "coin", roles: OTHER_OFFICE, group: "work" },
  { href: "/crm", label: "Partners (CRM)", icon: "handshake", roles: REPORTERS, group: "work" },
  { href: "/hr", label: "HR", icon: "people", roles: OFFICE_ROLES as string[], group: "work" },
  { href: "/social", label: "Social media", icon: "megaphone", roles: ["admin_it", "ceo"], group: "work" },
  { href: "/invest", label: "Investor pitches", icon: "rocket", roles: ["incubatee"], group: "work" },
  { href: "/invest", label: "Investment proposals", icon: "rocket", roles: APPLICANT_VIEWERS, group: "work" },
  { href: "/reports", label: "Reports", icon: "chart", roles: REPORTERS, group: "work" },
  { href: "/broadcast", label: "Broadcast", icon: "megaphone", roles: ["executive", "manager", "ceo", "admin_it"], group: "work" },
  { href: "/posts", label: "Blog posts", icon: "pen", roles: ["staff", "admin_it"], group: "work" },
  { href: "/staff", label: "Team", icon: "team", roles: ["ceo"], group: "work" },
  { href: "/admin", label: "Admin", icon: "gear", roles: ["ceo", "admin_it"], group: "work" },
  { href: "/startups", label: "Startup directory", icon: "grid", roles: ALL, group: "work" },
];

/** Small count badge on a top-bar icon: "1"…"99+", with a soft pulse while there is something new. */
function CountBadge({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="absolute -top-0.5 -right-0.5 flex" aria-hidden="true">
      <span className="absolute inset-0 rounded-full bg-saffron-500 opacity-50 hero-ping" />
      <span className="relative min-w-[18px] h-[18px] px-1 rounded-full bg-saffron-500 border-2 border-white text-white text-[10px] font-bold leading-none flex items-center justify-center tabular-nums">
        {n > 99 ? "99+" : n}
      </span>
    </span>
  );
}

function Avatar({ name, image, className = "w-9 h-9" }: { name: string; image?: string; className?: string }) {
  if (image) {
    // Google profile photo: an external URL, not worth the image optimiser
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={image} alt="" className={`${className} rounded-full object-cover border-2 border-white shadow-sm`} />;
  }
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  return (
    <span aria-hidden="true" className={`${className} rounded-full bg-brand text-white font-display font-bold text-sm flex items-center justify-center border-2 border-white shadow-sm`}>
      {initials || "?"}
    </span>
  );
}

function SideNav({ links, pathname, onNavigate, compact = false }: { links: NavLink[]; pathname: string; onNavigate?: () => void; compact?: boolean }) {
  const isActive = (href: string) => pathname === href || (href !== "/dashboard" && pathname.startsWith(href + "/"));
  const section = (title: string, items: NavLink[]) => items.length > 0 && (
    <div className="mt-6 first:mt-0">
      {compact
        ? <p className="mx-auto mb-2 w-8 border-t border-border" aria-hidden="true" />
        : <p className="px-4 mb-2 text-[11px] font-mono font-semibold uppercase tracking-wider text-faint whitespace-nowrap">{title}</p>}
      <ul className="space-y-1">
        {items.map((l) => {
          const active = isActive(l.href);
          return (
            <li key={l.href + l.label}>
              <Link href={l.href} onClick={onNavigate} aria-current={active ? "page" : undefined} title={compact ? l.label : undefined}
                className={`group flex items-center gap-3 py-2.5 rounded-xl text-sm font-body transition-all duration-200 ${compact ? "justify-center px-0 w-12 mx-auto" : "px-4"} ${
                  active ? "bg-leaf-50 text-brand font-semibold shadow-[0_6px_16px_-8px_rgba(63,122,22,0.45)]" : `text-secondary hover:bg-bg hover:text-navy ${compact ? "" : "hover:translate-x-0.5"}`}`}>
                <Icon name={l.icon} className={`w-5 h-5 flex-shrink-0 transition-colors ${active ? "text-brand" : "text-muted group-hover:text-brand"}`} />
                <span className={compact ? "sr-only" : "truncate whitespace-nowrap"}>{l.label}</span>
                {active && !compact && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-brand" aria-hidden="true" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
  return (
    <nav aria-label="Portal" className={`flex-1 overflow-y-auto overflow-x-hidden py-4 ${compact ? "px-2" : "px-3"}`}>
      {section("Overview", links.filter((l) => l.group === "main"))}
      {section("Workspace", links.filter((l) => l.group === "work"))}
    </nav>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/dashboard" aria-label="CIMP-BIIF dashboard" className={`flex items-center gap-3 h-20 flex-shrink-0 ${compact ? "justify-center px-2" : "px-6"}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/cimp-biif-logo.jpg" alt="" className="h-11 w-auto rounded-md" />
      <span className={compact ? "sr-only" : "whitespace-nowrap"}>
        <span className="block font-display text-lg font-bold text-navy leading-tight">CIMP-BIIF</span>
        <span className="block text-[11px] font-body text-muted leading-tight">Incubation portal</span>
      </span>
    </Link>
  );
}

// Link to the public website: a card where the screen is tall enough, a single row otherwise
function SiteCard({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <div className="flex-shrink-0 border-t border-border py-3">
        <Link href="/" title="Public website" className="group flex items-center justify-center w-12 mx-auto py-2.5 rounded-xl text-muted hover:bg-bg hover:text-brand">
          <Icon name="globe" className="w-5 h-5" /><span className="sr-only">Public website</span>
        </Link>
      </div>
    );
  }
  return (
    <div className="flex-shrink-0 border-t border-border">
      <div className="hidden [@media(min-height:940px)]:block m-4 rounded-2xl p-4 text-white bg-gradient-to-br from-leaf-600 to-navy relative overflow-hidden">
        <span aria-hidden="true" className="absolute -right-6 -bottom-6 w-24 h-24 rounded-full bg-white/10" />
        <span aria-hidden="true" className="absolute right-3 top-3 w-10 h-10 rounded-full bg-brand-2/30" />
        <p className="relative font-display font-bold leading-snug">Public website</p>
        <p className="relative text-xs text-white/80 mt-1">Directory, programmes and how to apply.</p>
        <Link href="/" className="relative mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-brand text-xs font-semibold hover:bg-leaf-50">
          <Icon name="globe" className="w-4 h-4" /> Open site
        </Link>
      </div>
      <Link href="/" className="[@media(min-height:940px)]:hidden flex items-center gap-3 mx-3 my-3 px-4 py-2.5 rounded-xl text-sm font-body text-secondary hover:bg-bg hover:text-brand">
        <Icon name="globe" className="w-5 h-5 text-muted" /> Public website
      </Link>
    </div>
  );
}

export default function Navbar({ user }: NavbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [notifCount, setNotifCount] = useState(0);
  // Unread messages, reported by the chat dock or the Messages page whenever they load conversations
  const [msgCount, setMsgCount] = useState(0);
  useEffect(() => {
    const onUnread = (e: Event) => setMsgCount(Number((e as CustomEvent).detail) || 0);
    window.addEventListener(UNREAD_EVENT, onUnread);
    return () => window.removeEventListener(UNREAD_EVENT, onUnread);
  }, []);
  const [notifs, setNotifs] = useState<any[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [drawer, setDrawer] = useState(false);
  // Wide screens: the sidebar shows icons only. It opens with names while the pointer is over it (or
  // keyboard focus is inside it), or from the top-bar menu button; the « button closes it again.
  const [open, setOpen] = useState(false);
  const openTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false); // after «, stay closed until the pointer leaves the sidebar
  const sidebarRef = useRef<HTMLElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const hoverOpen = () => { if (held.current) return; clearTimeout(openTimer.current); openTimer.current = setTimeout(() => setOpen(true), 120); };
  const hoverClose = () => { clearTimeout(openTimer.current); held.current = false; setOpen(false); };
  const collapse = () => { clearTimeout(openTimer.current); held.current = true; setOpen(false); (document.activeElement as HTMLElement | null)?.blur(); };
  useEffect(() => () => clearTimeout(openTimer.current), []);
  useEffect(() => { setOpen(false); }, [pathname]);
  // An earlier version could pin the sidebar open; forget that setting
  useEffect(() => { try { localStorage.removeItem("cimp.sidebar"); } catch {} }, []);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on an outside click, and everything on Escape
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setShowNotifs(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setShowProfile(false);
      if (!sidebarRef.current?.contains(e.target as Node) && !menuBtnRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") { setShowNotifs(false); setShowProfile(false); setDrawer(false); setOpen(false); }
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => { document.removeEventListener("mousedown", handleClick); document.removeEventListener("keydown", handleKey); };
  }, []);

  useEffect(() => {
    fetchNotifs();
    const interval = setInterval(fetchNotifs, 30000);
    return () => clearInterval(interval);
  }, []);

  // The drawer closes when the page changes
  useEffect(() => { setDrawer(false); }, [pathname]);

  async function fetchNotifs() {
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) return;
      const data = await res.json();
      setNotifCount(data.unreadCount || 0);
      setNotifs(data.notifications || []);
    } catch {}
  }

  async function markAllRead() {
    await fetch("/api/notifications", { method: "PATCH" });
    setNotifCount(0);
    setNotifs((prev) => prev.map((n) => ({ ...n, read: true })));
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  const links = LINKS.filter((l) => l.roles.includes(user.role));
  const searchesApplications = APPLICANT_VIEWERS.includes(user.role);

  // Search: applications for the office, the startup directory for everyone else
  function search(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
    if (!q) return;
    const base = searchesApplications ? "/approvals" : "/startups";
    const url = `${base}?q=${encodeURIComponent(q)}`;
    // The applications page reads ?q= when it opens, so reload it if it is already open
    if (pathname === base && base === "/approvals") window.location.assign(url);
    else router.push(url);
  }

  return (
    <>
      {/* Sidebar (wide screens) */}
      <aside id="app-sidebar" ref={sidebarRef} onMouseEnter={hoverOpen} onMouseLeave={hoverClose}
        onFocus={(e) => { if (!held.current && e.target instanceof HTMLElement && e.target.matches(":focus-visible")) setOpen(true); }}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}
        className={`hidden lg:flex fixed inset-y-0 left-0 flex-col bg-white border-r border-border overflow-hidden transition-[width,box-shadow] duration-200 ease-out ${
          open ? "w-64 z-[60] shadow-card-lg" : "w-[76px] z-40"}`}>
        <div className="relative flex-shrink-0">
          <Brand compact={!open} />
          {open && (
            <button type="button" onClick={collapse} aria-label="Show icons only" title="Show icons only"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:bg-bg hover:text-brand transition-colors">
              <Icon name="collapse" className="w-5 h-5" />
            </button>
          )}
        </div>
        <SideNav links={links} pathname={pathname} compact={!open} />
        <SiteCard compact={!open} />
      </aside>

      {/* Drawer (phones and tablets) */}
      {drawer && (
        <div className="lg:hidden fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Menu">
          <button aria-label="Close menu" onClick={() => setDrawer(false)} className="absolute inset-0 bg-navy/40 backdrop-blur-sm animate-fade-in" />
          <div className="drawer-in absolute inset-y-0 left-0 w-72 max-w-[85%] bg-white flex flex-col shadow-card-lg">
            <div className="flex items-center justify-between pr-3">
              <Brand />
              <button onClick={() => setDrawer(false)} aria-label="Close menu" className="p-2 rounded-lg hover:bg-bg text-secondary"><Icon name="close" /></button>
            </div>
            <SideNav links={links} pathname={pathname} onNavigate={() => setDrawer(false)} />
            <SiteCard />
          </div>
        </div>
      )}

      {/* Top bar */}
      <header className="sticky top-0 z-50 h-16 bg-white/85 backdrop-blur-lg border-b border-border">
        <div className="h-full px-4 sm:px-6 flex items-center gap-3">
          <button onClick={() => setDrawer(true)} aria-label="Open menu" aria-expanded={drawer}
            className="lg:hidden p-2 rounded-lg hover:bg-bg text-secondary"><Icon name="menu" /></button>
          <button ref={menuBtnRef} onClick={() => (open ? collapse() : (held.current = false, setOpen(true)))} aria-label={open ? "Show icons only" : "Show menu names"} aria-expanded={open} aria-controls="app-sidebar"
            title={open ? "Show icons only" : "Show menu names"}
            className="hidden lg:inline-flex p-2 rounded-lg hover:bg-bg text-secondary hover:text-brand transition-colors"><Icon name="menu" /></button>
          <Link href="/dashboard" className="lg:hidden font-display font-bold text-navy">CIMP-BIIF</Link>

          <form onSubmit={search} role="search" className="hidden md:flex items-center flex-1 max-w-md">
            <label className="relative w-full">
              <span className="sr-only">{searchesApplications ? "Search applications" : "Search startups"}</span>
              <Icon name="search" className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-brand" />
              <input name="q" type="search" placeholder={searchesApplications ? "Search applications, founders, sectors…" : "Search startups…"}
                className="w-full pl-11 pr-4 py-2.5 rounded-xl bg-bg border border-transparent text-sm font-body text-navy placeholder:text-faint focus:outline-none focus:bg-white focus:border-brand-2 focus:shadow-blue transition" />
            </label>
          </form>

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {links.some((l) => l.href === "/messages") && (
              <Link href="/messages" aria-label={`Messages${msgCount ? ` (${msgCount} unread)` : ""}`} title={msgCount ? `${msgCount} unread message${msgCount === 1 ? "" : "s"}` : "Messages"}
                className={`relative p-2.5 rounded-xl transition-colors ${pathname === "/messages" ? "bg-leaf-50 text-brand" : "text-secondary hover:bg-bg hover:text-brand"}`}>
                <Icon name="chat" />
                <CountBadge n={msgCount} />
              </Link>
            )}

            {/* Notifications */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => { setShowNotifs(!showNotifs); if (!showNotifs && notifCount > 0) markAllRead(); }}
                aria-label={`Notifications${notifCount ? ` (${notifCount} unread)` : ""}`} aria-expanded={showNotifs}
                className="relative p-2.5 rounded-xl text-secondary hover:bg-bg hover:text-brand transition-colors"
              >
                <Icon name="bell" />
                <CountBadge n={notifCount} />
              </button>
              {showNotifs && (
                <div className="absolute right-0 top-12 w-80 max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-card-lg border border-border overflow-hidden animate-fade-in">
                  <div className="px-4 py-3 border-b border-border flex justify-between items-center">
                    <span className="text-xs font-bold text-muted uppercase tracking-wider">Notifications</span>
                    {notifCount > 0 && <button onClick={markAllRead} className="text-xs text-brand font-semibold">Mark all read</button>}
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {notifs.length === 0 ? (
                      <div className="text-center py-8 text-muted text-sm font-body">No new notifications</div>
                    ) : notifs.map((n: any) => (
                      <div key={n._id} className={`px-4 py-3 border-b border-border last:border-0 ${!n.read ? "bg-leaf-50/50" : ""}`}>
                        <p className={`text-sm font-body ${n.read ? "text-secondary" : "text-navy font-semibold"}`}>{n.title}</p>
                        <p className="text-xs text-muted mt-0.5 line-clamp-2 font-body">{n.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="h-8 w-px bg-border mx-1 hidden sm:block" />

            {/* Profile */}
            <div className="relative" ref={profileRef}>
              <button onClick={() => setShowProfile(!showProfile)} aria-expanded={showProfile} aria-haspopup="menu"
                className="flex items-center gap-3 pl-2 pr-1.5 py-1 rounded-xl hover:bg-bg transition-colors">
                <span className="text-right hidden sm:block">
                  <span className="block text-sm font-bold text-navy leading-tight">{user.name.split(" ")[0]}</span>
                  <span className="block text-[11px] text-muted font-body leading-tight">{ROLE_LABELS[user.role] ?? user.role}</span>
                </span>
                <span className="relative">
                  <Avatar name={user.name} image={user.image} />
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-brand-2 border-2 border-white rounded-full" aria-hidden="true" />
                </span>
                <Icon name="chevron" className={`w-4 h-4 text-muted transition-transform ${showProfile ? "rotate-180" : ""}`} />
              </button>
              {showProfile && (
                <div role="menu" className="absolute right-0 top-14 w-60 bg-white rounded-2xl shadow-card-lg border border-border overflow-hidden animate-fade-in z-50">
                  <div className="px-4 py-3 border-b border-border flex items-center gap-3">
                    <Avatar name={user.name} image={user.image} className="w-10 h-10" />
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-navy truncate">{user.name}</span>
                      <span className="block text-xs text-muted truncate">{user.email}</span>
                    </span>
                  </div>
                  <div className="py-1">
                    <Link href="/profile" role="menuitem" className="flex items-center gap-2.5 px-4 py-2 text-sm text-secondary hover:bg-bg hover:text-brand"><Icon name="user" className="w-4 h-4" /> Your profile</Link>
                    <Link href="/settings" role="menuitem" className="flex items-center gap-2.5 px-4 py-2 text-sm text-secondary hover:bg-bg hover:text-brand"><Icon name="gear" className="w-4 h-4" /> Settings</Link>
                  </div>
                  <div className="border-t border-border py-1">
                    <button onClick={handleLogout} role="menuitem" className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-red-600 hover:bg-red-50">
                      <Icon name="logout" className="w-4 h-4" /> Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Chat on every signed-in page */}
      <ChatDock role={user.role} />
    </>
  );
}
