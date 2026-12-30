import { useMemo } from "react";
import {
  Building2, ChartNoAxesCombined, FileText, ShieldAlert, CalendarDays,
  AlertTriangle, Landmark, Activity, Wallet, BriefcaseBusiness, ArrowUpRight, Users, Banknote, UserPlus, UserMinus, CalendarClock
} from "lucide-react";
import {
  CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Bar, BarChart, Cell
} from "recharts";
import { normalizeAccounts, parseFilingDate } from "../utils/normalize.js";
import { calculateFinancials, formatLakhs, findSuspiciousFinancialYears } from "../utils/calculations.js";
import { validateFilings } from "../utils/validator.js";

function displayDate(value) {
  const date = parseFilingDate(value);
  return date ? date.toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" }) : "Not available";
}
function formatINR(value) {
  return value == null ? "Not available" : `₹${Number(value).toLocaleString("en-IN")}`;
}
function buildChartRows(accounts, suspiciousYears) {
  if (!accounts.length) return [];
  const byYear = new Map(accounts.map(row => [row.financial_year, row]));
  const starts = accounts.map(row => Number(String(row.financial_year).slice(0, 4))).filter(Number.isFinite);
  const first = Math.min(...starts), last = Math.max(...starts);
  const flaggedStart = [...suspiciousYears].map(year => Number(String(year).slice(0, 4))).filter(Number.isFinite).sort((a,b)=>a-b)[0];
  const rows = [];
  for (let year = first; year <= last; year += 1) {
    const label = `${year}-${String((year + 1) % 100).padStart(2, "0")}`;
    const record = byYear.get(label);
    const flagged = suspiciousYears.has(label);
    const flaggedWindow = Number.isFinite(flaggedStart) && year >= flaggedStart - 1 && year <= flaggedStart + 1;
    rows.push({
      year: label,
      revenue: record && !flagged ? record.normalized_revenue : null,
      profit: record && !flagged ? record.normalized_profit : null,
      flaggedRevenueSegment: flaggedWindow ? (record?.normalized_revenue ?? null) : null,
      flaggedProfitSegment: flaggedWindow ? (record?.normalized_profit ?? null) : null,
      flagged,
      actualRevenue: record?.normalized_revenue ?? null,
      actualProfit: record?.normalized_profit ?? null,
      missing: !record
    });
  }
  return rows;
}
function getKeyEvents(filings) {
  const priority = ["Incorporation", "Share allotment", "Director left", "Director joined", "Loan registered", "Loan repaid"];
  const selected = filings.filter(item => priority.includes(item.form)).sort((a,b)=>(parseFilingDate(a.filed)?.getTime()||0)-(parseFilingDate(b.filed)?.getTime()||0));
  const seen = new Set();
  const unique = selected.filter(item => {
    const key = `${item.id}|${item.form}`;
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
  // Group same-day director changes so the event limit cannot hide either action.
  const directorGroups = new Map();
  const otherEvents = [];
  unique.forEach(item => {
    if (item.form === "Director left" || item.form === "Director joined") {
      const key = item.filed || "undated-director-event";
      if (!directorGroups.has(key)) directorGroups.set(key, []);
      directorGroups.get(key).push(item);
    } else otherEvents.push(item);
  });
  const transitions = [...directorGroups.entries()].map(([filed, records]) => {
    const left = records.filter(item => item.form === "Director left").map(item => item.name).filter(Boolean);
    const joined = records.filter(item => item.form === "Director joined").map(item => item.name).filter(Boolean);
    const parts = [];
    if (left.length) parts.push(`${left.join(", ")} left the board`);
    if (joined.length) parts.push(`${joined.join(", ")} joined the board`);
    return { id: `board-transition-${filed}`, filed, form: "Board transition", summary: parts.join("; ") };
  });
  const mapped = otherEvents.map(item => ({
    ...item,
    summary: item.form === "Incorporation" ? "Company incorporated" :
      item.form === "Share allotment" ? `${Number(item.shares||0).toLocaleString("en-IN")} shares allotted` :
      `${item.form} · ${item.lender || "Lender details unavailable"}`
  }));
  return [...mapped, ...transitions].sort((a,b)=>(parseFilingDate(a.filed)?.getTime()||0)-(parseFilingDate(b.filed)?.getTime()||0));
}
function directorsAtFY2022_23(filings) {
  const cutoff = Date.UTC(2023, 2, 31);
  const incorporation = filings.find(item => item.form === "Incorporation");
  const active = new Set(incorporation?.directors || []);
  filings.filter(item => ["Director joined", "Director left"].includes(item.form))
    .filter(item => (parseFilingDate(item.filed)?.getTime() ?? Infinity) <= cutoff)
    .sort((a,b)=>(parseFilingDate(a.filed)?.getTime()||0)-(parseFilingDate(b.filed)?.getTime()||0))
    .forEach(item => {
      if (!item.name) return;
      if (item.form === "Director joined") active.add(item.name);
      else active.delete(item.name);
    });
  return [...active].sort((a,b)=>a.localeCompare(b));
}

function statusSummary(issues) {
  return [
    { name: "High priority", value: issues.filter(x=>x.severity==="error").length, color: "#EF6461" },
    { name: "Warning", value: issues.filter(x=>x.severity==="warning").length, color: "#F59E0B" },
    { name: "Informational", value: issues.filter(x=>x.severity==="info").length, color: "#38BDF8" }
  ];
}
function FlaggedDot({ cx, cy, payload }) {
  if (cx == null || cy == null) return null;
  return <g>
    <circle cx={cx} cy={cy} r={payload?.flagged ? 6 : 3.5} fill={payload?.flagged ? "#F59E0B" : "#A78BFA"} stroke={payload?.flagged ? "#FDE68A" : "#DDD6FE"} strokeWidth="1.5"/>
    {payload?.flagged && <><circle cx={cx} cy={cy} r="10" fill="#F59E0B" fillOpacity=".13"/><text x={cx} y={cy-13} textAnchor="middle" fontSize="10" fontWeight="700" fill="#B7791F">{Number(payload.actualRevenue).toFixed(2)} L</text></>}
  </g>;
}
function FlaggedProfitDot({ cx, cy, payload }) {
  if (cx == null || cy == null) return null;
  return <g>
    <circle cx={cx} cy={cy} r={payload?.flagged ? 5 : 3} fill={payload?.flagged ? "#F59E0B" : "#38BDF8"} stroke={payload?.flagged ? "#FDE68A" : "#BAE6FD"} strokeWidth="1.5"/>
    {payload?.flagged && <text x={cx+8} y={cy+17} textAnchor="start" fontSize="9" fontWeight="700" fill="#B7791F">{Number(payload.actualProfit).toFixed(2)} L</text>}
  </g>;
}
function CustomTooltip({ active, payload, label }) {
  if (!active) return null;
  const row = payload?.[0]?.payload;
  if (!row) return null;
  return <div className="chart-tooltip">
    <strong>FY {label}</strong>
    {row.missing ? <div>No accounts filing found</div> : <>
      <div>Revenue: {formatLakhs(row.actualRevenue)}</div>
      <div>Net profit: {formatLakhs(row.actualProfit)}</div>
      {row.flagged && <div className="tooltip-warning">Under verification — source value retained</div>}
    </>}
  </div>;
}

export default function Overview({ companyData, loading, error, onNavigate }) {
  const filings = companyData?.filings || [];
  const accounts = useMemo(() => normalizeAccounts(filings), [companyData]);
  const financials = useMemo(() => calculateFinancials(accounts), [accounts]);
  const issues = useMemo(() => companyData ? validateFilings(filings) : [], [companyData]);
  const suspicious = useMemo(() => new Set(findSuspiciousFinancialYears(accounts).map(x => x.account.financial_year)), [accounts]);
  const chartRows = useMemo(() => buildChartRows(accounts, suspicious), [accounts, suspicious]);
  const keyEvents = useMemo(() => getKeyEvents(filings), [companyData]);
  const qualityRows = useMemo(() => statusSummary(issues), [issues]);

  if (loading) return <div className="page-content"><div className="loading-state">Loading company information…</div></div>;
  if (error || !companyData) return <div className="page-content"><div className="content-card error-state"><h2>Unable to load company information</h2><p>{error || "Company data is unavailable."}</p></div></div>;

  const latest = financials.at(-1);
  const totalRecords = filings.length;
  const uniqueIds = new Set(filings.map(item => item.id).filter(Boolean)).size;
  const duplicateRecordCount = totalRecords - uniqueIds;
  const duplicateIds = [...new Set(filings.map(item => item.id).filter(id => id && filings.filter(item => item.id === id).length > 1))];
  const incorporation = filings.find(item => item.form === "Incorporation");
  const snapshotDirectors = directorsAtFY2022_23(filings);
  const annualReturnFY2022_23 = filings.find(item => item.form === "Annual return" && item.financial_year === "2022-23");
  const errors = issues.filter(item => item.severity === "error").length;
  const capital = incorporation?.capital_inr;
  const companyType = /private limited/i.test(companyData.company || "") ? "Private Limited" : "Not specified";

  return <div className="page-content overview-page">
    <div className="page-header">
      <div><p className="eyebrow">COMPANY INTELLIGENCE</p><h1>Company Overview</h1><p className="page-description">A concise view of company details, financial performance and filing quality.</p></div>
    </div>

    <section className="overview-hero-grid">
      <div className="content-card overview-snapshot-card">
        <div className="overview-card-heading"><div><p className="eyebrow">COMPANY PROFILE</p><h2>Company Snapshot</h2></div><Building2 size={21}/></div>
        <h3 className="snapshot-company-name">{companyData.company}</h3>
        <div className="snapshot-detail-list">
          <div className="snapshot-detail"><CalendarDays size={18}/><div><span>Incorporation date</span><strong>{displayDate(incorporation?.filed)}</strong></div></div>
          <div className="snapshot-detail"><Wallet size={18}/><div><span>Paid-up capital at incorporation</span><strong>{formatINR(capital)}</strong></div></div>
          <div className="snapshot-detail"><BriefcaseBusiness size={18}/><div><span>Company type</span><strong>{companyType}</strong></div></div>
          <div className="snapshot-detail"><ChartNoAxesCombined size={18}/><div><span>Latest financial year</span><strong>{latest ? `FY ${latest.financial_year}` : "Not available"}</strong></div></div>
          <div className="snapshot-detail"><Users size={18}/><div><span>Directors · FY 2022–23</span><strong>{snapshotDirectors.length} · {snapshotDirectors.join(", ") || "Not available"}</strong></div></div>
          <div className="snapshot-detail"><Users size={18}/><div><span>Shareholders · FY 2022–23</span><strong>{annualReturnFY2022_23?.shareholders ?? "Not available"}</strong></div></div>
        </div>
        <p className="snapshot-source-note">Snapshot details are based on the supplied filing records. Registered office, CIN and current company status are not available in this dataset.</p>
      </div>

      <div className="content-card overview-performance-card">
        <div className="overview-card-heading"><div><p className="eyebrow">FINANCIAL OVERVIEW</p><h2>Financial Performance</h2><p>Revenue and net profit · INR lakhs</p></div><button className="text-link-button" onClick={() => onNavigate?.("financials")}>View all <ArrowUpRight size={15}/></button></div>
        <div className="overview-chart-legend"><span><i className="legend-dot revenue-dot"/>Revenue</span><span><i className="legend-dot profit-dot"/>Net profit</span><span className="chart-break-note"><i className="legend-dot flagged-dot"/>Under review</span></div>
        <div className="overview-performance-chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartRows} margin={{ top: 12, right: 12, left: -12, bottom: 2 }}>
              <CartesianGrid strokeDasharray="3 4" stroke="var(--border)"/>
              <XAxis dataKey="year" tick={{ fill: "var(--muted)", fontSize: 9 }} axisLine={{ stroke: "var(--border)" }} tickLine={false} interval={0} angle={-24} textAnchor="end" height={42}/>
              <YAxis tick={{ fill: "var(--muted)", fontSize: 9 }} axisLine={false} tickLine={false} width={38}/>
              <Tooltip content={<CustomTooltip/>}/>
              <Line type="monotone" dataKey="revenue" name="Revenue" stroke="#A78BFA" strokeWidth={2.5} dot={{ r: 2.5 }} activeDot={{ r: 4 }} connectNulls={false}/>
              <Line type="monotone" dataKey="profit" name="Net profit" stroke="#38BDF8" strokeWidth={2} dot={{ r: 2.5 }} activeDot={{ r: 4 }} connectNulls={false}/>
              <Line type="linear" dataKey="flaggedRevenueSegment" name="Revenue under review" stroke="#A78BFA" strokeOpacity={0.34} strokeWidth={3} strokeDasharray="5 4" dot={<FlaggedDot/>} activeDot={{ r: 5, fill: "#F59E0B" }} connectNulls={false} legendType="none"/>
              <Line type="linear" dataKey="flaggedProfitSegment" name="Profit under review" stroke="#38BDF8" strokeOpacity={0.34} strokeWidth={2.5} strokeDasharray="5 4" dot={<FlaggedProfitDot/>} activeDot={{ r: 5, fill: "#F59E0B" }} connectNulls={false} legendType="none"/>
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="overview-chart-notes">
          <span><strong>FY 2020–21</strong> · Missing accounts — line break.</span>
          <span><strong>FY 2023–24</strong> · Shown as a dashed line with an amber marker, pending verification.</span>
        </div>
      </div>
    </section>

    <section className="overview-insight-grid">
      <div className="content-card overview-mini-panel">
        <div className="overview-mini-heading"><div><p className="eyebrow">MILESTONES</p><h2>Key Company Events</h2><p>Selected events recorded in the filings</p></div><button className="text-link-button" onClick={() => onNavigate?.("story")}>View all <ArrowUpRight size={15}/></button></div>
        <div className="overview-event-chart">
          {keyEvents.slice(0, 5).map((event, index) => (
            <div className="overview-event-row" key={`${event.id}-${event.form}`}>
              <div className="event-track"><span className="event-node"/>{index < Math.min(keyEvents.length,5)-1 && <span className="event-stem"/>}</div>
              <div className="event-copy"><span>{displayDate(event.filed)}</span><strong>{event.summary}</strong><small>{event.form === "Board transition" ? "Director departure and appointment" : event.form}</small></div>
            </div>
          ))}
          {keyEvents.length === 0 && <p className="muted">No key events were found in the source records.</p>}
        </div>
      </div>

      <div className="content-card overview-mini-panel">
        <div className="overview-mini-heading"><div><p className="eyebrow">VALIDATION SNAPSHOT</p><h2>Data Quality Summary</h2><p>Findings detected in the supplied records</p></div><button className="text-link-button" onClick={() => onNavigate?.("quality")}>View all <ArrowUpRight size={15}/></button></div>
        <div className="quality-summary-chart">
          <div className="quality-summary-total"><strong>{issues.length}</strong><span>Total findings</span></div>
          <div className="quality-bars">
            {qualityRows.map(row => <div className="quality-bar-row" key={row.name}><div className="quality-bar-label"><span>{row.name}</span><strong>{row.value}</strong></div><div className="quality-bar-track"><span style={{width:`${issues.length ? row.value/issues.length*100 : 0}%`, background:row.color}}/></div></div>)}
          </div>
        </div>
        <p className="quality-summary-footnote">Findings are review flags, not automatic corrections.</p>
      </div>
    </section>

    <section className="section-block overview-filing-section">
      <div className="section-heading"><div><h2>Filing record summary</h2><p>Original source records are preserved, including repeated identifiers.</p></div></div>
      <div className="stats-grid filing-count-grid">
        <div className="stat-card"><div className="stat-top"><span>Total source records</span><FileText size={19}/></div><h3>{totalRecords}</h3><p>Every record supplied in the JSON</p></div>
        <div className="stat-card"><div className="stat-top"><span>Unique filing IDs</span><FileText size={19}/></div><h3>{uniqueIds}</h3><p>Distinct identifier count</p></div>
        <div className="stat-card"><div className="stat-top"><span>Repeated ID records</span><AlertTriangle size={19}/></div><h3>{duplicateRecordCount}</h3><p>{duplicateIds.length ? `Repeated ID: ${duplicateIds.join(", ")}` : "No repeated IDs detected"}</p></div>
        <div className="stat-card"><div className="stat-top"><span>Audit findings</span><ShieldAlert size={19}/></div><h3>{issues.length}</h3><p>{errors} high-priority findings</p></div>
      </div>
      {duplicateIds.length > 0 && <div className="overview-duplicate-warning"><AlertTriangle size={17}/><span><strong>Duplicate filing ID detected:</strong> {duplicateIds.join(", ")} appears more than once. All {totalRecords} source records remain preserved; {uniqueIds} unique filing IDs are counted.</span></div>}
    </section>
  </div>;
}
