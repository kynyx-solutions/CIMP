"use client";
// Dashboard figures as BoardUI Stat Cards. Server components pass icon names (strings), since
// components cannot cross from server to client; this maps them to Remix icons.
import {
  RiBriefcase4Line, RiCheckboxCircleLine, RiCloseCircleLine, RiEditBoxLine, RiFlashlightLine,
  RiGroupLine, RiInboxLine, RiRocket2Line, RiSearchEyeLine, RiShieldCheckLine, RiStackLine,
  RiTeamLine, RiUserStarLine, RiFileList3Line,
} from "@remixicon/react";
import { StatCards, type StatCardsVariant, type StatTone } from "@/components/application/dashboard/stat-cards";
import CountUp from "@/components/CountUp";

const ICONS = {
  rocket: RiRocket2Line, mentors: RiUserStarLine, briefcase: RiBriefcase4Line, team: RiTeamLine,
  stack: RiStackLine, inbox: RiInboxLine, search: RiSearchEyeLine, signature: RiEditBoxLine,
  shield: RiShieldCheckLine, approved: RiCheckboxCircleLine, changes: RiFileList3Line,
  rejected: RiCloseCircleLine, fast: RiFlashlightLine, people: RiGroupLine,
} as const;

export type KpiIcon = keyof typeof ICONS;
export type Kpi = { label: string; value: string; icon: KpiIcon; href?: string; tone?: StatTone; caption?: string; hint?: string };

export default function KpiCards({ items, variant = "plain", columns = 4, className }: { items: Kpi[]; variant?: StatCardsVariant; columns?: 1 | 2 | 4; className?: string }) {
  return (
    // White cards with the portal's soft shadow, so they stand out on the page background
    <StatCards variant={variant} columns={columns}
      className={`[--color-background-secondary-default:#ffffff] [&_section]:shadow-card ${className ?? ""}`}
      stats={items.map((k) => ({ ...k, icon: ICONS[k.icon], display: <CountUp value={k.value} /> }))} />
  );
}
