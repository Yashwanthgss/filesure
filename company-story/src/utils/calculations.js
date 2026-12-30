function getFinancialYearStart(year) {
  const match = String(year || "").match(/^(\d{4})-(\d{2}|\d{4})$/);
  return match ? Number(match[1]) : null;
}

function areConsecutiveYears(previousYear, currentYear) {
  const previousStart = getFinancialYearStart(previousYear);
  const currentStart = getFinancialYearStart(currentYear);
  return previousStart !== null &&
    currentStart !== null &&
    currentStart === previousStart + 1;
}

/**
 * Finds a middle-year revenue value that is dramatically below BOTH adjacent
 * years while those adjacent years are reasonably close to one another.
 * This is a review heuristic, not an automatic correction.
 */
export function findSuspiciousFinancialYears(accounts) {
  const sorted = [...accounts].sort((a, b) =>
    String(a.financial_year).localeCompare(String(b.financial_year))
  );
  const findings = [];

  for (let i = 1; i < sorted.length - 1; i += 1) {
    const previous = sorted[i - 1];
    const current = sorted[i];
    const next = sorted[i + 1];

    if (!areConsecutiveYears(previous.financial_year, current.financial_year) ||
        !areConsecutiveYears(current.financial_year, next.financial_year)) continue;

    const p = Number(previous.normalized_revenue);
    const c = Number(current.normalized_revenue);
    const n = Number(next.normalized_revenue);

    if (![p, c, n].every(Number.isFinite) || p <= 0 || c <= 0 || n <= 0) continue;

    const adjacentSimilarity = Math.max(p, n) / Math.min(p, n);
    const previousToCurrent = p / c;
    const nextToCurrent = n / c;

    if (adjacentSimilarity <= 5 &&
        previousToCurrent >= 20 &&
        nextToCurrent >= 20) {
      findings.push({
        account: current,
        previous,
        next,
        reason: "Middle-year revenue is at least 20x below both adjacent years."
      });
    }
  }
  return findings;
}

export function calculateFinancials(accounts) {
  const suspiciousYears = new Set(
    findSuspiciousFinancialYears(accounts).map(item => item.account.financial_year)
  );

  return accounts.map((current, index) => {
    const previous = accounts[index - 1];
    const revenue = current.normalized_revenue;
    const profit = current.normalized_profit;

    const consecutive = previous && areConsecutiveYears(
      previous.financial_year,
      current.financial_year
    );

    // Never calculate growth across a detected suspect year.
    const comparable = Boolean(
      consecutive &&
      !suspiciousYears.has(current.financial_year) &&
      !suspiciousYears.has(previous.financial_year)
    );

    const revenueGrowth =
      comparable &&
      Number(previous.normalized_revenue) > 0 &&
      revenue !== null
        ? ((revenue - previous.normalized_revenue) /
            previous.normalized_revenue) * 100
        : null;

    const profitGrowth =
      comparable &&
      Number(previous.normalized_profit) > 0 &&
      profit !== null
        ? ((profit - previous.normalized_profit) /
            previous.normalized_profit) * 100
        : null;

    const profitMargin =
      revenue !== null && revenue !== 0 && profit !== null
        ? (profit / revenue) * 100
        : null;

    return {
      ...current,
      revenue,
      profit,
      revenue_growth: revenueGrowth,
      profit_growth: profitGrowth,
      profit_margin: profitMargin,
      growth_comparable: Boolean(comparable),
      financial_value_suspected: suspiciousYears.has(current.financial_year)
    };
  });
}

export function formatLakhs(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "N/A";
  return Math.abs(value) >= 100
    ? `₹${(value / 100).toFixed(2)} Cr`
    : `₹${value.toFixed(2)} L`;
}

export function formatPercentage(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "N/A";
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}%`;
}
