"use client";
// Office to-dos beside the dashboard: a sticky side panel on wide screens, a collapsible
// "To do" button on phones. Each row links to the page where the work is done.
import { useState } from "react";
import Link from "next/link";
import type { Card } from "@/components/DashboardTasks";

export default function TaskMenu({ items }: { items: Card[] }) {
  const [open, setOpen] = useState(false);
  const pending = items.filter((i) => Number(i.value) > 0);
  const total = pending.reduce((n, i) => n + Number(i.value), 0);

  return (
    <aside aria-label="To do" className="mb-6 lg:mb-0 lg:w-72 lg:flex-shrink-0 lg:sticky lg:top-24 lg:self-start">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="task-menu"
        className="lg:hidden w-full flex items-center justify-between bg-white border border-border rounded-2xl px-4 py-3 shadow-card font-body font-semibold text-navy">
        <span>To do {total > 0 && <span className="ml-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs tabular-nums">{total}</span>}</span>
        <svg aria-hidden="true" viewBox="0 0 20 20" className={`w-4 h-4 text-muted transition-transform ${open ? "rotate-180" : ""}`}><path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <nav id="task-menu" className={`${open ? "block mt-2" : "hidden"} lg:block bg-white border border-border rounded-2xl shadow-card overflow-hidden`}>
        <p className="hidden lg:flex items-center justify-between px-4 py-3 border-b border-border font-body font-bold text-navy">
          To do {total > 0 && <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs tabular-nums">{total}</span>}
        </p>
        {pending.length === 0 ? (
          <p className="px-4 py-4 text-sm font-body text-muted">Nothing waiting on you. 🎉</p>
        ) : (
          <ul className="divide-y divide-border">
            {pending.map((i) => (
              <li key={i.title}>
                <Link href={i.href} className="flex items-center gap-3 px-4 py-3 hover:bg-bg focus-visible:bg-bg">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-body text-navy leading-snug">{i.title}</span>
                    {i.note && <span className={`block text-xs font-body mt-0.5 ${i.urgent ? "text-amber-800" : "text-muted"}`}>{i.note}</span>}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-mono tabular-nums ${i.urgent ? "bg-amber-100 text-amber-800" : "bg-bg text-secondary border border-border"}`}>{i.value}</span>
                  <span aria-hidden="true" className="text-muted">›</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </nav>
    </aside>
  );
}
