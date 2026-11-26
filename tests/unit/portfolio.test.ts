import { describe, expect, it } from "vitest";
import { SECTORS, parseSdgs, sectorOf, stageOf } from "@/lib/portfolio";

describe("portfolio mapping", () => {
  it("maps recorded categories and portal industries onto the eight reporting sectors", () => {
    expect(sectorOf("FoodTech")).toBe("Agriculture & Food");
    expect(sectorOf("EdTech & AI")).toBe("Education & Skills");
    expect(sectorOf("AI/ML")).toBe("IT, AI & SaaS");
    expect(sectorOf("Something new")).toBe("Others");
    expect(sectorOf(null)).toBe("Others");
    expect(SECTORS).toHaveLength(8);
  });
  it("normalises stages from the records and from the application form", () => {
    expect(stageOf("POC / Prototype")).toBe("POC");
    expect(stageOf("Scaling")).toBe("Scale");
    expect(stageOf("Early revenue")).toBe("Scale");
    expect(stageOf("Unknown")).toBeNull();
  });
  it("reads SDG ids, ignoring repeats and numbers outside 1–17", () => {
    expect(parseSdgs("11, 9")).toEqual([11, 9]);
    expect(parseSdgs("3,3, 18, 0")).toEqual([3]);
    expect(parseSdgs(null)).toEqual([]);
  });
});
