// Minimal .xlsx reader: the rows of one worksheet as arrays of text. Handles shared and inline
// strings and namespace-prefixed XML (x:row, x:c), which some exporters write and ExcelJS cannot read.
import JSZip from "jszip";
import { readFile } from "fs/promises";

const decode = (s: string) =>
  s.replace(/&(lt|gt|quot|apos|amp|#\d+|#x[0-9a-f]+);/gi, (_, e: string) =>
    e === "lt" ? "<" : e === "gt" ? ">" : e === "quot" ? '"' : e === "apos" ? "'" : e === "amp" ? "&"
      : String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)));

// All <t> texts inside a fragment (a shared string or an inline string may be split into runs)
const texts = (xml: string) => Array.from(xml.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g), (m) => decode(m[1])).join("");

const colIndex = (ref: string) => Array.from(ref.replace(/\d+/g, "")).reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;

/** Rows of the first worksheet (or the one named `sheetName`). Empty cells are "". */
export async function readXlsx(file: string, sheetName?: string): Promise<string[][]> {
  const zip = await JSZip.loadAsync(await readFile(file));
  const read = async (p: string) => (await zip.file(p)?.async("string")) ?? "";

  const workbook = await read("xl/workbook.xml");
  const sheets = Array.from(workbook.matchAll(/<(?:\w+:)?sheet\s[^>]*?name="([^"]*)"[^>]*?r:id="([^"]*)"/g));
  const chosen = sheetName ? sheets.find((s) => decode(s[1]) === sheetName) : sheets[0];
  if (!chosen) throw new Error(sheetName ? `No sheet named "${sheetName}"` : "The workbook has no sheets");
  const rels = await read("xl/_rels/workbook.xml.rels");
  const target = new RegExp(`Id="${chosen[2]}"[^>]*Target="([^"]+)"|Target="([^"]+)"[^>]*Id="${chosen[2]}"`).exec(rels);
  const path = (target?.[1] ?? target?.[2] ?? "").replace(/^\/?(xl\/)?/, "xl/");

  const shared = Array.from((await read("xl/sharedStrings.xml")).matchAll(/<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>/g), (m) => texts(m[1]));
  const sheet = await read(path);
  return Array.from(sheet.matchAll(/<(?:\w+:)?row\b[^>]*>([\s\S]*?)<\/(?:\w+:)?row>/g), (row) => {
    const cells: string[] = [];
    for (const c of Array.from(row[1].matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g))) {
      const attrs = c[1], body = c[2] ?? "";
      const ref = /\br="([A-Z]+\d+)"/.exec(attrs)?.[1];
      const type = /\bt="(\w+)"/.exec(attrs)?.[1];
      const v = /<(?:\w+:)?v>([\s\S]*?)<\/(?:\w+:)?v>/.exec(body)?.[1];
      const value = type === "s" ? shared[Number(v)] ?? "" : type === "inlineStr" ? texts(body) : decode(v ?? "");
      cells[ref ? colIndex(ref) : cells.length] = value.trim();
    }
    return Array.from(cells, (x) => x ?? "");
  });
}
