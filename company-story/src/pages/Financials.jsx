import { useMemo } from "react";
import { AlertTriangle, ChartNoAxesCombined, TrendingUp } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { normalizeAccounts } from "../utils/normalize.js";
import { calculateFinancials, formatLakhs, formatPercentage } from "../utils/calculations.js";
import { findSuspiciousFinancialYears } from "../utils/calculations.js";

function yearStart(value) { const match = String(value || "").match(/^(\d{4})-(\d{2}|\d{4})$/); return match ? Number(match[1]) : null; }
function buildYearRows(accounts) {
  if (!accounts.length) return [];
  const byYear = new Map(accounts.map(row => [row.financial_year, row]));
  const starts = accounts.map(row => yearStart(row.financial_year)).filter(Number.isInteger);
  const rows = [];
  for (let y = Math.min(...starts); y <= Math.max(...starts); y += 1) {
    const label = `${y}-${String((y + 1) % 100).padStart(2, "0")}`;
    rows.push(byYear.get(label) || { financial_year: label, missing: true });
  }
  return rows;
}

function FlaggedRevenueDot({ cx, cy, payload }) {
  if (cx == null || cy == null || !payload?.flagged) return null;
  return <g>
    <circle cx={cx} cy={cy} r="9" fill="#F59E0B" fillOpacity=".13"/>
    <circle cx={cx} cy={cy} r="5.5" fill="#F59E0B" stroke="#FDE68A" strokeWidth="1.5"/>
  </g>;
}
function FlaggedProfitDot({ cx, cy, payload }) {
  if (cx == null || cy == null || !payload?.flagged) return null;
  return <circle cx={cx} cy={cy} r="4.5" fill="#F59E0B" stroke="#FDE68A" strokeWidth="1.5"/>;
}

export default function Financials({ companyData, loading, error }) {
  const accounts = useMemo(() => companyData?.filings ? normalizeAccounts(companyData.filings) : [], [companyData]);
  const financials = useMemo(() => calculateFinancials(accounts), [accounts]);
  const suspicious = useMemo(() => new Set(findSuspiciousFinancialYears(accounts).map(x => x.account.financial_year)), [accounts]);
  const rows = useMemo(() => buildYearRows(financials), [financials]);
  if (loading) return <div className="page-content"><p>Loading financial records…</p></div>;
  if (error || !companyData) return <div className="page-content"><div className="content-card">{error || "Company data is unavailable."}</div></div>;
  const flaggedStart = [...suspicious].map(year => yearStart(year)).filter(Number.isInteger).sort((a,b)=>a-b)[0];
  const chartRows = rows.map(row => {
    const item = financials.find(x => x.financial_year === row.financial_year);
    const flagged = suspicious.has(row.financial_year);
    const year = yearStart(row.financial_year);
    const flaggedWindow = Number.isFinite(flaggedStart) && year >= flaggedStart - 1 && year <= flaggedStart + 1;
    return {
      year: row.financial_year,
      revenue: !row.missing && !flagged ? item?.normalized_revenue ?? null : null,
      profit: !row.missing && !flagged ? item?.normalized_profit ?? null : null,
      flaggedRevenueSegment: flaggedWindow ? (item?.normalized_revenue ?? null) : null,
      flaggedProfitSegment: flaggedWindow ? (item?.normalized_profit ?? null) : null,
      flagged,
      actualRevenue: item?.normalized_revenue ?? null,
      actualProfit: item?.normalized_profit ?? null,
      missing: Boolean(row.missing)
    };
  });
  return <div className="page-content">
    <div className="page-header"><div><p className="eyebrow">FINANCIAL INTELLIGENCE</p><h1>Financial Analytics</h1><p className="page-description">Reported revenue and profit, normalized to INR lakhs. Suspected values remain unchanged and are excluded from misleading growth comparisons.</p></div></div>
    <section className="content-card financial-panel financial-chart-panel"><div className="section-heading"><div><h2>Revenue and profit trend</h2><p>INR lakhs · line breaks identify missing accounts periods and values under verification</p></div><TrendingUp size={21}/></div>
      {chartRows.length ? <div className="financial-chart" style={{width:"100%",height:340}}><ResponsiveContainer><LineChart data={chartRows} margin={{top:12,right:18,left:4,bottom:4}}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)"/><XAxis dataKey="year" stroke="var(--muted)"/><YAxis stroke="var(--muted)"/><Tooltip content={({active,payload,label}) => active ? <div className="chart-tooltip"><strong>FY {label}</strong>{payload?.length ? payload.map(entry=><div key={entry.dataKey}>{entry.name}: {entry.value == null ? "Not available" : `${Number(entry.value).toFixed(2)} L`}</div>) : <div>Missing or under-review period</div>}</div> : null}/><Line type="monotone" dataKey="revenue" name="Revenue" stroke="#A78BFA" strokeWidth={3} dot={{r:3}} connectNulls={false}/><Line type="monotone" dataKey="profit" name="Net profit" stroke="#38BDF8" strokeWidth={2} dot={{r:3}} connectNulls={false}/><Line type="linear" dataKey="flaggedRevenueSegment" name="Revenue under review" stroke="#A78BFA" strokeOpacity={0.34} strokeWidth={3} strokeDasharray="5 4" dot={<FlaggedRevenueDot/>} connectNulls={false} legendType="none"/><Line type="linear" dataKey="flaggedProfitSegment" name="Profit under review" stroke="#38BDF8" strokeOpacity={0.34} strokeWidth={2.5} strokeDasharray="5 4" dot={<FlaggedProfitDot/>} connectNulls={false} legendType="none"/></LineChart></ResponsiveContainer></div> : <p>No valid financial records available.</p>}
      <div className="chart-gap-explanation"><span><strong>FY 2020–21:</strong> no accounts filing found.</span><span><strong>FY 2023–24:</strong> shown as a dashed line with an amber marker, pending verification.</span></div>
    </section>
    <section className="content-card financial-panel financial-table-panel"><div className="section-heading"><div><h2>Annual financial statements</h2><p>Missing financial years are shown as gaps, never as zero.</p></div></div>
      <div className="table-wrap"><table className="data-table"><thead><tr><th>Financial year</th><th>Revenue</th><th>Net profit</th><th>Profit margin</th><th>Revenue growth</th><th>Source / review</th></tr></thead><tbody>{rows.map(row=>{const item=financials.find(x=>x.financial_year===row.financial_year);const flagged=suspicious.has(row.financial_year);return <tr key={row.financial_year} className={row.missing?"missing-row":flagged?"flagged-row":""}><td><strong>FY {row.financial_year}</strong></td>{row.missing?<><td colSpan="4"><span className="inline-warning">No accounts filing found — data gap</span></td><td>Not available</td></>:<><td>{formatLakhs(item.normalized_revenue)}</td><td>{formatLakhs(item.normalized_profit)}</td><td>{item.profit_margin===null?"N/A":`${item.profit_margin.toFixed(2)}%`}</td><td>{flagged?"Withheld pending review":formatPercentage(item.revenue_growth)}</td><td>{flagged?<span className="inline-warning"> <AlertTriangle size={14}/> Suspected value anomaly</span>:item.selection_reason}</td></>}</tr>})}</tbody></table></div>
      <p className="page-description" style={{marginTop:14}}>The FY 2023–24 source reports ₹8.91 lakhs revenue and ₹0.77 lakhs profit. This is retained exactly as reported; the unusually low revenue relative to adjacent years is flagged for source verification, not changed to crores.</p>
    </section>
  </div>;
}
