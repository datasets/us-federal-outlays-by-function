# Provenance

The source manifest records retrieval on 2026-11-28 by `scripts/fetch.mjs` with the User-Agent `datahub-commons-refresh/1.0 (+https://github.com/datasets; hello@datahub.io)`. No API key was used. `sources.json` lists the same files with byte counts.

| File | URL | sha256 |
|---|---|---|
| `hist03z1_fy2027.xlsx` | https://www.whitehouse.gov/wp-content/uploads/2026/04/hist03z1_fy2027.xlsx | `47864b5078698919c3237038ad7296fb7aeb62f6942c3d8acccf98ad0a7122f7` |
| `hist03z2_fy2027.xlsx` | https://www.whitehouse.gov/wp-content/uploads/2026/04/hist03z2_fy2027.xlsx | `78100f3efb1a6b08d675b24af173a57359e47dce103a2f1499d905a4bbba06ce` |
| `hist_intro_fy2027.pdf` | https://www.whitehouse.gov/wp-content/uploads/2026/04/hist_intro_fy2027.pdf | `d6ec1a0b5a975d277b12f1e21f1425430f3d0cf4c851925e644ff728789a3a06` |
| `omb-historical-tables-page.html` | https://www.whitehouse.gov/omb/budget/historical-tables/ | `f61c6e9b24ca18261969d25d8dd0b517513b996158d7a75cf7be22cd08c4f0ce` |
| `whitehouse-copyright.html` | https://www.whitehouse.gov/copyright/ | `9a431de124fd2bbbf5e34b18f80dc4a473f07473d1baca6e1616a448f011d5f5` |
| `mts-table9-september.json` | https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/mts/mts_table_9?filter=record_calendar_month:eq:09&sort=record_date,src_line_nbr&page[size]=1000 | `2ff2b47e64e51f3540e904583a948b6e679fc36e76edd8d4a6a9f980f696bbc7` |
| `fiscaldata-api-documentation.html` | https://fiscaldata.treasury.gov/api-documentation/ | `97aa7b0a4e244b98777333c6fd74d6bb1d7496494d50e2965e630af0b550faea` |

## What each file is

- **OMB Historical Tables, FY2027 Budget** (linked from the Historical Tables page, which shows the FY2027 edition, files dated April 2026). Table 3.1 "Outlays by Superfunction and Function: 1940-2031" has three panels: millions of dollars, percentages of outlays, percentages of GDP. Its column headers mark 2026-2031 as "estimate"; 1940-2025 and "TQ" are actuals. Table 3.2 "Outlays by Function and Subfunction: 1962-2031" (in millions of dollars) is used only to cross-check the function totals. The Table 3.2 cross-check covers FY1962–2031 and the 1976 transition quarter, excluding FY2026: 1,331 numeric amounts and 69 missing-value positions agree exactly with Table 3.1. In both tables `..........` means no amount, and in Table 3.1 `*` means "0.05 percent or less".
- **Monthly Treasury Statement (MTS) Table 9**, every September statement on the Fiscal Data API (FY2015 to FY2026; 396 records, all on one page). The amounts are in dollars and cents. For each function, `current_fytd_rcpt_outly_amt` in the statement dated 2026-09-30 is the FY2026 actual (12 months to 30 September 2026); `prior_fytd_rcpt_outly_amt` is Treasury's restated FY2025. Rows with `record_type_cd` `F` are the 19 outlay functions; the outlay total is the "Total" line after "Net Outlays" (line code 340). The 19 functions sum to the total to the cent. The other September statements are kept to reconcile Treasury's year-end figures with OMB's actuals (see below). The same Table 9 figures for September 2026 are printed in the statement PDF, https://fiscaldata.treasury.gov/static-data/published-reports/mts/MonthlyTreasuryStatement_202609.pdf (not archived here; Factory's private cache of it has SHA-256 `fcabeccdc7052960ffe8ec2c8a539aed9c1f49d47aedc2cbee39d50f0585e7db` and agrees: national defense $965,160 million and net interest $1,051,754 million for FY2026).
- `hist_intro_fy2027.pdf`: OMB's introduction to the Historical Tables, for definitions. On the fiscal year: "The Federal fiscal year begins on October 1 and ends on the subsequent September 30. [...] Prior to fiscal year 1977 the Federal fiscal years began on July 1 and ended on June 30. In calendar year 1976 the July-September period was a separate accounting period (known as the transition quarter or TQ)". On functions: "The structure has two categories—allowances and undistributed offsetting receipts—that are not truly functions but are required in order to cover the entire budget. Allowances are used to categorize amounts in estimated years that cannot yet be allocated to individual functions." On net interest: "Most spending for net interest is paid to the public as interest on the Federal debt. As shown in Table 3.2, net interest includes, as an offset, significant amounts of interest income."

