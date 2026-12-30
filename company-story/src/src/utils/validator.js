import { parseFilingDate, normalizeAccounts } from "./normalize";
import { calculateFinancials, findSuspiciousFinancialYears } from "./calculations";

function makeIssue({
  id, severity = "warning", category, title, description,
  affectedRecords = [], recommendation
}) {
  return {
    id, severity, category, title, description,
    affectedRecords, recommendation, status: "Open"
  };
}

function yearStart(value) {
  const match = String(value || "").match(/^(\d{4})-(\d{2}|\d{4})$/);
  return match ? Number(match[1]) : null;
}

function findMissingFinancialYears(filings) {
  const years = [...new Set(
    filings
      .filter(r => r.form === "Accounts" && r.financial_year)
      .map(r => yearStart(r.financial_year))
      .filter(Number.isInteger)
  )].sort((a, b) => a - b);

  const missing = [];
  if (years.length < 2) return missing;

  const available = new Set(years);
  for (let y = years[0]; y <= years[years.length - 1]; y += 1) {
    if (!available.has(y)) {
      missing.push(`${y}-${String((y + 1) % 100).padStart(2, "0")}`);
    }
  }
  return missing;
}

function findLoanChronologyIssues(filings) {
  const registrations = filings.filter(r => r.form === "Loan registered");
  const repayments = filings.filter(r => r.form === "Loan repaid");
  const issues = [];

  for (const repayment of repayments) {
    // Match using lender and amount. If several registrations match, use the
    // closest registration by date after sorting; do not silently assume unrelated loans.
    const candidates = registrations.filter(registration =>
      String(registration.lender || "").trim().toLowerCase() ===
        String(repayment.lender || "").trim().toLowerCase() &&
      Number(registration.amount_inr) === Number(repayment.amount_inr)
    );

    if (!candidates.length) continue;

    const repaymentDate = parseFilingDate(repayment.filed);
    if (!repaymentDate) continue;

    const matchingRegistration = candidates
      .map(registration => ({
        registration,
        date: parseFilingDate(registration.filed)
      }))
      .filter(item => item.date)
      .sort((a, b) => a.date - b.date)[0];

    if (!matchingRegistration) continue;

    if (repaymentDate < matchingRegistration.date) {
      const registration = matchingRegistration.registration;
      issues.push(makeIssue({
        id: `loan-chronology-${repayment.id}`,
        severity: "error",
        category: "Chronology",
        title: "Loan repayment predates registration",
        description:
          `Repayment filing ${repayment.id} is dated ${repayment.filed}, ` +
          `before matching registration ${registration.id}, dated ${registration.filed}.`,
        affectedRecords: [repayment.id, registration.id],
        recommendation:
          "Verify the original loan documents and filing dates. Preserve both source records until the discrepancy is resolved."
      }));
    }
  }
  return issues;
}

