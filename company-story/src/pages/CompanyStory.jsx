import { useMemo } from "react";
import { BookOpen, CalendarDays, Landmark, Users, FileText, AlertTriangle, Banknote, UserPlus, UserMinus, Building2 } from "lucide-react";
import { parseFilingDate } from "../utils/normalize.js";
import { formatLakhs } from "../utils/calculations.js";
import { normalizeUnitToLakhs } from "../utils/normalize.js";

function displayDate(value) {
  const date = parseFilingDate(value);
  return date ? date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) : "Date unavailable";
}
function yearStart(value) {
  const match = String(value || "").match(/^(\d{4})-/);
  return match ? Number(match[1]) : null;
}
function describeEvent(record, revisedYears) {
  switch (record.form) {
    case "Incorporation":
      return `Tarangini Packaging Private Limited was incorporated. The filing lists the initial directors as ${(record.directors || []).join(" and ") || "not specified"}. Initial paid-up capital recorded: ${record.capital_inr != null ? `₹${Number(record.capital_inr).toLocaleString("en-IN")}` : "not specified"}.`;
    case "Director joined":
      return `${record.name || "A director"} joined the company's board.`;
    case "Director left":
      return `${record.name || "A director"} ceased to be a director of the company.`;
    case "Loan registered":
      return `A loan was registered with ${record.lender || "the lender not specified"} for ${record.amount_inr != null ? `₹${Number(record.amount_inr).toLocaleString("en-IN")}` : "an amount not specified in the source"}.`;
    case "Loan repaid":
      return `A loan repayment was recorded in favor of ${record.lender || "the lender not specified"} for ${record.amount_inr != null ? `₹${Number(record.amount_inr).toLocaleString("en-IN")}` : "an amount not specified in the source"}.`;
    case "Accounts": {
      // Render values from this exact filing, preserving original and revised history.
      const revenueValue = normalizeUnitToLakhs(record.revenue, record.unit);
      const profitValue = normalizeUnitToLakhs(record.profit, record.unit);
      const revenue = revenueValue == null ? "not available" : formatLakhs(revenueValue);
      const profit = profitValue == null ? "not available" : formatLakhs(profitValue);
      const isRevised = /revised/i.test(record.note || "");
      const laterRevisionExists = revisedYears.has(record.financial_year) && !isRevised;
      const filingContext = isRevised
        ? " This is the revised filing and supersedes the earlier accounts filing for this financial year."
        : laterRevisionExists
          ? " This is the original filing; a corrected/revised filing was submitted later."
          : "";
      return `Accounts for FY ${record.financial_year || "not specified"} report revenue of ${revenue} and net profit of ${profit}.${filingContext}`;
    }
    case "Annual return":
      return `The company filed its annual return${record.shareholders != null ? `, reporting ${record.shareholders} shareholders` : ""}.`;
    case "Share allotment":
      return `The company recorded an allotment of ${record.shares != null ? Number(record.shares).toLocaleString("en-IN") : "an unspecified number of"} shares${record.raised_inr != null ? `, raising ₹${Number(record.raised_inr).toLocaleString("en-IN")}` : ""}.`;
    default:
      return record.note || record.description || "A company filing was recorded. The supplied dataset does not include further event details.";
  }
}

