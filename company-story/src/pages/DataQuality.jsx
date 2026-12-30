import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";
import { validateFilings } from "../utils/validator.js";
import useIssueStatuses, { ISSUE_STATUS_OPTIONS } from "../hooks/useIssueStatuses.js";

const severityLabel = {
  error: "P1 · High priority",
  warning: "P2 · Warning",
  info: "P3 · Informational"
};

export default function DataQuality({ companyData, loading, error }) {
  const issues = useMemo(
    () => companyData?.filings ? validateFilings(companyData.filings) : [],
    [companyData]
  );
  const { getIssueStatus, setIssueStatus } = useIssueStatuses();
  const [filter, setFilter] = useState("all");

  if (loading) return <div className="page-content">Loading validation results…</div>;
  if (error || !companyData) {
    return <div className="page-content"><div className="content-card">{error || "Company data is unavailable."}</div></div>;
  }

  const statusCounts = ISSUE_STATUS_OPTIONS.reduce((result, option) => {
    result[option.value] = issues.filter(issue => getIssueStatus(issue.id) === option.value).length;
    return result;
  }, {});
  const unresolved = issues.filter(issue => !["resolved", "dismissed"].includes(getIssueStatus(issue.id)));
  const activeHighPriority = unresolved.filter(issue => issue.severity === "error").length;
  const counts = {
    error: issues.filter(x => x.severity === "error").length,
    warning: issues.filter(x => x.severity === "warning").length,
    info: issues.filter(x => x.severity === "info").length
  };
  const visibleIssues = filter === "all" ? issues : issues.filter(issue => getIssueStatus(issue.id) === filter);

  return (
    <div className="page-content data-quality-page">
      <div className="page-header">
        <div>
          <p className="eyebrow">VALIDATION AND AUDIT</p>
          <h1>Data Quality</h1>
          <p className="page-description">
            Review source-data findings, track investigation progress, and record the outcome.
            Flagged values are not automatically corrected.
          </p>
        </div>
      </div>

      <div className="stats-grid quality-stats">
        <div className="stat-card">
          <div className="stat-top"><span>High priority</span><AlertTriangle size={18} /></div>
          <h3>{activeHighPriority}</h3>
          <p>Open or in-review · {counts.error} detected in total</p>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Warnings</span><ShieldAlert size={18} /></div>
          <h3>{unresolved.filter(x => x.severity === "warning").length}</h3>
          <p>Open or in-review · {counts.warning} detected in total</p>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Informational</span><CheckCircle2 size={18} /></div>
          <h3>{unresolved.filter(x => x.severity === "info").length}</h3>
          <p>Open or in-review · {counts.info} detected in total</p>
        </div>
      </div>

      <section className="content-card quality-findings">
        <div className="quality-section-heading">
          <div>
            <h2>Validation findings</h2>
            <p>{issues.length} findings detected in {companyData.filings.length} source records · {unresolved.length} still active</p>
          </div>
          <div className="quality-total-status">
            <span>{statusCounts.open} open</span>
            <span>{statusCounts["under-review"]} in review</span>
            <span>{statusCounts.resolved} resolved</span>
            <span>{statusCounts.dismissed} dismissed</span>
          </div>
        </div>

        <p className="quality-severity-note">Severity describes the seriousness of a finding. The cards above count findings that are still open or being reviewed; detected totals remain available in each card for audit history.</p>
        <div className="quality-filter-row">
          <label htmlFor="quality-status-filter">Show findings</label>
          <select id="quality-status-filter" value={filter} onChange={event => setFilter(event.target.value)}>
            <option value="all">All statuses</option>
            {ISSUE_STATUS_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </div>

        {visibleIssues.length === 0 ? (
          <div className="quality-empty">{filter === "all" ? "No issues detected by the current validation rules." : "No findings match this status filter."}</div>
        ) : (
          <div className="issue-list">
            {visibleIssues.map(issue => {
              const currentStatus = getIssueStatus(issue.id);
              return (
                <article className="issue-card" key={issue.id}>
                  <div className="issue-card-header">
                    <div className="issue-top">
                      <span className={`severity-pill ${issue.severity}`}>
                        {severityLabel[issue.severity] || issue.severity}
                      </span>
                      <span className="issue-category">{issue.category}</span>
                    </div>
                    <label className="issue-status-control">
                      <span>Review status</span>
                      <select
                        aria-label={`Review status for ${issue.title}`}
                        value={currentStatus}
                        onChange={event => setIssueStatus(issue.id, event.target.value)}
                      >
                        {ISSUE_STATUS_OPTIONS.map(option => (
                          <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <h3>{issue.title}</h3>
                  <p>{issue.description}</p>
                  {issue.affectedRecords?.length > 0 && (
                    <p className="issue-records">
                      Affected filing IDs: {issue.affectedRecords.join(", ")}
                    </p>
                  )}
                  <div className="recommendation">
                    <strong>Recommended action:</strong> {issue.recommendation}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
