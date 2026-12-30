
import { useEffect, useMemo, useState } from "react";

import { normalizeAccounts, parseFilingDate } from "../utils/normalize.js";
import { calculateFinancials } from "../utils/calculations.js";
import {
  validateFilings,
  detectFinancialAnomalies
} from "../utils/validator.js";

export default function useCompanyData() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadData() {
      try {
        setLoading(true);

        const response = await fetch("/filings.json", {
          signal: controller.signal
        });

        if (!response.ok) {
          throw new Error(`Dataset request failed: ${response.status}`);
        }

        const json = await response.json();

        if (
          !json ||
          typeof json.company !== "string" ||
          !Array.isArray(json.filings)
        ) {
          throw new Error("Invalid company dataset structure.");
        }

        setData(json);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadData();

    return () => controller.abort();
  }, []);

  const analysis = useMemo(() => {
    if (!data) return null;

    const accounts = normalizeAccounts(data.filings);
    const financials = calculateFinancials(accounts);

    const basicIssues = validateFilings(data.filings);
    const anomalyIssues = detectFinancialAnomalies(data.filings);

    const timeline = [...data.filings]
      .sort((a, b) => {
        const dateA = parseFilingDate(a.filed)?.getTime() ?? 0;
        const dateB = parseFilingDate(b.filed)?.getTime() ?? 0;
        return dateA - dateB;
      });

    const issues = [
      ...basicIssues,
      ...anomalyIssues
    ];

    return {
      company: data.company,
      originalFilings: data.filings,
      accounts,
      financials,
      timeline,
      issues
    };
  }, [data]);

  return {
    data,
    analysis,
    loading,
    error
  };
}
