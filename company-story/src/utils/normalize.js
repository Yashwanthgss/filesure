
export function parseFilingDate(value) {
  if (typeof value !== "string") return null;

  let match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (match) {
    const [, year, month, day] = match;

    const date = new Date(
      Date.UTC(Number(year), Number(month) - 1, Number(day))
    );

    if (
      date.getUTCFullYear() !== Number(year) ||
      date.getUTCMonth() !== Number(month) - 1 ||
      date.getUTCDate() !== Number(day)
    ) {
      return null;
    }

    return date;
  }

  match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

  if (match) {
    const [, day, month, year] = match;

    const date = new Date(
      Date.UTC(Number(year), Number(month) - 1, Number(day))
    );

    if (
      date.getUTCFullYear() !== Number(year) ||
      date.getUTCMonth() !== Number(month) - 1 ||
      date.getUTCDate() !== Number(day)
    ) {
      return null;
    }

    return date;
  }

  return null;
}

export function normalizeUnitToLakhs(value, unit) {
  const amount = Number(value);

  if (!Number.isFinite(amount)) return null;

  const normalizedUnit = String(unit || "")
    .trim()
    .toLowerCase();

  const conversions = {
    rupees: 0.00001,
    inr: 0.00001,
    lakhs: 1,
    lakh: 1,
    crores: 100,
    crore: 100
  };

  if (!(normalizedUnit in conversions)) return null;

  return amount * conversions[normalizedUnit];
}

export function normalizeAccounts(filings) {
  const accounts = filings.filter(
    filing => filing.form === "Accounts"
  );

  const grouped = new Map();

  accounts.forEach(filing => {
    if (!filing.financial_year) return;

    const year = filing.financial_year;

    if (!grouped.has(year)) {
      grouped.set(year, []);
    }

    grouped.get(year).push(filing);
  });

  const selectedAccounts = [];

  grouped.forEach(records => {
    const revised = records.filter(record =>
      /revised/i.test(record.note || "")
    );

    const candidates = revised.length
      ? revised
      : records;

    const sorted = [...candidates].sort((a, b) => {
      const dateA = parseFilingDate(a.filed)?.getTime() ?? 0;
      const dateB = parseFilingDate(b.filed)?.getTime() ?? 0;

      return dateB - dateA;
    });

    const selected = sorted[0];

    selectedAccounts.push({
      ...selected,

      normalized_revenue: normalizeUnitToLakhs(
        selected.revenue,
        selected.unit
      ),

      normalized_profit: normalizeUnitToLakhs(
        selected.profit,
        selected.unit
      ),

      selection_reason: revised.length
        ? "Revised filing selected"
        : records.length > 1
          ? "Latest available filing selected"
          : "Only available filing"
    });
  });

  return selectedAccounts.sort((a, b) =>
    a.financial_year.localeCompare(b.financial_year)
  );
}

export function formatOriginalFinancialValue(value, unit) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "Not available";
  const normalizedUnit = String(unit || "").trim().toLowerCase();
  if (["rupees", "inr"].includes(normalizedUnit)) {
    return `₹${Math.round(amount).toLocaleString("en-IN")} (rupees)`;
  }
  if (["lakh", "lakhs"].includes(normalizedUnit)) {
    return `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} lakh`;
  }
  if (["crore", "crores"].includes(normalizedUnit)) {
    return `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} crore`;
  }
  return `${amount.toLocaleString("en-IN")} ${unit || "unit not specified"}`;
}

export function formatLakhsValue(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "Not available";
  return `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} lakh`;
}
