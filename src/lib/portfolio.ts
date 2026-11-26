// Incubated-startup portfolio: sectors, stages and UN SDGs. Shared by client and server.
// Portfolio startups come from CIMP-BIIF's incubation records (IMS) via scripts/import-portfolio.js;
// startups that applied through the portal are mapped onto the same sectors.

/** The eight sector groups CIMP-BIIF reports on (ecosystem slides, May 2024 onwards). */
export const SECTORS = [
  "Agriculture & Food",
  "IT, AI & SaaS",
  "Education & Skills",
  "Health & Pharma",
  "Services & Business Support",
  "Manufacturing & Consumer Products",
  "E-commerce & Consumer",
  "Others",
] as const;
export type Sector = (typeof SECTORS)[number];

// Recorded idea categories (IMS) and portal industries → sector group. Unlisted → Others.
const SECTOR_OF: Record<string, Sector> = {
  // IMS categories
  "Agri-FinTech": "Agriculture & Food", AgriTech: "Agriculture & Food", AgriTrade: "Agriculture & Food",
  "Agriculture & Food Processing": "Agriculture & Food", "Food Processing": "Agriculture & Food", FoodTech: "Agriculture & Food",
  "AI & Creative Marketplace": "IT, AI & SaaS", "SaaS & RetailTech": "IT, AI & SaaS", "HR Tech": "IT, AI & SaaS",
  "HR Tech & AI": "IT, AI & SaaS", FinTech: "IT, AI & SaaS", PropTech: "IT, AI & SaaS", ConstructionTech: "IT, AI & SaaS",
  "SportsTech & AI": "IT, AI & SaaS", MediaTech: "IT, AI & SaaS",
  EdTech: "Education & Skills", "EdTech & AI": "Education & Skills", "EdTech & Career Guidance": "Education & Skills",
  "Robotics & STEM Education": "Education & Skills",
  HealthTech: "Health & Pharma", "HealthTech & AI": "Health & Pharma", "HealthTech & Pharma": "Health & Pharma",
  MedTech: "Health & Pharma", "Cosmetics & Wellness": "Health & Pharma", "Sustainable Wellness": "Health & Pharma",
  "Business & Compliance Services": "Services & Business Support", "Business Services": "Services & Business Support",
  "HR Services": "Services & Business Support", "Home Services": "Services & Business Support",
  "Electronics Services": "Services & Business Support", "Creative Services": "Services & Business Support",
  "Media & Content": "Services & Business Support",
  "Leather Manufacturing": "Manufacturing & Consumer Products", ManufacturingTech: "Manufacturing & Consumer Products",
  "Sustainable Manufacturing": "Manufacturing & Consumer Products", Handicrafts: "Manufacturing & Consumer Products",
  "Textiles & Upcycling": "Manufacturing & Consumer Products",
  "E-commerce": "E-commerce & Consumer", "Art & E-commerce": "E-commerce & Consumer",
  "Handloom & E-commerce": "E-commerce & Consumer", "Sustainable E-commerce": "E-commerce & Consumer",
  // Portal application industries (src/lib/application-fields.ts)
  SaaS: "IT, AI & SaaS", "AI/ML": "IT, AI & SaaS", DeepTech: "IT, AI & SaaS",
  "E-Commerce": "E-commerce & Consumer", "ESDM / Hardware": "Manufacturing & Consumer Products",
};

export function sectorOf(category: string | null | undefined): Sector {
  return (category && SECTOR_OF[category.trim()]) || "Others";
}

/** Startup stages in reporting order. */
export const STAGES = ["Idea", "POC", "MVP", "Scale"] as const;

// IMS stages and portal stages → reporting stage
const STAGE_OF: Record<string, (typeof STAGES)[number]> = {
  Idea: "Idea", IDEA: "Idea", "POC / Prototype": "POC", POC: "POC", Prototype: "POC",
  MVP: "MVP", Scaling: "Scale", Scale: "Scale", "Early revenue": "Scale", Growth: "Scale",
};
export function stageOf(stage: string | null | undefined) {
  return (stage && STAGE_OF[stage.trim()]) || null;
}

/** The 17 UN Sustainable Development Goals, numbered 1–17. */
export const SDG_GOALS: Record<number, string> = {
  1: "No Poverty", 2: "Zero Hunger", 3: "Good Health and Well-being", 4: "Quality Education", 5: "Gender Equality",
  6: "Clean Water and Sanitation", 7: "Affordable and Clean Energy", 8: "Decent Work and Economic Growth",
  9: "Industry, Innovation and Infrastructure", 10: "Reduced Inequalities", 11: "Sustainable Cities and Communities",
  12: "Responsible Consumption and Production", 13: "Climate Action", 14: "Life Below Water", 15: "Life on Land",
  16: "Peace, Justice and Strong Institutions", 17: "Partnerships for the Goals",
};

/** "11, 9" → [11, 9] (valid goal numbers only, no repeats). */
export function parseSdgs(v: unknown): number[] {
  const nums = String(v ?? "").split(/[^0-9]+/).filter(Boolean).map(Number);
  return Array.from(new Set(nums.filter((n) => n >= 1 && n <= 17)));
}
