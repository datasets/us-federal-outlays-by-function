// Download the source files this dataset is built from into archive/, unchanged.
//   node scripts/fetch.mjs        (no dependencies; Node 18+)
//
// Sources:
//   1. OMB Historical Tables, Budget of the US Government, Fiscal Year 2027
//      (published April 2026): Table 3.1 (outlays by superfunction and
//      function, 1940-2031) and Table 3.2 (outlays by function and subfunction,
//      1962-2031), plus the introduction (definitions). Actuals to FY2025,
//      estimates FY2026-2031.
//   2. US Treasury, Bureau of the Fiscal Service, Monthly Treasury Statement
//      (MTS) Table 9 (receipts and outlays by function), every September
//      statement on the keyless Fiscal Data API. September closes the fiscal
//      year, so the fiscal-year-to-date column of the September 2026 statement
//      is the FY2026 actual.
//
// This is a frozen snapshot: running it again later may pick up a newer OMB
// edition (new file names) and newer statements, so rebuild and update the
// README if you do.

import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ARCHIVE = join(dirname(fileURLToPath(import.meta.url)), "..", "archive");
const UA = "datahub-commons-refresh/1.0 (+https://github.com/datasets; hello@datahub.io)";
const OMB = "https://www.whitehouse.gov/wp-content/uploads/2026/04/";
const MTS =
  "https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/mts/mts_table_9" +
  "?filter=record_calendar_month:eq:09&sort=record_date,src_line_nbr&page[size]=1000";

const FILES = [
  ["hist03z1_fy2027.xlsx", OMB + "hist03z1_fy2027.xlsx"],
  ["hist03z2_fy2027.xlsx", OMB + "hist03z2_fy2027.xlsx"],
  ["hist_intro_fy2027.pdf", OMB + "hist_intro_fy2027.pdf"],
  ["omb-historical-tables-page.html", "https://www.whitehouse.gov/omb/budget/historical-tables/"],
  ["whitehouse-copyright.html", "https://www.whitehouse.gov/copyright/"],
  ["mts-table9-september.json", MTS],
  ["fiscaldata-api-documentation.html", "https://fiscaldata.treasury.gov/api-documentation/"],
];

const out = { retrieved: new Date().toISOString().slice(0, 10), userAgent: UA, files: [] };
for (const [name, url] of FILES) {
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (name.endsWith(".json")) {
    const json = JSON.parse(buf.toString("utf8"));
    if (json.meta["total-count"] !== json.data.length) throw new Error(`${name}: paged (${json.meta["total-count"]} records)`);
  }
  writeFileSync(join(ARCHIVE, name), buf);
  const sha256 = createHash("sha256").update(buf).digest("hex");
  out.files.push({ name, url, bytes: buf.length, sha256 });
  console.log(`${name}  ${buf.length} bytes  sha256 ${sha256}`);
}
writeFileSync(join(ARCHIVE, "sources.json"), JSON.stringify(out, null, 2) + "\n");
