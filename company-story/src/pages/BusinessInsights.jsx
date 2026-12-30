import { useMemo } from "react";
import { AlertTriangle, ArrowUpRight, Lightbulb, TrendingUp, Percent, TrendingDown, ShieldCheck } from "lucide-react";
import { normalizeAccounts } from "../utils/normalize.js";
import { calculateFinancials, formatLakhs, findSuspiciousFinancialYears } from "../utils/calculations.js";

export default function BusinessInsights({ companyData, loading, error, onNavigate }) {
  const filings = companyData?.filings || [];
  const accounts = useMemo(() => normalizeAccounts(filings), [companyData]);
  const financials = useMemo(() => calculateFinancials(accounts), [accounts]);
  const suspicious = useMemo(() => findSuspiciousFinancialYears(accounts), [accounts]);
  if (loading) return <div className="page-content">Loading business insights…</div>;
  if (error || !companyData) return <div className="page-content"><div className="content-card">{error || "Company data is unavailable."}</div></div>;
  const latest = financials.at(-1);
  const earliest = financials[0];
  const totalRevenueGrowth = earliest && latest && Number(earliest.normalized_revenue) > 0
    ? ((latest.normalized_revenue - earliest.normalized_revenue) / earliest.normalized_revenue) * 100
    : null;
  const latestProfitMargin = latest?.profit_margin ?? null;
  const lossYears = financials.filter(item => Number(item.normalized_profit) < 0);
  const firstYear = earliest?.financial_year || "the first reported year";
  const lastYear = latest?.financial_year || "the latest reported year";
  const totalRevenueIncrease = earliest && latest
    ? latest.normalized_revenue - earliest.normalized_revenue
    : null;
  const lossYearLabels = lossYears.map(item => item.financial_year);

  return <div className="page-content business-insights-page">
    <div className="page-header">
      <div><p className="eyebrow">DECISION SUPPORT</p><h1>Business Insights</h1><p className="page-description">Evidence-led observations from the company’s reported filings. Treat flagged items as prompts for review, not confirmed errors.</p></div>
    </div>
    <section className="insight-cards-grid business-performance-kpis">
      <article className="content-card insight-card"><div className="insight-card-icon"><TrendingUp size={20}/></div><p className="eyebrow">LATEST REVENUE</p><h2>{latest ? formatLakhs(latest.normalized_revenue) : "Not available"}</h2><p>{latest ? `Reported for FY ${latest.financial_year}` : "No latest accounts filing found."}</p></article>
      <article className="content-card insight-card"><div className="insight-card-icon"><Lightbulb size={20}/></div><p className="eyebrow">TOTAL REVENUE GROWTH</p><h2>{totalRevenueGrowth == null ? "Not available" : `+${totalRevenueGrowth.toLocaleString("en-IN", { maximumFractionDigits: 1 })}%`}</h2><p>{`FY ${firstYear} to FY ${lastYear} · cumulative change, not annual growth`}</p></article>
      <article className="content-card insight-card"><div className="insight-card-icon"><Percent size={20}/></div><p className="eyebrow">LATEST PROFIT MARGIN</p><h2>{latestProfitMargin == null ? "Not available" : `${latestProfitMargin.toFixed(2)}%`}</h2><p>{`FY ${latest?.financial_year || "—"} · net profit as a share of revenue`}</p></article>
      <article className="content-card insight-card"><div className="insight-card-icon warning"><TrendingDown size={20}/></div><p className="eyebrow">LOSS-MAKING YEARS</p><h2>{lossYears.length}</h2><p>{lossYearLabels.length ? lossYearLabels.map(year => `FY ${year}`).join(" · ") : "No loss-making years in reported accounts."}</p></article>
    </section>
    <section className="content-card business-performance-story">
      <div className="overview-mini-heading"><div><p className="eyebrow">COMPANY PERFORMANCE</p><h2>How the company performed</h2><p>A summary based on the selected annual accounts filings.</p></div><button className="text-link-button" onClick={() => onNavigate?.("financials")}>View Financial Analytics <ArrowUpRight size={15}/></button></div>
      <div className="performance-story-copy">
        <p><span className="performance-label">Revenue trajectory</span>
          Revenue rose from <strong>{formatLakhs(earliest?.normalized_revenue)}</strong> in FY {firstYear} to <strong>{formatLakhs(latest?.normalized_revenue)}</strong> in FY {lastYear}. That is an endpoint-to-endpoint increase of <strong>{totalRevenueGrowth == null ? "not available" : `${totalRevenueGrowth.toLocaleString("en-IN", { maximumFractionDigits: 1 })}%`}</strong>, or approximately <strong>{totalRevenueIncrease == null ? "not available" : formatLakhs(totalRevenueIncrease)}</strong> in additional revenue. This is the change between the first and latest reported years, not an annual growth rate.</p>
        <p><span className="performance-label">Profitability</span>
          Losses were reported in <strong>{lossYearLabels.length ? lossYearLabels.map(year => `FY ${year}`).join(" and ") : "none of the available financial years"}</strong>. These loss-making periods indicate that profitability has not been consistent across the full reporting history.</p>
        <p><span className="performance-label">Latest financial position</span>
          In FY {latest?.financial_year || "the latest reported year"}, the company reported net profit of <strong>{formatLakhs(latest?.normalized_profit)}</strong> and a net profit margin of <strong>{latestProfitMargin == null ? "not available" : `${latestProfitMargin.toFixed(2)}%`}</strong>.</p>
        {suspicious.length > 0 && <div className="performance-caveat"><AlertTriangle size={17}/><span><strong>Verification note — FY {suspicious.map(item => item.account.financial_year).join(", FY ")}.</strong> The reported figures are retained unchanged because they need source verification. The cumulative revenue figure above uses the first and latest reported years; do not interpret the flagged year as a confirmed year-on-year movement.</span></div>}
      </div>
    </section>
    <section className="content-card business-quality-panel business-quality-link-panel">
      <div className="business-quality-link-icon"><ShieldCheck size={20}/></div>
      <div className="business-quality-link-copy">
        <p className="eyebrow">DATA RELIABILITY</p>
        <h2>Review the source-data findings</h2>
        <p>Investigate duplicate filings, missing annual accounts, chronology conflicts, and financial values that need verification. Track each finding separately from its severity.</p>
      </div>
      <button className="text-link-button" onClick={() => onNavigate?.("quality")}>Open Data Quality <ArrowUpRight size={15}/></button>
    </section>
  </div>;
}
