// Build the tidy CSVs in data/ from the files in archive/.
//   node scripts/build.mjs        (no dependencies; Node 18+)
//
// Inputs (see archive/PROVENANCE.md):
//   archive/hist03z1_fy2027.xlsx       OMB Historical Tables, Table 3.1 (FY2027 Budget)
//   archive/hist03z2_fy2027.xlsx       OMB Historical Tables, Table 3.2 (cross-check only)
//   archive/mts-table9-september.json  Treasury MTS Table 9, September statements (Fiscal Data API)
//
// Outputs:
//   data/outlays-by-function.csv       one row per fiscal year (or the 1976 transition
//                                      quarter) and budget function, FY1940-2031
//   data/outlays-by-superfunction.csv  OMB Table 3.1 superfunctions and total, with OMB's
//                                      shares of outlays and of GDP, FY1940-2031
//
// The xlsx files are read with a tiny zip + XML reader below, so no packages are needed.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const A = (f) => join(ROOT, "archive", f);
const OMB_SRC = "omb-hist-fy2027";
const MTS_SRC = "treasury-mts-2026-09";

// ---------- minimal xlsx reader ----------
function unzip(buf) {
  let eocd = buf.length - 22;
  while (buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  const n = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = {};
  for (let i = 0; i < n; i++) {
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20);
    const nl = buf.readUInt16LE(p + 28), el = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32);
    const off = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nl);
    const lnl = buf.readUInt16LE(off + 26), lel = buf.readUInt16LE(off + 28);
    const data = buf.subarray(off + 30 + lnl + lel, off + 30 + lnl + lel + csize);
    files[name] = method === 8 ? inflateRawSync(data) : data;
    p += 46 + nl + el + cl;
  }
  return files;
}
const unxml = (s) => s.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const colIndex = (letters) => [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
function readSheet(path) {
  const z = unzip(readFileSync(path));
  const ss = z["xl/sharedStrings.xml"] ? [...z["xl/sharedStrings.xml"].toString("utf8").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => unxml(m[1])) : [];
  const xml = z["xl/worksheets/sheet1.xml"].toString("utf8");
  const rows = [];
  for (const rm of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const row = [];
    for (const cm of rm[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const v = /<v>([\s\S]*?)<\/v>/.exec(cm[3] || "");
      if (!v) continue;
      row[colIndex(cm[1])] = / t="s"/.test(cm[2]) ? ss[+v[1]] : unxml(v[1]);
    }
    if (row.length) rows.push(row.map((c) => (c === undefined ? "" : String(c).trim())));
  }
  return rows;
}

// ---------- the budget functions ----------
// [code, name as in OMB Table 3.2, superfunction in OMB Table 3.1, label in Table 3.1]
const FUNCTIONS = [
  ["050", "National Defense", "National defense", "National Defense"],
  ["500", "Education, Training, Employment, and Social Services", "Human resources", "Education, Training, Employment, and Social Services"],
  ["550", "Health", "Human resources", "Health"],
  ["570", "Medicare", "Human resources", "Medicare"],
  ["600", "Income Security", "Human resources", "Income Security"],
  ["650", "Social Security", "Human resources", "Social Security"],
  ["700", "Veterans Benefits and Services", "Human resources", "Veterans Benefits and Services"],
  ["270", "Energy", "Physical resources", "Energy"],
  ["300", "Natural Resources and Environment", "Physical resources", "Natural Resources and Environment"],
  ["370", "Commerce and Housing Credit", "Physical resources", "Commerce and Housing Credit"],
  ["400", "Transportation", "Physical resources", "Transportation"],
  ["450", "Community and Regional Development", "Physical resources", "Community and Regional Development"],
  ["900", "Net Interest", "Net interest", "Net interest"],
  ["150", "International Affairs", "Other functions", "International Affairs"],
  ["250", "General Science, Space, and Technology", "Other functions", "General Science, Space, and Technology"],
  ["350", "Agriculture", "Other functions", "Agriculture"],
  ["750", "Administration of Justice", "Other functions", "Administration of Justice"],
  ["800", "General Government", "Other functions", "General Government"],
  ["920", "Allowances", "Other functions", "Allowances"],
  ["950", "Undistributed Offsetting Receipts", "Undistributed offsetting receipts", "Undistributed offsetting receipts"],
];
const SUPERS = ["National defense", "Human resources", "Physical resources", "Net interest", "Other functions", "Undistributed offsetting receipts", "Total, federal outlays"];

const num = (s) => {
  if (s === "" || /^\.+$/.test(s)) return null; // ".........." = none / not applicable
  if (s === "*" || s === "-*") return null;       // "* 0.05 percent or less" (handled by caller)
  const x = Number(s);
  if (!Number.isFinite(x)) throw new Error(`not a number: ${JSON.stringify(s)}`);
  return x;
};
const round = (x, d) => Math.round(x * 10 ** d) / 10 ** d;

// ---------- OMB Table 3.1 ----------
const t31 = readSheet(A("hist03z1_fy2027.xlsx"));
if (!/^Table 3\.1 - OUTLAYS BY SUPERFUNCTION AND FUNCTION/.test(t31[0][0])) throw new Error("unexpected Table 3.1 title");
const header = t31[1];
// Columns: { col, fiscal_year, period, status }
const cols = [];
header.forEach((h, i) => {
  if (i === 0) return;
  let m;
  if (h === "TQ") cols.push({ i, fy: 1976, period: "TQ", status: "actual" });
  else if ((m = /^(\d{4})( estimate)?$/.exec(h))) cols.push({ i, fy: +m[1], period: "FY", status: m[2] ? "estimate" : "actual" });
  else throw new Error(`unexpected header ${h}`);
});
const lastActual = Math.max(...cols.filter((c) => c.status === "actual").map((c) => c.fy));
const firstEst = Math.min(...cols.filter((c) => c.status === "estimate").map((c) => c.fy));
if (lastActual !== 2025 || firstEst !== 2026) throw new Error(`actuals end ${lastActual}, estimates start ${firstEst}`);

// Split into the three panels by their label rows.
const panelStart = (label) => t31.findIndex((r) => r[0] === label);
const pM = panelStart("In millions of dollars:"), pO = panelStart("As percentages of outlays:"), pG = panelStart("As percentages of GDP:");
if (pM < 0 || pO < 0 || pG < 0) throw new Error("panel labels not found");
const panel = (from, to) => t31.slice(from + 1, to);
const millions = panel(pM, pO), pctOut = panel(pO, pG), pctGdp = panel(pG, t31.length);

// In the millions panel, labels repeat for (On-budget)/(Off-budget) and a few names are both
// a superfunction and a function (National Defense, Net interest, Undistributed offsetting receipts).
const findRow = (rows, label) => {
  const r = rows.filter((x) => x[0].toLowerCase() === label.toLowerCase());
  if (r.length !== 1) throw new Error(`${r.length} rows labelled ${label}`);
  return r[0];
};
const value = (row, c) => num(row[c.i] ?? "");

// ---------- Treasury MTS Table 9, September 2026 ----------
const mts = JSON.parse(readFileSync(A("mts-table9-september.json"), "utf8")).data;
const mts26 = mts.filter((r) => r.record_date === "2026-09-30");
const outlayStart = mts26.find((r) => r.classification_desc === "Net Outlays");
const mtsFunctions = mts26.filter((r) => r.record_type_cd === "F");
const mtsTotal = mts26.filter((r) => r.classification_desc === "Total" && +r.src_line_nbr > +outlayStart.src_line_nbr);
if (mtsTotal.length !== 1) throw new Error("MTS outlay total not found");
const mtsMillions = (r) => Math.round(Number(r.current_fytd_rcpt_outly_amt) / 1e6);
const mtsByName = Object.fromEntries(mtsFunctions.map((r) => [r.classification_desc, r]));
const MTS26_TOTAL = mtsMillions(mtsTotal[0]);

// ---------- outlays-by-function.csv ----------
const fnRows = [];
const totalRow = findRow(millions, "Total, Federal outlays");
for (const c of cols) {
  if (c.fy === 2026) continue; // FY2026 comes from Treasury's actual, below (OMB's estimate is in the superfunction file)
  const total = value(totalRow, c);
  for (const [code, name, sup, label] of FUNCTIONS) {
    // Functions that share a name with their superfunction appear once in the millions panel.
    const v = value(findRow(millions, label), c);
    if (v === null) continue;
    fnRows.push({ fiscal_year: c.fy, period: c.period, function_code: code, function: name, superfunction: sup, outlays_million_usd: v, share_of_total_pct: round((100 * v) / total, 2), status: c.status, source: OMB_SRC });
  }
}
// FY2026 actual from the September 2026 MTS.
let sum26 = 0;
for (const [code, name, sup] of FUNCTIONS) {
  const r = mtsByName[name];
  if (!r) {
    if (code === "920") continue; // Allowances exist only in budget estimates
    throw new Error(`MTS has no ${name}`);
  }
  const v = mtsMillions(r);
  sum26 += Number(r.current_fytd_rcpt_outly_amt);
  fnRows.push({ fiscal_year: 2026, period: "FY", function_code: code, function: name, superfunction: sup, outlays_million_usd: v, share_of_total_pct: round((100 * v) / MTS26_TOTAL, 2), status: "actual", source: MTS_SRC });
}
if (mtsFunctions.length !== FUNCTIONS.length - 1) throw new Error(`MTS has ${mtsFunctions.length} functions`);
if (Math.abs(sum26 - Number(mtsTotal[0].current_fytd_rcpt_outly_amt)) > 1) throw new Error("MTS functions do not sum to total");
const periodOrder = (r) => r.fiscal_year * 10 + (r.period === "TQ" ? 5 : 0);
fnRows.sort((a, b) => periodOrder(a) - periodOrder(b) || a.function_code.localeCompare(b.function_code));

// Check: OMB function values sum to OMB total for every period (OMB rounds each line).
const sumGaps = [];
for (const c of cols) {
  if (c.fy === 2026) continue;
  const s = fnRows.filter((r) => r.fiscal_year === c.fy && r.period === c.period).reduce((a, r) => a + r.outlays_million_usd, 0);
  const t = value(totalRow, c);
  if (s !== t) sumGaps.push(`${c.fy}${c.period === "TQ" ? "TQ" : ""} ${s - t}`);
  if (Math.abs(s - t) > 5) throw new Error(`${c.fy}${c.period}: functions sum ${s} vs total ${t}`);
}
console.log(`OMB functions vs OMB total, periods where they differ (rounding in the source): ${sumGaps.join("; ") || "none"}`);

// Cross-check against Table 3.2 (function totals, 1962 onwards).
const t32 = readSheet(A("hist03z2_fy2027.xlsx"));
const h32 = t32.find((r) => r[0] === "Function and Subfunction");
let checked = 0;
for (const [code, name] of FUNCTIONS) {
  const lab = code === "570" ? "571 Medicare" : code === "650" ? "651 Social security" : `Total, ${name}`;
  const row = t32.find((r) => r[0] === lab);
  if (!row) throw new Error(`Table 3.2 has no ${lab}`);
  h32.forEach((h, i) => {
    if (i === 0) return;
    const fy = h === "TQ" ? 1976 : parseInt(h, 10), period = h === "TQ" ? "TQ" : "FY";
    if (fy === 2026) return;
    const v32 = num(row[i] ?? "");
    const mine = fnRows.find((r) => r.fiscal_year === fy && r.period === period && r.function_code === code);
    if ((v32 ?? null) !== (mine ? mine.outlays_million_usd : null)) throw new Error(`3.1 vs 3.2 mismatch ${code} ${h}: ${mine?.outlays_million_usd} vs ${v32}`);
    checked++;
  });
}

// ---------- outlays-by-superfunction.csv ----------
const supRows = [];
for (const c of cols) {
  for (const sup of SUPERS) {
    const lab = sup === "Total, federal outlays" ? "Total, Federal outlays" : sup;
    const m = value(findRow(millions, lab), c);
    const o = findRow(pctOut, lab)[c.i] ?? "";
    const g = findRow(pctGdp, lab)[c.i] ?? "";
    supRows.push({
      fiscal_year: c.fy, period: c.period, superfunction: sup, outlays_million_usd: m,
      share_of_outlays_pct: o === "*" ? 0 : o === "-*" ? -0 : num(o) === null ? null : round(num(o), 1),
      share_of_gdp_pct: g === "*" || g === "-*" ? 0 : num(g) === null ? null : round(num(g), 1),
      status: c.status, source: OMB_SRC,
    });
  }
}

// ---------- write ----------
const csv = (rows, fields) =>
  [fields.join(","), ...rows.map((r) => fields.map((f) => {
    const v = r[f];
    if (v === null || v === undefined) return "";
    const s = String(Object.is(v, -0) ? 0 : v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(","))].join("\n") + "\n";
writeFileSync(join(ROOT, "data", "outlays-by-function.csv"), csv(fnRows, ["fiscal_year", "period", "function_code", "function", "superfunction", "outlays_million_usd", "share_of_total_pct", "status", "source"]));
writeFileSync(join(ROOT, "data", "outlays-by-superfunction.csv"), csv(supRows, ["fiscal_year", "period", "superfunction", "outlays_million_usd", "share_of_outlays_pct", "share_of_gdp_pct", "status", "source"]));
console.log(`outlays-by-function.csv: ${fnRows.length} rows; outlays-by-superfunction.csv: ${supRows.length} rows; ${checked} values matched Table 3.2`);

// ---------- reconciliation: OMB actuals vs Treasury's September statements ----------
console.log("\nOMB actual vs MTS September FYTD (million USD), national defense / net interest / total:");
for (const fy of [2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025]) {
  const recs = mts.filter((r) => r.record_date === `${fy}-09-30`);
  const start = +recs.find((r) => r.classification_desc === "Net Outlays").src_line_nbr;
  const get = (d) => Math.round(Number(recs.find((r) => r.classification_desc === d && (d !== "Total" || +r.src_line_nbr > start)).current_fytd_rcpt_outly_amt) / 1e6);
  const omb = (code) => fnRows.find((r) => r.fiscal_year === fy && r.period === "FY" && r.function_code === code).outlays_million_usd;
  const ombT = value(totalRow, cols.find((c) => c.fy === fy && c.period === "FY"));
  console.log(`  ${fy}: defense ${omb("050")} vs ${get("National Defense")}; interest ${omb("900")} vs ${get("Net Interest")}; total ${ombT} vs ${get("Total")}`);
}
