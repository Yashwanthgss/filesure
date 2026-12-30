import { useMemo, useState } from "react";
import { Search, Files, AlertTriangle } from "lucide-react";
import { formatLakhsValue, formatOriginalFinancialValue, normalizeUnitToLakhs, parseFilingDate } from "../utils/normalize.js";

function displayDate(value) {
  const date = parseFilingDate(value);
  return date ? date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) : value || "—";
}

export default function FilingExplorer({ companyData, loading, error }) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState("All forms");
  const filings = companyData?.filings || [];
  const types = ["All forms", ...new Set(filings.map(item => item.form))];
  const idCounts = useMemo(() => filings.reduce((map, record) => {
    if (record.id) map.set(record.id, (map.get(record.id) || 0) + 1);
    return map;
  }, new Map()), [filings]);
  const uniqueIds = new Set(filings.map(item => item.id).filter(Boolean)).size;
  const duplicateIds = [...idCounts].filter(([, count]) => count > 1).map(([id]) => id);
  const filtered = useMemo(() => filings.filter(item =>
    (type === "All forms" || item.form === type) &&
    JSON.stringify(item).toLowerCase().includes(query.toLowerCase())
  ), [filings, type, query]);

  if (loading) return <div className="page-content">Loading filings…</div>;
  if (error || !companyData) return <div className="page-content">{error || "Company data unavailable."}</div>;

  return <div className="page-content">
    <div className="page-header"><div><p className="eyebrow">COMPANY RECORDS</p><h1>Filing Explorer</h1><p className="page-description">Search and filter the original filing records without removing duplicate or anomalous entries.</p></div></div>
    <section className="content-card full-card">
      <div className="filing-count-summary">
        <div><strong>{filings.length}</strong><span>Total source records</span></div>
        <div><strong>{uniqueIds}</strong><span>Unique filing IDs</span></div>
        <div><strong>{filings.length - uniqueIds}</strong><span>Repeated ID records</span></div>
      </div>
      {duplicateIds.length > 0 && <div className="overview-duplicate-warning"><AlertTriangle size={17}/><span><strong>Repeated filing ID:</strong> {duplicateIds.join(", ")} appears more than once. Both source rows are retained and flagged below. Dates are displayed in a consistent format; original source values remain unchanged.</span></div>}
      <div className="explorer-controls">
        <label className="search-box"><Search size={17}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search ID, filing type, date or value…"/></label>
        <select value={type} onChange={event => setType(event.target.value)}>{types.map(item => <option key={item}>{item}</option>)}</select>
      </div>
      <p className="page-description">Showing {filtered.length} of {filings.length} source records.</p>
      <div className="table-wrap"><table className="data-table filing-explorer-table">
        <thead><tr><th>Filing ID</th><th>Form</th><th>Filed date</th><th>Financial year</th><th>Original reported values</th><th>Comparable values · INR lakhs</th><th>Review</th><th>Other details</th></tr></thead>
        <tbody>{filtered.map((filing, index) => {
          const duplicate = (idCounts.get(filing.id) || 0) > 1;
          const isAccounts = filing.form === "Accounts";
          const isVerificationRequired = isAccounts && filing.financial_year === "2023-24";
          const originalValues = isAccounts
            ? <div className="filing-financial-values"><div className="filing-financial-item"><strong>Revenue</strong><span>{formatOriginalFinancialValue(filing.revenue, filing.unit)}</span></div><div className="filing-financial-item"><strong>Profit</strong><span>{formatOriginalFinancialValue(filing.profit, filing.unit)}</span></div></div>
            : null;
          const normalizedRevenue = isAccounts ? normalizeUnitToLakhs(filing.revenue, filing.unit) : null;
          const normalizedProfit = isAccounts ? normalizeUnitToLakhs(filing.profit, filing.unit) : null;
          const comparableValues = isAccounts
            ? <div className="filing-financial-values"><div className="filing-financial-item"><strong>Revenue</strong><span>{formatLakhsValue(normalizedRevenue)}</span></div><div className="filing-financial-item"><strong>Profit</strong><span>{formatLakhsValue(normalizedProfit)}</span></div></div>
            : null;
          const details = filing.form === "Accounts"
            ? filing.note || "—"
            : filing.lender
              ? `${filing.lender} · ₹${Number(filing.amount_inr).toLocaleString("en-IN")}`
              : filing.form === "Incorporation"
                ? `Initial directors: ${(filing.directors || []).join(", ")}`
                : filing.form.startsWith("Director ")
                  ? filing.name || "Director name not supplied"
                  : filing.name || filing.note || filing.description || (filing.shareholders != null ? `${filing.shareholders} shareholders` : "—");
          return <tr key={`${filing.id}-${index}`} className={isVerificationRequired ? "flagged-row" : duplicate ? "flagged-row" : ""}>
            <td><strong>{filing.id || "—"}</strong>{duplicate && <span className="duplicate-warning" title="This filing ID appears more than once in the source dataset."><AlertTriangle size={13}/> Duplicate ID</span>}</td>
            <td>{filing.form}</td>
            <td>{displayDate(filing.filed)}</td>
            <td>{filing.financial_year || "—"}</td>
            {isAccounts ? <>
              <td>{originalValues}</td>
              <td>{comparableValues}</td>
              <td>{isVerificationRequired ? <span className="duplicate-warning filing-review-warning"><AlertTriangle size={13}/> Needs verification</span> : <span className="filing-review-ok">No flag</span>}</td>
              <td>{details}</td>
            </> : <>
              <td colSpan="2"><span className="filing-not-applicable">Not applicable</span></td>
              <td><span className="filing-not-applicable">—</span></td>
              <td>{details}</td>
            </>}
          </tr>;
        })}</tbody>
      </table></div>
      <p className="explorer-note"><AlertTriangle size={14}/> Original reported values are preserved. Comparable values convert both revenue and profit to INR lakhs using the filing's stated unit. FY 2023–24 is marked as needing verification; its reported figures are displayed, not corrected or replaced.</p>
      {filtered.length === 0 && <div className="empty-state"><Files size={30}/><p>No matching records.</p></div>}
    </section>
  </div>;
}
