// Import incubated startups from an IMS export (Excel) into the startup directory.
//
//   npm run import-portfolio -- <file.xlsx> [--dry-run] [--hidden]
//
// Reads the first sheet with these columns (header row 1): Startup ID, Startup Name,
// Founder / Primary Applicant, Email, Idea Category, Stage, Programme, Startup Brief,
// Suggested SDG IDs, Website. Rows are matched on Startup ID, so running it again updates
// them. --hidden imports the startups without listing them publicly.
import "dotenv/config";
import { PrismaClient, type Prisma } from "@prisma/client";
import { parseSdgs, sectorOf, stageOf } from "@/lib/portfolio";
import { readXlsx } from "./read-xlsx";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const dryRun = args.includes("--dry-run");
const hidden = args.includes("--hidden");

const website = (v: string) => (!v ? null : /^https?:\/\//i.test(v) ? v : `https://${v}`);

async function main() {
  if (!file) throw new Error("Usage: npm run import-portfolio -- <file.xlsx> [--dry-run] [--hidden]");
  const [headerRow, ...data] = await readXlsx(file);

  // Find columns by their header text, so column order does not matter
  const header = (headerRow ?? []).map((h) => h.toLowerCase());
  const col = (start: string) => {
    const i = header.findIndex((h) => h.startsWith(start));
    if (i < 0) throw new Error(`Column "${start}…" not found in ${file}`);
    return i;
  };
  const C = {
    id: col("startup id"), name: col("startup name"), founder: col("founder"), email: col("email"),
    category: col("idea category"), stage: col("stage"), programme: col("programme"), brief: col("startup brief"),
    sdgs: col("suggested sdg ids"), website: col("website"),
  };

  const rows: (Prisma.PortfolioStartupCreateInput & { sector: string; stage: string })[] = [];
  const problems: string[] = [];
  data.forEach((v, i) => {
    const n = i + 2; // spreadsheet row number
    const get = (c: number) => v[c] ?? "";
    const imsId = get(C.id), name = get(C.name);
    if (!imsId && !name) return;
    const stage = stageOf(get(C.stage));
    if (!imsId || !name || !get(C.brief) || !stage) { problems.push(`Row ${n}: missing ID, name, brief or a known stage (${get(C.stage) || "blank"})`); return; }
    rows.push({
      imsId, name: name.slice(0, 200), founderName: get(C.founder) || null, email: get(C.email).toLowerCase() || null,
      category: get(C.category) || "Other", sector: sectorOf(get(C.category)), stage,
      programme: get(C.programme) || "Incubation", brief: get(C.brief).slice(0, 2000),
      sdgs: parseSdgs(get(C.sdgs)), website: website(get(C.website)), isPublic: !hidden,
    });
  });

  console.log(`${rows.length} startups read from ${file}${problems.length ? `, ${problems.length} skipped:` : ""}`);
  problems.forEach((p) => console.log("  " + p));
  const count = (key: "sector" | "stage") => rows.reduce<Record<string, number>>((m, r) => ((m[r[key]] = (m[r[key]] ?? 0) + 1), m), {});
  console.log("By sector:", count("sector"));
  console.log("By stage:", count("stage"));
  if (dryRun) { console.log("Dry run: nothing saved."); return; }

  const prisma = new PrismaClient();
  try {
    let created = 0;
    for (const r of rows) {
      const before = await prisma.portfolioStartup.findUnique({ where: { imsId: r.imsId }, select: { id: true } });
      await prisma.portfolioStartup.upsert({ where: { imsId: r.imsId }, create: r, update: r });
      if (!before) created++;
    }
    console.log(`Saved: ${created} new, ${rows.length - created} updated.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => { console.error(e.message ?? e); process.exit(1); });