export function validateFilings(filings) {
  if (!Array.isArray(filings)) {
    return [makeIssue({
      id: "invalid-filings",
      severity: "error",
      category: "Structure",
      title: "Invalid filings collection",
      description: "The filings value must be an array.",
      recommendation: "Check the original JSON structure."
    })];
  }

  const issues = [];

  const idGroups = new Map();
  for (const record of filings) {
    if (!record.id) {
      issues.push(makeIssue({
        id: "missing-filing-id",
        severity: "error",
        category: "Missing information",
        title: "Missing filing identifier",
        description: "A filing record does not contain an ID.",
        recommendation: "Verify the original filing identifier."
      }));
      continue;
    }
    if (!idGroups.has(record.id)) idGroups.set(record.id, []);
    idGroups.get(record.id).push(record);
  }

  for (const [id, records] of idGroups) {
    if (records.length > 1) {
      issues.push(makeIssue({
        id: `duplicate-${id}`,
        severity: "error",
        category: "Duplicate records",
        title: `Duplicate filing ID: ${id}`,
        description: `${records.length} records use filing ID ${id}. Compare their contents before selecting a record for analysis.`,
        affectedRecords: records.map(r => r.id),
        recommendation: "Preserve the source records and investigate the duplicate."
      }));
    }
  }

  for (const record of filings) {
    if (!record.filed || !parseFilingDate(record.filed)) {
      issues.push(makeIssue({
        id: `invalid-date-${record.id || "unknown"}`,
        severity: "error",
        category: "Date validation",
        title: `Invalid or missing filing date: ${record.id || "Unknown ID"}`,
        description: `The filing date "${record.filed ?? "missing"}" could not be parsed.`,
        affectedRecords: record.id ? [record.id] : [],
        recommendation: "Verify the original filing date."
      }));
    }
  }

  const accountRecords = filings.filter(r => r.form === "Accounts");
  for (const record of accountRecords) {
    const supportedUnits = ["rupees", "inr", "lakhs", "lakh", "crores", "crore"];
    if (!record.unit || !supportedUnits.includes(String(record.unit).trim().toLowerCase())) {
      issues.push(makeIssue({
        id: `invalid-unit-${record.id}`,
        severity: "error",
        category: "Financial records",
        title: "Missing or unsupported financial unit",
        description: `The reported unit "${record.unit ?? "missing"}" cannot be normalized.`,
        affectedRecords: [record.id],
        recommendation: "Verify the unit in the original accounts filing."
      }));
    }
  }

  const missingYears = findMissingFinancialYears(filings);
  for (const year of missingYears) {
    issues.push(makeIssue({
      id: `missing-financial-year-${year}`,
      severity: "warning",
      category: "Missing records",
      title: `Missing annual accounts: FY ${year}`,
      description: `No Accounts filing was found for FY ${year}. This is a coverage gap, not evidence that revenue or profit was zero.`,
      recommendation: "Check whether the company did not file accounts, the source dataset is incomplete, or the filing is stored under another period."
    }));
  }

  issues.push(...findLoanChronologyIssues(filings));

  // Flag suspicious financial scale/value changes without rewriting source values.
  const accounts = normalizeAccounts(filings);
  const suspicious = findSuspiciousFinancialYears(accounts);
  for (const item of suspicious) {
    const current = item.account;
    issues.push(makeIssue({
      id: `suspected-financial-value-${current.financial_year}`,
      severity: "error",
      category: "Financial anomaly",
      title: `Suspected revenue value anomaly: FY ${current.financial_year}`,
      description:
        `Reported revenue is ${current.revenue} ${current.unit}. ` +
        `The adjacent years are materially higher and relatively closer to each other. ` +
        `This pattern may indicate a source value or unit-entry problem, but does not prove which value is correct.`,
      affectedRecords: [current.id],
      recommendation: "Inspect the original accounts filing and confirm the reported amount and unit. Do not automatically convert or replace the value."
    }));
  }

  return issues;
}

export function detectFinancialAnomalies(filings) {
  if (!Array.isArray(filings)) return [];
  const accounts = normalizeAccounts(filings);
  const financials = calculateFinancials(accounts);
  const suspiciousYears = new Set(
    findSuspiciousFinancialYears(accounts).map(item => item.account.financial_year)
  );

  const issues = [];
  financials.forEach((current, index) => {
    const previous = financials[index - 1];
    if (!previous || !current.growth_comparable) return;
    if (suspiciousYears.has(current.financial_year) ||
        suspiciousYears.has(previous.financial_year)) return;

    for (const [metric, value] of [
      ["revenue", current.revenue_growth],
      ["profit", current.profit_growth]
    ]) {
      if (value !== null && Number.isFinite(value) && Math.abs(value) >= 50) {
        issues.push(makeIssue({
          id: `${metric}-change-${current.financial_year}`,
          severity: Math.abs(value) >= 90 ? "error" : "warning",
          category: "Financial anomaly",
          title: `Unusual ${metric} movement`,
          description: `${metric} changed by ${value.toFixed(2)}% between ${previous.financial_year} and ${current.financial_year}.`,
          affectedRecords: [previous.id, current.id],
          recommendation: "Verify the original figures, units and supporting accounts. An unusual movement is an investigation trigger, not proof of an error."
        }));
      }
    }
  });
  return issues;
}