## How FY2026 was joined

OMB's Table 3.1 stops at FY2025 actuals, so FY2026 in `outlays-by-function.csv` comes from the MTS: each function's dollar amount divided by 1,000,000 and rounded to the nearest million. Treasury's functions use the same codes and names as OMB's, except that the MTS has no Allowances line (OMB uses it only for estimates). OMB's FY2026 estimate is dropped from that file and kept in `outlays-by-superfunction.csv`, where no Treasury figure for shares of GDP exists.

Reconciliation, OMB actual against Treasury's September statement of the same year (millions of dollars), printed by `scripts/build.mjs`:

| FY | Defense OMB | Defense MTS | Net interest OMB | Net interest MTS | Total OMB | Total MTS |
|---|---|---|---|---|---|---|
| 2015 | 589,659 | 591,372 | 223,181 | 223,336 | 3,691,850 | 3,687,622 |
| 2018 | 631,251 | 664,670 | 324,975 | 324,697 | 4,108,981 | 4,107,741 |
| 2020 | 724,589 | 726,151 | 345,470 | 344,705 | 6,516,817 | 6,551,872 |
| 2023 | 820,263 | 820,734 | 658,267 | 659,182 | 6,128,415 | 6,134,432 |
| 2024 | 873,523 | 874,041 | 879,879 | 881,651 | 6,735,261 | 6,751,552 |
| 2025 | 916,140 | 916,649 | 970,065 | 970,359 | 7,011,105 | 7,009,974 |

Apart from FY2018 defense (Treasury's September 2018 statement had $664.7 billion; its September 2019 statement restated FY2018 at $631.9 billion), the two sources' defense and net interest figures are within 0.5% of each other in every year 2015-2025. Both sources have net interest above defense in FY2024 and FY2025.

## Licence

From the White House copyright policy, https://www.whitehouse.gov/copyright/ (archived above), quoted verbatim:

> Pursuant to federal law, government-produced materials appearing on this site are not copyright protected. The United States Government may receive and hold copyrights transferred to it by assignment, bequest, or otherwise.

(The same page licenses third-party content under CC BY 3.0; the Historical Tables are OMB's own work, not third-party content.)

From the Fiscal Data API documentation, section "License and Authorization", https://fiscaldata.treasury.gov/api-documentation/ (archived above), quoted verbatim:

> The U.S. Department of the Treasury, Bureau of the Fiscal Service is committed to providing open data as part of its mission to promote the financial integrity and operational efficiency of the federal government. The data is offered free, without restriction, and available to copy, adapt, redistribute, or otherwise use for non-commercial or commercial purposes.

Both are works of the US federal government (17 U.S.C. 105), labelled `US-PD`. Citation: Office of Management and Budget, Historical Tables, Budget of the US Government Fiscal Year 2027, Table 3.1; US Department of the Treasury, Bureau of the Fiscal Service, Monthly Treasury Statement, September 2026, Table 9 (retrieved 2026-11-28).
