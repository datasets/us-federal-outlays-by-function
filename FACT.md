# Fact check: us-federal-outlays-by-function

Claim (README "What stands out"): In FY2026 net interest outlays were $1,051.8 billion, $86.6 billion more than national defense ($965.2 billion), Treasury's figures; net interest 14.2% of all federal outlays, defense 13.1% (13.05%). In OMB's actuals from 1940, net interest first exceeded defense in FY2024 ($879.9bn vs $873.5bn, gap $6.4bn); the gap was $53.9bn in FY2025. In FY2021 defense was more than twice net interest ($753.9bn vs $352.3bn, 2.14x). OMB's FY2027 Budget estimates defense at $1,205.0bn and net interest at $1,065.4bn in FY2027. README intro: FY2026 outlays $7.396 trillion (sum of the 19 functions, $7,395.8bn; Treasury's total is $7,395,799,983,313.23).

"First" is checked over every full fiscal year in the file (1940-2031, actuals and estimates): net interest is above defense only in 2024, 2025 and 2026. The 1976 transition quarter (defense 22,269, interest 6,949) is excluded by the `period == "FY"` filter and does not change this.

Recompute (run in the dataset root):

```sh
node -e 'const fs=require("fs");const rd=f=>{const t=fs.readFileSync(f,"utf8").trim().split("\n");const h=t[0].split(",");return t.slice(1).map(l=>{const c=l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map(s=>s.replace(/,$/,"").replace(/^"|"$/g,""));return Object.fromEntries(h.map((k,i)=>[k,c[i]]))})};const F=rd("data/outlays-by-function.csv").filter(r=>r.period==="FY");const S=rd("data/outlays-by-superfunction.csv");const g=(y,c)=>F.find(r=>+r.fiscal_year===y&&r.function_code===c);const b=x=>(x/1000).toFixed(1);const yrs=[...new Set(F.map(r=>+r.fiscal_year))];const over=yrs.filter(y=>+g(y,"900").outlays_million_usd>+g(y,"050").outlays_million_usd);const d26=+g(2026,"050").outlays_million_usd,i26=+g(2026,"900").outlays_million_usd;const T26=S.length&&F.filter(r=>+r.fiscal_year===2026).reduce((a,r)=>a+ +r.outlays_million_usd,0);console.log({fy2026:{interest_bn:b(i26),defense_bn:b(d26),gap_bn:b(i26-d26),interest_share:g(2026,"900").share_of_total_pct,defense_share:g(2026,"050").share_of_total_pct,source:g(2026,"900").source,status:g(2026,"900").status,sum_of_functions_bn:b(T26)},years_interest_above_defense:over.map(y=>[y,g(y,"900").status,b(g(y,"900").outlays_million_usd-g(y,"050").outlays_million_usd)]),fy2024:[b(g(2024,"900").outlays_million_usd),b(g(2024,"050").outlays_million_usd)],fy2025_gap_bn:b(g(2025,"900").outlays_million_usd-g(2025,"050").outlays_million_usd),fy2021:{defense:b(g(2021,"050").outlays_million_usd),interest:b(g(2021,"900").outlays_million_usd),ratio:(g(2021,"050").outlays_million_usd/g(2021,"900").outlays_million_usd).toFixed(2)},fy2027_est:{defense:b(g(2027,"050").outlays_million_usd),interest:b(g(2027,"900").outlays_million_usd),status:g(2027,"050").status},first_year:Math.min(...yrs),max_interest_before_2026_bn:b(Math.max(...F.filter(r=>r.function_code==="900"&&+r.fiscal_year<2026).map(r=>+r.outlays_million_usd))),omb_gdp_2025:S.filter(r=>r.fiscal_year==="2025"&&/National defense|Net interest/.test(r.superfunction)).map(r=>[r.superfunction,r.share_of_gdp_pct])})'
```

Output:

```
{
  fy2026: {
    interest_bn: '1051.8',
    defense_bn: '965.2',
    gap_bn: '86.6',
    interest_share: '14.22',
    defense_share: '13.05',
    source: 'treasury-mts-2026-09',
    status: 'actual',
    sum_of_functions_bn: '7395.8'
  },
  years_interest_above_defense: [
    [ 2024, 'actual', '6.4' ],
    [ 2025, 'actual', '53.9' ],
    [ 2026, 'actual', '86.6' ]
  ],
  fy2024: [ '879.9', '873.5' ],
  fy2025_gap_bn: '53.9',
  fy2021: { defense: '753.9', interest: '352.3', ratio: '2.14' },
  fy2027_est: { defense: '1205.0', interest: '1065.4', status: 'estimate' },
  first_year: 1940,
  max_interest_before_2026_bn: '970.1',
  omb_gdp_2025: [ [ 'National defense', '3' ], [ 'Net interest', '3.2' ] ]
}
```

Other README numbers: `node scripts/build.mjs` prints the OMB-vs-Treasury reconciliation (FY2015-2025; all defense and net interest gaps under 0.5% except FY2018 defense, -5.0%), the periods where OMB's functions do not sum exactly to its total (largest gap 3, in millions), and "1400 values matched Table 3.2" (1,331 numeric amounts and 69 missing-value positions, FY1962–2031 and the 1976 transition quarter, excluding FY2026).

Things to check:

- FY2026 national defense ($965,160,356,821.48) and net interest ($1,051,753,969,311.11) against Table 9 of the September 2026 statement PDF (https://fiscaldata.treasury.gov/static-data/published-reports/mts/MonthlyTreasuryStatement_202609.pdf) and `archive/mts-table9-september.json` (record_date 2026-09-30, `current_fytd_rcpt_outly_amt`).
- FY2024 and FY2025 defense and net interest against Table 3.1 in `archive/hist03z1_fy2027.xlsx` (columns 2024 and 2025, rows "National Defense" and "Net interest" in the millions panel).
- That FY2025 is an actual and FY2026 an estimate in Table 3.1 (headers "2025" vs "2026 estimate").
- The licence quotes in `archive/PROVENANCE.md` against https://www.whitehouse.gov/copyright/ and https://fiscaldata.treasury.gov/api-documentation/ ("License and Authorization").
- Mixing sources: FY2026 (Treasury) sits next to OMB actuals; Treasury's FY2025 restated figures are within $0.6bn of OMB's for both lines (defense +$0.5bn, net interest +$0.3bn), so the 2025-to-2026 comparison is not an artefact of the source switch.