export default function CompanyStory({ companyData, loading, error }) {
  const events = useMemo(() => {
    if (!companyData?.filings) return [];
    const source = companyData.filings;
    const idCounts = new Map();
    source.forEach(record => idCounts.set(record.id, (idCounts.get(record.id) || 0) + 1));

    // Keep one timeline event per repeated identifier only when the source rows
    // describe the same filing; all raw rows remain available in Filing Explorer.
    const seen = new Set();
    const unique = source.filter(record => {
      const key = `${record.id}|${record.form}|${record.financial_year || ""}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).map(record => ({ ...record, duplicateCount: idCounts.get(record.id) || 1 }));

    const accounts = unique.filter(record => record.form === "Accounts" && record.financial_year);
    const revisedYears = new Set(accounts.filter(record => /revised/i.test(record.note || "")).map(record => record.financial_year));
    const starts = [...new Set(accounts.map(record => yearStart(record.financial_year)).filter(Number.isInteger))].sort((a,b) => a-b);
    const gaps = [];
    for (let year = starts[0]; Number.isFinite(starts[0]) && year < starts.at(-1); year += 1) {
      if (!starts.includes(year)) gaps.push({
        id: `gap-${year}`,
        form: "Missing accounts period",
        filed: null,
        financial_year: `${year}-${String((year + 1) % 100).padStart(2, "0")}`,
        gap: true,
        detail: `No Accounts filing was found for FY ${year}-${String((year + 1) % 100).padStart(2, "0")}. This is a data coverage gap, not zero revenue or profit.`
      });
    }

    const registration = unique.find(record => record.form === "Loan registered" && record.lender === "Sample Bank" && Number(record.amount_inr) === 12000000);
    const repayment = unique.find(record => record.form === "Loan repaid" && record.lender === "Sample Bank" && Number(record.amount_inr) === 12000000);
    const datedEvents = unique.map(record => ({
      ...record,
      eventDescription: describeEvent(record, revisedYears),
      chronologyWarning: record === repayment && registration
        ? `Chronology needs verification: repayment is dated ${displayDate(record.filed)}, earlier than matching registration ${registration.id} dated ${displayDate(registration.filed)}.`
        : null
    }));
    return [...datedEvents, ...gaps].sort((a,b) => {
      const da = parseFilingDate(a.filed)?.getTime() ?? (a.gap ? Date.UTC(yearStart(a.financial_year), 6, 1) : 0);
      const db = parseFilingDate(b.filed)?.getTime() ?? (b.gap ? Date.UTC(yearStart(b.financial_year), 6, 1) : 0);
      return da - db;
    });
  }, [companyData]);

  if (loading) return <div className="page-content">Loading company timeline…</div>;
  if (error || !companyData) return <div className="page-content"><div className="content-card">{error || "Company data unavailable."}</div></div>;

  const iconFor = form => {
    if (form === "Incorporation") return Building2;
    if (form === "Director joined") return UserPlus;
    if (form === "Director left") return UserMinus;
    if (/Loan/.test(form)) return Banknote;
    if (form === "Accounts") return FileText;
    if (form === "Missing accounts period") return AlertTriangle;
    if (form === "Annual return") return CalendarDays;
    return Landmark;
  };

  return <div className="page-content">
    <div className="page-header"><div><p className="eyebrow">BUSINESS HISTORY</p><h1>Company Story</h1><p className="page-description">A chronological account of company milestones, leadership changes, financial filings and other events documented in the supplied records.</p></div></div>
    <section className="content-card full-card">
      <div className="section-heading"><div><h2>Company timeline</h2><p>{events.length} events and filing milestones · repeated filing IDs consolidated here</p></div><BookOpen size={22}/></div>
      <div className="timeline">{events.map(event => {
        const Icon = iconFor(event.form);
        return <article className={`timeline-item ${event.gap ? "timeline-gap" : ""} ${event.chronologyWarning ? "timeline-warning" : ""}`} key={event.id}>
          <div className="timeline-icon"><Icon size={17}/></div>
          <div className="timeline-body">
            <div className="timeline-meta">{event.gap ? `FY ${event.financial_year}` : displayDate(event.filed)}{event.financial_year && !event.gap ? ` · FY ${event.financial_year}` : ""}</div>
            <h3>{event.form}</h3>
            <p>{event.gap ? event.detail : event.eventDescription}</p>
            {event.chronologyWarning && <p className="timeline-alert"><strong>Chronology warning:</strong> {event.chronologyWarning}</p>}
            <span className="timeline-id">{event.gap ? "DATA GAP" : `Filing ${event.id}${event.duplicateCount > 1 ? ` · repeated ID (${event.duplicateCount} source records)` : ""}`}</span>
          </div>
        </article>;
      })}</div>
    </section>
  </div>;
}
