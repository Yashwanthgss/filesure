import { useMemo } from "react";
import { AlertTriangle, ChartNoAxesCombined } from "lucide-react";
import { normalizeAccounts } from "../utils/normalize";
import { calculateFinancials, formatLakhs, formatPercentage } from "../utils/calculations";

export default function Financials({ companyData, loading, error }) {
  const financials = useMemo(() => {
    if (!Array.isArray(companyData?.filings)) return [];
    return calculateFinancials(normalizeAccounts(companyData.filings));
  }, [companyData]);

  if (loading) return <div className="page-content"><div className="loading-state">Loading financial analytics...</div></div>;
  if (error || !companyData) return <div className="page-content"><div className="content-card error-state"><h2>Unable to load financial data</h2><p>{error || "Company data is unavailable."}</p></div></div>;

  return (
    <div className="page-content">
      <div className="page-header">
        <p className="eyebrow">FINANCIAL INTELLIGENCE</p>
        <h1>Financial Analytics</h1>
        <p className="page-description">Reported financial values are normalized for display. Suspected source anomalies are retained and clearly flagged.</p>
      </div>
      <div className="content-card full-card">
        <div className="section-heading"><div><h2>Annual financial performance</h2><p>Amounts are displayed in Indian rupees.</p></div><ChartNoAxesCombined size={22}/></div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
            <thead><tr>{["Financial year","Revenue","Net profit","Profit margin","Revenue growth","Review status"].map(x => <th key={x} style={{ padding: 12, borderBottom: "1px solid var(--border, #ddd)" }}>{x}</th>)}</tr></thead>
            <tbody>{financials.map(row => (
              <tr key={row.financial_year}>
                <td style={{ padding: 12 }}>{row.financial_year}</td>
                <td style={{ padding: 12 }}>{formatLakhs(row.revenue)}</td>
                <td style={{ padding: 12 }}>{formatLakhs(row.profit)}</td>
                <td style={{ padding: 12 }}>{formatPercentage(row.profit_margin)}</td>
                <td style={{ padding: 12 }}>{row.growth_comparable ? formatPercentage(row.revenue_growth) : "N/A"}</td>
                <td style={{ padding: 12 }}>
                  {row.financial_value_suspected
                    ? <span style={{ color: "#dc2626", display: "inline-flex", gap: 6, alignItems: "center" }}><AlertTriangle size={15}/> Suspected value anomaly</span>
                    : "—"}
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <p style={{ marginTop: 16, color: "var(--text-muted, #777)" }}>
          Growth is withheld for comparisons involving a suspected financial year or a missing/non-consecutive year. No source value is automatically corrected.
        </p>
      </div>
    </div>
  );
}
