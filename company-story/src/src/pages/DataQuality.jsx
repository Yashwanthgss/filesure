import { useMemo } from "react";
import { ShieldAlert, AlertTriangle, CircleAlert } from "lucide-react";
import { validateFilings, detectFinancialAnomalies } from "../utils/validator";

export default function DataQuality({ companyData, loading, error }) {
  const issues = useMemo(() => {
    if (!Array.isArray(companyData?.filings)) return [];
    return [
      ...validateFilings(companyData.filings),
      ...detectFinancialAnomalies(companyData.filings)
    ];
  }, [companyData]);

  if (loading) return <div className="page-content"><div className="loading-state">Loading data quality checks...</div></div>;
  if (error || !companyData) return <div className="page-content"><div className="content-card error-state"><h2>Unable to load validation results</h2><p>{error || "Company data is unavailable."}</p></div></div>;

  const high = issues.filter(i => i.severity === "error").length;
  const warnings = issues.filter(i => i.severity === "warning").length;

  return (
    <div className="page-content">
      <div className="page-header">
        <p className="eyebrow">VALIDATION AND AUDIT</p>
        <h1>Data Quality</h1>
        <p className="page-description">Source-preserving checks for missing periods, chronology and suspicious financial values.</p>
      </div>
      <div className="stats-grid">
        <div className="stat-card"><div className="stat-top">High priority <CircleAlert size={18}/></div><h3>{high}</h3><p>Errors requiring review</p></div>
        <div className="stat-card"><div className="stat-top">Warnings <AlertTriangle size={18}/></div><h3>{warnings}</h3><p>Coverage or consistency checks</p></div>
        <div className="stat-card"><div className="stat-top">Total findings <ShieldAlert size={18}/></div><h3>{issues.length}</h3><p>Automatically detected</p></div>
      </div>
      <section className="section-block">
        <div className="section-heading"><div><h2>Detected findings</h2><p>All original filing values remain unchanged.</p></div></div>
        {issues.length === 0 ? <div className="content-card">No issues detected by the current rules.</div> : issues.map(issue => (
          <article className="content-card" key={issue.id} style={{ marginBottom: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <div><p className="eyebrow">{issue.category}</p><h3>{issue.title}</h3></div>
              <strong style={{ color: issue.severity === "error" ? "#dc2626" : "#d97706" }}>{issue.severity === "error" ? "P1 · High priority" : "P2 · Warning"}</strong>
            </div>
            <p>{issue.description}</p>
            {issue.affectedRecords?.length > 0 && <p><strong>Affected filing IDs:</strong> {issue.affectedRecords.join(", ")}</p>}
            <p><strong>Recommended action:</strong> {issue.recommendation}</p>
            <small>Status: Open · Verification required</small>
          </article>
        ))}
      </section>
    </div>
  );
}
